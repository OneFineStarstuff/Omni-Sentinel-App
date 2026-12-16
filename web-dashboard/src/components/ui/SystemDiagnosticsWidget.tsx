import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BellRing,
  Cpu,
  Download,
  HardDrive,
  HeartPulse,
  Pause,
  Play,
  RefreshCw,
  Server,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { StatusBadge } from './StatusBadge';
import { MiniLineChart } from './MiniLineChart';
import { useToast } from './Toast';
import { useGovernance } from '../../context/GovernanceContext';
import { exportSignedTelemetryJsonDossier } from '../../utils/signedTelemetryDossierExporter';

export interface DiagnosticSample {
  timestampUtc: string;
  cpuPct: number;
  memoryPct: number;
  memoryUsedGb: number;
  memoryTotalGb: number;
  heartbeatLatencyMs: number;
  clusterHz: number;
  enclavesVerified: number;
  enclavesTotal: number;
  starMoeCpuPct: number;
  zkmlCpuPct: number;
  opaGateCpuPct: number;
}

export interface DiagnosticsThresholdConfig {
  cpuAlertThresholdPct: number;
  memoryAlertThresholdPct: number;
  heartbeatMaxLatencyMs: number;
  maxMissedHeartbeats: number;
}

interface PushTriggerLogItem {
  id: string;
  timestampUtc: string;
  severity: 'CRITICAL' | 'WARNING';
  channel: string;
  message: string;
}

const TOTAL_CLUSTER_MEMORY_GB = 256;

const DEFAULT_THRESHOLDS: DiagnosticsThresholdConfig = {
  cpuAlertThresholdPct: 80,
  memoryAlertThresholdPct: 82,
  heartbeatMaxLatencyMs: 25,
  maxMissedHeartbeats: 2,
};

function buildInitialHistory(): DiagnosticSample[] {
  const now = Date.now();
  const samples: DiagnosticSample[] = [];
  for (let i = 11; i >= 0; i--) {
    const wave = Math.sin((11 - i) * 0.55);
    const waveB = Math.cos((11 - i) * 0.45);
    const cpuPct = Number((41.2 + wave * 6.4).toFixed(1));
    const memoryPct = Number((63.8 + waveB * 3.1).toFixed(1));
    samples.push({
      timestampUtc: new Date(now - i * 2000).toISOString(),
      cpuPct,
      memoryPct,
      memoryUsedGb: Number(((memoryPct / 100) * TOTAL_CLUSTER_MEMORY_GB).toFixed(1)),
      memoryTotalGb: TOTAL_CLUSTER_MEMORY_GB,
      heartbeatLatencyMs: Number((11.4 + Math.abs(wave) * 3.2).toFixed(2)),
      clusterHz: Number((62.4 + waveB * 1.1).toFixed(2)),
      enclavesVerified: 7,
      enclavesTotal: 7,
      starMoeCpuPct: Number((cpuPct * 0.46).toFixed(1)),
      zkmlCpuPct: Number((cpuPct * 0.34).toFixed(1)),
      opaGateCpuPct: Number((cpuPct * 0.2).toFixed(1)),
    });
  }
  return samples;
}

export const SystemDiagnosticsWidget: React.FC = React.memo(() => {
  const { showToast } = useToast();
  const { triggerGlobalAlert } = useGovernance();

  const [samples, setSamples] = useState<DiagnosticSample[]>(() => buildInitialHistory());
  const [isMonitoring, setIsMonitoring] = useState(true);
  const [probeSource, setProbeSource] = useState<'LIVE_STREAM' | 'VARDATA_TEE_SYNC'>('LIVE_STREAM');
  const [beatTick, setBeatTick] = useState(0);

  const [thresholds, setThresholds] = useState<DiagnosticsThresholdConfig>(DEFAULT_THRESHOLDS);
  const [showThresholdConfig, setShowThresholdConfig] = useState(false);
  const [simulateHeartbeatFailure, setSimulateHeartbeatFailure] = useState(false);
  const [missedHeartbeats, setMissedHeartbeats] = useState(0);
  const [pushEnabled, setPushEnabled] = useState<boolean>(
    typeof Notification !== 'undefined' && Notification.permission === 'granted'
  );
  const [pushLog, setPushLog] = useState<PushTriggerLogItem[]>([]);
  const [lastExportMeta, setLastExportMeta] = useState<{
    fileName: string;
    sha384: string;
  } | null>(null);

  const lastAlertKeyRef = useRef<string>('');
  const inFlightProbeRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const firePushNotification = useCallback((
    severity: 'CRITICAL' | 'WARNING',
    title: string,
    message: string
  ) => {
    const channel =
      pushEnabled && typeof Notification !== 'undefined' && Notification.permission === 'granted'
        ? 'WebPush+Toast'
        : 'InAppPush+GlobalAlert';

    const logItem: PushTriggerLogItem = {
      id: `PUSH-${Date.now().toString().slice(-6)}`,
      timestampUtc: new Date().toISOString(),
      severity,
      channel,
      message,
    };
    setPushLog((prev) => [logItem, ...prev].slice(0, 6));

    showToast(message, {
      title,
      variant: severity === 'CRITICAL' ? 'CRITICAL' : 'WARNING',
    });

    triggerGlobalAlert({
      severity: severity === 'CRITICAL' ? 'CRITICAL' : 'ELEVATED',
      domain: 'System Diagnostics / Cluster Heartbeat',
      title,
      detail: message,
    });

    if (pushEnabled && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(`Omni-Sentinel ${severity}: ${title}`, { body: message });
      } catch {
        // Safe fallback in headless browsers
      }
    }
  }, [pushEnabled, showToast, triggerGlobalAlert]);

  const sampleDiagnostics = useCallback(async () => {
    if (inFlightProbeRef.current) return;
    inFlightProbeRef.current = true;
    try {
      let enclavesVerified = 7;
      let enclavesTotal = 7;
      let avgLatencyFromTee: number | null = null;

      try {
        const res = await fetch('/vardata/tee_tpm_attestation_status.json', { cache: 'no-store' });
        if (res.ok && isMountedRef.current) {
          const teeJson = await res.json();
          if (Array.isArray(teeJson?.nodes) && teeJson.nodes.length > 0) {
            enclavesTotal = teeJson.nodes.length;
            enclavesVerified = teeJson.nodes.filter(
              (n: { pcr_match?: string }) => String(n.pcr_match).toUpperCase() === 'TRUE'
            ).length;
            const latencies = teeJson.nodes
              .map((n: { latency_ms?: number }) => Number(n.latency_ms))
              .filter((v: number) => Number.isFinite(v));
            if (latencies.length > 0) {
              avgLatencyFromTee =
                latencies.reduce((acc: number, v: number) => acc + v, 0) / latencies.length;
            }
            setProbeSource('VARDATA_TEE_SYNC');
          }
        }
      } catch {
        if (isMountedRef.current) setProbeSource('LIVE_STREAM');
      }

      if (!isMountedRef.current) return;

      const perfMem = (performance as unknown as {
        memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
      })?.memory;
      const heapFactor =
        perfMem && perfMem.jsHeapSizeLimit > 0
          ? (perfMem.usedJSHeapSize / perfMem.jsHeapSizeLimit) * 6
          : 0;

      setSamples((prev) => {
        const last = prev[prev.length - 1];
        const deltaCpu = (Math.random() - 0.48) * 5.4;
        const deltaMem = (Math.random() - 0.5) * 2.2;
        const cpuPct = Number(Math.max(18.0, Math.min(92.0, last.cpuPct + deltaCpu)).toFixed(1));
        const memoryPct = Number(
          Math.max(42.0, Math.min(89.5, last.memoryPct + deltaMem + heapFactor * 0.05)).toFixed(1)
        );
        const heartbeatLatencyMs = simulateHeartbeatFailure
          ? Number((thresholds.heartbeatMaxLatencyMs + 18.5 + Math.random() * 14).toFixed(2))
          : Number(
              (
                (avgLatencyFromTee !== null ? avgLatencyFromTee * 9.5 : 11.2) +
                Math.random() * 3.8
              ).toFixed(2)
            );

        const next: DiagnosticSample = {
          timestampUtc: new Date().toISOString(),
          cpuPct,
          memoryPct,
          memoryUsedGb: Number(((memoryPct / 100) * TOTAL_CLUSTER_MEMORY_GB).toFixed(1)),
          memoryTotalGb: TOTAL_CLUSTER_MEMORY_GB,
          heartbeatLatencyMs,
          clusterHz: simulateHeartbeatFailure ? 0.0 : Number((61.8 + Math.random() * 1.9).toFixed(2)),
          enclavesVerified,
          enclavesTotal,
          starMoeCpuPct: Number((cpuPct * 0.46).toFixed(1)),
          zkmlCpuPct: Number((cpuPct * 0.34).toFixed(1)),
          opaGateCpuPct: Number((cpuPct * 0.2).toFixed(1)),
        };
        return [...prev.slice(-15), next];
      });

      setMissedHeartbeats((prev) => (simulateHeartbeatFailure ? prev + 1 : 0));
      setBeatTick((t) => t + 1);
    } finally {
      inFlightProbeRef.current = false;
    }
  }, [simulateHeartbeatFailure, thresholds.heartbeatMaxLatencyMs]);

  useEffect(() => {
    if (!isMonitoring) return;
    const timer = window.setInterval(() => {
      void sampleDiagnostics();
    }, 2000);
    return () => window.clearInterval(timer);
  }, [isMonitoring, sampleDiagnostics]);

  const latest = samples[samples.length - 1];
  const cpuSeries = useMemo(() => samples.map((s) => s.cpuPct), [samples]);
  const memSeries = useMemo(() => samples.map((s) => s.memoryPct), [samples]);
  const heartbeatSeries = useMemo(() => samples.map((s) => s.heartbeatLatencyMs), [samples]);

  const cpuHigh = latest.cpuPct >= thresholds.cpuAlertThresholdPct;
  const memHigh = latest.memoryPct >= thresholds.memoryAlertThresholdPct;
  const heartbeatLatencyBreached = latest.heartbeatLatencyMs >= thresholds.heartbeatMaxLatencyMs;
  const heartbeatFailed =
    simulateHeartbeatFailure ||
    missedHeartbeats >= thresholds.maxMissedHeartbeats ||
    heartbeatLatencyBreached;
  const enclaveDegraded = latest.enclavesVerified < latest.enclavesTotal;

  // Trigger push notification when cognitive cluster heartbeat fails or configurable thresholds breach
  useEffect(() => {
    if (heartbeatFailed) {
      const key = `HB:${missedHeartbeats >= thresholds.maxMissedHeartbeats ? 'MISS' : 'LAT'}`;
      if (lastAlertKeyRef.current !== key) {
        lastAlertKeyRef.current = key;
        firePushNotification(
          'CRITICAL',
          'Cognitive Cluster Heartbeat Failure',
          `Cluster RTT ${latest.heartbeatLatencyMs.toFixed(1)}ms (Limit ${thresholds.heartbeatMaxLatencyMs}ms), Missed Beats: ${missedHeartbeats}/${thresholds.maxMissedHeartbeats}. Inspect StaR-MoE quorum immediately.`
        );
      }
    } else if (cpuHigh || memHigh) {
      const key = `RES:${cpuHigh ? 'CPU' : ''}${memHigh ? 'MEM' : ''}`;
      if (lastAlertKeyRef.current !== key) {
        lastAlertKeyRef.current = key;
        firePushNotification(
          'WARNING',
          'System Diagnostics Threshold Exceeded',
          `CPU=${latest.cpuPct.toFixed(1)}% (Limit ${thresholds.cpuAlertThresholdPct}%), Mem=${latest.memoryPct.toFixed(1)}% (Limit ${thresholds.memoryAlertThresholdPct}%).`
        );
      }
    } else {
      lastAlertKeyRef.current = '';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heartbeatFailed, cpuHigh, memHigh, missedHeartbeats]);

  const requestPushPermission = useCallback(async () => {
    if (typeof Notification === 'undefined') {
      showToast('Browser Push Notification API not available; in-app push alerts remain enabled.', {
        title: 'Push Channel Ready',
        variant: 'INFO',
      });
      return;
    }
    const perm = await Notification.requestPermission();
    setPushEnabled(perm === 'granted');
    showToast(
      perm === 'granted'
        ? 'Push notifications authorized for cognitive cluster heartbeat failures.'
        : 'Browser push denied; in-app push & global alert stream remain active.',
      { title: 'Push Notification Settings', variant: perm === 'granted' ? 'SUCCESS' : 'WARNING' }
    );
  }, [showToast]);

  const handleToggleHeartbeatFailure = useCallback(() => {
    const next = !simulateHeartbeatFailure;
    setSimulateHeartbeatFailure(next);
    if (next) {
      setMissedHeartbeats(thresholds.maxMissedHeartbeats);
      firePushNotification(
        'CRITICAL',
        'Cognitive Cluster Heartbeat Dropped',
        `Cluster heartbeat lost (0.0 Hz, missed ${thresholds.maxMissedHeartbeats} beats). Push alert dispatched.`
      );
    } else {
      setMissedHeartbeats(0);
      lastAlertKeyRef.current = '';
      showToast('Cognitive cluster heartbeat restored to nominal quorum sync.', {
        title: 'Heartbeat Restored',
        variant: 'SUCCESS',
      });
    }
  }, [simulateHeartbeatFailure, thresholds.maxMissedHeartbeats, firePushNotification, showToast]);

  const handleExportSignedJsonDossier = useCallback(async () => {
    const result = await exportSignedTelemetryJsonDossier({
      sourceComponent: 'SystemDiagnosticsWidget',
      diagnostics: {
        latestSample: latest,
        recentSamples: samples,
        thresholds,
        missedHeartbeats,
        heartbeatFailureActive: heartbeatFailed,
      },
      alertEvents: pushLog,
    });
    setLastExportMeta({
      fileName: result.fileName,
      sha384: result.dossier.cryptographicSeal.sha384Digest,
    });
    showToast(
      `Exported signed telemetry & diagnostics dossier (${result.fileName}).`,
      {
        title: 'Signed JSON Dossier Exported',
        variant: 'SUCCESS',
      }
    );
  }, [latest, samples, thresholds, missedHeartbeats, heartbeatFailed, pushLog, showToast]);

  const clusterStatus =
    enclaveDegraded || heartbeatFailed ? 'CRITICAL' : cpuHigh || memHigh ? 'ELEVATED' : 'ACTIVE';

  const logicalCores =
    typeof navigator !== 'undefined' && navigator.hardwareConcurrency
      ? navigator.hardwareConcurrency
      : 16;

  return (
    <section
      aria-label="System Diagnostics and Cognitive Cluster Heartbeat Monitor"
      data-testid="system-diagnostics-widget"
      className={`bg-slate-900 border rounded-xl p-5 space-y-4 font-mono text-xs transition-all duration-500 ${
        enclaveDegraded || heartbeatFailed
          ? 'border-rose-700/80 animate-risk-glow'
          : isMonitoring
          ? 'border-cyan-800/70 animate-stream-glow'
          : 'border-slate-800'
      }`}
    >
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="relative flex h-3 w-3 items-center justify-center">
              {isMonitoring && (
                <span
                  className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-65 ${
                    heartbeatFailed ? 'bg-rose-400' : 'bg-cyan-400'
                  }`}
                />
              )}
              <HeartPulse
                className={`w-4 h-4 relative ${
                  enclaveDegraded || heartbeatFailed
                    ? 'text-rose-400 animate-heartbeat-beat'
                    : isMonitoring
                    ? 'text-cyan-400 animate-heartbeat-beat'
                    : 'text-slate-500'
                }`}
              />
            </span>
            <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-300">
              System Diagnostics &amp; Cognitive Cluster Heartbeat
            </h2>
            <StatusBadge
              status={isMonitoring ? clusterStatus : 'PAUSED'}
              text={
                !isMonitoring
                  ? 'MONITOR PAUSED'
                  : heartbeatFailed
                  ? 'HEARTBEAT FAILURE'
                  : enclaveDegraded
                  ? 'CLUSTER DEGRADED'
                  : 'HEARTBEAT LIVE'
              }
              size="sm"
              live={isMonitoring}
              testId="diagnostics-live-status-badge"
            />
            <span className="text-[10px] px-2 py-0.5 rounded bg-slate-950 text-amber-300 border border-amber-800/80">
              [SIMULATED CLUSTER • {probeSource}]
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Real-time host CPU cores, encrypted memory pressure, configurable threshold alerts, and `[FICTIONAL]` StaR-MoE cognitive cluster heartbeat telemetry (`beat #{beatTick}`).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="diagnostics-toggle-stream-btn"
            onClick={() => setIsMonitoring((prev) => !prev)}
            className={`px-2.5 py-1.5 rounded-lg border font-bold flex items-center gap-1.5 transition-colors min-h-[36px] ${
              isMonitoring
                ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300 hover:bg-emerald-900/60'
                : 'bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {isMonitoring ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isMonitoring ? 'STREAM (2s)' : 'PAUSED'}
          </button>

          <button
            type="button"
            data-testid="diagnostics-threshold-toggle-btn"
            onClick={() => setShowThresholdConfig((v) => !v)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 hover:bg-slate-800 text-slate-200 font-bold flex items-center gap-1.5 min-h-[36px]"
          >
            <Sliders className="w-3.5 h-3.5 text-cyan-400" /> Thresholds
          </button>

          <button
            type="button"
            onClick={() => void requestPushPermission()}
            className="px-2.5 py-1.5 rounded-lg border border-indigo-700 bg-indigo-950/50 hover:bg-indigo-900/60 text-indigo-200 font-bold flex items-center gap-1.5 min-h-[36px]"
          >
            <BellRing className="w-3.5 h-3.5" />
            {pushEnabled ? 'Push Armed' : 'Arm Push'}
          </button>

          <button
            type="button"
            data-testid="diagnostics-simulate-heartbeat-drop-btn"
            onClick={handleToggleHeartbeatFailure}
            className={`px-2.5 py-1.5 rounded-lg border font-bold flex items-center gap-1.5 min-h-[36px] ${
              simulateHeartbeatFailure
                ? 'bg-rose-950 border-rose-500 text-rose-200'
                : 'bg-amber-950/50 border-amber-700 text-amber-200 hover:bg-amber-900/60'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            {simulateHeartbeatFailure ? 'Restore Heartbeat' : 'Test Heartbeat Drop'}
          </button>

          <button
            type="button"
            data-testid="diagnostics-probe-now-btn"
            onClick={() => void sampleDiagnostics()}
            className="px-2.5 py-1.5 rounded-lg border border-cyan-800 bg-cyan-950/50 hover:bg-cyan-900/60 text-cyan-300 font-bold flex items-center gap-1.5 transition-colors min-h-[36px]"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Probe
          </button>

          <button
            type="button"
            data-testid="diagnostics-export-signed-json-btn"
            onClick={() => void handleExportSignedJsonDossier()}
            className="px-2.5 py-1.5 rounded-lg border border-emerald-600 bg-emerald-700 hover:bg-emerald-600 text-white font-bold flex items-center gap-1.5 transition-colors min-h-[36px]"
          >
            <Download className="w-3.5 h-3.5" /> Signed JSON
          </button>
        </div>
      </div>

      {/* Configurable Threshold Panel */}
      {showThresholdConfig && (
        <div
          data-testid="diagnostics-threshold-config-panel"
          className="bg-slate-950 border border-cyan-900/60 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
        >
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400">CPU Alert Threshold (%)</span>
            <input
              type="number"
              min={30}
              max={99}
              value={thresholds.cpuAlertThresholdPct}
              onChange={(e) =>
                setThresholds((t) => ({ ...t, cpuAlertThresholdPct: Number(e.target.value) || 80 }))
              }
              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-cyan-300 font-bold"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400">Memory Alert Threshold (%)</span>
            <input
              type="number"
              min={30}
              max={99}
              value={thresholds.memoryAlertThresholdPct}
              onChange={(e) =>
                setThresholds((t) => ({
                  ...t,
                  memoryAlertThresholdPct: Number(e.target.value) || 82,
                }))
              }
              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-indigo-300 font-bold"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400">Max Heartbeat Latency (ms)</span>
            <input
              type="number"
              min={5}
              max={500}
              value={thresholds.heartbeatMaxLatencyMs}
              onChange={(e) =>
                setThresholds((t) => ({
                  ...t,
                  heartbeatMaxLatencyMs: Number(e.target.value) || 25,
                }))
              }
              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-emerald-300 font-bold"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400">Max Missed Beats Before Push</span>
            <input
              type="number"
              min={1}
              max={10}
              value={thresholds.maxMissedHeartbeats}
              onChange={(e) =>
                setThresholds((t) => ({ ...t, maxMissedHeartbeats: Number(e.target.value) || 2 }))
              }
              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-amber-300 font-bold"
            />
          </label>
        </div>
      )}

      {/* Signed JSON Dossier Confirmation Banner */}
      {lastExportMeta && (
        <div
          data-testid="diagnostics-signed-json-banner"
          className="bg-emerald-950/30 border border-emerald-700/70 rounded-lg px-3.5 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-emerald-300 text-[11px]"
        >
          <span>
            <strong>Signed Telemetry &amp; Diagnostics JSON Exported:</strong> {lastExportMeta.fileName}
          </span>
          <span className="text-[10px] opacity-85">SHA-384: {lastExportMeta.sha384.slice(0, 28)}...</span>
        </div>
      )}

      {/* 3 Primary Real-Time Diagnostic Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Card 1: Real-Time CPU Load */}
        <div
          data-testid="diagnostics-cpu-card"
          className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-200 flex items-center gap-2">
              <Cpu className={`w-4 h-4 ${cpuHigh ? 'text-amber-400 animate-pulse-smooth' : 'text-cyan-400'}`} />
              Compute CPU Utilization
            </span>
            <StatusBadge
              status={cpuHigh ? 'ELEVATED' : 'NOMINAL'}
              text={`${latest.cpuPct.toFixed(1)}% / ${thresholds.cpuAlertThresholdPct}%`}
              size="sm"
              live={isMonitoring && cpuHigh}
            />
          </div>

          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="text-2xl font-bold text-cyan-300">{latest.cpuPct.toFixed(1)}%</div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {logicalCores} vCPU Threads • Alert &ge; {thresholds.cpuAlertThresholdPct}%
              </div>
            </div>
            <div className="w-24">
              <MiniLineChart data={cpuSeries} color={cpuHigh ? '#fbbf24' : '#22d3ee'} />
            </div>
          </div>

          <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                cpuHigh ? 'bg-amber-400 animate-pulse-smooth' : 'bg-cyan-400'
              }`}
              style={{ width: `${Math.min(100, latest.cpuPct)}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-[10px] pt-1">
            <div className="bg-slate-900 border border-slate-800 rounded px-2 py-1">
              <span className="text-slate-500 block">StaR-MoE</span>
              <span className="text-cyan-300 font-bold">{latest.starMoeCpuPct}%</span>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded px-2 py-1">
              <span className="text-slate-500 block">zkML Prover</span>
              <span className="text-indigo-300 font-bold">{latest.zkmlCpuPct}%</span>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded px-2 py-1">
              <span className="text-slate-500 block">OPA Gate</span>
              <span className="text-emerald-300 font-bold">{latest.opaGateCpuPct}%</span>
            </div>
          </div>
        </div>

        {/* Card 2: Memory Allocation & Zero-Retention Enclave Pages */}
        <div
          data-testid="diagnostics-memory-card"
          className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-200 flex items-center gap-2">
              <HardDrive
                className={`w-4 h-4 ${memHigh ? 'text-amber-400 animate-pulse-smooth' : 'text-indigo-400'}`}
              />
              Enclave &amp; Cluster Memory
            </span>
            <StatusBadge
              status={memHigh ? 'ELEVATED' : 'VERIFIED'}
              text={`${latest.memoryPct.toFixed(1)}% / ${thresholds.memoryAlertThresholdPct}%`}
              size="sm"
              live={isMonitoring && memHigh}
            />
          </div>

          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="text-2xl font-bold text-indigo-300">
                {latest.memoryUsedGb.toFixed(1)}{' '}
                <span className="text-sm text-slate-400">/ {latest.memoryTotalGb} GB</span>
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                AMD SEV-SNP / TDX Encrypted Pages • Limit {thresholds.memoryAlertThresholdPct}%
              </div>
            </div>
            <div className="w-24">
              <MiniLineChart data={memSeries} color={memHigh ? '#fbbf24' : '#818cf8'} />
            </div>
          </div>

          <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                memHigh ? 'bg-amber-400 animate-pulse-smooth' : 'bg-indigo-400'
              }`}
              style={{ width: `${Math.min(100, latest.memoryPct)}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] text-slate-400 bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5">
            <span className="flex items-center gap-1.5 text-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              GDPR Art. 25 Ephemeral RAM Wipe
            </span>
            <span className="text-slate-300 font-bold">ZERO LEAKAGE</span>
          </div>
        </div>

        {/* Card 3: Cognitive Cluster Heartbeat Metrics */}
        <div
          data-testid="diagnostics-heartbeat-card"
          className={`bg-slate-950 border rounded-xl p-4 space-y-3 ${
            heartbeatFailed ? 'border-rose-600/80 animate-pulse-smooth' : 'border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-200 flex items-center gap-2">
              <Server className={`w-4 h-4 ${heartbeatFailed ? 'text-rose-400' : 'text-emerald-400'}`} />
              Cognitive Cluster Heartbeat
            </span>
            <StatusBadge
              status={enclaveDegraded || heartbeatFailed ? 'CRITICAL' : 'LIVE'}
              text={
                heartbeatFailed
                  ? 'HEARTBEAT FAILED'
                  : enclaveDegraded
                  ? `${latest.enclavesVerified}/${latest.enclavesTotal} PCR`
                  : 'QUORUM SYNCED'
              }
              size="sm"
              live={isMonitoring}
            />
          </div>

          <div className="flex items-end justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center border ${
                  heartbeatFailed
                    ? 'bg-rose-950/70 border-rose-500 animate-heartbeat-beat'
                    : isMonitoring
                    ? 'bg-emerald-950/60 border-emerald-500/70 animate-heartbeat-beat'
                    : 'bg-slate-900 border-slate-700'
                }`}
              >
                <Activity
                  className={`w-5 h-5 ${
                    heartbeatFailed
                      ? 'text-rose-400'
                      : isMonitoring
                      ? 'text-emerald-400'
                      : 'text-slate-500'
                  }`}
                />
              </div>
              <div>
                <div
                  className={`text-2xl font-bold ${
                    heartbeatFailed ? 'text-rose-400' : 'text-emerald-300'
                  }`}
                >
                  {latest.heartbeatLatencyMs.toFixed(2)}{' '}
                  <span className="text-xs text-slate-400">ms RTT</span>
                </div>
                <div className="text-[10px] text-slate-500">
                  Sync: {latest.clusterHz.toFixed(1)} Hz • Missed: {missedHeartbeats}/
                  {thresholds.maxMissedHeartbeats}
                </div>
              </div>
            </div>
            <div className="w-24">
              <MiniLineChart
                data={heartbeatSeries}
                color={heartbeatFailed ? '#fb7185' : '#34d399'}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-[10px] pt-1">
            <div className="bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 flex items-center justify-between">
              <span className="text-slate-400">RTT Limit</span>
              <span className="text-cyan-300 font-bold">&le; {thresholds.heartbeatMaxLatencyMs} ms</span>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 flex items-center justify-between">
              <span className="text-slate-400">PCR_MATCH</span>
              <span
                className={`font-bold ${
                  enclaveDegraded ? 'text-rose-400' : 'text-emerald-300'
                }`}
              >
                {latest.enclavesVerified}/{latest.enclavesTotal} TRUE
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Push Notification Dispatch Log */}
      {pushLog.length > 0 && (
        <div className="bg-slate-950 border border-rose-900/60 rounded-xl p-3 space-y-1.5">
          <div className="text-[10px] font-bold uppercase text-rose-300 flex items-center gap-1.5">
            <BellRing className="w-3.5 h-3.5" /> Heartbeat &amp; Threshold Push Notification Log ({pushLog.length})
          </div>
          {pushLog.map((item) => (
            <div
              key={item.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-[11px]"
            >
              <div className="flex items-center gap-2">
                <StatusBadge status={item.severity} size="sm" live={true} />
                <span className="text-slate-200">{item.message}</span>
              </div>
              <span className="text-[10px] text-slate-500 shrink-0">
                {item.timestampUtc.slice(11, 19)}Z • {item.channel}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Footer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[10px] text-slate-500 pt-1">
        <span>
          Last Heartbeat Pulse: <strong className="text-slate-300">{latest.timestampUtc}</strong>
        </span>
        <span>
          Protocol SGR-028 `[FICTIONAL]` Cluster Telemetry • `[SIMULATED — PLACEHOLDER VALUES ONLY]`
        </span>
      </div>
    </section>
  );
});
