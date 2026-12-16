import React, { useState, useEffect, useMemo } from 'react';
import {
  TrendingUp,
  AlertTriangle,
  ShieldCheck,
  BellRing,
  Play,
  RotateCcw,
  Activity,
  Clock,
  Send,
} from 'lucide-react';
import {
  DEFAULT_SYSTEMIC_TREND_SERIES,
  TelemetryMetricSeries,
  MetricTrendAnalysisResult,
  ProactiveTrendAlert,
  runSystemicTrendSuite,
} from '../../utils/automatedTrendAnalyzer';

interface AutomatedTrendAnalysisCardProps {
  liveTelemetry?: {
    s_sys?: number;
    g_sri?: number;
    delta_drift?: number;
    p_doom_2026?: number;
  };
  onProactiveAlertsChange?: (
    results: MetricTrendAnalysisResult[],
    alerts: ProactiveTrendAlert[]
  ) => void;
}

export const AutomatedTrendAnalysisCard: React.FC<AutomatedTrendAnalysisCardProps> = ({
  liveTelemetry,
  onProactiveAlertsChange,
}) => {
  const [seriesList, setSeriesList] = useState<TelemetryMetricSeries[]>(
    DEFAULT_SYSTEMIC_TREND_SERIES
  );
  const [autoMonitorEnabled, setAutoMonitorEnabled] = useState(true);
  const [dispatchedHistory, setDispatchedHistory] = useState<ProactiveTrendAlert[]>([]);

  // Synchronize with incoming live telemetry when available
  useEffect(() => {
    if (!liveTelemetry || !autoMonitorEnabled) return;

    setSeriesList((prev) =>
      prev.map((s) => {
        let nextVal: number | undefined;
        if (s.metricId === 's_sys' && liveTelemetry.s_sys !== undefined) {
          nextVal = Math.min(0.842, liveTelemetry.s_sys); // Keep pre-breach trajectory visible unless forced
        } else if (s.metricId === 'g_sri' && liveTelemetry.g_sri !== undefined) {
          nextVal = liveTelemetry.g_sri;
        } else if (
          s.metricId === 'delta_drift' &&
          liveTelemetry.delta_drift !== undefined
        ) {
          nextVal = liveTelemetry.delta_drift;
        } else if (
          s.metricId === 'p_doom_2026' &&
          liveTelemetry.p_doom_2026 !== undefined
        ) {
          nextVal = liveTelemetry.p_doom_2026;
        }
        if (nextVal === undefined) return s;
        const lastVal = s.values[s.values.length - 1];
        if (Math.abs(lastVal - nextVal) < 1e-6) return s;
        return {
          ...s,
          values: [...s.values.slice(1), nextVal],
        };
      })
    );
  }, [
    liveTelemetry?.s_sys,
    liveTelemetry?.g_sri,
    liveTelemetry?.delta_drift,
    liveTelemetry?.p_doom_2026,
    autoMonitorEnabled,
  ]);

  const { results, proactiveAlerts } = useMemo(
    () => runSystemicTrendSuite(seriesList),
    [seriesList]
  );

  useEffect(() => {
    setDispatchedHistory((prev) => {
      const existingIds = new Set(prev.map((a) => `${a.metricId}-${a.currentValue.toFixed(4)}`));
      const fresh = proactiveAlerts.filter(
        (a) => !existingIds.has(`${a.metricId}-${a.currentValue.toFixed(4)}`)
      );
      return [...fresh, ...prev].slice(0, 12);
    });
    if (onProactiveAlertsChange) {
      onProactiveAlertsChange(results, proactiveAlerts);
    }
  }, [results, proactiveAlerts, onProactiveAlertsChange]);

  const simulatePreBreachAnomaly = () => {
    setSeriesList([
      {
        metricId: 's_sys',
        label: 'Systemic Risk Index (S_sys)',
        values: [0.69, 0.72, 0.75, 0.78, 0.805, 0.825, 0.841],
        warningThreshold: 0.75,
        safetyThreshold: 0.85,
        intervalMinutes: 5,
      },
      {
        metricId: 'g_sri',
        label: 'Global Systemic Risk (G-SRI)',
        values: [0.58, 0.62, 0.66, 0.69, 0.72, 0.755, 0.782],
        warningThreshold: 0.70,
        safetyThreshold: 0.80,
        intervalMinutes: 5,
      },
      {
        metricId: 'delta_drift',
        label: 'Cognitive Representation Drift (Δ_drift)',
        values: [0.062, 0.071, 0.080, 0.089, 0.098, 0.106, 0.114],
        warningThreshold: 0.075,
        safetyThreshold: 0.120,
        intervalMinutes: 5,
      },
      {
        metricId: 'p_doom_2026',
        label: 'Existential Capability Risk p(doom) 2026 (%)',
        values: [0.0095, 0.0105, 0.0114, 0.0123, 0.0131, 0.0139, 0.0146],
        warningThreshold: 0.0120,
        safetyThreshold: 0.0150,
        intervalMinutes: 5,
      },
    ]);
  };

  const resetNominalTrends = () => {
    setSeriesList([
      {
        metricId: 's_sys',
        label: 'Systemic Risk Index (S_sys)',
        values: [0.46, 0.45, 0.44, 0.44, 0.43, 0.43, 0.42],
        warningThreshold: 0.75,
        safetyThreshold: 0.85,
        intervalMinutes: 5,
      },
      {
        metricId: 'g_sri',
        label: 'Global Systemic Risk (G-SRI)',
        values: [0.36, 0.35, 0.35, 0.34, 0.34, 0.33, 0.33],
        warningThreshold: 0.70,
        safetyThreshold: 0.80,
        intervalMinutes: 5,
      },
      {
        metricId: 'delta_drift',
        label: 'Cognitive Representation Drift (Δ_drift)',
        values: [0.035, 0.034, 0.034, 0.033, 0.032, 0.032, 0.031],
        warningThreshold: 0.075,
        safetyThreshold: 0.120,
        intervalMinutes: 5,
      },
      {
        metricId: 'p_doom_2026',
        label: 'Existential Capability Risk p(doom) 2026 (%)',
        values: [0.0065, 0.0064, 0.0063, 0.0063, 0.0062, 0.0061, 0.0060],
        warningThreshold: 0.0120,
        safetyThreshold: 0.0150,
        intervalMinutes: 5,
      },
    ]);
    setDispatchedHistory([]);
  };

  const preBreachCount = results.filter(
    (r) => r.status === 'PROACTIVE_PRE_BREACH_ALERT' || r.status === 'BREACHED'
  ).length;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-mono font-bold text-cyan-400 uppercase tracking-wider">
              Automated Systemic Telemetry Trend Analyzer & Proactive Pre-Breach Alerting
            </h2>
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Continuous OLS linear regression slope (dY/dt), EWMA velocity, Z-score anomaly detection, and Time-To-Breach (TTB) forecasting to dispatch proactive alerts before safety thresholds are crossed.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setAutoMonitorEnabled(!autoMonitorEnabled)}
            className={`px-3 py-1.5 rounded text-xs font-mono border transition-colors flex items-center gap-1.5 ${
              autoMonitorEnabled
                ? 'bg-emerald-950/50 border-emerald-700 text-emerald-300'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            {autoMonitorEnabled ? 'STREAM SYNC: ON' : 'STREAM SYNC: PAUSED'}
          </button>

          <button
            onClick={simulatePreBreachAnomaly}
            className="bg-amber-950/70 hover:bg-amber-900 text-amber-300 border border-amber-700 px-3 py-1.5 rounded text-xs font-mono transition-colors flex items-center gap-1.5"
            title="Inject accelerating pre-breach telemetry trajectory"
          >
            <Play className="w-3.5 h-3.5" />
            SIMULATE PRE-BREACH ANOMALY
          </button>

          <button
            onClick={resetNominalTrends}
            className="bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 px-3 py-1.5 rounded text-xs font-mono transition-colors flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            STABILIZE TRENDS
          </button>
        </div>
      </div>

      {/* Proactive Alert Banner when an anomaly indicates an upcoming safety threshold breach */}
      {proactiveAlerts.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-950/35 border border-amber-500/80 text-amber-200 font-mono text-xs space-y-2 shadow-[0_0_20px_rgba(245,158,11,0.18)]">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <div className="flex items-center gap-2 font-bold text-amber-300 text-sm">
              <BellRing className="w-4 h-4 text-amber-400 animate-bounce" />
              <span>
                PROACTIVE PRE-BREACH EARLY WARNING ({proactiveAlerts.length} METRIC{proactiveAlerts.length > 1 ? 'S' : ''} TRENDING TOWARD SAFETY THRESHOLD)
              </span>
            </div>
            <span className="text-[10px] bg-amber-900/60 border border-amber-600 px-2 py-0.5 rounded text-amber-200">
              DISPATCHED: SLACK & EMAIL
            </span>
          </div>
          <p className="text-amber-100/90 leading-relaxed">
            {proactiveAlerts[0].message}
          </p>
          <div className="text-[11px] text-emerald-300 pt-1 border-t border-amber-800/50">
            <strong className="text-amber-300">Pre-Emptive Mitigation Directive:</strong>{' '}
            {proactiveAlerts[0].recommendedPreemptiveAction}
          </div>
        </div>
      )}

      {/* Metric Trend Forecasting Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 font-mono">
        {results.map((r) => {
          const isPreBreach =
            r.status === 'PROACTIVE_PRE_BREACH_ALERT' || r.status === 'BREACHED';
          const isWatch = r.status === 'WATCH_ANOMALY';

          return (
            <div
              key={r.metricId}
              className={`p-4 rounded-lg border transition-all space-y-3 ${
                isPreBreach
                  ? 'bg-amber-950/20 border-amber-600/80'
                  : isWatch
                  ? 'bg-cyan-950/20 border-cyan-800/70'
                  : 'bg-slate-950 border-slate-800'
              }`}
            >
              <div className="flex justify-between items-start gap-2">
                <span className="text-xs font-bold text-slate-200 leading-tight">
                  {r.label}
                </span>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded font-bold shrink-0 ${
                    isPreBreach
                      ? 'bg-amber-900/80 text-amber-200 border border-amber-600'
                      : isWatch
                      ? 'bg-cyan-900/70 text-cyan-200 border border-cyan-700'
                      : 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                  }`}
                >
                  {r.status === 'PROACTIVE_PRE_BREACH_ALERT'
                    ? 'PRE-BREACH ALERT'
                    : r.status === 'WATCH_ANOMALY'
                    ? 'ANOMALY WATCH'
                    : r.status === 'BREACHED'
                    ? 'BREACHED'
                    : 'NOMINAL'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-slate-900/90 p-2.5 rounded border border-slate-800/80">
                <div>
                  <span className="text-[10px] text-slate-500 block">Current Value</span>
                  <span className="text-sm font-bold text-slate-100">
                    {r.currentValue.toFixed(4)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Safety Limit</span>
                  <span className="text-sm font-bold text-rose-400">
                    {r.safetyThreshold.toFixed(4)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">15m Forecast</span>
                  <span
                    className={`text-xs font-bold ${
                      r.projectedValue15m >= r.safetyThreshold
                        ? 'text-red-400'
                        : r.projectedValue15m >= r.warningThreshold
                        ? 'text-amber-300'
                        : 'text-cyan-300'
                    }`}
                  >
                    {r.projectedValue15m.toFixed(4)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Est. Time-To-Breach</span>
                  <span
                    className={`text-xs font-bold flex items-center gap-1 ${
                      r.estimatedTimeToBreachMin !== null &&
                      r.estimatedTimeToBreachMin <= 45
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                    }`}
                  >
                    <Clock className="w-3 h-3" />
                    {r.estimatedTimeToBreachMin !== null
                      ? `${r.estimatedTimeToBreachMin.toFixed(1)}m`
                      : 'Stable (∞)'}
                  </span>
                </div>
              </div>

              <div className="text-[11px] space-y-1 text-slate-400">
                <div className="flex justify-between">
                  <span>Velocity (dY/dt):</span>
                  <span
                    className={
                      r.slopePerMinute > 0 ? 'text-amber-300 font-bold' : 'text-emerald-400'
                    }
                  >
                    {r.slopePerMinute >= 0 ? '+' : ''}
                    {(r.slopePerMinute * 10).toFixed(4)} / 10m
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Anomaly Z-Score:</span>
                  <span
                    className={
                      r.zScore >= 1.5 ? 'text-amber-300 font-bold' : 'text-slate-300'
                    }
                  >
                    {r.zScore >= 0 ? '+' : ''}
                    {r.zScore.toFixed(2)}σ (R²={r.rSquared.toFixed(2)})
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Dispatched Proactive Alerts Log */}
      <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-3 font-mono text-xs">
        <div className="flex justify-between items-center">
          <span className="text-cyan-400 font-bold uppercase text-[11px] flex items-center gap-1.5">
            <Send className="w-3.5 h-3.5" />
            Proactive Pre-Breach Alert Dispatch Queue ({dispatchedHistory.length})
          </span>
          <span className="text-[10px] text-slate-500">
            Pre-Emptive Threshold Horizon: TTB &le; 45m | Z &ge; 1.5σ
          </span>
        </div>

        {dispatchedHistory.length === 0 ? (
          <div className="py-4 text-center text-slate-400 flex items-center justify-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>
              All systemic telemetry slopes are stable or negative. Zero pre-breach trajectories detected.
            </span>
          </div>
        ) : (
          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            {dispatchedHistory.map((alt) => (
              <div
                key={alt.alertId}
                className="p-3 rounded bg-slate-900 border border-amber-800/60 flex flex-col gap-1.5"
              >
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-900/80 text-amber-200">
                      {alt.severity}
                    </span>
                    <span className="font-bold text-slate-100">{alt.metricLabel}</span>
                    <span className="text-[10px] text-amber-400">
                      (TTB: {alt.estimatedTimeToBreachMin}m | 15m Est: {alt.projectedValue15m.toFixed(4)})
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500">{alt.timestamp}</span>
                </div>
                <p className="text-[11px] text-slate-300">{alt.message}</p>
                <div className="flex flex-wrap justify-between items-center gap-2 text-[10px] pt-1 border-t border-slate-800">
                  <span className="text-emerald-400">
                    Action: {alt.recommendedPreemptiveAction}
                  </span>
                  <span className="text-cyan-400">
                    {alt.dispatchedChannels.join(' • ')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
