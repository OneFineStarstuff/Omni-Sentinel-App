import React, { useEffect, useState } from 'react';
import {
  Sliders,
  X,
  AlertTriangle,
  ShieldCheck,
  RotateCcw,
  Check,
  Zap,
} from 'lucide-react';

export interface GSRIThresholdConfig {
  warningThreshold: number;
  criticalThreshold: number;
  spikeDeltaThreshold: number;
  spikePctThreshold: number;
  sSysWarningThreshold?: number;
  sSysCriticalThreshold?: number;
  deltaDriftThreshold?: number;
  cSriFloorThreshold?: number;
  pDoomKernelCeilingPct?: number;
  autoScramOnCritical?: boolean;
  autoFreezeDelegationOnDrift?: boolean;
  autoQuarantinePcrMismatch?: boolean;
  autoWormSnapshotOnTrigger?: boolean;
  circuitBreakerLatencyMs?: number;
  sensitivityProfile: 'ULTRA_SENSITIVE' | 'CANONICAL_SGR028' | 'STRESS_DRILL' | 'CUSTOM';
}

export const GSRI_CONFIG_STORAGE_KEY = 'omni_sentinel_gsri_thresholds_v1';

export const DEFAULT_GSRI_CONFIG: Required<GSRIThresholdConfig> = {
  warningThreshold: 0.40,
  criticalThreshold: 0.65,
  spikeDeltaThreshold: 0.10,
  spikePctThreshold: 35,
  sSysWarningThreshold: 0.35,
  sSysCriticalThreshold: 0.85,
  deltaDriftThreshold: 0.05,
  cSriFloorThreshold: 0.75,
  pDoomKernelCeilingPct: 0.15,
  autoScramOnCritical: true,
  autoFreezeDelegationOnDrift: true,
  autoQuarantinePcrMismatch: true,
  autoWormSnapshotOnTrigger: true,
  circuitBreakerLatencyMs: 48,
  sensitivityProfile: 'CANONICAL_SGR028',
};

export function loadGSRIThresholdConfig(): GSRIThresholdConfig {
  try {
    const raw = localStorage.getItem(GSRI_CONFIG_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_GSRI_CONFIG, ...JSON.parse(raw) };
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_GSRI_CONFIG };
}

interface GSRIThresholdConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentGSRI: number;
  config: GSRIThresholdConfig;
  onSave: (nextConfig: GSRIThresholdConfig) => void;
}

export const GSRIThresholdConfigModal: React.FC<GSRIThresholdConfigModalProps> = ({
  isOpen,
  onClose,
  currentGSRI,
  config,
  onSave,
}) => {
  const [draft, setDraft] = useState<GSRIThresholdConfig>(() => ({
    ...DEFAULT_GSRI_CONFIG,
    ...config,
  }));

  useEffect(() => {
    if (isOpen) {
      setDraft({ ...DEFAULT_GSRI_CONFIG, ...config });
    }
  }, [isOpen, config]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const applyPreset = (
    profile: 'ULTRA_SENSITIVE' | 'CANONICAL_SGR028' | 'STRESS_DRILL'
  ) => {
    if (profile === 'ULTRA_SENSITIVE') {
      setDraft({
        ...DEFAULT_GSRI_CONFIG,
        warningThreshold: 0.30,
        criticalThreshold: 0.50,
        spikeDeltaThreshold: 0.06,
        spikePctThreshold: 20,
        sSysWarningThreshold: 0.25,
        sSysCriticalThreshold: 0.70,
        deltaDriftThreshold: 0.03,
        cSriFloorThreshold: 0.85,
        pDoomKernelCeilingPct: 0.10,
        circuitBreakerLatencyMs: 35,
        sensitivityProfile: 'ULTRA_SENSITIVE',
      });
    } else if (profile === 'STRESS_DRILL') {
      setDraft({
        ...DEFAULT_GSRI_CONFIG,
        warningThreshold: 0.60,
        criticalThreshold: 0.80,
        spikeDeltaThreshold: 0.15,
        spikePctThreshold: 50,
        sSysWarningThreshold: 0.50,
        sSysCriticalThreshold: 0.92,
        deltaDriftThreshold: 0.08,
        cSriFloorThreshold: 0.60,
        pDoomKernelCeilingPct: 0.25,
        circuitBreakerLatencyMs: 65,
        sensitivityProfile: 'STRESS_DRILL',
      });
    } else {
      setDraft({ ...DEFAULT_GSRI_CONFIG });
    }
  };

  const previewStatus =
    currentGSRI >= draft.criticalThreshold
      ? 'CRITICAL_BREACH'
      : currentGSRI >= draft.warningThreshold
      ? 'WARNING_ELEVATED'
      : 'NOMINAL';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gsri-threshold-modal-title"
      data-testid="gsri-threshold-config-modal"
    >
      <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-2xl w-full p-6 space-y-5 font-mono shadow-2xl my-auto">
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h3
              id="gsri-threshold-modal-title"
              className="text-sm font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-2"
            >
              <Sliders className="w-4 h-4" />
              Systemic Risk Alert Thresholds &amp; Circuit Breaker Configuration
            </h3>
            <p className="text-[11px] text-slate-400 mt-1">
              Customize G-SRI, S_sys, and drift alert thresholds alongside automated containment circuit breakers.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close threshold configuration modal"
            className="text-slate-400 hover:text-slate-100 p-1 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sensitivity Presets */}
        <div className="space-y-2">
          <div className="text-[10px] uppercase text-slate-400 font-bold">
            Sensitivity Presets
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => applyPreset('ULTRA_SENSITIVE')}
              className={`px-3 py-2 rounded-lg border text-left transition-colors ${
                draft.sensitivityProfile === 'ULTRA_SENSITIVE'
                  ? 'bg-rose-950/60 border-rose-500 text-rose-200 font-bold'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              Ultra-Sensitive
              <span className="block text-[10px] text-slate-400">G-SRI 0.30/0.50 • Δ 0.03</span>
            </button>
            <button
              type="button"
              onClick={() => applyPreset('CANONICAL_SGR028')}
              className={`px-3 py-2 rounded-lg border text-left transition-colors ${
                draft.sensitivityProfile === 'CANONICAL_SGR028'
                  ? 'bg-cyan-950/60 border-cyan-500 text-cyan-200 font-bold'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              Canonical SGR-028
              <span className="block text-[10px] text-slate-400">G-SRI 0.40/0.65 • Δ 0.05</span>
            </button>
            <button
              type="button"
              onClick={() => applyPreset('STRESS_DRILL')}
              className={`px-3 py-2 rounded-lg border text-left transition-colors ${
                draft.sensitivityProfile === 'STRESS_DRILL'
                  ? 'bg-amber-950/60 border-amber-500 text-amber-200 font-bold'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              Stress-Test Drill
              <span className="block text-[10px] text-slate-400">G-SRI 0.60/0.80 • Δ 0.08</span>
            </button>
          </div>
        </div>

        {/* Threshold Sliders */}
        <div className="space-y-3.5 bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-300">G-SRI Warning Gate</span>
                <span className="text-amber-400 font-bold">{draft.warningThreshold.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="0.15"
                max="0.75"
                step="0.01"
                data-testid="gsri-modal-warning-slider"
                value={draft.warningThreshold}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setDraft((prev) => ({
                    ...prev,
                    warningThreshold: val,
                    criticalThreshold: Math.max(prev.criticalThreshold, +(val + 0.05).toFixed(2)),
                    sensitivityProfile: 'CUSTOM',
                  }));
                }}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-300">G-SRI Critical SCRAM Gate</span>
                <span className="text-rose-400 font-bold">{draft.criticalThreshold.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="0.30"
                max="0.95"
                step="0.01"
                data-testid="gsri-modal-critical-slider"
                value={draft.criticalThreshold}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setDraft((prev) => ({
                    ...prev,
                    criticalThreshold: val,
                    warningThreshold: Math.min(prev.warningThreshold, +(val - 0.05).toFixed(2)),
                    sensitivityProfile: 'CUSTOM',
                  }));
                }}
                className="w-full accent-rose-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1 text-[11px]">
                <span className="text-slate-300">Composite S_sys Critical</span>
                <span className="text-rose-300 font-bold">
                  {(draft.sSysCriticalThreshold ?? 0.85).toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min="0.50"
                max="0.98"
                step="0.01"
                data-testid="ssys-modal-critical-slider"
                value={draft.sSysCriticalThreshold ?? 0.85}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    sSysCriticalThreshold: parseFloat(e.target.value),
                    sensitivityProfile: 'CUSTOM',
                  }))
                }
                className="w-full accent-rose-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1 text-[11px]">
                <span className="text-slate-300">Agent Drift Gate (Δ_drift)</span>
                <span className="text-amber-300 font-bold">
                  {(draft.deltaDriftThreshold ?? 0.05).toFixed(3)} rad/hr
                </span>
              </div>
              <input
                type="range"
                min="0.01"
                max="0.15"
                step="0.005"
                data-testid="drift-modal-threshold-slider"
                value={draft.deltaDriftThreshold ?? 0.05}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    deltaDriftThreshold: parseFloat(e.target.value),
                    sensitivityProfile: 'CUSTOM',
                  }))
                }
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-800">
            <div>
              <div className="flex justify-between mb-1 text-[11px]">
                <span className="text-slate-400">Rapid Spike Δ</span>
                <span className="text-cyan-300 font-bold">{draft.spikeDeltaThreshold.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="0.03"
                max="0.30"
                step="0.01"
                value={draft.spikeDeltaThreshold}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    spikeDeltaThreshold: parseFloat(e.target.value),
                    sensitivityProfile: 'CUSTOM',
                  }))
                }
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1 text-[11px]">
                <span className="text-slate-400">Spike % Jump</span>
                <span className="text-cyan-300 font-bold">+{draft.spikePctThreshold}%</span>
              </div>
              <input
                type="range"
                min="10"
                max="100"
                step="5"
                value={draft.spikePctThreshold}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    spikePctThreshold: parseInt(e.target.value, 10),
                    sensitivityProfile: 'CUSTOM',
                  }))
                }
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1 text-[11px]">
                <span className="text-slate-400">SCRAM SLA (ms)</span>
                <span className="text-emerald-300 font-bold">{draft.circuitBreakerLatencyMs ?? 48}ms</span>
              </div>
              <input
                type="range"
                min="20"
                max="120"
                step="2"
                data-testid="circuit-breaker-latency-slider"
                value={draft.circuitBreakerLatencyMs ?? 48}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    circuitBreakerLatencyMs: parseInt(e.target.value, 10),
                    sensitivityProfile: 'CUSTOM',
                  }))
                }
                className="w-full accent-emerald-400 cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Automated Circuit Breaker Triggers */}
        <div
          data-testid="circuit-breaker-triggers-section"
          className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2.5 text-[11px]"
        >
          <div className="text-[10px] uppercase text-cyan-400 font-bold flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5" /> Automated Circuit Breaker Triggers
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {[
              {
                key: 'autoScramOnCritical' as const,
                label: 'Auto-SCRAM Freeze on Critical G-SRI / S_sys Breach',
              },
              {
                key: 'autoFreezeDelegationOnDrift' as const,
                label: 'Cap EAIP Delegation Depth (L<=2) on Drift Breach',
              },
              {
                key: 'autoQuarantinePcrMismatch' as const,
                label: 'Auto-Cordon Enclave if TEE/TPM PCR_MATCH != TRUE',
              },
              {
                key: 'autoWormSnapshotOnTrigger' as const,
                label: 'Auto-Seal FIPS 204 WORM Batch on Circuit Break',
              },
            ].map((item) => (
              <label
                key={item.key}
                className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                  draft[item.key]
                    ? 'bg-slate-900 border-cyan-700/70 text-slate-200'
                    : 'bg-slate-950 border-slate-800 text-slate-500'
                }`}
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(draft[item.key])}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      [item.key]: e.target.checked,
                      sensitivityProfile: 'CUSTOM',
                    }))
                  }
                  className="accent-cyan-500"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Live Evaluation Preview */}
        <div
          className={`p-3 rounded-lg border text-xs flex items-center justify-between gap-3 ${
            previewStatus === 'CRITICAL_BREACH'
              ? 'bg-rose-950/40 border-rose-700 text-rose-200'
              : previewStatus === 'WARNING_ELEVATED'
              ? 'bg-amber-950/40 border-amber-700 text-amber-200'
              : 'bg-emerald-950/30 border-emerald-700 text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {previewStatus === 'NOMINAL' ? (
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            )}
            <span>
              Live G-SRI (<strong>{currentGSRI.toFixed(3)}</strong>) evaluates as{' '}
              <strong>{previewStatus}</strong> under these thresholds.
            </span>
          </div>
        </div>

        <div className="flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={() => applyPreset('CANONICAL_SGR028')}
            className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Defaults
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
            >
              Cancel
            </button>
            <button
              type="button"
              data-testid="save-gsri-thresholds-btn"
              onClick={() => {
                onSave(draft);
                onClose();
              }}
              className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" /> Save &amp; Apply Thresholds
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
