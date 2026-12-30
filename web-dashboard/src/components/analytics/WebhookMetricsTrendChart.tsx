import React, { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, TrendingUp } from 'lucide-react';
import {
  loadLocalWebhookAuditLogs,
  WEBHOOK_AUDIT_UPDATED_EVENT,
  type WebhookAuditLogEntry,
} from '../../services/firestoreWebhookAuditService';

interface ChartPoint {
  label: string;
  latencyMs: number;
  successRate: number;
  status: string;
  destination: string;
}

function isSuccessEntry(entry: WebhookAuditLogEntry): boolean {
  const s = entry.deliveryStatus.toUpperCase();
  return (
    s.startsWith('DELIVERED') ||
    s.startsWith('SPOOLED') ||
    s === 'VALID' ||
    (entry.httpStatus >= 200 && entry.httpStatus < 300)
  );
}

export const WebhookMetricsTrendChart: React.FC = () => {
  const [logs, setLogs] = useState<WebhookAuditLogEntry[]>(() => loadLocalWebhookAuditLogs());

  useEffect(() => {
    const sync = () => setLogs(loadLocalWebhookAuditLogs());
    window.addEventListener(WEBHOOK_AUDIT_UPDATED_EVENT, sync);
    const id = window.setInterval(sync, 2500);
    return () => {
      window.removeEventListener(WEBHOOK_AUDIT_UPDATED_EVENT, sync);
      window.clearInterval(id);
    };
  }, []);

  const { chartPoints, avgLatency, p95Latency, overallSuccessRate } = useMemo(() => {
    const ordered = [...logs].reverse().slice(-30);
    let successCount = 0;
    const points: ChartPoint[] = ordered.map((entry, idx) => {
      if (isSuccessEntry(entry)) successCount += 1;
      const rollingRate = Math.round((successCount / (idx + 1)) * 1000) / 10;
      const timeLabel = entry.timestampUtc
        ? entry.timestampUtc.slice(11, 19)
        : `#${idx + 1}`;
      return {
        label: timeLabel,
        latencyMs: Math.max(0, Math.round(entry.latencyMs || 0)),
        successRate: rollingRate,
        status: entry.deliveryStatus,
        destination: entry.destinationKind,
      };
    });

    const latencies = ordered.map((e) => Math.max(0, e.latencyMs || 0)).sort((a, b) => a - b);
    const avg =
      latencies.length > 0
        ? Math.round(latencies.reduce((acc, v) => acc + v, 0) / latencies.length)
        : 0;
    const p95Idx = latencies.length > 0 ? Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95)) : 0;
    const p95 = latencies.length > 0 ? Math.round(latencies[p95Idx]) : 0;
    const rate =
      ordered.length > 0 ? Math.round((successCount / ordered.length) * 1000) / 10 : 0;

    return {
      chartPoints: points,
      avgLatency: avg,
      p95Latency: p95,
      overallSuccessRate: rate,
    };
  }, [logs]);

  return (
    <section
      data-testid="webhook-metrics-trend-chart"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 font-mono"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-100">
              Webhook Delivery Latency &amp; Success Rate Over Time
            </h2>
            <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-[10px] text-cyan-300">
              RECHARTS DUAL-AXIS ({chartPoints.length} samples)
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Tracks per-delivery latency (ms) and cumulative rolling success rate (%) across recorded webhook dispatches, batch checks, and retry attempts.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 text-[11px]">
          <div className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5">
            <span className="text-[9px] text-slate-500 block uppercase">Avg Latency</span>
            <strong className="text-cyan-300">{avgLatency} ms</strong>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5">
            <span className="text-[9px] text-slate-500 block uppercase">P95 Latency</span>
            <strong className="text-amber-300">{p95Latency} ms</strong>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5">
            <span className="text-[9px] text-slate-500 block uppercase">Success Rate</span>
            <strong className={overallSuccessRate >= 90 ? 'text-emerald-300' : 'text-rose-300'}>
              {overallSuccessRate.toFixed(1)}%
            </strong>
          </div>
        </div>
      </div>

      {chartPoints.length === 0 ? (
        <div className="h-56 rounded-lg border border-slate-800 bg-slate-950/60 flex flex-col items-center justify-center gap-2 text-xs text-slate-400 p-4 text-center">
          <Activity className="w-6 h-6 text-slate-600" />
          <p>
            No webhook delivery telemetry recorded yet. Dispatch a test webhook, batch check, or simulated retry above to populate latency and success-rate trends.
          </p>
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartPoints} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey="label"
                tick={{ fill: '#94a3b8', fontSize: 10 }}
                stroke="#334155"
              />
              <YAxis
                yAxisId="left"
                tick={{ fill: '#22d3ee', fontSize: 10 }}
                stroke="#0891b2"
                label={{
                  value: 'Latency (ms)',
                  angle: -90,
                  position: 'insideLeft',
                  fill: '#22d3ee',
                  fontSize: 10,
                }}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                domain={[0, 100]}
                tick={{ fill: '#34d399', fontSize: 10 }}
                stroke="#059669"
                label={{
                  value: 'Success (%)',
                  angle: 90,
                  position: 'insideRight',
                  fill: '#34d399',
                  fontSize: 10,
                }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#020617',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  fontSize: '11px',
                  color: '#e2e8f0',
                }}
                formatter={(value: unknown, name: unknown) => {
                  const num = Number(value ?? 0);
                  if (name === 'Latency (ms)') return [`${num} ms`, 'Latency'];
                  return [`${num.toFixed(1)}%`, 'Success Rate'];
                }}
                labelFormatter={(label: unknown, payload: ReadonlyArray<{ payload?: ChartPoint }>) => {
                  const pt = payload?.[0]?.payload;
                  return pt ? `${String(label)} • ${pt.destination} (${pt.status})` : String(label);
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', color: '#cbd5e1' }} />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="latencyMs"
                name="Latency (ms)"
                stroke="#22d3ee"
                strokeWidth={2}
                dot={{ r: 3, fill: '#22d3ee' }}
                activeDot={{ r: 5 }}
                isAnimationActive={true}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="successRate"
                name="Success Rate (%)"
                stroke="#34d399"
                strokeWidth={2}
                strokeDasharray="5 3"
                dot={{ r: 2.5, fill: '#34d399' }}
                activeDot={{ r: 5 }}
                isAnimationActive={true}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};
