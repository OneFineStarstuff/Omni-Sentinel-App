import urllib.request
import urllib.error
import json
import os
from datetime import datetime

# Configuration for Omni-Sentinel API
API_URL = os.getenv("OMNI_SENTINEL_API_URL", "http://localhost:5173/api/telemetry")

from omni_sentinel_alert_system import (
    ALERT_CHANNELS_CONFIG,
    check_condition_1_pqc_worm_schedule,
    check_condition_2_tee_tpm_attestation,
    generate_emerging_agi_containment_risk_summaries,
    format_risk_summary_report
)
from automated_trend_analyzer import (
    evaluate_systemic_telemetry_trends,
    format_trend_analysis_report
)

# Predefined operating thresholds
THRESHOLDS = {
    "system_load_pct": 85.0,     # Max 85% system load capacity
    "error_rate_pct": 2.0,       # Max 2% error rate tolerance
    "security_alerts": 0,        # Zero tolerance for unhandled security alerts
    "pqc_worm_max_drift_min": 60,# Max 60m schedule interval for S3 Object Lock WORM commit
    "required_tee_pcr_match": "TRUE" # Mandatory TEE/TPM PCR_MATCH=TRUE invariant
}

def fetch_telemetry_data():
    """Connects to the Omni-Sentinel API to extract key metrics using built-in urllib."""
    try:
        req = urllib.request.Request(API_URL)
        with urllib.request.urlopen(req, timeout=10) as response:
            data = json.loads(response.read().decode('utf-8'))
            return data
    except (urllib.error.URLError, json.JSONDecodeError) as e:
        print(f"[Network] API unavailable ({e}). Falling back to simulated extraction layer...")
        # Fallback to simulated data to demonstrate the report generation
        return {
            "timestamp": datetime.utcnow().isoformat(),
            "system_load_pct": 88.5, # Intentionally exceeds 85.0 threshold
            "error_rate_pct": 1.2,   # Normal
            "security_alerts": 3     # Intentionally exceeds 0 threshold
        }

def generate_daily_summary(data):
    """Generates a summary report, evaluates critical WORM/TEE alert conditions, and summarizes emerging AGI/ASI containment risks."""
    date_str = datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S UTC")
    
    report = []
    report.append("==========================================================================================")
    report.append("       OMNI-SENTINEL DAILY TELEMETRY, CRITICAL ALERT & AGI CONTAINMENT RISK REPORT")
    report.append(f"       Generated: {date_str}")
    report.append("==========================================================================================\n")
    
    report.append("[ 1. CORE METRICS SUMMARY ]")
    report.append(f" - System Load:     {data.get('system_load_pct')}%")
    report.append(f" - Error Rate:      {data.get('error_rate_pct')}%")
    report.append(f" - Security Alerts: {data.get('security_alerts')}")
    report.append(f" - Designated Alert Channels: Slack ({ALERT_CHANNELS_CONFIG['slack']['channel']}) | Email ({', '.join(ALERT_CHANNELS_CONFIG['email']['recipients'])})")
    report.append("\n[ 2. CRITICAL EXECUTION ENVIRONMENT ALERT EVALUATION ]")
    
    alerts = []
    
    if data.get('system_load_pct', 0) > THRESHOLDS['system_load_pct']:
        alerts.append(f" ⚠️ CRITICAL: System Load ({data.get('system_load_pct')}%) exceeds threshold ({THRESHOLDS['system_load_pct']}%)")
        
    if data.get('error_rate_pct', 0) > THRESHOLDS['error_rate_pct']:
        alerts.append(f" ⚠️ WARNING: Error Rate ({data.get('error_rate_pct')}%) exceeds threshold ({THRESHOLDS['error_rate_pct']}%)")
        
    if data.get('security_alerts', 0) > THRESHOLDS['security_alerts']:
        alerts.append(f" 🚨 ALERT: Security Alerts ({data.get('security_alerts')}) exceeds threshold ({THRESHOLDS['security_alerts']})")

    # Critical Condition 1: pqc_worm_logger.py S3 Object Lock commit schedule
    cond1_alert = check_condition_1_pqc_worm_schedule(max_schedule_minutes=THRESHOLDS["pqc_worm_max_drift_min"])
    if cond1_alert:
        alerts.append(
            f" 🚨 [COND-01 BREACH] {cond1_alert['title']} | Dispatched to Slack ({ALERT_CHANNELS_CONFIG['slack']['channel']}) & Email"
        )
    else:
        report.append(" ✅ Condition 1 (pqc_worm_logger.py AWS S3 Object Lock WORM Commit): ON SCHEDULE & LOCKED (COMPLIANCE 10Y)")

    # Critical Condition 2: TEE and TPM attestation status == PCR_MATCH=TRUE
    cond2_alert = check_condition_2_tee_tpm_attestation()
    if cond2_alert:
        alerts.append(
            f" 🚨 [COND-02 BREACH] {cond2_alert['title']} | Dispatched to Slack ({ALERT_CHANNELS_CONFIG['slack']['channel']}) & Email"
        )
    else:
        report.append(" ✅ Condition 2 (Hardware TEE/TPM Attestation): ALL ENCLAVES REPORTING PCR_MATCH=TRUE")
        
    if alerts:
        report.append("\n[ TRIGGERED ALERTS & CHANNEL DISPATCHES ]")
        report.extend(alerts)
    else:
        report.append(" ✅ All operating and cryptographic hardware metrics are within nominal thresholds.")

    # Automated Trend Analysis & Proactive Pre-Breach Forecasting
    trend_bundle = evaluate_systemic_telemetry_trends(dispatch_alerts=True)
    report.append("\n" + format_trend_analysis_report(trend_bundle))

    # Enhanced Emerging AGI/ASI Containment Risk Summarizer
    risk_bundle = generate_emerging_agi_containment_risk_summaries()
    report.append("\n" + format_risk_summary_report(risk_bundle))
        
    report.append("\n==========================================================================================")
    report.append("                                      End of Report")
    report.append("==========================================================================================")
    
    return "\n".join(report)

def main():
    print("Initializing Omni-Sentinel telemetry extraction protocol...")
    data = fetch_telemetry_data()
    report = generate_daily_summary(data)
    
    # Output the report to console for standard output logging
    print("\n" + report)
    
    # Save the report to a daily log file
    report_filename = f"/app/applet/daily_telemetry_report_{datetime.utcnow().strftime('%Y%m%d')}.txt"
    with open(report_filename, "w") as f:
        f.write(report)
    print(f"\nReport successfully saved to {report_filename}")

if __name__ == "__main__":
    main()
