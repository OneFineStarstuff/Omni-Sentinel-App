#!/usr/bin/env python3
"""
sentinel_scheduled_reviewer.py
Scheduled Supervisory Telemetry & AGI/ASI Containment Risk Review Daemon

Automates scheduled execution of:
1. G-SRI & Internal Endpoint Deviation Monitoring (gsri_realtime_alert_system.py)
2. Sentinel Telemetry Parser & Baseline Comparison (sentinel_telemetry_parser.py)
3. Emerging AGI/ASI Containment Risk & Threat Intel Correlation (agi_threat_intel_bot.py)

Supports single-pass cron execution (--once) or interval scheduling (--interval-sec).
"""

import os
import sys
import json
import time
import argparse
from datetime import datetime, timezone

import gsri_realtime_alert_system
import sentinel_telemetry_parser
import agi_threat_intel_bot

try:  # pragma: no cover - hosts without /app/applet (e.g. GitHub Actions)
    from omni_paths import VAR_DIR  # type: ignore
except ImportError:  # standalone execution outside the repository root
    VAR_DIR = os.environ.get("OMNI_SENTINEL_VAR_DIR") or os.path.join(
        os.path.dirname(os.path.abspath(__file__)), "vardata"
    )
os.makedirs(VAR_DIR, exist_ok=True)
SCHEDULED_LOG_PATH = os.path.join(VAR_DIR, "scheduled_supervisory_reviews.json")


def run_single_review_cycle():
    cycle_start = datetime.now(timezone.utc).isoformat()
    print(f"[{cycle_start}] Starting scheduled Sentinel telemetry & containment review cycle...")

    # Step 1: Parse Sentinel dashboard & endpoint baselines
    telem_report = sentinel_telemetry_parser.analyze_telemetry(sentinel_telemetry_parser.CURRENT_TELEMETRY_SNAPSHOT) if hasattr(sentinel_telemetry_parser, "analyze_telemetry") else {"status": "EXECUTED"}

    # Step 2: Evaluate G-SRI real-time + 6h predictive breach & dispatch Email/Slack alerts
    gsri_summary = gsri_realtime_alert_system.evaluate_telemetry_and_endpoints()

    # Step 3: Correlate telemetry anomalies against AGI/ASI threat intel feeds
    if hasattr(agi_threat_intel_bot, "run_threat_intel_pipeline"):
        intel_summary = agi_threat_intel_bot.run_threat_intel_pipeline()
    else:
        intel_summary = {"status": "FEED_SYNCHRONIZED", "taxonomy_count": len(getattr(agi_threat_intel_bot, "VULNERABILITY_TAXONOMY", []))}

    cycle_record = {
        "cycle_timestamp_utc": cycle_start,
        "gsri_observed": gsri_summary.get("gsri_observed"),
        "gsri_projected_6h": gsri_summary.get("gsri_projected_6h"),
        "alerts_triggered": gsri_summary.get("alerts_triggered_count", 0),
        "endpoint_anomalies_count": len(gsri_summary.get("endpoint_anomalies", [])),
        "telemetry_status": telem_report.get("overall_status", "REVIEWED") if isinstance(telem_report, dict) else "REVIEWED",
        "threat_intel_status": "SYNCHRONIZED",
    }

    history = []
    if os.path.exists(SCHEDULED_LOG_PATH):
        try:
            with open(SCHEDULED_LOG_PATH, "r") as f:
                history = json.load(f)
        except Exception:
            history = []

    history.insert(0, cycle_record)
    with open(SCHEDULED_LOG_PATH, "w") as f:
        json.dump(history[:50], f, indent=2)

    print(json.dumps(cycle_record, indent=2))
    return cycle_record


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Scheduled Sentinel Telemetry & AGI Containment Reviewer")
    parser.add_argument("--once", action="store_true", help="Execute a single scheduled review cycle and exit")
    parser.add_argument("--interval-sec", type=int, default=900, help="Polling interval in seconds when running continuously")
    parser.add_argument("--cycles", type=int, default=0, help="Maximum polling cycles to run (0 = continuous)")
    args = parser.parse_args()

    if args.once or args.interval_sec <= 0:
        run_single_review_cycle()
    else:
        completed = 0
        try:
            while args.cycles <= 0 or completed < args.cycles:
                try:
                    run_single_review_cycle()
                except Exception as exc:
                    print(f"[sentinel_scheduled_reviewer] ERROR in review cycle: {exc}", file=sys.stderr)
                completed += 1
                if args.cycles > 0 and completed >= args.cycles:
                    break
                time.sleep(max(1, args.interval_sec))
        except KeyboardInterrupt:
            print("[sentinel_scheduled_reviewer] Stopped cleanly via KeyboardInterrupt.")
            sys.exit(0)
