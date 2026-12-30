import React, { useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  BellRing,
  CheckCircle2,
  Cpu,
  Radio,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Zap,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';
import { useGovernance } from '../../context/GovernanceContext';
import { telemetry as baselineTelemetry } from '../../data/mockData';
import { telemetryService } from '../../services/telemetryService';
import {
  GSRI_CONFIG_STORAGE_KEY,
  GSRIThresholdConfig,
  GSRIThresholdConfigModal,
  loadGSRIThresholdConfig,
} from './GSRIThresholdConfigModal';
import {
  THRESHOLD_CONFIG_UPDATED_EVENT,
  IncidentResponseProtocol,
  evaluateGsriIncidentProtocols,
} from '../../services/gsriTeeMonitoringService';
import {
  fetchVardataOverview,
  triggerGsriMonitorEvaluation,
  triggerTeeRestoreNominal,
} from '../../services/vardataApiService';
import { thresholdAlertManager } from '../../services/alerting/ThresholdAlertManager';

interface EnclaveSnapshot {
  node_id: string;
  enclave_type: string;
  pcr_match: 'TRUE' | 'FALSE';
  latency_ms: number;
}

interface AutomatedAlertDispatch {
  id: string;
  timestampUtc: string;
  severity: 'CRITICAL' | 'WARNING';
  triggerType: 'G_SRI_THRESHOLD' | 'TEE_TPM_PCR_FAILURE';
  message: string;
  notifiedChannels: string[];
}

const DEFAULT_ENCLAVES: EnclaveSnapshot[] = [
  { node_id: 'TEE-AMD-01', enclave_type: 'AMD_SEV_SNP', pcr_match: 'TRUE', latency_ms: 1.18 },
  { node_id: 'TEE-INTEL-02', enclave_type: 'INTEL_TDX', pcr_match: 'TRUE', latency_ms: 0.96 },
  { node_id: 'TEE-NITRO-03', enclave_type: 'AWS_NITRO', pcr_match: 'TRUE', latency_ms: 1.74 },
  { node_id: 'TEE-TPM-04', enclave_type: 'TPM_2_0_HSM', pcr_match: 'TRUE', latency_ms: 0.42 },
  { node_id: 'TEE-EDGE-05', enclave_type: 'APPLE_SEP', pcr_match: 'TRUE', latency_ms: 0.69 },
  { node_id: 'RTEE-GPU-06', enclave_type: 'NVIDIA_CC_GPU', pcr_match: 'TRUE', latency_ms: 1.42 },
  { node_id: 'VTPM-K8S-07', enclave_type: 'K8S_VTPM_2_0', pcr_match: 'TRUE', latency_ms: 0.58 },
];

export const GSRITeeAutomatedAlertMonitor: React.FC = () => {
  const { showToast } = useToast();
  const { triggerGlobalAlert } = useGovernance();

  const [gsriValue, setGsriValue] = useState<number>(baselineTelemetry.g_sri);
  const [thresholdConfig, setThresholdConfig] = useState<GSRIThresholdConfig>(() =>
    loadGSRIThresholdConfig()
  );
  const [showConfigModal, setShowConfigModal] = useState<boolean>(false);
  const warnThreshold = thresholdConfig.warningThreshold;
  const critThreshold = thresholdConfig.criticalThreshold;
  const setWarnThreshold = (val: number) =>
    setThresholdConfig((prev) => ({ ...prev, warningThreshold: val, sensitivityProfile: 'CUSTOM' }));
  const setCritThreshold = (val: number) =>
    setThresholdConfig((prev) => ({ ...prev, criticalThreshold: val, sensitivityProfile: 'CUSTOM' }));

  const [enclaves, setEnclaves] = useState<EnclaveSnapshot[]>(DEFAULT_ENCLAVES);
  const [lastCheckUtc, setLastCheckUtc] = useState<string>(new Date().toISOString());
  const [isPolling] = useState<boolean>(true);
  const [alertLog, setAlertLog] = useState<AutomatedAlertDispatch[]>([]);
  const [armedCircuitBreakers, setArmedCircuitBreakers] = useState<string[]>([]);
  const [activeProtocols, setActiveProtocols] = useState<IncidentResponseProtocol[]>([]);
  const [proximityPct, setProximityPct] = useState<number>(() =>
    Number(Math.min(150, (baselineTelemetry.g_sri / 0.65) * 100).toFixed(1))
  );
  const [pushEnabled, setPushEnabled] = useState<boolean>(
    typeof Notification !== 'undefined' && Notification.permission === 'granted'
  );

  const lastNotifiedSignatureRef = useRef<string>('');

  const dispatchNotification = (
    severity: 'CRITICAL' | 'WARNING',
    triggerType: AutomatedAlertDispatch['triggerType'],
    title: string,
    message: string
  ) => {
    const sig = `${triggerType}:${severity}:${message}`;
    if (lastNotifiedSignatureRef.current === sig) return;
    lastNotifiedSignatureRef.current = sig;

    const entry: AutomatedAlertDispatch = {
      id: `ALRT-${Date.now().toString().slice(-6)}`,
      timestampUtc: new Date().toISOString(),
      severity,
      triggerType,
      message,
      notifiedChannels: [
        'ToastNotifier',
        'GovernanceContext',
        pushEnabled ? 'WebPushNotification' : 'WebhookQueue',
      ],
    };
    setAlertLog((prev) => [entry, ...prev].slice(0, 8));

    showToast(message, {
      title,
      variant: severity === 'CRITICAL' ? 'CRITICAL' : 'WARNING',
    });

    triggerGlobalAlert({
      severity: severity === 'CRITICAL' ? 'CRITICAL' : 'ELEVATED',
      domain: triggerType === 'TEE_TPM_PCR_FAILURE' ? 'CD-02 / Hardware TEE/TPM' : 'CD-06 / G-SRI Monitor',
      title,
      detail: message,
    });

    if (pushEnabled && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(`Omni-Sentinel ${severity}: ${title}`, { body: message });
      } catch {
        // Ignore headless environment Notification constructor restrictions
      }
    }
  };

  const evaluateTelemetryAndTee = async () => {
    let observedGsri = gsriValue;
    let observedEnclaves = enclaves;

    try {
      const overview = await fetchVardataOverview();
      if (overview.tee?.nodes && overview.tee.nodes.length > 0) {
        observedEnclaves = overview.tee.nodes.map((n) => ({
          node_id: String(n.node_id ?? 'NODE'),
          enclave_type: String(n.enclave_type ?? 'TEE'),
          pcr_match: String(n.pcr_match).toUpperCase() === 'FALSE' ? 'FALSE' : 'TRUE',
          latency_ms: Number(n.latency_ms ?? 1.0),
        }));
        setEnclaves(observedEnclaves);
      }
      const telRes = await fetch('/vardata/telemetry_snapshot.json', { cache: 'no-store' }).catch(
        () => null
      );
      if (telRes && telRes.ok) {
        const tel = await telRes.json();
        if (typeof tel?.g_sri === 'number') {
          observedGsri = tel.g_sri;
          setGsriValue(tel.g_sri);
        }
      }
    } catch {
      // Retain local state when offline
    }

    setLastCheckUtc(new Date().toISOString());

    const evaluation = evaluateGsriIncidentProtocols({
      gsri: observedGsri,
      enclaves: observedEnclaves,
      config: thresholdConfig,
    });
    setArmedCircuitBreakers(evaluation.circuitBreakersArmed);
    setActiveProtocols(evaluation.triggeredProtocols);
    setProximityPct(evaluation.proximityPctToCritical);

    if (evaluation.violations.length > 0) {
      const top = evaluation.violations[0];
      const triggerKind: AutomatedAlertDispatch['triggerType'] =
        top.kind === 'PCR_MATCH_ANOMALY' ? 'TEE_TPM_PCR_FAILURE' : 'G_SRI_THRESHOLD';
      dispatchNotification(top.severity, triggerKind, top.title, top.message);
      if (top.kind === 'PCR_MATCH_ANOMALY') {
        thresholdAlertManager.evaluateEnclaveAttestation(observedEnclaves, true);
      } else {
        void triggerGsriMonitorEvaluation({ gsriOverride: observedGsri, dispatchAlerts: true }).catch(() => {
          // Backend webhook dispatch is best-effort when running offline
        });
      }
    } else if (evaluation.triggeredProtocols.some((p) => p.priority === 'P2_PREEMPTIVE')) {
      const proto = evaluation.triggeredProtocols[0];
      dispatchNotification('WARNING', 'G_SRI_THRESHOLD', `Preemptive Protocol: ${proto.protocolId}`, proto.trigger);
    }
  };

  useEffect(() => {
    const onConfigUpdate = (ev: Event) => {
      const custom = ev as CustomEvent<GSRIThresholdConfig>;
      if (custom.detail) {
        setThresholdConfig(custom.detail);
      } else {
        setThresholdConfig(loadGSRIThresholdConfig());
      }
    };
    window.addEventListener(THRESHOLD_CONFIG_UPDATED_EVENT, onConfigUpdate);
    const unsub = telemetryService.subscribe((data) => {
      if (typeof data.g_sri === 'number') {
        setGsriValue(data.g_sri);
      }
    });
    return () => {
      window.removeEventListener(THRESHOLD_CONFIG_UPDATED_EVENT, onConfigUpdate);
      unsub();
    };
  }, []);

  useEffect(() => {
    if (!isPolling) return;
    const timer = window.setInterval(() => {
      void evaluateTelemetryAndTee();
    }, 10000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPolling, thresholdConfig, gsriValue, enclaves]);

  const failedNodes = enclaves.filter((e) => e.pcr_match === 'FALSE');
  const gsriCritical = gsriValue >= critThreshold;
  const gsriWarning = !gsriCritical && gsriValue >= warnThreshold;
  const anyFailure = failedNodes.length > 0 || gsriCritical;

  const enableBrowserPush = async () => {
    if (typeof Notification === 'undefined') {
      showToast('Browser Notification API unavailable; in-app Toast + Webhook triggers remain active.', {
        title: 'Push Channel Notice',
        variant: 'INFO',
      });
      return;
    }
    const perm = await Notification.requestPermission();
    setPushEnabled(perm === 'granted');
    showToast(
      perm === 'granted'
        ? 'Browser Push Notifications armed for G-SRI & PCR_MATCH=FALSE alerts.'
        : 'Push permission declined; in-app Toast alerts remain active.',
      { title: 'Push Notification Status', variant: perm === 'granted' ? 'SUCCESS' : 'WARNING' }
    );
  };

  const injectGsriBreach = () => {
    const breachVal = Number((critThreshold + 0.12).toFixed(3));
    setGsriValue(breachVal);
    lastNotifiedSignatureRef.current = '';
    dispatchNotification(
      'CRITICAL',
      'G_SRI_THRESHOLD',
      'G-SRI Critical Threshold Exceeded',
      `Injected G-SRI = ${breachVal.toFixed(3)} (>= ${critThreshold.toFixed(2)}). Immediate escalation triggered.`
    );
  };

  const injectPcrFailure = () => {
    setEnclaves((prev) =>
      prev.map((n, idx) => (idx === 0 ? { ...n, pcr_match: 'FALSE' } : n))
    );
    lastNotifiedSignatureRef.current = '';
    dispatchNotification(
      'CRITICAL',
      'TEE_TPM_PCR_FAILURE',
      'TEE/TPM PCR_MATCH=FALSE Attestation Failure',
      'Hardware digest mismatch on TEE-AMD-01 (PCR_MATCH=FALSE). Immediate quarantine triggered.'
    );
  };

  const restoreNominal = async () => {
    setGsriValue(0.32);
    setEnclaves(DEFAULT_ENCLAVES);
    lastNotifiedSignatureRef.current = '';
    try {
      await triggerTeeRestoreNominal();
    } catch {
      // Keep local reset even when backend unavailable
    }
    showToast('Restored nominal G-SRI (0.320) and 7/7 PCR_MATCH=TRUE enclaves.', {
      title: 'Monitor Restored',
      variant: 'SUCCESS',
    });
  };

  return (
    <section
      aria-label="Automated G-SRI and TEE TPM Attestation Monitor"
      data-testid="gsri-tee-automated-alert-monitor"
      className={`bg-slate-900 border rounded-xl p-5 space-y-4 font-mono text-xs transition-all duration-500 ${
        anyFailure
          ? 'border-rose-700/80 animate-risk-glow'
          : gsriWarning
          ? 'border-amber-700/80 animate-risk-glow'
          : 'border-cyan-900/60 animate-stream-glow'
      }`}
    >
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Radio
              className={`w-4 h-4 ${
                anyFailure ? 'text-rose-400 animate-heartbeat-beat' : 'text-cyan-400 animate-pulse-smooth'
              }`}
            />
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-100">
              Continuous G-SRI &amp; TEE/TPM (`PCR_MATCH`) Automated Alerting System
            </h2>
            <StatusBadge
              status={failedNodes.length > 0 ? 'CRITICAL' : gsriCritical ? 'CRITICAL' : gsriWarning ? 'WARNING' : 'LIVE'}
              text={
                failedNodes.length > 0
                  ? 'PCR_MATCH=FALSE'
                  : gsriCritical
                  ? 'G-SRI CRITICAL'
                  : gsriWarning
                  ? 'G-SRI WARNING'
                  : 'WATCHDOG ACTIVE'
              }
              size="sm"
              live={isPolling}
            />
          </div>
          <p className="text-[11px] text-slate-400">
            Continuously evaluates `[FICTIONAL]` G-SRI against thresholds and 7 TEE/TPM/vTPM enclaves for `PCR_MATCH=TRUE` every 10s, triggering immediate push &amp; global alerts on breach.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void enableBrowserPush()}
            className="px-2.5 py-1.5 rounded-lg border border-indigo-700 bg-indigo-950/50 hover:bg-indigo-900/60 text-indigo-200 font-bold flex items-center gap-1.5"
          >
            <BellRing className="w-3.5 h-3.5" />
            {pushEnabled ? 'Push Armed' : 'Enable Push'}
          </button>
          <button
            type="button"
            data-testid="inject-gsri-breach-alert-btn"
            onClick={injectGsriBreach}
            className="px-2.5 py-1.5 rounded-lg border border-rose-700 bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 font-bold"
          >
            Test G-SRI Breach
          </button>
          <button
            type="button"
            data-testid="inject-pcr-failure-alert-btn"
            onClick={injectPcrFailure}
            className="px-2.5 py-1.5 rounded-lg border border-amber-700 bg-amber-950/60 hover:bg-amber-900/70 text-amber-200 font-bold"
          >
            Test PCR_MATCH=FALSE
          </button>
          <button
            type="button"
            onClick={() => void restoreNominal()}
            className="px-2.5 py-1.5 rounded-lg border border-emerald-700 bg-emerald-950/50 hover:bg-emerald-900/60 text-emerald-300 font-bold flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
          <button
            type="button"
            data-testid="monitor-open-threshold-modal-btn"
            onClick={() => setShowConfigModal(true)}
            className="px-2.5 py-1.5 rounded-lg border border-cyan-600 bg-slate-950 hover:bg-slate-800 text-cyan-300 font-bold flex items-center gap-1.5"
          >
            <Sliders className="w-3.5 h-3.5" /> Thresholds &amp; Breakers
          </button>
          <button
            type="button"
            onClick={() => void evaluateTelemetryAndTee()}
            className="px-2.5 py-1.5 rounded-lg border border-cyan-700 bg-cyan-950/50 hover:bg-cyan-900/60 text-cyan-300 font-bold flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Sweep
          </button>
        </div>
      </div>

      {armedCircuitBreakers.length > 0 && (
        <div
          data-testid="armed-circuit-breakers-banner"
          className="bg-rose-950/40 border border-rose-700/80 rounded-lg px-3.5 py-2 flex flex-wrap items-center gap-2 text-rose-200 text-[11px]"
        >
          <Zap className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          <span className="font-bold uppercase">Automated Circuit Breakers Triggered:</span>
          {armedCircuitBreakers.map((breaker) => (
            <span
              key={breaker}
              className="px-2 py-0.5 rounded bg-rose-900/70 border border-rose-600 font-bold text-[10px]"
            >
              {breaker}
            </span>
          ))}
        </div>
      )}

      {activeProtocols.length > 0 && (
        <div
          data-testid="active-incident-response-protocols"
          className="bg-amber-950/30 border border-amber-700/70 rounded-lg px-3.5 py-2.5 space-y-1.5 text-[11px]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-amber-300 font-bold uppercase">
            <span>Incident Response Protocols Active ({activeProtocols.length})</span>
            <span>G-SRI Critical Proximity: {proximityPct.toFixed(1)}%</span>
          </div>
          {activeProtocols.map((proto) => (
            <div key={proto.protocolId} className="text-slate-200 flex flex-col gap-0.5">
              <span>
                <strong className={proto.priority === 'P1_IMMEDIATE' ? 'text-rose-400' : 'text-amber-300'}>
                  [{proto.priority}] {proto.protocolId}
                </strong>{' '}
                — {proto.trigger}
              </span>
              <span className="text-[10px] text-slate-400">{proto.actions.join(' • ')}</span>
            </div>
          ))}
        </div>
      )}

      {/* Live Status Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* G-SRI Threshold Monitor (5 cols) */}
        <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-cyan-300 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4" /> G-SRI Threshold Gate
            </span>
            <span className="text-[10px] text-slate-400">Updated {lastCheckUtc.slice(11, 19)}Z</span>
          </div>

          <div className="flex items-baseline justify-between">
            <span
              className={`text-2xl font-bold ${
                gsriCritical ? 'text-rose-400' : gsriWarning ? 'text-amber-300' : 'text-emerald-300'
              }`}
            >
              {gsriValue.toFixed(4)}
            </span>
            <span className="text-[10px] text-slate-400">
              Warn &ge; {warnThreshold.toFixed(2)} | Crit &ge; {critThreshold.toFixed(2)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <label className="space-y-1 text-slate-400">
              <span>Warn Limit</span>
              <input
                type="number"
                step="0.05"
                min="0.1"
                max="0.9"
                value={warnThreshold}
                onChange={(e) => setWarnThreshold(Number(e.target.value) || 0.4)}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-200"
              />
            </label>
            <label className="space-y-1 text-slate-400">
              <span>Critical Limit</span>
              <input
                type="number"
                step="0.05"
                min="0.2"
                max="1.0"
                value={critThreshold}
                onChange={(e) => setCritThreshold(Number(e.target.value) || 0.65)}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-200"
              />
            </label>
          </div>
        </div>

        {/* 7 Enclave PCR_MATCH Grid (7 cols) */}
        <div className="lg:col-span-7 bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-emerald-300 flex items-center gap-1.5">
              <Cpu className="w-4 h-4" /> TEE / TPM Hardware PCR_MATCH Matrix
            </span>
            <StatusBadge
              status={failedNodes.length > 0 ? 'CRITICAL' : 'VERIFIED'}
              text={`${enclaves.length - failedNodes.length}/${enclaves.length} PCR_MATCH=TRUE`}
              size="sm"
              live={failedNodes.length > 0}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {enclaves.map((node) => {
              const ok = node.pcr_match === 'TRUE';
              return (
                <div
                  key={node.node_id}
                  className={`rounded-lg border p-2 text-[10px] space-y-1 ${
                    ok
                      ? 'bg-emerald-950/20 border-emerald-800/60 text-emerald-200'
                      : 'bg-rose-950/40 border-rose-600 text-rose-200 animate-pulse-smooth'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span className="truncate">{node.node_id}</span>
                    {ok ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                    ) : (
                      <AlertOctagon className="w-3 h-3 text-rose-400 shrink-0" />
                    )}
                  </div>
                  <div className="text-[9px] text-slate-400 truncate">{node.enclave_type}</div>
                  <div className="font-bold">{ok ? 'PCR_MATCH=TRUE' : 'PCR_MATCH=FALSE'}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Automated Notifications Log */}
      {alertLog.length > 0 && (
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
          <div className="text-[10px] font-bold uppercase text-rose-300 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" /> Dispatched Automated Notifications ({alertLog.length})
          </div>
          <div className="space-y-1.5 max-h-36 overflow-y-auto">
            {alertLog.map((item) => (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-[11px]"
              >
                <div className="flex items-center gap-2">
                  <StatusBadge status={item.severity} size="sm" live={true} />
                  <span className="text-slate-200">{item.message}</span>
                </div>
                <span className="text-[10px] text-slate-500 shrink-0">
                  {item.timestampUtc.slice(11, 19)}Z • {item.notifiedChannels.join('+')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
      <GSRIThresholdConfigModal
        isOpen={showConfigModal}
        onClose={() => setShowConfigModal(false)}
        currentGSRI={gsriValue}
        config={thresholdConfig}
        onSave={(nextConfig) => {
          setThresholdConfig(nextConfig);
          try {
            localStorage.setItem(GSRI_CONFIG_STORAGE_KEY, JSON.stringify(nextConfig));
          } catch {
            // ignore storage errors
          }
          window.dispatchEvent(
            new CustomEvent(THRESHOLD_CONFIG_UPDATED_EVENT, { detail: nextConfig })
          );
          showToast(
            `Thresholds updated: G-SRI ${nextConfig.warningThreshold.toFixed(2)}/${nextConfig.criticalThreshold.toFixed(2)}, SCRAM SLA ${nextConfig.circuitBreakerLatencyMs ?? 48}ms.`,
            {
              title: 'Thresholds & Circuit Breakers Saved',
              variant: 'SUCCESS',
            }
          );
        }}
      />
    </section>
  );
};
