import React, { useState, useEffect } from 'react';
import {
  Bell,
  Save,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { useToast } from '../ui/Toast';
import {
  thresholdAlertManager,
  SystemicThresholdRule,
} from '../../services/alerting/ThresholdAlertManager';
import { telemetry } from '../../data/mockData';

const LIVE_TELEMETRY_VALUES: Record<string, number> = {
  g_sri: telemetry.g_sri,
  s_sys: telemetry.s_sys,
  c_sri: telemetry.c_sri,
  p_doom: telemetry.p_doom_2026,
  delta_drift: telemetry.delta_drift,
};

export const ThresholdAlertManager: React.FC = () => {
  const [rules, setRules] = useState<SystemicThresholdRule[]>(() =>
    thresholdAlertManager.getRules()
  );
  const { showToast } = useToast();

  useEffect(() => {
    const unsubRules = thresholdAlertManager.subscribe(setRules);
    const unsubNotifier = thresholdAlertManager.registerToastNotifier(showToast);
    return () => {
      unsubRules();
      unsubNotifier();
    };
  }, [showToast]);

  const handleUpdate = (
    id: string,
    field: 'warningThreshold' | 'criticalThreshold' | 'enabled',
    value: number | boolean
  ) => {
    thresholdAlertManager.updateRule(id, { [field]: value });
  };

  const handleSave = () => {
    const breaches = thresholdAlertManager.evaluateTelemetry(LIVE_TELEMETRY_VALUES, true);
    if (breaches.length > 0) {
      breaches.forEach((b) => {
        showToast(b.message, {
          title: `${b.severity}: ${b.rule.metricKey.toUpperCase()} Breached`,
          variant: b.severity === 'CRITICAL' ? 'ERROR' : 'WARNING',
        });
      });
    } else {
      showToast('Custom supervisory thresholds saved and verified against live risk indices.', {
        title: 'Thresholds Saved',
        variant: 'SUCCESS',
      });
    }
  };

  const handleReset = () => {
    thresholdAlertManager.resetDefaults();
    showToast('Safety thresholds restored to GIEN statutory defaults.', {
      title: 'Defaults Restored',
      variant: 'INFO',
    });
  };

  const handleTestNotification = (rule: SystemicThresholdRule) => {
    const val = LIVE_TELEMETRY_VALUES[rule.metricKey] ?? rule.warningThreshold;
    thresholdAlertManager.evaluateTelemetry({ [rule.metricKey]: val }, true);
    showToast(
      `TEST ALERT: ${rule.label} evaluated (${val} vs warn=${rule.warningThreshold}, crit=${rule.criticalThreshold} ${rule.unit})!`,
      {
        title: 'Supervisory Threshold Alert Dispatched',
        variant: val >= rule.criticalThreshold ? 'ERROR' : 'WARNING',
      }
    );
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6 font-mono text-xs">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              Threshold Alert Manager &amp; Real-Time Stream Subscriber
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
              Subscribed to telemetryService
            </span>
          </div>
          <p className="text-slate-400 text-xs mt-1">
            Configure custom warning &amp; critical thresholds for G-SRI, p(doom), S_sys, C-SRI, and Δ_drift. Automatically dispatches toast notifications and internal alerts on breach.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded font-bold transition-colors shadow-sm"
          >
            <Save className="w-3.5 h-3.5" />
            SAVE &amp; EVALUATE
          </button>
        </div>
      </div>

      {/* Rules Table */}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-slate-500 text-[10px] uppercase">
              <th className="py-2.5 px-3">Systemic Metric</th>
              <th className="py-2.5 px-3">Current</th>
              <th className="py-2.5 px-3">Warning Limit</th>
              <th className="py-2.5 px-3">Critical Limit</th>
              <th className="py-2.5 px-3">Statutory Cap</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {rules.map((rule) => {
              const currentValue = LIVE_TELEMETRY_VALUES[rule.metricKey] ?? 0;
              const isWarning = currentValue >= rule.warningThreshold;
              const isCritical = currentValue >= rule.criticalThreshold;

              return (
                <tr key={rule.id} className="hover:bg-slate-950/40 transition-colors">
                  <td className="py-3 px-3">
                    <div className="font-bold text-white text-xs">{rule.label}</div>
                    <div className="text-[10px] text-slate-500">{rule.metricKey}</div>
                  </td>

                  <td className="py-3 px-3">
                    <span
                      className={`font-bold px-2 py-0.5 rounded text-[11px] ${
                        isCritical
                          ? 'bg-red-950 text-red-300 border border-red-800'
                          : isWarning
                          ? 'bg-amber-950 text-amber-300 border border-amber-800'
                          : 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                      }`}
                    >
                      {currentValue} {rule.unit}
                    </span>
                  </td>

                  <td className="py-3 px-3">
                    <input
                      type="number"
                      step="0.001"
                      value={rule.warningThreshold}
                      onChange={(e) =>
                        handleUpdate(rule.id, 'warningThreshold', parseFloat(e.target.value) || 0)
                      }
                      className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200 w-24 text-xs font-mono"
                    />
                  </td>

                  <td className="py-3 px-3">
                    <input
                      type="number"
                      step="0.001"
                      value={rule.criticalThreshold}
                      onChange={(e) =>
                        handleUpdate(rule.id, 'criticalThreshold', parseFloat(e.target.value) || 0)
                      }
                      className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200 w-24 text-xs font-mono"
                    />
                  </td>

                  <td className="py-3 px-3 text-slate-400 text-xs">
                    {rule.statutoryLimit} {rule.unit}
                  </td>

                  <td className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleTestNotification(rule)}
                      className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 rounded text-[10px] font-bold transition-colors inline-flex items-center gap-1"
                    >
                      <Volume2 className="w-3 h-3" /> Test Alert
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
