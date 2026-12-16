#!/usr/bin/env python3
"""
omni_sentinel_60s_stream_monitor.py

Dedicated 60-second telemetry stream monitor for Omni-Sentinel.
Automatically interfaces with the Omni-Sentinel telemetry stream (or HTTP/JSON
snapshot fallback), evaluates the Global Systemic Risk Index (G-SRI [FICTIONAL])
and TEE/TPM PCR_MATCH hardware attestation status every 60 seconds, logs
structured alert entries (`vardata/omni_sentinel_60s_stream.log` and
`vardata/incident_audit_stream.jsonl`), and dispatches Slack/Email/Webhook
notifications + high-priority incident records when any safety threshold is exceeded.
"""

import argparse
import json
import logging
import os
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from logging.handlers import RotatingFileHandler
from typing import Any, Dict, List, Optional

import omni_sentinel_alert_module as alert_db
import omni_sentinel_alert_system as alert_sys
from omni_sentinel_gsri_tee_monitor import (
    DEFAULT_STREAM_ENDPOINT,
    DEFAULT_TELEMETRY_ENDPOINT,
    G_SRI_CRIT_THRESHOLD,
    G_SRI_WARN_THRESHOLD,
    poll_telemetry,
)
from omni_worm_tee_verifier import verify_tee_tpm_pcr_match

APP_ROOT = os.path.dirname(os.path.abspath(__file__))
VAR_DIR = os.path.join(APP_ROOT, "vardata")
os.makedirs(VAR_DIR, exist_ok=True)

STREAM_MONITOR_LOG = os.path.join(VAR_DIR, "omni_sentinel_60s_stream.log")
AUDIT_STREAM_JSONL = os.path.join(VAR_DIR, "incident_audit_stream.jsonl")
DEFAULT_POLL_INTERVAL_SECONDS = int(os.getenv("OMNI_60S_POLL_INTERVAL", "60"))


def _build_logger() -> logging.Logger:
    logger = logging.getLogger("omni_sentinel.stream60s")
    logger.setLevel(logging.INFO)
    logger.propagate = False
    if not logger.handlers:
        fmt = logging.Formatter("%(asctime)sZ [%(levelname)s] %(message)s", "%Y-%m-%dT%H:%M:%S")
        fh = RotatingFileHandler(STREAM_MONITOR_LOG, maxBytes=2 * 1024 * 1024, backupCount=3, encoding="utf-8")
        fh.setFormatter(fmt)
        sh = logging.StreamHandler(sys.stderr)
        sh.setFormatter(fmt)
        logger.addHandler(fh)
        logger.addHandler(sh)
    return logger


def _append_audit_jsonl(record: Dict[str, Any]) -> None:
    with open(AUDIT_STREAM_JSONL, "a", encoding="utf-8") as fh:
        fh.write(json.dumps(record, sort_keys=True) + "\n")


def read_telemetry_stream_frame(
    stream_url: str = DEFAULT_STREAM_ENDPOINT,
    telemetry_url: str = DEFAULT_TELEMETRY_ENDPOINT,
) -> Dict[str, Any]:
    """
    Attempt to read one telemetry JSON/SSE event frame from the Omni-Sentinel
    stream endpoint; fall back cleanly to HTTP JSON polling / local snapshot.
    """
    try:
        req = urllib.request.Request(
            stream_url,
            headers={"Accept": "text/event-stream, application/x-ndjson, application/json"},
        )
        with urllib.request.urlopen(req, timeout=3) as resp:
            for _ in range(10):
                raw_line = resp.readline().decode("utf-8", errors="replace").strip()
                if not raw_line:
                    continue
                if raw_line.startswith("data:"):
                    raw_line = raw_line[5:].strip()
                try:
                    parsed = json.loads(raw_line)
                    if isinstance(parsed, dict) and ("g_sri" in parsed or "s_sys" in parsed):
                        parsed["source"] = f"sse_stream:{stream_url}"
                        return parsed
                except ValueError:
                    continue
    except Exception:
        pass
    return poll_telemetry(telemetry_url)


def run_60s_check_cycle(
    logger: logging.Logger,
    stream_url: str = DEFAULT_STREAM_ENDPOINT,
    telemetry_url: str = DEFAULT_TELEMETRY_ENDPOINT,
    gsri_override: Optional[float] = None,
    simulate_pcr_mismatch_node: Optional[str] = None,
) -> Dict[str, Any]:
    now_iso = datetime.now(timezone.utc).isoformat()
    telemetry = read_telemetry_stream_frame(stream_url=stream_url, telemetry_url=telemetry_url)

    if gsri_override is not None:
        telemetry["g_sri"] = float(gsri_override)
        telemetry["override_applied"] = True

    g_sri = float(telemetry.get("g_sri", 0.0))
    tee_health = verify_tee_tpm_pcr_match()
    violated_nodes: List[Dict[str, Any]] = list(tee_health.get("violated_nodes", []))
    all_pcr_match = bool(tee_health.get("all_pcr_match_true", True))

    if simulate_pcr_mismatch_node:
        all_pcr_match = False
        violated_nodes.append(
            {
                "node_id": simulate_pcr_mismatch_node,
                "enclave_type": "SIMULATED_PCR_DRIFT",
                "pcr_match": "FALSE (SIMULATED_60S_CHECK)",
            }
        )

    gsri_breach = g_sri >= G_SRI_WARN_THRESHOLD
    gsri_critical = g_sri >= G_SRI_CRIT_THRESHOLD
    any_alert = gsri_breach or not all_pcr_match

    alert_ids: List[str] = []
    if any_alert:
        severity = "CRITICAL" if (gsri_critical or not all_pcr_match) else "WARNING"
        reasons: List[str] = []
        if gsri_breach:
            reasons.append(f"G-SRI={g_sri:.4f} >= {'crit 0.65' if gsri_critical else 'warn 0.40'}")
        if not all_pcr_match:
            failed_ids = ", ".join(str(n.get("node_id", "UNKNOWN")) for n in violated_nodes)
            reasons.append(f"TEE/TPM PCR_MATCH=FALSE ({failed_ids})")

        title = "60s Stream Monitor Breach: " + " | ".join(reasons)
        remediation = (
            "Engage PB-01 cgroup throttle (<=48ms), clamp EAIP delegation depth L<=2, "
            "cordon any PCR_MATCH!=TRUE node, and revoke ML-KEM-1024 session keys."
        )
        logger.error("ALERT_TRIGGERED %s", title)
        _append_audit_jsonl(
            {
                "timestamp_utc": now_iso,
                "source": "omni_sentinel_60s_stream_monitor",
                "event": "STREAM_60S_THRESHOLD_OR_PCR_BREACH",
                "severity": severity,
                "g_sri": g_sri,
                "all_pcr_match_true": all_pcr_match,
                "violated_nodes": violated_nodes,
                "recommended_action": remediation,
            }
        )

        dispatched = alert_sys.create_and_dispatch_alert(
            alert_type="STREAM_60S_GSRI_OR_TEE_BREACH",
            severity=severity,
            title=title,
            details={
                "g_sri": g_sri,
                "gsri_warn": G_SRI_WARN_THRESHOLD,
                "gsri_crit": G_SRI_CRIT_THRESHOLD,
                "all_pcr_match_true": all_pcr_match,
                "violated_nodes": violated_nodes,
                "telemetry_source": telemetry.get("source", "unknown"),
            },
            recommended_action=remediation,
        )
        if isinstance(dispatched, dict) and dispatched.get("alert_id"):
            alert_ids.append(dispatched["alert_id"])

        failed_node_str = ", ".join(str(n.get("node_id", "UNKNOWN")) for n in violated_nodes) if violated_nodes else None
        alert_db.log_high_priority_incident(
            alert_type="STREAM_60S_MONITOR_BREACH",
            priority=severity,
            deviation_summary=title,
            remediation_actions=[remediation],
            g_sri=g_sri,
            threshold_limit=G_SRI_CRIT_THRESHOLD if gsri_critical else G_SRI_WARN_THRESHOLD,
            tee_node_id=failed_node_str,
            pcr_match="FALSE" if not all_pcr_match else "TRUE",
        )
    else:
        logger.info(
            "NOMINAL 60s tick | G-SRI=%.4f | TEE_TPM_PCR_MATCH=TRUE (%s nodes)",
            g_sri,
            tee_health.get("total_nodes", 7),
        )

    return {
        "checked_at_utc": now_iso,
        "interval_seconds": DEFAULT_POLL_INTERVAL_SECONDS,
        "status": "ALERT_TRIGGERED" if any_alert else "NOMINAL",
        "g_sri": g_sri,
        "thresholds": {"warn": G_SRI_WARN_THRESHOLD, "crit": G_SRI_CRIT_THRESHOLD},
        "tee_pcr_match_all_true": all_pcr_match,
        "violated_nodes": violated_nodes,
        "alert_ids": alert_ids,
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Omni-Sentinel 60-second telemetry stream monitor for G-SRI and TEE/TPM PCR_MATCH."
    )
    parser.add_argument("--interval", type=int, default=DEFAULT_POLL_INTERVAL_SECONDS, help="Check interval in seconds (default: 60).")
    parser.add_argument("--once", action="store_true", help="Run a single check cycle and exit.")
    parser.add_argument("--gsri-override", type=float, default=None, help="Simulated G-SRI override for verification.")
    parser.add_argument("--simulate-pcr-mismatch", type=str, default=None, help="Simulated violated TEE node ID.")
    args = parser.parse_args()

    logger = _build_logger()
    if args.once:
        summary = run_60s_check_cycle(
            logger=logger,
            gsri_override=args.gsri_override,
            simulate_pcr_mismatch_node=args.simulate_pcr_mismatch,
        )
        print(json.dumps(summary, indent=2))
        return 2 if summary["status"] == "ALERT_TRIGGERED" else 0

    logger.info("Starting Omni-Sentinel 60s stream monitor (interval=%ss)...", args.interval)
    while True:
        run_60s_check_cycle(logger=logger)
        time.sleep(max(5, args.interval))


if __name__ == "__main__":
    sys.exit(main())
