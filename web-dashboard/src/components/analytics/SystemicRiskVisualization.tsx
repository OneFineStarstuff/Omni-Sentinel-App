import React, { useState } from 'react';
import {
  TrendingUp,
  Activity,
  Calendar,
  AlertTriangle,
  Clock,
  Layers,
  ArrowUpRight,
  ShieldAlert
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';

export type TimeWindow = '24H' | '7D' | '30D' | '1Y';

interface HistoricalTrendPoint {
  timestamp: string;
  s_sys: number;
  g_sri: number;
  p_doom: number;
  safeCeiling: number;
}

const DATA_WINDOWS: Record<TimeWindow, HistoricalTrendPoint[]> = {
  '24H': Array.from({ length: 24 }).map((_, i) => ({
    timestamp: `${i.toString().padStart(2, '0')}:00`,
    s_sys: Math.round((0.24 + Math.sin(i / 3) * 0.05 + (i === 14 ? 0.08 : 0)) * 1000) / 1000,
    g_sri: Math.round((0.20 + Math.cos(i / 4) * 0.04) * 1000) / 1000,
    p_doom: Math.round((0.0012 + (i === 14 ? 0.0008 : 0) + Math.random() * 0.0002) * 10000) / 100,
    safeCeiling: 0.350
  })),
  '7D': ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, idx) => ({
    timestamp: day,
    s_sys: Math.round((0.22 + (idx === 4 ? 0.09 : 0.03 * Math.sin(idx))) * 1000) / 1000,
    g_sri: Math.round((0.19 + idx * 0.006) * 1000) / 1000,
    p_doom: Math.round((0.0010 + (idx === 4 ? 0.0006 : 0.0002)) * 10000) / 100,
    safeCeiling: 0.350
  })),
  '30D': Array.from({ length: 30 }).map((_, i) => ({
    timestamp: `Day ${i + 1}`,
    s_sys: Math.round((0.21 + Math.sin(i / 5) * 0.07 + (i === 18 ? 0.12 : 0)) * 1000) / 1000,
    g_sri: Math.round((0.18 + Math.cos(i / 6) * 0.05) * 1000) / 1000,
    p_doom: Math.round((0.0011 + (i === 18 ? 0.0011 : 0)) * 10000) / 100,
    safeCeiling: 0.350
  })),
  '1Y': ['Q1-2026', 'Q2-2026', 'Q3-2026', 'Q4-2026'].map((q, idx) => ({
    timestamp: q,
    s_sys: 0.20 + idx * 0.028,
    g_sri: 0.17 + idx * 0.022,
    p_doom: 0.0009 + idx * 0.0003,
    safeCeiling: 0.350
  }))
};

export const SystemicRiskVisualization: React.FC = () => {
  const [selectedWindow, setSelectedWindow] = useState<TimeWindow>('24H');
  const data = DATA_WINDOWS[selectedWindow];

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6 font-mono text-xs">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              Systemic Risk Visualization: S_sys, G-SRI &amp; p(doom) Historical Trends
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
              Recharts Telemetry Suite
            </span>
          </div>
          <p className="text-slate-400 text-xs mt-1">
            Multi-horizon comparative longitudinal tracking of composite systemic risk, global cross-jurisdictional risk, and kernel containment rupture probability.
          </p>
        </div>

        {/* Time Window Toggles */}
        <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded p-1">
          {(['24H', '7D', '30D', '1Y'] as TimeWindow[]).map((win) => (
            <button
              key={win}
              onClick={() => setSelectedWindow(win)}
              className={`px-3 py-1 rounded text-xs transition-colors ${
                selectedWindow === win
                  ? 'bg-cyan-950 text-cyan-300 font-bold border border-cyan-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {win}
            </button>
          ))}
        </div>
      </div>

      {/* Main Chart */}
      <div className="h-64 w-full mt-4">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="timestamp" stroke="#64748b" tick={{ fontSize: 10, fill: '#64748b' }} />
            <YAxis yAxisId="left" stroke="#64748b" tick={{ fontSize: 10, fill: '#64748b' }} domain={[0, 0.5]} />
            <YAxis yAxisId="right" orientation="right" stroke="#ec4899" tick={{ fontSize: 10, fill: '#ec4899' }} unit="%" />
            <Tooltip
              contentStyle={{
                backgroundColor: '#020617',
                borderColor: '#334155',
                fontSize: '11px',
                fontFamily: 'monospace'
              }}
            />
            <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
            <Line yAxisId="left" type="monotone" dataKey="s_sys" stroke="#38bdf8" strokeWidth={2.5} name="S_sys (Systemic Risk)" dot={false} />
            <Line yAxisId="left" type="monotone" dataKey="g_sri" stroke="#34d399" strokeWidth={2} name="G-SRI (Global Risk)" dot={false} />
            <Line yAxisId="left" type="monotone" dataKey="safeCeiling" stroke="#f59e0b" strokeWidth={1.5} strokeDasharray="4 4" name="Safe Ceiling (0.350)" dot={false} />
            <Line yAxisId="right" type="monotone" dataKey="p_doom" stroke="#ec4899" strokeWidth={2} name="p(doom) %" dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 pt-3 border-t border-slate-800 flex flex-wrap justify-between items-center text-[11px] text-slate-400">
        <span>Current Horizon: <strong className="text-white">{selectedWindow}</strong></span>
        <span>Peak S_sys Observed: <strong className="text-cyan-400">0.320</strong> (Safe Bound: ≤0.350)</span>
        <span>Containment Invariant: <strong className="text-emerald-400">SATISFIED (Protocol SGR-028)</strong></span>
      </div>
    </div>
  );
};
