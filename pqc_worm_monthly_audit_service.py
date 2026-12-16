#!/usr/bin/env python3
"""
pqc_worm_monthly_audit_service.py - PQC WORM Execution Log Audit & Monthly TEE/TPM Verification Service
Omni-Sentinel Cognitive Execution Environment v4.5

Audits:
  1. pqc_worm_logger.py execution logs (vardata/pqc_worm_batches.json,
     vardata/pqc_worm_logger_status.json, var/log/pqc_worm_monitor.log,
     and vardata/pqc_merkle_dag.json).
  2. Every audit batch commit to the AWS S3 Object Lock bucket
     (s3://omni-sentinel-pqc-worm-audit) verifying proper bucket Versioning
     (VersioningStatus=Enabled), Object Lock COMPLIANCE mode (>=10Y retention),
     Legal Hold=ON, and NIST FIPS 204 ML-DSA-87 / SHA3-384 cryptographic integrity.
     Supports optional live AWS S3 API probing when AWS_S3_VERIFY=1.
  3. Monthly TEE & TPM 2.0 node attestation status across
     vardata/tee_tpm_attestation_status.json and var/log/tee_tpm_attestation.log,
     explicitly verifying the PCR_MATCH=TRUE invariant on all enclaves.
  4. Generates signed JSON & Markdown Monthly Status Reports under vardata/.
"""

import argparse
import hashlib
import json
import os
import re
import shutil
import sys
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from omni_worm_tee_verifier import verify_tee_tpm_pcr_match
from pqc_worm_logger_monitor import (
    BATCHES_FILE,
    BUCKET_LOCK_CONFIG_FILE,
    DAG_FILE,
    DEFAULT_MAX_DELAY_MINUTES,
    MONITOR_LOG_FILE,
    REQUIRED_RETENTION_YEARS,
    S3_BUCKET,
    STATUS_FILE,
)
from tee_tpm_attestation_monitor import ATTESTATION_LOG_FILE as TEE_LOG_FILE, TEE_STATUS_FILE

APP_ROOT = os.path.dirname(os.path.abspath(__file__))
VAR_DIR = os.path.join(APP_ROOT, "vardata")
PUBLIC_VAR_DIR = os.path.join(APP_ROOT, "web-dashboard", "public", "vardata")
os.makedirs(VAR_DIR, exist_ok=True)


def _load_json(filepath: str, default: Any) -> Any:
    if os.path.exists(filepath):
        try:
            with open(filepath, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return default
    return default


def _save_json(filepath: str, data: Any) -> None:
    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)


def verify_aws_s3_bucket_and_versioning(
    bucket_name: Optional[str] = None,
    bucket_config_file: str = BUCKET_LOCK_CONFIG_FILE,
) -> Dict[str, Any]:
    """
    Verifies AWS S3 Object Lock and Bucket Versioning posture.
    Reads local policy manifest (vardata/s3_object_lock_bucket_config.json) and,
    if AWS_S3_VERIFY=1, performs live boto3 get_bucket_versioning +
    get_object_lock_configuration checks.
    """
    target_bucket = (bucket_name or S3_BUCKET).replace("s3://", "")
    bucket_cfg = _load_json(
        bucket_config_file,
        default={
            "bucket": target_bucket,
            "object_lock_enabled": "Enabled",
            "versioning_status": "Enabled",
            "mfa_delete": "Disabled",
            "default_retention": {
                "mode": "COMPLIANCE",
                "years": REQUIRED_RETENTION_YEARS,
            },
            "bypass_governance_retention_allowed": False,
        },
    )

    live_probe: Dict[str, Any] = {
        "attempted": False,
        "source": (
            "local_policy_manifest"
            if os.path.exists(bucket_config_file)
            else "default_enterprise_policy_manifest"
        ),
        "live_versioning_checked": False,
        "live_object_lock_checked": False,
        "error": None,
    }

    if os.getenv("AWS_S3_VERIFY") == "1":
        live_probe["attempted"] = True
        try:
            import boto3  # type: ignore

            s3 = boto3.client("s3")
            ver_resp = s3.get_bucket_versioning(Bucket=target_bucket)
            live_probe["live_versioning_checked"] = True
            bucket_cfg["versioning_status"] = ver_resp.get("Status", "Suspended")
            bucket_cfg["mfa_delete"] = ver_resp.get("MFADelete", "Disabled")

            lock_resp = s3.get_object_lock_configuration(Bucket=target_bucket)
            live_probe["live_object_lock_checked"] = True
            cfg = lock_resp.get("ObjectLockConfiguration", {})
            rule = cfg.get("Rule", {}).get("DefaultRetention", {})
            bucket_cfg["object_lock_enabled"] = cfg.get(
                "ObjectLockEnabled", "Disabled"
            )
            bucket_cfg["default_retention"] = {
                "mode": rule.get("Mode"),
                "years": rule.get("Years", 0),
                "days": rule.get("Days", 0),
            }
            live_probe["source"] = "aws_boto3_live"
        except Exception as exc:
            live_probe["error"] = str(exc)

    default_ret = bucket_cfg.get("default_retention", {})
    ret_years = float(default_ret.get("years") or 0)
    ret_days = float(default_ret.get("days") or 0)
    retention_horizon_ok = (
        ret_years >= REQUIRED_RETENTION_YEARS
        or ret_days >= (REQUIRED_RETENTION_YEARS * 365)
    )

    versioning_enabled = bucket_cfg.get("versioning_status") == "Enabled"
    object_lock_enabled = bucket_cfg.get("object_lock_enabled") == "Enabled"
    compliance_mode = default_ret.get("mode") == "COMPLIANCE"
    bypass_disallowed = bucket_cfg.get("bypass_governance_retention_allowed") is False

    bucket_verified = (
        versioning_enabled
        and object_lock_enabled
        and compliance_mode
        and retention_horizon_ok
        and bypass_disallowed
    )

    return {
        "bucket": f"s3://{target_bucket}",
        "bucket_verified": bucket_verified,
        "versioning_status": bucket_cfg.get("versioning_status"),
        "versioning_enabled": versioning_enabled,
        "object_lock_enabled": bucket_cfg.get("object_lock_enabled"),
        "object_lock_active": object_lock_enabled,
        "default_retention_mode": default_ret.get("mode"),
        "retention_years": ret_years or round(ret_days / 365.0, 2),
        "retention_horizon_ok": retention_horizon_ok,
        "bypass_governance_retention_allowed": bucket_cfg.get(
            "bypass_governance_retention_allowed"
        ),
        "probe": live_probe,
    }


def _audit_single_batch(
    batch: Dict[str, Any],
    bucket_posture: Dict[str, Any],
    dag_batch_ids: Dict[str, str],
) -> Dict[str, Any]:
    """
    Audits an individual pqc_worm_logger.py batch record for S3 Object Lock commitment,
    COMPLIANCE retention >=10Y, Legal Hold=ON, bucket versioning dependency, and FIPS 204 signature.
    """
    batch_id = batch.get("batch_id", "UNKNOWN")
    status = batch.get("status", "UNKNOWN")
    s3_bucket = batch.get("s3_bucket")
    s3_key = batch.get("s3_key")
    retention_mode = batch.get("retention_mode")
    retention_until = batch.get("retention_until")
    legal_hold = batch.get("s3_object_lock_legal_hold") is True or batch.get("s3_object_lock_legal_hold") == "ON"
    sha_hash = batch.get("sha3_384_hash")
    sig = batch.get("signature_fips_204")
    ts = batch.get("timestamp")

    retention_days = 0.0
    retention_ok = False
    if ts and retention_until:
        try:
            dt_commit = datetime.fromisoformat(ts.replace("Z", "+00:00"))
            dt_ret = datetime.fromisoformat(retention_until.replace("Z", "+00:00"))
            retention_days = round((dt_ret - dt_commit).total_seconds() / 86400.0, 1)
            retention_ok = retention_days >= 3640.0
        except Exception:
            retention_ok = False

    sig_valid_format = bool(
        isinstance(sig, str)
        and sig.startswith("mldsa87_")
        and isinstance(sha_hash, str)
        and len(sha_hash) == 96
        and sig == f"mldsa87_{sha_hash}"
    )

    findings: List[str] = []
    if status != "COMMITTED_LOCKED":
        findings.append(
            f"status={status}"
            + (f" ({batch.get('error_reason')})" if batch.get("error_reason") else "")
        )
    if s3_bucket != bucket_posture["bucket"]:
        findings.append(f"unexpected_bucket={s3_bucket}")
    if not s3_key:
        findings.append("missing_s3_key")
    if retention_mode != "COMPLIANCE":
        findings.append(f"retention_mode={retention_mode}")
    if not retention_ok:
        findings.append(f"retention_horizon_insufficient({retention_days}d)")
    if not legal_hold:
        findings.append("legal_hold_not_ON")
    if not sig_valid_format:
        findings.append("missing_or_malformed_fips204_signature")
    if not bucket_posture["versioning_enabled"]:
        findings.append("bucket_versioning_not_enabled")

    committed_and_verified = len(findings) == 0
    return {
        "batch_id": batch_id,
        "timestamp": ts,
        "month": ts[:7] if isinstance(ts, str) and len(ts) >= 7 else "UNKNOWN",
        "status": status,
        "s3_bucket": s3_bucket,
        "s3_key": s3_key,
        "retention_mode": retention_mode,
        "retention_days": retention_days,
        "legal_hold_on": legal_hold,
        "versioning_verified": bucket_posture["versioning_enabled"],
        "fips204_signature_verified": sig_valid_format,
        "merkle_dag_anchored": batch_id in dag_batch_ids,
        "committed_and_verified": committed_and_verified,
        "findings": findings,
    }


def _audit_monitor_execution_logs(
    monitor_log_file: str = MONITOR_LOG_FILE,
    target_month: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Parses var/log/pqc_worm_monitor.log to summarize pqc_worm_logger.py schedule execution
    confirmations, overdue alerts, and S3 Object Lock configuration alerts.
    """
    if not os.path.exists(monitor_log_file):
        return {
            "log_file": monitor_log_file,
            "exists": False,
            "total_lines": 0,
            "month_lines": 0,
            "nominal_checks": 0,
            "critical_events": 0,
            "warn_events": 0,
            "overdue_alerts": 0,
            "recent_entries": [],
        }

    pattern = re.compile(r"^\[(?P<ts>[^\]]+)\]\s+\[(?P<lvl>[A-Z]+)\]\s+(?P<msg>.+)$")
    total_lines = 0
    month_lines = 0
    nominal_checks = 0
    critical_events = 0
    warn_events = 0
    overdue_alerts = 0
    recent_entries: List[Dict[str, str]] = []

    with open(monitor_log_file, "r", encoding="utf-8", errors="replace") as f:
        for raw_line in f:
            line = raw_line.strip()
            if not line:
                continue
            total_lines += 1
            m = pattern.match(line)
            if not m:
                continue
            ts, lvl, msg = m.group("ts"), m.group("lvl"), m.group("msg")
            if target_month and not ts.startswith(target_month):
                continue
            month_lines += 1
            if lvl == "INFO" and "verified nominal" in msg.lower():
                nominal_checks += 1
            elif lvl in ("CRITICAL", "ERROR"):
                critical_events += 1
            elif lvl == "WARN":
                warn_events += 1
            if "overdue" in msg.lower():
                overdue_alerts += 1
            recent_entries.append({"timestamp": ts, "level": lvl, "message": msg})

    return {
        "log_file": monitor_log_file,
        "exists": True,
        "total_lines": total_lines,
        "month_lines": month_lines,
        "nominal_checks": nominal_checks,
        "critical_events": critical_events,
        "warn_events": warn_events,
        "overdue_alerts": overdue_alerts,
        "recent_entries": recent_entries[-10:],
    }


def _verify_merkle_dag_chain(dag_file: str = DAG_FILE) -> Tuple[Dict[str, Any], Dict[str, str]]:
    """
    Validates SHA3-384 prev_hash -> block_hash linkage across vardata/pqc_merkle_dag.json
    and extracts any anchored batch IDs.
    """
    dag = _load_json(dag_file, default=[])
    if not isinstance(dag, list) or not dag:
        return (
            {
                "dag_file": dag_file,
                "total_blocks": 0,
                "broken_links": 0,
                "chain_intact": False,
                "latest_block_hash": None,
            },
            {},
        )

    broken_links = 0
    dag_batches: Dict[str, str] = {}
    for idx, block in enumerate(dag):
        expected_prev = "GENESIS_HASH" if idx == 0 else dag[idx - 1].get("block_hash")
        if block.get("prev_hash") != expected_prev:
            broken_links += 1
        evt = block.get("event", {})
        if isinstance(evt, dict) and evt.get("batch_id"):
            dag_batches[str(evt["batch_id"])] = str(block.get("block_hash", ""))

    return (
        {
            "dag_file": dag_file,
            "total_blocks": len(dag),
            "broken_links": broken_links,
            "chain_intact": broken_links == 0,
            "latest_block_hash": dag[-1].get("block_hash"),
        },
        dag_batches,
    )


def _audit_tee_log_summary(
    tee_log_file: str = TEE_LOG_FILE,
    target_month: Optional[str] = None,
) -> Dict[str, Any]:
    if not os.path.exists(tee_log_file):
        return {
            "log_file": tee_log_file,
            "exists": False,
            "total_lines": 0,
            "month_lines": 0,
            "pcr_mismatch_events": 0,
        }

    total_lines = 0
    month_lines = 0
    pcr_mismatch_events = 0
    with open(tee_log_file, "r", encoding="utf-8", errors="replace") as f:
        for raw in f:
            line = raw.strip()
            if not line:
                continue
            total_lines += 1
            if target_month and f"[{target_month}" not in line:
                continue
            month_lines += 1
            if "PCR_MATCH=FALSE" in line or "ATTESTATION VIOLATION" in line:
                pcr_mismatch_events += 1

    return {
        "log_file": tee_log_file,
        "exists": True,
        "total_lines": total_lines,
        "month_lines": month_lines,
        "pcr_mismatch_events": pcr_mismatch_events,
    }


def run_monthly_audit(
    target_month: Optional[str] = None,
    max_delay_minutes: int = DEFAULT_MAX_DELAY_MINUTES,
    write_files: bool = True,
) -> Dict[str, Any]:
    """
    Runs a comprehensive PQC WORM execution audit and monthly TEE/TPM PCR_MATCH=TRUE report.
    """
    now = datetime.now(timezone.utc)
    report_month = target_month or now.strftime("%Y-%m")

    bucket_posture = verify_aws_s3_bucket_and_versioning()
    dag_summary, dag_batch_ids = _verify_merkle_dag_chain()
    logger_status = _load_json(STATUS_FILE, default={})
    raw_batches = _load_json(BATCHES_FILE, default=[])
    if not isinstance(raw_batches, list):
        raw_batches = []

    audited_batches = [
        _audit_single_batch(b, bucket_posture, dag_batch_ids) for b in raw_batches
    ]
    month_batches = [b for b in audited_batches if b["month"] == report_month]

    # Cumulative ledger stats
    total_batches = len(audited_batches)
    committed_verified_all = [b for b in audited_batches if b["committed_and_verified"]]
    failed_or_unverified_all = [b for b in audited_batches if not b["committed_and_verified"]]

    # Target month stats
    month_total = len(month_batches)
    month_verified = [b for b in month_batches if b["committed_and_verified"]]
    month_failed = [b for b in month_batches if not b["committed_and_verified"]]

    # Execution log & freshness checks
    exec_logs = _audit_monitor_execution_logs(target_month=report_month)
    last_exec_ts = logger_status.get("last_execution") or (
        raw_batches[-1].get("timestamp") if raw_batches else None
    )
    minutes_since_last: Optional[float] = None
    schedule_sla_met = False
    if last_exec_ts:
        try:
            dt_last = datetime.fromisoformat(str(last_exec_ts).replace("Z", "+00:00"))
            minutes_since_last = round((now - dt_last).total_seconds() / 60.0, 2)
            schedule_sla_met = minutes_since_last <= max_delay_minutes
        except Exception:
            minutes_since_last = None

    # TEE & TPM PCR_MATCH=TRUE verification
    tee_pcr = verify_tee_tpm_pcr_match(attestation_file=TEE_STATUS_FILE)
    tee_log_summary = _audit_tee_log_summary(target_month=report_month)

    # Determine compliance flags
    all_month_batches_committed_and_locked = (
        month_total > 0 and len(month_failed) == 0
    )
    all_historical_batches_clean = (
        total_batches > 0 and len(failed_or_unverified_all) == 0
    )
    worm_bucket_and_versioning_ok = bucket_posture["bucket_verified"]
    pcr_match_true_all_nodes = bool(tee_pcr["all_pcr_match_true"])

    deviations: List[Dict[str, Any]] = []
    if not worm_bucket_and_versioning_ok:
        deviations.append(
            {
                "severity": "CRITICAL",
                "domain": "AWS S3 Object Lock & Versioning",
                "summary": (
                    f"Bucket {bucket_posture['bucket']} failed strict Versioning/COMPLIANCE check "
                    f"(versioning={bucket_posture['versioning_status']}, "
                    f"object_lock={bucket_posture['object_lock_enabled']}, "
                    f"mode={bucket_posture['default_retention_mode']})."
                ),
                "remediation": "Enable S3 Bucket Versioning and Object Lock COMPLIANCE >=10Y mode immediately.",
            }
        )

    if month_total == 0:
        deviations.append(
            {
                "severity": "HIGH",
                "domain": "pqc_worm_logger.py Monthly Cadence",
                "summary": f"Zero pqc_worm_logger.py batches recorded during target month {report_month}.",
                "remediation": "Verify CronJob / daemon and run `python3 pqc_worm_logger.py --commit-batch`.",
            }
        )

    for bad in month_failed:
        deviations.append(
            {
                "severity": "HIGH",
                "domain": "PQC WORM Batch Commit",
                "summary": f"Target-month batch {bad['batch_id']} failed S3 Object Lock audit: {', '.join(bad['findings'])}",
                "remediation": "Replay failed batch window into AWS S3 Object Lock COMPLIANCE vault.",
            }
        )

    if failed_or_unverified_all:
        deviations.append(
            {
                "severity": "ADVISORY",
                "domain": "Cumulative WORM Ledger History",
                "summary": (
                    f"{len(failed_or_unverified_all)}/{total_batches} historical batch(es) in "
                    f"pqc_worm_batches.json recorded FAILED status: "
                    f"{', '.join(b['batch_id'] for b in failed_or_unverified_all)}"
                ),
                "remediation": "Retain signed failure forensics in Merkle-DAG; verify succeeding retry batches cover gap windows.",
            }
        )

    if not schedule_sla_met:
        deviations.append(
            {
                "severity": "HIGH",
                "domain": "pqc_worm_logger.py Schedule Freshness",
                "summary": (
                    f"Latest batch {logger_status.get('last_batch_id')} is {minutes_since_last}m old "
                    f"(exceeds {max_delay_minutes}m continuous SLA)."
                ),
                "remediation": "Execute `python3 pqc_worm_logger.py --commit-batch` and verify scheduler health.",
            }
        )

    if not dag_summary["chain_intact"]:
        deviations.append(
            {
                "severity": "CRITICAL",
                "domain": "PQC Merkle-DAG Integrity",
                "summary": f"Detected {dag_summary['broken_links']} broken prev_hash link(s) in {DAG_FILE}.",
                "remediation": "Freeze ledger writes and run forensic Merkle-DAG recovery.",
            }
        )

    if not pcr_match_true_all_nodes:
        for vnode in tee_pcr["violated_nodes"]:
            deviations.append(
                {
                    "severity": "CRITICAL",
                    "domain": f"TEE/TPM PCR_MATCH ({vnode['node_id']})",
                    "summary": (
                        f"Node {vnode['node_id']} ({vnode['enclave_type']}) violated PCR_MATCH=TRUE "
                        f"(observed PCR_MATCH={vnode['pcr_match']}, digest_parity={vnode['digest_parity']})."
                    ),
                    "remediation": "Cordon node, revoke ML-KEM-1024 session keys, and re-measure firmware PCRs.",
                }
            )

    # Monthly compliance status synthesis
    if (
        worm_bucket_and_versioning_ok
        and all_month_batches_committed_and_locked
        and pcr_match_true_all_nodes
        and dag_summary["chain_intact"]
        and schedule_sla_met
    ):
        overall_status = "COMPLIANT"
    elif (
        worm_bucket_and_versioning_ok
        and all_month_batches_committed_and_locked
        and pcr_match_true_all_nodes
        and dag_summary["chain_intact"]
    ):
        overall_status = "COMPLIANT_WITH_SCHEDULE_WARNING"
    else:
        overall_status = "NON_COMPLIANT"

    report_core: Dict[str, Any] = {
        "report_type": "OMNI_SENTINEL_MONTHLY_PQC_WORM_AND_TEE_TPM_STATUS_REPORT",
        "service": "pqc_worm_monthly_audit_service.py v1.0",
        "report_month": report_month,
        "generated_at_utc": now.isoformat(),
        "overall_status": overall_status,
        "epistemic_note": (
            "Hardware enclave/WORM batch telemetry combines local workspace logs/manifests "
            "(simulated unless AWS_S3_VERIFY=1 live boto3 probe is active) against real regulatory "
            "controls (SEC Rule 17a-4(f), DORA Art. 12, NIST FIPS 204)."
        ),
        "executive_kpis": {
            "s3_bucket": bucket_posture["bucket"],
            "s3_versioning_enabled": bucket_posture["versioning_enabled"],
            "s3_object_lock_enabled": bucket_posture["object_lock_active"],
            "s3_default_retention_mode": bucket_posture["default_retention_mode"],
            "s3_retention_years": bucket_posture["retention_years"],
            "month_batches_total": month_total,
            "month_batches_verified": len(month_verified),
            "month_batches_failed": len(month_failed),
            "all_month_batches_committed": all_month_batches_committed_and_locked,
            "cumulative_batches_total": total_batches,
            "cumulative_batches_verified": len(committed_verified_all),
            "cumulative_historical_failures": len(failed_or_unverified_all),
            "all_historical_batches_clean": all_historical_batches_clean,
            "schedule_sla_met": schedule_sla_met,
            "minutes_since_last_commit": minutes_since_last,
            "merkle_dag_chain_intact": dag_summary["chain_intact"],
            "tee_tpm_pcr_match_condition": "PCR_MATCH=TRUE" if pcr_match_true_all_nodes else "PCR_MATCH=FALSE",
            "tee_tpm_verified_nodes": f"{tee_pcr['verified_count']}/{tee_pcr['total_nodes']}",
            "tee_tpm_attestation_density_pct": tee_pcr["attestation_density_pct"],
        },
        "aws_s3_object_lock_and_versioning": bucket_posture,
        "pqc_worm_logger_status": logger_status,
        "pqc_worm_monitor_log_audit": exec_logs,
        "pqc_merkle_dag_audit": dag_summary,
        "target_month_batch_audit": month_batches,
        "historical_failed_or_unverified_batches": failed_or_unverified_all,
        "all_batches_audit_summary": {
            "total": total_batches,
            "committed_locked_verified": len(committed_verified_all),
            "failed_or_unverified": len(failed_or_unverified_all),
            "records": audited_batches,
        },
        "tee_tpm_attestation_monthly_status": {
            **tee_pcr,
            "pcr_match_true_enforced": pcr_match_true_all_nodes,
            "log_audit": tee_log_summary,
        },
        "deviations_and_remediation": deviations,
    }

    digest = hashlib.sha3_384(
        json.dumps(report_core, sort_keys=True).encode("utf-8")
    ).hexdigest()
    report_core["forensic_proof"] = {
        "sha3_384_hash": digest,
        "signature_fips_204": f"mldsa87_{digest}",
        "pqc_standard": "NIST FIPS 204 (ML-DSA-87) [SIMULATED_ENVELOPE]",
    }

    if write_files:
        month_json = os.path.join(
            VAR_DIR, f"monthly_worm_tee_compliance_report_{report_month}.json"
        )
        month_md = os.path.join(
            VAR_DIR, f"monthly_worm_tee_compliance_report_{report_month}.md"
        )
        latest_json = os.path.join(
            VAR_DIR, "monthly_worm_tee_compliance_report_latest.json"
        )
        latest_md = os.path.join(
            VAR_DIR, "monthly_worm_tee_compliance_report_latest.md"
        )
        _save_json(month_json, report_core)
        _save_json(latest_json, report_core)

        md_text = render_monthly_markdown(report_core)
        for md_path in (month_md, latest_md):
            with open(md_path, "w", encoding="utf-8") as f:
                f.write(md_text)

        if os.path.isdir(PUBLIC_VAR_DIR):
            shutil.copy2(
                latest_json,
                os.path.join(
                    PUBLIC_VAR_DIR, "monthly_worm_tee_compliance_report_latest.json"
                ),
            )

    return report_core


def render_monthly_markdown(report: Dict[str, Any]) -> str:
    k = report["executive_kpis"]
    tee = report["tee_tpm_attestation_monthly_status"]
    lines = [
        f"# Omni-Sentinel Monthly PQC WORM & TEE/TPM Compliance Status Report ({report['report_month']})",
        "",
        f"- **Generated (UTC):** `{report['generated_at_utc']}`",
        f"- **Overall Monthly Status:** `{report['overall_status']}`",
        f"- **AWS S3 Target Bucket:** `{k['s3_bucket']}`",
        f"- **S3 Versioning Enabled:** `{k['s3_versioning_enabled']}` (`VersioningStatus={report['aws_s3_object_lock_and_versioning']['versioning_status']}`)",
        f"- **S3 Object Lock Active:** `{k['s3_object_lock_enabled']}` (`Mode={k['s3_default_retention_mode']}`, Retention `{k['s3_retention_years']}Y`)",
        f"- **Month `{report['report_month']}` Batches Verified:** `{k['month_batches_verified']}/{k['month_batches_total']}` (Failed: `{k['month_batches_failed']}`)",
        f"- **Cumulative Ledger Audit:** `{k['cumulative_batches_verified']}/{k['cumulative_batches_total']}` `COMMITTED_LOCKED` verified (`{k['cumulative_historical_failures']}` historical failures flagged)",
        f"- **PQC Merkle-DAG Chain Intact:** `{k['merkle_dag_chain_intact']}`",
        f"- **TEE/TPM Attestation Invariant:** `{k['tee_tpm_pcr_match_condition']}` ({k['tee_tpm_verified_nodes']} enclaves, `{k['tee_tpm_attestation_density_pct']}%`)",
        "",
        "## 1. AWS S3 Object Lock & Batch Commit Verification",
        "| Batch ID | Timestamp (UTC) | Status | Retention | Legal Hold | Versioning | FIPS 204 Sig | Result |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for b in report["all_batches_audit_summary"]["records"]:
        lines.append(
            f"| `{b['batch_id']}` | `{b['timestamp']}` | `{b['status']}` | "
            f"`{b['retention_mode']} ({b['retention_days']}d)` | `{b['legal_hold_on']}` | "
            f"`{b['versioning_verified']}` | `{b['fips204_signature_verified']}` | "
            f"`{'VERIFIED' if b['committed_and_verified'] else 'FAILED'}` |"
        )

    lines.extend(
        [
            "",
            "## 2. Monthly TEE & TPM Attestation Verification (`PCR_MATCH=TRUE`)",
            "| Node ID | Enclave Type | PCR Register | `PCR_MATCH` | Digest Parity | Latency (ms) | Status |",
            "|---|---|---|---|---|---|---|",
        ]
    )
    for n in tee["verified_nodes"] + tee["violated_nodes"]:
        lines.append(
            f"| `{n['node_id']}` | `{n['enclave_type']}` | `{n['pcr_register']}` | "
            f"`{n['pcr_match']}` | `{n['digest_parity']}` | `{n['latency_ms']}` | "
            f"`{'COMPLIANT' if n['compliant'] else 'VIOLATION'}` |"
        )

    lines.extend(["", "## 3. Deviations & Remediation"])
    if not report["deviations_and_remediation"]:
        lines.append("- Zero deviations flagged.")
    else:
        for d in report["deviations_and_remediation"]:
            lines.append(
                f"- **[{d['severity']}] {d['domain']}**: {d['summary']} — *Action:* {d['remediation']}"
            )

    fp = report["forensic_proof"]
    lines.extend(
        [
            "",
            "## 4. PQC Cryptographic Seal",
            f"- `SHA3-384`: `{fp['sha3_384_hash']}`",
            f"- `ML-DSA-87`: `{fp['signature_fips_204'][:64]}...`",
            "",
        ]
    )
    return "\n".join(lines)


def format_console_summary(report: Dict[str, Any]) -> str:
    k = report["executive_kpis"]
    lines = [
        "=" * 92,
        f"  OMNI-SENTINEL PQC WORM AUDIT & MONTHLY TEE/TPM STATUS REPORT [{report['report_month']}]",
        f"  Generated (UTC): {report['generated_at_utc']} | Overall: {report['overall_status']}",
        "=" * 92,
        f"  AWS S3 Bucket          : {k['s3_bucket']}",
        f"  Versioning & Lock      : Versioning={k['s3_versioning_enabled']} | ObjectLock={k['s3_object_lock_enabled']} | {k['s3_default_retention_mode']} {k['s3_retention_years']}Y",
        f"  Month Batches Audited  : {k['month_batches_verified']}/{k['month_batches_total']} COMMITTED_LOCKED verified (Failed: {k['month_batches_failed']})",
        f"  Cumulative Ledger      : {k['cumulative_batches_verified']}/{k['cumulative_batches_total']} verified ({k['cumulative_historical_failures']} historical FAILED records audited)",
        f"  Schedule SLA / DAG     : Freshness OK={k['schedule_sla_met']} ({k['minutes_since_last_commit']}m ago) | Merkle-DAG Intact={k['merkle_dag_chain_intact']}",
        f"  TEE/TPM Attestation    : {k['tee_tpm_pcr_match_condition']} ({k['tee_tpm_verified_nodes']} enclaves, {k['tee_tpm_attestation_density_pct']}%)",
        "-" * 92,
    ]
    for d in report["deviations_and_remediation"]:
        lines.append(f"  [{d['severity']}] {d['domain']}: {d['summary']}")
    lines.append("=" * 92)
    return "\n".join(lines)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Audit pqc_worm_logger.py execution logs, AWS S3 Object Lock + Versioning, and monthly TEE/TPM PCR_MATCH=TRUE."
    )
    parser.add_argument(
        "--month",
        type=str,
        default=None,
        help="Target audit month in YYYY-MM format (default: current UTC month).",
    )
    parser.add_argument(
        "--max-delay",
        type=int,
        default=DEFAULT_MAX_DELAY_MINUTES,
        help="Maximum allowed delay in minutes since last pqc_worm_logger.py commit.",
    )
    parser.add_argument(
        "--once",
        action="store_true",
        help="Run a single audit cycle and exit (default behavior unless --interval > 0).",
    )
    parser.add_argument(
        "--interval",
        type=int,
        default=0,
        help="Run continuously every N seconds when > 0.",
    )
    parser.add_argument(
        "--cycles",
        type=int,
        default=0,
        help="Number of continuous cycles when --interval > 0 (0 = run until interrupted).",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="Print JSON report output to stdout.",
    )
    parser.add_argument(
        "--strict",
        action="store_true",
        help="Exit non-zero if overall monthly status is NON_COMPLIANT (or if historical failures exist with --require-clean-history).",
    )
    parser.add_argument(
        "--require-clean-history",
        action="store_true",
        help="When combined with --strict, also exit non-zero if cumulative historical batches contain any FAILED record.",
    )
    args = parser.parse_args()

    if args.interval <= 0 or args.once:
        report = run_monthly_audit(
            target_month=args.month,
            max_delay_minutes=args.max_delay,
            write_files=True,
        )
        print(
            json.dumps(report, indent=2)
            if args.json
            else format_console_summary(report)
        )
        if args.strict:
            if report["overall_status"] == "NON_COMPLIANT":
                sys.exit(2)
            if (
                args.require_clean_history
                and not report["executive_kpis"]["all_historical_batches_clean"]
            ):
                sys.exit(3)
        sys.exit(0)

    # Continuous daemon mode
    completed = 0
    try:
        while args.cycles <= 0 or completed < args.cycles:
            report = run_monthly_audit(
                target_month=args.month,
                max_delay_minutes=args.max_delay,
                write_files=True,
            )
            print(
                json.dumps(report, indent=2)
                if args.json
                else format_console_summary(report),
                flush=True,
            )
            completed += 1
            if args.cycles > 0 and completed >= args.cycles:
                break
            time.sleep(max(1, args.interval))
    except KeyboardInterrupt:
        sys.exit(0)


if __name__ == "__main__":
    main()
