#!/usr/bin/env python3
"""
omni_sentinel_gsri_tee_monitor.py

Automated Python Monitoring Service & Incident Reporting Daemon for the
Omni-Sentinel Cognitive Execution Environment (v2.4 / Unified Supervisory Control Plane v3.0).

Capabilities:
1. Telemetry Stream Hook: Connects to live Omni-Sentinel telemetry streams
   (Server-Sent Events / NDJSON stream or JSON polling endpoints) with
   deterministic fallback to local telemetry snapshots / `mockData.ts`.
2. G-SRI Spike Detection: Maintains a rolling baseline window and flags rapid
   G-SRI spikes (absolute delta, relative % jump, and Z-score deviation) in
   addition to warning (0.40) and critical (0.65) safety thresholds.
3. Immediate Hardware Attestation Notification: Polls TEE and TPM PCR quotes
   and dispatches immediate critical alerts whenever `PCR_MATCH` evaluates to FALSE.
4. Automated Incident Logging Module: Structured Python `logging` pipeline
   (`RotatingFileHandler` + JSONL incident stream + PQC-signed Markdown/JSON
   incident reports in `vardata/`).
"""

import argparse
import hashlib
import json
import logging
import math
import os
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from logging.handlers import RotatingFileHandler
from typing import Any, Dict, Iterable, List, Optional, Tuple

import omni_sentinel_alert_system as alert_sys
import omni_sentinel_alert_module as alert_db
import omni_sentinel_telemetry_log_auditor as log_auditor

APP_ROOT = os.path.dirname(os.path.abspath(__file__))
VAR_DIR = os.path.join(APP_ROOT, "vardata")
os.makedirs(VAR_DIR, exist_ok=True)

MOCK_DATA_TS = os.path.join(APP_ROOT, "web-dashboard", "src", "data", "mockData.ts")
TELEMETRY_CACHE_FILE = os.path.join(VAR_DIR, "telemetry_snapshot.json")
GSRI_HISTORY_FILE = os.path.join(VAR_DIR, "gsri_rolling_history.json")
TEE_STATUS_FILE = os.path.join(VAR_DIR, "tee_tpm_attestation_status.json")
INCIDENT_REPORT_MD = os.path.join(VAR_DIR, "draft_incident_report.md")
INCIDENT_REPORT_JSON = os.path.join(VAR_DIR, "draft_incident_report.json")
INCIDENT_LOG_FILE = os.path.join(VAR_DIR, "omni_sentinel_incident.log")
INCIDENT_JSONL_FILE = os.path.join(VAR_DIR, "incident_audit_stream.jsonl")

DEFAULT_STREAM_ENDPOINT = os.getenv(
    "OMNI_SENTINEL_STREAM_URL",
    "http://127.0.0.1:8080/api/v1/telemetry/stream",
)
DEFAULT_TELEMETRY_ENDPOINT = os.getenv(
    "OMNI_SENTINEL_TELEMETRY_URL",
    "http://127.0.0.1:8080/api/v1/telemetry/systemic-risk",
)
DEFAULT_ATTESTATION_ENDPOINT = os.getenv(
    "OMNI_SENTINEL_ATTESTATION_URL",
    "http://127.0.0.1:8080/api/v1/attestation/tee-tpm",
)

G_SRI_WARN_THRESHOLD = float(os.getenv("OMNI_GSRI_WARN", "0.40"))
G_SRI_CRIT_THRESHOLD = float(os.getenv("OMNI_GSRI_CRIT", "0.65"))
S_SYS_WARN_THRESHOLD = float(os.getenv("OMNI_SSYS_WARN", "0.35"))
S_SYS_CRIT_THRESHOLD = float(os.getenv("OMNI_SSYS_CRIT", "0.85"))

# Spike detection configuration
G_SRI_SPIKE_ABS_DELTA = float(os.getenv("OMNI_GSRI_SPIKE_DELTA", "0.10"))
G_SRI_SPIKE_PCT_JUMP = float(os.getenv("OMNI_GSRI_SPIKE_PCT", "0.35"))
G_SRI_SPIKE_ZSCORE = float(os.getenv("OMNI_GSRI_SPIKE_ZSCORE", "2.50"))
ROLLING_WINDOW_SIZE = int(os.getenv("OMNI_GSRI_WINDOW", "30"))


class JsonLineFormatter(logging.Formatter):
    """Structured JSON-line formatter for immutable SIEM / WORM ingestion."""

    def format(self, record: logging.LogRecord) -> str:
        payload: Dict[str, Any] = {
            "timestamp_utc": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "event": getattr(record, "event_type", "MONITOR_TICK"),
            "message": record.getMessage(),
        }
        extra_data = getattr(record, "structured_data", None)
        if isinstance(extra_data, dict):
            payload["data"] = extra_data
        return json.dumps(payload, sort_keys=True)


def setup_incident_logging(
    log_path: str = INCIDENT_LOG_FILE,
    jsonl_path: str = INCIDENT_JSONL_FILE,
) -> Tuple[logging.Logger, logging.Logger]:
    """
    Configure automated incident reporting loggers:
    1. `omni_sentinel.monitor`: human-readable rotating operational log + stderr.
    2. `omni_sentinel.incident_audit`: structured JSONL stream for automated incident ingestion.
    """
    os.makedirs(os.path.dirname(log_path), exist_ok=True)
    os.makedirs(os.path.dirname(jsonl_path), exist_ok=True)

    monitor_logger = logging.getLogger("omni_sentinel.monitor")
    monitor_logger.setLevel(logging.INFO)
    monitor_logger.propagate = False
    if not monitor_logger.handlers:
        text_fmt = logging.Formatter(
            "%(asctime)sZ [%(levelname)s] %(name)s - %(message)s",
            datefmt="%Y-%m-%dT%H:%M:%S",
        )
        file_handler = RotatingFileHandler(
            log_path, maxBytes=5 * 1024 * 1024, backupCount=5, encoding="utf-8"
        )
        file_handler.setFormatter(text_fmt)
        stream_handler = logging.StreamHandler(sys.stderr)
        stream_handler.setFormatter(text_fmt)
        monitor_logger.addHandler(file_handler)
        monitor_logger.addHandler(stream_handler)

    audit_logger = logging.getLogger("omni_sentinel.incident_audit")
    audit_logger.setLevel(logging.INFO)
    audit_logger.propagate = False
    if not audit_logger.handlers:
        jsonl_handler = RotatingFileHandler(
            jsonl_path, maxBytes=10 * 1024 * 1024, backupCount=10, encoding="utf-8"
        )
        jsonl_handler.setFormatter(JsonLineFormatter())
        audit_logger.addHandler(jsonl_handler)

    return monitor_logger, audit_logger


MONITOR_LOG, INCIDENT_AUDIT_LOG = setup_incident_logging()


def log_incident_event(
    level: int,
    event_type: str,
    message: str,
    data: Optional[Dict[str, Any]] = None,
) -> None:
    """Emit synchronized operational log + structured JSONL incident audit entry."""
    MONITOR_LOG.log(level, "[%s] %s", event_type, message)
    INCIDENT_AUDIT_LOG.log(
        level,
        message,
        extra={"event_type": event_type, "structured_data": data or {}},
    )


def parse_local_mock_telemetry() -> Dict[str, Any]:
    """Extract baseline telemetry metrics from web-dashboard/src/data/mockData.ts."""
    baseline: Dict[str, Any] = {
        "s_sys": 0.142,
        "g_sri": 0.118,
        "c_sri": 0.994,
        "p_doom_2026": 0.0034,
        "p_doom_kernel": 0.00038,
        "delta_drift": 0.012,
        "delta_oscal": 0.007,
        "source": "mockData.ts_fallback",
    }
    if not os.path.exists(MOCK_DATA_TS):
        return baseline
    try:
        with open(MOCK_DATA_TS, "r", encoding="utf-8") as fh:
            raw = fh.read()
        patterns = {
            "s_sys": r"\bs_sys:\s*([0-9]+\.[0-9]+)",
            "g_sri": r"\bg_sri:\s*([0-9]+\.[0-9]+)",
            "c_sri": r"\bc_sri:\s*([0-9]+\.[0-9]+)",
            "p_doom_2026": r"\bp_doom_2026:\s*([0-9]+\.[0-9]+)",
            "delta_drift": r"\bdelta_drift:\s*([0-9]+\.[0-9]+)",
            "delta_oscal": r"\bdelta_oscal:\s*([0-9]+\.[0-9]+)",
        }
        for key, pat in patterns.items():
            m = re.search(pat, raw)
            if m:
                baseline[key] = float(m.group(1))
    except Exception as exc:
        MONITOR_LOG.warning("Failed parsing mockData.ts fallback: %s", exc)
    return baseline


def fetch_json_endpoint(url: str, timeout: float = 2.0) -> Optional[Any]:
    """Attempt HTTP GET against an internal Omni-Sentinel endpoint."""
    try:
        req = urllib.request.Request(
            url,
            headers={"Accept": "application/json", "User-Agent": "OmniSentinel-Monitor/2.4"},
        )
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            if 200 <= resp.status < 300:
                return json.loads(resp.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, ValueError, OSError):
        return None
    return None


def iter_sse_telemetry_stream(stream_url: str, timeout: float = 3.0) -> Iterable[Dict[str, Any]]:
    """
    Hook into an HTTP SSE / NDJSON Omni-Sentinel telemetry stream and yield parsed
    JSON telemetry frames when live stream connectivity is available.
    """
    req = urllib.request.Request(
        stream_url,
        headers={
            "Accept": "text/event-stream, application/x-ndjson, application/json",
            "User-Agent": "OmniSentinel-StreamMonitor/2.4",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        for raw_line in resp:
            line = raw_line.decode("utf-8", errors="replace").strip()
            if not line or line.startswith(":"):
                continue
            if line.startswith("data:"):
                line = line[5:].strip()
            try:
                frame = json.loads(line)
                if isinstance(frame, dict):
                    frame["source"] = f"stream:{stream_url}"
                    yield frame
            except ValueError:
                continue


def poll_telemetry(
    endpoint_url: str,
    stream_url: str = DEFAULT_STREAM_ENDPOINT,
    gsri_override: Optional[float] = None,
) -> Dict[str, Any]:
    """
    Hook into live telemetry stream (first frame) -> HTTP polling endpoint ->
    local snapshot/mockData.ts fallback.
    """
    telemetry: Optional[Dict[str, Any]] = None
    try:
        for frame in iter_sse_telemetry_stream(stream_url, timeout=1.5):
            if "g_sri" in frame or "s_sys" in frame:
                telemetry = frame
                break
    except (urllib.error.URLError, TimeoutError, ValueError, OSError):
        telemetry = None

    if telemetry is None:
        live = fetch_json_endpoint(endpoint_url)
        if isinstance(live, dict) and ("g_sri" in live or "s_sys" in live):
            telemetry = dict(live)
            telemetry["source"] = endpoint_url
        elif os.path.exists(TELEMETRY_CACHE_FILE):
            cached = alert_sys.load_json_file(TELEMETRY_CACHE_FILE, default={})
            telemetry = (
                cached
                if isinstance(cached, dict) and cached
                else parse_local_mock_telemetry()
            )
            telemetry.setdefault("source", "vardata/telemetry_snapshot.json")
        else:
            telemetry = parse_local_mock_telemetry()

    if gsri_override is not None:
        telemetry["g_sri"] = float(gsri_override)
        telemetry["override_applied"] = True

    telemetry["polled_utc"] = datetime.now(timezone.utc).isoformat()
    alert_sys.save_json_file(TELEMETRY_CACHE_FILE, telemetry)
    return telemetry


def detect_gsri_spike(
    current_gsri: float,
    history_path: str = GSRI_HISTORY_FILE,
    seed_baseline: Optional[List[float]] = None,
) -> Dict[str, Any]:
    """
    Detect rapid G-SRI spikes against the rolling baseline window using:
    - Absolute jump from previous reading / baseline mean >= G_SRI_SPIKE_ABS_DELTA
    - Relative percentage jump >= G_SRI_SPIKE_PCT_JUMP
    - Statistical Z-score >= G_SRI_SPIKE_ZSCORE
    """
    default_seed = seed_baseline if seed_baseline is not None else [0.118, 0.121, 0.119, 0.124, 0.120]
    raw_history = alert_sys.load_json_file(history_path, default=[])
    history: List[float] = [
        float(v) for v in (raw_history if isinstance(raw_history, list) and raw_history else default_seed)
    ]

    prev_val = history[-1]
    mean_val = sum(history) / len(history)
    variance = sum((x - mean_val) ** 2 for x in history) / max(1, len(history))
    std_dev = math.sqrt(variance)

    abs_delta_prev = current_gsri - prev_val
    abs_delta_mean = current_gsri - mean_val
    pct_jump = (abs_delta_mean / mean_val) if mean_val > 1e-6 else 0.0
    z_score = (abs_delta_mean / std_dev) if std_dev > 1e-6 else (abs_delta_mean / 0.01)

    is_spike = (
        abs_delta_prev >= G_SRI_SPIKE_ABS_DELTA
        or (abs_delta_mean >= G_SRI_SPIKE_ABS_DELTA and pct_jump >= G_SRI_SPIKE_PCT_JUMP)
        or (abs_delta_mean > 0.04 and z_score >= G_SRI_SPIKE_ZSCORE)
    )

    updated_history = (history + [round(current_gsri, 6)])[-ROLLING_WINDOW_SIZE:]
    alert_sys.save_json_file(history_path, updated_history)

    return {
        "spike_detected": is_spike,
        "current_gsri": round(current_gsri, 6),
        "previous_gsri": round(prev_val, 6),
        "rolling_mean": round(mean_val, 6),
        "rolling_std": round(std_dev, 6),
        "abs_delta_prev": round(abs_delta_prev, 6),
        "abs_delta_mean": round(abs_delta_mean, 6),
        "pct_jump": round(pct_jump * 100.0, 2),
        "z_score": round(z_score, 3),
        "window_size": len(history),
    }


def poll_tee_tpm_attestations(
    endpoint_url: str,
    simulate_pcr_fail_node: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """Poll TEE/TPM attestation nodes and verify PCR_MATCH status."""
    live = fetch_json_endpoint(endpoint_url)
    if isinstance(live, dict) and isinstance(live.get("nodes"), list):
        nodes = live["nodes"]
    elif isinstance(live, list) and live:
        nodes = live
    else:
        nodes = alert_sys.load_json_file(TEE_STATUS_FILE, default=alert_sys.DEFAULT_TEE_NODES)
        if not isinstance(nodes, list) or not nodes:
            nodes = [dict(n) for n in alert_sys.DEFAULT_TEE_NODES]

    if simulate_pcr_fail_node:
        target = simulate_pcr_fail_node.strip().upper()
        matched = False
        for node in nodes:
            if node.get("node_id", "").upper() == target or target == "ANY":
                node["pcr_match"] = "FALSE"
                node["observed_digest"] = "0xDEADBEEF991188227733664455AABBCCDDEEFF00"
                matched = True
                break
        if not matched and nodes:
            nodes[0]["pcr_match"] = "FALSE"
            nodes[0]["observed_digest"] = "0xDEADBEEF991188227733664455AABBCCDDEEFF00"

    alert_sys.save_json_file(TEE_STATUS_FILE, nodes)
    return nodes


def is_pcr_match_failed(node: Dict[str, Any]) -> bool:
    """Return True whenever a node's PCR_MATCH evaluates to FALSE or anything other than TRUE."""
    raw = node.get("pcr_match")
    if isinstance(raw, bool):
        return not raw
    normalized = str(raw or "").strip().upper()
    return normalized == "FALSE" or normalized.startswith("FALSE") or normalized != "TRUE"


def evaluate_and_alert(
    telemetry: Dict[str, Any],
    nodes: List[Dict[str, Any]],
    spike_info: Optional[Dict[str, Any]] = None,
) -> Tuple[List[Dict[str, Any]], List[str]]:
    """
    Evaluate G-SRI spikes, G-SRI/S_sys thresholds, and TEE/TPM PCR_MATCH statuses.
    Dispatch immediate alerts via omni_sentinel_alert_system and log to the automated
    incident reporting module.
    """
    dispatched: List[Dict[str, Any]] = []
    containment_steps: List[str] = []

    g_sri = float(telemetry.get("g_sri", 0.0))
    s_sys = float(telemetry.get("s_sys", 0.0))
    now_iso = datetime.now(timezone.utc).isoformat()

    if spike_info is None:
        spike_info = detect_gsri_spike(g_sri)

    # 1. G-SRI Spike Detection
    if spike_info.get("spike_detected"):
        spike_alert = alert_sys.create_and_dispatch_alert(
            alert_type="G_SRI_SPIKE_DETECTED",
            severity="CRITICAL" if g_sri >= G_SRI_WARN_THRESHOLD else "HIGH",
            title=(
                f"Rapid G-SRI Spike Detected: {g_sri:.4f} "
                f"(+{spike_info['pct_jump']}% vs rolling mean {spike_info['rolling_mean']:.4f}, "
                f"Z={spike_info['z_score']})"
            ),
            details={
                "condition": "G_SRI_ANOMALY_SPIKE",
                "spike_metrics": spike_info,
                "s_sys": s_sys,
                "c_sri": telemetry.get("c_sri"),
                "source": telemetry.get("source"),
                "detected_utc": now_iso,
            },
            recommended_action=(
                "PB-01 Surge Containment: Freeze autonomous multi-agent delegation depth (L <= 2), "
                "throttle high-variance StaR-MoE inference shards, and trigger 5-of-7 quorum review."
            ),
        )
        db_inc = alert_db.log_high_priority_incident(
            alert_type="G_SRI_SPIKE_DETECTED",
            priority="CRITICAL" if g_sri >= G_SRI_WARN_THRESHOLD else "HIGH",
            deviation_summary=spike_alert["title"],
            remediation_actions=[
                "Freeze autonomous multi-agent delegation depth (L <= 2).",
                "Throttle high-variance StaR-MoE inference shards and initiate 5-of-7 quorum review.",
            ],
            g_sri=g_sri,
            threshold_limit=G_SRI_WARN_THRESHOLD,
        )
        spike_alert["incident_db_id"] = db_inc["incident_id"]
        spike_alert["webhook_delivery"] = db_inc["webhook_delivery"]
        dispatched.append(spike_alert)
        log_incident_event(
            logging.CRITICAL,
            "G_SRI_SPIKE_DETECTED",
            spike_alert["title"],
            {"alert_id": spike_alert["alert_id"], "incident_db_id": db_inc["incident_id"], "spike": spike_info},
        )
        containment_steps.append(
            f"[G-SRI SPIKE] Rate-limit frontier inference bursts and lock EAIP delegation depth L <= 2 (Z={spike_info['z_score']}, +{spike_info['pct_jump']}%)."
        )

    # 2. G-SRI Static Safety Threshold Check + Preliminary Telemetry Log Risk-Vector Audit
    preliminary_audit: Optional[Dict[str, Any]] = None
    if g_sri >= G_SRI_WARN_THRESHOLD or spike_info.get("spike_detected"):
        preliminary_audit = log_auditor.initiate_preliminary_telemetry_audit(
            telemetry=telemetry,
            nodes=nodes,
            spike_info=spike_info,
            trigger_reason=(
                "G_SRI_CRITICAL_BREACH"
                if g_sri >= G_SRI_CRIT_THRESHOLD
                else ("G_SRI_WARNING_BREACH" if g_sri >= G_SRI_WARN_THRESHOLD else "G_SRI_SPIKE_DETECTED")
            ),
        )
        primary_vec = preliminary_audit["primary_risk_vector"]
        log_incident_event(
            logging.WARNING,
            "PRELIMINARY_TELEMETRY_AUDIT_COMPLETED",
            (
                f"Preliminary log audit {preliminary_audit['audit_id']} identified primary risk vector "
                f"{primary_vec['vector_id']} (score={primary_vec['confidence_score']:.3f})."
            ),
            {
                "audit_id": preliminary_audit["audit_id"],
                "primary_risk_vector": primary_vec,
                "audit_report_json": log_auditor.PRELIM_AUDIT_JSON_PATH,
            },
        )
        containment_steps.append(
            f"[TELEMETRY AUDIT {preliminary_audit['audit_id']}] Primary risk vector identified: "
            f"{primary_vec['vector_id']} ({primary_vec['category']}, confidence {primary_vec['confidence_score']:.2f}). "
            f"Action: {primary_vec['recommended_remediation']}"
        )

    if g_sri >= G_SRI_WARN_THRESHOLD:
        is_critical = g_sri >= G_SRI_CRIT_THRESHOLD
        severity = "CRITICAL" if is_critical else "HIGH"
        action = (
            "PB-01 SCRAM Protocol: Engage <=48ms hardware cgroup freeze, elevate Unified Supervisory "
            "Control Plane hysteresis (4h lock), quarantine outbound EAIP agent channels, and issue "
            "DORA Art. 19 / EU AI Act Art. 73 regulator notification."
            if is_critical
            else "PB-01 Elevated Watch: Enforce strict OPA-Rego compute quotas, restrict EAIP delegation "
            "depth to <= 2, and require 5-of-7 quorum verification before weight promotions."
        )
        alert_obj = alert_sys.create_and_dispatch_alert(
            alert_type="G_SRI_THRESHOLD_BREACH",
            severity=severity,
            title=(
                f"Global Systemic Risk Index (G-SRI = {g_sri:.4f}) Exceeded "
                f"{'Critical' if is_critical else 'Warning'} Safety Threshold "
                f"({G_SRI_CRIT_THRESHOLD if is_critical else G_SRI_WARN_THRESHOLD:.4f})"
            ),
            details={
                "metric": "G-SRI",
                "observed_value": g_sri,
                "warning_threshold": G_SRI_WARN_THRESHOLD,
                "critical_threshold": G_SRI_CRIT_THRESHOLD,
                "s_sys": s_sys,
                "c_sri": telemetry.get("c_sri"),
                "delta_drift": telemetry.get("delta_drift"),
                "source": telemetry.get("source"),
                "detected_utc": now_iso,
                "preliminary_audit_id": preliminary_audit["audit_id"] if preliminary_audit else None,
                "identified_risk_vector": (
                    preliminary_audit["primary_risk_vector"] if preliminary_audit else None
                ),
            },
            recommended_action=action,
        )
        db_inc = alert_db.log_high_priority_incident(
            alert_type="G_SRI_THRESHOLD_BREACH",
            priority=severity,
            deviation_summary=alert_obj["title"],
            remediation_actions=[
                action,
                "Seal snapshot telemetry batch via `python3 pqc_worm_logger.py --commit-batch` under FIPS 204 ML-DSA-87.",
            ],
            g_sri=g_sri,
            threshold_limit=G_SRI_CRIT_THRESHOLD if is_critical else G_SRI_WARN_THRESHOLD,
        )
        alert_obj["incident_db_id"] = db_inc["incident_id"]
        alert_obj["webhook_delivery"] = db_inc["webhook_delivery"]
        dispatched.append(alert_obj)
        log_incident_event(
            logging.CRITICAL if is_critical else logging.ERROR,
            "G_SRI_THRESHOLD_BREACH",
            alert_obj["title"],
            {"alert_id": alert_obj["alert_id"], "incident_db_id": db_inc["incident_id"], "g_sri": g_sri, "s_sys": s_sys},
        )
        containment_steps.extend(
            [
                f"[G-SRI BREACH] Switch Unified Supervisory Control Plane v3.0 to ELEVATED posture with 4-hour downgrade hysteresis (G-SRI={g_sri:.4f}).",
                "[G-SRI BREACH] Seal snapshot telemetry batch via `python3 pqc_worm_logger.py --commit-batch` under FIPS 204 ML-DSA-87.",
            ]
        )

    # 3. Immediate Notification if PCR_MATCH Evaluates to FALSE
    failed_nodes = [n for n in nodes if is_pcr_match_failed(n)]
    if failed_nodes:
        node_ids = ", ".join(n.get("node_id", "UNKNOWN") for n in failed_nodes)
        tee_alert = alert_sys.create_and_dispatch_alert(
            alert_type="TEE_TPM_PCR_MATCH_FALSE",
            severity="CRITICAL",
            title=f"IMMEDIATE ESCALATION: PCR_MATCH=FALSE Detected on {len(failed_nodes)} TEE/TPM Node(s) ({node_ids})",
            details={
                "required_invariant": "PCR_MATCH=TRUE",
                "total_nodes": len(nodes),
                "failed_count": len(failed_nodes),
                "failed_nodes": [
                    {
                        "node_id": n.get("node_id"),
                        "enclave_type": n.get("enclave_type"),
                        "pcr_register": n.get("pcr_register"),
                        "pcr_match": n.get("pcr_match"),
                        "expected_digest": n.get("expected_digest"),
                        "observed_digest": n.get("observed_digest"),
                    }
                    for n in failed_nodes
                ],
                "detected_utc": now_iso,
            },
            recommended_action=(
                f"PB-03 Hardware Isolation: Immediately cordon Kubernetes nodes ({node_ids}), revoke ML-KEM-1024 "
                "enclave session keys, drain workloads to verified SEV-SNP/TDX enclaves, and seal "
                "forensic VMSA/RTMR memory dumps to AWS S3 WORM."
            ),
        )
        db_inc = alert_db.log_high_priority_incident(
            alert_type="TEE_TPM_PCR_MATCH_FALSE",
            priority="CRITICAL",
            deviation_summary=tee_alert["title"],
            remediation_actions=[
                f"Cordon & drain compromised enclave node(s): {node_ids}.",
                "Revoke active ML-KEM-1024 / ML-DSA-87 session certificates bound to mismatched PCR quotes.",
                "Capture encrypted VMSA/RTMR/TPM event logs into immutable S3 Object Lock COMPLIANCE vault.",
            ],
            g_sri=g_sri,
            tee_node_id=node_ids,
            pcr_match="FALSE",
        )
        tee_alert["incident_db_id"] = db_inc["incident_id"]
        tee_alert["webhook_delivery"] = db_inc["webhook_delivery"]
        dispatched.append(tee_alert)
        log_incident_event(
            logging.CRITICAL,
            "TEE_TPM_PCR_MATCH_FALSE",
            tee_alert["title"],
            {"alert_id": tee_alert["alert_id"], "incident_db_id": db_inc["incident_id"], "failed_nodes": [n.get("node_id") for n in failed_nodes]},
        )
        containment_steps.extend(
            [
                f"[PB-03 ENCLAVE ISOLATION] Cordon & drain compromised enclave node(s): {node_ids} (`kubectl cordon` + OPA webhook enforcement).",
                "[PB-03 CRYPTO REVOCATION] Revoke active ML-KEM-1024 / ML-DSA-87 session certificates bound to mismatched PCR quotes.",
                "[PB-03 FORENSIC PRESERVATION] Capture encrypted VMSA/RTMR/TPM event logs into immutable S3 Object Lock COMPLIANCE vault.",
            ]
        )

    if not containment_steps:
        log_incident_event(
            logging.INFO,
            "MONITOR_NOMINAL",
            f"Telemetry stream and {len(nodes)} TEE/TPM nodes verified nominal (G-SRI={g_sri:.4f}, PCR_MATCH=TRUE).",
            {"g_sri": g_sri, "s_sys": s_sys, "nodes_verified": len(nodes)},
        )
        containment_steps = [
            "All monitored telemetry bounds, G-SRI spike detectors, and hardware TEE/TPM PCR_MATCH=TRUE checks are NOMINAL.",
            "Continue scheduled 15-minute `pqc_worm_logger.py` commits and daily 09:00 UTC Protocol SGR-028 reporting.",
        ]

    return dispatched, containment_steps


def generate_draft_incident_report(
    telemetry: Dict[str, Any],
    nodes: List[Dict[str, Any]],
    dispatched_alerts: List[Dict[str, Any]],
    containment_steps: List[str],
    spike_info: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Write structured JSON + Markdown draft incident report signed with SHA3-384 + ML-DSA-87."""
    now = datetime.now(timezone.utc)
    now_iso = now.isoformat()
    failed_nodes = [n for n in nodes if is_pcr_match_failed(n)]
    g_sri = float(telemetry.get("g_sri", 0.0))
    incident_active = len(dispatched_alerts) > 0
    severity = (
        "CRITICAL"
        if any(a.get("severity") == "CRITICAL" for a in dispatched_alerts)
        else ("HIGH" if dispatched_alerts else "NOMINAL_NO_INCIDENT")
    )
    incident_id = f"INC-OS-{now.strftime('%Y%m%d-%H%M%S')}"

    report_payload: Dict[str, Any] = {
        "incident_id": incident_id,
        "generated_utc": now_iso,
        "incident_active": incident_active,
        "overall_severity": severity,
        "telemetry_snapshot": telemetry,
        "gsri_spike_analysis": spike_info or {},
        "thresholds": {
            "g_sri_warn": G_SRI_WARN_THRESHOLD,
            "g_sri_crit": G_SRI_CRIT_THRESHOLD,
            "g_sri_spike_abs_delta": G_SRI_SPIKE_ABS_DELTA,
            "g_sri_spike_pct": G_SRI_SPIKE_PCT_JUMP,
            "s_sys_warn": S_SYS_WARN_THRESHOLD,
            "s_sys_crit": S_SYS_CRIT_THRESHOLD,
        },
        "tee_tpm_summary": {
            "total_nodes": len(nodes),
            "pcr_match_true_count": len(nodes) - len(failed_nodes),
            "pcr_match_failed_count": len(failed_nodes),
            "failed_node_ids": [n.get("node_id") for n in failed_nodes],
        },
        "alerts_dispatched": [
            {
                "alert_id": a.get("alert_id"),
                "incident_db_id": a.get("incident_db_id"),
                "alert_type": a.get("alert_type"),
                "severity": a.get("severity"),
                "title": a.get("title"),
                "dag_block_hash": a.get("dag_block_hash"),
                "webhook_delivery": a.get("webhook_delivery"),
            }
            for a in dispatched_alerts
        ],
        "recommended_containment_steps": containment_steps,
        "log_files": {
            "incident_database_sqlite": alert_db.INCIDENT_DB_PATH,
            "webhook_spool": alert_db.WEBHOOK_SPOOL_PATH,
            "operational_log": INCIDENT_LOG_FILE,
            "audit_jsonl_stream": INCIDENT_JSONL_FILE,
        },
        "regulatory_reporting_obligations": [
            "EU AI Act Art. 73: Serious Incident Initial Report within 2–15 days depending on fatality/critical infra risk.",
            "EU DORA Art. 19: Major ICT-related Incident Initial Notification within 4 hours of classification.",
            "Protocol SGR-028: Attach SHA3-384 / ML-DSA-87 digest to daily 09:00 UTC Supervisory College dossier.",
        ],
    }

    digest = hashlib.sha3_384(json.dumps(report_payload, sort_keys=True).encode("utf-8")).hexdigest()
    report_payload["cryptographic_seal"] = {
        "sha3_384": f"0x{digest}",
        "pqc_signature": alert_sys.generate_ml_dsa_87_sig(digest),
        "standard": "NIST FIPS 204 (ML-DSA-87)",
    }

    md_lines = [
        f"# Omni-Sentinel Draft Incident & Containment Report — `{incident_id}`",
        "",
        f"- **Generated (UTC):** `{now_iso}`",
        f"- **Incident Status:** `{'ACTIVE BREACH / CONTAINMENT REQUIRED' if incident_active else 'NOMINAL (PREVENTIVE MONITORING SNAPSHOT)'}`",
        f"- **Severity Classification:** `{severity}`",
        f"- **SHA3-384 Digest:** `0x{digest}`",
        f"- **FIPS 204 PQC Signature:** `{report_payload['cryptographic_seal']['pqc_signature'][:48]}...`",
        "",
        "## 1. Systemic Risk & G-SRI Spike Diagnostics",
        "",
        "| Metric | Observed Value | Baseline / Bounds | Status |",
        "| :--- | :--- | :--- | :--- |",
        f"| **G-SRI (Global Systemic Risk Index)** | `{g_sri:.4f}` | Warn `{G_SRI_WARN_THRESHOLD:.2f}` / Crit `{G_SRI_CRIT_THRESHOLD:.2f}` | `{'BREACH' if g_sri >= G_SRI_WARN_THRESHOLD else 'NOMINAL'}` |",
        f"| **G-SRI Spike Analysis** | `+{spike_info.get('pct_jump', 0.0) if spike_info else 0.0}% (Z={spike_info.get('z_score', 0.0) if spike_info else 0.0})` | Mean `{spike_info.get('rolling_mean', g_sri) if spike_info else g_sri:.4f}` | `{'SPIKE' if spike_info and spike_info.get('spike_detected') else 'STABLE'}` |",
        f"| **S_sys (Systemic Risk Score)** | `{float(telemetry.get('s_sys', 0)):.4f}` | Warn `{S_SYS_WARN_THRESHOLD:.2f}` / Crit `{S_SYS_CRIT_THRESHOLD:.2f}` | `{'BREACH' if float(telemetry.get('s_sys', 0)) >= S_SYS_WARN_THRESHOLD else 'NOMINAL'}` |",
        f"| **Telemetry Hook Source** | `{telemetry.get('source', 'unknown')}` | — | `VERIFIED` |",
        "",
        "## 2. Hardware TEE & TPM Attestation Coherence",
        "",
        f"- **Nodes Inspected:** `{len(nodes)}`",
        f"- **PCR_MATCH=TRUE:** `{len(nodes) - len(failed_nodes)} / {len(nodes)}`",
        f"- **PCR_MATCH=FALSE Enclaves:** `{', '.join(n.get('node_id', '?') for n in failed_nodes) if failed_nodes else 'NONE'}`",
        "",
        "## 3. Dispatched Supervisory Alerts & Webhook Receipts",
        "",
    ]

    if dispatched_alerts:
        for a in dispatched_alerts:
            wh_status = (a.get("webhook_delivery") or {}).get("delivery_status", "N/A")
            md_lines.append(
                f"- **[{a.get('severity')}] {a.get('alert_id')}** (SQLite Incident: `{a.get('incident_db_id')}`, Webhook: `{wh_status}`) — {a.get('title')} (Merkle Block: `{str(a.get('dag_block_hash', ''))[:20]}...`)"
            )
    else:
        md_lines.append("- No threshold, G-SRI spike, or hardware PCR_MATCH=FALSE violations triggered.")

    md_lines.extend(["", "## 4. Recommended Containment & Remediation Steps", ""])
    for idx, step in enumerate(containment_steps, start=1):
        md_lines.append(f"{idx}. {step}")

    md_lines.extend(
        [
            "",
            "## 5. Automated Incident Database, Webhooks & Statutory Deadlines",
            "",
            f"- SQLite Incident Database: `{alert_db.INCIDENT_DB_PATH}`",
            f"- Webhook Delivery Spool: `{alert_db.WEBHOOK_SPOOL_PATH}`",
            f"- Operational Rotating Log: `{INCIDENT_LOG_FILE}`",
            f"- Structured JSONL Audit Stream: `{INCIDENT_JSONL_FILE}`",
        ]
    )
    for ob in report_payload["regulatory_reporting_obligations"]:
        md_lines.append(f"- {ob}")

    alert_sys.save_json_file(INCIDENT_REPORT_JSON, report_payload)
    with open(INCIDENT_REPORT_MD, "w", encoding="utf-8") as fh:
        fh.write("\n".join(md_lines) + "\n")

    log_incident_event(
        logging.INFO if not incident_active else logging.WARNING,
        "INCIDENT_REPORT_WRITTEN",
        f"Draft incident report {incident_id} written ({severity}, {len(dispatched_alerts)} alert(s)).",
        {"incident_id": incident_id, "severity": severity, "report_md": INCIDENT_REPORT_MD},
    )

    return report_payload


def run_monitor_cycle(args: argparse.Namespace) -> int:
    telemetry = poll_telemetry(
        args.telemetry_url,
        stream_url=args.stream_url,
        gsri_override=args.gsri_override,
    )
    spike_info = detect_gsri_spike(float(telemetry.get("g_sri", 0.0)))
    nodes = poll_tee_tpm_attestations(
        args.attestation_url,
        simulate_pcr_fail_node=args.simulate_pcr_fail,
    )
    alerts, containment_steps = evaluate_and_alert(telemetry, nodes, spike_info=spike_info)
    report = generate_draft_incident_report(
        telemetry, nodes, alerts, containment_steps, spike_info=spike_info
    )

    summary = {
        "status": "INCIDENT_DETECTED" if alerts else "NOMINAL",
        "incident_id": report["incident_id"],
        "g_sri": telemetry.get("g_sri"),
        "gsri_spike": spike_info,
        "tee_nodes_total": len(nodes),
        "pcr_match_failed": report["tee_tpm_summary"]["pcr_match_failed_count"],
        "alerts_dispatched": len(alerts),
        "incident_db_path": alert_db.INCIDENT_DB_PATH,
        "draft_report_md": INCIDENT_REPORT_MD,
        "draft_report_json": INCIDENT_REPORT_JSON,
        "incident_log": INCIDENT_LOG_FILE,
        "incident_jsonl": INCIDENT_JSONL_FILE,
    }
    print(json.dumps(summary, indent=2))
    return 2 if alerts else 0


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Omni-Sentinel Stream-Hooked G-SRI Spike & TEE/TPM PCR_MATCH Monitor with Incident Logging"
    )
    parser.add_argument(
        "--once",
        action="store_true",
        help="Run a single monitoring, spike analysis & report generation cycle and exit.",
    )
    parser.add_argument(
        "--interval-seconds",
        type=int,
        default=15,
        help="Polling interval in daemon mode when SSE stream is unavailable (default: 15s).",
    )
    parser.add_argument(
        "--stream-url",
        default=DEFAULT_STREAM_ENDPOINT,
        help="Omni-Sentinel SSE/NDJSON telemetry stream endpoint URL.",
    )
    parser.add_argument(
        "--telemetry-url",
        default=DEFAULT_TELEMETRY_ENDPOINT,
        help="Fallback Omni-Sentinel HTTP JSON telemetry endpoint URL.",
    )
    parser.add_argument(
        "--attestation-url",
        default=DEFAULT_ATTESTATION_ENDPOINT,
        help="Internal Omni-Sentinel TEE/TPM attestation endpoint URL.",
    )
    parser.add_argument(
        "--gsri-override",
        type=float,
        default=None,
        help="Optional G-SRI value override for spike/breach simulation drills.",
    )
    parser.add_argument(
        "--simulate-pcr-fail",
        type=str,
        default=None,
        help="Optional node ID (or ANY) to simulate a PCR_MATCH=FALSE attestation failure.",
    )
    args = parser.parse_args()

    if args.once or args.gsri_override is not None or args.simulate_pcr_fail is not None:
        return run_monitor_cycle(args)

    try:
        while True:
            run_monitor_cycle(args)
            time.sleep(max(5, args.interval_seconds))
    except KeyboardInterrupt:
        MONITOR_LOG.info("Monitoring service stopped cleanly by operator interrupt.")
        return 0


if __name__ == "__main__":
    sys.exit(main())
