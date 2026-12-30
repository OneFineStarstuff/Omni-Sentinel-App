#!/usr/bin/env python3
"""
Omni-Sentinel Continuous Security Operations (SecOps) Alerter
-------------------------------------------------------------
Continuously monitors:
  1. Global Systemic Risk Index (G-SRI) from snapshot file or HTTPS/HTTP telemetry endpoint.
  2. Hardware TEE / TPM attestation status (PCR_MATCH) from snapshot file or endpoint.

When safety thresholds are exceeded or any node reports PCR_MATCH != TRUE,
this daemon computes SHA3-384 / FIPS 204 style proof digests and dispatches
high-priority alerts to configured Security Operations channels (Slack,
PagerDuty Events v2, or generic HTTPS webhook) with cooldown deduplication.

Security notes:
  - Reads all webhook URLs and HMAC secrets from environment variables ONLY
    (OMNI_SENTINEL_SLACK_WEBHOOK, OMNI_SENTINEL_PAGERDUTY_WEBHOOK,
    OMNI_SENTINEL_WEBHOOK_URL, OMNI_SENTINEL_HMAC_SECRET).
  - Reuses validate_webhook_url() from omni_sentinel_alert_module to block
    unsafe hosts, private IPs, and cloud metadata endpoints.
  - Appends structured JSONL forensic alert events to vardata/secops_alert_events.jsonl.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import signal
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from omni_sentinel_alert_module import (
    _compute_cryptographic_proofs,
    _format_destination_payload,
    validate_webhook_url,
)

DEFAULT_TELEMETRY_PATH = Path("vardata/telemetry_snapshot.json")
DEFAULT_ATTESTATION_PATH = Path("vardata/tee_tpm_attestation_status.json")
DEFAULT_ALERT_LOG_PATH = Path("vardata/secops_alert_events.jsonl")

_SHUTDOWN_REQUESTED = False


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _handle_signal(_signum: int, _frame: Any) -> None:
    global _SHUTDOWN_REQUESTED
    _SHUTDOWN_REQUESTED = True


def _load_json_source(
    file_path: Path, url: Optional[str], timeout_sec: float = 4.0
) -> Tuple[Optional[Dict[str, Any]], str]:
    """Load telemetry or attestation JSON from optional URL or local snapshot file."""
    if url:
        safe, reason = validate_webhook_url(url)
        if not safe:
            return None, f"blocked_source_url:{reason}"
        req = urllib.request.Request(url, headers={"Accept": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
                raw = resp.read().decode("utf-8")
            parsed = json.loads(raw)
            if isinstance(parsed, dict):
                return parsed, f"url:{url}"
            return None, "invalid_json_object_from_url"
        except Exception as exc:
            return None, f"url_fetch_error:{exc}"

    if not file_path.exists():
        return None, f"missing_file:{file_path}"

    try:
        parsed = json.loads(file_path.read_text(encoding="utf-8"))
        if isinstance(parsed, dict):
            return parsed, f"file:{file_path}"
        return None, f"invalid_json_object_in_file:{file_path}"
    except Exception as exc:
        return None, f"file_read_error:{exc}"


def _extract_gsri(payload: Optional[Dict[str, Any]]) -> Optional[float]:
    if not payload:
        return None
    for key in ("g_sri", "gsri", "global_systemic_risk_index"):
        val = payload.get(key)
        if isinstance(val, (int, float)):
            return float(val)
    metrics = payload.get("metrics")
    if isinstance(metrics, dict):
        for key in ("g_sri", "gsri"):
            val = metrics.get(key)
            if isinstance(val, (int, float)):
                return float(val)
    return None


def _extract_attestation_nodes(payload: Optional[Dict[str, Any]]) -> List[Dict[str, Any]]:
    if not payload:
        return []
    for key in ("nodes", "enclaves", "enclave_nodes", "attestations"):
        items = payload.get(key)
        if isinstance(items, list):
            return [item for item in items if isinstance(item, dict)]
    if "pcr_match" in payload:
        return [payload]
    return []


def _find_pcr_failures(nodes: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    failures: List[Dict[str, Any]] = []
    for node in nodes:
        raw_match = str(node.get("pcr_match", "")).strip().upper()
        expected = node.get("expected_digest")
        observed = node.get("observed_digest")
        digest_mismatch = (
            expected is not None and observed is not None and str(expected) != str(observed)
        )
        if raw_match != "TRUE" or digest_mismatch:
            failures.append(
                {
                    "node_id": str(node.get("node_id", "UNKNOWN_ENCLAVE")),
                    "enclave_type": str(node.get("enclave_type", "TEE/TPM")),
                    "pcr_match": raw_match or "MISSING",
                    "digest_mismatch": digest_mismatch,
                }
            )
    return failures


def _resolve_channels(cli_webhook_url: Optional[str]) -> List[Tuple[str, str]]:
    channels: List[Tuple[str, str]] = []
    slack_url = os.getenv("OMNI_SENTINEL_SLACK_WEBHOOK", "").strip()
    pd_url = os.getenv("OMNI_SENTINEL_PAGERDUTY_WEBHOOK", "").strip()
    generic_url = (
        cli_webhook_url.strip()
        if cli_webhook_url
        else os.getenv("OMNI_SENTINEL_WEBHOOK_URL", "").strip()
    )
    if slack_url:
        channels.append(("SLACK", slack_url))
    if pd_url:
        channels.append(("PAGERDUTY", pd_url))
    if generic_url:
        channels.append(("GENERIC", generic_url))
    return channels


def _dispatch_channel_alert(
    kind: str,
    url: str,
    base_payload: Dict[str, Any],
    incident_id: str,
    timestamp_utc: str,
    hmac_secret: str,
    dry_run: bool,
    timeout_sec: float = 4.0,
) -> Dict[str, Any]:
    safe, reason = validate_webhook_url(url)
    if not safe:
        return {
            "channel": kind,
            "status": "BLOCKED_UNSAFE_URL",
            "reason": reason,
            "http_status": None,
        }

    formatted = _format_destination_payload(kind, base_payload, incident_id, timestamp_utc)
    proofs = _compute_cryptographic_proofs(formatted, hmac_secret)

    if dry_run:
        return {
            "channel": kind,
            "status": "DRY_RUN_READY",
            "http_status": None,
            "hmac_configured": proofs["server_secret_configured"],
            "sha3_384_prefix": proofs["sha3_384_proof_hash"][:16],
        }

    headers = {
        "Content-Type": "application/json",
        "User-Agent": "OmniSentinel-SecOps-ContinuousAlert/1.0",
        "X-OmniSentinel-Incident-Id": incident_id,
        "X-OmniSentinel-Destination": kind,
        "X-OmniSentinel-Timestamp": timestamp_utc,
        "X-OmniSentinel-Signature": proofs["hmac_signature"],
        "X-Sentinel-PQC-Seal": proofs["signature_fips_204"],
    }
    req = urllib.request.Request(
        url,
        data=proofs["canonical_payload_json"].encode("utf-8"),
        headers=headers,
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
            code = int(resp.getcode() or 200)
            return {
                "channel": kind,
                "status": "DELIVERED" if 200 <= code < 300 else f"HTTP_{code}",
                "http_status": code,
                "sha3_384_prefix": proofs["sha3_384_proof_hash"][:16],
            }
    except urllib.error.HTTPError as exc:
        return {
            "channel": kind,
            "status": f"HTTP_ERROR_{exc.code}",
            "http_status": int(exc.code),
            "reason": str(exc.reason),
        }
    except Exception as exc:
        return {
            "channel": kind,
            "status": "DISPATCH_ERROR",
            "http_status": None,
            "reason": str(exc),
        }


def _append_jsonl_event(log_path: Path, event: Dict[str, Any]) -> None:
    log_path.parent.mkdir(parents=True, exist_ok=True)
    with log_path.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(event, sort_keys=True) + "\n")


def run_check_cycle(
    telemetry_path: Path,
    attestation_path: Path,
    telemetry_url: Optional[str],
    attestation_url: Optional[str],
    gsri_warning: float,
    gsri_critical: float,
    cooldown_seconds: int,
    alert_log_path: Path,
    cli_webhook_url: Optional[str],
    dry_run: bool,
    cooldown_state: Dict[str, float],
) -> Dict[str, Any]:
    now_ts = time.time()
    now_iso = _utc_now_iso()

    telemetry_data, telemetry_source = _load_json_source(telemetry_path, telemetry_url)
    attestation_data, attestation_source = _load_json_source(attestation_path, attestation_url)

    g_sri = _extract_gsri(telemetry_data)
    nodes = _extract_attestation_nodes(attestation_data)
    pcr_failures = _find_pcr_failures(nodes)

    breaches: List[Dict[str, Any]] = []
    if g_sri is not None and g_sri >= gsri_critical:
        breaches.append(
            {
                "code": "G_SRI_CRITICAL_BREACH",
                "severity": "CRITICAL",
                "summary": f"G-SRI={g_sri:.4f} >= critical threshold {gsri_critical:.4f}",
            }
        )
    elif g_sri is not None and g_sri >= gsri_warning:
        breaches.append(
            {
                "code": "G_SRI_WARNING_BREACH",
                "severity": "HIGH",
                "summary": f"G-SRI={g_sri:.4f} >= warning threshold {gsri_warning:.4f}",
            }
        )

    if pcr_failures:
        failed_ids = ", ".join(f["node_id"] for f in pcr_failures)
        breaches.append(
            {
                "code": "TEE_PCR_MATCH_FALSE",
                "severity": "CRITICAL",
                "summary": f"Attestation failure (PCR_MATCH!=TRUE) on enclave(s): {failed_ids}",
                "failed_nodes": pcr_failures,
            }
        )

    result: Dict[str, Any] = {
        "checked_at_utc": now_iso,
        "telemetry_source": telemetry_source,
        "attestation_source": attestation_source,
        "g_sri": g_sri,
        "nodes_checked": len(nodes),
        "pcr_failures_count": len(pcr_failures),
        "status": "NOMINAL" if not breaches else "ALERT_TRIGGERED",
        "breaches": breaches,
        "dispatches": [],
        "suppressed_by_cooldown": False,
    }

    if not breaches:
        return result

    dedup_key = hashlib.sha256(
        "|".join(sorted(b["code"] + ":" + b["summary"] for b in breaches)).encode("utf-8")
    ).hexdigest()[:16]
    last_sent = cooldown_state.get(dedup_key)
    if last_sent is not None and (now_ts - last_sent) < cooldown_seconds:
        result["status"] = "ALERT_SUPPRESSED_COOLDOWN"
        result["suppressed_by_cooldown"] = True
        return result

    cooldown_state[dedup_key] = now_ts
    priority = "CRITICAL" if any(b["severity"] == "CRITICAL" for b in breaches) else "HIGH"
    incident_id = f"SECOPS-{int(now_ts)}-{dedup_key[:6].upper()}"
    summary_text = "; ".join(b["summary"] for b in breaches)

    base_payload: Dict[str, Any] = {
        "schema": "omni-sentinel-secops-alert/v1",
        "incident_id": incident_id,
        "event": breaches[0]["code"],
        "priority": priority,
        "timestamp_utc": now_iso,
        "text": f"[{priority}] Omni-Sentinel SecOps Alert ({incident_id}): {summary_text}",
        "metrics": {
            "g_sri": g_sri,
            "gsri_warning": gsri_warning,
            "gsri_critical": gsri_critical,
            "nodes_checked": len(nodes),
            "pcr_failures": pcr_failures,
        },
    }

    hmac_secret = os.getenv("OMNI_SENTINEL_HMAC_SECRET", "") or os.getenv(
        "OMNI_SENTINEL_WEBHOOK_SECRET", ""
    )
    channels = _resolve_channels(cli_webhook_url)
    if not channels:
        result["dispatches"].append(
            {
                "channel": "LOCAL_LOG_ONLY",
                "status": "NO_WEBHOOK_ENV_CONFIGURED",
                "note": "Set OMNI_SENTINEL_SLACK_WEBHOOK, OMNI_SENTINEL_PAGERDUTY_WEBHOOK, or --webhook-url.",
            }
        )
    else:
        for kind, url in channels:
            dispatch = _dispatch_channel_alert(
                kind=kind,
                url=url,
                base_payload=base_payload,
                incident_id=incident_id,
                timestamp_utc=now_iso,
                hmac_secret=hmac_secret,
                dry_run=dry_run,
            )
            result["dispatches"].append(dispatch)

    proofs = _compute_cryptographic_proofs(base_payload, hmac_secret)
    event_record = {
        "incident_id": incident_id,
        "timestamp_utc": now_iso,
        "priority": priority,
        "dedup_key": dedup_key,
        "summary": summary_text,
        "g_sri": g_sri,
        "pcr_failures": pcr_failures,
        "sha3_384_proof_hash": proofs["sha3_384_proof_hash"],
        "signature_fips_204": proofs["signature_fips_204"],
        "dispatches": result["dispatches"],
        "dry_run": dry_run,
    }
    _append_jsonl_event(alert_log_path, event_record)
    return result


def parse_args(argv: Optional[List[str]] = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Continuously monitor Omni-Sentinel G-SRI and TEE/TPM PCR_MATCH status and alert SecOps."
    )
    parser.add_argument("--telemetry-file", type=Path, default=DEFAULT_TELEMETRY_PATH)
    parser.add_argument("--attestation-file", type=Path, default=DEFAULT_ATTESTATION_PATH)
    parser.add_argument("--telemetry-url", type=str, default=None)
    parser.add_argument("--attestation-url", type=str, default=None)
    parser.add_argument("--alert-log", type=Path, default=DEFAULT_ALERT_LOG_PATH)
    parser.add_argument("--webhook-url", type=str, default=None)
    parser.add_argument("--gsri-warning", type=float, default=0.40)
    parser.add_argument("--gsri-critical", type=float, default=0.65)
    parser.add_argument("--interval-seconds", type=float, default=15.0)
    parser.add_argument("--cooldown-seconds", type=int, default=300)
    parser.add_argument("--once", action="store_true", help="Run a single evaluation cycle and exit.")
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Evaluate and log alerts without making outbound webhook HTTP requests.",
    )
    return parser.parse_args(argv)


def main(argv: Optional[List[str]] = None) -> int:
    args = parse_args(argv)
    signal.signal(signal.SIGINT, _handle_signal)
    signal.signal(signal.SIGTERM, _handle_signal)

    cooldown_state: Dict[str, float] = {}
    exit_code = 0

    while not _SHUTDOWN_REQUESTED:
        cycle = run_check_cycle(
            telemetry_path=args.telemetry_file,
            attestation_path=args.attestation_file,
            telemetry_url=args.telemetry_url,
            attestation_url=args.attestation_url,
            gsri_warning=args.gsri_warning,
            gsri_critical=args.gsri_critical,
            cooldown_seconds=args.cooldown_seconds,
            alert_log_path=args.alert_log,
            cli_webhook_url=args.webhook_url,
            dry_run=args.dry_run,
            cooldown_state=cooldown_state,
        )
        print(json.dumps(cycle, sort_keys=True), flush=True)
        if cycle["status"] == "ALERT_TRIGGERED":
            exit_code = 2
        if args.once:
            break
        sleep_remaining = max(0.5, float(args.interval_seconds))
        while sleep_remaining > 0 and not _SHUTDOWN_REQUESTED:
            step = min(0.5, sleep_remaining)
            time.sleep(step)
            sleep_remaining -= step

    return exit_code


if __name__ == "__main__":
    sys.exit(main())
