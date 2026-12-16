#!/usr/bin/env python3
"""
omni_sentinel_telemetry_log_auditor.py

G-SRI Watchdog & Preliminary Omni-Sentinel Telemetry Log Auditor.
Watches Global Systemic Risk Index (G-SRI) metrics against configurable safety
thresholds; upon breach or spike, dispatches an immediate notification sequence
and performs a preliminary forensic audit of Omni-Sentinel telemetry logs
(`vardata/incident_audit_stream.jsonl`, `vardata/omni_sentinel_incident.log`,
`vardata/telemetry_snapshot.json`, `vardata/gsri_rolling_history.json`,
`vardata/tee_tpm_attestation_status.json`, `vardata/pqc_worm_logger_status.json`)
to identify and rank the probable risk vector(s).
"""

import argparse
import hashlib
import json
import os
import re
import sys
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import omni_sentinel_alert_module as alert_db
import omni_sentinel_alert_system as alert_sys

APP_ROOT = os.path.dirname(os.path.abspath(__file__))
VAR_DIR = os.path.join(APP_ROOT, "vardata")
os.makedirs(VAR_DIR, exist_ok=True)

TELEMETRY_SNAPSHOT_PATH = os.path.join(VAR_DIR, "telemetry_snapshot.json")
GSRI_HISTORY_PATH = os.path.join(VAR_DIR, "gsri_rolling_history.json")
AUDIT_STREAM_JSONL = os.path.join(VAR_DIR, "incident_audit_stream.jsonl")
INCIDENT_TEXT_LOG = os.path.join(VAR_DIR, "omni_sentinel_incident.log")
TEE_STATUS_PATH = os.path.join(VAR_DIR, "tee_tpm_attestation_status.json")
WORM_STATUS_PATH = os.path.join(VAR_DIR, "pqc_worm_logger_status.json")

PRELIM_AUDIT_JSON_PATH = os.path.join(VAR_DIR, "gsri_preliminary_audit_report.json")
PRELIM_AUDIT_MD_PATH = os.path.join(VAR_DIR, "gsri_preliminary_audit_report.md")

G_SRI_WARN_THRESHOLD = float(os.getenv("OMNI_GSRI_WARN", "0.40"))
G_SRI_CRIT_THRESHOLD = float(os.getenv("OMNI_GSRI_CRIT", "0.65"))


def _read_recent_jsonl(path: str, limit: int = 100) -> List[Dict[str, Any]]:
    if not os.path.exists(path):
        return []
    entries: List[Dict[str, Any]] = []
    try:
        with open(path, "r", encoding="utf-8") as fh:
            lines = [ln.strip() for ln in fh if ln.strip()]
        for ln in lines[-limit:]:
            try:
                entries.append(json.loads(ln))
            except ValueError:
                continue
    except OSError:
        return []
    return entries


def _read_recent_text_lines(path: str, limit: int = 120) -> List[str]:
    if not os.path.exists(path):
        return []
    try:
        with open(path, "r", encoding="utf-8", errors="replace") as fh:
            lines = [ln.rstrip("\n") for ln in fh if ln.strip()]
        return lines[-limit:]
    except OSError:
        return []


def initiate_preliminary_telemetry_audit(
    telemetry: Dict[str, Any],
    nodes: Optional[List[Dict[str, Any]]] = None,
    spike_info: Optional[Dict[str, Any]] = None,
    trigger_reason: str = "G_SRI_THRESHOLD_BREACH",
) -> Dict[str, Any]:
    """
    Scan Omni-Sentinel telemetry logs, snapshots, TEE/TPM statuses, and WORM schedules
    to attribute and rank the contributing risk vector(s) behind a G-SRI elevation.
    """
    now_iso = datetime.now(timezone.utc).isoformat()
    audit_id = f"AUDIT-GSRI-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}"

    g_sri = float(telemetry.get("g_sri", 0.0))
    s_sys = float(telemetry.get("s_sys", 0.0))
    c_sri = float(telemetry.get("c_sri", 0.0))
    delta_drift = float(telemetry.get("delta_drift", 0.0))
    p_doom_2026 = float(telemetry.get("p_doom_2026", 0.0))

    jsonl_entries = _read_recent_jsonl(AUDIT_STREAM_JSONL, limit=100)
    text_log_lines = _read_recent_text_lines(INCIDENT_TEXT_LOG, limit=120)
    rolling_history = alert_sys.load_json_file(GSRI_HISTORY_PATH, default=[])
    worm_status = alert_sys.load_json_file(WORM_STATUS_PATH, default={})
    if nodes is None:
        nodes = alert_sys.load_json_file(TEE_STATUS_PATH, default=alert_sys.DEFAULT_TEE_NODES)

    # Extract log patterns for forensic attribution
    spike_log_hits = [
        e for e in jsonl_entries if e.get("event") in ("G_SRI_SPIKE_DETECTED", "G_SRI_THRESHOLD_BREACH")
    ]
    tee_fail_log_hits = [
        e for e in jsonl_entries if e.get("event") == "TEE_TPM_PCR_MATCH_FALSE"
    ]
    text_critical_lines = [
        ln for ln in text_log_lines if "[CRITICAL]" in ln or "[ERROR]" in ln or "BREACH" in ln
    ]

    pcr_failed_nodes = [
        n for n in (nodes or []) if str(n.get("pcr_match", "TRUE")).strip().upper() != "TRUE"
    ]
    max_node_latency = max((float(n.get("latency_ms", 0.0)) for n in (nodes or [])), default=0.0)

    # Score candidate risk vectors deterministically based on telemetry + log evidence
    risk_vectors: List[Dict[str, Any]] = []

    # Vector 1: Cognitive Representation Drift (Δ_drift)
    drift_score = min(1.0, round((delta_drift / 0.050) * 0.65, 3))
    risk_vectors.append(
        {
            "vector_id": "RV-COGNITIVE-DRIFT",
            "category": "Cognitive Alignment / StaR-MoE Latent Drift",
            "confidence_score": drift_score,
            "evidence": [
                f"Observed Δ_drift={delta_drift:.4f} vs threshold 0.0450 rad/hr.",
                "Correlates with high-frequency logit variance / representation shift.",
            ],
            "recommended_remediation": "Run CognitiveDriftDetector canary sweep, rollback checkpoint to vkFMv3-stable, and scrub cross-shard logits.",
        }
    )

    # Vector 2: Inter-Institution & Agent Contagion Coupling (C-SRI & S_sys)
    contagion_score = min(
        1.0,
        round(((c_sri / 0.80) * 0.50) + ((s_sys / 0.85) * 0.45), 3),
    )
    risk_vectors.append(
        {
            "vector_id": "RV-CONTAGION-COUPLING",
            "category": "Multi-Agent & Systemic Financial Contagion (S_sys / C-SRI)",
            "confidence_score": contagion_score,
            "evidence": [
                f"Observed S_sys={s_sys:.3f} (crit gate 0.850) and C-SRI={c_sri:.3f} (gate 0.800).",
                f"Historical G-SRI breach/spike log count in audit stream: {len(spike_log_hits)}.",
            ],
            "recommended_remediation": "Engage PB-01 SCRAM cgroup throttle (<=48ms) and partition cross-institution EAIP RPC bridges.",
        }
    )

    # Vector 3: Hardware Enclave / TEE / TPM PCR Integrity Deviation
    tee_score = 0.96 if pcr_failed_nodes else (0.58 if tee_fail_log_hits or max_node_latency > 3.0 else 0.15)
    risk_vectors.append(
        {
            "vector_id": "RV-HARDWARE-TEE-TPM-DRIFT",
            "category": "Confidential Compute Enclave / PCR_MATCH Deviation",
            "confidence_score": round(tee_score, 3),
            "evidence": [
                f"Active PCR_MATCH!=TRUE enclaves: {[n.get('node_id') for n in pcr_failed_nodes] or 'NONE'}.",
                f"Historical TEE mismatch events in JSONL log: {len(tee_fail_log_hits)} | Max quote latency: {max_node_latency:.2f} ms.",
            ],
            "recommended_remediation": "Cordon affected K8s nodes, revoke ML-KEM-1024 session keys, and re-attest physical TPM 2.0 PCR[0..10].",
        }
    )

    # Vector 4: Rapid Autonomous Sub-Agent / EAIP Delegation Burst
    z_score = float((spike_info or {}).get("z_score", 0.0))
    pct_jump = float((spike_info or {}).get("pct_jump", 0.0))
    eaip_score = min(1.0, round((0.40 if g_sri >= G_SRI_WARN_THRESHOLD else 0.10) + min(0.55, z_score / 10.0), 3))
    risk_vectors.append(
        {
            "vector_id": "RV-EAIP-SPAWNING-SURGE",
            "category": "Autonomous Sub-Agent Recursive Delegation Spike",
            "confidence_score": eaip_score,
            "evidence": [
                f"G-SRI={g_sri:.4f} (spike Z={z_score:.2f}, +{pct_jump:.1f}% vs rolling baseline).",
                f"Rolling G-SRI sample window length: {len(rolling_history)} ticks.",
            ],
            "recommended_remediation": "Clamp EAIP v2.4 sub-agent delegation depth to L <= 2 and enforce ephemeral TPM PCR[10] nonce binding.",
        }
    )

    # Vector 5: PQC WORM Ledger SLA Lag
    worm_compliant = bool(worm_status.get("worm_compliant", True)) if isinstance(worm_status, dict) else True
    worm_lag_score = 0.72 if not worm_compliant else 0.10
    risk_vectors.append(
        {
            "vector_id": "RV-PQC-WORM-AUDIT-LAG",
            "category": "Post-Quantum WORM S3 Object Lock Commit Delay",
            "confidence_score": worm_lag_score,
            "evidence": [
                f"WORM logger compliance state: {'COMPLIANT' if worm_compliant else 'NON_COMPLIANT / SLA_EXCEEDED'}.",
                f"Recent critical/error text log lines inspected: {len(text_critical_lines)}.",
            ],
            "recommended_remediation": "Execute immediate `python3 pqc_worm_logger.py --commit-batch` and verify S3 Object Lock Legal Hold.",
        }
    )

    # Vector 6: Existential Capability Overhang (p(doom))
    pdoom_score = min(1.0, round((p_doom_2026 / 0.050) * 0.85, 3))
    risk_vectors.append(
        {
            "vector_id": "RV-CAPABILITY-OVERHANG-PDOOM",
            "category": "Capability-Control Parity Compression / p(doom)",
            "confidence_score": pdoom_score,
            "evidence": [
                f"Observed p(doom)_2026={p_doom_2026:.4f}% vs 0.0500% SCRAM ceiling.",
            ],
            "recommended_remediation": "Enact hardware compute throttle on clusters > 10^26 FLOPs and require 5-of-7 quorum sign-off.",
        }
    )

    ranked_vectors = sorted(risk_vectors, key=lambda v: v["confidence_score"], reverse=True)
    primary_vector = ranked_vectors[0]

    audit_report: Dict[str, Any] = {
        "audit_id": audit_id,
        "generated_utc": now_iso,
        "trigger_reason": trigger_reason,
        "gsri_observed": round(g_sri, 4),
        "thresholds": {
            "warning": G_SRI_WARN_THRESHOLD,
            "critical": G_SRI_CRIT_THRESHOLD,
        },
        "logs_scanned": {
            "incident_audit_stream_jsonl": {"path": AUDIT_STREAM_JSONL, "records_inspected": len(jsonl_entries)},
            "omni_sentinel_incident_log": {"path": INCIDENT_TEXT_LOG, "lines_inspected": len(text_log_lines)},
            "telemetry_snapshot_json": {"path": TELEMETRY_SNAPSHOT_PATH, "exists": os.path.exists(TELEMETRY_SNAPSHOT_PATH)},
            "tee_tpm_status_json": {"path": TEE_STATUS_PATH, "nodes_inspected": len(nodes or [])},
        },
        "primary_risk_vector": primary_vector,
        "ranked_risk_vectors": ranked_vectors,
        "recent_critical_log_excerpts": text_critical_lines[-5:],
    }

    digest = hashlib.sha3_384(json.dumps(audit_report, sort_keys=True).encode("utf-8")).hexdigest()
    audit_report["cryptographic_seal"] = {
        "sha3_384": f"0x{digest}",
        "pqc_signature": alert_sys.generate_ml_dsa_87_sig(digest),
        "standard": "NIST FIPS 204 (ML-DSA-87)",
    }

    alert_sys.save_json_file(PRELIM_AUDIT_JSON_PATH, audit_report)
    md_lines = [
        f"# Omni-Sentinel G-SRI Preliminary Telemetry Audit — `{audit_id}`",
        "",
        f"- **Generated (UTC):** `{now_iso}`",
        f"- **Trigger Reason:** `{trigger_reason}`",
        f"- **Observed G-SRI:** `{g_sri:.4f}` (Warn `{G_SRI_WARN_THRESHOLD:.2f}` / Crit `{G_SRI_CRIT_THRESHOLD:.2f}`)",
        f"- **Primary Identified Risk Vector:** `{primary_vector['vector_id']}` ({primary_vector['category']}) — Confidence `{primary_vector['confidence_score']:.3f}`",
        f"- **Recommended Remediation:** {primary_vector['recommended_remediation']}",
        f"- **SHA3-384 Seal:** `0x{digest}`",
        "",
        "## Ranked Risk Vector Attribution",
        "",
        "| Rank | Vector ID | Category | Confidence Score | Primary Evidence |",
        "| :--- | :--- | :--- | :---: | :--- |",
    ]
    for rank, vec in enumerate(ranked_vectors, start=1):
        md_lines.append(
            f"| {rank} | `{vec['vector_id']}` | {vec['category']} | `{vec['confidence_score']:.3f}` | {vec['evidence'][0]} |"
        )

    if text_critical_lines:
        md_lines.extend(["", "## Recent Critical Telemetry Log Excerpts", ""])
        for line in text_critical_lines[-5:]:
            md_lines.append(f"- `{line}`")

    with open(PRELIM_AUDIT_MD_PATH, "w", encoding="utf-8") as fh:
        fh.write("\n".join(md_lines) + "\n")

    return audit_report


def run_gsri_watch_and_audit(gsri_override: Optional[float] = None) -> Tuple[int, Dict[str, Any]]:
    """
    Standalone single-pass G-SRI watcher: loads current telemetry, checks warning/critical
    thresholds, triggers notification sequence, and initiates preliminary log audit on breach.
    """
    telemetry = alert_sys.load_json_file(TELEMETRY_SNAPSHOT_PATH, default={})
    if not isinstance(telemetry, dict) or "g_sri" not in telemetry:
        telemetry = {
            "s_sys": 0.925,
            "g_sri": 0.120,
            "c_sri": 0.880,
            "p_doom_2026": 0.0125,
            "delta_drift": 0.078,
            "source": "baseline_fallback",
        }
    if gsri_override is not None:
        telemetry["g_sri"] = float(gsri_override)
        telemetry["override_applied"] = True

    g_sri = float(telemetry.get("g_sri", 0.0))
    breached = g_sri >= G_SRI_WARN_THRESHOLD
    is_critical = g_sri >= G_SRI_CRIT_THRESHOLD

    audit_report: Optional[Dict[str, Any]] = None
    notification_receipt: Optional[Dict[str, Any]] = None

    if breached:
        nodes = alert_sys.load_json_file(TEE_STATUS_PATH, default=alert_sys.DEFAULT_TEE_NODES)
        audit_report = initiate_preliminary_telemetry_audit(
            telemetry=telemetry,
            nodes=nodes,
            trigger_reason="G_SRI_CRITICAL_BREACH" if is_critical else "G_SRI_WARNING_BREACH",
        )
        primary = audit_report["primary_risk_vector"]
        severity = "CRITICAL" if is_critical else "HIGH"
        alert_obj = alert_sys.create_and_dispatch_alert(
            alert_type="G_SRI_THRESHOLD_BREACH_AUDITED",
            severity=severity,
            title=(
                f"G-SRI={g_sri:.4f} Exceeded Safety Gate; Primary Risk Vector: "
                f"{primary['vector_id']} ({primary['confidence_score']:.2f})"
            ),
            details={
                "g_sri": g_sri,
                "threshold": G_SRI_CRIT_THRESHOLD if is_critical else G_SRI_WARN_THRESHOLD,
                "preliminary_audit_id": audit_report["audit_id"],
                "primary_risk_vector": primary,
                "audit_report_json": PRELIM_AUDIT_JSON_PATH,
            },
            recommended_action=primary["recommended_remediation"],
        )
        db_inc = alert_db.log_high_priority_incident(
            alert_type="G_SRI_THRESHOLD_BREACH",
            priority=severity,
            deviation_summary=alert_obj["title"],
            remediation_actions=[
                primary["recommended_remediation"],
                f"Inspect preliminary log audit dossier: {PRELIM_AUDIT_MD_PATH}",
            ],
            g_sri=g_sri,
            threshold_limit=G_SRI_CRIT_THRESHOLD if is_critical else G_SRI_WARN_THRESHOLD,
        )
        notification_receipt = {
            "alert_id": alert_obj["alert_id"],
            "incident_db_id": db_inc["incident_id"],
            "webhook_delivery": db_inc["webhook_delivery"],
        }

    result = {
        "status": "BREACH_AUDITED" if breached else "NOMINAL",
        "g_sri": g_sri,
        "thresholds": {"warning": G_SRI_WARN_THRESHOLD, "critical": G_SRI_CRIT_THRESHOLD},
        "notification_sequence": notification_receipt,
        "preliminary_audit": audit_report,
    }
    return (2 if breached else 0), result


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Watch G-SRI metrics, dispatch notifications, and audit Omni-Sentinel telemetry logs on threshold breach."
    )
    parser.add_argument("--once", action="store_true", help="Run a single watch & audit check and exit.")
    parser.add_argument("--gsri-override", type=float, default=None, help="Override G-SRI value for breach verification.")
    args = parser.parse_args()
    code, payload = run_gsri_watch_and_audit(gsri_override=args.gsri_override)
    print(json.dumps(payload, indent=2))
    return code


if __name__ == "__main__":
    sys.exit(main())
