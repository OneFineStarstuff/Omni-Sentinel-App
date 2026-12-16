#!/usr/bin/env python3
"""
omni_daily_executive_report.py - Standardized Daily Executive Governance & Risk Summary Generator
Omni-Sentinel Cognitive Execution Environment v4.5

Aggregates:
  1. Daily systemic-risk telemetry (`G-SRI`, `S_sys`, `C-SRI`, `Δ_drift`, `p(doom)`) and rolling 24h G-SRI stats
  2. Hardware TEE/TPM attestation logs (`vardata/tee_tpm_attestation_status.json` + JSONL audit stream)
  3. AWS S3 Object Lock WORM ledger commit compliance (`pqc_worm_logger.py`)
  4. Structured Deviations & Recommended Remediation Steps section

Outputs:
  - /app/applet/vardata/daily_executive_summary.md
  - /app/applet/vardata/daily_executive_summary_<YYYY-MM-DD>.md
  - /app/applet/vardata/daily_executive_summary.json
"""

import argparse
import hashlib
import json
import os
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

from omni_sentinel_gsri_tee_monitor import (
    DEFAULT_TELEMETRY_ENDPOINT,
    G_SRI_CRIT_THRESHOLD,
    G_SRI_WARN_THRESHOLD,
    S_SYS_CRIT_THRESHOLD,
    S_SYS_WARN_THRESHOLD,
    poll_telemetry,
)
from omni_sentinel_telemetry_log_auditor import initiate_preliminary_telemetry_audit
from omni_worm_tee_verifier import (
    verify_pqc_worm_logger_status,
    verify_tee_tpm_pcr_match,
)

APP_ROOT = os.path.dirname(os.path.abspath(__file__))
VAR_DIR = os.path.join(APP_ROOT, "vardata")
os.makedirs(VAR_DIR, exist_ok=True)

ALERTS_FILE = os.path.join(VAR_DIR, "alerts.json")
GSRI_HISTORY_FILE = os.path.join(VAR_DIR, "gsri_rolling_history.json")
AUDIT_STREAM_JSONL = os.path.join(VAR_DIR, "incident_audit_stream.jsonl")
DAILY_REPORT_LATEST = os.path.join(VAR_DIR, "daily_executive_summary.md")
DAILY_REPORT_JSON = os.path.join(VAR_DIR, "daily_executive_summary.json")


def _load_json(path: str, default: Any) -> Any:
    if os.path.exists(path):
        try:
            with open(path, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return default
    return default


def _load_recent_jsonl(path: str, limit: int = 100) -> List[Dict[str, Any]]:
    if not os.path.exists(path):
        return []
    records: List[Dict[str, Any]] = []
    try:
        with open(path, "r", encoding="utf-8") as f:
            lines = [ln.strip() for ln in f if ln.strip()]
        for ln in lines[-limit:]:
            try:
                records.append(json.loads(ln))
            except ValueError:
                continue
    except OSError:
        return []
    return records


def _compute_rolling_gsri_stats(history: Any, current_gsri: float) -> Dict[str, Any]:
    values: List[float] = []
    if isinstance(history, list):
        for item in history:
            if isinstance(item, (int, float)):
                values.append(float(item))
            elif isinstance(item, dict) and "g_sri" in item:
                values.append(float(item["g_sri"]))
    if not values:
        values = [current_gsri]
    return {
        "sample_count": len(values),
        "min_gsri": round(min(values), 4),
        "mean_gsri": round(sum(values) / len(values), 4),
        "peak_gsri": round(max(values), 4),
    }


def _compute_0900_utc_window(now: datetime) -> Dict[str, str]:
    cutoff_today = now.replace(hour=9, minute=0, second=0, microsecond=0)
    window_end = cutoff_today if now >= cutoff_today else cutoff_today - timedelta(days=1)
    window_start = window_end - timedelta(days=1)
    return {
        "window_start_utc": window_start.strftime("%Y-%m-%d %H:%M UTC"),
        "window_end_utc": window_end.strftime("%Y-%m-%d %H:%M UTC"),
        "label": f"{window_start.strftime('%Y-%m-%d 09:00 UTC')} -> {window_end.strftime('%Y-%m-%d 09:00 UTC')}",
    }


def _collect_deviations_and_remediations(
    telemetry: Dict[str, Any],
    gsri_state: str,
    tee_health: Dict[str, Any],
    worm_status: Dict[str, Any],
    audit_events: List[Dict[str, Any]],
) -> List[Dict[str, str]]:
    deviations: List[Dict[str, str]] = []

    gsri = float(telemetry.get("g_sri", 0.0))
    s_sys = float(telemetry.get("s_sys", 0.0))
    delta_drift = float(telemetry.get("delta_drift", 0.0))

    # 1. G-SRI threshold deviation + optional automated telemetry log audit
    if gsri >= G_SRI_WARN_THRESHOLD:
        audit_summary = initiate_preliminary_telemetry_audit(
            telemetry=telemetry,
            trigger_reason="DAILY_EXECUTIVE_DEVIATION_CHECK",
        )
        primary_vec = audit_summary.get("primary_risk_vector", {})
        deviations.append(
            {
                "id": "DEV-GSRI-01",
                "severity": "CRITICAL" if gsri >= G_SRI_CRIT_THRESHOLD else "HIGH",
                "domain": "G-SRI Systemic Risk [FICTIONAL / SIMULATED]",
                "observation": (
                    f"G-SRI={gsri:.4f} ({gsri_state}) exceeded gate "
                    f"({G_SRI_CRIT_THRESHOLD:.2f} crit / {G_SRI_WARN_THRESHOLD:.2f} warn); "
                    f"primary attributed vector: {primary_vec.get('vector_id', 'N/A')}"
                ),
                "remediation": str(
                    primary_vec.get(
                        "recommended_remediation",
                        "Run `python3 omni_sentinel_telemetry_log_auditor.py --once` and engage PB-01 compute throttle.",
                    )
                ),
            }
        )

    # 2. Composite S_sys macro index deviation
    if s_sys >= S_SYS_WARN_THRESHOLD:
        deviations.append(
            {
                "id": "DEV-SSYS-02",
                "severity": "CRITICAL" if s_sys >= S_SYS_CRIT_THRESHOLD else "MEDIUM",
                "domain": "Macro Systemic Index S_sys [FICTIONAL / SIMULATED]",
                "observation": (
                    f"S_sys={s_sys:.4f} exceeds nominal ceiling {S_SYS_WARN_THRESHOLD:.2f} "
                    f"(SCRAM gate {S_SYS_CRIT_THRESHOLD:.2f})."
                ),
                "remediation": (
                    "Maintain Tier-1 autonomous compute throttle, partition cross-institution EAIP RPC bridges, "
                    "and track DORA Art. 19 classification readiness."
                ),
            }
        )

    # 3. Cognitive representation drift deviation
    if delta_drift >= 0.050:
        deviations.append(
            {
                "id": "DEV-DRIFT-03",
                "severity": "HIGH" if delta_drift >= 0.075 else "MEDIUM",
                "domain": "Cognitive Representation Drift (Delta_drift) [SIMULATED]",
                "observation": f"Observed Delta_drift={delta_drift:.4f} vs SLA bound < 0.0500.",
                "remediation": (
                    "Execute CognitiveDriftDetector canary sweep, verify StaR-MoE entropy H(R) >= 6.85 bits, "
                    "and prepare rollback to attested checkpoint vkFMv3-stable."
                ),
            }
        )

    # 4. Hardware TEE/TPM PCR_MATCH deviation
    if not tee_health.get("all_pcr_match_true", True):
        failed_ids = [n.get("node_id", "UNKNOWN") for n in tee_health.get("violated_nodes", [])]
        deviations.append(
            {
                "id": "DEV-TEE-04",
                "severity": "CRITICAL",
                "domain": "Hardware TEE / TPM Attestation Logs",
                "observation": f"PCR_MATCH=FALSE or digest mismatch on node(s): {', '.join(failed_ids)}.",
                "remediation": (
                    "Immediately cordon affected Kubernetes confidential nodes, revoke ML-KEM-1024 session keys, "
                    "inspect PCR[0,7,10] / SPDM quotes, and run `python3 omni_worm_tee_verifier.py` after re-attestation."
                ),
            }
        )

    # 5. Historical PCR mismatch events in JSONL telemetry logs
    recent_pcr_log_fails = [
        e for e in audit_events if e.get("event") == "TEE_TPM_PCR_MATCH_FALSE"
    ]
    if recent_pcr_log_fails and tee_health.get("all_pcr_match_true", True):
        deviations.append(
            {
                "id": "DEV-TEE-HIST-05",
                "severity": "ADVISORY",
                "domain": "TEE/TPM Log History Audit",
                "observation": (
                    f"{len(recent_pcr_log_fails)} historical TEE_TPM_PCR_MATCH_FALSE event(s) present in "
                    f"`incident_audit_stream.jsonl` (current live hardware state is 100% PCR_MATCH=TRUE)."
                ),
                "remediation": (
                    "Retain historical mismatch forensic trace in WORM audit archive and confirm GIEN-ZTAI-02 "
                    "firmware patch parity across all cluster tiers."
                ),
            }
        )

    # 6. PQC WORM S3 Object Lock SLA or batch failure deviations
    if not worm_status.get("worm_compliant", False) or worm_status.get("issues"):
        issues_txt = "; ".join(worm_status.get("issues", [])) or "Schedule SLA delay exceeded."
        deviations.append(
            {
                "id": "DEV-WORM-06",
                "severity": "HIGH",
                "domain": "AWS S3 Object Lock WORM Compliance (SEC Rule 17a-4 / FIPS 204)",
                "observation": issues_txt,
                "remediation": (
                    "Run `python3 pqc_worm_logger.py` to commit a fresh ML-DSA-87 COMPLIANCE batch, "
                    "verify IAM `s3:PutObjectRetention` & Legal Hold, and confirm cron interval <= 30m."
                ),
            }
        )

    return deviations


def collect_daily_executive_snapshot(max_worm_delay_minutes: int = 30) -> Dict[str, Any]:
    now = datetime.now(timezone.utc)
    window_info = _compute_0900_utc_window(now)
    telemetry = poll_telemetry(DEFAULT_TELEMETRY_ENDPOINT)
    source = str(telemetry.get("source", "vardata/telemetry_snapshot.json"))
    is_simulated_source = (
        "fallback" in source.lower()
        or "mockdata" in source.lower()
        or "simulated" in source.lower()
        or telemetry.get("simulated", True)
    )

    tee_health = verify_tee_tpm_pcr_match()
    worm_status = verify_pqc_worm_logger_status(max_delay_minutes=max_worm_delay_minutes)
    alerts = _load_json(ALERTS_FILE, default=[])
    gsri_history = _load_json(GSRI_HISTORY_FILE, default=[])
    audit_events = _load_recent_jsonl(AUDIT_STREAM_JSONL, limit=100)

    gsri = float(telemetry.get("g_sri", 0.0))
    if gsri >= G_SRI_CRIT_THRESHOLD:
        gsri_state = "CRITICAL_BREACH"
    elif gsri >= G_SRI_WARN_THRESHOLD:
        gsri_state = "WARNING_ELEVATED"
    else:
        gsri_state = "NOMINAL"

    gsri_stats = _compute_rolling_gsri_stats(gsri_history, gsri)
    gsri_alerts = [
        a
        for a in (alerts if isinstance(alerts, list) else [])
        if "G_SRI" in str(a.get("alert_type", ""))
    ][:5]

    deviations = _collect_deviations_and_remediations(
        telemetry=telemetry,
        gsri_state=gsri_state,
        tee_health=tee_health,
        worm_status=worm_status,
        audit_events=audit_events,
    )

    return {
        "generated_at_utc": now.isoformat(),
        "report_date": now.strftime("%Y-%m-%d"),
        "evaluation_window": window_info,
        "telemetry_source": source,
        "telemetry_provenance": "SIMULATED / PLACEHOLDER" if is_simulated_source else "LIVE_COLLECTOR",
        "telemetry": telemetry,
        "gsri_state": gsri_state,
        "gsri_stats_rolling": gsri_stats,
        "gsri_thresholds": {
            "warning": G_SRI_WARN_THRESHOLD,
            "critical": G_SRI_CRIT_THRESHOLD,
        },
        "recent_gsri_alerts": gsri_alerts,
        "audit_events_scanned": len(audit_events),
        "tee_health": tee_health,
        "worm_status": worm_status,
        "deviations": deviations,
    }


def render_executive_markdown(snapshot: Dict[str, Any]) -> str:
    t = snapshot["telemetry"]
    tee = snapshot["tee_health"]
    worm = snapshot["worm_status"]
    s3_cfg = worm.get("s3_object_lock_config", {})
    gsri_val = float(t.get("g_sri", 0.0))
    warn_gate = snapshot["gsri_thresholds"]["warning"]
    crit_gate = snapshot["gsri_thresholds"]["critical"]
    rolling = snapshot["gsri_stats_rolling"]
    deviations: List[Dict[str, str]] = snapshot.get("deviations", [])
    prov_tag = f"[{snapshot['telemetry_provenance']}]"

    overall_posture = "NOMINAL / GREEN"
    if any(d["severity"] == "CRITICAL" for d in deviations) or not tee["all_pcr_match_true"]:
        overall_posture = "CRITICAL ESCALATION"
    elif deviations or not worm["worm_compliant"]:
        overall_posture = "ACTION REQUIRED (DEVIATIONS LOGGED)"

    lines: List[str] = [
        "# Omni-Sentinel Executive Daily Governance, Telemetry & Risk Summary",
        f"**Evaluation Window (09:00 UTC Closeout):** `{snapshot['evaluation_window']['label']}`  ",
        f"**Report Date (UTC):** `{snapshot['report_date']}` | **Generated:** `{snapshot['generated_at_utc']}`  ",
        f"**Overall Executive Posture:** **{overall_posture}** | **Telemetry Provenance:** `{prov_tag}` (`{snapshot['telemetry_source']}`)",
        "",
        "> **Epistemic Disclosure:** Metrics marked `[SIMULATED / PLACEHOLDER]` or `[FICTIONAL]` represent synthetic supervisory fixtures / fictional GIEN constructs unless fed by live production telemetry endpoints; TEE/TPM node manifests and AWS S3 WORM batch logs reflect locally verified `vardata/` state.",
        "",
        "---",
        "",
        "## 1. Executive Scorecard",
        "",
        "| Domain | Observed Value / Ratio | Target / Threshold | Status |",
        "|---|---|---|---|",
        f"| **Global Systemic Risk Index (`G-SRI` [FICTIONAL])** | `{gsri_val:.4f}` `{prov_tag}` (24h Peak `{rolling['peak_gsri']:.4f}`) | Warn `< {warn_gate:.2f}` / Crit `< {crit_gate:.2f}` | `{snapshot['gsri_state']}` |",
        f"| **Systemic Macro Index (`S_sys` [FICTIONAL])** | `{float(t.get('s_sys', 0.0)):.4f}` `{prov_tag}` | `< {S_SYS_WARN_THRESHOLD:.2f}` (`{S_SYS_CRIT_THRESHOLD:.2f}` SCRAM) | `{'BREACH' if float(t.get('s_sys', 0)) >= S_SYS_CRIT_THRESHOLD else 'ELEVATED' if float(t.get('s_sys', 0)) >= S_SYS_WARN_THRESHOLD else 'NOMINAL'}` |",
        f"| **TEE / TPM Attestation (`PCR_MATCH`)** | `{tee['verified_count']}/{tee['total_nodes']}` (`{tee['attestation_density_pct']}%`) | `100% PCR_MATCH=TRUE` | `{'VERIFIED' if tee['all_pcr_match_true'] else 'CRITICAL_MISMATCH'}` |",
        f"| **AWS S3 Object Lock WORM Upload** | `{worm['latest_batch_id']}` (`{worm['minutes_since_last_commit']}m` ago) | `COMMITTED_LOCKED <= {worm['max_allowed_delay_minutes']}m` | `{'CONFIRMED' if worm['worm_compliant'] else 'OVERDUE / ATTENTION'}` |",
        "",
        "---",
        "",
        "## 2. G-SRI & Systemic Risk Telemetry Breakdown",
        f"- **Current G-SRI [FICTIONAL]:** `{gsri_val:.4f}` `{prov_tag}` (`{snapshot['gsri_state']}` vs. Warning `{warn_gate:.2f}`, Critical `{crit_gate:.2f}`)",
        f"- **Rolling History Window (`{rolling['sample_count']}` ticks):** Min `{rolling['min_gsri']:.4f}` | Mean `{rolling['mean_gsri']:.4f}` | Peak `{rolling['peak_gsri']:.4f}`",
        f"- **Sub-Indices `{prov_tag}`:** `C-SRI = {float(t.get('c_sri', 0.0)):.3f}`, `Delta_drift = {float(t.get('delta_drift', 0.0)):.4f}`, `p(doom)_2026 = {float(t.get('p_doom_2026', 0.0)):.4f}`",
        f"- **Audit Stream Coverage:** `{snapshot['audit_events_scanned']}` JSONL audit records inspected; `{len(snapshot['recent_gsri_alerts'])}` recent G-SRI alert(s) in `vardata/alerts.json`.",
    ]

    for alert in snapshot["recent_gsri_alerts"][:3]:
        lines.append(
            f"  - `{alert.get('timestamp', 'N/A')}` | **[{alert.get('severity')}]** {alert.get('title')}"
        )

    lines.extend(
        [
            "",
            "---",
            "",
            "## 3. TEE / TPM Hardware Attestation Logs (`PCR_MATCH` Verification)",
            f"- **Invariant Status:** `PCR_MATCH = {tee['pcr_match_status']}` ({tee['verified_count']}/{tee['total_nodes']} hardware security modules verified)",
            "",
            "| Node ID | Enclave / Module Type | PCR / RTMR Register | Latency (ms) | `PCR_MATCH` | Digest Parity |",
            "|---|---|---|---|---|---|",
        ]
    )

    for node in tee["verified_nodes"] + tee["violated_nodes"]:
        lines.append(
            f"| `{node['node_id']}` | {node['enclave_type']} | `{node['pcr_register']}` | `{node['latency_ms']}` | `{node['pcr_match']}` | `{'MATCH' if node['digest_parity'] else 'MISMATCH'}` |"
        )

    lines.extend(
        [
            "",
            "---",
            "",
            "## 4. AWS S3 Object Lock WORM Audit Batch Upload Confirmation",
            f"- **Target Bucket:** `{worm['s3_bucket']}`",
            f"- **S3 Object Lock Policy Verified:** `{s3_cfg.get('config_verified', False)}` (`Mode={s3_cfg.get('batch_retention_mode')}`, `Retention={s3_cfg.get('bucket_retention_years')}Y`, `LegalHold={s3_cfg.get('batch_legal_hold')}`)",
            f"- **Ledger Totals:** `{worm['committed_locked_batches']}` `COMMITTED_LOCKED` batches / `{worm['failed_batches_in_history']}` historical failures (`{worm['total_batches']}` total entries)",
            f"- **Latest Batch:** `{worm['latest_batch_id']}` (Committed `{worm['last_commit_timestamp']}`, `{worm['minutes_since_last_commit']}` minutes ago)",
            f"- **Schedule SLA (`<= {worm['max_allowed_delay_minutes']}m`):** `{'PASS' if worm['schedule_sla_met'] else 'FAIL — OVERDUE'}`",
            "",
            "---",
            "",
            "## 5. Highlighted Deviations & Recommended Remediation Steps",
        ]
    )

    if not deviations:
        lines.append(
            "- ✅ **Zero active deviations detected** across G-SRI, macro telemetry, hardware TEE/TPM attestation, and S3 Object Lock WORM audit cadence."
        )
    else:
        lines.append(f"- **Active & Historical Deviations Identified:** `{len(deviations)}` item(s) requiring review or remediation.")
        lines.append("")
        lines.append("| ID | Severity | Domain | Observed Deviation | Recommended Remediation Steps |")
        lines.append("|---|---|---|---|---|")
        for dev in deviations:
            lines.append(
                f"| `{dev['id']}` | **{dev['severity']}** | {dev['domain']} | {dev['observation']} | {dev['remediation']} |"
            )

    body_text = "\n".join(lines)
    digest = hashlib.sha3_384(body_text.encode("utf-8")).hexdigest()
    lines.extend(
        [
            "",
            "---",
            "## 6. Post-Quantum Cryptographic Integrity Seal (Simulated FIPS 204 / SHA3-384)",
            f"- **SHA3-384 Digest:** `{digest}`",
            f"- **NIST FIPS 204 Label:** `mldsa87_{digest[:48]}...` *(local hash placeholder; production signing occurs in HSM/Nitro enclave)*",
        ]
    )
    return "\n".join(lines) + "\n"


def generate_daily_executive_report(
    max_worm_delay_minutes: int = 30,
    output_path: str = DAILY_REPORT_LATEST,
) -> Dict[str, Any]:
    snapshot = collect_daily_executive_snapshot(max_worm_delay_minutes=max_worm_delay_minutes)
    markdown = render_executive_markdown(snapshot)

    dated_path = os.path.join(
        VAR_DIR, f"daily_executive_summary_{snapshot['report_date']}.md"
    )
    with open(output_path, "w", encoding="utf-8") as f:
        f.write(markdown)
    with open(dated_path, "w", encoding="utf-8") as f:
        f.write(markdown)
    with open(DAILY_REPORT_JSON, "w", encoding="utf-8") as f:
        json.dump(snapshot, f, indent=2)

    return {
        "latest_report_path": output_path,
        "dated_report_path": dated_path,
        "json_report_path": DAILY_REPORT_JSON,
        "snapshot": snapshot,
        "markdown": markdown,
    }


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Aggregate daily telemetry, TEE/TPM logs, G-SRI metrics, and deviations into an executive summary."
    )
    parser.add_argument(
        "--max-delay",
        type=int,
        default=30,
        help="Max allowed minutes since last WORM batch upload (default: 30).",
    )
    parser.add_argument("--output", type=str, default=DAILY_REPORT_LATEST, help="Output Markdown path.")
    parser.add_argument("--stdout", action="store_true", help="Print Markdown report to stdout.")
    parser.add_argument("--json", action="store_true", help="Print structured snapshot JSON to stdout.")
    args = parser.parse_args()

    res = generate_daily_executive_report(
        max_worm_delay_minutes=args.max_delay,
        output_path=args.output,
    )
    if args.json:
        print(json.dumps(res["snapshot"], indent=2))
    elif args.stdout:
        print(res["markdown"])
    else:
        print(
            "Daily executive summary generated:\n"
            f"- {res['latest_report_path']}\n"
            f"- {res['dated_report_path']}\n"
            f"- {res['json_report_path']}"
        )


if __name__ == "__main__":
    main()
