import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Flame,
  RotateCcw,
  Sliders,
} from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatusBadge } from '../ui/StatusBadge';

type ScenarioId = 'NOMINAL' | 'OVERHANG' | 'ATTESTATION_DRIFT' | 'COLLUSION_CASCADE';

interface ScenarioPreset {
  id: ScenarioId;
  label: string;
  desc: string;
  containment: number;
  volatility: number;
  coupling: number;
  baseRisk: number;
}

const SCENARIOS: ScenarioPreset[] = [
  {
    id: 'NOMINAL',
    label: 'Nominal Baseline',
    desc: 'Standard EAIP v2.4 enforcement',
    containment: 0.78,
    volatility: 0.14,
    coupling: 0.25,
    baseRisk: 0.24,
  },
  {
    id: 'OVERHANG',
    label: 'Capability Overhang',
    desc: 'Rapid frontier capability jump',
    containment: 0.56,
    volatility: 0.28,
    coupling: 0.45,
    baseRisk: 0.44,
  },
  {
    id: 'ATTESTATION_DRIFT',
    label: 'Enclave Drift',
    desc: 'Multi-node PCR mismatch shock',
    containment: 0.52,
    volatility: 0.24,
    coupling: 0.55,
    baseRisk: 0.48,
  },
  {
    id: 'COLLUSION_CASCADE',
    label: 'Collusion Cascade',
    desc: 'Coordinated agent swarm contagion',
    containment: 0.42,
    volatility: 0.34,
    coupling: 0.78,
    baseRisk: 0.56,
  },
];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randn(rng: () => number): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

export const MonteCarloStressTestDashboard: React.FC = () => {
  const [scenario, setScenario] = useState<ScenarioId>('OVERHANG');
  const [iterations, setIterations] = useState<number>(2000);
  const [containment, setContainment] = useState<number>(0.56);
  const [volatility, setVolatility] = useState<number>(0.28);
  const [coupling, setCoupling] = useState<number>(0.45);
  const [baseRisk, setBaseRisk] = useState<number>(0.44);
  const [seedOffset, setSeedOffset] = useState<number>(0);

  const applyScenario = (preset: ScenarioPreset) => {
    setScenario(preset.id);
    setContainment(preset.containment);
    setVolatility(preset.volatility);
    setCoupling(preset.coupling);
    setBaseRisk(preset.baseRisk);
  };

  const results = useMemo(() => {
    const runs = Math.min(5000, Math.max(500, iterations));
    const seed =
      Math.round(containment * 1000) ^
      Math.round(volatility * 1000) ^
      Math.round(coupling * 1000) ^
      Math.round(baseRisk * 1000) ^
      (runs * 13) ^
      (seedOffset * 71);
    const rng = mulberry32(seed);

    const samples: number[] = [];
    let failures = 0;
    const failureThreshold = 0.85;

    for (let i = 0; i < runs; i++) {
      const z = randn(rng);
      const jump = rng() < 0.04 + coupling * 0.08 ? Math.abs(randn(rng)) * (0.14 + coupling * 0.16) : 0;
      const mitigation = containment * 0.34;
      const raw = baseRisk + (volatility * 0.55 * z) + coupling * 0.22 + jump - mitigation;
      const clamped = Math.max(0.01, Math.min(0.99, raw));
      samples.push(clamped);
      if (clamped >= failureThreshold) failures += 1;
    }

    samples.sort((a, b) => a - b);
    const var95 = samples[Math.floor(runs * 0.95)] ?? 0;
    const tailSlice = samples.slice(Math.floor(runs * 0.99));
    const cvar99 =
      tailSlice.length > 0 ? tailSlice.reduce((s, v) => s + v, 0) / tailSlice.length : var95;
    const failureProbPct = (failures / runs) * 100;
    const mttfHours = failureProbPct > 0.2 ? Math.max(4, Math.round(720 / (failureProbPct * 0.35))) : 9999;

    // 10-bin histogram + cumulative exceedance probability
    const bins = Array.from({ length: 10 }, (_, idx) => {
      const lo = idx * 0.1;
      const hi = (idx + 1) * 0.1;
      const count = samples.filter((v) => v >= lo && (idx === 9 ? v <= hi : v < hi)).length;
      const exceedance = (samples.filter((v) => v >= lo).length / runs) * 100;
      return {
        bucket: `${Math.round(lo * 100)}–${Math.round(hi * 100)}%`,
        midPct: Math.round((lo + 0.05) * 100),
        densityPct: Number(((count / runs) * 100).toFixed(1)),
        exceedancePct: Number(exceedance.toFixed(1)),
      };
    });

    return {
      runs,
      failureProbPct,
      var95,
      cvar99,
      mttfHours,
      bins,
    };
  }, [iterations, containment, volatility, coupling, baseRisk, seedOffset]);

  return (
    <section
      data-testid="monte-carlo-stress-test-dashboard"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 font-mono text-xs space-y-4"
    >
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Flame className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-bold text-slate-100 uppercase tracking-wide">
              Dynamic Monte Carlo Frontier AI Stress-Testing Dashboard
            </h2>
            <StatusBadge
              status={results.failureProbPct >= 20 ? 'CRITICAL' : results.failureProbPct >= 6 ? 'WARNING' : 'NOMINAL'}
              text={`${results.failureProbPct.toFixed(1)}% FAIL PROB`}
              size="sm"
            />
          </div>
          <p className="text-[11px] text-slate-400">
            Simulates {results.runs.toLocaleString()} stochastic frontier failure paths with correlated jump shocks — [SIMULATED / PLACEHOLDER].
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="mc-stress-rerun-btn"
            onClick={() => setSeedOffset((s) => s + 1)}
            className="px-3 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-600 text-white font-bold flex items-center gap-1.5"
          >
            <Activity className="w-3.5 h-3.5" /> Re-Run Simulation
          </button>
          <button
            type="button"
            onClick={() => applyScenario(SCENARIOS[0])}
            className="px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" /> Reset
          </button>
        </div>
      </div>

      {/* Scenario Presets */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {SCENARIOS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => applyScenario(preset)}
            className={`text-left p-3 rounded-xl border transition-all ${
              scenario === preset.id
                ? 'bg-cyan-950/60 border-cyan-500 text-cyan-100'
                : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
            }`}
          >
            <div className="font-bold text-[11px]">{preset.label}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">{preset.desc}</div>
          </button>
        ))}
      </div>

      {/* Sliders */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 bg-slate-950/70 border border-slate-800 rounded-xl p-4">
        <label className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="flex items-center gap-1 text-slate-300">
              <Sliders className="w-3 h-3 text-cyan-400" /> Containment Strength
            </span>
            <span className="text-emerald-300 font-bold">{(containment * 100).toFixed(0)}%</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={0.95}
            step={0.02}
            value={containment}
            onChange={(e) => setContainment(parseFloat(e.target.value))}
            className="accent-emerald-400 w-full"
          />
        </label>

        <label className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-slate-300">Shock Volatility (σ)</span>
            <span className="text-amber-300 font-bold">{volatility.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0.05}
            max={0.5}
            step={0.01}
            value={volatility}
            onChange={(e) => setVolatility(parseFloat(e.target.value))}
            className="accent-amber-400 w-full"
          />
        </label>

        <label className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-slate-300">Cluster Coupling (ρ)</span>
            <span className="text-rose-300 font-bold">{coupling.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0.05}
            max={0.95}
            step={0.05}
            value={coupling}
            onChange={(e) => setCoupling(parseFloat(e.target.value))}
            className="accent-rose-400 w-full"
          />
        </label>

        <label className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-slate-300">Iterations</span>
            <span className="text-cyan-300 font-bold">{iterations.toLocaleString()}</span>
          </div>
          <select
            value={iterations}
            onChange={(e) => setIterations(Number(e.target.value))}
            className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 w-full"
          >
            <option value={500}>500 runs</option>
            <option value={1000}>1,000 runs</option>
            <option value={2000}>2,000 runs</option>
            <option value={5000}>5,000 runs</option>
          </select>
        </label>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5">
          <div className="text-[10px] text-slate-500 uppercase">Failure Prob (S_sys ≥ 0.85)</div>
          <div className={`text-2xl font-bold mt-1 ${results.failureProbPct >= 20 ? 'text-rose-400' : results.failureProbPct >= 6 ? 'text-amber-300' : 'text-emerald-400'}`}>
            {results.failureProbPct.toFixed(2)}%
          </div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5">
          <div className="text-[10px] text-slate-500 uppercase">VaR95 Peak Risk</div>
          <div className="text-2xl font-bold text-cyan-300 mt-1">{(results.var95 * 100).toFixed(1)}%</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5">
          <div className="text-[10px] text-slate-500 uppercase">Expected Shortfall (CVaR99)</div>
          <div className="text-2xl font-bold text-amber-300 mt-1">{(results.cvar99 * 100).toFixed(1)}%</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5">
          <div className="text-[10px] text-slate-500 uppercase">Est. Mean Time to Failure</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">
            {results.mttfHours >= 9999 ? '>9,999h' : `${results.mttfHours}h`}
          </div>
        </div>
      </div>

      {/* Distribution Histogram & Exceedance Curve */}
      <div className="h-64 w-full bg-slate-950/60 border border-slate-800 rounded-xl p-3">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={results.bins} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="bucket" stroke="#64748b" fontSize={10} />
            <YAxis stroke="#64748b" fontSize={10} unit="%" />
            <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: 11 }} />
            <ReferenceLine x="80–90%" stroke="#f43f5e" strokeDasharray="4 4" label={{ value: 'Failure Gate', fill: '#fda4af', fontSize: 10, position: 'insideTop' }} />
            <Bar dataKey="densityPct" name="Probability Density (%)" fill="#06b6d4" radius={[4, 4, 0, 0]} />
            <Line type="monotone" dataKey="exceedancePct" name="Exceedance Prob (%)" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {results.failureProbPct >= 20 && (
        <div className="bg-rose-950/30 border border-rose-700/80 rounded-lg px-3 py-2 text-[11px] text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          Elevated frontier failure tail detected: tighten EAIP delegation cap to L=0 and increase containment verification frequency.
        </div>
      )}
    </section>
  );
};

export default MonteCarloStressTestDashboard;
