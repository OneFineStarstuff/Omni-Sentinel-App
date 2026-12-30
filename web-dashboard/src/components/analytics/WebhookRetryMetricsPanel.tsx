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
import { Activity, RotateCcw } from 'lucide-react';
import {
  loadLocalWebhookAuditLogs,
  WEBHOOK_AUDIT_UPDATED_EVENT,
  type WebhookAuditLogEntry,
} from '../../services/firestoreWebhookAuditService';
import type { WebhookRetryItem } from '../../hooks/useWebhookRetryQueue';
import { StatusBadge } from '../ui/StatusBadge';

export const RETRY_QUEUE_SNAPSHOT_KEY = 'omni_sentinel_retry_queue_snapshot_v1';
export const RETRY_QUEUE_UPDATED_EVENT = 'omni-sentinel:retry-queue-updated';

interface RetryQueueSnapshot {
  updatedAtUtc: string;
  items: WebhookRetryItem[];
}

function loadRetrySnapshot(): RetryQueueSnapshot {
  if (typeof localStorage === 'undefined') return { updatedAtUtc: '', items: [] };
  try {
    const raw = localStorage.getItem(RETRY_QUEUE_SNAPSHOT_KEY);
    if (!raw) return { updatedAtUtc: '', items: [] };
    const parsed = JSON.parse(raw) as RetryQueueSnapshot;
    return Array.isArray(parsed?.items) ? parsed : { updatedAtUtc: '', items: [] };
  } catch {
    return { updatedAtUtc: '', items: [] };
  }
}

export const WebhookRetryMetricsPanel: React.FC = () => {
  const [snapshot, setSnapshot] = useState<RetryQueueSnapshot>(() => loadRetrySnapshot());
  const [logs, setLogs] = useState<WebhookAuditLogEntry[]>(() => loadLocalWebhookAuditLogs());

  useEffect(() => {
    const syncQueue = () => setSnapshot(loadRetrySnapshot());
    const syncLogs = () => setLogs(loadLocalWebhookAuditLogs());
    window.addEventListener(RETRY_QUEUE_UPDATED_EVENT, syncQueue);
    window.addEventListener(WEBHOOK_AUDIT_UPDATED_EVENT, syncLogs);
    const id = window.setInterval(() => {
      syncQueue();
      syncLogs();
    }, 1500);
    return () => {
      window.removeEventListener(RETRY_QUEUE_UPDATED_EVENT, syncQueue);
      window.removeEventListener(WEBHOOK_AUDIT_UPDATED_EVENT, syncLogs);
      window.clearInterval(id);
    };
  }, []);

  const metrics = useMemo(() => {
    const items = snapshot.items;
    const activeCount = items.filter((i) => i.status === 'WAITING' || i.status === 'RETRYING').length;
    const succeededCount = items.filter((i) => i.status === 'SUCCEEDED').length;
    const exhaustedCount = items.filter((i) => i.status === 'EXHAUSTED').length;
    const skippedCount = items.filter((i) => i.status === 'SKIPPED_BLOCKED').length;
    const finished = succeededCount + exhaustedCount;
    const queueSuccessRate = finished > 0 ? (succeededCount / finished) * 100 : 100;

    const backoffSamples = items
      .map((i) => i.lastBackoffMs ?? 0)
      .filter((v) => v > 0);
    const avgQueueBackoffMs =
      backoffSamples.length > 0
        ? Math.round(backoffSamples.reduce((acc, v) => acc + v, 0) / backoffSamples.length)
        : 0;

    // Also pull retry attempt rows from the audit history for trend chart
    const retryLogs = logs
      .filter((l) => l.deliveryId.includes('-R') || l.nonce.startsWith('retry-'))
      .reverse()
      .slice(-24);

    let okRunning = 0;
    const chartData = retryLogs.map((entry, idx) => {
      const ok =
        entry.deliveryStatus.toUpperCase().startsWith('DELIVERED') ||
        (entry.httpStatus >= 200 && entry.httpStatus < 300);
      if (ok) okRunning += 1;
      return {
        label: `#${idx + 1} (${entry.deliveryId.slice(-5)})`,
        execLatencyMs: Math.max(0, Math.round(entry.latencyMs || 0)),
        successRatePct: Math.round((okRunning / (idx + 1)) * 1000) / 10,
      };
    });

    const avgExecLatencyMs =
      retryLogs.length > 0
        ? Math.round(retryLogs.reduce((acc, l) => acc + (l.latencyMs || 0), 0) / retryLogs.length)
        : 0;

    const overallRetrySuccessRate =
      retryLogs.length > 0
        ? Math.round((okRunning / retryLogs.length) * 1000) / 10
        : queueSuccessRate;

    return {
      totalItems: items.length,
      activeCount,
      succeededCount,
      exhaustedCount,
      skippedCount,
      avgQueueBackoffMs,
      avgExecLatencyMs,
      retryAttemptCount: retryLogs.length,
      overallRetrySuccessRate,
      chartData,
    };
  }, [snapshot, logs]);

  return (
    <section
      data-testid="webhook-retry-metrics-panel"
      className="bg-slate-900 border border-amber-800/50 rounded-xl p-5 space-y-4 font-mono text-xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <RotateCcw className={`w-4 h-4 text-amber-400 ${metrics.activeCount > 0 ? 'animate-spin' : ''}`} />
            <h2 className="text-xs font-bold uppercase tracking-wider text-amber-200">
              Exponential Backoff Retry Success &amp; Queue Latency Metrics
            </h2>
            <StatusBadge
              status={
                metrics.exhaustedCount > 0
                  ? 'CRITICAL'
                  : metrics.activeCount > 0
                  ? 'WARNING'
                  : 'COMPLIANT'
              }
              text={metrics.activeCount > 0 ? `${metrics.activeCount} IN QUEUE` : 'QUEUE CLEAR'}
              size="sm"
            />
          </div>
          <p className="text-[11px] text-slate-400">
            Tracks retry resolution rates, backoff wait latency, and attempt execution latency across Slack, PagerDuty, and HTTPS retries.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-0.5">
          <span className="text-[10px] text-slate-500 uppercase block">Retry Success Rate</span>
          <strong
            data-testid="retry-metrics-success-rate"
            className={`text-xl font-bold ${
              metrics.overallRetrySuccessRate >= 80
                ? 'text-emerald-300'
                : metrics.overallRetrySuccessRate >= 50
                ? 'text-amber-300'
                : 'text-rose-300'
            }`}
          >
            {metrics.overallRetrySuccessRate.toFixed(1)}%
          </strong>
          <span className="text-[10px] text-slate-500 block">
            {metrics.succeededCount} recovered • {metrics.exhaustedCount} exhausted
          </span>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-0.5">
          <span className="text-[10px] text-slate-500 uppercase block">Avg Queue Backoff</span>
          <strong data-testid="retry-metrics-queue-latency" className="text-xl font-bold text-amber-300">
            {metrics.avgQueueBackoffMs} ms
          </strong>
          <span className="text-[10px] text-slate-500 block">
            Mean scheduled delay before retry
          </span>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-0.5">
          <span className="text-[10px] text-slate-500 uppercase block">Avg Attempt Latency</span>
          <strong className="text-xl font-bold text-cyan-300">
            {metrics.avgExecLatencyMs} ms
          </strong>
          <span className="text-[10px] text-slate-500 block">
            {metrics.retryAttemptCount} audited retry attempt{metrics.retryAttemptCount === 1 ? '' : 's'}
          </span>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-0.5">
          <span className="text-[10px] text-slate-500 uppercase block">Active / Policy Skipped</span>
          <strong className="text-xl font-bold text-slate-100">
            {metrics.activeCount} / {metrics.skippedCount}
          </strong>
          <span className="text-[10px] text-slate-500 block">
            {metrics.totalItems} total tracked items
          </span>
        </div>
      </div>

      {metrics.chartData.length === 0 ? (
        <div className="h-44 rounded-lg border border-slate-800 bg-slate-950/60 flex flex-col items-center justify-center gap-2 text-[11px] text-slate-400 p-4 text-center">
          <Activity className="w-5 h-5 text-slate-600" />
          <p>
            No retry attempts logged yet. Click <strong className="text-amber-300">Test Slack 503</strong> or <strong className="text-rose-300">Test PD 503</strong> in the Retry Queue above to plot backoff recovery latency and success trends.
          </p>
        </div>
      ) : (
        <div className="h-52 w-full bg-slate-950/60 border border-slate-800 rounded-lg p-2">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={metrics.chartData} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 9 }} stroke="#334155" />
              <YAxis yAxisId="left" tick={{ fill: '#22d3ee', fontSize: 9 }} stroke="#0891b2" />
              <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fill: '#34d399', fontSize: 9 }} stroke="#059669" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#020617',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  fontSize: '10px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '10px' }} />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="execLatencyMs"
                name="Retry Latency (ms)"
                stroke="#22d3ee"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="successRatePct"
                name="Success Rate (%)"
                stroke="#34d399"
                strokeWidth={2}
                strokeDasharray="4 3"
                dot={{ r: 2.5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};
