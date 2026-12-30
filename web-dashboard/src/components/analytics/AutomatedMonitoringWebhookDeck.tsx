import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  FileJson,
  FileSpreadsheet,
  Play,
  RefreshCw,
  Server,
  ShieldCheck,
  Webhook,
} from 'lucide-react';
import {
  fetchGsriMonitorStatus,
  fetchScheduleVerification,
  GsriMonitorResponse,
  ScheduleVerificationResponse,
  triggerGsriMonitorEvaluation,
  triggerUnifiedWormTeeVerification,
} from '../../services/vardataApiService';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

function safeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : typeof value === 'string' ? value : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (neutralized.includes(',') || neutralized.includes('"') || neutralized.includes('\n')) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

function downloadAuditBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const AutomatedMonitoringWebhookDeck: React.FC = () => {
  const { showToast } = useToast();
  const [monitorData, setMonitorData] = useState<GsriMonitorResponse | null>(null);
  const [verificationData, setVerificationData] = useState<ScheduleVerificationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [evalBusy, setEvalBusy] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [backendError, setBackendError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setBackendError(null);
    try {
      const [mon, ver] = await Promise.all([
        fetchGsriMonitorStatus(),
        fetchScheduleVerification(),
      ]);
      setMonitorData(mon);
      setVerificationData(ver);
    } catch (err) {
      setBackendError(err instanceof Error ? err.message : 'Backend API unavailable');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleRunEvaluation = async () => {
    setEvalBusy(true);
    try {
      const res = await triggerGsriMonitorEvaluation({ dispatchAlerts: true });
      setMonitorData({
        apiVersion: res.apiVersion,
        generatedAtUtc: res.executedAtUtc,
        report: res.report,
        incidents: res.incidents,
        webhookDeliveries: res.webhookDeliveries,
      });
      const triggered = res.report.proactive_evaluation.warning_triggered;
      showToast(
        triggered
          ? `Threshold/proximity alert raised (${res.report.proactive_evaluation.status}).`
          : 'G-SRI endpoint evaluation completed nominal.',
        {
          title: 'Automated G-SRI Monitor',
          variant: triggered ? 'WARNING' : 'SUCCESS',
        }
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to evaluate endpoints', {
        title: 'Monitor Error',
        variant: 'ERROR',
      });
    } finally {
      setEvalBusy(false);
    }
  };

  const handleRunVerification = async () => {
    setVerifyBusy(true);
    try {
      const res = await triggerUnifiedWormTeeVerification({
        maxGapMinutes: 65,
        alertOnFailure: true,
      });
      setVerificationData({
        apiVersion: res.apiVersion,
        generatedAtUtc: res.executedAtUtc,
        verification: res.verification,
      });
      showToast(
        `Status: ${res.verification.overall_status} (PCR_MATCH=${res.verification.tee_tpm_attestation.pcr_match_status})`,
        {
          title: 'WORM + TEE Verification',
          variant: res.verification.compliant ? 'SUCCESS' : 'WARNING',
        }
      );
      void loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Verification failed', {
        title: 'Verification Error',
        variant: 'ERROR',
      });
    } finally {
      setVerifyBusy(false);
    }
  };

  const report = monitorData?.report;
  const evalState = report?.proactive_evaluation;
  const verification = verificationData?.verification;

  const handleExportIncidentsJson = () => {
    const payload = {
      exported_at_utc: new Date().toISOString(),
      source: 'AutomatedMonitoringWebhookDeck',
      gsri_evaluation: report?.proactive_evaluation ?? null,
      endpoints_polled: report?.endpoints_polled ?? [],
      tee_tpm_attestation: verification?.tee_tpm_attestation ?? null,
      worm_discrepancies: verification?.discrepancies ?? [],
      sqlite_incidents: monitorData?.incidents ?? [],
      webhook_deliveries: monitorData?.webhookDeliveries ?? [],
    };
    downloadAuditBlob(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' }),
      `sentinel_monitoring_incident_audit_${new Date().toISOString().slice(0, 10)}.json`
    );
    showToast(
      `Exported ${payload.sqlite_incidents.length} incidents and ${payload.worm_discrepancies.length} verification anomalies to JSON.`,
      { title: 'JSON Audit Exported', variant: 'SUCCESS' }
    );
  };

  const handleExportIncidentsCsv = () => {
    const headers = [
      'record_kind',
      'id',
      'timestamp_utc',
      'severity_or_priority',
      'type_or_category',
      'g_sri',
      'tee_node_id',
      'pcr_match',
      'webhook_status',
      'summary',
    ];
    const incidentRows = (monitorData?.incidents ?? []).map((inc) =>
      [
        'SQLITE_INCIDENT',
        inc.incident_id,
        inc.created_at_utc,
        inc.priority,
        inc.alert_type,
        inc.g_sri ?? '',
        inc.tee_node_id ?? '',
        inc.pcr_match ?? '',
        inc.webhook_status,
        inc.deviation_summary,
      ]
        .map(safeCsvCell)
        .join(',')
    );
    const teeWormRows = (verification?.discrepancies ?? []).map((d, idx) =>
      [
        'VERIFICATION_ANOMALY',
        `VER-${idx + 1}`,
        verification?.verified_at_utc ?? '',
        d.severity,
        d.category,
        evalState?.g_sri ?? '',
        '',
        verification?.tee_tpm_attestation.pcr_match_status ?? '',
        '',
        d.message,
      ]
        .map(safeCsvCell)
        .join(',')
    );
    const csv = [headers.join(','), ...incidentRows, ...teeWormRows].join('\n');
    downloadAuditBlob(
      new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
      `sentinel_monitoring_incident_audit_${new Date().toISOString().slice(0, 10)}.csv`
    );
    showToast(
      `Exported ${incidentRows.length + teeWormRows.length} incident & attestation rows to CSV.`,
      { title: 'CSV Audit Exported', variant: 'SUCCESS' }
    );
  };

  return (
    <section
      data-testid="automated-monitoring-webhook-deck"
      className="cockpit-hud-card neon-glow-cyan bg-slate-900 border border-cyan-800/60 rounded-xl p-5 font-mono text-xs space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <Activity className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-100 terminal-accent-text">
              Automated Endpoint Monitor, Webhook Alerts &amp; WORM/TEE Schedule Verifier
            </h2>
            {evalState && (
              <StatusBadge
                status={
                  evalState.escalation === 'CRITICAL'
                    ? 'CRITICAL'
                    : evalState.warning_triggered
                    ? 'WARNING'
                    : 'NOMINAL'
                }
                text={evalState.status}
                size="sm"
              />
            )}
          </div>
          <p className="text-[11px] text-slate-400">
            Live backend telemetry from sentinel_endpoint_gsri_monitor.py, omni_sentinel_alert_module.py, and verify_pqc_worm_and_tee.py
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="refresh-monitor-deck-btn"
            onClick={() => void loadAll()}
            disabled={loading}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            data-testid="run-gsri-endpoint-eval-btn"
            onClick={() => void handleRunEvaluation()}
            disabled={evalBusy}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-cyan-950/70 hover:bg-cyan-900/70 border border-cyan-600/70 text-cyan-200 flex items-center gap-1.5 disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            {evalBusy ? 'Evaluating…' : 'Evaluate G-SRI'}
          </button>
          <button
            type="button"
            data-testid="run-worm-tee-verify-btn"
            onClick={() => void handleRunVerification()}
            disabled={verifyBusy}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-emerald-950/70 hover:bg-emerald-900/70 border border-emerald-600/70 text-emerald-200 flex items-center gap-1.5 disabled:opacity-50"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {verifyBusy ? 'Verifying…' : 'Verify WORM & TEE'}
          </button>
        </div>
      </div>

      {backendError && (
        <div
          data-testid="monitor-deck-backend-offline"
          className="rounded-lg border border-amber-700/70 bg-amber-950/30 p-3 text-amber-200 flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
          <div>
            <p className="font-bold">Live Python Monitoring API Offline ({backendError})</p>
            <p className="text-[11px] text-amber-100/80 mt-0.5">
              Start <code className="text-amber-300">python3 sentinel_vardata_api.py --port 8787</code> or run via Vite dev middleware to inspect live endpoint evaluations, SQLite incidents, and webhook receipts.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Left: Endpoint probes & G-SRI evaluation */}
        <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-200 flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-cyan-400" />
              G-SRI Thresholds &amp; Internal Endpoint Probes
            </span>
            {evalState && (
              <span className="terminal-telemetry-readout text-cyan-300 font-bold">
                G-SRI {evalState.g_sri.toFixed(4)}
              </span>
            )}
          </div>

          {evalState && (
            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div className="bg-slate-900/90 border border-slate-800 rounded p-2">
                <span className="text-slate-500 block">Warn / Crit</span>
                <strong className="text-slate-200">
                  {evalState.thresholds.warn.toFixed(2)} / {evalState.thresholds.crit.toFixed(2)}
                </strong>
              </div>
              <div className="bg-slate-900/90 border border-slate-800 rounded p-2">
                <span className="text-slate-500 block">Slope / Poll</span>
                <strong className="text-slate-200">
                  {evalState.slope_per_poll >= 0 ? '+' : ''}
                  {evalState.slope_per_poll.toFixed(4)}
                </strong>
              </div>
              <div className="bg-slate-900/90 border border-slate-800 rounded p-2">
                <span className="text-slate-500 block">ETA Crit</span>
                <strong className="text-slate-200">
                  {evalState.estimated_time_to_critical_min !== null
                    ? `${evalState.estimated_time_to_critical_min}m`
                    : '—'}
                </strong>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            {(report?.endpoints_polled ?? []).map((probe) => (
              <div
                key={probe.endpoint}
                className="flex items-center justify-between gap-2 bg-slate-900/60 border border-slate-800/80 rounded px-2.5 py-1.5"
              >
                <span className="truncate text-slate-300">{probe.endpoint}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] text-slate-500">{probe.latency_ms}ms</span>
                  <StatusBadge
                    status={probe.reachable ? 'NOMINAL' : 'WARNING'}
                    text={probe.reachable ? 'LIVE' : probe.source_mode === 'BLOCKED_UNSAFE_ENDPOINT' ? 'BLOCKED' : 'CACHE'}
                    size="sm"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: WORM & TEE verification summary */}
        <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-200 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-emerald-400" />
              pqc_worm_logger.py &amp; TEE/TPM PCR_MATCH Audit
            </span>
            {verification && (
              <StatusBadge
                status={
                  verification.overall_status === 'VERIFIED_NOMINAL'
                    ? 'COMPLIANT'
                    : verification.overall_status === 'CRITICAL_FAILURE'
                    ? 'CRITICAL'
                    : 'WARNING'
                }
                text={verification.overall_status}
                size="sm"
              />
            )}
          </div>

          {verification ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                <div className="bg-slate-900/90 border border-slate-800 rounded p-2">
                  <span className="text-slate-500 block">S3 Lock</span>
                  <strong className={verification.worm_audit.s3_object_lock_compliant ? 'text-emerald-300' : 'text-rose-400'}>
                    {verification.worm_audit.s3_object_lock_compliant ? 'COMPLIANCE' : 'FAILED'}
                  </strong>
                </div>
                <div className="bg-slate-900/90 border border-slate-800 rounded p-2">
                  <span className="text-slate-500 block">Batches</span>
                  <strong className="text-slate-200">
                    {verification.worm_audit.committed_locked_batches}/{verification.worm_audit.total_batches}
                  </strong>
                </div>
                <div className="bg-slate-900/90 border border-slate-800 rounded p-2">
                  <span className="text-slate-500 block">Gaps / Fail</span>
                  <strong className={verification.worm_audit.sequence_or_schedule_gaps > 0 ? 'text-amber-300' : 'text-emerald-300'}>
                    {verification.worm_audit.sequence_or_schedule_gaps} / {verification.worm_audit.failed_batches}
                  </strong>
                </div>
                <div className="bg-slate-900/90 border border-slate-800 rounded p-2">
                  <span className="text-slate-500 block">PCR_MATCH</span>
                  <strong className={verification.tee_tpm_attestation.all_pcr_match_true ? 'text-emerald-300' : 'text-rose-400'}>
                    {verification.tee_tpm_attestation.pcr_match_status} ({verification.tee_tpm_attestation.verified_count}/{verification.tee_tpm_attestation.total_nodes})
                  </strong>
                </div>
              </div>

              <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                {verification.discrepancies.length === 0 ? (
                  <p className="text-emerald-400 flex items-center gap-1.5 text-[11px]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Zero schedule gaps or PCR mismatches detected.
                  </p>
                ) : (
                  verification.discrepancies.slice(0, 5).map((d, idx) => (
                    <div
                      key={`${d.category}-${idx}`}
                      className="text-[11px] bg-slate-900/70 border border-slate-800 rounded px-2 py-1 text-slate-300"
                    >
                      <span className={d.severity === 'CRITICAL' ? 'text-rose-400 font-bold' : 'text-amber-300 font-bold'}>
                        [{d.severity}]
                      </span>{' '}
                      {d.message}
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <p className="text-slate-500 text-[11px]">No verification report loaded yet.</p>
          )}
        </div>
      </div>

      {/* Bottom: Webhook Deliveries & SQLite Incident Log */}
      <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-slate-200 flex items-center gap-1.5">
              <Webhook className="w-3.5 h-3.5 text-cyan-400" />
              Recent Webhook Delivery Receipts &amp; SQLite Incident Log
            </span>
            <span className="text-[10px] text-slate-500">
              {monitorData?.incidents?.length ?? 0} incidents • {monitorData?.webhookDeliveries?.length ?? 0} deliveries
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="export-monitoring-incidents-json-btn"
              onClick={handleExportIncidentsJson}
              className="min-h-[36px] px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-200 text-[11px] font-bold flex items-center gap-1.5"
            >
              <FileJson className="w-3.5 h-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              data-testid="export-monitoring-incidents-csv-btn"
              onClick={handleExportIncidentsCsv}
              className="min-h-[36px] px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-emerald-200 text-[11px] font-bold flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {(monitorData?.incidents?.length ?? 0) > 0 && (
          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1" data-testid="sqlite-incident-log-list">
            {monitorData?.incidents.slice(0, 6).map((inc) => (
              <div
                key={inc.incident_id}
                className="bg-slate-900/60 border border-slate-800/80 rounded px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <StatusBadge
                    status={inc.priority === 'CRITICAL' ? 'CRITICAL' : inc.priority === 'HIGH' ? 'WARNING' : 'INFO'}
                    text={inc.priority}
                    size="sm"
                  />
                  <span className="font-bold text-slate-200 shrink-0">{inc.incident_id}</span>
                  <span className="text-slate-400 truncate">{inc.deviation_summary}</span>
                </div>
                <span className="text-[10px] text-slate-500 shrink-0">
                  {inc.pcr_match ? `PCR=${inc.pcr_match}` : inc.alert_type}
                </span>
              </div>
            ))}
          </div>
        )}

        {(monitorData?.webhookDeliveries?.length ?? 0) === 0 ? (
          <p className="text-[11px] text-slate-500">
            No webhook deliveries recorded yet. Configure OMNI_SENTINEL_WEBHOOK_URL and OMNI_SENTINEL_WEBHOOK_SECRET in your environment to dispatch live HTTPS alerts.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
            {monitorData?.webhookDeliveries.slice(0, 6).map((del) => (
              <div
                key={del.delivery_id}
                className="bg-slate-900/70 border border-slate-800 rounded px-2.5 py-2 space-y-0.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-200 truncate">{del.delivery_id}</span>
                  <StatusBadge
                    status={del.delivery_status.startsWith('DELIVERED') ? 'COMPLIANT' : del.delivery_status.startsWith('BLOCKED') ? 'CRITICAL' : 'INFO'}
                    text={del.delivery_status}
                    size="sm"
                  />
                </div>
                <p className="text-[10px] text-slate-400 truncate">
                  Incident: {del.incident_id} • {del.endpoint_url}
                </p>
                <p className="text-[10px] text-slate-500 truncate">
                  Sig: {del.hmac_signature.slice(0, 28)}… • Attempts: {del.attempt_count}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
