import React, { useState, useMemo } from 'react';
import {
  Sliders,
  RotateCcw,
  TrendingUp,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Activity,
  Cpu,
  Layers,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  Cell,
} from 'recharts';
import { StatusBadge } from '../ui/StatusBadge';

export interface WhatIfScenarioVariables {
  gSri: number; // Global Systemic Risk Index (0.05 - 0.95)
  cSri: number; // Contagion / Containment Risk Index (0.05 - 0.95)
  aSri: number; // Autonomous Agent SRI (0.05 - 0.95)
  cgrI: number; // Constitutional Governance Risk Index (0.01 - 0.80)
  pSri: number; // Post-Quantum Exposure SRI (0.01 - 0.50)
  deltaDrift: number; // Semantic / Reward Drift (0.005 - 0.200)
  rteeCoherencePct: number; // Enclave Attestation Coherence % (85 - 100)
  delegationDepth: number; // EAIP Sub-Agent Delegation Depth L (1 - 6)
}

const BASELINE_VARIABLES: WhatIfScenarioVariables = {
  gSri: 0.312,
  cSri: 0.218,
  aSri: 0.388,
  cgrI: 0.142,
  pSri: 0.084,
  deltaDrift: 0.038,
  rteeCoherencePct: 99.4,
  delegationDepth: 3,
};

interface ScenarioPreset {
  id: string;
  name: string;
  badge: string;
  description: string;
  variables: WhatIfScenarioVariables;
}

const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'baseline',
    name: 'Nominal Phase VI-δ Baseline',
    badge: 'NOMINAL',
    description: 'Current production telemetry with L≤3 delegation cap and 99.4% RTEE quote coherence.',
    variables: BASELINE_VARIABLES,
  },
  {
    id: 'gsifi-shock',
    name: 'G-SIFI Cross-Border Liquidity Shock',
    badge: 'ELEVATED',
    description: 'Simultaneous settlement latency spike across 3 G-SIFIs elevating G-SRI and C-SRI contagion coupling.',
    variables: {
      gSri: 0.64,
      cSri: 0.52,
      aSri: 0.44,
      cgrI: 0.21,
      pSri: 0.11,
      deltaDrift: 0.052,
      rteeCoherencePct: 98.2,
      delegationDepth: 3,
    },
  },
  {
    id: 'agent-cascade',
    name: 'Unbounded Sub-Agent Cascade (L=5)',
    badge: 'CRITICAL',
    description: 'Recursive autonomous delegation depth surge to L=5 with StaR-MoE routing drift exceeding 0.11.',
    variables: {
      gSri: 0.58,
      cSri: 0.68,
      aSri: 0.82,
      cgrI: 0.39,
      pSri: 0.14,
      deltaDrift: 0.115,
      rteeCoherencePct: 94.5,
      delegationDepth: 5,
    },
  },
  {
    id: 'safeguard-lock',
    name: 'Maximum Constitutional Safeguard Lock',
    badge: 'SAFEGUARD',
    description: 'Hardware-enforced L=1 delegation lock, 100% RTEE PCR verification, and zero-drift checkpoint rollback.',
    variables: {
      gSri: 0.18,
      cSri: 0.11,
      aSri: 0.15,
      cgrI: 0.06,
      pSri: 0.04,
      deltaDrift: 0.01,
      rteeCoherencePct: 100.0,
      delegationDepth: 1,
    },
  },
];

interface SystemicRiskWhatIfModelerProps {
  initialSsys?: number;
  onProjectedSsysChange?: (projectedSsys: number, variables: WhatIfScenarioVariables) => void;
}

export const SystemicRiskWhatIfModeler: React.FC<SystemicRiskWhatIfModelerProps> = ({
  initialSsys = 0.284,
  onProjectedSsysChange,
}) => {
  const [vars, setVars] = useState<WhatIfScenarioVariables>(BASELINE_VARIABLES);
  const [activePresetId, setActivePresetId] = useState<string>('baseline');
  const [horizonSteps, setHorizonSteps] = useState<number>(24);

  // Compute instantaneous projected S_sys using spectral covariance weighting
  const simulationResult = useMemo(() => {
    const enclavePenalty = Math.max(0, (100 - vars.rteeCoherencePct) * 0.028);
    const depthMultiplier = 1 + Math.max(0, vars.delegationDepth - 3) * 0.14 - Math.max(0, 3 - vars.delegationDepth) * 0.06;
    const driftAmplifier = 1 + (vars.deltaDrift - 0.038) * 2.4;

    const rawLinearComposite =
      vars.gSri * 0.28 +
      vars.cSri * 0.26 +
      vars.aSri * 0.22 +
      vars.cgrI * 0.14 +
      vars.pSri * 0.10 +
      enclavePenalty;

    // Non-linear contagion coupling when both C-SRI and A-SRI are elevated
    const contagionSynergy = vars.cSri * vars.aSri * 0.22;

    const projectedSsys = Math.min(
      0.999,
      Math.max(0.02, +((rawLinearComposite + contagionSynergy) * depthMultiplier * Math.max(0.75, driftAmplifier)).toFixed(3))
    );

    const baselineSsys = initialSsys;
    const deltaSsys = +(projectedSsys - baselineSsys).toFixed(3);

    const severityStatus: 'NOMINAL' | 'ELEVATED' | 'CRITICAL' | 'SAFEGUARD' =
      projectedSsys >= 0.85
        ? 'CRITICAL'
        : projectedSsys >= 0.35
        ? 'ELEVATED'
        : projectedSsys <= 0.18
        ? 'SAFEGUARD'
        : 'NOMINAL';

    // Build forward trajectory curve across horizonSteps (hours)
    const trajectory = Array.from({ length: horizonSteps + 1 }).map((_, step) => {
      const progress = step / horizonSteps;
      // Smooth exponential convergence + damped oscillation from initialSsys toward projectedSsys
      const easing = 1 - Math.exp(-3.4 * progress);
      const wave = Math.sin(progress * Math.PI * 3) * 0.008 * (1 - progress);
      const stepProjectedSsys = Math.min(
        0.999,
        Math.max(0.01, +(baselineSsys + (projectedSsys - baselineSsys) * easing + wave).toFixed(3))
      );
      const stepBaselineSsys = +(
        baselineSsys +
        Math.sin(step * 0.45) * 0.006 -
        progress * 0.004
      ).toFixed(3);

      const stepGsri = +(
        BASELINE_VARIABLES.gSri +
        (vars.gSri - BASELINE_VARIABLES.gSri) * easing
      ).toFixed(3);
      const stepCsri = +(
        BASELINE_VARIABLES.cSri +
        (vars.cSri - BASELINE_VARIABLES.cSri) * easing
      ).toFixed(3);
      const stepCgri = +(
        BASELINE_VARIABLES.cgrI +
        (vars.cgrI - BASELINE_VARIABLES.cgrI) * easing
      ).toFixed(3);

      return {
        stepLabel: `T+${step}h`,
        baselineSsys: stepBaselineSsys,
        projectedSsys: stepProjectedSsys,
        projectedGsri: stepGsri,
        projectedCsri: stepCsri,
        projectedCgri: stepCgri,
        supervisoryCeiling: 0.35,
        killSwitchCeiling: 0.85,
      };
    });

    // Factor contribution breakdown for bar chart
    const factorContributions = [
      {
        factor: 'G-SRI (Global)',
        contribution: +(vars.gSri * 0.28 * depthMultiplier).toFixed(3),
        baseline: +(BASELINE_VARIABLES.gSri * 0.28).toFixed(3),
        color: '#38bdf8',
      },
      {
        factor: 'C-SRI (Contagion)',
        contribution: +((vars.cSri * 0.26 + contagionSynergy * 0.5) * depthMultiplier).toFixed(3),
        baseline: +(BASELINE_VARIABLES.cSri * 0.26).toFixed(3),
        color: '#818cf8',
      },
      {
        factor: 'A-SRI (Agent)',
        contribution: +((vars.aSri * 0.22 + contagionSynergy * 0.5) * depthMultiplier).toFixed(3),
        baseline: +(BASELINE_VARIABLES.aSri * 0.22).toFixed(3),
        color: '#f59e0b',
      },
      {
        factor: 'CGR-I (Governance)',
        contribution: +(vars.cgrI * 0.14 * depthMultiplier).toFixed(3),
        baseline: +(BASELINE_VARIABLES.cgrI * 0.14).toFixed(3),
        color: '#10b981',
      },
      {
        factor: 'Δ_drift & TEE Gap',
        contribution: +((vars.pSri * 0.10 + enclavePenalty) * Math.max(0.75, driftAmplifier)).toFixed(3),
        baseline: +(BASELINE_VARIABLES.pSri * 0.10 + (100 - BASELINE_VARIABLES.rteeCoherencePct) * 0.028).toFixed(3),
        color: '#f43f5e',
      },
    ];

    return {
      projectedSsys,
      baselineSsys,
      deltaSsys,
      severityStatus,
      trajectory,
      factorContributions,
    };
  }, [vars, initialSsys, horizonSteps]);

  const updateVar = <K extends keyof WhatIfScenarioVariables>(
    key: K,
    value: WhatIfScenarioVariables[K]
  ) => {
    setActivePresetId('custom');
    const next = { ...vars, [key]: value };
    setVars(next);
    if (onProjectedSsysChange) {
      onProjectedSsysChange(simulationResult.projectedSsys, next);
    }
  };

  const applyPreset = (preset: ScenarioPreset) => {
    setActivePresetId(preset.id);
    setVars(preset.variables);
    if (onProjectedSsysChange) {
      onProjectedSsysChange(simulationResult.projectedSsys, preset.variables);
    }
  };

  return (
    <div
      data-testid="systemic-risk-what-if-modeler"
      className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-bold font-mono uppercase tracking-wider text-slate-100">
              Interactive &lsquo;What-If&rsquo; Systemic Risk Scenario Modeler (S_sys Impact Simulator)
            </h2>
            <StatusBadge status={simulationResult.severityStatus} size="sm" />
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Manipulate multi-index input variables (G-SRI, C-SRI, A-SRI, CGR-I, Δ_drift, RTEE Coherence, and EAIP Delegation Depth) to model real-time spectral covariance impact on S_sys.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-1">
            {[12, 24, 48].map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHorizonSteps(h)}
                className={`px-2.5 py-1 rounded text-[11px] transition-colors ${
                  horizonSteps === h
                    ? 'bg-cyan-950 text-cyan-300 border border-cyan-700 font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {h}h Horizon
              </button>
            ))}
          </div>
          <button
            type="button"
            data-testid="what-if-reset-btn"
            onClick={() => applyPreset(SCENARIO_PRESETS[0])}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5 text-xs font-mono transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
            <span>Reset Baseline</span>
          </button>
        </div>
      </div>

      {/* Scenario Presets */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {SCENARIO_PRESETS.map((preset) => {
          const isSelected = activePresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              data-testid={`what-if-preset-${preset.id}`}
              onClick={() => applyPreset(preset)}
              className={`text-left p-3.5 rounded-xl border transition-all font-mono ${
                isSelected
                  ? 'bg-cyan-950/30 border-cyan-500 shadow-[0_0_15px_rgba(34,211,238,0.15)]'
                  : 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-xs font-bold text-slate-100">{preset.name}</span>
                <StatusBadge status={preset.badge} size="sm" />
              </div>
              <p className="text-[11px] font-sans text-slate-400 line-clamp-2">
                {preset.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* KPI Summary Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-mono">
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] text-slate-400 uppercase">Baseline S_sys Index</div>
          <div className="text-2xl font-bold text-slate-200 mt-1">
            {simulationResult.baselineSsys.toFixed(3)}
          </div>
          <div className="text-[11px] text-emerald-400 mt-1">
            Phase VI-δ Production Reference
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] text-slate-400 uppercase">Projected What-If S_sys</div>
          <div
            data-testid="projected-ssys-value"
            className={`text-2xl font-bold mt-1 ${
              simulationResult.projectedSsys >= 0.85
                ? 'text-red-400'
                : simulationResult.projectedSsys >= 0.35
                ? 'text-amber-400'
                : 'text-emerald-400'
            }`}
          >
            {simulationResult.projectedSsys.toFixed(3)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Ceiling: 0.350 (Supervisory) / 0.850 (Kill-Switch)
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] text-slate-400 uppercase">Net S_sys Impact (Δ S_sys)</div>
          <div
            className={`text-2xl font-bold mt-1 ${
              simulationResult.deltaSsys > 0.005
                ? 'text-red-400'
                : simulationResult.deltaSsys < -0.005
                ? 'text-emerald-400'
                : 'text-cyan-300'
            }`}
          >
            {simulationResult.deltaSsys >= 0 ? `+${simulationResult.deltaSsys.toFixed(3)}` : simulationResult.deltaSsys.toFixed(3)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {((simulationResult.deltaSsys / simulationResult.baselineSsys) * 100).toFixed(1)}% relative shift
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] text-slate-400 uppercase">Constitutional Invariant CI-004</div>
          <div className="text-sm font-bold mt-1.5 flex items-center gap-1.5">
            {simulationResult.projectedSsys >= 0.85 ? (
              <span className="text-red-400 flex items-center gap-1">
                <ShieldAlert className="w-4 h-4" /> QUORUM KILL-SWITCH TRIPPED
              </span>
            ) : simulationResult.projectedSsys >= 0.35 ? (
              <span className="text-amber-400 flex items-center gap-1">
                <AlertTriangle className="w-4 h-4" /> ELEVATED COMPUTE THROTTLE
              </span>
            ) : (
              <span className="text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" /> CI-004 CEILING SATISFIED
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Margin to 0.35 ceiling: {(0.35 - simulationResult.projectedSsys).toFixed(3)}
          </div>
        </div>
      </div>

      {/* Main Interactive Grid: Input Variable Sliders (Left) + Recharts Trajectory & Attribution (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: 7 Interactive Variable Sliders */}
        <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-4 font-mono">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <span className="text-xs font-bold uppercase text-cyan-400">
              Input Variable Controls (7 Parameters)
            </span>
            <span className="text-[11px] text-slate-400">Real-Time Coupling</span>
          </div>

          {/* 1. G-SRI */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <label htmlFor="slider-gsri" className="text-slate-300 font-semibold">
                G-SRI (Global Systemic Risk)
              </label>
              <span className="text-cyan-300 font-bold">{vars.gSri.toFixed(3)}</span>
            </div>
            <input
              id="slider-gsri"
              data-testid="slider-gsri"
              type="range"
              min={0.05}
              max={0.95}
              step={0.005}
              value={vars.gSri}
              onChange={(e) => updateVar('gSri', parseFloat(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>0.05 (Low)</span>
              <span>Threshold: 0.400</span>
              <span>0.95 (Severe)</span>
            </div>
          </div>

          {/* 2. C-SRI */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <label htmlFor="slider-csri" className="text-slate-300 font-semibold">
                C-SRI (Contagion &amp; Percolation Risk)
              </label>
              <span className="text-indigo-300 font-bold">{vars.cSri.toFixed(3)}</span>
            </div>
            <input
              id="slider-csri"
              data-testid="slider-csri"
              type="range"
              min={0.05}
              max={0.95}
              step={0.005}
              value={vars.cSri}
              onChange={(e) => updateVar('cSri', parseFloat(e.target.value))}
              className="w-full accent-indigo-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>0.05 (Isolated)</span>
              <span>Threshold: 0.300</span>
              <span>0.95 (Cascade)</span>
            </div>
          </div>

          {/* 3. A-SRI */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <label htmlFor="slider-asri" className="text-slate-300 font-semibold">
                A-SRI (Autonomous Agent SRI)
              </label>
              <span className="text-amber-300 font-bold">{vars.aSri.toFixed(3)}</span>
            </div>
            <input
              id="slider-asri"
              data-testid="slider-asri"
              type="range"
              min={0.05}
              max={0.95}
              step={0.005}
              value={vars.aSri}
              onChange={(e) => updateVar('aSri', parseFloat(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>0.05 (Bounded)</span>
              <span>Threshold: 0.450</span>
              <span>0.95 (Runaway)</span>
            </div>
          </div>

          {/* 4. CGR-I */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <label htmlFor="slider-cgri" className="text-slate-300 font-semibold">
                CGR-I (Constitutional Governance Risk)
              </label>
              <span className="text-emerald-300 font-bold">{vars.cgrI.toFixed(3)}</span>
            </div>
            <input
              id="slider-cgri"
              data-testid="slider-cgri"
              type="range"
              min={0.01}
              max={0.80}
              step={0.005}
              value={vars.cgrI}
              onChange={(e) => updateVar('cgrI', parseFloat(e.target.value))}
              className="w-full accent-emerald-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>0.01 (Proved)</span>
              <span>Threshold: 0.250</span>
              <span>0.80 (Quorum Lag)</span>
            </div>
          </div>

          {/* 5. Delta Drift */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <label htmlFor="slider-drift" className="text-slate-300 font-semibold">
                Δ_drift (Semantic Policy Drift)
              </label>
              <span className="text-rose-300 font-bold">{vars.deltaDrift.toFixed(3)}</span>
            </div>
            <input
              id="slider-drift"
              data-testid="slider-drift"
              type="range"
              min={0.005}
              max={0.20}
              step={0.002}
              value={vars.deltaDrift}
              onChange={(e) => updateVar('deltaDrift', parseFloat(e.target.value))}
              className="w-full accent-rose-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>0.005</span>
              <span>Ceiling: 0.050</span>
              <span>0.200</span>
            </div>
          </div>

          {/* 6. RTEE Coherence */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <label htmlFor="slider-rtee" className="text-slate-300 font-semibold">
                RTEE Enclave Quote Coherence (%)
              </label>
              <span className="text-cyan-300 font-bold">{vars.rteeCoherencePct.toFixed(1)}%</span>
            </div>
            <input
              id="slider-rtee"
              data-testid="slider-rtee"
              type="range"
              min={85.0}
              max={100.0}
              step={0.1}
              value={vars.rteeCoherencePct}
              onChange={(e) => updateVar('rteeCoherencePct', parseFloat(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>85.0% (Degraded)</span>
              <span>SLA: 99.5%</span>
              <span>100.0% (Locked)</span>
            </div>
          </div>

          {/* 7. Sub-Agent Delegation Depth */}
          <div className="space-y-1 pt-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300 font-semibold">
                EAIP v2.4 Delegation Depth Limit (L)
              </span>
              <span className="text-indigo-300 font-bold">L = {vars.delegationDepth}</span>
            </div>
            <div className="grid grid-cols-6 gap-1.5 pt-1">
              {[1, 2, 3, 4, 5, 6].map((depth) => (
                <button
                  key={depth}
                  type="button"
                  data-testid={`depth-btn-${depth}`}
                  onClick={() => updateVar('delegationDepth', depth)}
                  className={`py-1 rounded text-xs font-bold border transition-colors ${
                    vars.delegationDepth === depth
                      ? depth > 3
                        ? 'bg-red-950 text-red-300 border-red-500'
                        : 'bg-indigo-950 text-indigo-300 border-indigo-500'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                >
                  L={depth}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Recharts Projected Trajectory & Factor Attribution */}
        <div className="lg:col-span-7 space-y-6">
          {/* Primary Recharts Trajectory Chart */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 font-mono">
              <div>
                <h3 className="text-xs font-bold uppercase text-cyan-400">
                  Projected S_sys Trajectory vs. Baseline &amp; Supervisory Ceilings ({horizonSteps}h)
                </h3>
                <p className="text-[11px] text-slate-400">
                  Recharts multi-curve projection with CI-004 Supervisory Ceiling (0.35) and Hardware Kill-Switch (0.85)
                </p>
              </div>
              <span className="text-xs font-bold text-slate-200">
                Peak S_sys: {Math.max(...simulationResult.trajectory.map((d) => d.projectedSsys)).toFixed(3)}
              </span>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={simulationResult.trajectory}
                  margin={{ top: 10, right: 20, left: -10, bottom: 5 }}
                >
                  <defs>
                    <linearGradient id="whatIfSsysGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="5%"
                        stopColor={
                          simulationResult.projectedSsys >= 0.85
                            ? '#ef4444'
                            : simulationResult.projectedSsys >= 0.35
                            ? '#f59e0b'
                            : '#22d3ee'
                        }
                        stopOpacity={0.35}
                      />
                      <stop
                        offset="95%"
                        stopColor={
                          simulationResult.projectedSsys >= 0.85
                            ? '#ef4444'
                            : simulationResult.projectedSsys >= 0.35
                            ? '#f59e0b'
                            : '#22d3ee'
                        }
                        stopOpacity={0.0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    dataKey="stepLabel"
                    stroke="#64748b"
                    fontSize={10}
                    fontFamily="monospace"
                  />
                  <YAxis
                    stroke="#64748b"
                    fontSize={10}
                    fontFamily="monospace"
                    domain={[0, 1.0]}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#020617',
                      borderColor: '#334155',
                      fontFamily: 'monospace',
                      fontSize: '11px',
                    }}
                  />
                  <Legend
                    wrapperStyle={{ fontFamily: 'monospace', fontSize: '11px', paddingTop: '8px' }}
                  />
                  <ReferenceLine
                    y={0.35}
                    stroke="#f59e0b"
                    strokeDasharray="4 4"
                    label={{
                      value: 'Supervisory Ceiling (0.35)',
                      fill: '#f59e0b',
                      fontSize: 10,
                      position: 'insideTopRight',
                    }}
                  />
                  <ReferenceLine
                    y={0.85}
                    stroke="#ef4444"
                    strokeDasharray="3 3"
                    label={{
                      value: 'CI-004 Kill-Switch (0.85)',
                      fill: '#ef4444',
                      fontSize: 10,
                      position: 'insideTopRight',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="projectedSsys"
                    name="Projected What-If S_sys"
                    stroke={
                      simulationResult.projectedSsys >= 0.85
                        ? '#ef4444'
                        : simulationResult.projectedSsys >= 0.35
                        ? '#f59e0b'
                        : '#22d3ee'
                    }
                    strokeWidth={2.5}
                    fill="url(#whatIfSsysGrad)"
                  />
                  <Line
                    type="monotone"
                    dataKey="baselineSsys"
                    name="Baseline S_sys"
                    stroke="#94a3b8"
                    strokeWidth={1.5}
                    strokeDasharray="5 5"
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="projectedCsri"
                    name="Projected C-SRI"
                    stroke="#818cf8"
                    strokeWidth={1.5}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="projectedCgri"
                    name="Projected CGR-I"
                    stroke="#10b981"
                    strokeWidth={1.5}
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Secondary Recharts BarChart: Component Attribution on S_sys */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3 font-mono">
              <h3 className="text-xs font-bold uppercase text-indigo-300">
                Weighted Component Attribution to Projected S_sys
              </h3>
              <span className="text-[11px] text-slate-400">
                What-If Contribution vs. Baseline Reference
              </span>
            </div>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={simulationResult.factorContributions}
                  margin={{ top: 5, right: 20, left: -15, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="factor" stroke="#64748b" fontSize={10} fontFamily="monospace" />
                  <YAxis stroke="#64748b" fontSize={10} fontFamily="monospace" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#020617',
                      borderColor: '#334155',
                      fontFamily: 'monospace',
                      fontSize: '11px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontFamily: 'monospace', fontSize: '11px' }} />
                  <Bar dataKey="baseline" name="Baseline Weight" fill="#475569" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="contribution" name="What-If Contribution" radius={[4, 4, 0, 0]}>
                    {simulationResult.factorContributions.map((entry, idx) => (
                      <Cell key={`cell-${idx}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
