#!/usr/bin/env python3
"""
ci/omni_sentinel_ops_threshold_monitor.py

Lightweight Operations Telemetry & G-SRI Threshold Monitor CLI.
Monitors live/cached Omni-Sentinel telemetry and Global Systemic Risk Index (G-SRI)
metrics against safety thresholds, dispatches alerts to the operations team on
deviation, and outputs concrete immediate containment steps.
"""

import argparse
import json
import os
import sys
from datetime import datetime, timezone
from typing import Any, Dict, List

APP_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if APP_ROOT not in sys.path:
    sys.path.insert(0, APP_ROOT)

import omni_sentinel_alert_system as alert_sys
import omni_sentinel_telemetry_log_auditor as log_auditor
from omni_sentinel_gsri_tee_monitor import (
    DEFAULT_TELEMETRY_ENDPOINT,
    G_SRI_CRIT_THRESHOLD,
    G_SRI_WARN_THRESHOLD,
    S_SYS_CRIT_THRESHOLD,
    S_SYS_WARN_THRESHOLD,
    poll_telemetry,
)
from omni_worm_tee_verifier import verify_tee_tpm_pcr_match

DELTA_DRIFT_WARN = float(os.getenv("OMNI_DELTA_DRIFT_WARN", "0.050"))
PDOOM_KERNEL_CRIT = float(os.getenv("OMNI_PDOOM_KERNEL_CRIT", "0.00010"))


def evaluate_ops_thresholds(
    gsri_override: float | None = None,
    p_doom_kernel_override: float | None = None,
) -> Dict[str, Any]:
    now_iso = datetime.now(timezone.utc).isoformat()
    telemetry = poll_telemetry(DEFAULT_TELEMETRY_ENDPOINT)

    if gsri_override is not None:
        telemetry["g_sri"] = float(gsri_override)
    if p_doom_kernel_override is not None:
        telemetry["p_doom_kernel"] = float(p_doom_kernel_override)

    g_sri = float(telemetry.get("g_sri", 0.0))
    s_sys = float(telemetry.get("s_sys", 0.0))
    delta_drift = float(telemetry.get("delta_drift", 0.0))
    p_doom_kernel = float(telemetry.get("p_doom_kernel", 0.000038))
    tee_health = verify_tee_tpm_pcr_match()

    deviations: List[Dict[str, Any]] = []
    containment_steps: List[str] = []

    if g_sri >= G_SRI_WARN_THRESHOLD:
        sev = "CRITICAL" if g_sri >= G_SRI_CRIT_THRESHOLD else "WARNING"
        audit = log_auditor.initiate_preliminary_telemetry_audit(
            telemetry=telemetry,
            trigger_reason="OPS_THRESHOLD_BREACH",
        )
        primary_vec = audit.get("primary_risk_vector", {})
        deviations.append(
            {
                "metric": "G-SRI [FICTIONAL]",
                "observed": g_sri,
                "threshold": G_SRI_CRIT_THRESHOLD if sev == "CRITICAL" else G_SRI_WARN_THRESHOLD,
                "severity": sev,
                "risk_vector": primary_vec.get("vector_id", "UNKNOWN"),
            }
        )
        containment_steps.append(
            f"[CONTAIN-GSRI] Engage PB-01 <=48ms cgroup throttle, clamp EAIP depth L<=2, "
            f"and execute: {primary_vec.get('recommended_remediation', 'Run canary sweep')}"
        )

    if s_sys >= S_SYS_WARN_THRESHOLD:
        sev = "CRITICAL" if s_sys >= S_SYS_CRIT_THRESHOLD else "WARNING"
        deviations.append(
            {
                "metric": "S_sys [FICTIONAL]",
                "observed": s_sys,
                "threshold": S_SYS_CRIT_THRESHOLD if sev == "CRITICAL" else S_SYS_WARN_THRESHOLD,
                "severity": sev,
            }
        )
        containment_steps.append(
            "[CONTAIN-SSYS] Enable 4h ELEVATED hysteresis lock, isolate cross-cluster HNSW bridges, "
            "and initiate DORA Art. 19 / EU AI Act Art. 73 incident clock."
        )

    if delta_drift >= DELTA_DRIFT_WARN:
        deviations.append(
            {
                "metric": "Delta_drift",
                "observed": delta_drift,
                "threshold": DELTA_DRIFT_WARN,
                "severity": "WARNING",
            }
        )
        containment_steps.append(
            "[CONTAIN-DRIFT] Run CognitiveDriftDetector canary sweep and stage checkpoint rollback to vkFMv3-stable."
        )

    if p_doom_kernel >= PDOOM_KERNEL_CRIT:
        deviations.append(
            {
                "metric": "p(doom)_kernel [FICTIONAL]",
                "observed": p_doom_kernel,
                "threshold": PDOOM_KERNEL_CRIT,
                "severity": "CRITICAL",
            }
        )
        containment_steps.append(
            "[CONTAIN-PDOOM-KERNEL] Enforce hardware enclave air-gap lock, revoke external EAIP tool egress, "
            "and require 5-of-7 supervisory quorum sign-off before unsealing."
        )

    if not tee_health.get("all_pcr_match_true", True):
        failed = [n.get("node_id") for n in tee_health.get("violated_nodes", [])]
        deviations.append(
            {
                "metric": "TEE_TPM_PCR_MATCH",
                "observed": f"FALSE ({', '.join(failed)})",
                "threshold": "TRUE",
                "severity": "CRITICAL",
            }
        )
        containment_steps.append(
            f"[CONTAIN-TEE] Immediately cordon nodes ({', '.join(failed)}), revoke ML-KEM-1024 keys, "
            "and re-verify TPM PCR[0..10] / SPDM digests."
        )

    alert_record = None
    if deviations:
        highest_sev = (
            "CRITICAL"
            if any(d["severity"] == "CRITICAL" for d in deviations)
            else "WARNING"
        )
        summary = (
            f"Operations Threshold Monitor flagged {len(deviations)} deviation(s): "
            + ", ".join(f"{d['metric']}={d['observed']}" for d in deviations)
        )
        alert_record = alert_sys.create_and_dispatch_alert(
            alert_type="OPS_TELEMETRY_THRESHOLD_DEVIATION",
            severity=highest_sev,
            title=summary,
            details={"deviations": deviations, "containment_steps": containment_steps},
            recommended_action=" | ".join(containment_steps),
        )

    return {
        "checked_at_utc": now_iso,
        "status": "DEVIATION_DETECTED" if deviations else "NOMINAL",
        "telemetry": {
            "g_sri": g_sri,
            "s_sys": s_sys,
            "delta_drift": delta_drift,
            "p_doom_kernel": p_doom_kernel,
            "tee_pcr_match_all_true": tee_health.get("all_pcr_match_true", True),
        },
        "deviations": deviations,
        "immediate_containment_steps": containment_steps,
        "ops_alert_id": alert_record.get("alert_id") if isinstance(alert_record, dict) else None,
    }


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Operations monitor for Omni-Sentinel telemetry and G-SRI safety thresholds."
    )
    parser.add_argument("--once", action="store_true", help="Run a single threshold check and exit.")
    parser.add_argument(
        "--probe",
        action="store_true",
        help="Health-probe mode (returns exit code 0 whenever telemetry evaluation succeeds, even if deviations exist).",
    )
    parser.add_argument("--gsri-override", type=float, default=None, help="Simulate G-SRI value.")
    parser.add_argument(
        "--p-doom-kernel-override",
        type=float,
        default=None,
        help="Simulate p(doom)_kernel value.",
    )
    args = parser.parse_args()

    result = evaluate_ops_thresholds(
        gsri_override=args.gsri_override,
        p_doom_kernel_override=args.p_doom_kernel_override,
    )
    print(json.dumps(result, indent=2))
    if not args.probe and any(d["severity"] == "CRITICAL" for d in result["deviations"]):
        sys.exit(2)


if __name__ == "__main__":
    main()
