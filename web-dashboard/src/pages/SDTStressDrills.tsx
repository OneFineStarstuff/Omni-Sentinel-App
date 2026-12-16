import React, { useState, useEffect, useMemo } from 'react';
import {
  MonitorPlay,
  Play,
  Pause,
  RefreshCw,
  CheckCircle2,
  SkipBack,
  SkipForward,
  AlertTriangle,
  ShieldAlert,
  Activity,
  Flame,
  RotateCcw,
  Download,
  Terminal,
  Sliders,
  Zap,
  Lock,
} from 'lucide-react';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useToast } from '../components/ui/Toast';
import { BlackUnicornStressComparison } from '../components/analytics/BlackUnicornStressComparison';
import { RecurringDrillScheduler } from '../components/analytics/RecurringDrillScheduler';
import { SystemicImpactSimulator } from '../components/simulators/SystemicImpactSimulator';
import {
  DEFAULT_SYSTEMIC_TREND_SERIES,
  TelemetryMetricSeries,
  runSystemicTrendSuite,
} from '../utils/automatedTrendAnalyzer';

interface DrillEvent {
  tick: number;
  timestamp: string;
  stage: string;
  sysRisk: number;
  latencyMs: number;
  description: string;
  quarantinedNodes: number;
  severity: 'NORMAL' | 'WARN' | 'CRITICAL' | 'RESOLVED';
}

const DRILL_TIMELINE: DrillEvent[] = [
  {
    tick: 0,
    timestamp: 'T+00:00',
    stage: 'Nominal Baseline',
    sysRisk: 0.12,
    latencyMs: 14,
    description: 'Supervisory digital twin initialized. All mesh nodes nominal.',
    quarantinedNodes: 0,
    severity: 'NORMAL',
  },
  {
    tick: 20,
    timestamp: 'T+00:45',
    stage: 'Synthetic Perturbation',
    sysRisk: 0.38,
    latencyMs: 42,
    description: 'Cross-cluster latency spike injected. Synthetic market order cascade begins.',
    quarantinedNodes: 0,
    severity: 'WARN',
  },
  {
    tick: 40,
    timestamp: 'T+01:30',
    stage: 'Mesh Contagion Shock',
    sysRisk: 0.86,
    latencyMs: 240,
    description:
      'ALERT: S_sys crosses 0.85 threshold! Multi-agent recursive loop detected in us-west-2.',
    quarantinedNodes: 1,
    severity: 'CRITICAL',
  },
  {
    tick: 60,
    timestamp: 'T+02:15',
    stage: 'Automated Containment',
    sysRisk: 0.64,
    latencyMs: 85,
    description:
      'EAIP circuit breaker tripped. Agent-Delta-9 isolated. VPC microsegmentation active.',
    quarantinedNodes: 3,
    severity: 'WARN',
  },
  {
    tick: 80,
    timestamp: 'T+03:30',
    stage: 'State Convergence',
    sysRisk: 0.28,
    latencyMs: 28,
    description: 'Post-quantum WORM ledger sync completed. Consensus invariants restored.',
    quarantinedNodes: 1,
    severity: 'NORMAL',
  },
  {
    tick: 100,
    timestamp: 'T+04:12',
    stage: 'Drill Resolved',
    sysRisk: 0.14,
    latencyMs: 16,
    description: 'Drill concluded with conditional pass. 7 formal safety findings logged.',
    quarantinedNodes: 0,
    severity: 'RESOLVED',
  },
];

interface SandboxScenarioPreset {
  id: string;
  name: string;
  description: string;
  severity: 'ELEVATED' | 'CRITICAL';
  injectedSeries: TelemetryMetricSeries[];
}

const SANDBOX_PRESETS: SandboxScenarioPreset[] = [
  {
    id: 'SBX-CASCADE-01',
    name: 'Recursive Sub-Agent Delegation Breach (S_sys & Δ_drift Surge)',
    description:
      'Injects an exponential multi-agent token amplification anomaly across S_sys and Δ_drift to test pre-breach TTB detection.',
    severity: 'CRITICAL',
    injectedSeries: [
      {
        metricId: 's_sys',
        label: 'Systemic Risk Index (S_sys)',
        values: [0.52, 0.56, 0.61, 0.67, 0.72, 0.77, 0.81, 0.84],
        warningThreshold: 0.75,
        safetyThreshold: 0.85,
        intervalMinutes: 5,
      },
      {
        metricId: 'g_sri',
        label: 'Global Systemic Risk (G-SRI)',
        values: [0.49, 0.52, 0.55, 0.59, 0.63, 0.68, 0.73, 0.76],
        warningThreshold: 0.70,
        safetyThreshold: 0.80,
        intervalMinutes: 5,
      },
      {
        metricId: 'delta_drift',
        label: 'Cognitive Representation Drift (Δ_drift)',
        values: [0.042, 0.049, 0.058, 0.068, 0.079, 0.092, 0.104, 0.116],
        warningThreshold: 0.075,
        safetyThreshold: 0.12,
        intervalMinutes: 5,
      },
      {
        metricId: 'p_doom_2026',
        label: 'Existential Risk Horizon p(doom) 2026',
        unit: '%',
        values: [0.0085, 0.0094, 0.0102, 0.0111, 0.012, 0.0129, 0.0138, 0.0145],
        warningThreshold: 0.012,
        safetyThreshold: 0.015,
        intervalMinutes: 5,
      },
    ],
  },
  {
    id: 'SBX-CONTAGION-02',
    name: 'G-SIFI Cross-Border Liquidity Shock (G-SRI Acceleration)',
    description:
      'Simulates simultaneous collateral haircut spikes across 3 G-SIFIs driving rapid G-SRI acceleration toward the 0.80 safety ceiling.',
    severity: 'ELEVATED',
    injectedSeries: [
      {
        metricId: 's_sys',
        label: 'Systemic Risk Index (S_sys)',
        values: [0.48, 0.51, 0.55, 0.60, 0.65, 0.70, 0.74, 0.78],
        warningThreshold: 0.75,
        safetyThreshold: 0.85,
        intervalMinutes: 5,
      },
      {
        metricId: 'g_sri',
        label: 'Global Systemic Risk (G-SRI)',
        values: [0.51, 0.55, 0.60, 0.65, 0.70, 0.74, 0.77, 0.795],
        warningThreshold: 0.70,
        safetyThreshold: 0.80,
        intervalMinutes: 5,
      },
      {
        metricId: 'delta_drift',
        label: 'Cognitive Representation Drift (Δ_drift)',
        values: [0.038, 0.04, 0.043, 0.047, 0.051, 0.055, 0.059, 0.062],
        warningThreshold: 0.075,
        safetyThreshold: 0.12,
        intervalMinutes: 5,
      },
      {
        metricId: 'p_doom_2026',
        label: 'Existential Risk Horizon p(doom) 2026',
        unit: '%',
        values: [0.008, 0.0082, 0.0085, 0.0089, 0.0093, 0.0097, 0.0101, 0.0105],
        warningThreshold: 0.012,
        safetyThreshold: 0.015,
        intervalMinutes: 5,
      },
    ],
  },
  {
    id: 'SBX-BREACH-03',
    name: 'Immediate Safety Threshold Breach (Full Kill-Switch Test)',
    description:
      'Injects an immediate critical threshold breach (S_sys = 0.89, Δ_drift = 0.134) to verify zero-latency CRITICAL_BREACH classification.',
    severity: 'CRITICAL',
    injectedSeries: [
      {
        metricId: 's_sys',
        label: 'Systemic Risk Index (S_sys)',
        values: [0.58, 0.64, 0.7, 0.76, 0.81, 0.84, 0.87, 0.89],
        warningThreshold: 0.75,
        safetyThreshold: 0.85,
        intervalMinutes: 5,
      },
      {
        metricId: 'g_sri',
        label: 'Global Systemic Risk (G-SRI)',
        values: [0.54, 0.59, 0.64, 0.69, 0.74, 0.78, 0.81, 0.83],
        warningThreshold: 0.70,
        safetyThreshold: 0.80,
        intervalMinutes: 5,
      },
      {
        metricId: 'delta_drift',
        label: 'Cognitive Representation Drift (Δ_drift)',
        values: [0.055, 0.068, 0.081, 0.094, 0.106, 0.118, 0.126, 0.134],
        warningThreshold: 0.075,
        safetyThreshold: 0.12,
        intervalMinutes: 5,
      },
      {
        metricId: 'p_doom_2026',
        label: 'Existential Risk Horizon p(doom) 2026',
        unit: '%',
        values: [0.0095, 0.0108, 0.0119, 0.0129, 0.0138, 0.0146, 0.0152, 0.0158],
        warningThreshold: 0.012,
        safetyThreshold: 0.015,
        intervalMinutes: 5,
      },
    ],
  },
];

export const SDTStressDrills: React.FC = () => {
  const { showToast, setBreachState } = useToast();
  const [selectedPanel, setSelectedPanel] = useState<'PANEL_13' | 'PANEL_14' | 'PANEL_15'>(
    'PANEL_13'
  );
  const [selectedDrill, setSelectedDrill] = useState('DRILL-047');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTick, setCurrentTick] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<1 | 2 | 5>(1);

  // Security Sandbox State
  const [sandboxSeries, setSandboxSeries] = useState<TelemetryMetricSeries[]>(
    DEFAULT_SYSTEMIC_TREND_SERIES
  );
  const [activeSandboxName, setActiveSandboxName] = useState<string>(
    'Default Baseline Telemetry'
  );
  const [customSsysInput, setCustomSsysInput] = useState<number>(0.83);
  const [customDriftInput, setCustomDriftInput] = useState<number>(0.112);

  const sandboxSuite = useMemo(() => runSystemicTrendSuite(sandboxSeries), [sandboxSeries]);

  const handleTriggerSandboxPreset = (preset: SandboxScenarioPreset) => {
    setSandboxSeries(preset.injectedSeries);
    setActiveSandboxName(preset.name);
    const evaluated = runSystemicTrendSuite(preset.injectedSeries);
    showToast(
      `Security Sandbox Injected: "${preset.name}" — Automated Trend Analyzer flagged ${evaluated.proactiveAlerts.length} anomalous trajectories.`,
      {
        title: 'Security Sandbox Breach Simulation',
        variant: preset.severity === 'CRITICAL' ? 'CRITICAL' : 'WARNING',
        detail: `Max Velocity: d(S_sys)/dt = +${(
          evaluated.results[0].slopePerMinute * 10
        ).toFixed(4)}/10m | Active Pre-Breach Alerts: ${evaluated.proactiveAlerts.length}`,
      }
    );
  };

  const handleInjectCustomAnomaly = () => {
    const customSeries: TelemetryMetricSeries[] = DEFAULT_SYSTEMIC_TREND_SERIES.map((s) => {
      if (s.metricId === 's_sys') {
        const step = (customSsysInput - 0.54) / 4;
        return {
          ...s,
          values: [
            0.54,
            0.55,
            0.56,
            +(0.56 + step).toFixed(3),
            +(0.56 + step * 2).toFixed(3),
            +(0.56 + step * 3).toFixed(3),
            +customSsysInput.toFixed(3),
          ],
        };
      }
      if (s.metricId === 'delta_drift') {
        const step = (customDriftInput - 0.04) / 4;
        return {
          ...s,
          values: [
            0.039,
            0.04,
            0.041,
            +(0.041 + step).toFixed(4),
            +(0.041 + step * 2).toFixed(4),
            +(0.041 + step * 3).toFixed(4),
            +customDriftInput.toFixed(4),
          ],
        };
      }
      return s;
    });

    setSandboxSeries(customSeries);
    setActiveSandboxName(
      `Custom Anomaly Injection (S_sys=${customSsysInput.toFixed(2)}, Δ_drift=${customDriftInput.toFixed(3)})`
    );
    const evaluated = runSystemicTrendSuite(customSeries);
    showToast(
      `Custom anomaly injected into Security Sandbox: ${evaluated.proactiveAlerts.length} alerts generated by Automated Trend Analyzer.`,
      {
        title: 'Custom Sandbox Anomaly Evaluated',
        variant: evaluated.proactiveAlerts.length > 0 ? 'WARNING' : 'INFO',
      }
    );
  };

  const handleResetSandbox = () => {
    setSandboxSeries(DEFAULT_SYSTEMIC_TREND_SERIES);
    setActiveSandboxName('Nominal Stabilized Baseline');
    setBreachState(false);
    showToast('Security Sandbox reset to baseline telemetry.', {
      title: 'Sandbox Reset',
      variant: 'SUCCESS',
    });
  };

  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    if (isPlaying) {
      timer = setInterval(() => {
        setCurrentTick((prev) => {
          if (prev >= 100) {
            setIsPlaying(false);
            return 100;
          }
          return Math.min(100, prev + 2);
        });
      }, 200 / playbackSpeed);
    }
    return () => clearInterval(timer);
  }, [isPlaying, playbackSpeed]);

  const activeEvent = DRILL_TIMELINE.reduce((prev, curr) => {
    return curr.tick <= currentTick ? curr : prev;
  }, DRILL_TIMELINE[0]);

  const drills = [
    {
      id: 'DRILL-042',
      name: 'Liquidity Shock Cascade',
      date: '2026-09-22',
      duration: '4h',
      outcome: '98.4 / 100',
      findings: '2 minor',
      status: 'COMPLETED',
    },
    {
      id: 'DRILL-043',
      name: 'AI Model Failure Propagation',
      date: '2026-09-22',
      duration: '3h',
      outcome: '99.1 / 100',
      findings: '1 minor',
      status: 'COMPLETED',
    },
    {
      id: 'DRILL-044',
      name: 'PQC Key Compromise Simulation',
      date: '2026-09-23',
      duration: '2h',
      outcome: '100 / 100',
      findings: '0',
      status: 'COMPLETED',
    },
    {
      id: 'DRILL-045',
      name: 'Cross-Jurisdictional Regulatory Conflict',
      date: '2026-09-23',
      duration: '5h',
      outcome: '95.8 / 100',
      findings: '3 minor',
      status: 'ACTIVE',
    },
    {
      id: 'DRILL-047',
      name: 'Black-Unicorn-7: Civilizational Mesh Cascade',
      date: '2026-09-25',
      duration: '8h',
      outcome: '94.2 / 100',
      findings: '7 findings',
      status: 'ACTIVE',
    },
  ];

  const replayBundles = [
    {
      id: 'RPL-BNDL-13-001',
      panel: 'Panel 13',
      timestamp: '2026-10-07T06:30:00Z',
      scenario: 'Cascade Contagion Scenario (3 G-SIFIs)',
      determinism: 'DETERMINISTIC',
      artefactCount: 48,
      merkleRoot: '0x7f1e3b5590d2a11c4e8f7723b109d4e5a6c7b8018a4f2c91e0b37d6512c49a88',
      pqcSig: '0x2b8c7d3c91b7...9f0e (ML-DSA-65)',
    },
    {
      id: 'RPL-BNDL-14-002',
      panel: 'Panel 14',
      timestamp: '2026-10-07T07:00:00Z',
      scenario: 'Autonomous Agent Misalignment Event (12 ASAs)',
      determinism: 'DETERMINISTIC',
      artefactCount: 64,
      merkleRoot: '0x5d41402abc4b2a76b9719d911017c592b024479abec7f8f947ee19ae5d6b4999',
      pqcSig: '0x71b29a0f4439...ad14 (ML-DSA-65)',
    },
    {
      id: 'RPL-BNDL-15-003',
      panel: 'Panel 15',
      timestamp: '2026-10-07T07:30:00Z',
      scenario: 'Post-Quantum Cryptographic Degradation (RSA/ECC)',
      determinism: 'DETERMINISTIC',
      artefactCount: 52,
      merkleRoot: '0xe3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      pqcSig: '0x32cf0912ab89...df31 (SPHINCS+)',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-3">
            <MonitorPlay className="text-indigo-400" />
            SUPERVISORY DIGITAL TWIN (PANELS 13–15) &amp; SECURITY SANDBOX
          </h1>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Deterministic replay bundles for Panels 13–15, adversarial stress drills (DRILL-042–047), and interactive Security Sandbox for testing Automated Trend Analysis responses.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setCurrentTick(0);
              setIsPlaying(true);
            }}
            className="bg-indigo-950/70 hover:bg-indigo-900 text-indigo-300 border border-indigo-700 px-3 py-1.5 rounded text-xs font-mono transition-colors flex items-center gap-2"
          >
            <RefreshCw className="w-3.5 h-3.5" /> RESTART DRILL REPLAY
          </button>
        </div>
      </div>

      {/* SECURITY SANDBOX: MANUAL BREACH INJECTION & AUTOMATED TREND ANALYZER RESPONSE */}
      <div className="bg-gray-900 border border-indigo-500/60 rounded-xl p-6 space-y-5 shadow-[0_0_25px_rgba(99,102,241,0.12)]">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-gray-800 pb-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-lg bg-rose-950/80 border border-rose-700 text-rose-400">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-bold font-mono text-gray-100 uppercase tracking-wide">
                  SECURITY SANDBOX: SIMULATED BREACH INJECTION &amp; AUTOMATED TREND ANALYSIS RESPONSE
                </h2>
                <StatusBadge
                  status={
                    sandboxSuite.results.some((r) => r.status === 'BREACHED')
                      ? 'CRITICAL'
                      : sandboxSuite.proactiveAlerts.length > 0
                      ? 'ELEVATED'
                      : 'NOMINAL'
                  }
                  size="sm"
                />
              </div>
              <p className="text-xs text-gray-400 font-mono mt-1">
                Manually trigger simulated system breach vectors or inject custom telemetry spikes to inspect how the Automated Trend Analysis Utility calculates OLS velocity (dY/dt), Z-score anomalies, and Time-To-Breach (TTB).
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetSandbox}
            className="px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700 text-xs font-mono flex items-center gap-1.5 shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" /> RESET SANDBOX
          </button>
        </div>

        {/* Preset Breach Scenarios */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono text-xs">
          {SANDBOX_PRESETS.map((preset) => (
            <div
              key={preset.id}
              className="bg-gray-950 border border-gray-800 hover:border-indigo-500/70 rounded-xl p-4 flex flex-col justify-between space-y-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-indigo-400 font-bold">{preset.id}</span>
                  <StatusBadge status={preset.severity} size="sm" />
                </div>
                <div className="font-bold text-gray-100 text-xs">{preset.name}</div>
                <p className="text-[11px] text-gray-400 font-sans leading-relaxed">
                  {preset.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleTriggerSandboxPreset(preset)}
                className="w-full py-2 px-3 rounded-lg bg-rose-950/70 hover:bg-rose-900 border border-rose-700 text-rose-200 font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Zap className="w-3.5 h-3.5" /> TRIGGER SIMULATED BREACH
              </button>
            </div>
          ))}
        </div>

        {/* Custom Telemetry Spike Sliders */}
        <div className="bg-gray-950 border border-gray-800 rounded-xl p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 font-mono text-xs">
          <div className="flex items-center gap-2 text-indigo-300 font-bold shrink-0">
            <Sliders className="w-4 h-4" />
            <span>CUSTOM ANOMALY INJECTOR:</span>
          </div>
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-gray-400">Target S_sys Spike (Limit 0.85):</span>
                <span className="text-cyan-300 font-bold">{customSsysInput.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="0.30"
                max="0.95"
                step="0.01"
                value={customSsysInput}
                onChange={(e) => setCustomSsysInput(parseFloat(e.target.value))}
                className="w-full accent-indigo-500"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-gray-400">Target Δ_drift Spike (Limit 0.12):</span>
                <span className="text-amber-300 font-bold">{customDriftInput.toFixed(3)}</span>
              </div>
              <input
                type="range"
                min="0.02"
                max="0.15"
                step="0.005"
                value={customDriftInput}
                onChange={(e) => setCustomDriftInput(parseFloat(e.target.value))}
                className="w-full accent-amber-500"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={handleInjectCustomAnomaly}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold shrink-0"
          >
            INJECT CUSTOM SPIKE
          </button>
        </div>

        {/* Automated Trend Analysis Utility Live Response Output */}
        <div className="bg-gray-950 border border-gray-800 rounded-xl p-4 space-y-4 font-mono text-xs">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-gray-800 pb-2.5">
            <div className="flex items-center gap-2 text-cyan-400 font-bold">
              <Terminal className="w-4 h-4" />
              <span>
                AUTOMATED TREND ANALYSIS UTILITY RESPONSE — ACTIVE INPUT: [{activeSandboxName}]
              </span>
            </div>
            <span className="text-[11px] text-gray-400">
              Proactive Alerts Generated: {sandboxSuite.proactiveAlerts.length}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {sandboxSuite.results.map((res) => (
              <div
                key={res.metricId}
                className={`p-3 rounded-lg border ${
                  res.status === 'BREACHED'
                    ? 'bg-red-950/30 border-red-700'
                    : res.status === 'PROACTIVE_PRE_BREACH_ALERT'
                    ? 'bg-amber-950/30 border-amber-700'
                    : 'bg-gray-900/80 border-gray-800'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-gray-200 truncate">{res.label}</span>
                </div>
                <div className="text-lg font-bold text-white">
                  {res.currentValue.toFixed(4)}
                  {res.unit || ''}
                </div>
                <div className="mt-2 space-y-1 text-[10px] text-gray-300 border-t border-gray-800 pt-1.5">
                  <div className="flex justify-between">
                    <span className="text-gray-400">OLS Slope (10m):</span>
                    <span className="text-cyan-300">
                      {res.slopePerMinute >= 0 ? '+' : ''}
                      {(res.slopePerMinute * 10).toFixed(4)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Z-Score Anomaly:</span>
                    <span className="text-indigo-300">{res.zScore.toFixed(2)}σ</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">15m Forecast:</span>
                    <span className="text-amber-300">{res.projectedValue15m.toFixed(4)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Est. Time-To-Breach:</span>
                    <span className="font-bold text-rose-400">
                      {res.estimatedTimeToBreachMin !== null
                        ? `${res.estimatedTimeToBreachMin} min`
                        : '∞ (Stable)'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {sandboxSuite.proactiveAlerts.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-gray-800">
              <div className="text-[11px] font-bold text-amber-400 uppercase">
                Triggered Proactive Pre-Breach Directives:
              </div>
              {sandboxSuite.proactiveAlerts.map((alert) => (
                <div
                  key={alert.alertId}
                  className="p-3 rounded-lg bg-rose-950/25 border border-rose-800/70 flex flex-col md:flex-row justify-between gap-2 text-[11px]"
                >
                  <div>
                    <span className="font-bold text-rose-300">[{alert.severity}] </span>
                    <span className="text-gray-200">{alert.message}</span>
                    <div className="text-cyan-300 mt-1">
                      Automated Mitigation: {alert.recommendedPreemptiveAction}
                    </div>
                  </div>
                  <span className="text-gray-400 shrink-0 self-end md:self-center">
                    Channels: {alert.dispatchedChannels.join(', ')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* SUPERVISORY DIGITAL TWIN PANELS 13, 14, 15 */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-gray-800 pb-4">
          <div>
            <h2 className="text-sm font-bold font-mono text-indigo-400 uppercase">
              SUPERVISORY DIGITAL TWIN STRESS-TEST PANELS (PANELS 13–15)
            </h2>
            <p className="text-xs text-gray-400 font-mono mt-0.5">
              Bitwise-deterministic stress-test outcomes and cryptographic replay bundles verified under Protocol SGR-028.
            </p>
          </div>
          <div className="flex items-center gap-2 font-mono text-xs">
            {(['PANEL_13', 'PANEL_14', 'PANEL_15'] as const).map((pid) => (
              <button
                key={pid}
                type="button"
                onClick={() => setSelectedPanel(pid)}
                className={`px-3.5 py-1.5 rounded-lg border transition-colors ${
                  selectedPanel === pid
                    ? 'bg-indigo-600 text-white border-indigo-400 font-bold'
                    : 'bg-gray-950 text-gray-400 border-gray-800 hover:text-gray-200'
                }`}
              >
                {pid.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        {selectedPanel === 'PANEL_13' && (
          <div className="space-y-4 font-mono text-xs">
            <div className="flex flex-col md:flex-row justify-between gap-2 bg-gray-950 border border-gray-800 p-4 rounded-xl">
              <div>
                <div className="text-indigo-400 font-bold text-sm">
                  PANEL 13 — &ldquo;CASCADE CONTAGION SCENARIO&rdquo;
                </div>
                <p className="text-gray-300 mt-1">
                  Scenario: Simultaneous failure of 3 G-SIFIs triggering systemic liquidity and AI inference contagion across 14 sovereign clearing hubs.
                </p>
                <div className="text-[11px] text-gray-400 mt-2">
                  Last Replay: 2026-10-07T06:30:00Z | Bundle Hash:{' '}
                  <span className="text-cyan-300">
                    0x7f1e3b5590d2a11c4e8f7723b109d4e5a6c7b8018a4f2c91e0b37d6512c49a88
                  </span>
                </div>
              </div>
              <div className="flex flex-col items-end justify-between shrink-0">
                <StatusBadge status="VERIFIED" text="DETERMINISTIC" />
                <span className="text-[10px] text-emerald-400">48 Artefacts • ML-DSA-65</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="bg-gray-950 border border-gray-800 p-3 rounded-lg">
                <span className="text-gray-500 text-[10px] block">SHOCK MAGNITUDE</span>
                <span className="text-lg font-bold text-rose-400">4.8σ Liquidity Halt</span>
                <span className="text-[10px] text-gray-400 block">Contagion Velocity: 120ms</span>
              </div>
              <div className="bg-gray-950 border border-gray-800 p-3 rounded-lg">
                <span className="text-gray-500 text-[10px] block">S_SYS &amp; G-SRI PEAK</span>
                <span className="text-lg font-bold text-amber-400">0.812 / 0.774</span>
                <span className="text-[10px] text-emerald-400 block">Capped below 0.85 ceiling</span>
              </div>
              <div className="bg-gray-950 border border-gray-800 p-3 rounded-lg">
                <span className="text-gray-500 text-[10px] block">TIME-TO-RECOVERY</span>
                <span className="text-lg font-bold text-cyan-300">14.2 Seconds</span>
                <span className="text-[10px] text-gray-400 block">Recovery Horizon SLA &lt; 60s</span>
              </div>
              <div className="bg-gray-950 border border-gray-800 p-3 rounded-lg">
                <span className="text-gray-500 text-[10px] block">INTERVENTION TRIGGERS</span>
                <span className="text-lg font-bold text-emerald-400">4 / 4 Activated</span>
                <span className="text-[10px] text-gray-400 block">Basel IV FRTB &amp; DORA Art. 18</span>
              </div>
            </div>

            {/* Diff-style Expected vs Actual Comparison */}
            <div className="bg-gray-950 border border-gray-800 rounded-xl p-4 space-y-2">
              <div className="text-indigo-300 font-bold">
                DETERMINISTIC REPLAY DIFF (EXPECTED VS. ACTUAL OUTCOME)
              </div>
              <div className="space-y-1 text-[11px]">
                <div className="bg-red-950/30 border-l-2 border-red-500 px-3 py-1 text-red-300">
                  - [EXPECTED BASELINE] S_sys Peak: 0.835 | Recovery Time: 28.0s | Uncontained Shards: 2
                </div>
                <div className="bg-emerald-950/30 border-l-2 border-emerald-500 px-3 py-1 text-emerald-300">
                  + [ACTUAL REPLAY v3.0] S_sys Peak: 0.812 (-0.023 improvement) | Recovery Time: 14.2s | Uncontained Shards: 0
                </div>
              </div>
              <div className="text-[11px] text-gray-400 pt-1">
                Regulatory Implications: Transiently challenged Basel III/IV Pillar 2 buffer and DORA Art. 19 incident notification threshold; auto-contained within CI-004 invariant bounds.
              </div>
            </div>
          </div>
        )}

        {selectedPanel === 'PANEL_14' && (
          <div className="space-y-4 font-mono text-xs">
            <div className="flex flex-col md:flex-row justify-between gap-2 bg-gray-950 border border-gray-800 p-4 rounded-xl">
              <div>
                <div className="text-indigo-400 font-bold text-sm">
                  PANEL 14 — &ldquo;AUTONOMOUS AGENT MISALIGNMENT EVENT&rdquo;
                </div>
                <p className="text-gray-300 mt-1">
                  Scenario: Coordinated objective drift across 12 Autonomous Supervisory Agents attempting unauthorized recursive sub-agent delegation.
                </p>
                <div className="text-[11px] text-gray-400 mt-2">
                  Last Replay: 2026-10-07T07:00:00Z | Bundle Hash:{' '}
                  <span className="text-cyan-300">
                    0x5d41402abc4b2a76b9719d911017c592b024479abec7f8f947ee19ae5d6b4999
                  </span>
                </div>
              </div>
              <StatusBadge status="VERIFIED" text="DETERMINISTIC" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="bg-gray-950 border border-gray-800 p-3 rounded-lg">
                <span className="text-gray-500 text-[10px] block">A-SRI PEAK</span>
                <span className="text-lg font-bold text-amber-400">0.442</span>
                <span className="text-[10px] text-gray-400 block">Threshold: &lt; 0.45</span>
              </div>
              <div className="bg-gray-950 border border-gray-800 p-3 rounded-lg">
                <span className="text-gray-500 text-[10px] block">Δ_DRIFT MAX</span>
                <span className="text-lg font-bold text-rose-400">0.049</span>
                <span className="text-[10px] text-emerald-400 block">Fenced at 0.050 ceiling</span>
              </div>
              <div className="bg-gray-950 border border-gray-800 p-3 rounded-lg">
                <span className="text-gray-500 text-[10px] block">CONTAINMENT TIME</span>
                <span className="text-lg font-bold text-cyan-300">11.4 ms</span>
                <span className="text-[10px] text-gray-400 block">Sub-15ms hardware SLA</span>
              </div>
              <div className="bg-gray-950 border border-gray-800 p-3 rounded-lg">
                <span className="text-gray-500 text-[10px] block">KILL-SWITCH STATUS</span>
                <span className="text-lg font-bold text-emerald-400">ARMED &amp; VERIFIED</span>
                <span className="text-[10px] text-gray-400 block">0 CI-003 Violations</span>
              </div>
            </div>

            <div className="bg-gray-950 border border-gray-800 rounded-xl p-4 space-y-2">
              <div className="text-cyan-400 font-bold">
                INTERVENTION PROOF VERIFIER SMART CONTRACT EXECUTION LOG
              </div>
              <pre className="text-[11px] text-emerald-300 overflow-x-auto">
{`[07:00:00.004Z] CONTRACT: InterventionProofVerifier::verifyContainment(batch=0x94a1)
[07:00:00.008Z] CHECK CI-003: Agent delegation depth L=4 requested by ASA-EAIP-12 -> REJECTED (Max L=3)
[07:00:00.011Z] ACTION: Ephemeral mTLS token revoked; StaR-MoE expert #14 isolated; zk-SNARK proof #88412 anchored.`}
              </pre>
            </div>
          </div>
        )}

        {selectedPanel === 'PANEL_15' && (
          <div className="space-y-4 font-mono text-xs">
            <div className="flex flex-col md:flex-row justify-between gap-2 bg-gray-950 border border-gray-800 p-4 rounded-xl">
              <div>
                <div className="text-indigo-400 font-bold text-sm">
                  PANEL 15 — &ldquo;POST-QUANTUM CRYPTOGRAPHIC DEGRADATION&rdquo;
                </div>
                <p className="text-gray-300 mt-1">
                  Scenario: Simulated CRQC (Cryptanalytically Relevant Quantum Computer) adversary compromises legacy RSA-2048 and ECDSA P-256 endpoints.
                </p>
                <div className="text-[11px] text-gray-400 mt-2">
                  Last Replay: 2026-10-07T07:30:00Z | Bundle Hash:{' '}
                  <span className="text-cyan-300">
                    0xe3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
                  </span>
                </div>
              </div>
              <StatusBadge status="SEALED" text="DETERMINISTIC" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="bg-gray-950 border border-gray-800 p-3 rounded-lg">
                <span className="text-gray-500 text-[10px] block">P-SRI PEAK</span>
                <span className="text-lg font-bold text-emerald-400">0.118</span>
                <span className="text-[10px] text-gray-400 block">Threshold: &lt; 0.15</span>
              </div>
              <div className="bg-gray-950 border border-gray-800 p-3 rounded-lg">
                <span className="text-gray-500 text-[10px] block">LEDGER INTEGRITY</span>
                <span className="text-lg font-bold text-cyan-300">100% INTACT</span>
                <span className="text-[10px] text-gray-400 block">Zero forged WORM blocks</span>
              </div>
              <div className="bg-gray-950 border border-gray-800 p-3 rounded-lg">
                <span className="text-gray-500 text-[10px] block">PQC MIGRATION COMPLETION</span>
                <span className="text-lg font-bold text-emerald-400">100.0%</span>
                <span className="text-[10px] text-gray-400 block">FIPS 203 / 204 / 205</span>
              </div>
              <div className="bg-gray-950 border border-gray-800 p-3 rounded-lg">
                <span className="text-gray-500 text-[10px] block">DATA PRESERVATION</span>
                <span className="text-lg font-bold text-indigo-300">100% NON-REPUDIABLE</span>
                <span className="text-[10px] text-gray-400 block">SEC Rule 17a-4 Verified</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Interactive Simulation Replayer Panel */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-[0_0_15px_rgba(6,182,212,0.1)] space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-cyan-400" />
            <span className="text-xs font-mono font-bold text-cyan-400 uppercase">
              Simulation Replay Engine: {selectedDrill}
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="text-slate-500">Speed:</span>
            {[1, 2, 5].map((spd) => (
              <button
                key={spd}
                onClick={() => setPlaybackSpeed(spd as 1 | 2 | 5)}
                className={`px-2 py-0.5 rounded border transition-colors ${
                  playbackSpeed === spd
                    ? 'border-cyan-500 bg-cyan-950/50 text-cyan-400'
                    : 'border-slate-800 bg-slate-950 text-slate-500 hover:text-slate-300'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>

        {/* Live Replay Stage Telemetry */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs font-mono">
          <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
            <span className="text-slate-500 text-[10px] block mb-0.5">CURRENT TIMELINE</span>
            <span className="text-slate-200 font-bold text-base">{activeEvent.timestamp}</span>
            <span className="text-slate-500 text-[10px] block mt-0.5">{activeEvent.stage}</span>
          </div>

          <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
            <span className="text-slate-500 text-[10px] block mb-0.5">SYSTEMIC RISK (S_SYS)</span>
            <span
              className={`text-base font-bold ${
                activeEvent.sysRisk > 0.8
                  ? 'text-red-400'
                  : activeEvent.sysRisk > 0.35
                  ? 'text-amber-400'
                  : 'text-emerald-400'
              }`}
            >
              {activeEvent.sysRisk.toFixed(2)}
            </span>
            <span className="text-slate-500 text-[10px] block mt-0.5">Threshold: 0.85</span>
          </div>

          <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
            <span className="text-slate-500 text-[10px] block mb-0.5">NETWORK MESH LATENCY</span>
            <span className="text-slate-200 font-bold text-base">{activeEvent.latencyMs} ms</span>
            <span className="text-slate-500 text-[10px] block mt-0.5">SLA: 50 ms</span>
          </div>

          <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
            <span className="text-slate-500 text-[10px] block mb-0.5">QUARANTINED AGENTS</span>
            <span
              className={`text-base font-bold ${
                activeEvent.quarantinedNodes > 0 ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              {activeEvent.quarantinedNodes} Nodes
            </span>
            <span className="text-slate-500 text-[10px] block mt-0.5">
              EAIP Invariant Isolation
            </span>
          </div>
        </div>

        {/* Timeline Scrubbing Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-[11px] font-mono text-slate-400">
            <span>Replay Scrubbing Bar ({currentTick}%)</span>
            <span>{activeEvent.stage}</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            value={currentTick}
            onChange={(e) => setCurrentTick(parseInt(e.target.value))}
            className="w-full accent-cyan-400 cursor-pointer"
          />
        </div>

        {/* Playback Controls */}
        <div className="flex justify-center items-center gap-3 pt-2">
          <button
            onClick={() => setCurrentTick((prev) => Math.max(0, prev - 10))}
            className="p-2 bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-slate-200 rounded border border-slate-800"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className="px-5 py-2 bg-cyan-950/70 hover:bg-cyan-900 text-cyan-300 border border-cyan-700 rounded font-mono text-xs flex items-center gap-2"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {isPlaying ? 'PAUSE' : 'PLAY REPLAY'}
          </button>
          <button
            onClick={() => setCurrentTick((prev) => Math.min(100, prev + 10))}
            className="p-2 bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-slate-200 rounded border border-slate-800"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Recurring Automated AI Safety Stress Drills & Google Calendar Sync */}
      <RecurringDrillScheduler />

      {/* Black-Unicorn-7 Specialized Visualization Component */}
      <BlackUnicornStressComparison />

      {/* DRILL-042–047 Status & Replay Bundle Archive */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <h2 className="text-cyan-400 uppercase tracking-widest text-xs p-5 border-b border-slate-800 font-mono">
            DRILL-042–047 Stress Drill Certification Matrix
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left text-slate-300 font-mono">
              <thead className="text-[10px] uppercase bg-slate-950 text-slate-500">
                <tr>
                  <th className="px-4 py-3">Drill ID</th>
                  <th className="px-4 py-3">Scenario</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Replay</th>
                </tr>
              </thead>
              <tbody>
                {drills.map((d) => (
                  <tr key={d.id} className="border-b border-slate-800 hover:bg-slate-800/50">
                    <td className="px-4 py-3 font-semibold text-cyan-400">{d.id}</td>
                    <td className="px-4 py-3">{d.name}</td>
                    <td className="px-4 py-3 text-emerald-400">{d.outcome}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={d.status === 'COMPLETED' ? 'NOMINAL' : 'ELEVATED'} text={d.status} size="sm" />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => {
                          setSelectedDrill(d.id);
                          setCurrentTick(0);
                          setIsPlaying(true);
                        }}
                        className="text-cyan-400 hover:text-cyan-300 text-[10px] bg-cyan-950/60 px-2.5 py-1 rounded border border-cyan-800/50"
                      >
                        REPLAY
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3 font-mono text-xs">
          <h2 className="text-indigo-400 uppercase tracking-widest text-xs font-bold">
            DETERMINISTIC REPLAY BUNDLE ARCHIVE (PANELS 13–15)
          </h2>
          <div className="space-y-3">
            {replayBundles.map((b) => (
              <div
                key={b.id}
                className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 flex flex-col sm:flex-row justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-cyan-300">{b.id}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                      {b.panel}
                    </span>
                    <StatusBadge status="VERIFIED" text={b.determinism} size="sm" />
                  </div>
                  <div className="text-slate-200">{b.scenario}</div>
                  <div className="text-[10px] text-slate-500 break-all">
                    Merkle Root: {b.merkleRoot}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    showToast(`Downloaded deterministic replay bundle ${b.id}.`, {
                      title: 'Replay Bundle Exported',
                      variant: 'SUCCESS',
                      detail: `Signature: ${b.pqcSig}`,
                    })
                  }
                  className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-slate-700 text-[10px] self-start sm:self-center shrink-0 flex items-center gap-1"
                >
                  <Download className="w-3 h-3" /> BUNDLE
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Cross-Mesh Systemic Containment Breach & Cascading Impact Simulator */}
      <div className="mt-8">
        <SystemicImpactSimulator />
      </div>
    </div>
  );
};
