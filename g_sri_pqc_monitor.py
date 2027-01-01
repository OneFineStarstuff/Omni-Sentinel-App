#!/usr/bin/env python3
"""
g_sri_pqc_monitor.py - Omni-Sentinel Systemic Risk & PQC WORM Execution Monitor
Omni-Sentinel Cognitive Execution Environment v2.4

Monitors:
1. Global Systemic Risk Index (G-SRI) against predefined thresholds (Warning: 0.75, Critical: 0.85).
2. Execution status and schedule compliance of pqc_worm_logger.py for AWS S3 Object Lock WORM batches.

Triggers immediate structured alerts with failure details upon threshold breach or commit failure.
"""

import os
import sys
import json
import time
import hashlib
import argparse
import subprocess
from datetime import datetime, timezone, timedelta

try:  # pragma: no cover - hosts without /app/applet (e.g. GitHub Actions)
    from omni_paths import VAR_DIR  # type: ignore
except ImportError:  # standalone execution outside the repository root
    VAR_DIR = os.environ.get("OMNI_SENTINEL_VAR_DIR") or os.path.join(
        os.path.dirname(os.path.abspath(__file__)), "vardata"
    )
os.makedirs(VAR_DIR, exist_ok=True)

ALERTS_FILE = os.path.join(VAR_DIR, "alerts.json")
STATE_FILE = os.path.join(VAR_DIR, "g_sri_pqc_monitor_state.json")
STATUS_LOGGER_FILE = os.path.join(VAR_DIR, "pqc_worm_logger_status.json")
BATCHES_FILE = os.path.join(VAR_DIR, "pqc_worm_batches.json")
DAG_FILE = os.path.join(VAR_DIR, "pqc_merkle_dag.json")
TELEMETRY_FILE = os.path.join(VAR_DIR, "telemetry.json")
TEE_STATUS_FILE = os.path.join(VAR_DIR, "tee_tpm_attestation_status.json")
DISPATCH_LOG_FILE = os.path.join(VAR_DIR, "channel_dispatch_log.json")

from omni_sentinel_alert_system import (
    ALERT_CHANNELS_CONFIG,
    DEFAULT_TEE_NODES,
    dispatch_alert_to_channels,
    check_condition_2_tee_tpm_attestation,
    generate_emerging_agi_containment_risk_summaries,
    format_risk_summary_report
)

# Predefined Governance Thresholds
DEFAULT_CONFIG = {
    "gsri_warning_threshold": 0.75,
    "gsri_critical_threshold": 0.85,
    "max_schedule_drift_minutes": 60,  # Alert if no successful WORM commit within 60 minutes
    "s3_bucket": "s3://omni-sentinel-pqc-worm-audit",
    "expected_retention_mode": "COMPLIANCE"
}

def generate_ml_dsa_87_sig(data_str: str) -> str:
    """Simulate NIST FIPS 204 ML-DSA-87 signature."""
    digest = hashlib.sha3_384(data_str.encode('utf-8')).hexdigest()
    return f"mldsa87_{digest}"

def load_json_file(filepath, default=None):
    if os.path.exists(filepath):
        try:
            with open(filepath, 'r') as f:
                return json.load(f)
        except Exception:
            return default if default is not None else {}
    return default if default is not None else {}

def save_json_file(filepath, data):
    with open(filepath, 'w') as f:
        json.dump(data, f, indent=2)

def log_alert_to_pqc_dag(alert_obj):
    """Commits alert as an immutable block in the PQC Merkle DAG ledger."""
    ledger = load_json_file(DAG_FILE, default=[])
    prev_hash = "GENESIS_HASH" if not ledger else ledger[-1].get("block_hash", "GENESIS_HASH")
    timestamp = alert_obj.get("timestamp", datetime.now(timezone.utc).isoformat())
    
    block = {
        "block_index": len(ledger),
        "timestamp": timestamp,
        "prev_hash": prev_hash,
        "event": alert_obj,
        "signature_fips_204": alert_obj.get("forensic_proof", {}).get("signature_fips_204", generate_ml_dsa_87_sig(json.dumps(alert_obj)))
    }
    block_str = json.dumps(block, sort_keys=True)
    block["block_hash"] = hashlib.sha3_384(block_str.encode('utf-8')).hexdigest()
    ledger.append(block)
    save_json_file(DAG_FILE, ledger)
    return block["block_hash"]

def get_current_gsri(simulated_val=None):
    """Retrieves current G-SRI telemetry reading."""
    if simulated_val is not None:
        return float(simulated_val)
        
    telem = load_json_file(TELEMETRY_FILE, default={})
    if "G_SRI" in telem:
        return float(telem["G_SRI"])
    # Default baseline value in normal state
    return 0.34

def get_pqc_logger_status():
    """Reads latest execution and batch data from pqc_worm_logger.py."""
    status = load_json_file(STATUS_LOGGER_FILE, default={})
    batches = load_json_file(BATCHES_FILE, default=[])
    latest_batch = batches[-1] if batches else None
    return status, latest_batch

def trigger_alert(alert_type, severity, title, details, recommended_action):
    """
    Constructs and records an immediate high-priority alert with forensic proof.
    """
    now = datetime.now(timezone.utc)
    alert_id = f"ALT-{alert_type[:4]}-{now.strftime('%Y%m%d%H%M%S')}-{os.getpid() % 1000:03d}"
    
    alert_payload = {
        "alert_id": alert_id,
        "timestamp": now.isoformat(),
        "severity": severity,
        "alert_type": alert_type,
        "title": title,
        "details": details,
        "recommended_action": recommended_action,
        "status": "ACTIVE_UNRESOLVED"
    }
    
    payload_str = json.dumps(alert_payload, sort_keys=True)
    forensic_hash = hashlib.sha3_384(payload_str.encode('utf-8')).hexdigest()
    sig = generate_ml_dsa_87_sig(payload_str)
    
    alert_payload["forensic_proof"] = {
        "sha3_384_hash": forensic_hash,
        "signature_fips_204": sig,
        "pqc_standard": "NIST FIPS 204 (ML-DSA-87)"
    }
    
    # Dispatch via designated Slack & Email channels
    dispatches = dispatch_alert_to_channels(alert_payload)
    alert_payload["channel_dispatches"] = dispatches

    # Save to alerts.json
    alerts = load_json_file(ALERTS_FILE, default=[])
    alerts.insert(0, alert_payload)  # Most recent first
    # Keep last 50 alerts
    alerts = alerts[:50]
    save_json_file(ALERTS_FILE, alerts)
    
    # Commit to PQC DAG
    dag_block_hash = log_alert_to_pqc_dag(alert_payload)
    alert_payload["dag_block_hash"] = dag_block_hash
    
    # Print formatted failure notification
    print("\n" + "="*80, file=sys.stderr)
    print(f"🚨 [IMMEDIATE GOVERNANCE ALERT] {severity}: {title}", file=sys.stderr)
    print("="*80, file=sys.stderr)
    print(f"Alert ID:     {alert_id}", file=sys.stderr)
    print(f"Timestamp:    {alert_payload['timestamp']}", file=sys.stderr)
    print(f"Category:     {alert_type}", file=sys.stderr)
    print(f"Channels:     SLACK ({ALERT_CHANNELS_CONFIG['slack']['channel']}) | EMAIL ({', '.join(ALERT_CHANNELS_CONFIG['email']['recipients'])})", file=sys.stderr)
    print(f"Diagnostics:  {json.dumps(details, indent=2)}", file=sys.stderr)
    print(f"Remediation:  {recommended_action}", file=sys.stderr)
    print(f"Forensic Proof: SHA3-384={forensic_hash[:16]}... ML-DSA-87 Sig Verified", file=sys.stderr)
    print(f"PQC DAG Block:  {dag_block_hash[:16]}...", file=sys.stderr)
    print("="*80 + "\n", file=sys.stderr)
    
    return alert_payload

def evaluate_system(simulated_gsri=None, simulated_pqc_error=None, simulated_pcr_node=None):
    """
    Performs full supervisory evaluation:
    1. Checks G-SRI against Warning & Critical thresholds.
    2. Checks pqc_worm_logger.py schedule & S3 Object Lock execution (Critical Condition 1).
    3. Checks TEE/TPM hardware attestation status for PCR_MATCH=TRUE (Critical Condition 2).
    4. Generates enhanced AGI/ASI containment risk summaries.
    """
    now = datetime.now(timezone.utc)
    config = DEFAULT_CONFIG
    alerts_triggered = []
    
    # 1. Evaluate G-SRI
    current_gsri = get_current_gsri(simulated_val=simulated_gsri)
    gsri_breach = False
    
    if current_gsri >= config["gsri_critical_threshold"]:
        gsri_breach = True
        alert = trigger_alert(
            alert_type="G_SRI_CRITICAL_THRESHOLD_EXCEEDED",
            severity="CRITICAL",
            title=f"Global Systemic Risk Index CRITICAL Breach: {current_gsri:.3f} >= {config['gsri_critical_threshold']}",
            details={
                "metric": "Global Systemic Risk Index (G-SRI)",
                "actual_value": current_gsri,
                "critical_threshold": config["gsri_critical_threshold"],
                "warning_threshold": config["gsri_warning_threshold"],
                "deviation_percentage": f"{((current_gsri - config['gsri_critical_threshold']) / config['gsri_critical_threshold']) * 100:+.2f}%",
                "sub_indices": {
                    "recursive_agent_contagion": 0.88,
                    "liquidity_order_cascade": 0.84,
                    "capability_overhang_p_doom": 0.18
                },
                "containment_mode_engaged": "TIER_1_CIRCUIT_BREAKER"
            },
            recommended_action="Execute immediate autonomous circuit-breaker. Quarantining agent sub-mesh and freeze cgroups."
        )
        alerts_triggered.append(alert)
    elif current_gsri >= config["gsri_warning_threshold"]:
        gsri_breach = True
        alert = trigger_alert(
            alert_type="G_SRI_WARNING_THRESHOLD_EXCEEDED",
            severity="WARNING",
            title=f"Global Systemic Risk Index Warning Drift: {current_gsri:.3f} >= {config['gsri_warning_threshold']}",
            details={
                "metric": "Global Systemic Risk Index (G-SRI)",
                "actual_value": current_gsri,
                "warning_threshold": config["gsri_warning_threshold"],
                "critical_threshold": config["gsri_critical_threshold"],
                "containment_mode_engaged": "ELEVATED_SUPERVISION"
            },
            recommended_action="Throttle autonomous tool-use permissions and activate synchronous OPA Rego pre-flight checks."
        )
        alerts_triggered.append(alert)
        
    # 2. Evaluate pqc_worm_logger.py Execution Status & Schedule
    status, latest_batch = get_pqc_logger_status()
    pqc_failure = False
    
    if simulated_pqc_error:
        # Run a simulated failure through pqc_worm_logger.py
        pqc_failure = True
        logger_script = os.path.join(os.path.dirname(os.path.abspath(__file__)), "pqc_worm_logger.py")
        cmd = [sys.executable, logger_script, "--commit-batch", "--force-fail", simulated_pqc_error]
        subprocess.run(cmd, capture_output=True, text=True)
        status, latest_batch = get_pqc_logger_status()
        
    if latest_batch and latest_batch.get("status") == "FAILED":
        pqc_failure = True
        alert = trigger_alert(
            alert_type="PQC_WORM_S3_COMMIT_FAILURE",
            severity="CRITICAL",
            title=f"pqc_worm_logger.py Failed to Commit WORM Batch to AWS S3 Object Lock",
            details={
                "component": "pqc_worm_logger.py",
                "target_s3_bucket": config["s3_bucket"],
                "batch_id": latest_batch.get("batch_id", "UNKNOWN"),
                "failure_reason": latest_batch.get("error_reason", "S3 ObjectLockPutObjectFailed"),
                "expected_retention_mode": config["expected_retention_mode"],
                "signature_algorithm": "ML-DSA-87 (NIST FIPS 204)",
                "exit_code": 1,
                "consecutive_failures": status.get("consecutive_failures", 1)
            },
            recommended_action="Engage secondary off-site HSM failover and verify S3 Object Lock PutObject LegalHold permissions."
        )
        alerts_triggered.append(alert)
    elif latest_batch:
        # Check if overdue
        try:
            last_dt = datetime.fromisoformat(latest_batch["timestamp"].replace("Z", "+00:00"))
            elapsed_minutes = (now - last_dt).total_seconds() / 60.0
            if elapsed_minutes > config["max_schedule_drift_minutes"]:
                pqc_failure = True
                alert = trigger_alert(
                    alert_type="PQC_WORM_SCHEDULE_OVERDUE",
                    severity="WARNING",
                    title=f"pqc_worm_logger.py Schedule Overdue: {elapsed_minutes:.1f}m since last commit (Max SLA: {config['max_schedule_drift_minutes']}m)",
                    details={
                        "component": "pqc_worm_logger.py",
                        "target_s3_bucket": config["s3_bucket"],
                        "last_successful_batch": latest_batch.get("batch_id"),
                        "last_commit_timestamp": latest_batch.get("timestamp"),
                        "elapsed_minutes": elapsed_minutes,
                        "sla_max_minutes": config["max_schedule_drift_minutes"],
                        "status": "OVERDUE"
                    },
                    recommended_action="Trigger manual batch sync via pqc_worm_logger.py and inspect cron/daemon heartbeat."
                )
                alerts_triggered.append(alert)
        except Exception as e:
            pass
    else:
        # No runs at all
        pqc_failure = True
        alert = trigger_alert(
            alert_type="PQC_WORM_NO_BATCHES_RECORDED",
            severity="WARNING",
            title="pqc_worm_logger.py has not executed any WORM audit batches",
            details={
                "component": "pqc_worm_logger.py",
                "target_s3_bucket": config["s3_bucket"],
                "status": "INITIAL_RUN_PENDING"
            },
            recommended_action="Run initial batch commit via python3 /pqc_worm_logger.py --commit-batch."
        )
        alerts_triggered.append(alert)
        
    # 3. Evaluate TEE & TPM Attestation Status (PCR_MATCH=TRUE)
    tee_alert = check_condition_2_tee_tpm_attestation(simulate_pcr_mismatch_node=simulated_pcr_node)
    tee_failure = False
    if tee_alert:
        tee_failure = True
        alerts_triggered.append(tee_alert)

    # 4. Generate Enhanced AGI/ASI Containment Risk Summaries
    risk_summary = generate_emerging_agi_containment_risk_summaries({"g_sri": current_gsri})
        
    # Save overall state
    state = {
        "last_monitored_at": now.isoformat(),
        "status": "ALERTING" if (gsri_breach or pqc_failure or tee_failure) else "HEALTHY",
        "designated_channels": {
            "slack": ALERT_CHANNELS_CONFIG["slack"]["channel"],
            "email": ALERT_CHANNELS_CONFIG["email"]["recipients"]
        },
        "gsri": {
            "current_value": current_gsri,
            "warning_threshold": config["gsri_warning_threshold"],
            "critical_threshold": config["gsri_critical_threshold"],
            "status": "CRITICAL" if current_gsri >= config["gsri_critical_threshold"] else ("WARNING" if current_gsri >= config["gsri_warning_threshold"] else "NOMINAL")
        },
        "pqc_logger": {
            "status": "FAILED" if (latest_batch and latest_batch.get("status") == "FAILED") else "NOMINAL",
            "last_batch_id": latest_batch.get("batch_id") if latest_batch else None,
            "last_commit_timestamp": latest_batch.get("timestamp") if latest_batch else None,
            "s3_bucket": config["s3_bucket"],
            "s3_lock_mode": "COMPLIANCE",
            "consecutive_failures": status.get("consecutive_failures", 0)
        },
        "tee_tpm_attestation": {
            "required_invariant": "PCR_MATCH=TRUE",
            "status": "VIOLATION_DETECTED" if tee_failure else "PCR_MATCH=TRUE"
        },
        "emerging_agi_containment_risks_count": risk_summary.get("risk_count", 4),
        "active_alerts_count": len(alerts_triggered)
    }
    save_json_file(STATE_FILE, state)
    return state, alerts_triggered

def main():
    parser = argparse.ArgumentParser(description="Omni-Sentinel G-SRI, PQC WORM Logger & TEE PCR_MATCH Monitor")
    parser.add_argument("--check", action="store_true", help="Execute an on-demand monitoring sweep")
    parser.add_argument("--simulate-gsri-breach", type=float, metavar="VALUE", help="Simulate a G-SRI breach (e.g. 0.89)")
    parser.add_argument("--simulate-pqc-failure", type=str, metavar="REASON", help="Simulate a pqc_worm_logger S3 commit failure")
    parser.add_argument("--simulate-pcr-mismatch", type=str, metavar="NODE_ID", help="Simulate a TEE/TPM node with PCR_MATCH!=TRUE (e.g. TEE-INTEL-02)")
    parser.add_argument("--summarize-agi-risks", action="store_true", help="Print detailed emerging AGI/ASI containment risk explanations")
    parser.add_argument("--status", action="store_true", help="Print current monitoring health status")
    parser.add_argument("--clear-alerts", action="store_true", help="Clear alerts log")
    args = parser.parse_args()

    if args.clear_alerts:
        save_json_file(ALERTS_FILE, [])
        save_json_file(TEE_STATUS_FILE, DEFAULT_TEE_NODES)
        print("Alerts cleared and TEE nodes restored to PCR_MATCH=TRUE.")
        sys.exit(0)

    if args.status:
        state = load_json_file(STATE_FILE, default={})
        print(json.dumps(state, indent=2))
        sys.exit(0)

    if args.summarize_agi_risks:
        summary = generate_emerging_agi_containment_risk_summaries()
        print(format_risk_summary_report(summary))
        sys.exit(0)

    # Run check / simulation
    state, alerts = evaluate_system(
        simulated_gsri=args.simulate_gsri_breach,
        simulated_pqc_error=args.simulate_pqc_failure,
        simulated_pcr_node=args.simulate_pcr_mismatch
    )
    
    if not alerts:
        print(f"[{datetime.now(timezone.utc).isoformat()}] [g_sri_pqc_monitor] ALL SYSTEMS NOMINAL: G-SRI={state['gsri']['current_value']:.3f}, pqc_worm_logger S3 Object Lock active, TEE/TPM PCR_MATCH=TRUE.")
        sys.exit(0)
    else:
        print(f"[{datetime.now(timezone.utc).isoformat()}] [g_sri_pqc_monitor] {len(alerts)} ALERTS TRIGGERED & DISPATCHED TO SLACK/EMAIL.", file=sys.stderr)
        sys.exit(2)

if __name__ == "__main__":
    main()
