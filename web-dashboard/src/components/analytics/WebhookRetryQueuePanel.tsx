import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type { WebhookRetryItem } from '../../hooks/useWebhookRetryQueue';
import { StatusBadge } from '../ui/StatusBadge';

interface WebhookRetryQueuePanelProps {
  queue: WebhookRetryItem[];
  maxRetries: number;
  baseDelayMs: number;
  paused: boolean;
  nowMs: number;
  eventType: 'G_SRI_THRESHOLD_EXCEEDED' | 'TEE_PCR_MATCH_FALSE';
  onMaxRetriesChange: (value: number) => void;
  onBaseDelayChange: (value: number) => void;
  onTogglePaused: () => void;
  onRetryNow: (id: string) => void;
  onCancel: (id: string) => void;
  onClearCompleted: () => void;
  onSimulateRetry: (kind: 'SLACK' | 'PAGERDUTY') => void;
}

export const WebhookRetryQueuePanel: React.FC<WebhookRetryQueuePanelProps> = ({
  queue,
  maxRetries,
  baseDelayMs,
  paused,
  nowMs,
  onMaxRetriesChange,
  onBaseDelayChange,
  onTogglePaused,
  onRetryNow,
  onCancel,
  onClearCompleted,
  onSimulateRetry,
}) => {
  const activeCount = queue.filter(
    (q) => q.status === 'WAITING' || q.status === 'RETRYING'
  ).length;
  const completedCount = queue.length - activeCount;

  const formatCountdown = (item: WebhookRetryItem) => {
    if (item.status === 'RETRYING') return 'Sending…';
    if (!item.nextRetryAtMs) return '—';
    const sec = Math.max(0, (item.nextRetryAtMs - nowMs) / 1000);
    return paused ? `Paused (${sec.toFixed(1)}s)` : `${sec.toFixed(1)}s`;
  };

  return (
    <div
      data-testid="webhook-retry-queue-panel"
      className="bg-slate-950/75 border border-slate-800 rounded-lg p-3.5 space-y-3 font-mono text-xs"
    >
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 border-b border-slate-800/80 pb-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          <RotateCcw className={`w-3.5 h-3.5 text-amber-400 ${activeCount > 0 && !paused ? 'animate-spin' : ''}`} />
          <h3 className="font-bold uppercase tracking-wider text-slate-200 text-[11px]">
            Exponential Backoff Retry Queue ({activeCount} active / {queue.length} total)
          </h3>
          <StatusBadge
            status={paused ? 'WARNING' : activeCount > 0 ? 'INFO' : 'COMPLIANT'}
            text={paused ? 'PAUSED' : activeCount > 0 ? 'RETRYING' : 'IDLE'}
            size="sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[10px]">
          <label className="flex items-center gap-1.5 text-slate-300">
            <span>Max Retries:</span>
            <select
              data-testid="retry-max-attempts-select"
              value={maxRetries}
              onChange={(e) => onMaxRetriesChange(Number(e.target.value))}
              className="min-h-[32px] bg-slate-900 border border-slate-700 rounded px-1.5 text-cyan-300 font-bold"
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-slate-300">
            <span>Base Delay:</span>
            <select
              data-testid="retry-base-delay-select"
              value={baseDelayMs}
              onChange={(e) => onBaseDelayChange(Number(e.target.value))}
              className="min-h-[32px] bg-slate-900 border border-slate-700 rounded px-1.5 text-cyan-300 font-bold"
            >
              <option value={1000}>1.0s</option>
              <option value={2000}>2.0s</option>
              <option value={4000}>4.0s</option>
              <option value={5000}>5.0s</option>
              <option value={10000}>10.0s</option>
            </select>
          </label>
          <button
            type="button"
            data-testid="retry-pause-toggle-btn"
            onClick={onTogglePaused}
            className="min-h-[32px] px-2.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center gap-1"
          >
            {paused ? <Play className="w-3 h-3 text-emerald-400" /> : <Pause className="w-3 h-3 text-amber-400" />}
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button
            type="button"
            data-testid="retry-simulate-slack-btn"
            onClick={() => onSimulateRetry('SLACK')}
            className="min-h-[32px] px-2.5 rounded bg-amber-950/60 hover:bg-amber-900/70 border border-amber-700/70 text-amber-200 font-bold flex items-center gap-1"
          >
            <Zap className="w-3 h-3" /> Test Slack 503
          </button>
          <button
            type="button"
            data-testid="retry-simulate-pd-btn"
            onClick={() => onSimulateRetry('PAGERDUTY')}
            className="min-h-[32px] px-2.5 rounded bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700/70 text-rose-200 font-bold flex items-center gap-1"
          >
            <Zap className="w-3 h-3" /> Test PD 503
          </button>
          {completedCount > 0 && (
            <button
              type="button"
              data-testid="retry-clear-completed-btn"
              onClick={onClearCompleted}
              className="min-h-[32px] px-2 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-400 hover:text-slate-200 flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" /> Clear ({completedCount})
            </button>
          )}
        </div>
      </div>

      <p className="text-[10px] text-slate-400">
        Automatically retries transient Slack, PagerDuty, and HTTPS failures (429 / 5xx / timeout) with jittered exponential backoff up to 30s. URLs blocked by outbound safety policy are never retried.
      </p>

      {queue.length === 0 ? (
        <div className="rounded border border-slate-800/80 bg-slate-900/40 px-3 py-2.5 text-[11px] text-slate-500">
          Retry queue is empty. Failed transient deliveries will appear here automatically, or click <strong className="text-amber-300">Test Slack 503</strong> / <strong className="text-rose-300">Test PD 503</strong> to watch live exponential backoff.
        </div>
      ) : (
        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
          <AnimatePresence initial={false}>
            {queue.map((item) => {
              const badgeStatus =
                item.status === 'SUCCEEDED'
                  ? 'COMPLIANT'
                  : item.status === 'EXHAUSTED' || item.status === 'SKIPPED_BLOCKED'
                  ? 'CRITICAL'
                  : item.status === 'CANCELLED'
                  ? 'WARNING'
                  : 'INFO';

              return (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  className="bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-100">{item.deliveryId}</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-cyan-300 text-[9px]">
                        {item.destinationKind}
                      </span>
                      <StatusBadge status={badgeStatus} text={item.status} size="sm" />
                      <span className="text-[10px] text-slate-400">
                        Attempt {item.attempts}/{item.maxRetries}
                      </span>
                      {item.lastBackoffMs && item.status === 'WAITING' && (
                        <span className="text-[10px] text-amber-300">
                          Backoff {(item.lastBackoffMs / 1000).toFixed(1)}s • Next: {formatCountdown(item)}
                        </span>
                      )}
                    </div>
                    {item.lastError && (
                      <p className="text-[10px] text-slate-400 truncate">{item.lastError}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {(item.status === 'WAITING' || item.status === 'EXHAUSTED') && (
                      <button
                        type="button"
                        onClick={() => onRetryNow(item.id)}
                        className="min-h-[30px] px-2 rounded bg-cyan-950/70 hover:bg-cyan-900 border border-cyan-700/70 text-cyan-200 text-[10px] font-bold flex items-center gap-1"
                      >
                        <RefreshCw className="w-3 h-3" /> Retry Now
                      </button>
                    )}
                    {(item.status === 'WAITING' || item.status === 'RETRYING') && (
                      <button
                        type="button"
                        aria-label={`Cancel retry ${item.deliveryId}`}
                        onClick={() => onCancel(item.id)}
                        className="min-w-[30px] min-h-[30px] rounded bg-slate-800 hover:bg-rose-950 border border-slate-700 hover:border-rose-700 text-slate-300 hover:text-rose-200 flex items-center justify-center"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
};
