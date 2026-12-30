#!/usr/bin/env python3
"""
pqc_worm_execution_auditor.py — Execution Log & AWS S3 Object Lock Compliance Auditor
Omni-Sentinel AI Governance Platform

Dedicated validation module that parses pqc_worm_logger.py execution logs, batch
manifests, and S3 Object Lock configuration to verify that PQC-signed WORM audit
batches are written accurately, sequentially, and on schedule to the designated
AWS S3 Object Lock bucket (COMPLIANCE mode + Legal Hold).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

APP_ROOT = os.path.dirname(os.path.abspath(__file__))
DEFAULT_VAR_DIR = os.path.join(APP_ROOT, "vardata")
DEFAULT_STATUS_PATH = os.path.join(DEFAULT_VAR_DIR, "pqc_worm_logger_status.json")
DEFAULT_BATCHES_PATH = os.path.join(DEFAULT_VAR_DIR, "pqc_worm_batches.json")
DEFAULT_LOG_PATH = os.path.join(DEFAULT_VAR_DIR, "pqc_worm_monitor.log")
DEFAULT_S3_BUCKET = "s3://omni-sentinel-pqc-worm-audit"
DEFAULT_REPORT_JSON = os.path.join(DEFAULT_VAR_DIR, "pqc_worm_execution_audit_report.json")
DEFAULT_REPORT_MD = os.path.join(DEFAULT_VAR_DIR, "pqc_worm_execution_audit_report.md")

BATCH_SEQ_RE = re.compile(r"-(\d{4,})$")
LOG_LINE_RE = re.compile(
    r"^(?P<ts>\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?)\s+"
    r"(?:\[(?P<level>INFO|WARN|WARNING|ERROR|CRITICAL)\]\s+)?(?P<msg>.+)$"
)


def _load_json(path: str, default: Any) -> Any:
    if not os.path.exists(path):
        return default
    try:
        with open(path, "r", encoding="utf-8") as fh:
            return json.load(fh)
    except Exception:
        return default


def _parse_utc(value: Optional[str]) -> Optional[datetime]:
    if not value or not isinstance(value, str):
        return None
    normalized = value.strip().replace(" ", "T")
    if normalized.endswith("Z"):
        normalized = normalized[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(normalized)
        return (dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)).astimezone(timezone.utc)
    except Exception:
        return None


def _extract_sequence(batch_id: str) -> Optional[int]:
    match = BATCH_SEQ_RE.search(str(batch_id or ""))
    return int(match.group(1)) if match else None


def audit_execution_log_lines(log_path: str) -> Dict[str, Any]:
    """Parse pqc_worm_logger execution log lines for errors, retries, and commit confirmations."""
    if not os.path.exists(log_path):
        return {
            "log_present": False,
            "path": log_path,
            "total_lines": 0,
            "commit_success_events": 0,
            "error_events": 0,
            "overdue_events": 0,
            "recent_findings": [],
        }

    success_count = 0
    error_count = 0
    overdue_count = 0
    findings: List[Dict[str, str]] = []
    total_lines = 0

    with open(log_path, "r", encoding="utf-8", errors="replace") as fh:
        for raw_line in fh:
            line = raw_line.strip()
            if not line:
                continue
            total_lines += 1
            upper = line.upper()
            if "COMMITTED_LOCKED" in upper or "BATCH COMMITTED" in upper or "SUCCESS" in upper:
                success_count += 1
            if "OVERDUE" in upper or "SLA EXCEEDED" in upper:
                overdue_count += 1
                findings.append({"severity": "WARNING", "line": line[:240]})
            if any(tok in upper for tok in ("[ERROR]", "[CRITICAL]", "FAILED", "DENIED", "TIMEOUT")):
                error_count += 1
                findings.append({"severity": "CRITICAL", "line": line[:240]})

    return {
        "log_present": True,
        "path": log_path,
        "total_lines": total_lines,
        "commit_success_events": success_count,
        "error_events": error_count,
        "overdue_events": overdue_count,
        "recent_findings": findings[-10:],
    }


def audit_worm_batches(
    batches: List[Dict[str, Any]],
    target_bucket: str,
    max_gap_minutes: int,
    required_retention_years: int = 10,
) -> Dict[str, Any]:
    """Validate batch sequence continuity, schedule cadence, PQC digests, and S3 Object Lock flags."""
    if not batches:
        return {
            "total_batches": 0,
            "compliant_batches": 0,
            "failed_batches": 0,
            "missing_sequences": [],
            "schedule_gaps": [],
            "object_lock_violations": [],
            "crypto_digest_issues": [],
        }

    ordered = sorted(
        batches,
        key=lambda b: _parse_utc(b.get("timestamp")) or datetime.min.replace(tzinfo=timezone.utc),
    )

    compliant = 0
    failed = 0
    missing_sequences: List[int] = []
    schedule_gaps: List[Dict[str, Any]] = []
    object_lock_violations: List[Dict[str, str]] = []
    crypto_digest_issues: List[Dict[str, str]] = []

    seen_seqs: List[int] = []
    prev_ts: Optional[datetime] = None
    prev_id: Optional[str] = None

    for item in ordered:
        batch_id = str(item.get("batch_id") or "UNKNOWN")
        status = str(item.get("status") or "").upper()
        bucket = str(item.get("s3_bucket") or target_bucket)
        retention_mode = str(item.get("retention_mode") or "").upper()
        legal_hold = bool(item.get("s3_object_lock_legal_hold", False))
        sha3_hash = str(item.get("sha3_384_hash") or "")
        sig_fips = str(item.get("signature_fips_204") or "")
        ts = _parse_utc(item.get("timestamp"))

        if status == "COMMITTED_LOCKED":
            compliant += 1
        else:
            failed += 1

        if retention_mode and retention_mode != "COMPLIANCE":
            object_lock_violations.append(
                {
                    "batch_id": batch_id,
                    "issue": f"Expected COMPLIANCE retention mode, found {retention_mode}",
                }
            )
        if status == "COMMITTED_LOCKED" and not legal_hold:
            object_lock_violations.append(
                {
                    "batch_id": batch_id,
                    "issue": "Committed batch missing active S3 Object Lock Legal Hold",
                }
            )
        if bucket.rstrip("/") != target_bucket.rstrip("/"):
            object_lock_violations.append(
                {
                    "batch_id": batch_id,
                    "issue": f"Bucket mismatch: {bucket} != {target_bucket}",
                }
            )

        if status == "COMMITTED_LOCKED":
            if len(sha3_hash) < 64:
                crypto_digest_issues.append(
                    {"batch_id": batch_id, "issue": "Missing or truncated SHA3-384 digest"}
                )
            if not sig_fips.startswith(("mldsa", "ML-DSA", "fips204")):
                crypto_digest_issues.append(
                    {"batch_id": batch_id, "issue": "Missing NIST FIPS 204 ML-DSA signature token"}
                )

        seq = _extract_sequence(batch_id)
        if seq is not None:
            seen_seqs.append(seq)

        if ts and prev_ts:
            gap_min = (ts - prev_ts).total_seconds() / 60.0
            if gap_min > max_gap_minutes:
                schedule_gaps.append(
                    {
                        "from_batch": prev_id,
                        "to_batch": batch_id,
                        "gap_minutes": round(gap_min, 2),
                        "max_allowed_minutes": max_gap_minutes,
                    }
                )
        if ts:
            prev_ts = ts
            prev_id = batch_id

    if seen_seqs:
        uniq = sorted(set(seen_seqs))
        for a, b in zip(uniq, uniq[1:]):
            if b - a > 1 and (b - a) <= 50:
                missing_sequences.extend(range(a + 1, b))

    return {
        "total_batches": len(ordered),
        "compliant_batches": compliant,
        "failed_batches": failed,
        "required_retention_years": required_retention_years,
        "missing_sequences": missing_sequences,
        "schedule_gaps": schedule_gaps,
        "object_lock_violations": object_lock_violations,
        "crypto_digest_issues": crypto_digest_issues,
    }


def run_pqc_worm_execution_audit(
    status_path: str = DEFAULT_STATUS_PATH,
    batches_path: str = DEFAULT_BATCHES_PATH,
    log_path: str = DEFAULT_LOG_PATH,
    target_bucket: str = DEFAULT_S3_BUCKET,
    max_gap_minutes: int = 30,
    now_utc: Optional[datetime] = None,
) -> Dict[str, Any]:
    """Run complete execution-log and S3 Object Lock schedule audit for pqc_worm_logger.py."""
    now = now_utc or datetime.now(timezone.utc)
    status_data = _load_json(status_path, default={})
    raw_batches = _load_json(batches_path, default=[])
    batches: List[Dict[str, Any]] = (
        raw_batches
        if isinstance(raw_batches, list)
        else raw_batches.get("batches", []) if isinstance(raw_batches, dict) else []
    )

    log_audit = audit_execution_log_lines(log_path)
    batch_audit = audit_worm_batches(
        batches=batches,
        target_bucket=target_bucket,
        max_gap_minutes=max_gap_minutes,
    )

    last_exec = _parse_utc(status_data.get("last_execution"))
    minutes_since_last: Optional[float] = None
    schedule_overdue = False
    if last_exec:
        minutes_since_last = round((now - last_exec).total_seconds() / 60.0, 2)
        schedule_overdue = minutes_since_last > max_gap_minutes

    issues_found = (
        batch_audit["failed_batches"]
        + len(batch_audit["missing_sequences"])
        + len(batch_audit["schedule_gaps"])
        + len(batch_audit["object_lock_violations"])
        + len(batch_audit["crypto_digest_issues"])
        + (1 if schedule_overdue else 0)
    )

    overall_status = (
        "COMPLIANT"
        if issues_found == 0 and batch_audit["total_batches"] > 0
        else "CRITICAL_NON_COMPLIANT"
        if (batch_audit["object_lock_violations"] or batch_audit["crypto_digest_issues"])
        else "WARNING_DEGRADED"
    )

    recommendations: List[str] = []
    if schedule_overdue:
        recommendations.append(
            f"Run pqc_worm_logger.py --commit-batch immediately (last run {minutes_since_last}m ago > {max_gap_minutes}m SLA)."
        )
    if batch_audit["schedule_gaps"] or batch_audit["missing_sequences"]:
        recommendations.append(
            "Bind a 15-minute Kubernetes CronJob with dead-man alerting to eliminate schedule and sequence gaps."
        )
    if batch_audit["object_lock_violations"]:
        recommendations.append(
            f"Enforce AWS S3 Object Lock COMPLIANCE (10Y) and active Legal Hold on {target_bucket}."
        )
    if batch_audit["crypto_digest_issues"]:
        recommendations.append(
            "Re-sign unsealed batches with SHA3-384 + NIST FIPS 204 (ML-DSA-87) HSM envelopes."
        )
    if not recommendations:
        recommendations.append("All audited WORM batches, logs, and S3 Object Lock controls are healthy.")

    report_body: Dict[str, Any] = {
        "audited_at_utc": now.isoformat(),
        "auditor": "pqc_worm_execution_auditor.py",
        "target_s3_bucket": target_bucket,
        "max_allowed_gap_minutes": max_gap_minutes,
        "overall_status": overall_status,
        "compliant": overall_status == "COMPLIANT",
        "schedule_status": {
            "last_execution": status_data.get("last_execution"),
            "last_status": status_data.get("last_status"),
            "last_batch_id": status_data.get("last_batch_id"),
            "minutes_since_last_execution": minutes_since_last,
            "schedule_overdue": schedule_overdue,
        },
        "execution_log_audit": log_audit,
        "batch_audit": batch_audit,
        "recommended_actions": recommendations,
    }

    digest = hashlib.sha3_384(json.dumps(report_body, sort_keys=True).encode("utf-8")).hexdigest()
    report_body["audit_seal"] = {
        "algorithm": "SHA3-384",
        "digest": digest,
    }
    return report_body


def render_markdown_summary(report: Dict[str, Any]) -> str:
    b = report["batch_audit"]
    s = report["schedule_status"]
    lines = [
        "# PQC WORM Execution Log Audit Report",
        "",
        f"- **Audited At (UTC):** {report['audited_at_utc']}",
        f"- **Target Bucket:** `{report['target_s3_bucket']}`",
        f"- **Overall Status:** **{report['overall_status']}**",
        f"- **Last Execution:** `{s.get('last_execution')}` ({s.get('minutes_since_last_execution')} min ago)",
        f"- **Batches Audited:** {b['total_batches']} (Compliant: {b['compliant_batches']}, Failed: {b['failed_batches']})",
        f"- **Schedule Gaps:** {len(b['schedule_gaps'])} | **Missing Sequences:** {len(b['missing_sequences'])}",
        f"- **S3 Object Lock Violations:** {len(b['object_lock_violations'])} | **Crypto Issues:** {len(b['crypto_digest_issues'])}",
        f"- **SHA3-384 Audit Seal:** `{report['audit_seal']['digest']}`",
        "",
        "## Recommended Actions",
    ]
    for rec in report["recommended_actions"]:
        lines.append(f"- {rec}")
    return "\n".join(lines) + "\n"


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        description="Audit pqc_worm_logger.py execution logs and AWS S3 Object Lock batch cadence."
    )
    parser.add_argument("--status-file", default=DEFAULT_STATUS_PATH)
    parser.add_argument("--batches-file", default=DEFAULT_BATCHES_PATH)
    parser.add_argument("--log-file", default=DEFAULT_LOG_PATH)
    parser.add_argument("--bucket", default=DEFAULT_S3_BUCKET)
    parser.add_argument("--max-gap-minutes", type=int, default=30)
    parser.add_argument("--write-report", action="store_true")
    parser.add_argument("--strict", action="store_true", help="Exit non-zero if audit is non-compliant")
    args = parser.parse_args(argv)

    report = run_pqc_worm_execution_audit(
        status_path=args.status_file,
        batches_path=args.batches_file,
        log_path=args.log_file,
        target_bucket=args.bucket,
        max_gap_minutes=args.max_gap_minutes,
    )

    if args.write_report:
        os.makedirs(os.path.dirname(DEFAULT_REPORT_JSON), exist_ok=True)
        with open(DEFAULT_REPORT_JSON, "w", encoding="utf-8") as fh:
            json.dump(report, fh, indent=2)
        with open(DEFAULT_REPORT_MD, "w", encoding="utf-8") as fh:
            fh.write(render_markdown_summary(report))

    print(json.dumps(report, indent=2))
    if args.strict and not report["compliant"]:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
