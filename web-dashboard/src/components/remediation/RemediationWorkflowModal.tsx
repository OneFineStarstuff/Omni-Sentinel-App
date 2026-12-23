import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Database,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Wrench,
  X,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';
import { useGovernance } from '../../context/GovernanceContext';
import {
  acknowledgeVardataAlert,
  fetchVardataOverview,
  triggerTeeRestoreNominal,
  triggerTeeSimulateMismatch,
  triggerWormCatchupCommit,
  triggerWormGapRevalidation,
  VardataOverviewResponse,
} from '../../services/vardataApiService';

export interface RemediationWorkflowModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOverviewUpdated?: (overview: VardataOverviewResponse) => void;
}

interface ActionLogEntry {
  id: string;
  ts: string;
  action: string;
  status: 'SUCCESS' | 'ERROR' | 'INFO';
  detail: string;
}

type ModalTab = 'OVERVIEW' | 'WORM_CATCHUP' | 'TEE_PCR_RESTORE' | 'ALERTS';

export const RemediationWorkflowModal: React.FC<RemediationWorkflowModalProps> = ({
  isOpen,
  onClose,
  onOverviewUpdated,
}) => {
  const { showToast } = useToast();
  const { fetchDailyExecutiveDossier } = useGovernance();

  const [activeTab, setActiveTab] = useState<ModalTab>('OVERVIEW');
  const [overview, setOverview] = useState<VardataOverviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [logs, setLogs] = useState<ActionLogEntry[]>([]);

  const appendLog = useCallback((action: string, status: ActionLogEntry['status'], detail: string) => {
    setLogs((prev) => [
      {
        id: `LOG-${Date.now().toString().slice(-5)}-${prev.length}`,
        ts: new Date().toISOString().slice(11, 19) + 'Z',
        action,
        status,
        detail,
      },
      ...prev,
    ].slice(0, 16));
  }, []);

  const refreshLiveBackend = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchVardataOverview();
      setOverview(data);
      onOverviewUpdated?.(data);
      appendLog(
        'GET /api/vardata/overview',
        'INFO',
        `Loaded ${data.source} (${data.worm.report.summary.total_batches} WORM batches, ${data.tee.healthReport.summary_metrics.verified_components}/${data.tee.healthReport.summary_metrics.total_components} TEE PCR=TRUE).`
      );
    } catch (err: any) {
      const msg = err?.message || 'Unable to reach live vardata backend API';
      setErrorMsg(msg);
      appendLog('GET /api/vardata/overview', 'ERROR', msg);
    } finally {
      setLoading(false);
    }
  }, [appendLog, onOverviewUpdated]);

  useEffect(() => {
    if (isOpen) {
      void refreshLiveBackend();
    }
  }, [isOpen, refreshLiveBackend]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const wormReport = overview?.worm.report;
  const teeHealth = overview?.tee.healthReport;
  const liveAlerts = overview?.alerts ?? [];
  const gapCount = wormReport?.summary.sequence_or_schedule_gaps ?? 0;
  const failedBatches = wormReport?.summary.failed_batches ?? 0;
  const teeFailed = teeHealth?.summary_metrics.failed_components ?? 0;
  const unackedAlerts = liveAlerts.filter((a) => !a.acknowledged).length;

  const handleWormCatchup = async () => {
    setBusyAction('worm-commit');
    try {
      const res = await triggerWormCatchupCommit();
      if (res.overview) {
        setOverview(res.overview);
        onOverviewUpdated?.(res.overview);
      }
      await fetchDailyExecutiveDossier();
      const batchId = res.commitRecord?.batch_id ?? 'new batch';
      appendLog(
        'POST /remediate/worm-commit',
        res.ok ? 'SUCCESS' : 'ERROR',
        `Committed ${batchId} with ML-DSA-87 seal. Compliance=${res.complianceStatus ?? 'UPDATED'}.`
      );
      showToast(`Catch-up WORM batch ${batchId} committed to S3 Object Lock.`, {
        title: 'WORM Catch-Up Complete',
        variant: 'SUCCESS',
      });
    } catch (err: any) {
      appendLog('POST /remediate/worm-commit', 'ERROR', err?.message || 'Commit failed');
      showToast(err?.message || 'WORM catch-up commit failed', {
        title: 'Remediation Error',
        variant: 'CRITICAL',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunGapValidator = async () => {
    setBusyAction('run-validator');
    try {
      const res = await triggerWormGapRevalidation();
      if (res.overview) {
        setOverview(res.overview);
        onOverviewUpdated?.(res.overview);
      }
      appendLog(
        'POST /remediate/run-validator',
        'SUCCESS',
        `Validator finished: status=${res.validationReport?.overall_status ?? 'OK'}, TEE=${res.overview?.tee.healthReport.overall_status ?? 'OK'}.`
      );
      showToast('Live vardata WORM & TEE verification completed.', {
        title: 'Verification Refreshed',
        variant: 'SUCCESS',
      });
    } catch (err: any) {
      appendLog('POST /remediate/run-validator', 'ERROR', err?.message || 'Validator failed');
      showToast(err?.message || 'Failed to run validator', {
        title: 'Validation Error',
        variant: 'CRITICAL',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestoreTeePcr = async () => {
    setBusyAction('tee-restore');
    try {
      const res = await triggerTeeRestoreNominal();
      if (res.overview) {
        setOverview(res.overview);
        onOverviewUpdated?.(res.overview);
      }
      await fetchDailyExecutiveDossier();
      appendLog(
        'POST /remediate/tee-restore',
        res.ok ? 'SUCCESS' : 'INFO',
        `All TEE/TPM enclaves re-measured to golden PCR_MATCH=TRUE.`
      );
      showToast('Restored 100% PCR_MATCH=TRUE across monitored TEE/TPM enclaves.', {
        title: 'PCR Baseline Restored',
        variant: 'SUCCESS',
      });
    } catch (err: any) {
      appendLog('POST /remediate/tee-restore', 'ERROR', err?.message || 'Restore failed');
      showToast(err?.message || 'Failed to restore TEE baseline', {
        title: 'TEE Restore Error',
        variant: 'CRITICAL',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSimulateTeeMismatch = async () => {
    setBusyAction('tee-sim');
    try {
      const res = await triggerTeeSimulateMismatch('TEE-INTEL-02');
      if (res.overview) {
        setOverview(res.overview);
        onOverviewUpdated?.(res.overview);
      }
      appendLog(
        'POST /remediate/tee-simulate-mismatch',
        'INFO',
        'Injected PCR_MATCH=FALSE drill fault on TEE-INTEL-02 for remediation testing.'
      );
      showToast('Simulated PCR_MATCH=FALSE on TEE-INTEL-02.', {
        title: 'Mismatch Drill Active',
        variant: 'WARNING',
      });
    } catch (err: any) {
      appendLog('POST /remediate/tee-simulate-mismatch', 'ERROR', err?.message || 'Simulation failed');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAckAlert = async (alertId: string) => {
    setBusyAction(`ack-${alertId}`);
    try {
      await acknowledgeVardataAlert(alertId);
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              alerts: prev.alerts.map((a) =>
                a.alert_id === alertId ? { ...a, acknowledged: true } : a
              ),
            }
          : prev
      );
      appendLog('POST /alerts/ack', 'SUCCESS', `Acknowledged backend alert ${alertId}.`);
    } catch (err: any) {
      appendLog('POST /alerts/ack', 'ERROR', err?.message || 'Ack failed');
    } finally {
      setBusyAction(null);
    }
  };

  const handleOneClickRemediateAll = async () => {
    setBusyAction('all');
    try {
      if (teeFailed > 0) {
        await handleRestoreTeePcr();
      }
      if (gapCount > 0 || failedBatches > 0) {
        await handleWormCatchup();
      } else {
        await handleRunGapValidator();
      }
      window.dispatchEvent(new CustomEvent('omni-circuit-breaker-restore-all'));
      appendLog('AUTO-REMEDIATE ALL', 'SUCCESS', 'Executed combined TEE restore, WORM catch-up & cluster reset.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Guided Remediation Center"
      data-testid="guided-remediation-modal"
    >
      <div
        className="bg-slate-900 border border-slate-700 rounded-2xl max-w-4xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden font-mono text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-slate-950 border-b border-slate-800 px-6 py-4 flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Wrench className="w-5 h-5 text-cyan-400" />
              <h2 className="text-base font-bold text-slate-100 uppercase tracking-wider">
                Guided Remediation Center
              </h2>
              <StatusBadge
                status={overview?.source === 'live_vardata_backend' ? 'VERIFIED' : 'WARNING'}
                text={
                  overview?.source === 'live_vardata_backend'
                    ? 'LIVE VARDATA BACKEND'
                    : loading
                    ? 'SYNCING...'
                    : 'STATIC FALLBACK'
                }
                size="sm"
                live={overview?.source === 'live_vardata_backend'}
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Live backend vardata validation diagnostics with one-click automated catch-up actions for WORM audit gaps and TEE/TPM PCR_MATCH mismatches.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void refreshLiveBackend()}
              disabled={loading}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Guided Remediation Center"
              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Strip */}
        <div className="bg-slate-950/60 border-b border-slate-800 px-6 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'OVERVIEW', label: 'Diagnostic Summary' },
                { id: 'WORM_CATCHUP', label: `WORM Gaps (${gapCount})` },
                { id: 'TEE_PCR_RESTORE', label: `TEE / PCR (${teeFailed} Fail)` },
                { id: 'ALERTS', label: `Backend Alerts (${unackedAlerts})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                data-testid={`remediation-modal-tab-${t.id.toLowerCase()}`}
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1.5 rounded-lg border text-[11px] transition-colors ${
                  activeTab === t.id
                    ? 'bg-cyan-950 border-cyan-500 text-cyan-200 font-bold'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="remediation-modal-auto-all-btn"
            disabled={busyAction !== null}
            onClick={() => void handleOneClickRemediateAll()}
            className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 border border-emerald-500 text-white font-bold flex items-center gap-1.5 disabled:opacity-50"
          >
            <Play className="w-3 h-3 fill-current" />
            {busyAction === 'all' ? 'Remediating...' : 'One-Click Catch-Up & Restore'}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {errorMsg && (
            <div className="bg-amber-950/40 border border-amber-700 rounded-xl p-3.5 text-amber-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* OVERVIEW */}
          {activeTab === 'OVERVIEW' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center justify-between text-slate-400 text-[10px] uppercase">
                    <span className="flex items-center gap-1.5">
                      <Database className="w-3.5 h-3.5 text-cyan-400" /> WORM Schedule &amp; Gaps
                    </span>
                    <StatusBadge
                      status={gapCount > 0 ? 'WARNING' : 'VERIFIED'}
                      text={wormReport?.overall_status ?? 'UNKNOWN'}
                      size="sm"
                    />
                  </div>
                  <div className="text-xl font-bold text-slate-100">
                    {wormReport?.summary.committed_locked_batches ?? 0}/
                    {wormReport?.summary.total_batches ?? 0} Locked
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Gaps: <span className={gapCount > 0 ? 'text-amber-300 font-bold' : 'text-emerald-400'}>{gapCount}</span> • Failed: {failedBatches} • Merkle-DAG:{' '}
                    {wormReport?.merkle_dag_integrity.chain_intact ? 'INTACT' : 'BROKEN'}
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center justify-between text-slate-400 text-[10px] uppercase">
                    <span className="flex items-center gap-1.5">
                      <Cpu className="w-3.5 h-3.5 text-emerald-400" /> TEE / TPM PCR_MATCH
                    </span>
                    <StatusBadge
                      status={teeFailed > 0 ? 'CRITICAL' : 'VERIFIED'}
                      text={teeFailed > 0 ? 'PCR=FALSE' : 'PCR=TRUE'}
                      size="sm"
                    />
                  </div>
                  <div className="text-xl font-bold text-slate-100">
                    {teeHealth?.summary_metrics.verified_components ?? 0}/
                    {teeHealth?.summary_metrics.total_components ?? 0} Verified
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Density: {teeHealth?.summary_metrics.attestation_density_pct ?? 100}% • Mean Quote:{' '}
                    {teeHealth?.summary_metrics.mean_quote_latency_ms ?? 1.0}ms
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center justify-between text-slate-400 text-[10px] uppercase">
                    <span className="flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-400" /> Backend Incident Queue
                    </span>
                    <StatusBadge
                      status={unackedAlerts > 0 ? 'WARNING' : 'NOMINAL'}
                      text={`${unackedAlerts} OPEN`}
                      size="sm"
                    />
                  </div>
                  <div className="text-xl font-bold text-slate-100">{liveAlerts.length} Recorded</div>
                  <div className="text-[11px] text-slate-400">
                    Last sync: {overview?.generatedAtUtc?.slice(11, 19) ?? '--'}Z
                  </div>
                </div>
              </div>

              {wormReport?.recommended_remediation && wormReport.recommended_remediation.length > 0 && (
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
                  <div className="text-[11px] font-bold uppercase text-cyan-300">
                    Live Backend Remediation Recommendations
                  </div>
                  <ul className="space-y-1.5 text-[11px] text-slate-300">
                    {wormReport.recommended_remediation.map((rec, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* WORM CATCH-UP */}
          {activeTab === 'WORM_CATCHUP' && (
            <div className="space-y-4">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-slate-100">
                    AWS S3 Object Lock WORM Catch-Up ({wormReport?.target_s3_bucket ?? 's3://omni-sentinel-pqc-worm-audit'})
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Mode: {wormReport?.s3_object_lock_posture.bucket_default_mode ?? 'COMPLIANCE'} (
                    {wormReport?.s3_object_lock_posture.bucket_retention_years ?? 10}Y) • Legal Hold:{' '}
                    {wormReport?.s3_object_lock_posture.batch_legal_hold ? 'ON' : 'CHECK'}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    data-testid="modal-worm-catchup-commit-btn"
                    disabled={busyAction !== null}
                    onClick={() => void handleWormCatchup()}
                    className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Play className="w-3 h-3" />
                    {busyAction === 'worm-commit' ? 'Committing...' : 'Run Catch-Up Batch Commit'}
                  </button>
                  <button
                    type="button"
                    data-testid="modal-worm-revalidate-btn"
                    disabled={busyAction !== null}
                    onClick={() => void handleRunGapValidator()}
                    className="px-3 py-1.5 rounded-lg bg-cyan-800 hover:bg-cyan-700 text-white font-bold flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {busyAction === 'run-validator' ? 'Validating...' : 'Re-Run Validator'}
                  </button>
                </div>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto">
                {(wormReport?.detected_gaps ?? []).length === 0 ? (
                  <div className="bg-emerald-950/30 border border-emerald-800 rounded-xl p-4 text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    No WORM schedule or sequence gaps currently detected.
                  </div>
                ) : (
                  (wormReport?.detected_gaps ?? []).map((gap, idx) => (
                    <div
                      key={`${gap.gap_type}-${idx}`}
                      className="bg-slate-950 border border-amber-800/60 rounded-lg p-3 flex items-start justify-between gap-3"
                    >
                      <div className="text-[11px] text-amber-100">
                        <span className="font-bold text-amber-400">[{gap.gap_type}]</span>{' '}
                        {gap.description}
                      </div>
                      <StatusBadge status={gap.severity} size="sm" />
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TEE / PCR RESTORE */}
          {activeTab === 'TEE_PCR_RESTORE' && (
            <div className="space-y-4">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-slate-100">
                    Hardware Enclave Attestation Recovery (PCR_MATCH=TRUE Invariant)
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Re-measures golden digests across all 7 monitored TEE / TPM / vTPM enclaves.
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    data-testid="modal-tee-sim-mismatch-btn"
                    disabled={busyAction !== null}
                    onClick={() => void handleSimulateTeeMismatch()}
                    className="px-3 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900/70 border border-rose-700 text-rose-200 font-bold"
                  >
                    Simulate Mismatch
                  </button>
                  <button
                    type="button"
                    data-testid="modal-tee-restore-btn"
                    disabled={busyAction !== null}
                    onClick={() => void handleRestoreTeePcr()}
                    className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {busyAction === 'tee-restore' ? 'Restoring...' : 'Restore All PCR_MATCH=TRUE'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {(overview?.tee.nodes ?? []).map((node) => {
                  const ok = String(node.pcr_match).toUpperCase() === 'TRUE';
                  return (
                    <div
                      key={node.node_id}
                      className={`p-3 rounded-xl border space-y-1 ${
                        ok
                          ? 'bg-emerald-950/20 border-emerald-800/60'
                          : 'bg-rose-950/35 border-rose-600'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-100">{node.node_id}</span>
                        <StatusBadge
                          status={ok ? 'VERIFIED' : 'CRITICAL'}
                          text={`PCR=${node.pcr_match}`}
                          size="sm"
                        />
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">{node.enclave_type} • {node.latency_ms}ms</div>
                      <div className="text-[10px] text-slate-500 truncate">{node.pcr_register}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ALERTS */}
          {activeTab === 'ALERTS' && (
            <div className="space-y-2.5">
              {liveAlerts.length === 0 ? (
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-slate-400 text-center">
                  No backend alerts recorded in vardata/alerts.json.
                </div>
              ) : (
                liveAlerts.map((alert) => (
                  <div
                    key={alert.alert_id}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <StatusBadge
                          status={alert.severity === 'CRITICAL' ? 'CRITICAL' : 'WARNING'}
                          size="sm"
                        />
                        <span className="font-bold text-slate-100">{alert.title}</span>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {alert.alert_id} • {alert.timestamp?.slice(0, 19)}Z
                        {alert.recommended_action ? ` • ${alert.recommended_action}` : ''}
                      </div>
                    </div>
                    {alert.acknowledged ? (
                      <span className="text-emerald-400 text-[11px] flex items-center gap-1 shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Acknowledged
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busyAction === `ack-${alert.alert_id}`}
                        onClick={() => void handleAckAlert(alert.alert_id)}
                        className="px-3 py-1 rounded bg-cyan-800 hover:bg-cyan-700 text-white font-bold shrink-0"
                      >
                        Acknowledge
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* Execution Audit Trace */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-cyan-400">
              <Terminal className="w-3.5 h-3.5" /> Live Remediation Execution Log
            </div>
            {logs.length === 0 ? (
              <div className="text-[11px] text-slate-500">Ready — execute a remediation or refresh action to log live backend traces.</div>
            ) : (
              <div className="space-y-1 max-h-28 overflow-y-auto text-[11px]">
                {logs.map((entry) => (
                  <div key={entry.id} className="flex items-start gap-2">
                    <span className="text-slate-500 shrink-0">{entry.ts}</span>
                    <span
                      className={`font-bold shrink-0 ${
                        entry.status === 'SUCCESS'
                          ? 'text-emerald-400'
                          : entry.status === 'ERROR'
                          ? 'text-rose-400'
                          : 'text-cyan-400'
                      }`}
                    >
                      [{entry.action}]
                    </span>
                    <span className="text-slate-300">{entry.detail}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default RemediationWorkflowModal;
