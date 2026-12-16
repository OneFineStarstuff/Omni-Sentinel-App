# Omni-Sentinel Continuous Monitoring Loops & Automated Remediation Specification

**Document ID:** `OS-SPEC-MON-2026-01`  
**Scope:** Omni-Sentinel Cognitive Execution Environment (Python daemons, CI Trust Backbone, and Web Supervisory Cockpit)  
**Compliance Alignment:** EU AI Act (Reg. 2024/1689 Art. 12, 51–55, 73), DORA (Reg. 2022/2554 Art. 12, 19, 25), NIST AI RMF 1.0, SEC Rule 17a-4(f), Protocol SGR-028

---

## 1. Continuous Monitoring Architecture Overview

Omni-Sentinel operates six coordinated continuous verification loops anchored by shared local state under `vardata/`, a post-quantum Merkle-DAG audit ledger (`vardata/pqc_merkle_dag.json`), a WAL-mode SQLite incident database (`vardata/omni_sentinel_incidents.db`), and HMAC-SHA256 webhook dispatch (`vardata/webhook_spool.jsonl` or live `OMNI_SENTINEL_WEBHOOK_URL`).

| Monitoring Loop | Script / Module | Default Trigger / Schedule | Primary Thresholds & Invariants | Persistence & Alert Sinks |
| :--- | :--- | :--- | :--- | :--- |
| **G-SRI & Hardware TEE/TPM Daemon** | `omni_sentinel_gsri_tee_monitor.py` | SSE stream / `--interval 15` (`--once` for single sweep) | `G-SRI >= 0.40` (Warn), `G-SRI >= 0.65` (Crit), `S_sys >= 0.35 / 0.85`, Z-score spike >= `2.50`, `PCR_MATCH != TRUE` | `omni_sentinel_incidents.db`, `webhook_spool.jsonl`, `draft_incident_report.{md,json}`, `incident_audit_stream.jsonl` |
| **Alert & Incident Dispatcher** | `omni_sentinel_alert_module.py` | Callable library + `--interval 15` (`--once`, `--list-incidents`, `--ack`) | Evaluates `G-SRI` thresholds and `PCR_MATCH` digest parity | SQLite `incidents` + `webhook_deliveries` tables (NIST FIPS 204 `ML-DSA-87` signed), HTTPS webhook POST |
| **PQC WORM S3 Object Lock Watchdog** | `pqc_worm_logger_monitor.py` | `--interval 60` (`--check-once --max-delay 30`, `--cycles N`) | Non-zero committed batches, `ObjectLockEnabled=Enabled`, `COMPLIANCE` mode >= 10 years, `LegalHold=ON`, commit delay <= 30 min | `pqc_merkle_dag.json`, `vardata/alerts.json`, `var/log/pqc_worm_monitor.log`, `omni_sentinel_incidents.db` |
| **Continuous Telemetry & Endpoint Watchdog** | `sentinel_continuous_telemetry_watcher.py` | CI cron `*/30 * * * *` / `--once` / `--cycles N` | `S_sys <= 0.350`, `G-SRI <= 0.450`, `C-SRI <= 0.400`, `Delta_drift <= 0.045`, `p_doom_kernel <= 0.050%`, `rtee_coherence >= 99.50%`, endpoint z-score `|z| >= 2.0` | `continuous_telemetry_summary.json`, `omni_sentinel_alert_system.create_and_dispatch_alert()` |
| **Scheduled Supervisory & Threat-Intel Reviewer** | `sentinel_scheduled_reviewer.py` | `--interval-sec 900` (`--once`, `--cycles N`) | Runs `sentinel_telemetry_parser`, 6h predictive `gsri_realtime_alert_system`, and `agi_threat_intel_bot` correlation | `scheduled_supervisory_reviews.json`, Slack/SMTP alert feeds |
| **Autonomous Watchstander Telemetry Agent** | `sentinel_telemetry_monitor_agent.py` | `--interval 60` (`--once`, `--cycles N`) | Evaluates `vardata/telemetry_snapshot.json` and `tee_tpm_attestation_status.json` `PCR_MATCH` node ratio against warn/critical gates | `sentinel_ai_agent_daily_summary.json`, `omni_sentinel_incidents.db` + webhook on anomalies |

---

## 2. Fail-Closed Loop Resilience & Error Handling

1. **Exception Isolation:** Continuous polling daemons (`pqc_worm_logger_monitor.py`, `sentinel_scheduled_reviewer.py`, `sentinel_telemetry_monitor_agent.py`, `omni_sentinel_gsri_tee_monitor.py`) wrap every tick inside `try/except Exception` handlers so transient file-I/O, JSON parse, or network timeout issues log diagnostics without terminating the watchdog process.
2. **Graceful Shutdown & Bounded Execution:** Every loop cleanly handles `KeyboardInterrupt` (`sys.exit(0)`) and supports bounded execution flags (`--once` / `--check-once` and `--cycles N`) for CI/CD gates in `.github/workflows/sentinel-ci-trust-backbone.yml`.
3. **Consecutive Failure Tracking:** `pqc_worm_logger.py` persists incrementing `consecutive_failures` counters in `vardata/pqc_worm_logger_status.json` across repeated batch failures and resets to `0` upon verified S3 Object Lock commit.

---

## 3. Incident Escalation & Automated/Manual Remediation Playbooks

### 3.1 Global Systemic Risk Index (`G-SRI >= 0.40 / 0.65`) or `S_sys >= 0.35 / 0.85`
- **Automated Triggers:**
  - Log `HIGH` (`>= 0.40`) or `CRITICAL` (`>= 0.65`) incident into `vardata/omni_sentinel_incidents.db` and dispatch HMAC-SHA256 webhook notification.
  - Engage **PB-01 Containment Throttle** restricting EAIP sub-agent recursive delegation depth (`L <= 2`) and cross-cluster token velocity.
  - Transition Control Plane v3.0 to `ELEVATED` posture with a 4-hour downgrade hysteresis lock (`ALERT -> SAFEGUARD`).
  - At `G-SRI >= 0.65` or `S_sys >= 0.85`: initiate `<= 48ms` hardware SCRAM cgroup freeze on non-supervisory inference workers.
- **Operator Remediation:**
  1. Inspect rolling drift series in `/gsri-pqc-monitor` and `/risk-indices`.
  2. Seal diagnostic snapshot via `python3 pqc_worm_logger.py --commit-batch`.
  3. Trigger DORA Article 19 initial regulatory notification (`< 4h` SLA) from `/submission-packages` and acknowledge incident via `python3 omni_sentinel_alert_module.py --ack <INCIDENT_ID>`.

### 3.2 Hardware TEE / TPM Integrity Breach (`PCR_MATCH=FALSE` or Digest Mismatch)
- **Automated Triggers:**
  - Immediate `CRITICAL` alert logged to `omni_sentinel_incidents.db`, webhook spool, and `draft_incident_report.md`.
  - Fail-closed OPA Gatekeeper/Kyverno admission blocks any new workload scheduling onto the suspect enclave node.
- **Operator Remediation:**
  1. Cordon and drain workloads from the affected `tee_node_id`.
  2. Revoke ephemeral `ML-KEM-1024` / `ML-DSA-87` enclave workload certificates on the compromised host.
  3. Capture TPM `PCR[0..10]` event logs and VMSA/RTMR snapshots into S3 Object Lock `COMPLIANCE` storage before re-provisioning firmware.

### 3.3 PQC WORM S3 Object Lock Violation or Commit Delay (`> 30 min`)
- **Automated Triggers:**
  - `pqc_worm_logger_monitor.py` records `PQC_WORM_ZERO_BATCHES`, `PQC_WORM_OBJECT_LOCK_MISCONFIGURATION`, or `PQC_WORM_COMMIT_DELAYED` into both `pqc_merkle_dag.json` (`ML-DSA-87` signed) and `omni_sentinel_incidents.db`.
- **Operator Remediation:**
  1. Verify AWS S3 bucket versioning (`Enabled`), Object Lock (`COMPLIANCE >= 10 years`), and `bypass_governance_retention_allowed == false`.
  2. Cycle HSM/KMS signing handles if commit latency spikes or consecutive failures > 0.
  3. Re-establish chain continuity via `python3 pqc_worm_logger.py --commit-batch` and verify with `python3 pqc_worm_logger_monitor.py --check-once --max-delay 30`.
