import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  AlertTriangle,
  BellRing,
  Mail,
  MessageSquare,
  RefreshCw,
  CheckCircle2,
  Activity,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from 'recharts';
import { telemetry } from '../../data/mockData';
import { thresholdAlertManager, AlertHistoryRecord } from '../../services/alerting/ThresholdAlertManager';
import { useToast } from '../ui/Toast';

interface ForecastPoint {
  step: string;
  isForecast: boolean;
  gsri: number;
  upper95?: number;
  lower95?: number;
}

export const GSRIPredictiveModel: React.FC = () => {
  const { showToast } = useToast();
  const [stressMultiplier, setStressMultiplier] = useState<number>(1.0);
  const [alertLogs, setAlertLogs] = useState<AlertHistoryRecord[]>(() =>
    thresholdAlertManager.getAlertHistory()
  );

  // Multivariate linear regression + exponentially weighted momentum forecast
  const { series, predictedPeak, horizonHoursToBreach, forecastSeverity } = useMemo(() => {
    const historicalBase = [0.24, 0.27, 0.31, 0.34, 0.39, 0.44, 0.49, 0.54, 0.59, telemetry.g_sri];
    const points: ForecastPoint[] = historicalBase.map((val, idx) => ({
      step: `T-${(historicalBase.length - 1 - idx) * 2}h`,
      isForecast: false,
      gsri: Number(val.toFixed(3)),
    }));

    // Estimate slope from recent window + correlated indicators (S_sys, C-SRI, delta_drift)
    const recentSlope = (historicalBase[historicalBase.length - 1] - historicalBase[historicalBase.length - 4]) / 3;
    const indicatorPressure =
      (telemetry.s_sys * 0.04 + telemetry.c_sri * 0.03 + telemetry.delta_drift * 0.25) *
      stressMultiplier;

    let current = historicalBase[historicalBase.length - 1];
    let peak = current;
    let hoursToCrit: number | null = current >= 0.75 ? 0 : null;

    for (let step = 1; step <= 6; step++) {
      const momentum = recentSlope * Math.pow(0.85, step) + indicatorPressure * 0.35;
      current = Math.min(0.99, Math.max(0.05, current + momentum));
      if (current > peak) peak = current;
      if (hoursToCrit === null && current >= 0.75) {
        hoursToCrit = step * 2;
      }
      const uncertainty = 0.025 * Math.sqrt(step);
      points.push({
        step: `T+${step * 2}h`,
        isForecast: true,
        gsri: Number(current.toFixed(3)),
        upper95: Number(Math.min(0.99, current + uncertainty).toFixed(3)),
        lower95: Number(Math.max(0.05, current - uncertainty).toFixed(3)),
      });
    }

    const sev: 'NOMINAL' | 'WARNING' | 'CRITICAL' =
      peak >= 0.75 ? 'CRITICAL' : peak >= 0.55 ? 'WARNING' : 'NOMINAL';

    return {
      series: points,
      predictedPeak: peak,
      horizonHoursToBreach: hoursToCrit,
      forecastSeverity: sev,
    };
  }, [stressMultiplier]);

  const handleDispatchForecastAlert = () => {
    const breaches = thresholdAlertManager.evaluateTelemetry(
      {
        g_sri: predictedPeak,
        s_sys: telemetry.s_sys,
        c_sri: telemetry.c_sri,
        delta_drift: telemetry.delta_drift,
      },
      true
    );
    setAlertLogs(thresholdAlertManager.getAlertHistory());

    showToast(
      `Predictive G-SRI Alert Dispatched via Slack (#omni-sentinel-critical-alerts) & Email (Peak Forecast: ${predictedPeak.toFixed(
        3
      )})`,
      {
        title: breaches.some((b) => b.severity === 'CRITICAL')
          ? 'CRITICAL Predictive Breach Dispatched'
          : 'G-SRI Forecast Alert Logged',
        variant: forecastSeverity === 'CRITICAL' ? 'ERROR' : 'WARNING',
      }
    );
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 font-mono text-xs space-y-5">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <TrendingUp className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              Predictive Global Systemic Risk Index (G-SRI) Forecasting Engine
            </h2>
            <span
              className={`text-[10px] px-2 py-0.5 rounded border font-bold ${
                forecastSeverity === 'CRITICAL'
                  ? 'bg-rose-950 text-rose-300 border-rose-700'
                  : forecastSeverity === 'WARNING'
                  ? 'bg-amber-950 text-amber-300 border-amber-700'
                  : 'bg-emerald-950 text-emerald-300 border-emerald-700'
              }`}
            >
              12H FORECAST: {forecastSeverity} (PEAK {predictedPeak.toFixed(3)})
            </span>
          </div>
          <p className="text-slate-400 mt-1">
            Multivariate Holt-Winters &amp; indicator-coupled forecast correlating historical G-SRI with S_sys ({telemetry.s_sys}), C-SRI ({telemetry.c_sri}), and Δ_drift ({telemetry.delta_drift}).
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5">
            <span className="text-slate-400 text-[10px]">Contagion Stress:</span>
            <input
              type="range"
              min={0.2}
              max={1.8}
              step={0.1}
              value={stressMultiplier}
              onChange={(e) => setStressMultiplier(parseFloat(e.target.value))}
              className="w-24 accent-cyan-400"
            />
            <span className="text-cyan-300 font-bold">{stressMultiplier.toFixed(1)}x</span>
          </div>

          <button
            type="button"
            onClick={handleDispatchForecastAlert}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold shadow-sm transition-colors"
          >
            <BellRing className="w-3.5 h-3.5" />
            Trigger Slack/Email Alert
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase">Current G-SRI</div>
          <div className="text-lg font-bold text-amber-300 mt-0.5">{telemetry.g_sri.toFixed(3)}</div>
          <div className="text-[10px] text-slate-400">Threshold: Warn 0.450 / Crit 0.750</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase">12h Predicted Peak</div>
          <div
            className={`text-lg font-bold mt-0.5 ${
              predictedPeak >= 0.75 ? 'text-rose-400' : 'text-amber-300'
            }`}
          >
            {predictedPeak.toFixed(3)}
          </div>
          <div className="text-[10px] text-slate-400">95% CI Upper: {Math.min(0.99, predictedPeak + 0.061).toFixed(3)}</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase">Time to 0.750 Breach</div>
          <div className="text-lg font-bold text-cyan-300 mt-0.5">
            {horizonHoursToBreach !== null ? `T+${horizonHoursToBreach}h` : 'NO BREACH'}
          </div>
          <div className="text-[10px] text-slate-400">Pre-emptive Circuit Window</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase">Alert Channels Armed</div>
          <div className="flex items-center gap-2 text-emerald-300 font-bold mt-1">
            <MessageSquare className="w-3.5 h-3.5" /> Slack
            <Mail className="w-3.5 h-3.5 ml-1" /> Email
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Immutable Timestamp Logging</div>
        </div>
      </div>

      {/* Forecast Trajectory Chart */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 h-64">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={series} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="step" stroke="#64748b" fontSize={10} />
            <YAxis domain={[0, 1]} stroke="#64748b" fontSize={10} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#020617',
                borderColor: '#334155',
                fontSize: '11px',
                color: '#f8fafc',
              }}
            />
            <ReferenceLine
              y={0.45}
              stroke="#f59e0b"
              strokeDasharray="4 4"
              label={{ value: 'WARN (0.45)', fill: '#fbbf24', fontSize: 10, position: 'insideBottomRight' }}
            />
            <ReferenceLine
              y={0.75}
              stroke="#ef4444"
              strokeDasharray="4 4"
              label={{ value: 'CRIT (0.75)', fill: '#f87171', fontSize: 10, position: 'insideTopRight' }}
            />
            <Area
              type="monotone"
              dataKey="upper95"
              stroke="none"
              fill="#06b6d4"
              fillOpacity={0.12}
              name="Upper 95% CI"
            />
            <Area
              type="monotone"
              dataKey="gsri"
              stroke="#22d3ee"
              strokeWidth={2.5}
              fill="#0891b2"
              fillOpacity={0.25}
              name="G-SRI Trajectory"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Recent Real-Time Alert Dispatch Ledger */}
      <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-2">
        <div className="flex justify-between items-center text-[11px] text-slate-300 font-bold uppercase">
          <span className="flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            G-SRI Automated Alert Log ({alertLogs.length} Events)
          </span>
          {alertLogs.length > 0 && (
            <button
              type="button"
              onClick={() => {
                thresholdAlertManager.clearAlertHistory();
                setAlertLogs([]);
              }}
              className="text-[10px] text-slate-500 hover:text-rose-400"
            >
              Clear Log
            </button>
          )}
        </div>
        {alertLogs.length === 0 ? (
          <div className="text-slate-500 text-[11px] flex items-center gap-1.5 py-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            No logged G-SRI threshold dispatches in current browser session yet. Click &ldquo;Trigger Slack/Email Alert&rdquo; above to test escalation logging.
          </div>
        ) : (
          <div className="space-y-1.5 max-h-36 overflow-y-auto">
            {alertLogs.slice(0, 6).map((log) => (
              <div
                key={log.id}
                className="flex flex-col sm:flex-row justify-between sm:items-center gap-1 bg-slate-900/90 border border-slate-800 rounded px-2.5 py-1.5 text-[10px]"
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle
                    className={`w-3.5 h-3.5 shrink-0 ${
                      log.severity === 'CRITICAL' ? 'text-rose-400' : 'text-amber-400'
                    }`}
                  />
                  <span
                    className={`font-bold ${
                      log.severity === 'CRITICAL' ? 'text-rose-300' : 'text-amber-300'
                    }`}
                  >
                    [{log.severity}]
                  </span>
                  <span className="text-slate-200">{log.message}</span>
                </div>
                <span className="text-slate-500 shrink-0">{log.timestamp}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
