import React from 'react';
import { Activity, Sliders } from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { DataSourceBadge, type DataSourceKind } from './DataSourceBadge';
import type { GsriChartPoint } from './types';

interface GsriSurveillanceCardProps {
  currentGSRI: number;
  warningThreshold: number;
  criticalThreshold: number;
  chartData: GsriChartPoint[];
  dataSource: DataSourceKind;
  onWarningThresholdChange: (value: number) => void;
  onCriticalThresholdChange: (value: number) => void;
}

export const GsriSurveillanceCard: React.FC<GsriSurveillanceCardProps> = ({
  currentGSRI,
  warningThreshold,
  criticalThreshold,
  chartData,
  dataSource,
  onWarningThresholdChange,
  onCriticalThresholdChange,
}) => {
  const isCritical = currentGSRI >= criticalThreshold;
  const isWarning = !isCritical && currentGSRI >= warningThreshold;

  return (
    <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col space-y-5">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <Activity className="w-4 h-4 text-cyan-400" />
          <h2 className="text-xs font-mono font-bold text-cyan-400 uppercase">
            Global Systemic Risk Index (G-SRI) Telemetry
          </h2>
          <DataSourceBadge source={dataSource} compact />
        </div>
        <span
          className={`text-xs font-mono px-2 py-0.5 rounded font-bold ${
            isCritical
              ? 'bg-red-950 text-red-400 border border-red-800'
              : isWarning
              ? 'bg-amber-950 text-amber-400 border border-amber-800'
              : 'bg-emerald-950 text-emerald-400 border border-emerald-800'
          }`}
        >
          {isCritical ? 'CRITICAL BREACH' : isWarning ? 'WARNING ELEVATED' : 'NOMINAL STABLE'}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-3 font-mono text-center">
        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
          <span className="text-[10px] text-slate-500 uppercase block mb-1">Current G-SRI</span>
          <span
            className={`text-2xl font-bold ${
              isCritical ? 'text-red-400' : isWarning ? 'text-amber-400' : 'text-emerald-400'
            }`}
          >
            {currentGSRI.toFixed(3)}
          </span>
          <span className="text-[10px] text-slate-500 block mt-0.5">Scale: 0.0 - 1.0</span>
        </div>

        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
          <span className="text-[10px] text-slate-500 uppercase block mb-1">Warning Gate</span>
          <span className="text-2xl font-bold text-amber-400">{warningThreshold.toFixed(2)}</span>
          <span className="text-[10px] text-slate-500 block mt-0.5">Elevated Supervision</span>
        </div>

        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
          <span className="text-[10px] text-slate-500 uppercase block mb-1">Critical Gate</span>
          <span className="text-2xl font-bold text-red-400">{criticalThreshold.toFixed(2)}</span>
          <span className="text-[10px] text-slate-500 block mt-0.5">Tier 1 Kill-Switch</span>
        </div>
      </div>

      <div className="bg-slate-950 p-4 rounded-lg border border-slate-800">
        <div className="text-[11px] font-mono text-slate-400 mb-2 flex justify-between items-center">
          <span>G-SRI 60-Minute Trajectory vs Governance Thresholds</span>
          <span className="text-cyan-400 font-bold">Latest: {currentGSRI.toFixed(3)}</span>
        </div>
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="gsriGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor={isCritical ? '#ef4444' : '#06b6d4'}
                    stopOpacity={0.4}
                  />
                  <stop
                    offset="95%"
                    stopColor={isCritical ? '#ef4444' : '#06b6d4'}
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 10 }} />
              <YAxis domain={[0, 1.0]} stroke="#64748b" tick={{ fontSize: 10 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  fontSize: '11px',
                  fontFamily: 'monospace',
                }}
              />
              <ReferenceLine
                y={criticalThreshold}
                stroke="#ef4444"
                strokeDasharray="3 3"
                label={{ value: `CRITICAL (${criticalThreshold.toFixed(2)})`, fill: '#ef4444', fontSize: 10 }}
              />
              <ReferenceLine
                y={warningThreshold}
                stroke="#f59e0b"
                strokeDasharray="3 3"
                label={{ value: `WARN (${warningThreshold.toFixed(2)})`, fill: '#f59e0b', fontSize: 10 }}
              />
              <Area
                type="monotone"
                dataKey="gsri"
                stroke={isCritical ? '#ef4444' : '#06b6d4'}
                fillOpacity={1}
                fill="url(#gsriGrad)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 space-y-3 font-mono text-xs">
        <div className="flex justify-between items-center text-slate-400 flex-wrap gap-2">
          <span className="flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-cyan-400" /> Calibrate Threshold Gates
          </span>
          <div className="flex gap-1.5 text-[10px]">
            <button
              type="button"
              data-testid="gsri-preset-canonical"
              onClick={() => {
                onWarningThresholdChange(0.4);
                onCriticalThresholdChange(0.65);
              }}
              className="px-2.5 py-1 min-h-[34px] rounded bg-slate-900 border border-slate-700 hover:border-cyan-500 text-cyan-300"
            >
              Canonical (0.40/0.65)
            </button>
            <button
              type="button"
              data-testid="gsri-preset-relaxed"
              onClick={() => {
                onWarningThresholdChange(0.75);
                onCriticalThresholdChange(0.85);
              }}
              className="px-2.5 py-1 min-h-[34px] rounded bg-slate-900 border border-slate-700 hover:border-amber-500 text-amber-300"
            >
              Relaxed (0.75/0.85)
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="flex justify-between text-slate-400 text-[11px] mb-1">
              <span>Warning Threshold</span>
              <span className="text-amber-400 font-bold">{warningThreshold.toFixed(2)}</span>
            </div>
            <input
              type="range"
              aria-label="Warning threshold"
              min="0.30"
              max="0.80"
              step="0.01"
              value={warningThreshold}
              onChange={(e) => onWarningThresholdChange(parseFloat(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>
          <div>
            <div className="flex justify-between text-slate-400 text-[11px] mb-1">
              <span>Critical Threshold</span>
              <span className="text-red-400 font-bold">{criticalThreshold.toFixed(2)}</span>
            </div>
            <input
              type="range"
              aria-label="Critical threshold"
              min="0.55"
              max="0.95"
              step="0.01"
              value={criticalThreshold}
              onChange={(e) => onCriticalThresholdChange(parseFloat(e.target.value))}
              className="w-full accent-red-400 cursor-pointer"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
