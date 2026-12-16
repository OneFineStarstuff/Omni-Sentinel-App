import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import { Activity, Pause, Play } from 'lucide-react';
import { telemetry as baselineTelemetry } from '../../data/mockData';
import { StatusBadge } from '../ui/StatusBadge';
import { telemetryService } from '../../services/telemetryService';

export interface HourlyTrendPoint {
  hourLabel: string;
  g_sri: number;
  p_doom: number; // percentage e.g. 0.0120%
}

const MAX_24H_POINTS = 24;

function buildInitial24hSeries(): HourlyTrendPoint[] {
  const now = Date.now();
  const points: HourlyTrendPoint[] = [];
  for (let i = MAX_24H_POINTS - 1; i >= 0; i--) {
    const dt = new Date(now - i * 3600 * 1000);
    const phase = (MAX_24H_POINTS - 1 - i) / 4;
    const gsriVal = Number(
      Math.max(
        0.14,
        Math.min(0.62, baselineTelemetry.g_sri - 0.05 + Math.sin(phase) * 0.032 + (24 - i) * 0.0018)
      ).toFixed(4)
    );
    const pDoomVal = Number(
      Math.max(
        0.004,
        Math.min(0.035, baselineTelemetry.p_doom_2026 + Math.cos(phase) * 0.0022)
      ).toFixed(4)
    );
    points.push({
      hourLabel: `${String(dt.getUTCHours()).padStart(2, '0')}:00Z`,
      g_sri: gsriVal,
      p_doom: pDoomVal,
    });
  }
  return points;
}

export const GSRI24HourTrendChart: React.FC = React.memo(() => {
  const [series, setSeries] = useState<HourlyTrendPoint[]>(() => buildInitial24hSeries());
  const [liveMode, setLiveMode] = useState(true);
  const lastUpdateRef = useRef<number>(0);

  const pushPoint = useCallback((gsri: number, pDoom: number) => {
    const nowMs = Date.now();
    // Throttle rapid WebSocket bursts to >= 1000ms for smooth memory-bounded rendering
    if (nowMs - lastUpdateRef.current < 1000) return;
    lastUpdateRef.current = nowMs;

    const dt = new Date(nowMs);
    const label = `${String(dt.getUTCHours()).padStart(2, '0')}:${String(dt.getUTCMinutes()).padStart(2, '0')}:${String(dt.getUTCSeconds()).padStart(2, '0')}`;

    setSeries((prev) => {
      const next = [
        ...prev.slice(-(MAX_24H_POINTS - 1)),
        {
          hourLabel: label,
          g_sri: Number(gsri.toFixed(4)),
          p_doom: Number(pDoom.toFixed(4)),
        },
      ];
      return next;
    });
  }, []);

  useEffect(() => {
    const unsub = telemetryService.subscribe((frame) => {
      if (!liveMode) return;
      const gSri = typeof frame.g_sri === 'number' ? frame.g_sri : baselineTelemetry.g_sri;
      const pDoom =
        typeof frame.p_doom_2026 === 'number'
          ? frame.p_doom_2026
          : typeof frame.p_doom === 'number'
          ? frame.p_doom
          : baselineTelemetry.p_doom_2026;
      pushPoint(gSri, pDoom);
    });
    return () => unsub();
  }, [liveMode, pushPoint]);

  useEffect(() => {
    if (!liveMode) return;
    const timer = window.setInterval(() => {
      setSeries((prev) => {
        const last = prev[prev.length - 1];
        const nextGsri = Math.max(
          0.12,
          Math.min(0.68, last.g_sri + (Math.random() - 0.49) * 0.014)
        );
        const nextPDoom = Math.max(
          0.004,
          Math.min(0.032, last.p_doom + (Math.random() - 0.5) * 0.0014)
        );
        const dt = new Date();
        const label = `${String(dt.getUTCHours()).padStart(2, '0')}:${String(dt.getUTCMinutes()).padStart(2, '0')}:${String(dt.getUTCSeconds()).padStart(2, '0')}`;
        return [
          ...prev.slice(-(MAX_24H_POINTS - 1)),
          {
            hourLabel: label,
            g_sri: Number(nextGsri.toFixed(4)),
            p_doom: Number(nextPDoom.toFixed(4)),
          },
        ];
      });
    }, 6000);
    return () => window.clearInterval(timer);
  }, [liveMode]);

  const latest = series[series.length - 1];
  const stats = useMemo(() => {
    const peakGsri = Math.max(...series.map((p) => p.g_sri));
    const peakPDoom = Math.max(...series.map((p) => p.p_doom));
    return { peakGsri, peakPDoom };
  }, [series]);

  return (
    <div
      data-testid="gsri-24h-trend-recharts-card"
      className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-cyan-400" />
            <h2 className="text-cyan-400 uppercase tracking-widest text-xs font-bold">
              24-Hour G-SRI &amp; p(doom) Real-Time Trend (Recharts)
            </h2>
            <StatusBadge
              status={latest.g_sri >= 0.4 ? 'ELEVATED' : 'LIVE'}
              text={liveMode ? 'REAL-TIME' : 'PAUSED'}
              size="sm"
              live={liveMode}
            />
          </div>
          <p className="text-[10px] font-mono text-slate-400 mt-1">
            Rolling 24-point buffer • Peak G-SRI: {stats.peakGsri.toFixed(3)} • Peak p(doom):{' '}
            {stats.peakPDoom.toFixed(4)}% • [SIMULATED]
          </p>
        </div>

        <button
          type="button"
          data-testid="toggle-24h-trend-stream-btn"
          onClick={() => setLiveMode((v) => !v)}
          className="px-2.5 py-1 rounded border border-slate-700 bg-slate-950 hover:bg-slate-800 text-cyan-300 font-mono text-[10px] font-bold flex items-center gap-1"
        >
          {liveMode ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          {liveMode ? 'LIVE' : 'PAUSED'}
        </button>
      </div>

      <div className="flex-1 min-h-[210px] w-full bg-slate-950/70 border border-slate-800/80 rounded-lg p-2">
        <ResponsiveContainer width="100%" height={210}>
          <LineChart data={series} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="hourLabel" stroke="#64748b" fontSize={10} minTickGap={16} />
            <YAxis
              yAxisId="left"
              domain={[0, 0.7]}
              stroke="#22d3ee"
              fontSize={10}
              tickFormatter={(v: number) => v.toFixed(2)}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              domain={[0, 0.04]}
              stroke="#fb7185"
              fontSize={10}
              tickFormatter={(v: number) => `${v.toFixed(3)}%`}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#020617',
                borderColor: '#334155',
                borderRadius: '8px',
                fontSize: '11px',
                fontFamily: 'monospace',
                color: '#e2e8f0',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '10px', fontFamily: 'monospace' }} />
            <ReferenceLine
              yAxisId="left"
              y={0.4}
              stroke="#f59e0b"
              strokeDasharray="4 4"
              label={{ value: 'Warn 0.40', fill: '#f59e0b', fontSize: 9, position: 'insideTopLeft' }}
            />
            <Line
              yAxisId="left"
              type="monotone"
              dataKey="g_sri"
              name="G-SRI (24h)"
              stroke="#22d3ee"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="p_doom"
              name="p(doom) '26 (%)"
              stroke="#fb7185"
              strokeWidth={2}
              strokeDasharray="4 2"
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

GSRI24HourTrendChart.displayName = 'GSRI24HourTrendChart';
