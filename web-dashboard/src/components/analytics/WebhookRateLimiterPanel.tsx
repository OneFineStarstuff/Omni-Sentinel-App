import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Gauge, RotateCcw, ShieldAlert, Zap } from 'lucide-react';
import {
  webhookTokenBucketLimiter,
  type TokenBucketSnapshot,
} from '../../services/webhookTokenBucketLimiter';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

export const WebhookRateLimiterPanel: React.FC = () => {
  const { showToast } = useToast();
  const [snap, setSnap] = useState<TokenBucketSnapshot>(() =>
    webhookTokenBucketLimiter.getSnapshot()
  );

  useEffect(() => {
    const unsub = webhookTokenBucketLimiter.subscribe(setSnap);
    const id = window.setInterval(() => {
      setSnap(webhookTokenBucketLimiter.getSnapshot());
    }, 250);
    return () => {
      unsub();
      window.clearInterval(id);
    };
  }, []);

  const fillPct = Math.min(100, Math.max(0, (snap.tokens / Math.max(1, snap.capacity)) * 100));
  const throttleRate =
    snap.allowedCount + snap.throttledCount > 0
      ? (snap.throttledCount / (snap.allowedCount + snap.throttledCount)) * 100
      : 0;

  const handleBurstTest = () => {
    let allowed = 0;
    let throttled = 0;
    for (let i = 0; i < 6; i += 1) {
      const res = webhookTokenBucketLimiter.tryConsume(1);
      if (res.allowed) allowed += 1;
      else throttled += 1;
    }
    showToast(`Burst test (6 requests): ${allowed} allowed, ${throttled} throttled (HTTP 429).`, {
      title: 'Token Bucket Burst Check',
      variant: throttled > 0 ? 'WARNING' : 'SUCCESS',
    });
  };

  return (
    <section
      data-testid="webhook-rate-limiter-panel"
      className="bg-slate-900 border border-cyan-800/50 rounded-xl p-5 space-y-4 font-mono text-xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <Gauge className="w-4 h-4 text-cyan-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-200">
              API Rate Limiter &amp; Token Bucket Throttling
            </h2>
            <StatusBadge
              status={
                snap.lastDecision === 'THROTTLED'
                  ? 'CRITICAL'
                  : snap.tokens < 2
                  ? 'WARNING'
                  : 'COMPLIANT'
              }
              text={
                snap.lastDecision === 'THROTTLED'
                  ? `THROTTLING (429)`
                  : `${snap.tokens.toFixed(1)} / ${snap.capacity} TOKENS`
              }
              size="sm"
            />
          </div>
          <p className="text-[11px] text-slate-400">
            Guards single and batch webhook test dispatches against burst abuse using a live refilling token bucket.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="rate-limiter-burst-test-btn"
            onClick={handleBurstTest}
            className="min-h-[36px] px-3 rounded-lg bg-amber-950/70 hover:bg-amber-900 border border-amber-600/70 text-amber-200 font-bold flex items-center gap-1.5 text-[11px]"
          >
            <Zap className="w-3.5 h-3.5" /> 6× Burst Test
          </button>
          <button
            type="button"
            data-testid="rate-limiter-reset-btn"
            onClick={() => webhookTokenBucketLimiter.reset()}
            className="min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 flex items-center gap-1 text-[11px]"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Refill
          </button>
        </div>
      </div>

      {/* Animated Token Level Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[10px] text-slate-400">
          <span>Available Bucket Capacity</span>
          <span className="text-slate-200">
            {snap.tokens.toFixed(1)} / {snap.capacity} tokens ({fillPct.toFixed(0)}%)
            {snap.retryAfterMs > 0 ? ` • Next token in ${(snap.retryAfterMs / 1000).toFixed(1)}s` : ''}
          </span>
        </div>
        <div className="w-full h-3 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
          <motion.div
            animate={{ width: `${fillPct}%` }}
            transition={{ type: 'spring', stiffness: 280, damping: 28 }}
            className={`h-full rounded-full ${
              fillPct < 20
                ? 'bg-rose-500'
                : fillPct < 50
                ? 'bg-amber-400'
                : 'bg-cyan-400'
            }`}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-[11px]">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1">
          <div className="flex justify-between text-[10px] text-slate-400">
            <span className="uppercase">Bucket Capacity</span>
            <strong className="text-cyan-300">{snap.capacity} req</strong>
          </div>
          <input
            type="range"
            min={2}
            max={25}
            step={1}
            aria-label="Token bucket capacity"
            data-testid="rate-limiter-capacity-slider"
            value={snap.capacity}
            onChange={(e) =>
              webhookTokenBucketLimiter.updateConfig({ capacity: Number(e.target.value) })
            }
            className="w-full accent-cyan-500 cursor-pointer"
          />
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1">
          <div className="flex justify-between text-[10px] text-slate-400">
            <span className="uppercase">Refill Rate</span>
            <strong className="text-emerald-300">{snap.refillRatePerSec.toFixed(1)} / sec</strong>
          </div>
          <input
            type="range"
            min={0.2}
            max={5}
            step={0.2}
            aria-label="Token bucket refill rate per second"
            data-testid="rate-limiter-refill-slider"
            value={snap.refillRatePerSec}
            onChange={(e) =>
              webhookTokenBucketLimiter.updateConfig({ refillRatePerSec: Number(e.target.value) })
            }
            className="w-full accent-emerald-500 cursor-pointer"
          />
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-0.5">
          <span className="text-[10px] text-slate-500 uppercase block">Allowed Requests</span>
          <strong className="text-lg text-emerald-300">{snap.allowedCount}</strong>
          <span className="text-[10px] text-slate-500 block">Passed token gate</span>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-0.5">
          <div className="flex items-center justify-between text-[10px] text-slate-500 uppercase">
            <span>Throttled (429)</span>
            {snap.throttledCount > 0 && <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />}
          </div>
          <strong className={`text-lg ${snap.throttledCount > 0 ? 'text-rose-300' : 'text-slate-300'}`}>
            {snap.throttledCount}
          </strong>
          <span className="text-[10px] text-slate-500 block">
            {throttleRate.toFixed(1)}% rejected
          </span>
        </div>
      </div>
    </section>
  );
};
