import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend,
} from 'recharts';
import { Activity, Download, Pause, Play, RefreshCw, ShieldAlert } from 'lucide-react';
import { telemetry as baselineTelemetry } from '../../data/mockData';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';
import { exportSignedTelemetryJsonDossier } from '../../utils/signedTelemetryDossierExporter';
import { telemetryService } from '../../services/telemetryService';

export interface RiskMetricSample {
  tickLabel: string;
  timestampUtc: string;
  s_sys: number;
  g_sri: number;
  c_sri: number;
  delta_drift: number;
  p_doom_kernel_bps: number; // scaled to basis points (x100) for legible shared overlay
}

function buildInitialSamples(): RiskMetricSample[] {
  const now = Date.now();
  const points: RiskMetricSample[] = [];
  for (let i = 14; i >= 0; i--) {
    const dt = new Date(now - i * 15000);
    const wave = Math.sin((14 - i) * 0.65);
    const wave2 = Math.cos((14 - i) * 0.4);
    points.push({
      tickLabel: dt.toISOString().slice(11, 19),
      timestampUtc: dt.toISOString(),
      s_sys: Number(Math.max(0.08, Math.min(0.85, baselineTelemetry.s_sys + wave * 0.018)).toFixed(4)),
      g_sri: Number(Math.max(0.10, Math.min(0.65, baselineTelemetry.g_sri + wave2 * 0.015)).toFixed(4)),
      c_sri: Number(Math.max(0.08, Math.min(0.55, baselineTelemetry.c_sri + wave * 0.011)).toFixed(4)),
      delta_drift: Number(Math.max(0.005, Math.min(0.12, baselineTelemetry.delta_drift + wave2 * 0.004)).toFixed(4)),
      p_doom_kernel_bps: Number(((0.00018 + Math.abs(wave) * 0.000004) * 1000).toFixed(4)),
    });
  }
  return points;
}

const MAX_SAMPLES = 20;

export const RealTimeRiskMetricsWidget: React.FC = React.memo(() => {
  const { showToast } = useToast();
  const [samples, setSamples] = useState<RiskMetricSample[]>(() => buildInitialSamples());
  const [isStreaming, setIsStreaming] = useState(true);
  const [pollSource, setPollSource] = useState<'SIMULATED_STREAM' | 'VARDATA_SNAPSHOT' | 'WS_STREAM'>(
    'SIMULATED_STREAM'
  );
  const inFlightRef = useRef(false);
  const isMountedRef = useRef(true);
  const lastWsPushRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const appendSample = useCallback((sample: RiskMetricSample) => {
    setSamples((prev) => [...prev.slice(-(MAX_SAMPLES - 1)), sample]);
  }, []);

  const appendTelemetryTick = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      let base = {
        s_sys: baselineTelemetry.s_sys,
        g_sri: baselineTelemetry.g_sri,
        c_sri: baselineTelemetry.c_sri,
        delta_drift: baselineTelemetry.delta_drift,
        p_doom_kernel: 0.00018,
      };

      try {
        const res = await fetch('/vardata/telemetry_snapshot.json', { cache: 'no-store' });
        if (res.ok && isMountedRef.current) {
          const snap = await res.json();
          if (snap && typeof snap === 'object') {
            base = {
              s_sys: Number(snap.s_sys ?? base.s_sys),
              g_sri: Number(snap.g_sri ?? base.g_sri),
              c_sri: Number(snap.c_sri ?? base.c_sri),
              delta_drift: Number(snap.delta_drift ?? base.delta_drift),
              p_doom_kernel: Number(snap.p_doom_kernel ?? base.p_doom_kernel),
            };
            setPollSource('VARDATA_SNAPSHOT');
          }
        }
      } catch {
        if (isMountedRef.current) setPollSource('SIMULATED_STREAM');
      }

      if (!isMountedRef.current) return;

      const now = new Date();
      const jitterA = (Math.random() - 0.5) * 0.016;
      const jitterB = (Math.random() - 0.5) * 0.014;

      appendSample({
        tickLabel: now.toISOString().slice(11, 19),
        timestampUtc: now.toISOString(),
        s_sys: Number(Math.max(0.05, Math.min(0.95, base.s_sys + jitterA)).toFixed(4)),
        g_sri: Number(Math.max(0.05, Math.min(0.85, base.g_sri + jitterB)).toFixed(4)),
        c_sri: Number(Math.max(0.05, Math.min(0.80, base.c_sri + jitterA * 0.6)).toFixed(4)),
        delta_drift: Number(
          Math.max(0.004, Math.min(0.15, base.delta_drift + jitterB * 0.25)).toFixed(4)
        ),
        p_doom_kernel_bps: Number(
          ((base.p_doom_kernel + Math.abs(jitterA) * 0.0001) * 1000).toFixed(4)
        ),
      });
    } finally {
      inFlightRef.current = false;
    }
  }, [appendSample]);

  useEffect(() => {
    const unsub = telemetryService.subscribe((frame) => {
      if (!isStreaming || !isMountedRef.current) return;
      const nowMs = Date.now();
      if (nowMs - lastWsPushRef.current < 1000) return;
      lastWsPushRef.current = nowMs;

      setPollSource('WS_STREAM');
      const dt = new Date(nowMs);
      appendSample({
        tickLabel: dt.toISOString().slice(11, 19),
        timestampUtc: frame.timestamp || dt.toISOString(),
        s_sys: Number((frame.s_sys ?? baselineTelemetry.s_sys).toFixed(4)),
        g_sri: Number((frame.g_sri ?? baselineTelemetry.g_sri).toFixed(4)),
        c_sri: Number((frame.c_sri ?? baselineTelemetry.c_sri).toFixed(4)),
        delta_drift: Number((frame.delta_drift ?? baselineTelemetry.delta_drift).toFixed(4)),
        p_doom_kernel_bps: Number(
          ((frame.p_doom_2026 ?? frame.p_doom ?? 0.00018) * 1000).toFixed(4)
        ),
      });
    });
    return () => unsub();
  }, [isStreaming, appendSample]);

  useEffect(() => {
    if (!isStreaming) return;
    const timer = window.setInterval(() => {
      void appendTelemetryTick();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [isStreaming, appendTelemetryTick]);

  const handleExportSignedJson = useCallback(async () => {
    const current = samples[samples.length - 1];
    const result = await exportSignedTelemetryJsonDossier({
      sourceComponent: `RealTimeRiskMetricsWidget (${pollSource})`,
      telemetryIndices: {
        s_sys: current.s_sys,
        g_sri: current.g_sri,
        c_sri: current.c_sri,
        delta_drift: current.delta_drift,
        p_doom_kernel: Number((current.p_doom_kernel_bps / 1000).toFixed(6)),
      },
    });
    showToast(`Exported signed G-SRI & systemic telemetry JSON (${result.fileName}).`, {
      title: 'Signed Telemetry JSON Exported',
      variant: 'SUCCESS',
    });
  }, [samples, pollSource, showToast]);

  const latest = samples[samples.length - 1];
  const anyElevated = useMemo(
    () => latest.s_sys >= 0.35 || latest.g_sri >= 0.40 || latest.delta_drift >= 0.05,
    [latest]
  );

  return (
    <section
      aria-label="Real-Time Risk Metrics Telemetry Widget (Recharts)"
      data-testid="realtime-risk-metrics-widget"
      className={`bg-slate-900 border rounded-xl p-5 space-y-4 font-mono text-xs transition-all duration-500 ${
        anyElevated && isStreaming
          ? 'border-amber-700/80 animate-risk-glow'
          : isStreaming
          ? 'border-cyan-800/70 animate-stream-glow'
          : 'border-slate-800'
      }`}
    >
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Activity
              className={`w-4 h-4 ${
                isStreaming
                  ? anyElevated
                    ? 'text-amber-400 animate-heartbeat-beat'
                    : 'text-cyan-400 animate-pulse-smooth'
                  : 'text-slate-500'
              }`}
            />
            <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-300">
              Real-Time Systemic Risk Metrics Telemetry Stream (Recharts)
            </h2>
            <StatusBadge
              status={isStreaming ? 'STREAMING' : 'PAUSED'}
              text={isStreaming ? 'LIVE STREAM' : 'PAUSED'}
              size="sm"
              live={isStreaming}
              testId="realtime-metrics-stream-badge"
            />
            <StatusBadge
              status={anyElevated ? 'AMBER' : 'VERIFIED'}
              text={anyElevated ? 'BOUNDARY WATCH' : 'ALL INDICES NOMINAL'}
              size="sm"
              live={isStreaming && anyElevated}
            />
            <span className="text-[10px] px-2 py-0.5 rounded bg-slate-950 text-amber-300 border border-amber-800">
              [SIMULATED STREAM • {pollSource}]
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Live 5-second rolling telemetry for `[FICTIONAL]` S_sys, G-SRI, C-SRI, Δ_drift, and p(doom)_kernel (x10³ scale) plotted against Protocol SGR-028 safety ceilings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="realtime-telemetry-toggle-btn"
            onClick={() => setIsStreaming((prev) => !prev)}
            className={`px-3 py-1.5 rounded-lg border font-bold flex items-center gap-1.5 transition-colors ${
              isStreaming
                ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                : 'bg-slate-950 border-slate-700 text-slate-300'
            }`}
          >
            {isStreaming ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isStreaming ? 'STREAMING (5s)' : 'PAUSED'}
          </button>
          <button
            type="button"
            onClick={() => void appendTelemetryTick()}
            className="px-3 py-1.5 rounded-lg border border-cyan-800 bg-cyan-950/40 hover:bg-cyan-900/60 text-cyan-300 font-bold flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Sample Now
          </button>
          <button
            type="button"
            data-testid="realtime-metrics-export-json-btn"
            onClick={() => void handleExportSignedJson()}
            className="px-3 py-1.5 rounded-lg border border-emerald-600 bg-emerald-700 hover:bg-emerald-600 text-white font-bold flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" /> Signed JSON
          </button>
        </div>
      </div>

      {/* Live Metric Readout Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <div
          className={`bg-slate-950 border rounded-lg p-2.5 transition-colors ${
            latest.s_sys >= 0.35 ? 'border-amber-600/80 animate-pulse-smooth' : 'border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] text-slate-500">S_sys (&le; 0.35)</span>
            <StatusBadge
              status={latest.s_sys >= 0.35 ? 'ELEVATED' : 'LIVE'}
              text={latest.s_sys >= 0.35 ? 'WATCH' : 'OK'}
              size="sm"
              live={isStreaming && latest.s_sys >= 0.35}
            />
          </div>
          <div className="text-base font-bold text-cyan-300 mt-1">{latest.s_sys.toFixed(4)}</div>
        </div>
        <div
          className={`bg-slate-950 border rounded-lg p-2.5 transition-colors ${
            latest.g_sri >= 0.40 ? 'border-rose-600/80 animate-pulse-smooth' : 'border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] text-slate-500">G-SRI (&le; 0.40)</span>
            <StatusBadge
              status={latest.g_sri >= 0.40 ? 'CRITICAL' : 'LIVE'}
              text={latest.g_sri >= 0.40 ? 'ACTIVE' : 'OK'}
              size="sm"
              live={isStreaming && latest.g_sri >= 0.40}
            />
          </div>
          <div className="text-base font-bold text-emerald-300 mt-1">{latest.g_sri.toFixed(4)}</div>
        </div>
        <div
          className={`bg-slate-950 border rounded-lg p-2.5 transition-colors ${
            latest.c_sri >= 0.30 ? 'border-indigo-500/80 animate-pulse-smooth' : 'border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] text-slate-500">C-SRI (&le; 0.30)</span>
            <StatusBadge
              status={latest.c_sri >= 0.30 ? 'ELEVATED' : 'LIVE'}
              text={latest.c_sri >= 0.30 ? 'WATCH' : 'OK'}
              size="sm"
              live={isStreaming && latest.c_sri >= 0.30}
            />
          </div>
          <div className="text-base font-bold text-indigo-300 mt-1">{latest.c_sri.toFixed(4)}</div>
        </div>
        <div
          className={`bg-slate-950 border rounded-lg p-2.5 transition-colors ${
            latest.delta_drift >= 0.05 ? 'border-amber-600/80 animate-pulse-smooth' : 'border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] text-slate-500">Δ_drift (&le; 0.05)</span>
            <StatusBadge
              status={latest.delta_drift >= 0.05 ? 'WARNING' : 'LIVE'}
              text={latest.delta_drift >= 0.05 ? 'DRIFT' : 'OK'}
              size="sm"
              live={isStreaming && latest.delta_drift >= 0.05}
            />
          </div>
          <div className="text-base font-bold text-amber-300 mt-1">{latest.delta_drift.toFixed(4)}</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] text-slate-500">p(doom)_k ×10³</span>
            <StatusBadge status="LIVE" text="NOMINAL" size="sm" live={isStreaming} />
          </div>
          <div className="text-base font-bold text-rose-300 mt-1">{latest.p_doom_kernel_bps.toFixed(4)}</div>
        </div>
      </div>

      {/* Recharts Multi-Series Composed Chart */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={samples} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="ssysGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="tickLabel" stroke="#64748b" fontSize={10} />
              <YAxis domain={[0, 0.55]} stroke="#64748b" fontSize={10} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#020617',
                  borderColor: '#334155',
                  borderRadius: '8px',
                  fontSize: '11px',
                  color: '#e2e8f0',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '10px' }} />
              <ReferenceLine
                y={0.40}
                stroke="#f43f5e"
                strokeDasharray="4 4"
                label={{ value: 'G-SRI Warn (0.40)', fill: '#f43f5e', fontSize: 10, position: 'insideTopRight' }}
              />
              <ReferenceLine
                y={0.35}
                stroke="#f59e0b"
                strokeDasharray="3 3"
                label={{ value: 'S_sys Ceiling (0.35)', fill: '#f59e0b', fontSize: 10, position: 'insideBottomRight' }}
              />
              <Area
                type="monotone"
                dataKey="s_sys"
                name="S_sys (Composite)"
                stroke="#22d3ee"
                fill="url(#ssysGradient)"
                strokeWidth={2}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="g_sri"
                name="G-SRI"
                stroke="#34d399"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="c_sri"
                name="C-SRI"
                stroke="#818cf8"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="delta_drift"
                name="Δ_drift"
                stroke="#fbbf24"
                strokeWidth={1.75}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="p_doom_kernel_bps"
                name="p(doom)_kernel (x10³)"
                stroke="#fb7185"
                strokeDasharray="5 3"
                strokeWidth={1.75}
                dot={false}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500">
          <span className="flex items-center gap-1">
            <ShieldAlert className="w-3 h-3 text-amber-400" />
            Last Sample UTC: {latest.timestampUtc}
          </span>
          <span>Window: Rolling {samples.length} samples • [SIMULATED — PLACEHOLDER VALUES ONLY]</span>
        </div>
      </div>
    </section>
  );
});
