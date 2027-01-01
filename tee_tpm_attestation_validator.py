#!/usr/bin/env python3
"""
tee_tpm_attestation_validator.py — Dedicated TEE/TPM PCR_MATCH=TRUE Validation & Audit Pipeline
Omni-Sentinel Cognitive Execution Environment

Periodically inspects all registered TEE (AMD SEV-SNP, Intel TDX, AWS Nitro, Apple SEP,
Confidential GPU) and TPM 2.0 / Kubernetes vTPM nodes, strictly enforces:
  1. PCR_MATCH == "TRUE"
  2. expected_digest == observed_digest (constant-time comparison)
  3. Quote latency within SLA

Every deviation is appended to a tamper-evident SHA-256 hash-chained audit pipeline JSONL
(`vardata/attestation_audit_pipeline.jsonl`), logged to `vardata/alerts.json`, and optionally
dispatched via HMAC-SHA256-signed webhook if `OMNI_SENTINEL_WEBHOOK_URL` is configured
(HTTPS or localhost only).
"""

from __future__ import annotations

import argparse
import hashlib
import hmac
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

APP_ROOT = os.path.dirname(os.path.abspath(__file__))
if APP_ROOT not in sys.path:
    sys.path.insert(0, APP_ROOT)

VAR_DIR = os.path.join(APP_ROOT, "vardata")
os.makedirs(VAR_DIR, exist_ok=True)

TEE_STATUS_FILE = os.path.join(VAR_DIR, "tee_tpm_attestation_status.json")
AUDIT_PIPELINE_FILE = os.path.join(VAR_DIR, "attestation_audit_pipeline.jsonl")
VALIDATION_REPORT_FILE = os.path.join(VAR_DIR, "tee_tpm_validation_report.json")
ALERTS_FILE = os.path.join(VAR_DIR, "alerts.json")

GENESIS_HASH = "0" * 64


def _load_json(path: str, default: Any) -> Any:
    if os.path.exists(path):
        try:
            with open(path, "r", encoding="utf-8") as fh:
                return json.load(fh)
        except Exception:
            return default
    return default


def _save_json(path: str, payload: Any) -> None:
    tmp_path = f"{path}.tmp"
    with open(tmp_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, indent=2)
    os.replace(tmp_path, path)


def _canonical_json(obj: Dict[str, Any]) -> str:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"))


def _compute_entry_hash(prev_hash: str, record: Dict[str, Any]) -> str:
    material = f"{prev_hash}|{_canonical_json(record)}".encode("utf-8")
    return hashlib.sha256(material).hexdigest()


def _read_last_chain_hash(pipeline_path: str = AUDIT_PIPELINE_FILE) -> tuple[str, int]:
    if not os.path.exists(pipeline_path):
        return GENESIS_HASH, 0
    last_hash = GENESIS_HASH
    count = 0
    with open(pipeline_path, "r", encoding="utf-8") as fh:
        for line in fh:
            raw = line.strip()
            if not raw:
                continue
            try:
                parsed = json.loads(raw)
                last_hash = str(parsed.get("entry_hash") or last_hash)
                count += 1
            except Exception:
                continue
    return last_hash, count


def append_audit_pipeline_entry(
    event_type: str,
    severity: str,
    summary: str,
    details: Dict[str, Any],
    pipeline_path: str = AUDIT_PIPELINE_FILE,
) -> Dict[str, Any]:
    prev_hash, seq = _read_last_chain_hash(pipeline_path)
    record: Dict[str, Any] = {
        "seq": seq + 1,
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "event_type": event_type,
        "severity": severity,
        "summary": summary,
        "details": details,
        "prev_hash": prev_hash,
    }
    entry_hash = _compute_entry_hash(prev_hash, record)
    envelope = {**record, "entry_hash": entry_hash}
    with open(pipeline_path, "a", encoding="utf-8") as fh:
        fh.write(_canonical_json(envelope) + "\n")
    return envelope


def verify_audit_pipeline_chain(pipeline_path: str = AUDIT_PIPELINE_FILE) -> Dict[str, Any]:
    if not os.path.exists(pipeline_path):
        return {
            "intact": True,
            "entries_checked": 0,
            "head_hash": GENESIS_HASH,
            "broken_at_seq": None,
            "reason": "Audit pipeline has no entries yet.",
        }
    expected_prev = GENESIS_HASH
    checked = 0
    with open(pipeline_path, "r", encoding="utf-8") as fh:
        for line in fh:
            raw = line.strip()
            if not raw:
                continue
            try:
                envelope = json.loads(raw)
            except Exception:
                return {
                    "intact": False,
                    "entries_checked": checked,
                    "head_hash": expected_prev,
                    "broken_at_seq": checked + 1,
                    "reason": "Malformed JSON line in audit pipeline.",
                }
            claimed_prev = str(envelope.get("prev_hash") or "")
            claimed_hash = str(envelope.get("entry_hash") or "")
            record = {k: v for k, v in envelope.items() if k != "entry_hash"}
            recomputed = _compute_entry_hash(claimed_prev, record)
            if not hmac.compare_digest(claimed_prev, expected_prev) or not hmac.compare_digest(claimed_hash, recomputed):
                return {
                    "intact": False,
                    "entries_checked": checked,
                    "head_hash": expected_prev,
                    "broken_at_seq": envelope.get("seq", checked + 1),
                    "reason": "Hash chain linkage or digest mismatch detected.",
                }
            expected_prev = claimed_hash
            checked += 1
    return {
        "intact": True,
        "entries_checked": checked,
        "head_hash": expected_prev,
        "broken_at_seq": None,
        "reason": f"All {checked} hash-chained audit entries verified intact.",
    }


def _is_safe_webhook_url(url: str) -> bool:
    try:
        parsed = urllib.parse.urlparse(url)
        if parsed.scheme == "https":
            return bool(parsed.hostname)
        if parsed.scheme == "http" and parsed.hostname in ("localhost", "127.0.0.1"):
            return True
        return False
    except Exception:
        return False


def _dispatch_signed_deviation_webhook(event_payload: Dict[str, Any]) -> Dict[str, Any]:
    webhook_url = os.environ.get("OMNI_SENTINEL_WEBHOOK_URL", "").strip()
    webhook_secret = os.environ.get("OMNI_SENTINEL_WEBHOOK_SECRET", "").strip()
    if not webhook_url:
        return {"dispatched": False, "reason": "OMNI_SENTINEL_WEBHOOK_URL not configured."}
    if not _is_safe_webhook_url(webhook_url):
        return {"dispatched": False, "reason": "Webhook URL rejected (must be HTTPS or localhost)."}
    body = _canonical_json(event_payload).encode("utf-8")
    headers = {"Content-Type": "application/json", "User-Agent": "OmniSentinel-AttestationValidator/1.0"}
    if webhook_secret:
        sig = hmac.new(webhook_secret.encode("utf-8"), body, hashlib.sha256).hexdigest()
        headers["X-OmniSentinel-Signature"] = f"sha256={sig}"
    req = urllib.request.Request(webhook_url, data=body, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            return {"dispatched": True, "status_code": resp.status}
    except urllib.error.URLError as exc:
        return {"dispatched": False, "reason": f"Webhook delivery error: {exc}"}


def _append_alert(severity: str, title: str, details: Dict[str, Any]) -> None:
    alerts = _load_json(ALERTS_FILE, [])
    if not isinstance(alerts, list):
        alerts = []
    alert = {
        "id": f"ATTN-{int(time.time() * 1000)}",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "alert_type": "TEE_TPM_PCR_MATCH_DEVIATION",
        "severity": severity,
        "title": title,
        "details": details,
        "acknowledged": False,
    }
    alerts.insert(0, alert)
    _save_json(ALERTS_FILE, alerts[:200])


def run_validation_cycle(
    max_quote_latency_ms: float = 5.0,
    simulate_deviation_node: Optional[str] = None,
    persist_report: bool = True,
) -> Dict[str, Any]:
    now_iso = datetime.now(timezone.utc).isoformat()
    raw_nodes = _load_json(TEE_STATUS_FILE, [])
    nodes: List[Dict[str, Any]] = [dict(n) for n in raw_nodes] if isinstance(raw_nodes, list) else []

    if simulate_deviation_node and nodes:
        target = simulate_deviation_node.upper()
        matched = False
        for node in nodes:
            if str(node.get("node_id", "")).upper() == target or target == "ANY":
                node["pcr_match"] = "FALSE"
                node["observed_digest"] = "0xDEADBEEF_PCR_DRIFT_DETECTED"
                matched = True
                break
        if not matched:
            nodes[0]["pcr_match"] = "FALSE"
            nodes[0]["observed_digest"] = "0xDEADBEEF_PCR_DRIFT_DETECTED"

    deviations: List[Dict[str, Any]] = []
    verified_nodes: List[str] = []

    for node in nodes:
        node_id = str(node.get("node_id") or "UNKNOWN")
        enclave_type = str(node.get("enclave_type") or "UNKNOWN")
        pcr_match = str(node.get("pcr_match") or "FALSE").strip().upper()
        expected_digest = str(node.get("expected_digest") or "")
        observed_digest = str(node.get("observed_digest") or "")
        latency_ms = float(node.get("latency_ms") or 0.0)

        pcr_ok = pcr_match == "TRUE"
        digest_ok = bool(expected_digest) and hmac.compare_digest(expected_digest, observed_digest)
        latency_ok = latency_ms <= max_quote_latency_ms

        if pcr_ok and digest_ok:
            verified_nodes.append(node_id)
            if not latency_ok:
                deviations.append({
                    "node_id": node_id,
                    "enclave_type": enclave_type,
                    "severity": "WARNING",
                    "kind": "QUOTE_LATENCY_EXCEEDED",
                    "pcr_match": pcr_match,
                    "expected_digest": expected_digest,
                    "observed_digest": observed_digest,
                    "latency_ms": latency_ms,
                    "sla_ms": max_quote_latency_ms,
                    "reason": f"Quote latency {latency_ms:.2f}ms exceeded SLA {max_quote_latency_ms:.2f}ms.",
                })
        else:
            kind = "PCR_MATCH_NOT_TRUE" if not pcr_ok else "DIGEST_MISMATCH"
            deviations.append({
                "node_id": node_id,
                "enclave_type": enclave_type,
                "severity": "CRITICAL",
                "kind": kind,
                "pcr_match": pcr_match,
                "expected_digest": expected_digest,
                "observed_digest": observed_digest,
                "latency_ms": latency_ms,
                "sla_ms": max_quote_latency_ms,
                "reason": (
                    f"Strict PCR_MATCH=TRUE invariant violated (got '{pcr_match}')."
                    if not pcr_ok
                    else "Expected vs observed PCR/RTMR digest mismatch."
                ),
            })

    critical_count = sum(1 for d in deviations if d["severity"] == "CRITICAL")
    warning_count = sum(1 for d in deviations if d["severity"] == "WARNING")
    overall_status = (
        "CRITICAL_DEVIATION"
        if critical_count > 0
        else "WARNING"
        if warning_count > 0
        else "NO_NODES"
        if not nodes
        else "STRICT_PASS"
    )

    pipeline_events: List[Dict[str, Any]] = []
    webhook_result: Optional[Dict[str, Any]] = None
    if persist_report:
        if deviations:
            for dev in deviations:
                entry = append_audit_pipeline_entry(
                    event_type=f"ATTESTATION_{dev['kind']}",
                    severity=dev["severity"],
                    summary=f"{dev['node_id']} ({dev['enclave_type']}): {dev['reason']}",
                    details=dev,
                )
                pipeline_events.append(entry)
            if critical_count > 0:
                title = f"TEE/TPM Strict Attestation Failed: {critical_count} PCR_MATCH deviation(s)"
                _append_alert("CRITICAL", title, {"deviations": deviations, "checked_at_utc": now_iso})
                webhook_result = _dispatch_signed_deviation_webhook({
                    "event_type": "TEE_TPM_PCR_MATCH_DEVIATION",
                    "timestamp_utc": now_iso,
                    "overall_status": overall_status,
                    "critical_count": critical_count,
                    "deviations": deviations,
                })
        else:
            entry = append_audit_pipeline_entry(
                event_type="ATTESTATION_SWEEP_VERIFIED",
                severity="INFO",
                summary=f"All {len(verified_nodes)}/{len(nodes)} TEE/TPM nodes satisfied PCR_MATCH=TRUE.",
                details={
                    "total_nodes": len(nodes),
                    "verified_nodes": len(verified_nodes),
                    "max_quote_latency_ms": max_quote_latency_ms,
                },
            )
            pipeline_events.append(entry)

    chain_status = verify_audit_pipeline_chain()
    report = {
        "checked_at_utc": now_iso,
        "validator_version": "tee_tpm_attestation_validator v1.0",
        "required_invariant": "PCR_MATCH=TRUE",
        "overall_status": overall_status,
        "total_nodes": len(nodes),
        "verified_nodes": len(verified_nodes),
        "critical_deviations": critical_count,
        "warning_deviations": warning_count,
        "deviations": deviations,
        "audit_pipeline_chain": chain_status,
        "recent_pipeline_events": pipeline_events[-10:],
        "webhook_dispatch": webhook_result,
    }
    if persist_report:
        _save_json(VALIDATION_REPORT_FILE, report)
    return report


def get_latest_validation_report() -> Dict[str, Any]:
    report = _load_json(VALIDATION_REPORT_FILE, None)
    if not isinstance(report, dict):
        return run_validation_cycle(persist_report=False)
    report["audit_pipeline_chain"] = verify_audit_pipeline_chain()
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description="Periodic TEE/TPM PCR_MATCH=TRUE Attestation Validator")
    parser.add_argument("--once", action="store_true", help="Run a single validation cycle and exit")
    parser.add_argument("--interval", type=int, default=30, help="Validation interval in seconds (default: 30)")
    parser.add_argument("--max-latency-ms", type=float, default=5.0, help="Max quote latency SLA in ms")
    parser.add_argument("--verify-chain", action="store_true", help="Verify SHA-256 audit pipeline hash chain and exit")
    parser.add_argument("--simulate-deviation", type=str, default=None, help="Simulate PCR_MATCH=FALSE on a node ID")
    args = parser.parse_args()

    if args.verify_chain:
        result = verify_audit_pipeline_chain()
        print(json.dumps(result, indent=2))
        return 0 if result["intact"] else 1

    if args.once:
        report = run_validation_cycle(
            max_quote_latency_ms=args.max_latency_ms,
            simulate_deviation_node=args.simulate_deviation,
            persist_report=not bool(args.simulate_deviation),
        )
        print(json.dumps(report, indent=2))
        return 0 if report["critical_deviations"] == 0 else 2

    interval = max(5, args.interval)
    print(f"[tee_tpm_attestation_validator] Starting periodic PCR_MATCH=TRUE validation every {interval}s")
    try:
        while True:
            report = run_validation_cycle(max_quote_latency_ms=args.max_latency_ms)
            print(
                f"[{report['checked_at_utc']}] status={report['overall_status']} "
                f"verified={report['verified_nodes']}/{report['total_nodes']} "
                f"critical={report['critical_deviations']} chain_intact={report['audit_pipeline_chain']['intact']}",
                flush=True,
            )
            time.sleep(interval)
    except KeyboardInterrupt:
        print("[tee_tpm_attestation_validator] Stopped.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
