import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { Activity, Clock, ShieldCheck, AlertTriangle } from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';

export interface DoraIncidentResponseMetric {
  id: string;
  label: string;
  severity: 'MAJOR' | 'SIGNIFICANT' | 'ELEVATED';
  /** Hours from detection to initial ESA notification */
  initialResponseHours: number;
  /** Hours from initial notice to intermediate update */
  intermediateResponseHours: number;
  /** Regulatory threshold for selected stage */
  thresholdInitialHours: number;
  thresholdIntermediateHours: number;
  status: 'COMPLIANT' | 'AT_RISK' | 'BREACH';
}

const DORA_RESPONSE_METRICS: DoraIncidentResponseMetric[] = [
  {
    id: 'INC-041',
    label: 'ZTAI-02 Nonce',
    severity: 'MAJOR',
    initialResponseHours: 3.6,
    intermediateResponseHours: 42.0,
    thresholdInitialHours: 4.0,
    thresholdIntermediateHours: 72.0,
    status: 'AT_RISK',
  },
  {
    id: 'INC-039',
    label: 'WORM Lock Spike',
    severity: 'MAJOR',
    initialResponseHours: 4.9,
    intermediateResponseHours: 51.5,
    thresholdInitialHours: 4.0,
    thresholdIntermediateHours: 72.0,
    status: 'BREACH',
  },
  {
    id: 'INC-036',
    label: 'DRILL-047 Containment',
    severity: 'MAJOR',
    initialResponseHours: 2.7,
    intermediateResponseHours: 64.0,
    thresholdInitialHours: 4.0,
    thresholdIntermediateHours: 72.0,
    status: 'COMPLIANT',
  },
  {
    id: 'INC-032',
    label: 'CTPP Failover',
    severity: 'SIGNIFICANT',
    initialResponseHours: 2.2,
    intermediateResponseHours: 38.5,
    thresholdInitialHours: 4.0,
    thresholdIntermediateHours: 72.0,
    status: 'COMPLIANT',
  },
  {
    id: 'INC-028',
    label: 'RTEE Quote Drift',
    severity: 'ELEVATED',
    initialResponseHours: 1.9,
    intermediateResponseHours: 29.0,
    thresholdInitialHours: 4.0,
    thresholdIntermediateHours: 72.0,
    status: 'COMPLIANT',
  },
];

export const DORAMetricsWidget: React.FC = () => {
  const [stageView, setStageView] = useState<'INITIAL' | 'INTERMEDIATE'>('INITIAL');

  const thresholdHours = stageView === 'INITIAL' ? 4.0 : 72.0;
  const chartData = useMemo(() => {
    return DORA_RESPONSE_METRICS.map((m) => {
      const responseHours =
        stageView === 'INITIAL' ? m.initialResponseHours : m.intermediateResponseHours;
      const pctOfLimit = (responseHours / thresholdHours) * 100;
      return {
        ...m,
        responseHours,
        thresholdHours,
        pctOfLimit: Number(pctOfLimit.toFixed(1)),
      };
    });
  }, [stageView, thresholdHours]);

  const summary = useMemo(() => {
    const avg =
      chartData.reduce((acc, item) => acc + item.responseHours, 0) / chartData.length;
    const withinSla = chartData.filter((d) => d.responseHours <= thresholdHours).length;
    const breached = chartData.length - withinSla;
    return {
      avgHours: avg.toFixed(1),
      withinSla,
      breached,
      compliancePct: ((withinSla / chartData.length) * 100).toFixed(0),
    };
  }, [chartData, thresholdHours]);

  return (
    <div
      data-testid="dora-metrics-widget"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 font-mono"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Activity className="w-4 h-4 text-cyan-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
              DORA Metrics Widget — Incident Response vs. Statutory Thresholds
            </h3>
            <StatusBadge
              status={summary.breached > 0 ? 'AMBER' : 'GREEN'}
              text={`${summary.compliancePct}% WITHIN SLA`}
              size="sm"
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Compares observed ESA reporting latency (hours) against DORA Art. 19 statutory ceilings ({stageView === 'INITIAL' ? '4.0h Initial Notice' : '72.0h Intermediate Report'}).
          </p>
        </div>

        <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-lg p-1 text-[11px] shrink-0">
          <button
            type="button"
            onClick={() => setStageView('INITIAL')}
            className={`px-2.5 py-1 rounded transition-colors ${
              stageView === 'INITIAL'
                ? 'bg-cyan-950 text-cyan-300 border border-cyan-700 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Initial (4h Cap)
          </button>
          <button
            type="button"
            onClick={() => setStageView('INTERMEDIATE')}
            className={`px-2.5 py-1 rounded transition-colors ${
              stageView === 'INTERMEDIATE'
                ? 'bg-indigo-950 text-indigo-300 border border-indigo-700 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Intermediate (72h Cap)
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-3 gap-3 text-xs">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
            <Clock className="w-3 h-3 text-cyan-400" /> Mean Response Time
          </div>
          <div className="text-lg font-bold text-slate-100 mt-1">{summary.avgHours}h</div>
          <div className="text-[10px] text-slate-400">Threshold: {thresholdHours}h</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-emerald-400" /> Within DORA SLA
          </div>
          <div className="text-lg font-bold text-emerald-400 mt-1">
            {summary.withinSla} / {chartData.length}
          </div>
          <div className="text-[10px] text-slate-400">Compliant filings</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
            <AlertTriangle className="w-3 h-3 text-amber-400" /> SLA Exceptions
          </div>
          <div
            className={`text-lg font-bold mt-1 ${
              summary.breached > 0 ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {summary.breached}
          </div>
          <div className="text-[10px] text-slate-400">Delay remediation active</div>
        </div>
      </div>

      {/* Recharts Bar Visualization */}
      <div className="h-60 w-full bg-slate-950 border border-slate-800 rounded-xl p-3">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 16, right: 20, left: -12, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis
              dataKey="label"
              tick={{ fill: '#94a3b8', fontSize: 10 }}
              axisLine={{ stroke: '#334155' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: '#94a3b8', fontSize: 10 }}
              axisLine={{ stroke: '#334155' }}
              tickLine={false}
              unit="h"
              domain={[0, stageView === 'INITIAL' ? 6 : 84]}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#020617',
                borderColor: '#334155',
                borderRadius: '8px',
                fontSize: '11px',
                color: '#e2e8f0',
              }}
              formatter={(value: unknown) => [`${value} hours`, 'Response Latency']}
            />
            <ReferenceLine
              y={thresholdHours}
              stroke="#f59e0b"
              strokeDasharray="4 4"
              strokeWidth={2}
              label={{
                value: `DORA Max (${thresholdHours}h)`,
                fill: '#fbbf24',
                fontSize: 10,
                position: 'insideTopRight',
              }}
            />
            <Bar dataKey="responseHours" radius={[5, 5, 0, 0]} maxBarSize={42}>
              {chartData.map((entry) => {
                const color =
                  entry.responseHours > thresholdHours
                    ? '#f43f5e'
                    : entry.responseHours >= thresholdHours * 0.8
                    ? '#f59e0b'
                    : '#10b981';
                return <Cell key={entry.id} fill={color} />;
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
