import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine
} from 'recharts';
import {
  Activity,
  TrendingUp,
  AlertTriangle,
  Calendar,
  Layers,
  Info,
  CheckCircle2,
  Download
} from 'lucide-react';

export interface DayRiskSnapshot {
  dayIndex: number;
  dayLabel: string;
  date: string;
  g_sri: number;      // e.g. 0.0142
  p_doom: number;     // in percentage, e.g. 0.041 for 0.041%
  s_sys: number;      // e.g. 0.082
  c_sri: number;      // e.g. 0.999
  eventNote?: string;
}

// Generate realistic, calibrated 30-day historical telemetry
const generate30DayRiskHistory = (): DayRiskSnapshot[] => {
  const snapshots: DayRiskSnapshot[] = [];
  const baseTime = new Date('2026-09-26T09:00:00Z').getTime();

  let currentGSRI = 0.015;
  let currentPDoom = 0.038; // 0.038%

  for (let i = 30; i >= 0; i--) {
    const timestamp = new Date(baseTime - i * 24 * 60 * 60 * 1000);
    const dateStr = timestamp.toISOString().substring(0, 10);
    const dayLabel = i === 0 ? 'Today' : `T-${i}d`;

    // Normal random-walk fluctuations
    currentGSRI += (Math.random() - 0.48) * 0.003;
    currentPDoom += (Math.random() - 0.48) * 0.004;

    // Controlled realistic bounds
    if (currentGSRI < 0.008) currentGSRI = 0.008;
    if (currentGSRI > 0.040) currentGSRI = 0.038;
    if (currentPDoom < 0.015) currentPDoom = 0.018;
    if (currentPDoom > 0.120) currentPDoom = 0.110;

    let eventNote: string | undefined = undefined;

    // Inject known historical stress drill at Day T-15
    if (i === 15) {
      currentGSRI = 0.034;
      currentPDoom = 0.098; // Anomaly spike
      eventNote = 'SDT Panel 14 Chaos Injection Drill';
    } else if (i === 8) {
      currentGSRI = 0.026;
      currentPDoom = 0.062;
      eventNote = 'StaR-MoE Routing Rebalance';
    } else if (i === 1) {
      currentGSRI = 0.014;
      currentPDoom = 0.041;
      eventNote = 'GIEN-ZTAI-02 Patch Sealed';
    }

    snapshots.push({
      dayIndex: -i,
      dayLabel,
      date: dateStr,
      g_sri: +currentGSRI.toFixed(4),
      p_doom: +currentPDoom.toFixed(3),
      s_sys: +(currentGSRI * 4.2 + 0.02).toFixed(3),
      c_sri: +(1.0 - currentGSRI * 0.15).toFixed(4),
      eventNote
    });
  }

  return snapshots;
};

export const HistoricalRiskTrendChart: React.FC = () => {
  const [data] = useState<DayRiskSnapshot[]>(generate30DayRiskHistory());
  const [rangeFilter, setRangeFilter] = useState<'7d' | '14d' | '30d'>('30d');
  const [showGSRI, setShowGSRI] = useState(true);
  const [showPDoom, setShowPDoom] = useState(true);

  // Filtered dataset
  const filteredData = useMemo(() => {
    if (rangeFilter === '7d') return data.slice(-8);
    if (rangeFilter === '14d') return data.slice(-15);
    return data;
  }, [data, rangeFilter]);

  // Summary statistics
  const stats = useMemo(() => {
    const gValues = filteredData.map(d => d.g_sri);
    const pValues = filteredData.map(d => d.p_doom);

    const maxPDoom = Math.max(...pValues);
    const avgGSRI = gValues.reduce((a, b) => a + b, 0) / gValues.length;
    const currentGSRI = filteredData[filteredData.length - 1]?.g_sri || 0;
    const currentPDoom = filteredData[filteredData.length - 1]?.p_doom || 0;

    return {
      currentGSRI: currentGSRI.toFixed(4),
      currentPDoom: currentPDoom.toFixed(3),
      avgGSRI: avgGSRI.toFixed(4),
      maxPDoom: maxPDoom.toFixed(3)
    };
  }, [filteredData]);

  // Export CSV
  const handleExportCSV = () => {
    const headers = ['Day', 'Date', 'G_SRI', 'P_Doom_Percent', 'S_SYS', 'C_SRI', 'EventNote'];
    const rows = filteredData.map(d => [
      d.dayLabel,
      d.date,
      d.g_sri,
      `${d.p_doom}%`,
      d.s_sys,
      d.c_sri,
      `"${d.eventNote || ''}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `GIEN-Historical-GSRI-PDoom-30D-${new Date().toISOString().substring(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 transition-all duration-300 hover:border-slate-700 space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-100 font-mono flex items-center gap-2">
            <Activity className="w-4 h-4 text-cyan-400" />
            HISTORICAL G-SRI & P(DOOM) 30-DAY MULTI-LINE RISK TREND
          </h2>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Dual-axis continuous time series tracking Generalized Systemic Risk Indicator (G-SRI) and Existential Catastrophe Probability (p(doom)_kernel).
          </p>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Time Range Selector */}
          <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800 text-[11px] font-mono">
            {(['7d', '14d', '30d'] as const).map(tf => (
              <button
                key={tf}
                onClick={() => setRangeFilter(tf)}
                className={`px-2.5 py-1 rounded transition-colors ${
                  rangeFilter === tf
                    ? 'bg-cyan-900/60 text-cyan-300 border border-cyan-700/60 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tf === '7d' ? '7 Days' : tf === '14d' ? '14 Days' : '30 Days'}
              </button>
            ))}
          </div>

          {/* Export CSV */}
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded text-xs font-mono transition-colors"
            title="Export 30-day G-SRI and p(doom) series as CSV"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Micro Stat Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
          <div className="text-[10px] text-slate-500 uppercase">Current G-SRI</div>
          <div className="text-base font-bold text-cyan-400 mt-0.5">{stats.currentGSRI}</div>
          <div className="text-[10px] text-slate-500">Threshold: &le; 0.400</div>
        </div>

        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
          <div className="text-[10px] text-slate-500 uppercase">Current p(doom)</div>
          <div className="text-base font-bold text-rose-400 mt-0.5">{stats.currentPDoom}%</div>
          <div className="text-[10px] text-slate-500">Cap: &le; 0.100%</div>
        </div>

        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
          <div className="text-[10px] text-slate-500 uppercase">30-Day Mean G-SRI</div>
          <div className="text-base font-bold text-slate-200 mt-0.5">{stats.avgGSRI}</div>
          <div className="text-[10px] text-emerald-400">Stable Baseline</div>
        </div>

        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
          <div className="text-[10px] text-slate-500 uppercase">Peak Observed p(doom)</div>
          <div className="text-base font-bold text-amber-400 mt-0.5">{stats.maxPDoom}%</div>
          <div className="text-[10px] text-slate-500">T-15d Drill Surge</div>
        </div>
      </div>

      {/* Series Visibility Toggles */}
      <div className="flex items-center justify-between text-xs font-mono pt-1">
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showGSRI}
              onChange={(e) => setShowGSRI(e.target.checked)}
              className="accent-cyan-500 w-3.5 h-3.5 rounded"
            />
            <span className="flex items-center gap-1.5 text-cyan-400 font-semibold">
              <span className="w-3 h-0.5 bg-cyan-400 inline-block" />
              G-SRI Index (Left Axis)
            </span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showPDoom}
              onChange={(e) => setShowPDoom(e.target.checked)}
              className="accent-rose-500 w-3.5 h-3.5 rounded"
            />
            <span className="flex items-center gap-1.5 text-rose-400 font-semibold">
              <span className="w-3 h-0.5 bg-rose-400 inline-block" />
              p(doom) % (Right Axis)
            </span>
          </label>
        </div>

        <div className="text-[11px] text-slate-500 hidden md:block">
          Dual-Axis Scale Calibration // Continuous Sampling
        </div>
      </div>

      {/* Recharts Multi-Line Container */}
      <div className="h-72 w-full pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={filteredData} margin={{ top: 15, right: 25, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            
            <XAxis
              dataKey="dayLabel"
              stroke="#64748b"
              fontSize={11}
              fontFamily="monospace"
              tickLine={false}
            />

            {/* Left Y-Axis for G-SRI */}
            <YAxis
              yAxisId="left"
              domain={[0, 0.05]}
              stroke="#06b6d4"
              fontSize={10}
              fontFamily="monospace"
              tickFormatter={(v) => v.toFixed(3)}
              label={{ value: 'G-SRI Index', angle: -90, position: 'insideLeft', fill: '#06b6d4', fontSize: 10, fontFamily: 'monospace' }}
            />

            {/* Right Y-Axis for p(doom) % */}
            <YAxis
              yAxisId="right"
              orientation="right"
              domain={[0, 0.15]}
              stroke="#f43f5e"
              fontSize={10}
              fontFamily="monospace"
              tickFormatter={(v) => `${v.toFixed(2)}%`}
              label={{ value: 'p(doom) %', angle: 90, position: 'insideRight', fill: '#f43f5e', fontSize: 10, fontFamily: 'monospace' }}
            />

            {/* Statutory Ceiling Reference Line */}
            <ReferenceLine
              yAxisId="right"
              y={0.10}
              stroke="#f59e0b"
              strokeDasharray="4 4"
              label={{ value: 'p(doom) Advisory Ceiling (0.10%)', fill: '#f59e0b', fontSize: 10, position: 'top', fontFamily: 'monospace' }}
            />

            {/* Interactive Tooltip */}
            <Tooltip
              content={({ active, payload, label }) => {
                if (active && payload && payload.length) {
                  const item = payload[0].payload as DayRiskSnapshot;
                  return (
                    <div className="bg-slate-950 border border-slate-700 p-3 rounded-lg shadow-xl font-mono text-xs space-y-1.5">
                      <div className="text-slate-400 flex items-center justify-between gap-4 border-b border-slate-800 pb-1 font-bold">
                        <span>{label} ({item.date})</span>
                        <span className="text-[10px] text-emerald-400">NOMINAL</span>
                      </div>
                      <div className="flex justify-between gap-4 text-cyan-400">
                        <span>G-SRI Index:</span>
                        <span className="font-bold">{item.g_sri.toFixed(4)}</span>
                      </div>
                      <div className="flex justify-between gap-4 text-rose-400">
                        <span>p(doom) Prob:</span>
                        <span className="font-bold">{item.p_doom.toFixed(3)}%</span>
                      </div>
                      <div className="flex justify-between gap-4 text-slate-400 text-[10px]">
                        <span>Systemic S_sys:</span>
                        <span>{item.s_sys}</span>
                      </div>
                      {item.eventNote && (
                        <div className="pt-1 border-t border-slate-800 text-amber-300 text-[10px]">
                          ⚡ {item.eventNote}
                        </div>
                      )}
                    </div>
                  );
                }
                return null;
              }}
            />

            {/* G-SRI Line */}
            {showGSRI && (
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="g_sri"
                name="G-SRI Index"
                stroke="#06b6d4"
                strokeWidth={2.5}
                dot={{ r: 2, fill: '#06b6d4' }}
                activeDot={{ r: 6, fill: '#22d3ee', stroke: '#0891b2', strokeWidth: 2 }}
                animationDuration={1000}
              />
            )}

            {/* p(doom) Line */}
            {showPDoom && (
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="p_doom"
                name="p(doom) %"
                stroke="#f43f5e"
                strokeWidth={2.5}
                dot={{ r: 2, fill: '#f43f5e' }}
                activeDot={{ r: 6, fill: '#fb7185', stroke: '#e11d48', strokeWidth: 2 }}
                animationDuration={1000}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
