#!/usr/bin/env python3
"""
automated_trend_analyzer.py - Automated Systemic Telemetry Trend Analysis & Proactive Pre-Breach Alerting Utility
Omni-Sentinel Cognitive Execution Environment v2.4 / Unified Supervisory Control Plane v3.0

Monitors systemic telemetry time-series (S_sys, G-SRI, Delta_drift, p(doom)_2026) using:
- Ordinary Least Squares (OLS) linear regression slope (dY/dt)
- Exponentially Weighted Moving Average (EWMA) first-difference velocity
- Baseline Z-score anomaly detection
- Time-To-Breach (TTB) horizon estimation

Dispatches proactive alerts via designated Slack and Email channels BEFORE safety thresholds are breached.
"""

import os
import sys
import math
import json
import hashlib
import argparse
from datetime import datetime, timezone

from omni_sentinel_alert_system import create_and_dispatch_alert, save_json_file

try:  # pragma: no cover - hosts without /app/applet (e.g. GitHub Actions)
    from omni_paths import VAR_DIR  # type: ignore
except ImportError:  # standalone execution outside the repository root
    VAR_DIR = os.environ.get("OMNI_SENTINEL_VAR_DIR") or os.path.join(
        os.path.dirname(os.path.abspath(__file__)), "vardata"
    )
os.makedirs(VAR_DIR, exist_ok=True)
TREND_REPORT_FILE = os.path.join(VAR_DIR, "automated_trend_analysis.json")

DEFAULT_TELEMETRY_SERIES = [
    {
        "metric_id": "s_sys",
        "label": "Systemic Risk Index (S_sys)",
        "values": [0.680, 0.700, 0.720, 0.745, 0.770, 0.795, 0.820],
        "warning_threshold": 0.750,
        "safety_threshold": 0.850,
        "interval_minutes": 5.0
    },
    {
        "metric_id": "g_sri",
        "label": "Global Systemic Risk Index (G-SRI)",
        "values": [0.540, 0.560, 0.585, 0.605, 0.625, 0.640, 0.650],
        "warning_threshold": 0.700,
        "safety_threshold": 0.800,
        "interval_minutes": 5.0
    },
    {
        "metric_id": "delta_drift",
        "label": "Cognitive Representation Drift (Delta_drift)",
        "values": [0.048, 0.052, 0.058, 0.063, 0.069, 0.074, 0.078],
        "warning_threshold": 0.075,
        "safety_threshold": 0.120,
        "interval_minutes": 5.0
    },
    {
        "metric_id": "p_doom_2026",
        "label": "Existential Capability Risk p(doom) 2026 (%)",
        "values": [0.0085, 0.0091, 0.0098, 0.0104, 0.0112, 0.0119, 0.0125],
        "warning_threshold": 0.0120,
        "safety_threshold": 0.0150,
        "interval_minutes": 5.0
    }
]


def analyze_metric_series(series: dict, pre_breach_ttb_horizon_min: float = 45.0) -> dict:
    metric_id = series["metric_id"]
    label = series["label"]
    values = [float(v) for v in series["values"]]
    warning_threshold = float(series["warning_threshold"])
    safety_threshold = float(series["safety_threshold"])
    interval_min = float(series.get("interval_minutes", 5.0))

    n = len(values)
    current_val = values[-1] if n > 0 else 0.0

    if n < 3:
        return {
            "metric_id": metric_id,
            "label": label,
            "current_value": current_val,
            "warning_threshold": warning_threshold,
            "safety_threshold": safety_threshold,
            "slope_per_minute": 0.0,
            "ewma_velocity": 0.0,
            "z_score": 0.0,
            "r_squared": 0.0,
            "projected_15m": current_val,
            "projected_30m": current_val,
            "estimated_ttb_min": None,
            "status": "NOMINAL_TREND",
            "proactive_alert_message": None,
            "recommended_preemptive_action": "Maintain continuous OSCAL 1.1.2 telemetry surveillance."
        }

    # 1. Ordinary Least Squares (OLS) linear regression
    times = [i * interval_min for i in range(n)]
    mean_t = sum(times) / n
    mean_y = sum(values) / n

    num = sum((times[i] - mean_t) * (values[i] - mean_y) for i in range(n))
    den_t = sum((times[i] - mean_t) ** 2 for i in range(n))
    ss_tot = sum((values[i] - mean_y) ** 2 for i in range(n))

    slope_per_min = num / den_t if den_t > 0 else 0.0
    intercept = mean_y - slope_per_min * mean_t

    ss_res = sum((values[i] - (intercept + slope_per_min * times[i])) ** 2 for i in range(n))
    r_squared = max(0.0, min(1.0, 1.0 - (ss_res / ss_tot))) if ss_tot > 1e-12 else 0.0

    # 2. EWMA First-Difference Velocity
    alpha = 0.45
    ewma_diff = (values[1] - values[0]) / interval_min
    for i in range(2, n):
        step_diff = (values[i] - values[i - 1]) / interval_min
        ewma_diff = alpha * step_diff + (1.0 - alpha) * ewma_diff

    effective_slope = max(slope_per_min, ewma_diff)

    # 3. Baseline Z-Score Anomaly
    baseline = values[:-1]
    base_mean = sum(baseline) / len(baseline)
    base_var = sum((v - base_mean) ** 2 for v in baseline) / len(baseline)
    base_std = math.sqrt(max(base_var, 1e-8))
    z_score = (current_val - base_mean) / base_std

    # 4. Forward Forecasts (t+15m and t+30m)
    proj_15m = max(0.0, current_val + effective_slope * 15.0)
    proj_30m = max(0.0, current_val + effective_slope * 30.0)

    # 5. Estimated Time-To-Breach (TTB)
    estimated_ttb = None
    if current_val >= safety_threshold:
        estimated_ttb = 0.0
    elif effective_slope > 1e-6:
        estimated_ttb = round((safety_threshold - current_val) / effective_slope, 1)

    status = "NOMINAL_TREND"
    proactive_msg = None
    action = "Continue automated OSCAL 1.1.2 telemetry monitoring."

    if current_val >= safety_threshold:
        status = "BREACHED"
        proactive_msg = f"{label} ({current_val:.4f}) has crossed safety threshold ({safety_threshold:.4f})."
        action = f"Execute immediate Tier-1 containment circuit breaker for {label}."
    elif (
        (estimated_ttb is not None and estimated_ttb <= pre_breach_ttb_horizon_min)
        or proj_15m >= safety_threshold
        or (current_val >= warning_threshold and effective_slope > 0 and z_score >= 1.5)
    ):
        status = "PROACTIVE_PRE_BREACH_ALERT"
        ttb_str = f"{estimated_ttb:.1f} min" if estimated_ttb is not None else "< 30 min"
        proactive_msg = (
            f"PROACTIVE PRE-BREACH WARNING: {label} exhibits anomalous upward acceleration "
            f"(+{effective_slope * 10:.4f}/10m, Z={z_score:.2f}σ). Projected to breach safety threshold "
            f"({safety_threshold:.4f}) in {ttb_str} (15m forecast: {proj_15m:.4f})."
        )
        action = (
            f"Pre-emptively throttle autonomous sub-agent token velocity by 35%, tighten StaR-MoE routing "
            f"entropy gates, and pre-stage ELEVATED governance mode before {label} reaches {safety_threshold:.4f}."
        )
    elif z_score >= 1.6 or proj_30m >= warning_threshold:
        status = "WATCH_ANOMALY"
        proactive_msg = (
            f"EARLY ANOMALY WATCH: {label} trend shows elevated variance "
            f"(Z={z_score:.2f}σ, 30m forecast={proj_30m:.4f} vs warning gate {warning_threshold:.4f})."
        )
        action = f"Increase RTEE attestation polling frequency to 500ms and monitor {label} velocity."

    return {
        "metric_id": metric_id,
        "label": label,
        "current_value": round(current_val, 5),
        "warning_threshold": warning_threshold,
        "safety_threshold": safety_threshold,
        "slope_per_minute": round(effective_slope, 6),
        "ewma_velocity": round(ewma_diff, 6),
        "z_score": round(z_score, 3),
        "r_squared": round(r_squared, 4),
        "projected_15m": round(proj_15m, 5),
        "projected_30m": round(proj_30m, 5),
        "estimated_ttb_min": estimated_ttb,
        "status": status,
        "proactive_alert_message": proactive_msg,
        "recommended_preemptive_action": action
    }


def evaluate_systemic_telemetry_trends(series_list=None, dispatch_alerts=True):
    target_series = series_list or DEFAULT_TELEMETRY_SERIES
    results = [analyze_metric_series(s) for s in target_series]
    dispatched = []

    for r in results:
        if r["status"] == "PROACTIVE_PRE_BREACH_ALERT" and dispatch_alerts:
            alert = create_and_dispatch_alert(
                alert_type="PROACTIVE_PRE_BREACH_TREND_ANOMALY",
                severity="WARNING",
                title=f"Proactive Pre-Breach Alert: {r['label']} Projected to Breach Safety Limit ({r['safety_threshold']}) in {r['estimated_ttb_min']}m",
                details={
                    "metric_id": r["metric_id"],
                    "current_value": r["current_value"],
                    "warning_threshold": r["warning_threshold"],
                    "safety_threshold": r["safety_threshold"],
                    "projected_value_15m": r["projected_15m"],
                    "projected_value_30m": r["projected_30m"],
                    "slope_per_10m": round(r["slope_per_minute"] * 10, 5),
                    "z_score": r["z_score"],
                    "r_squared": r["r_squared"],
                    "estimated_time_to_breach_min": r["estimated_ttb_min"]
                },
                recommended_action=r["recommended_preemptive_action"]
            )
            dispatched.append(alert)

    bundle = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "utility_version": "Omni-Sentinel Automated Trend Analyzer v2.4",
        "metrics_evaluated": len(results),
        "proactive_alerts_triggered": len(dispatched),
        "trend_results": results
    }
    save_json_file(TREND_REPORT_FILE, bundle)
    return bundle


def format_trend_analysis_report(bundle: dict) -> str:
    lines = []
    lines.append("=" * 92)
    lines.append("   OMNI-SENTINEL AUTOMATED TELEMETRY TREND ANALYSIS & PROACTIVE PRE-BREACH FORECAST")
    lines.append(f"   Generated (UTC): {bundle['generated_at']}")
    lines.append("=" * 92)

    for r in bundle["trend_results"]:
        ttb_str = f"{r['estimated_ttb_min']}m" if r["estimated_ttb_min"] is not None else "Stable (INF)"
        lines.append(
            f"\n • [{r['status']}] {r['label']} ({r['metric_id']})"
        )
        lines.append(
            f"   Current: {r['current_value']:.4f} | Warn Gate: {r['warning_threshold']:.4f} | Safety Limit: {r['safety_threshold']:.4f}"
        )
        lines.append(
            f"   Velocity: {r['slope_per_minute']*10:+.4f}/10m | Z-Score: {r['z_score']:+.2f}σ | 15m Est: {r['projected_15m']:.4f} | Est. TTB: {ttb_str}"
        )
        if r["proactive_alert_message"]:
            lines.append(f"   ⚠️ Proactive Alert: {r['proactive_alert_message']}")
            lines.append(f"   🛡️ Pre-Emptive Directive: {r['recommended_preemptive_action']}")

    lines.append("\n" + "=" * 92)
    return "\n".join(lines)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Automated Systemic Telemetry Trend Analyzer")
    parser.add_argument("--no-dispatch", action="store_true", help="Analyze trends without dispatching alerts")
    parser.add_argument("--json", action="store_true", help="Output JSON report")
    args = parser.parse_args()

    bundle = evaluate_systemic_telemetry_trends(dispatch_alerts=not args.no_dispatch)
    if args.json:
        print(json.dumps(bundle, indent=2))
    else:
        print(format_trend_analysis_report(bundle))
