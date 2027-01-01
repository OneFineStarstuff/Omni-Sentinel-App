#!/usr/bin/env python3
"""
sentinel_endpoint_gsri_monitor.py

Proactive Telemetry Endpoint Monitor for the Omni-Sentinel / [FICTIONAL] GIEN Stack.

Capabilities:
1. Polls one or more Sentinel telemetry HTTP/JSON endpoints (with deterministic
   local fallback to `vardata/telemetry_snapshot.json` and
   `vardata/gsri_telemetry_24h_report.json` when offline/local).
2. Compares incoming Global Systemic Risk Index (`g_sri`) and companion metrics
   (`s_sys`, `c_sri`, `delta_drift`, `p_doom_kernel`) against configurable
   Warning, Critical, and Proactive Proximity ("approaching limit") bands.
3. Computes linear trend velocity across recent endpoint polls to estimate
   `time_to_critical_min` so operations receives early proactive warnings BEFORE
   a critical limit is breached.
4. Persists signed (`SHA3-384` + simulated NIST FIPS 204 `ML-DSA-87`) alert
   reports to `vardata/sentinel_endpoint_gsri_report.json`, and escalates
   incidents through `omni_sentinel_alert_module` (SQLite + webhook + partial
   containment on breach) and `omni_sentinel_alert_system` on proactive warnings.
"""

import argparse
import hashlib
import json
import os
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import omni_sentinel_alert_module as alert_mod
import omni_sentinel_alert_system as alert_sys

APP_ROOT = os.path.dirname(os.path.abspath(__file__))
VAR_DIR = os.path.join(APP_ROOT, "vardata")
os.makedirs(VAR_DIR, exist_ok=True)

REPORT_PATH = os.path.join(VAR_DIR, "sentinel_endpoint_gsri_report.json")
STATE_PATH = os.path.join(VAR_DIR, "sentinel_endpoint_gsri_history.json")
TELEMETRY_SNAPSHOT_PATH = os.path.join(VAR_DIR, "telemetry_snapshot.json")

DEFAULT_ENDPOINTS = [
    item.strip()
    for item in os.getenv(
        "SENTINEL_TELEMETRY_ENDPOINTS",
        "http://127.0.0.1:5173/vardata/telemetry_snapshot.json,http://127.0.0.1:8081/api/v1/telemetry/gsri",
    ).split(",")
    if item.strip()
]

# Proactive threshold specification (all GIEN indices are [FICTIONAL] / [SIMULATED])
PROACTIVE_LIMITS: Dict[str, Dict[str, float]] = {
    "g_sri": {"warn": 0.400, "crit": 0.650},
    "s_sys": {"warn": 0.350, "crit": 0.850},
    "c_sri": {"warn": 0.400, "crit": 0.800},
    "delta_drift": {"warn": 0.050, "crit": 0.075},
    "p_doom_kernel": {"warn": 0.00050, "crit": 0.00100},
}


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _sign_sha3_384_mldsa87(payload: Dict[str, Any]) -> Dict[str, str]:
    canonical = json.dumps(payload, sort_keys=True)
    digest = hashlib.sha3_384(canonical.encode("utf-8")).hexdigest()
    return {
        "sha3_384_digest": digest,
        "signature_fips_204": f"mldsa87_{digest[:48]}",
    }


def _extract_metrics_from_payload(raw: Dict[str, Any]) -> Dict[str, float]:
    """Normalize telemetry payload variants (flat JSON or nested `latest_frame` / `metrics`)."""
    source = raw
    if isinstance(raw.get("latest_frame"), dict):
        source = raw["latest_frame"]
    elif isinstance(raw.get("metrics"), dict):
        source = raw["metrics"]

    key_aliases = {
        "g_sri": ("g_sri", "G_SRI", "G-SRI"),
        "s_sys": ("s_sys", "S_sys", "S_SYS"),
        "c_sri": ("c_sri", "C_SRI", "C-SRI"),
        "delta_drift": ("delta_drift", "Delta_drift", "DELTA_DRIFT"),
        "p_doom_kernel": ("p_doom_kernel", "p(doom)_kernel"),
    }
    parsed: Dict[str, float] = {}
    for canonical_key, aliases in key_aliases.items():
        for alias in aliases:
            if alias in source and source[alias] is not None:
                try:
                    parsed[canonical_key] = float(source[alias])
                    break
                except (TypeError, ValueError):
                    pass
    return parsed


def fetch_endpoint_telemetry(
    endpoint_url: str,
    live_http: bool = True,
    timeout_sec: float = 2.0,
) -> Dict[str, Any]:
    """
    Poll an HTTP/JSON Sentinel telemetry endpoint. Falls back cleanly to local
    `vardata/telemetry_snapshot.json` if the endpoint is unreachable during offline runs.
    """
    started = time.perf_counter()
    if live_http and endpoint_url.startswith(("http://", "https://")):
        lowered_ep = endpoint_url.lower()
        if "169.254.169.254" in lowered_ep or "metadata.google.internal" in lowered_ep:
            return {
                "endpoint": endpoint_url,
                "source_mode": "BLOCKED_UNSAFE_ENDPOINT",
                "http_status": None,
                "latency_ms": 0.0,
                "reachable": False,
                "fallback_reason": "blocked_metadata_host",
                "metrics": {},
            }
        try:
            req = urllib.request.Request(
                endpoint_url,
                method="GET",
                headers={"Accept": "application/json", "User-Agent": "OmniSentinel-GSRI-Monitor/1.0"},
            )
            with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
                elapsed_ms = round((time.perf_counter() - started) * 1000.0, 2)
                raw = json.loads(resp.read().decode("utf-8"))
                metrics = _extract_metrics_from_payload(raw if isinstance(raw, dict) else {})
                if metrics:
                    return {
                        "endpoint": endpoint_url,
                        "source_mode": "LIVE_HTTP",
                        "http_status": int(resp.status),
                        "latency_ms": elapsed_ms,
                        "reachable": True,
                        "metrics": metrics,
                    }
        except (urllib.error.URLError, TimeoutError, ValueError, OSError) as exc:
            http_error = str(exc)
        else:
            http_error = "Empty telemetry payload"
    else:
        http_error = "Live HTTP skipped (--offline-cache)"

    # Deterministic local snapshot fallback
    cached = alert_sys.load_json_file(
        TELEMETRY_SNAPSHOT_PATH,
        default={"g_sri": 0.12, "s_sys": 0.28, "c_sri": 0.21, "delta_drift": 0.025, "p_doom_kernel": 0.00038},
    )
    return {
        "endpoint": endpoint_url,
        "source_mode": "LOCAL_CACHE_FALLBACK",
        "http_status": None,
        "latency_ms": round((time.perf_counter() - started) * 1000.0, 2),
        "reachable": False,
        "fallback_reason": http_error,
        "metrics": _extract_metrics_from_payload(cached if isinstance(cached, dict) else {}),
    }


def evaluate_proactive_gsri(
    metrics: Dict[str, float],
    history: List[float],
    warn_threshold: float = PROACTIVE_LIMITS["g_sri"]["warn"],
    crit_threshold: float = PROACTIVE_LIMITS["g_sri"]["crit"],
    approach_ratio: float = 0.85,
    poll_interval_sec: float = 60.0,
) -> Dict[str, Any]:
    """
    Evaluate incoming G-SRI and companion telemetry against warning/critical limits
    AND proactive proximity bands (`>= approach_ratio * crit_threshold` or
    `>= approach_ratio * warn_threshold` with rising trajectory).
    """
    g_sri = float(metrics.get("g_sri", 0.0))
    approach_warn = round(warn_threshold * approach_ratio, 4)
    approach_crit = round(crit_threshold * approach_ratio, 4)

    slope_per_poll = 0.0
    if len(history) >= 2:
        slope_per_poll = (g_sri - history[0]) / max(len(history), 1)
    elif len(history) == 1:
        slope_per_poll = g_sri - history[0]

    time_to_crit_min: Optional[float] = None
    if slope_per_poll > 1e-6 and g_sri < crit_threshold:
        polls_left = (crit_threshold - g_sri) / slope_per_poll
        time_to_crit_min = round((polls_left * poll_interval_sec) / 60.0, 2)

    if g_sri >= crit_threshold:
        status = "CRITICAL_BREACH"
        warning_triggered = True
        escalation = "CRITICAL"
    elif g_sri >= approach_crit:
        status = "PROACTIVE_WARNING_APPROACHING_CRITICAL"
        warning_triggered = True
        escalation = "HIGH"
    elif g_sri >= warn_threshold:
        status = "WARNING_THRESHOLD_EXCEEDED"
        warning_triggered = True
        escalation = "WARNING"
    elif g_sri >= approach_warn and slope_per_poll >= 0:
        status = "PROACTIVE_CAUTION_APPROACHING_WARNING"
        warning_triggered = True
        escalation = "WARNING"
    else:
        status = "NOMINAL"
        warning_triggered = False
        escalation = "NONE"

    companion_flags: List[Dict[str, Any]] = []
    for key, bounds in PROACTIVE_LIMITS.items():
        if key == "g_sri" or key not in metrics:
            continue
        val = float(metrics[key])
        if val >= bounds["crit"]:
            companion_flags.append({"metric": key, "value": val, "limit": bounds["crit"], "band": "CRITICAL"})
        elif val >= bounds["crit"] * approach_ratio:
            companion_flags.append(
                {"metric": key, "value": val, "limit": bounds["crit"], "band": "APPROACHING_CRITICAL"}
            )
        elif val >= bounds["warn"]:
            companion_flags.append({"metric": key, "value": val, "limit": bounds["warn"], "band": "WARNING"})

    if companion_flags and not warning_triggered:
        warning_triggered = True
        status = "PROACTIVE_WARNING_COMPANION_METRIC"
        escalation = "WARNING"

    remediations: List[str] = []
    if warning_triggered:
        remediations = [
            f"Proactive G-SRI Alert ({status}): Observed G-SRI={g_sri:.4f} (Warn={warn_threshold:.2f}, ApproachCrit={approach_crit:.4f}, Crit={crit_threshold:.2f}).",
            "Pre-stage PB-01 token-rate throttling and clamp EAIP sub-agent depth <= 2 if slope remains positive.",
            "Inspect live drift & endpoint variance in /gsri-pqc-monitor and verify pqc_worm_logger.py commit cadence.",
        ]
        if escalation == "CRITICAL":
            remediations.insert(0, "CRITICAL LIMIT BREACHED: Execute partial containment / <=48ms SCRAM sequence immediately.")

    return {
        "g_sri": g_sri,
        "status": status,
        "escalation": escalation,
        "warning_triggered": warning_triggered,
        "thresholds": {
            "approach_warn": approach_warn,
            "warn": warn_threshold,
            "approach_crit": approach_crit,
            "crit": crit_threshold,
            "approach_ratio": approach_ratio,
        },
        "slope_per_poll": round(slope_per_poll, 6),
        "estimated_time_to_critical_min": time_to_crit_min,
        "companion_metric_flags": companion_flags,
        "recommended_actions": remediations,
    }


def monitor_once(
    endpoints: List[str],
    live_http: bool = True,
    gsri_override: Optional[float] = None,
    warn_threshold: float = PROACTIVE_LIMITS["g_sri"]["warn"],
    crit_threshold: float = PROACTIVE_LIMITS["g_sri"]["crit"],
    approach_ratio: float = 0.85,
    poll_interval_sec: float = 60.0,
    dispatch_alerts: bool = True,
    webhook_url: Optional[str] = None,
) -> Dict[str, Any]:
    now_iso = _utc_now_iso()
    history_state = alert_sys.load_json_file(STATE_PATH, default={"g_sri_history": []})
    history: List[float] = list(history_state.get("g_sri_history", []))[-19:]

    probes = [fetch_endpoint_telemetry(ep, live_http=live_http) for ep in endpoints]
    merged_metrics: Dict[str, float] = {}
    for p in probes:
        for k, v in p.get("metrics", {}).items():
            if k not in merged_metrics or v > merged_metrics[k]:
                merged_metrics[k] = v

    if gsri_override is not None:
        merged_metrics["g_sri"] = float(gsri_override)

    eval_res = evaluate_proactive_gsri(
        metrics=merged_metrics,
        history=history,
        warn_threshold=warn_threshold,
        crit_threshold=crit_threshold,
        approach_ratio=approach_ratio,
        poll_interval_sec=poll_interval_sec,
    )

    history.append(eval_res["g_sri"])
    with open(STATE_PATH, "w", encoding="utf-8") as fh:
        json.dump({"updated_at_utc": now_iso, "g_sri_history": history[-20:]}, fh, indent=2)

    dispatched_record: Optional[Dict[str, Any]] = None
    if eval_res["warning_triggered"] and dispatch_alerts:
        # Escalate critical/warn threshold breaches through alert_mod (which also engages containment)
        if eval_res["g_sri"] >= warn_threshold:
            nodes = alert_sys.load_json_file(
                os.path.join(VAR_DIR, "tee_tpm_attestation_status.json"),
                default=alert_sys.DEFAULT_TEE_NODES,
            )
            incidents, summary = alert_mod.evaluate_gsri_and_attestations(
                g_sri=eval_res["g_sri"],
                nodes=nodes,
                gsri_warn=warn_threshold,
                gsri_crit=crit_threshold,
                webhook_url=webhook_url,
            )
            dispatched_record = {"mode": "FULL_INCIDENT_AND_CONTAINMENT", "incidents": len(incidents), "summary": summary}
        else:
            # Proactive early warning BEFORE warn/crit threshold breach (also log to SQLite + webhook)
            created = alert_sys.create_and_dispatch_alert(
                alert_type="G_SRI_PROACTIVE_ENDPOINT_WATCH",
                severity="WARNING",
                title=f"Proactive G-SRI Warning ({eval_res['status']}): G-SRI={eval_res['g_sri']:.4f}",
                details={
                    "metric": "G-SRI_PROACTIVE_ENDPOINT_WATCH",
                    "observed": eval_res["g_sri"],
                    "threshold": eval_res["thresholds"]["approach_crit"],
                    "crit_threshold": crit_threshold,
                    "slope_per_poll": eval_res["slope_per_poll"],
                    "detail": (
                        f"Incoming endpoint metrics approaching limit (Crit={crit_threshold:.2f}, "
                        f"ApproachCrit={eval_res['thresholds']['approach_crit']:.4f}, "
                        f"Slope={eval_res['slope_per_poll']:+.4f}/poll)."
                    ),
                },
                recommended_action=" | ".join(eval_res["recommended_actions"])
                if isinstance(eval_res["recommended_actions"], list)
                else str(eval_res["recommended_actions"]),
            )
            inc = alert_mod.log_high_priority_incident(
                alert_type="G_SRI_PROACTIVE_APPROACHING_LIMIT",
                priority="HIGH" if eval_res["escalation"] == "HIGH" else "MEDIUM",
                deviation_summary=(
                    f"G-SRI={eval_res['g_sri']:.4f} approaching safety limit "
                    f"(Warn={warn_threshold:.2f}, Crit={crit_threshold:.2f}, Status={eval_res['status']})."
                ),
                remediation_actions=eval_res["recommended_actions"],
                g_sri=eval_res["g_sri"],
                threshold_limit=eval_res["thresholds"]["approach_crit"],
                webhook_url=webhook_url,
                dispatch_webhook=True,
            )
            dispatched_record = {
                "mode": "PROACTIVE_EARLY_WARNING",
                "alert_id": created.get("id"),
                "incident_id": inc.get("incident_id"),
                "webhook_delivery": inc.get("webhook_delivery"),
            }

    report_body = {
        "checked_at_utc": now_iso,
        "monitor": "sentinel_endpoint_gsri_monitor.py v1.0",
        "epistemic_note": "GIEN metrics and thresholds are [FICTIONAL] / [SIMULATED — PLACEHOLDER VALUES ONLY].",
        "endpoints_polled": probes,
        "aggregated_metrics": merged_metrics,
        "proactive_evaluation": eval_res,
        "dispatch_action": dispatched_record,
    }
    report = {**report_body, **_sign_sha3_384_mldsa87(report_body)}
    with open(REPORT_PATH, "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2)
    return report


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Proactive Sentinel Telemetry Endpoint & G-SRI Threshold Monitor"
    )
    parser.add_argument("--once", action="store_true", help="Run one endpoint poll and exit.")
    parser.add_argument("--interval", type=int, default=60, help="Polling interval in seconds.")
    parser.add_argument("--endpoints", type=str, default=None, help="Comma-separated endpoint URLs.")
    parser.add_argument("--offline-cache", action="store_true", help="Skip live HTTP requests and use vardata fallback.")
    parser.add_argument("--gsri-override", type=float, default=None, help="Override incoming G-SRI value for validation.")
    parser.add_argument("--warn-threshold", type=float, default=PROACTIVE_LIMITS["g_sri"]["warn"])
    parser.add_argument("--crit-threshold", type=float, default=PROACTIVE_LIMITS["g_sri"]["crit"])
    parser.add_argument("--approach-ratio", type=float, default=0.85, help="Fraction of limit triggering proactive warning (default 0.85).")
    parser.add_argument("--webhook-url", type=str, default=None, help="Optional HTTPS webhook endpoint URL for threshold alerts.")
    parser.add_argument("--no-dispatch", action="store_true", help="Evaluate without dispatching external alerts.")
    args = parser.parse_args()

    endpoints = (
        [e.strip() for e in args.endpoints.split(",") if e.strip()]
        if args.endpoints
        else DEFAULT_ENDPOINTS
    )

    if args.once or args.gsri_override is not None:
        res = monitor_once(
            endpoints=endpoints,
            live_http=not args.offline_cache,
            gsri_override=args.gsri_override,
            warn_threshold=args.warn_threshold,
            crit_threshold=args.crit_threshold,
            approach_ratio=args.approach_ratio,
            poll_interval_sec=float(args.interval),
            dispatch_alerts=not args.no_dispatch,
            webhook_url=args.webhook_url,
        )
        print(json.dumps(res, indent=2))
        return 1 if res["proactive_evaluation"]["warning_triggered"] else 0

    try:
        while True:
            res = monitor_once(
                endpoints=endpoints,
                live_http=not args.offline_cache,
                warn_threshold=args.warn_threshold,
                crit_threshold=args.crit_threshold,
                approach_ratio=args.approach_ratio,
                poll_interval_sec=float(args.interval),
                dispatch_alerts=not args.no_dispatch,
                webhook_url=args.webhook_url,
            )
            print(json.dumps(res, indent=2), flush=True)
            time.sleep(max(5, args.interval))
    except KeyboardInterrupt:
        return 0


if __name__ == "__main__":
    sys.exit(main())
