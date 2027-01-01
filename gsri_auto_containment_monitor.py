#!/usr/bin/env python3
"""
gsri_auto_containment_monitor.py — Automated G-SRI Monitoring & Containment Protocol Engine.

Continuously evaluates Global Systemic Risk Index (G-SRI) telemetry snapshots,
dispatches high-priority alerts via environment-configured webhooks when thresholds
are breached, and records containment protocol activations (SCRAM freeze, EAIP L=0 lock,
WORM emergency seal) to `vardata/gsri_containment_events.jsonl`.
"""

from __future__ import annotations

import argparse
import hashlib
import hmac
import json
import os
import time
import urllib.request
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

APP_ROOT = os.path.dirname(os.path.abspath(__file__))
VAR_DIR = os.path.join(APP_ROOT, "vardata")
SNAPSHOT_FILE = os.path.join(VAR_DIR, "telemetry_snapshot.json")
EVENTS_LOG = os.path.join(VAR_DIR, "gsri_containment_events.jsonl")
CONTAINMENT_STATE_FILE = os.path.join(VAR_DIR, "gsri_containment_state.json")

WARN_THRESHOLD = float(os.environ.get("OMNI_GSRI_WARN", "0.40"))
CRIT_THRESHOLD = float(os.environ.get("OMNI_GSRI_CRIT", "0.65"))


def _read_snapshot() -> Dict[str, Any]:
    if not os.path.exists(SNAPSHOT_FILE):
        return {"g_sri": 0.0, "delta_drift": 0.0, "source": "missing_snapshot"}
    with open(SNAPSHOT_FILE, "r", encoding="utf-8") as fh:
        return json.load(fh)


def evaluate_gsri_and_plan_containment(
    snapshot: Dict[str, Any],
    warn_threshold: float = WARN_THRESHOLD,
    crit_threshold: float = CRIT_THRESHOLD,
) -> Dict[str, Any]:
    now_iso = datetime.now(timezone.utc).isoformat()
    gsri = float(snapshot.get("g_sri") or 0.0)
    delta_drift = float(snapshot.get("delta_drift") or 0.0)

    protocols: List[str] = []
    severity = "NOMINAL"
    containment_engaged = False
    delegation_ceiling = 5

    if gsri >= crit_threshold:
        severity = "CRITICAL"
        containment_engaged = True
        delegation_ceiling = 0
        protocols = [
            "TIER1_SCRAM_FREEZE_48MS",
            "EAIP_DELEGATION_LOCK_L0",
            "PQC_WORM_EMERGENCY_SEAL",
            "DORA_ART19_NOTIFY_QUEUE",
        ]
    elif gsri >= warn_threshold:
        severity = "WARNING"
        delegation_ceiling = 2
        protocols = [
            "PREARM_CIRCUIT_BREAKER",
            "EAIP_DELEGATION_CAP_L2",
            "ELEVATE_POLLING_1S",
        ]

    return {
        "event_id": f"GSRI-CONT-{int(time.time() * 1000) % 1000000:06d}",
        "evaluated_at_utc": now_iso,
        "g_sri": round(gsri, 4),
        "delta_drift": round(delta_drift, 4),
        "warning_threshold": warn_threshold,
        "critical_threshold": crit_threshold,
        "severity": severity,
        "containment_engaged": containment_engaged,
        "eaip_delegation_ceiling": delegation_ceiling,
        "protocols_triggered": protocols,
        "source": snapshot.get("source", "telemetry_snapshot.json"),
    }


def _dispatch_webhook_alert(event: Dict[str, Any]) -> str:
    url = os.environ.get("OMNI_SENTINEL_WEBHOOK_URL", "").strip()
    if not url:
        return "SPOOLED_LOCAL_NO_WEBHOOK_URL"
    if not (url.startswith("https://") or url.startswith("http://127.0.0.1") or url.startswith("http://localhost")):
        return "BLOCKED_INSECURE_SCHEME"

    body = json.dumps(event, sort_keys=True).encode("utf-8")
    secret = os.environ.get("OMNI_SENTINEL_WEBHOOK_SECRET", "").strip()
    headers = {"Content-Type": "application/json", "X-Omni-Event": event["severity"]}
    if secret:
        sig = hmac.new(secret.encode("utf-8"), body, hashlib.sha256).hexdigest()
        headers["X-Omni-Signature-256"] = f"sha256={sig}"

    req = urllib.request.Request(url, data=body, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            return f"DELIVERED_HTTP_{resp.status}"
    except Exception as exc:
        return f"DELIVERY_FAILED:{exc.__class__.__name__}"


def run_once(gsri_override: Optional[float] = None) -> Dict[str, Any]:
    snap = _read_snapshot()
    if gsri_override is not None:
        snap = {**snap, "g_sri": gsri_override, "source": "cli_override"}

    event = evaluate_gsri_and_plan_containment(snap)
    if event["severity"] in ("WARNING", "CRITICAL"):
        event["alert_dispatch_status"] = _dispatch_webhook_alert(event)
        os.makedirs(VAR_DIR, exist_ok=True)
        with open(EVENTS_LOG, "a", encoding="utf-8") as fh:
            fh.write(json.dumps(event) + "\n")
    else:
        event["alert_dispatch_status"] = "NO_ALERT_NEEDED"

    os.makedirs(VAR_DIR, exist_ok=True)
    with open(CONTAINMENT_STATE_FILE, "w", encoding="utf-8") as fh:
        json.dump(event, fh, indent=2)
    return event


def main() -> int:
    parser = argparse.ArgumentParser(description="Automated G-SRI Monitoring & Containment Protocol Engine")
    parser.add_argument("--once", action="store_true", help="Evaluate once and exit")
    parser.add_argument("--interval", type=int, default=15, help="Polling interval in seconds (default: 15)")
    parser.add_argument("--gsri-override", type=float, default=None, help="Override G-SRI value for testing")
    args = parser.parse_args()

    if args.once:
        result = run_once(args.gsri_override)
        print(json.dumps(result, indent=2))
        return 0

    while True:
        result = run_once(args.gsri_override)
        print(json.dumps(result))
        time.sleep(max(2, args.interval))


if __name__ == "__main__":
    raise SystemExit(main())
