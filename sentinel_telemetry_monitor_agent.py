#!/usr/bin/env python3
"""
sentinel_telemetry_monitor_agent.py
Autonomous AI Telemetry Monitoring Agent for Omni-Sentinel Governance Mesh
Evaluates key performance indicators (KPIs), flags threshold deviations against live
vardata snapshots, dispatches high-priority SQLite/webhook alerts, and produces daily
health summaries for DevSecOps and Supervisory Colleges.
"""

import argparse
import os
import sys
import json
import time
from datetime import datetime, timezone
from typing import Any, Dict

try:
    import omni_sentinel_alert_module as alert_db
except Exception:
    alert_db = None

try:  # pragma: no cover - hosts without /app/applet (e.g. GitHub Actions)
    from omni_paths import VAR_DIR  # type: ignore
except ImportError:  # standalone execution outside the repository root
    VAR_DIR = os.environ.get("OMNI_SENTINEL_VAR_DIR") or os.path.join(
        os.path.dirname(os.path.abspath(__file__)), "vardata"
    )
os.makedirs(VAR_DIR, exist_ok=True)
DAILY_REPORT_PATH = os.path.join(VAR_DIR, "sentinel_ai_agent_daily_summary.json")
TELEMETRY_SNAPSHOT_PATH = os.path.join(VAR_DIR, "telemetry_snapshot.json")
TEE_STATUS_PATH = os.path.join(VAR_DIR, "tee_tpm_attestation_status.json")

THRESHOLDS = {
    "S_sys": {"baseline": 0.210, "warn": 0.320, "critical": 0.350, "unit": "ratio"},
    "G_SRI": {"baseline": 0.180, "warn": 0.280, "critical": 0.400, "unit": "ratio"},
    "C_SRI": {"baseline": 0.240, "warn": 0.380, "critical": 0.400, "unit": "ratio"},
    "Delta_drift": {"baseline": 0.021, "warn": 0.040, "critical": 0.050, "unit": "Δ latent"},
    "p_doom_kernel": {"baseline": 0.0012, "warn": 0.0100, "critical": 0.0500, "unit": "% prob"},
    "rtee_attestation_density": {"baseline": 99.98, "warn": 99.50, "critical": 99.00, "unit": "% nodes", "direction": "LOW"}
}

TELEMETRY_SAMPLE = {
    "agent_id": "AGENT-SENTINEL-WATCHSTANDER-01",
    "evaluation_window": "24-Hour Window Ending 09:00 UTC",
    "metrics": {
        "S_sys": 0.285,
        "G_SRI": 0.220,
        "C_SRI": 0.265,
        "Delta_drift": 0.024,
        "p_doom_kernel": 0.0015,
        "rtee_attestation_density": 100.0
    }
}


def load_live_metrics() -> Dict[str, float]:
    metrics = dict(TELEMETRY_SAMPLE["metrics"])
    if os.path.exists(TELEMETRY_SNAPSHOT_PATH):
        try:
            with open(TELEMETRY_SNAPSHOT_PATH, "r", encoding="utf-8") as f:
                snap = json.load(f)
            if isinstance(snap, dict):
                key_map = {
                    "s_sys": "S_sys",
                    "S_sys": "S_sys",
                    "g_sri": "G_SRI",
                    "G_SRI": "G_SRI",
                    "c_sri": "C_SRI",
                    "C_SRI": "C_SRI",
                    "delta_drift": "Delta_drift",
                    "Delta_drift": "Delta_drift",
                    "p_doom_kernel": "p_doom_kernel",
                }
                for src_k, dst_k in key_map.items():
                    if src_k in snap and snap[src_k] is not None:
                        metrics[dst_k] = float(snap[src_k])
        except Exception as exc:
            print(f"[sentinel_telemetry_monitor_agent] WARN reading telemetry snapshot: {exc}", file=sys.stderr)

    if os.path.exists(TEE_STATUS_PATH):
        try:
            with open(TEE_STATUS_PATH, "r", encoding="utf-8") as f:
                nodes = json.load(f)
            if isinstance(nodes, list) and nodes:
                healthy = sum(1 for n in nodes if str(n.get("pcr_match", "")).strip().upper() == "TRUE")
                metrics["rtee_attestation_density"] = round((healthy / len(nodes)) * 100.0, 2)
        except Exception as exc:
            print(f"[sentinel_telemetry_monitor_agent] WARN reading TEE status: {exc}", file=sys.stderr)

    return metrics


def analyze_and_summarize(dispatch_alerts: bool = True) -> Dict[str, Any]:
    now_iso = datetime.now(timezone.utc).isoformat()
    metrics = load_live_metrics()
    anomalies = []
    nominal = []

    for k, val in metrics.items():
        spec = THRESHOLDS.get(k, {})
        crit = spec.get("critical", 1.0)
        warn = spec.get("warn", 0.8)
        direction = spec.get("direction", "HIGH")

        status = "NOMINAL"
        if direction == "HIGH":
            if val >= crit:
                status = "CRITICAL_BREACH"
            elif val >= warn:
                status = "WARNING_ELEVATED"
        else:
            if val <= crit:
                status = "CRITICAL_BREACH"
            elif val <= warn:
                status = "WARNING_ELEVATED"

        entry = {
            "metric": k,
            "value": val,
            "unit": spec.get("unit"),
            "baseline": spec.get("baseline"),
            "status": status
        }
        if status != "NOMINAL":
            anomalies.append(entry)
        else:
            nominal.append(entry)

    anomaly_desc = (
        ", ".join(f"{a['metric']}={a['value']} ({a['status']})" for a in anomalies)
        if anomalies
        else "None"
    )
    summary_text = (
        f"Omni-Sentinel AI Telemetry Agent Daily Report:\n"
        f"Evaluated {len(metrics)} systemic risk & hardware metrics.\n"
        f"- Nominal metrics: {len(nominal)}\n"
        f"- Flagged anomalies: {len(anomalies)} ({anomaly_desc})"
    )

    incidents_dispatched = []
    if dispatch_alerts and anomalies and alert_db is not None:
        has_critical = any(a["status"] == "CRITICAL_BREACH" for a in anomalies)
        try:
            inc = alert_db.log_high_priority_incident(
                alert_type="TELEMETRY_AGENT_THRESHOLD_ANOMALY",
                priority="CRITICAL" if has_critical else "HIGH",
                deviation_summary=f"Telemetry agent detected {len(anomalies)} metric deviation(s): {anomaly_desc}",
                remediation_actions=[
                    "Inspect live telemetry snapshot in vardata/telemetry_snapshot.json and node PCR attestation health.",
                    "Engage ELEVATED compute-governance posture with 4-hour downgrade hysteresis if sustained.",
                    "Run `python3 pqc_worm_logger.py --commit-batch` to seal diagnostic trace to S3 Object Lock."
                ],
                g_sri=metrics.get("G_SRI"),
                threshold_limit=THRESHOLDS["G_SRI"]["critical"],
            )
            incidents_dispatched.append(inc["incident_id"])
        except Exception as exc:
            print(f"[sentinel_telemetry_monitor_agent] WARN dispatching alert: {exc}", file=sys.stderr)

    report = {
        "report_id": f"DAILY-AGENT-{int(time.time())}",
        "generated_at": now_iso,
        "overall_health": "CRITICAL" if any(a["status"] == "CRITICAL_BREACH" for a in anomalies) else ("ELEVATED" if anomalies else "OPTIMAL"),
        "anomalies_count": len(anomalies),
        "anomalies": anomalies,
        "nominal_metrics": nominal,
        "incidents_dispatched": incidents_dispatched,
        "executive_summary": summary_text
    }

    with open(DAILY_REPORT_PATH, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)

    print("=" * 80)
    print("OMNI-SENTINEL TELEMETRY MONITORING AGENT SUMMARY")
    print(f"Timestamp: {now_iso}")
    print("=" * 80)
    print(summary_text)
    print("=" * 80)
    print(f"Report saved to: {DAILY_REPORT_PATH}")
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description="Omni-Sentinel Telemetry Monitoring Agent")
    parser.add_argument("--once", action="store_true", help="Run a single telemetry evaluation cycle and exit.")
    parser.add_argument("--interval", type=int, default=60, help="Polling interval in seconds for continuous mode.")
    parser.add_argument("--cycles", type=int, default=0, help="Maximum polling cycles in continuous mode (0 = infinite).")
    parser.add_argument("--no-alert", action="store_true", help="Do not dispatch SQLite/webhook alerts on deviations.")
    args = parser.parse_args()

    dispatch = not args.no_alert
    if args.once or (not sys.stdin.isatty() and args.cycles == 0):
        analyze_and_summarize(dispatch_alerts=dispatch)
        return 0

    completed = 0
    try:
        while args.cycles <= 0 or completed < args.cycles:
            try:
                analyze_and_summarize(dispatch_alerts=dispatch)
            except Exception as exc:
                print(f"[sentinel_telemetry_monitor_agent] ERROR in polling cycle: {exc}", file=sys.stderr)
            completed += 1
            if args.cycles > 0 and completed >= args.cycles:
                break
            time.sleep(max(1, args.interval))
    except KeyboardInterrupt:
        return 0
    return 0


if __name__ == "__main__":
    sys.exit(main())
