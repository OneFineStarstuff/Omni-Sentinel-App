import React, { useState, useEffect, useRef } from 'react';
import {
  Bell,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  ShieldAlert,
  Volume2,
  VolumeX,
  Play,
  Save,
} from 'lucide-react';
import { useToast } from '../ui/Toast';

export interface CustomThresholdSettings {
  s_sys: { enabled: boolean; threshold: number; name: string };
  c_sri: { enabled: boolean; threshold: number; name: string };
  g_sri: { enabled: boolean; threshold: number; name: string };
  p_doom: { enabled: boolean; threshold: number; name: string };
  delta_drift: { enabled: boolean; threshold: number; name: string };
  ccr_i: { enabled: boolean; threshold: number; name: string; comparator: 'min' };
  soundEnabled: boolean;
}

export const DEFAULT_CUSTOM_THRESHOLDS: CustomThresholdSettings = {
  s_sys: { enabled: true, threshold: 0.350, name: 'S_sys (Systemic Risk Index)' },
  c_sri: { enabled: true, threshold: 0.650, name: 'C-SRI (Corporate Interdependence)' },
  g_sri: { enabled: true, threshold: 0.400, name: 'G-SRI (Global Systemic Risk)' },
  p_doom: { enabled: true, threshold: 0.012, name: 'p(doom) Existential Overhang' },
  delta_drift: { enabled: true, threshold: 0.075, name: 'Δ_drift (Cognitive Drift)' },
  ccr_i: { enabled: true, threshold: 0.850, name: 'CCR-I (Containment Readiness Floor)', comparator: 'min' },
  soundEnabled: true,
};

const STORAGE_KEY = 'omni_sentinel_custom_thresholds_v1';

interface CustomThresholdConfigPanelProps {
  currentMetrics: {
    s_sys: number;
    c_sri: number;
    g_sri: number;
    p_doom: number;
    delta_drift: number;
    ccr_i: number;
  };
  onThresholdsChange?: (settings: CustomThresholdSettings) => void;
}

export const CustomThresholdConfigPanel: React.FC<CustomThresholdConfigPanelProps> = ({
  currentMetrics,
  onThresholdsChange,
}) => {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<CustomThresholdSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return { ...DEFAULT_CUSTOM_THRESHOLDS, ...JSON.parse(saved) };
      }
    } catch {
      // fallback
    }
    return DEFAULT_CUSTOM_THRESHOLDS;
  });

  const [isOpen, setIsOpen] = useState(false);
  const lastAlertTimes = useRef<Record<string, number>>({});

  // Persist to local storage and notify parent
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
    if (onThresholdsChange) {
      onThresholdsChange(settings);
    }
  }, [settings, onThresholdsChange]);

  // Monitor metrics in real-time against custom thresholds and trigger toast notification
  useEffect(() => {
    const now = Date.now();
    const COOLDOWN_MS = 25000; // 25s cooldown per metric to avoid toast storm

    const checkMetric = (
      key: keyof Omit<CustomThresholdSettings, 'soundEnabled'>,
      currentVal: number,
      isMinComparator = false
    ) => {
      const cfg = settings[key];
      if (!cfg || !cfg.enabled) return;

      const isBreached = isMinComparator
        ? currentVal < cfg.threshold
        : currentVal >= cfg.threshold;

      if (isBreached) {
        const lastTime = lastAlertTimes.current[key] || 0;
        if (now - lastTime > COOLDOWN_MS) {
          lastAlertTimes.current[key] = now;

          const title = `⚠️ Custom Threshold Exceeded: ${cfg.name}`;
          const detail = isMinComparator
            ? `Observed ${currentVal.toFixed(3)} is below your custom minimum floor (${cfg.threshold.toFixed(3)}).`
            : `Observed ${currentVal.toFixed(3)} exceeded your custom limit (${cfg.threshold.toFixed(3)}).`;

          showToast(detail, {
            title,
            variant: currentVal >= cfg.threshold * 1.5 ? 'ERROR' : 'WARNING',
            detail: `Notification Triggered at ${new Date().toLocaleTimeString()}`,
          });

          if (settings.soundEnabled && 'speechSynthesis' in window) {
            try {
              const utter = new SpeechSynthesisUtterance(
                `Attention. Custom threshold exceeded for ${cfg.name}. Observed value ${currentVal.toFixed(2)}.`
              );
              utter.rate = 1.05;
              utter.volume = 0.8;
              window.speechSynthesis.speak(utter);
            } catch {
              // ignore
            }
          }
        }
      }
    };

    checkMetric('s_sys', currentMetrics.s_sys);
    checkMetric('c_sri', currentMetrics.c_sri);
    checkMetric('g_sri', currentMetrics.g_sri);
    checkMetric('p_doom', currentMetrics.p_doom);
    checkMetric('delta_drift', currentMetrics.delta_drift);
    checkMetric('ccr_i', currentMetrics.ccr_i, true);
  }, [currentMetrics, settings, showToast]);

  const updateThreshold = (
    key: keyof Omit<CustomThresholdSettings, 'soundEnabled'>,
    threshold: number
  ) => {
    setSettings((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        threshold,
      },
    }));
  };

  const toggleEnabled = (key: keyof Omit<CustomThresholdSettings, 'soundEnabled'>) => {
    setSettings((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        enabled: !prev[key].enabled,
      },
    }));
  };

  const applyPreset = (preset: 'STRICT' | 'BALANCED' | 'STRESS') => {
    let nextSettings: CustomThresholdSettings;
    if (preset === 'STRICT') {
      nextSettings = {
        s_sys: { enabled: true, threshold: 0.250, name: 'S_sys (Systemic Risk Index)' },
        c_sri: { enabled: true, threshold: 0.400, name: 'C-SRI (Corporate Interdependence)' },
        g_sri: { enabled: true, threshold: 0.350, name: 'G-SRI (Global Systemic Risk)' },
        p_doom: { enabled: true, threshold: 0.008, name: 'p(doom) Existential Overhang' },
        delta_drift: { enabled: true, threshold: 0.050, name: 'Δ_drift (Cognitive Drift)' },
        ccr_i: { enabled: true, threshold: 0.950, name: 'CCR-I (Containment Readiness Floor)', comparator: 'min' },
        soundEnabled: true,
      };
      showToast('Applied Strict Supervisory Preset (Protocol SGR-028 high-sensitivity bounds).', {
        title: 'Thresholds Updated: Strict Mode',
        variant: 'SUCCESS',
      });
    } else if (preset === 'STRESS') {
      nextSettings = {
        s_sys: { enabled: true, threshold: 0.750, name: 'S_sys (Systemic Risk Index)' },
        c_sri: { enabled: true, threshold: 0.850, name: 'C-SRI (Corporate Interdependence)' },
        g_sri: { enabled: true, threshold: 0.700, name: 'G-SRI (Global Systemic Risk)' },
        p_doom: { enabled: true, threshold: 0.020, name: 'p(doom) Existential Overhang' },
        delta_drift: { enabled: true, threshold: 0.120, name: 'Δ_drift (Cognitive Drift)' },
        ccr_i: { enabled: true, threshold: 0.600, name: 'CCR-I (Containment Readiness Floor)', comparator: 'min' },
        soundEnabled: false,
      };
      showToast('Applied Stress-Test Preset (elevated tolerances for chaos drills).', {
        title: 'Thresholds Updated: Stress Drill',
        variant: 'WARNING',
      });
    } else {
      nextSettings = DEFAULT_CUSTOM_THRESHOLDS;
      showToast('Reset notification thresholds to default operational baselines.', {
        title: 'Thresholds Reset',
        variant: 'INFO',
      });
    }
    setSettings(nextSettings);
  };

  const handleManualTestAlert = (key: keyof Omit<CustomThresholdSettings, 'soundEnabled'>) => {
    const cfg = settings[key];
    const val = (currentMetrics as any)[key] ?? 0.88;
    showToast(
      `[TEST ALERT] ${cfg.name} test notification triggered. Current value: ${val.toFixed(3)} | Configured threshold: ${cfg.threshold.toFixed(3)}`,
      {
        title: `Test Alert: ${cfg.name}`,
        variant: 'WARNING',
        detail: 'Simulated alert verification successfully dispatched to UI toast stream.',
      }
    );
  };

  // Count active breaches
  const activeBreaches = [
    settings.s_sys.enabled && currentMetrics.s_sys >= settings.s_sys.threshold,
    settings.c_sri.enabled && currentMetrics.c_sri >= settings.c_sri.threshold,
    settings.g_sri.enabled && currentMetrics.g_sri >= settings.g_sri.threshold,
    settings.p_doom.enabled && currentMetrics.p_doom >= settings.p_doom.threshold,
    settings.delta_drift.enabled && currentMetrics.delta_drift >= settings.delta_drift.threshold,
    settings.ccr_i.enabled && currentMetrics.ccr_i < settings.ccr_i.threshold,
  ].filter(Boolean).length;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6 transition-all duration-300">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-cyan-950/60 border border-cyan-800/60 text-cyan-400">
            <Bell className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-slate-100 font-semibold font-mono text-sm tracking-wide">
                CUSTOM NOTIFICATION THRESHOLDS & REAL-TIME TOAST DISPATCHER
              </h2>
              {activeBreaches > 0 ? (
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-950/80 text-amber-300 border border-amber-700 animate-pulse">
                  {activeBreaches} THRESHOLD BREACH{activeBreaches > 1 ? 'ES' : ''} ACTIVE
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-950/80 text-emerald-300 border border-emerald-800">
                  ALL WITHIN BOUNDS
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Set custom limits for S_sys, C-SRI, and systemic indices. Automated toast notifications trigger upon breach.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className={`px-3 py-1.5 rounded font-mono text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              isOpen
                ? 'bg-cyan-600 text-white'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            {isOpen ? 'CLOSE CONFIG' : 'CONFIGURE THRESHOLDS'}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="mt-5 pt-4 border-t border-slate-800 animate-in fade-in slide-in-from-top-2 duration-300 space-y-5">
          {/* Presets and Global Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950/60 p-3 rounded-lg border border-slate-800">
            <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
              <span className="text-slate-500 uppercase">Presets:</span>
              <button
                type="button"
                onClick={() => applyPreset('STRICT')}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-900/50 text-[11px]"
              >
                Strict (SGR-028)
              </button>
              <button
                type="button"
                onClick={() => applyPreset('BALANCED')}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-[11px]"
              >
                Default Balanced
              </button>
              <button
                type="button"
                onClick={() => applyPreset('STRESS')}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-900/50 text-[11px]"
              >
                Stress Drill
              </button>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  setSettings((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                }
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-mono border transition-colors ${
                  settings.soundEnabled
                    ? 'bg-indigo-950/60 border-indigo-800 text-indigo-300'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                {settings.soundEnabled ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5" /> Audio Chime ON
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5" /> Audio Muted
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  showToast('Threshold settings saved to local browser storage.', {
                    title: 'Configuration Saved',
                    variant: 'SUCCESS',
                  });
                }}
                className="flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-mono bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-800 text-emerald-300"
              >
                <Save className="w-3 h-3" /> Save Config
              </button>
            </div>
          </div>

          {/* Metric Threshold Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* 1. S_sys */}
            <ThresholdCard
              title="S_sys (Systemic Risk Index)"
              metricKey="s_sys"
              enabled={settings.s_sys.enabled}
              threshold={settings.s_sys.threshold}
              currentValue={currentMetrics.s_sys}
              min={0.10}
              max={0.95}
              step={0.01}
              isBreached={currentMetrics.s_sys >= settings.s_sys.threshold}
              onToggle={() => toggleEnabled('s_sys')}
              onChange={(val) => updateThreshold('s_sys', val)}
              onTestAlert={() => handleManualTestAlert('s_sys')}
              unit="index"
            />

            {/* 2. C-SRI */}
            <ThresholdCard
              title="C-SRI (Corporate Interdependence)"
              metricKey="c_sri"
              enabled={settings.c_sri.enabled}
              threshold={settings.c_sri.threshold}
              currentValue={currentMetrics.c_sri}
              min={0.10}
              max={0.95}
              step={0.01}
              isBreached={currentMetrics.c_sri >= settings.c_sri.threshold}
              onToggle={() => toggleEnabled('c_sri')}
              onChange={(val) => updateThreshold('c_sri', val)}
              onTestAlert={() => handleManualTestAlert('c_sri')}
              unit="index"
            />

            {/* 3. G-SRI */}
            <ThresholdCard
              title="G-SRI (Global Systemic Risk)"
              metricKey="g_sri"
              enabled={settings.g_sri.enabled}
              threshold={settings.g_sri.threshold}
              currentValue={currentMetrics.g_sri}
              min={0.10}
              max={0.90}
              step={0.01}
              isBreached={currentMetrics.g_sri >= settings.g_sri.threshold}
              onToggle={() => toggleEnabled('g_sri')}
              onChange={(val) => updateThreshold('g_sri', val)}
              onTestAlert={() => handleManualTestAlert('g_sri')}
              unit="index"
            />

            {/* 4. p(doom) */}
            <ThresholdCard
              title="p(doom) Capability Risk"
              metricKey="p_doom"
              enabled={settings.p_doom.enabled}
              threshold={settings.p_doom.threshold}
              currentValue={currentMetrics.p_doom}
              min={0.002}
              max={0.050}
              step={0.001}
              isBreached={currentMetrics.p_doom >= settings.p_doom.threshold}
              onToggle={() => toggleEnabled('p_doom')}
              onChange={(val) => updateThreshold('p_doom', val)}
              onTestAlert={() => handleManualTestAlert('p_doom')}
              unit="%"
              displayMultiplier={100}
            />

            {/* 5. Δ_drift */}
            <ThresholdCard
              title="Δ_drift (Cognitive Drift)"
              metricKey="delta_drift"
              enabled={settings.delta_drift.enabled}
              threshold={settings.delta_drift.threshold}
              currentValue={currentMetrics.delta_drift}
              min={0.010}
              max={0.200}
              step={0.005}
              isBreached={currentMetrics.delta_drift >= settings.delta_drift.threshold}
              onToggle={() => toggleEnabled('delta_drift')}
              onChange={(val) => updateThreshold('delta_drift', val)}
              onTestAlert={() => handleManualTestAlert('delta_drift')}
              unit="drift"
            />

            {/* 6. CCR-I (Min Floor) */}
            <ThresholdCard
              title="CCR-I (Containment Readiness Floor)"
              metricKey="ccr_i"
              enabled={settings.ccr_i.enabled}
              threshold={settings.ccr_i.threshold}
              currentValue={currentMetrics.ccr_i}
              min={0.50}
              max={0.99}
              step={0.01}
              isBreached={currentMetrics.ccr_i < settings.ccr_i.threshold}
              isFloor={true}
              onToggle={() => toggleEnabled('ccr_i')}
              onChange={(val) => updateThreshold('ccr_i', val)}
              onTestAlert={() => handleManualTestAlert('ccr_i')}
              unit="floor"
            />
          </div>
        </div>
      )}
    </div>
  );
};

interface ThresholdCardProps {
  title: string;
  metricKey: string;
  enabled: boolean;
  threshold: number;
  currentValue: number;
  min: number;
  max: number;
  step: number;
  isBreached: boolean;
  isFloor?: boolean;
  unit: string;
  displayMultiplier?: number;
  onToggle: () => void;
  onChange: (val: number) => void;
  onTestAlert: () => void;
}

const ThresholdCard: React.FC<ThresholdCardProps> = ({
  title,
  enabled,
  threshold,
  currentValue,
  min,
  max,
  step,
  isBreached,
  isFloor = false,
  unit,
  displayMultiplier = 1,
  onToggle,
  onChange,
  onTestAlert,
}) => {
  return (
    <div
      className={`p-4 rounded-xl border transition-all ${
        !enabled
          ? 'bg-slate-950/40 border-slate-800/60 opacity-60'
          : isBreached
          ? 'bg-amber-950/20 border-amber-600/70 shadow-[0_0_15px_rgba(245,158,11,0.15)]'
          : 'bg-slate-950 border-slate-800'
      }`}
    >
      <div className="flex items-center justify-between mb-2">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={enabled}
            onChange={onToggle}
            className="rounded border-slate-700 bg-slate-900 text-cyan-500 focus:ring-0 w-3.5 h-3.5"
          />
          <span className="text-xs font-mono font-semibold text-slate-200">{title}</span>
        </label>
        {enabled && (
          <span
            className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-bold ${
              isBreached
                ? 'bg-red-950 text-red-400 border border-red-800 animate-pulse'
                : 'bg-emerald-950 text-emerald-400 border border-emerald-900'
            }`}
          >
            {isBreached ? 'BREACHED' : 'ARMED'}
          </span>
        )}
      </div>

      <div className="flex items-baseline justify-between font-mono my-2">
        <div className="text-[11px] text-slate-400">
          Live:{' '}
          <span
            className={`font-bold ${
              isBreached ? 'text-amber-400' : 'text-slate-100'
            }`}
          >
            {(currentValue * displayMultiplier).toFixed(displayMultiplier > 1 ? 2 : 3)}
          </span>
        </div>
        <div className="text-xs text-cyan-400 font-bold">
          {isFloor ? 'Min Floor' : 'Max Limit'}:{' '}
          {(threshold * displayMultiplier).toFixed(displayMultiplier > 1 ? 2 : 3)} {unit}
        </div>
      </div>

      <input
        type="range"
        disabled={!enabled}
        min={min}
        max={max}
        step={step}
        value={threshold}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-cyan-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer disabled:opacity-40"
      />

      <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between">
        <span className="text-[10px] font-mono text-slate-500">
          Range: {(min * displayMultiplier).toFixed(1)} – {(max * displayMultiplier).toFixed(1)}
        </span>
        <button
          type="button"
          onClick={onTestAlert}
          disabled={!enabled}
          className="text-[10px] font-mono text-slate-400 hover:text-cyan-400 flex items-center gap-1 disabled:opacity-30 transition-colors"
        >
          <Play className="w-2.5 h-2.5" /> Test Toast
        </button>
      </div>
    </div>
  );
};
