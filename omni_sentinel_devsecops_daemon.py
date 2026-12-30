#!/usr/bin/env python3
"""
Omni-Sentinel Automated DevSecOps Monitoring, Alerting & Daily Report Daemon
---------------------------------------------------------------------------
Monitors Omni-Sentinel telemetry dashboards and internal endpoints in real time:
  1. Tracks Global Systemic Risk Index (G-SRI) from snapshot file or HTTPS URL.
  2. Probes internal HTTPS dashboard/API health endpoints (SSRF-validated).
  3. Checks TEE/TPM hardware attestation parity (PCR_MATCH=TRUE).
  4. Triggers high-priority HMAC-SHA256 / FIPS-204-style signed webhook alerts
     to Slack, PagerDuty, or generic HTTPS endpoints on threshold breaches or
     endpoint outages (with cooldown deduplication).
  5. Generates daily DevSecOps summary reports (JSON + Markdown) on schedule
     or immediately via --generate-report-now.

Security rules:
  - Reads webhook URLs and HMAC signing secrets from environment variables ONLY:
    OMNI_SENTINEL_SLACK_WEBHOOK, OMNI_SENTINEL_PAGERDUTY_WEBHOOK,
    OMNI_SENTINEL_WEBHOOK_URL, OMNI_SENTINEL_HMAC_SECRET.
  - Reuses validate_webhook_url() from omni_sentinel_alert_module to block
    private IPs, localhost, and cloud metadata endpoints.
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
DEFAULT_SAMPLES_LOG_PATH = Path("vardata/devsecops_samples.jsonl")
DEFAULT_INCIDENTS_LOG_PATH = Path("vardata/devsecops_incidents.jsonl")
DEFAULT_REPORT_DIR = Path("vardata/daily_reports")

_SHUTDOWN_REQUESTED = False


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _handle_signal(_signum: int, _frame: Any) -> None:
    global _SHUTDOWN_REQUESTED
    _SHUTDOWN_REQUESTED = True


def _load_json(
    file_path: Path, url: Optional[str], timeout_sec: float = 4.0
) -> Tuple[Optional[Dict[str, Any]], str]:
    if url:
        safe, reason = validate_webhook_url(url)
        if not safe:
            return None, f"blocked_url:{reason}"
        req = urllib.request.Request(url, headers={"Accept": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                return (data if isinstance(data, dict) else None), f"url:{url}"
        except Exception as exc:
            return None, f"url_error:{exc}"
    if not file_path.exists():
        return None, f"missing:{file_path}"
    try:
        data = json.loads(file_path.read_text(encoding="utf-8"))
        return (data if isinstance(data, dict) else None), f"file:{file_path}"
    except Exception as exc:
        return None, f"read_error:{exc}"


def _probe_endpoint(url: str, timeout_sec: float = 4.0) -> Dict[str, Any]:
    safe, reason = validate_webhook_url(url)
    if not safe:
        return {"url": url, "ok": False, "status": "BLOCKED_UNSAFE_URL", "reason": reason, "latency_ms": 0}
    started = time.perf_counter()
    req = urllib.request.Request(url, method="GET", headers={"User-Agent": "OmniSentinel-DevSecOps/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
            code = int(resp.getcode() or 200)
            latency_ms = round((time.perf_counter() - started) * 1000, 1)
            return {
                "url": url,
                "ok": 200 <= code < 400,
                "status": f"HTTP_{code}",
                "http_status": code,
                "latency_ms": latency_ms,
            }
    except urllib.error.HTTPError as exc:
        latency_ms = round((time.perf_counter() - started) * 1000, 1)
        return {
            "url": url,
            "ok": False,
            "status": f"HTTP_{exc.code}",
            "http_status": int(exc.code),
            "latency_ms": latency_ms,
            "reason": str(exc.reason),
        }
    except Exception as exc:
        latency_ms = round((time.perf_counter() - started) * 1000, 1)
        return {
            "url": url,
            "ok": False,
            "status": "PROBE_ERROR",
            "latency_ms": latency_ms,
            "reason": str(exc),
        }


def _extract_gsri(data: Optional[Dict[str, Any]]) -> Optional[float]:
    if not data:
        return None
    for key in ("g_sri", "gsri", "global_systemic_risk_index"):
        val = data.get(key)
        if isinstance(val, (int, float)):
            return float(val)
    metrics = data.get("metrics")
    if isinstance(metrics, dict):
        for key in ("g_sri", "gsri"):
            val = metrics.get(key)
            if isinstance(val, (int, float)):
                return float(val)
    return None


def _find_pcr_failures(data: Optional[Dict[str, Any]]) -> Tuple[int, List[str]]:
    if not data:
        return 0, []
    nodes: List[Dict[str, Any]] = []
    for key in ("nodes", "enclaves", "enclave_nodes", "attestations"):
        val = data.get(key)
        if isinstance(val, list):
            nodes = [x for x in val if isinstance(x, dict)]
            break
    failed: List[str] = []
    for node in nodes:
        if str(node.get("pcr_match", "")).strip().upper() != "TRUE":
            failed.append(str(node.get("node_id", "UNKNOWN")))
    return len(nodes), failed


def _append_jsonl(path: Path, row: Dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(row, sort_keys=True) + "\n")


def _read_jsonl_for_date(path: Path, date_prefix: str) -> List[Dict[str, Any]]:
    if not path.exists():
        return []
    out: List[Dict[str, Any]] = []
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            obj = json.loads(line)
        except json.JSONDecodeError:
            continue
        if isinstance(obj, dict) and str(obj.get("timestamp_utc", "")).startswith(date_prefix):
            out.append(obj)
    return out


def _resolve_alert_channels(cli_webhook_url: Optional[str]) -> List[Tuple[str, str]]:
    channels: List[Tuple[str, str]] = []
    slack = os.getenv("OMNI_SENTINEL_SLACK_WEBHOOK", "").strip()
    pd = os.getenv("OMNI_SENTINEL_PAGERDUTY_WEBHOOK", "").strip()
    generic = (cli_webhook_url or os.getenv("OMNI_SENTINEL_WEBHOOK_URL", "")).strip()
    if slack:
        channels.append(("SLACK", slack))
    if pd:
        channels.append(("PAGERDUTY", pd))
    if generic:
        channels.append(("GENERIC", generic))
    return channels


def _dispatch_alert(
    channel: str,
    url: str,
    base_payload: Dict[str, Any],
    incident_id: str,
    timestamp_utc: str,
    secret: str,
    dry_run: bool,
) -> Dict[str, Any]:
    safe, reason = validate_webhook_url(url)
    if not safe:
        return {"channel": channel, "status": "BLOCKED_UNSAFE_URL", "reason": reason}
    formatted = _format_destination_payload(channel, base_payload, incident_id, timestamp_utc)
    proofs = _compute_cryptographic_proofs(formatted, secret)
    if dry_run:
        return {
            "channel": channel,
            "status": "DRY_RUN_READY",
            "sha3_384_prefix": proofs["sha3_384_proof_hash"][:16],
        }
    req = urllib.request.Request(
        url,
        data=proofs["canonical_payload_json"].encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "User-Agent": "OmniSentinel-DevSecOps/1.0",
            "X-OmniSentinel-Incident-Id": incident_id,
            "X-OmniSentinel-Signature": proofs["hmac_signature"],
            "X-Sentinel-PQC-Seal": proofs["signature_fips_204"],
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=4.0) as resp:
            code = int(resp.getcode() or 200)
            return {"channel": channel, "status": "DELIVERED" if 200 <= code < 300 else f"HTTP_{code}", "http_status": code}
    except Exception as exc:
        return {"channel": channel, "status": "DISPATCH_ERROR", "reason": str(exc)}


def generate_daily_summary_report(
    report_date_utc: str,
    samples_log: Path,
    incidents_log: Path,
    report_dir: Path,
) -> Dict[str, Any]:
    samples = _read_jsonl_for_date(samples_log, report_date_utc)
    incidents = _read_jsonl_for_date(incidents_log, report_date_utc)

    gsri_vals = [float(s["g_sri"]) for s in samples if isinstance(s.get("g_sri"), (int, float))]
    endpoint_probes = [
        p for s in samples for p in (s.get("endpoints") or []) if isinstance(p, dict)
    ]
    endpoint_ok = sum(1 for p in endpoint_probes if p.get("ok"))
    availability = (endpoint_ok / len(endpoint_probes) * 100.0) if endpoint_probes else 100.0

    critical_count = sum(1 for i in incidents if i.get("priority") == "CRITICAL")
    high_count = sum(1 for i in incidents if i.get("priority") == "HIGH")
    pcr_incident_count = sum(
        1 for i in incidents if any("PCR_MATCH" in str(b) for b in (i.get("breaches") or []))
    )

    report: Dict[str, Any] = {
        "schema": "omni-sentinel-devsecops-daily-report/v1",
        "report_date_utc": report_date_utc,
        "generated_at_utc": _utc_now().isoformat(),
        "sample_count": len(samples),
        "g_sri_stats": {
            "min": round(min(gsri_vals), 4) if gsri_vals else None,
            "avg": round(sum(gsri_vals) / len(gsri_vals), 4) if gsri_vals else None,
            "max": round(max(gsri_vals), 4) if gsri_vals else None,
        },
        "endpoint_availability_pct": round(availability, 2),
        "endpoint_probes_total": len(endpoint_probes),
        "incidents_total": len(incidents),
        "incidents_critical": critical_count,
        "incidents_high": high_count,
        "pcr_mismatch_incidents": pcr_incident_count,
    }
    proof = hashlib.sha3_384(json.dumps(report, sort_keys=True).encode("utf-8")).hexdigest()
    report["sha3_384_report_digest"] = proof

    report_dir.mkdir(parents=True, exist_ok=True)
    json_path = report_dir / f"devsecops_summary_{report_date_utc}.json"
    md_path = report_dir / f"devsecops_summary_{report_date_utc}.md"
    json_path.write_text(json.dumps(report, indent=2), encoding="utf-8")

    md_lines = [
        f"# Omni-Sentinel DevSecOps Daily Summary — {report_date_utc}",
        "",
        f"- **Generated (UTC):** {report['generated_at_utc']}",
        f"- **Telemetry Samples:** {report['sample_count']}",
        f"- **G-SRI (min / avg / max):** {report['g_sri_stats']['min']} / {report['g_sri_stats']['avg']} / {report['g_sri_stats']['max']}",
        f"- **Endpoint Availability:** {report['endpoint_availability_pct']}% ({endpoint_ok}/{len(endpoint_probes)} probes OK)",
        f"- **High-Priority Alerts:** {report['incidents_total']} total ({critical_count} CRITICAL, {high_count} HIGH)",
        f"- **TEE/TPM PCR_MATCH Incidents:** {pcr_incident_count}",
        f"- **SHA3-384 Integrity Digest:** `{proof}`",
        "",
    ]
    md_path.write_text("\n".join(md_lines), encoding="utf-8")
    report["json_path"] = str(json_path)
    report["markdown_path"] = str(md_path)
    return report


def run_monitor_cycle(
    telemetry_path: Path,
    attestation_path: Path,
    telemetry_url: Optional[str],
    endpoints: List[str],
    gsri_warn: float,
    gsri_crit: float,
    cooldown_seconds: int,
    samples_log: Path,
    incidents_log: Path,
    cli_webhook_url: Optional[str],
    dry_run: bool,
    cooldown_state: Dict[str, float],
) -> Dict[str, Any]:
    now_ts = time.time()
    now_iso = _utc_now().isoformat()

    t_data, t_src = _load_json(telemetry_path, telemetry_url)
    a_data, a_src = _load_json(attestation_path, None)
    g_sri = _extract_gsri(t_data)
    nodes_checked, pcr_failed_nodes = _find_pcr_failures(a_data)
    endpoint_results = [_probe_endpoint(ep) for ep in endpoints]

    breaches: List[str] = []
    priority = "NORMAL"
    if g_sri is not None and g_sri >= gsri_crit:
        breaches.append(f"G-SRI CRITICAL ({g_sri:.4f} >= {gsri_crit:.4f})")
        priority = "CRITICAL"
    elif g_sri is not None and g_sri >= gsri_warn:
        breaches.append(f"G-SRI WARNING ({g_sri:.4f} >= {gsri_warn:.4f})")
        priority = "HIGH"

    if pcr_failed_nodes:
        breaches.append(f"TEE/TPM PCR_MATCH!=TRUE ({', '.join(pcr_failed_nodes)})")
        priority = "CRITICAL"

    unhealthy_endpoints = [p["url"] for p in endpoint_results if not p.get("ok")]
    if unhealthy_endpoints:
        breaches.append(f"Endpoint degradation ({', '.join(unhealthy_endpoints)})")
        if priority == "NORMAL":
            priority = "HIGH"

    sample_record = {
        "timestamp_utc": now_iso,
        "telemetry_source": t_src,
        "attestation_source": a_src,
        "g_sri": g_sri,
        "nodes_checked": nodes_checked,
        "pcr_failed_nodes": pcr_failed_nodes,
        "endpoints": endpoint_results,
        "status": "NOMINAL" if not breaches else "ALERT",
    }
    _append_jsonl(samples_log, sample_record)

    result: Dict[str, Any] = {
        **sample_record,
        "priority": priority,
        "breaches": breaches,
        "dispatches": [],
        "suppressed_by_cooldown": False,
    }
    if not breaches:
        return result

    dedup_key = hashlib.sha256("|".join(sorted(breaches)).encode("utf-8")).hexdigest()[:16]
    if dedup_key in cooldown_state and (now_ts - cooldown_state[dedup_key]) < cooldown_seconds:
        result["suppressed_by_cooldown"] = True
        return result
    cooldown_state[dedup_key] = now_ts

    incident_id = f"DEVSEC-{int(now_ts)}-{dedup_key[:6].upper()}"
    summary_text = "; ".join(breaches)
    base_payload = {
        "schema": "omni-sentinel-devsecops-alert/v1",
        "incident_id": incident_id,
        "event": "G_SRI_DEVSECOPS_BREACH",
        "priority": priority,
        "timestamp_utc": now_iso,
        "text": f"[{priority}] Omni-Sentinel DevSecOps Alert ({incident_id}): {summary_text}",
        "metrics": {
            "g_sri": g_sri,
            "gsri_warn": gsri_warn,
            "gsri_crit": gsri_crit,
            "pcr_failed_nodes": pcr_failed_nodes,
            "unhealthy_endpoints": unhealthy_endpoints,
        },
    }
    secret = os.getenv("OMNI_SENTINEL_HMAC_SECRET", "") or os.getenv("OMNI_SENTINEL_WEBHOOK_SECRET", "")
    channels = _resolve_alert_channels(cli_webhook_url)
    if not channels:
        result["dispatches"].append({"channel": "LOCAL_ONLY", "status": "NO_WEBHOOK_ENV_CONFIGURED"})
    else:
        for ch, url in channels:
            result["dispatches"].append(_dispatch_alert(ch, url, base_payload, incident_id, now_iso, secret, dry_run))

    _append_jsonl(
        incidents_log,
        {
            "incident_id": incident_id,
            "timestamp_utc": now_iso,
            "priority": priority,
            "breaches": breaches,
            "g_sri": g_sri,
            "dispatches": result["dispatches"],
            "dry_run": dry_run,
        },
    )
    return result


def parse_args(argv: Optional[List[str]] = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Omni-Sentinel DevSecOps G-SRI & endpoint monitor with daily reports.")
    parser.add_argument("--telemetry-file", type=Path, default=DEFAULT_TELEMETRY_PATH)
    parser.add_argument("--attestation-file", type=Path, default=DEFAULT_ATTESTATION_PATH)
    parser.add_argument("--telemetry-url", type=str, default=None)
    parser.add_argument("--endpoint", action="append", default=[], help="HTTPS endpoint URL to health-check (repeatable).")
    parser.add_argument("--samples-log", type=Path, default=DEFAULT_SAMPLES_LOG_PATH)
    parser.add_argument("--incidents-log", type=Path, default=DEFAULT_INCIDENTS_LOG_PATH)
    parser.add_argument("--report-dir", type=Path, default=DEFAULT_REPORT_DIR)
    parser.add_argument("--webhook-url", type=str, default=None)
    parser.add_argument("--gsri-warn", type=float, default=0.40)
    parser.add_argument("--gsri-crit", type=float, default=0.65)
    parser.add_argument("--interval-seconds", type=float, default=30.0)
    parser.add_argument("--cooldown-seconds", type=int, default=300)
    parser.add_argument("--daily-report-hour-utc", type=int, default=9)
    parser.add_argument("--generate-report-now", action="store_true")
    parser.add_argument("--once", action="store_true")
    parser.add_argument("--dry-run", action="store_true")
    return parser.parse_args(argv)


def main(argv: Optional[List[str]] = None) -> int:
    args = parse_args(argv)
    signal.signal(signal.SIGINT, _handle_signal)
    signal.signal(signal.SIGTERM, _handle_signal)

    cooldown_state: Dict[str, float] = {}
    last_report_date: Optional[str] = None
    exit_code = 0

    while not _SHUTDOWN_REQUESTED:
        cycle = run_monitor_cycle(
            telemetry_path=args.telemetry_file,
            attestation_path=args.attestation_file,
            telemetry_url=args.telemetry_url,
            endpoints=args.endpoint,
            gsri_warn=args.gsri_warn,
            gsri_crit=args.gsri_crit,
            cooldown_seconds=args.cooldown_seconds,
            samples_log=args.samples_log,
            incidents_log=args.incidents_log,
            cli_webhook_url=args.webhook_url,
            dry_run=args.dry_run,
            cooldown_state=cooldown_state,
        )
        print(json.dumps(cycle, sort_keys=True), flush=True)
        if cycle["status"] == "ALERT":
            exit_code = 2

        now = _utc_now()
        today = now.strftime("%Y-%m-%d")
        if args.generate_report_now or (now.hour == args.daily_report_hour_utc and last_report_date != today):
            report = generate_daily_summary_report(today, args.samples_log, args.incidents_log, args.report_dir)
            print(json.dumps({"daily_report_generated": report}, sort_keys=True), flush=True)
            last_report_date = today

        if args.once:
            break
        remaining = max(0.5, float(args.interval_seconds))
        while remaining > 0 and not _SHUTDOWN_REQUESTED:
            time.sleep(min(0.5, remaining))
            remaining -= min(0.5, remaining)

    return exit_code


if __name__ == "__main__":
    sys.exit(main())
