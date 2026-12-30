import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Clock, Gauge, ShieldCheck, Zap } from 'lucide-react';
import {
  loadLocalWebhookAuditLogs,
  WEBHOOK_AUDIT_UPDATED_EVENT,
  type WebhookAuditLogEntry,
} from '../../services/firestoreWebhookAuditService';

type TimeRangeKey = '15M' | '1H' | '6H' | '24H' | '7D' | 'ALL';

const TIME_RANGES: { key: TimeRangeKey; label: string; ms: number | null }[] = [
  { key: '15M', label: '15m', ms: 15 * 60 * 1000 },
  { key: '1H', label: '1h', ms: 60 * 60 * 1000 },
  { key: '6H', label: '6h', ms: 6 * 60 * 60 * 1000 },
  { key: '24H', label: '24h', ms: 24 * 60 * 60 * 1000 },
  { key: '7D', label: '7d', ms: 7 * 24 * 60 * 60 * 1000 },
  { key: 'ALL', label: 'All', ms: null },
];

function isErrorEntry(entry: WebhookAuditLogEntry): boolean {
  const s = entry.deliveryStatus.toUpperCase();
  return (
    s.startsWith('FAILED') ||
    s.startsWith('BLOCKED') ||
    s === 'INVALID' ||
    entry.httpStatus >= 400
  );
}

export const WebhookSummaryStatsCard: React.FC = () => {
  const [logs, setLogs] = useState<WebhookAuditLogEntry[]>(() => loadLocalWebhookAuditLogs());
  const [range, setRange] = useState<TimeRangeKey>('24H');

  useEffect(() => {
    const sync = () => setLogs(loadLocalWebhookAuditLogs());
    window.addEventListener(WEBHOOK_AUDIT_UPDATED_EVENT, sync);
    const id = window.setInterval(sync, 2500);
    return () => {
      window.removeEventListener(WEBHOOK_AUDIT_UPDATED_EVENT, sync);
      window.clearInterval(id);
    };
  }, []);

  const stats = useMemo(() => {
    const rangeDef = TIME_RANGES.find((r) => r.key === range);
    const cutoffMs = rangeDef?.ms ? Date.now() - rangeDef.ms : 0;

    const scoped = logs.filter((entry) => {
      if (!cutoffMs) return true;
      const t = Date.parse(entry.timestampUtc);
      return Number.isNaN(t) ? true : t >= cutoffMs;
    });

    const latencies = scoped.map((e) => Math.max(0, Number(e.latencyMs) || 0)).sort((a, b) => a - b);
    const avgLatency =
      latencies.length > 0
        ? Math.round(latencies.reduce((acc, v) => acc + v, 0) / latencies.length)
        : 0;
    const minLatency = latencies.length > 0 ? latencies[0] : 0;
    const p95Latency =
      latencies.length > 0
        ? latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95))]
        : 0;

    // Peak throughput measured as max events inside any 1-minute bucket
    const minuteBuckets = new Map<number, number>();
    for (const entry of scoped) {
      const ts = Date.parse(entry.timestampUtc);
      if (Number.isNaN(ts)) continue;
      const bucket = Math.floor(ts / 60000);
      minuteBuckets.set(bucket, (minuteBuckets.get(bucket) ?? 0) + 1);
    }
    let peakPerMin = 0;
    minuteBuckets.forEach((count) => {
      if (count > peakPerMin) peakPerMin = count;
    });

    const errorCount = scoped.filter(isErrorEntry).length;
    const errorRate = scoped.length > 0 ? (errorCount / scoped.length) * 100 : 0;

    const hmacValidCount = scoped.filter((e) => e.hmacVerified).length;
    const hmacRate = scoped.length > 0 ? (hmacValidCount / scoped.length) * 100 : 0;

    const channelCounts = {
      SLACK: scoped.filter((e) => e.destinationKind === 'SLACK').length,
      PAGERDUTY: scoped.filter((e) => e.destinationKind === 'PAGERDUTY').length,
      GENERIC: scoped.filter((e) => e.destinationKind === 'GENERIC').length,
      LOCAL_HMAC: scoped.filter((e) => e.destinationKind === 'LOCAL_HMAC').length,
    };

    return {
      total: scoped.length,
      avgLatency,
      minLatency,
      p95Latency,
      peakPerMin,
      errorCount,
      errorRate,
      hmacValidCount,
      hmacRate,
      channelCounts,
    };
  }, [logs, range]);

  return (
    <section
      data-testid="webhook-summary-stats-card"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 font-mono"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Gauge className="w-4 h-4 text-cyan-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-100">
              Webhook Delivery Summary Statistics
            </h2>
          </div>
          <p className="text-[11px] text-slate-400">
            Average latency, peak per-minute throughput, error rate, and signature verification share for the selected window.
          </p>
        </div>

        <div
          className="flex flex-wrap items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800"
          role="group"
          aria-label="Summary statistics time range"
        >
          {TIME_RANGES.map((item) => {
            const active = range === item.key;
            return (
              <button
                key={item.key}
                type="button"
                data-testid={`stats-range-${item.key.toLowerCase()}`}
                onClick={() => setRange(item.key)}
                className={`relative min-h-[32px] px-2.5 py-1 rounded text-[10px] font-bold transition-colors ${
                  active ? 'text-cyan-100' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="webhook-stats-range-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    className="absolute inset-0 rounded bg-cyan-900/80 border border-cyan-500/70"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[10px] text-slate-400 uppercase">
            <span>Avg Delivery Latency</span>
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div
            data-testid="stats-avg-latency"
            className="text-xl font-bold text-cyan-300 terminal-telemetry-readout"
          >
            {stats.avgLatency} ms
          </div>
          <div className="text-[10px] text-slate-500">
            Min {stats.minLatency} ms • P95 {stats.p95Latency} ms
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[10px] text-slate-400 uppercase">
            <span>Peak Throughput</span>
            <Zap className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div
            data-testid="stats-peak-throughput"
            className="text-xl font-bold text-emerald-300 terminal-telemetry-readout"
          >
            {stats.peakPerMin} / min
          </div>
          <div className="text-[10px] text-slate-500">
            {stats.total} event{stats.total === 1 ? '' : 's'} in selected window
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[10px] text-slate-400 uppercase">
            <span>Error Rate</span>
            <AlertTriangle
              className={`w-3.5 h-3.5 ${stats.errorRate > 5 ? 'text-rose-400' : 'text-amber-400'}`}
            />
          </div>
          <div
            data-testid="stats-error-rate"
            className={`text-xl font-bold terminal-telemetry-readout ${
              stats.errorRate > 5
                ? 'text-rose-300'
                : stats.errorRate > 0
                ? 'text-amber-300'
                : 'text-emerald-300'
            }`}
          >
            {stats.errorRate.toFixed(1)}%
          </div>
          <div className="text-[10px] text-slate-500">
            {stats.errorCount} failed / blocked of {stats.total}
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[10px] text-slate-400 uppercase">
            <span>HMAC Verified Rate</span>
            <ShieldCheck className="w-3.5 h-3.5 text-violet-400" />
          </div>
          <div
            data-testid="stats-hmac-rate"
            className="text-xl font-bold text-violet-300 terminal-telemetry-readout"
          >
            {stats.hmacRate.toFixed(1)}%
          </div>
          <div className="text-[10px] text-slate-500">
            {stats.hmacValidCount} verified proofs
          </div>
        </div>
      </div>

      {/* Compact channel distribution strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400 pt-1">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            Slack: <strong className="text-cyan-300">{stats.channelCounts.SLACK}</strong>
          </span>
          <span>
            PagerDuty: <strong className="text-rose-300">{stats.channelCounts.PAGERDUTY}</strong>
          </span>
          <span>
            Generic HTTPS: <strong className="text-slate-200">{stats.channelCounts.GENERIC}</strong>
          </span>
          <span>
            HMAC Checks: <strong className="text-violet-300">{stats.channelCounts.LOCAL_HMAC}</strong>
          </span>
        </div>
        <span>Window: {TIME_RANGES.find((r) => r.key === range)?.label.toUpperCase()}</span>
      </div>
    </section>
  );
};
