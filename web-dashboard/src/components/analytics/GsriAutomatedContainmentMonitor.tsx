import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, BellRing, CheckCircle2, Lock, RotateCcw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useGovernance } from '../../context/GovernanceContext';
import { evaluateGsriIncidentProtocols } from '../../services/gsriTeeMonitoringService';
import { DEFAULT_GSRI_CONFIG } from './GSRIThresholdConfigModal';
import { useToast } from '../ui/Toast';

export interface GsriContainmentEvent {
  id: string;
  timestampUtc: string;
  gsri: number;
  severity: 'CRITICAL' | 'WARNING';
  protocolIds: string[];
  circuitBreakers: string[];
  summary: string;
}

export interface GsriAutomatedContainmentMonitorProps {
  currentGsri: number;
  deltaDrift?: number;
  warningThreshold?: number;
  criticalThreshold?: number;
}

export const GsriAutomatedContainmentMonitor: React.FC<GsriAutomatedContainmentMonitorProps> = ({
  currentGsri,
  deltaDrift = 0.012,
  warningThreshold = 0.40,
  criticalThreshold = 0.65,
}) => {
  const { triggerGlobalAlert } = useGovernance();
  const { showToast } = useToast();
  const [autoContainmentEnabled, setAutoContainmentEnabled] = useState(true);
  const [containmentActive, setContainmentActive] = useState(false);
  const [armedBreakers, setArmedBreakers] = useState<string[]>([]);
  const [delegationCeiling, setDelegationCeiling] = useState<number>(5);
  const [events, setEvents] = useState<GsriContainmentEvent[]>([]);
  const lastAlertTimeRef = useRef<number>(0);

  const evaluation = evaluateGsriIncidentProtocols({
    gsri: currentGsri,
    deltaDrift,
    enclaves: [{ node_id: 'TEE-CLUSTER-7', enclave_type: 'MIXED_TEE_TPM', pcr_match: 'TRUE', latency_ms: 1.0 }],
    config: {
      ...DEFAULT_GSRI_CONFIG,
      warningThreshold,
      criticalThreshold,
      sSysCriticalThreshold: 0.85,
      deltaDriftThreshold: 0.05,
      autoScramOnCritical: autoContainmentEnabled,
      autoQuarantinePcrMismatch: autoContainmentEnabled,
      autoWormSnapshotOnTrigger: autoContainmentEnabled,
      autoFreezeDelegationOnDrift: autoContainmentEnabled,
      circuitBreakerLatencyMs: 48,
    },
  });

  useEffect(() => {
    if (evaluation.overallStatus === 'NOMINAL') return;

    const now = Date.now();
    // Deduplicate automatic alerts with a 6-second cooldown so continuous streams never spam operators
    if (now - lastAlertTimeRef.current < 6000) return;
    lastAlertTimeRef.current = now;

    const isCritical = evaluation.overallStatus === 'CRITICAL';
    const protocolIds = evaluation.triggeredProtocols.map((p) => p.protocolId);
    const breakers = evaluation.circuitBreakersArmed;
    const summary = isCritical
      ? `G-SRI ${currentGsri.toFixed(4)} breached CRITICAL limit (${criticalThreshold.toFixed(2)}). ${
          autoContainmentEnabled
            ? 'Automated containment engaged (SCRAM 48ms, EAIP L=0).'
            : 'Auto-containment paused — manual operator approval required.'
        }`
      : `G-SRI ${currentGsri.toFixed(4)} exceeded WARNING gate (${warningThreshold.toFixed(2)}). Elevated watch active.`;

    if (isCritical && autoContainmentEnabled) {
      setContainmentActive(true);
      setArmedBreakers(breakers.length > 0 ? breakers : ['TIER1_SCRAM_FREEZE_48MS', 'EAIP_DELEGATION_LOCK_L0']);
      setDelegationCeiling(0);
    }

    const evt: GsriContainmentEvent = {
      id: `GSRI-AUTO-${now.toString().slice(-6)}`,
      timestampUtc: new Date().toISOString(),
      gsri: currentGsri,
      severity: isCritical ? 'CRITICAL' : 'WARNING',
      protocolIds,
      circuitBreakers: breakers,
      summary,
    };
    setEvents((prev) => [evt, ...prev.slice(0, 7)]);

    triggerGlobalAlert({
      severity: isCritical ? 'CRITICAL' : 'ELEVATED',
      domain: 'G-SRI / AUTOMATED CONTAINMENT',
      title: isCritical
        ? `HIGH-PRIORITY G-SRI Breach (${currentGsri.toFixed(3)} >= ${criticalThreshold.toFixed(2)})`
        : `G-SRI Warning Threshold Exceeded (${currentGsri.toFixed(3)})`,
      detail: summary,
    });

    showToast(summary, {
      title: isCritical ? 'Containment Protocol Triggered' : 'G-SRI Threshold Alert',
      variant: isCritical ? 'CRITICAL' : 'WARNING',
    });
  }, [
    currentGsri,
    criticalThreshold,
    warningThreshold,
    evaluation.overallStatus,
    evaluation.triggeredProtocols,
    evaluation.circuitBreakersArmed,
    autoContainmentEnabled,
    triggerGlobalAlert,
    showToast,
  ]);

  const handleReleaseContainment = useCallback(() => {
    setContainmentActive(false);
    setArmedBreakers([]);
    setDelegationCeiling(5);
    showToast('Containment locks disengaged and EAIP delegation ceiling restored to L=5.', {
      title: 'Containment Released',
      variant: 'SUCCESS',
    });
  }, [showToast]);

  return (
    <section
      data-testid="gsri-automated-containment-monitor"
      className={`rounded-xl border p-5 space-y-4 font-mono text-xs transition-colors ${
        containmentActive
          ? 'bg-rose-950/20 border-rose-500/80 animate-risk-glow'
          : evaluation.overallStatus === 'WARNING'
          ? 'bg-amber-950/15 border-amber-500/70'
          : 'bg-slate-900 border-emerald-800/50'
      }`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            {containmentActive ? (
              <ShieldAlert className="w-4 h-4 text-rose-400 animate-pulse" />
            ) : evaluation.overallStatus === 'WARNING' ? (
              <AlertTriangle className="w-4 h-4 text-amber-400" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
            )}
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-100">
              Automated G-SRI Monitoring &amp; Containment System
            </h2>
            <span
              data-testid="gsri-containment-status-badge"
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                containmentActive
                  ? 'bg-rose-950 border-rose-500 text-rose-200'
                  : evaluation.overallStatus === 'WARNING'
                  ? 'bg-amber-950 border-amber-500 text-amber-200'
                  : 'bg-emerald-950 border-emerald-600 text-emerald-200'
              }`}
            >
              {containmentActive
                ? 'CONTAINMENT ENGAGED'
                : evaluation.overallStatus === 'WARNING'
                ? 'ELEVATED WATCH'
                : 'ARMED & NOMINAL'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Continuously evaluates incoming G-SRI telemetry against Warning ({warningThreshold.toFixed(2)}) and Critical ({criticalThreshold.toFixed(2)}) gates to dispatch high-priority alerts and engage automated containment protocols.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-lg bg-slate-950 border border-slate-700 text-[10px] text-cyan-200 cursor-pointer">
            <input
              type="checkbox"
              data-testid="gsri-auto-containment-toggle"
              checked={autoContainmentEnabled}
              onChange={(e) => setAutoContainmentEnabled(e.target.checked)}
              className="accent-cyan-400"
            />
            <span>Auto-Engage Containment</span>
          </label>
          {containmentActive && (
            <button
              type="button"
              data-testid="gsri-release-containment-btn"
              onClick={handleReleaseContainment}
              className="min-h-[36px] px-3 py-1 rounded-lg bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-500/80 text-emerald-200 font-bold flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Release Containment
            </button>
          )}
        </div>
      </div>

      {/* Live Containment Telemetry Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] uppercase text-slate-400">Critical Gate Proximity</div>
          <div
            className={`text-lg font-bold mt-0.5 ${
              evaluation.proximityPctToCritical >= 100
                ? 'text-rose-300'
                : evaluation.proximityPctToCritical >= 75
                ? 'text-amber-300'
                : 'text-emerald-300'
            }`}
          >
            {evaluation.proximityPctToCritical.toFixed(1)}%
          </div>
          <div className="text-[10px] text-slate-500">
            {currentGsri.toFixed(3)} / {criticalThreshold.toFixed(2)}
          </div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] uppercase text-slate-400">EAIP Delegation Ceiling</div>
          <div className={`text-lg font-bold mt-0.5 ${delegationCeiling === 0 ? 'text-rose-300' : 'text-cyan-300'}`}>
            L = {delegationCeiling}
          </div>
          <div className="text-[10px] text-slate-500">
            {delegationCeiling === 0 ? 'Frozen (Dual-Custody)' : 'Normal Spawning Bound'}
          </div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] uppercase text-slate-400">Armed Circuit Breakers</div>
          <div className="text-lg font-bold mt-0.5 text-amber-300">
            {armedBreakers.length}
          </div>
          <div className="text-[10px] text-slate-500 truncate">
            {armedBreakers.length > 0 ? armedBreakers[0] : 'Standby (≤ 48ms SLA)'}
          </div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] uppercase text-slate-400">Triggered Alerts</div>
          <div className="text-lg font-bold mt-0.5 text-violet-300">{events.length}</div>
          <div className="text-[10px] text-slate-500">6s deduplication cooldown</div>
        </div>
      </div>

      {/* Recent automated containment log */}
      {events.length > 0 ? (
        <div className="space-y-1.5">
          <div className="text-[10px] uppercase text-slate-400 flex items-center gap-1.5 font-bold">
            <BellRing className="w-3.5 h-3.5 text-amber-400" />
            <span>Automated Alert &amp; Containment Log</span>
          </div>
          <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
            {events.map((ev) => (
              <div
                key={ev.id}
                className={`rounded-lg border px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[10px] ${
                  ev.severity === 'CRITICAL'
                    ? 'bg-rose-950/30 border-rose-700/70 text-rose-100'
                    : 'bg-amber-950/20 border-amber-700/60 text-amber-100'
                }`}
              >
                <div className="flex items-center gap-2">
                  {ev.severity === 'CRITICAL' ? (
                    <Lock className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  )}
                  <span>
                    <strong>{ev.id}</strong>: {ev.summary}
                  </span>
                </div>
                <span className="text-slate-400 whitespace-nowrap">
                  {ev.timestampUtc.slice(11, 19)} UTC
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-slate-700 px-3 py-2.5 text-[11px] text-slate-400">
          No threshold breaches recorded in this session. Use <strong className="text-rose-300">Simulate Breach Spike</strong> on the D3.js trend chart above to verify automated alerting and containment lock-down.
        </div>
      )}
    </section>
  );
};
