import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Activity, AlertTriangle, Clock, ShieldCheck, Zap } from 'lucide-react';
import {
  loadLocalWebhookAuditLogs,
  WEBHOOK_AUDIT_UPDATED_EVENT,
  type WebhookAuditLogEntry,
} from '../../services/firestoreWebhookAuditService';

interface RollingTickerProps {
  valueKey: string;
  label: string;
  colorClass: string;
  testId: string;
}

const RollingTicker: React.FC<RollingTickerProps> = ({ valueKey, label, colorClass, testId }) => (
  <div className="relative h-8 overflow-hidden flex items-center" data-testid={testId}>
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={valueKey}
        initial={{ y: 16, opacity: 0, filter: 'blur(2px)' }}
        animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
        exit={{ y: -16, opacity: 0, filter: 'blur(2px)' }}
        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
        className={`text-xl font-bold tracking-tight tabular-nums ${colorClass}`}
      >
        {label}
      </motion.span>
    </AnimatePresence>
  </div>
);

export const WebhookThroughputMetricCards: React.FC = () => {
  const [logs, setLogs] = useState<WebhookAuditLogEntry[]>(() => loadLocalWebhookAuditLogs());
  const [pulseTick, setPulseTick] = useState(0);

  useEffect(() => {
    const sync = () => {
      setLogs(loadLocalWebhookAuditLogs());
      setPulseTick((t) => t + 1);
    };
    window.addEventListener(WEBHOOK_AUDIT_UPDATED_EVENT, sync);
    const id = window.setInterval(sync, 2500);
    return () => {
      window.removeEventListener(WEBHOOK_AUDIT_UPDATED_EVENT, sync);
      window.clearInterval(id);
    };
  }, []);

  const stats = useMemo(() => {
    const now = Date.now();
    const last5m = logs.filter((e) => {
      const ts = Date.parse(e.timestampUtc);
      return Number.isNaN(ts) ? false : now - ts <= 5 * 60 * 1000;
    });
    const throughputPerMin = Number((last5m.length / 5).toFixed(1));

    const minuteBuckets = new Map<number, number>();
    for (const e of logs) {
      const ts = Date.parse(e.timestampUtc);
      if (Number.isNaN(ts)) continue;
      const b = Math.floor(ts / 60000);
      minuteBuckets.set(b, (minuteBuckets.get(b) ?? 0) + 1);
    }
    let peakPerMin = 0;
    minuteBuckets.forEach((c) => {
      if (c > peakPerMin) peakPerMin = c;
    });

    const latencies = logs.map((e) => Math.max(0, Number(e.latencyMs) || 0));
    const avgLatency =
      latencies.length > 0
        ? Math.round(latencies.reduce((acc, v) => acc + v, 0) / latencies.length)
        : 0;

    const failedCount = logs.filter((e) => {
      const s = e.deliveryStatus.toUpperCase();
      return s.startsWith('FAILED') || s.startsWith('BLOCKED') || s.startsWith('RATE_LIMITED') || e.httpStatus >= 400;
    }).length;
    const errorRate = logs.length > 0 ? (failedCount / logs.length) * 100 : 0;

    const hmacValidCount = logs.filter((e) => e.hmacVerified).length;
    const hmacRate = logs.length > 0 ? (hmacValidCount / logs.length) * 100 : 0;

    const recentBars = Array.from({ length: 12 }, (_, idx) => {
      const bucket = Math.floor(now / 60000) - (11 - idx);
      return minuteBuckets.get(bucket) ?? 0;
    });
    const barMax = Math.max(1, ...recentBars);

    return {
      total: logs.length,
      throughputPerMin,
      peakPerMin,
      avgLatency,
      errorRate,
      failedCount,
      hmacRate,
      hmacValidCount,
      recentBars,
      barMax,
    };
  }, [logs]);

  return (
    <MotionConfig reducedMotion="user">
      <section
        data-testid="webhook-throughput-metric-cards"
        className="space-y-2 font-mono"
      >
        <div className="flex items-center justify-between text-[10px] text-slate-400 px-1">
          <div className="flex items-center gap-2 uppercase tracking-wider font-bold text-cyan-300">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
            <span>Live Webhook Throughput Ticker</span>
          </div>
          <span className="tabular-nums text-slate-500">
            Sync pulse #{pulseTick} • {stats.total} audited events
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {/* Card 1: Live Events / Min */}
          <div className="relative overflow-hidden bg-slate-900 border border-cyan-500/40 rounded-xl p-4 animate-neon-pulse-cyan">
            <div className="flex items-center justify-between text-[10px] uppercase text-cyan-300/90">
              <span>Live Throughput</span>
              <Activity className="w-3.5 h-3.5 text-cyan-400" />
            </div>
            <RollingTicker
              valueKey={`tp-${stats.throughputPerMin}`}
              label={`${stats.throughputPerMin.toFixed(1)} / min`}
              colorClass="text-cyan-200"
              testId="ticker-live-throughput"
            />
            <div className="flex items-end gap-1 h-4 mt-2" aria-hidden="true">
              {stats.recentBars.map((count, idx) => (
                <motion.div
                  key={idx}
                  initial={false}
                  animate={{ height: `${Math.max(15, (count / stats.barMax) * 100)}%` }}
                  transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                  className="flex-1 rounded-sm bg-cyan-400/60"
                />
              ))}
            </div>
          </div>

          {/* Card 2: Peak Burst Throughput */}
          <div className="relative overflow-hidden bg-slate-900 border border-emerald-500/40 rounded-xl p-4 animate-neon-pulse-emerald">
            <div className="flex items-center justify-between text-[10px] uppercase text-emerald-300/90">
              <span>Peak Burst Rate</span>
              <Zap className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <RollingTicker
              valueKey={`pk-${stats.peakPerMin}`}
              label={`${stats.peakPerMin} / min`}
              colorClass="text-emerald-200"
              testId="ticker-peak-burst"
            />
            <div className="text-[10px] text-slate-400 mt-2 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
              <span>1-minute rolling bucket peak</span>
            </div>
          </div>

          {/* Card 3: Avg Latency */}
          <div className="relative overflow-hidden bg-slate-900 border border-violet-500/40 rounded-xl p-4 animate-neon-pulse-violet">
            <div className="flex items-center justify-between text-[10px] uppercase text-violet-300/90">
              <span>Avg Dispatch Latency</span>
              <Clock className="w-3.5 h-3.5 text-violet-400" />
            </div>
            <RollingTicker
              valueKey={`lat-${stats.avgLatency}`}
              label={`${stats.avgLatency} ms`}
              colorClass="text-violet-200"
              testId="ticker-avg-latency"
            />
            <div className="text-[10px] text-slate-400 mt-2">
              HMAC verified share: <strong className="text-violet-300">{stats.hmacRate.toFixed(1)}%</strong> ({stats.hmacValidCount})
            </div>
          </div>

          {/* Card 4: Error / Throttle Rate */}
          <div
            className={`relative overflow-hidden bg-slate-900 rounded-xl p-4 border ${
              stats.errorRate > 5
                ? 'border-rose-500/50 animate-risk-glow'
                : 'border-slate-700/80'
            }`}
          >
            <div className="flex items-center justify-between text-[10px] uppercase text-slate-300">
              <span>Error &amp; 429 Rate</span>
              {stats.errorRate > 5 ? (
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              )}
            </div>
            <RollingTicker
              valueKey={`err-${stats.errorRate.toFixed(1)}`}
              label={`${stats.errorRate.toFixed(1)}%`}
              colorClass={
                stats.errorRate > 5
                  ? 'text-rose-300'
                  : stats.errorRate > 0
                  ? 'text-amber-300'
                  : 'text-emerald-300'
              }
              testId="ticker-error-rate"
            />
            <div className="text-[10px] text-slate-400 mt-2">
              {stats.failedCount} failed / blocked / rate-limited
            </div>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
};
