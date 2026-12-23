import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  TrendingUp,
  ShieldAlert,
  BellRing,
  Sliders,
  AlertTriangle,
  Activity,
  RotateCcw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import { SystemicRiskWhatIfModeler } from '../components/analytics/SystemicRiskWhatIfModeler';
import { useToast } from '../components/ui/Toast';

type PolicyMode = 'BASELINE_UNCONSTRAINED' | 'PROACTIVE_CONTAINMENT' | 'MAX_HYSTERESIS_KILLSWITCH';

// Deterministic Mulberry32 PRNG so slider updates produce smooth, reproducible Monte Carlo bands
function createSeededRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleStandardNormal(rng: () => number): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((p / 100) * (sorted.length - 1))));
  return sorted[idx];
}

export const RiskForecaster: React.FC = () => {
  const { showToast } = useToast();
  const [horizon, setHorizon] = useState<'30d' | '90d' | '365d'>('90d');
  const [policy, setPolicy] = useState<PolicyMode>('PROACTIVE_CONTAINMENT');
  const [agentSpawnsPerDay, setAgentSpawnsPerDay] = useState(120);

  // Interactive Monte Carlo parameter sliders
  const [basePDoomPct, setBasePDoomPct] = useState<number>(1.25); // 0.05% .. 10.0%
  const [riskSensitivity, setRiskSensitivity] = useState<number>(1.0); // 0.5x .. 2.0x
  const [volatilitySigma, setVolatilitySigma] = useState<number>(0.025); // 0.005 .. 0.08
  const [ssysCeiling, setSsysCeiling] = useState<number>(0.85); // 0.50 .. 0.98
  const [mcIterations, setMcIterations] = useState<number>(1000); // 250 .. 5000
  // Configurable p(doom)_kernel safety ceiling (default: 0.00010 == 0.010%)
  const [pDoomKernelThreshold, setPDoomKernelThreshold] = useState<number>(0.0001);
  const [simSeedOffset, setSimSeedOffset] = useState<number>(0);

  const lastAlertKeyRef = useRef<string>('');

  const resetParameters = () => {
    setHorizon('90d');
    setPolicy('PROACTIVE_CONTAINMENT');
    setAgentSpawnsPerDay(120);
    setBasePDoomPct(1.25);
    setRiskSensitivity(1.0);
    setVolatilitySigma(0.025);
    setSsysCeiling(0.85);
    setMcIterations(1000);
    setPDoomKernelThreshold(0.0001);
    setSimSeedOffset(0);
  };

  // Run true Monte Carlo trajectory simulation across configured iterations
  const simulation = useMemo(() => {
    const steps = horizon === '30d' ? 30 : horizon === '90d' ? 45 : 52;
    const effectiveRuns = Math.min(2500, Math.max(200, mcIterations));
    const seed =
      Math.round(basePDoomPct * 1000) ^
      Math.round(riskSensitivity * 100) ^
      Math.round(volatilitySigma * 10000) ^
      agentSpawnsPerDay ^
      (steps * 17) ^
      (policy.length * 31) ^
      (simSeedOffset * 97);
    const rng = createSeededRng(seed);

    const spawnPressure = Math.max(0.5, agentSpawnsPerDay / 120);
    const baseDrift =
      policy === 'BASELINE_UNCONSTRAINED'
        ? 0.013 * spawnPressure * riskSensitivity
        : policy === 'PROACTIVE_CONTAINMENT'
        ? -0.007 * (2.05 - riskSensitivity * 0.65)
        : -0.024 * (1.5 - riskSensitivity * 0.25);

    const kernelBaseMult =
      policy === 'BASELINE_UNCONSTRAINED'
        ? 1.032 + (spawnPressure - 1) * 0.018 + (riskSensitivity - 1) * 0.022
        : policy === 'PROACTIVE_CONTAINMENT'
        ? 0.968 + (riskSensitivity - 1) * 0.025
        : 0.922 + (riskSensitivity - 1) * 0.015;

    const pDoomBaseMult =
      policy === 'BASELINE_UNCONSTRAINED'
        ? 1.028 * Math.pow(riskSensitivity, 0.35)
        : policy === 'PROACTIVE_CONTAINMENT'
        ? 0.972 * Math.pow(riskSensitivity, 0.12)
        : 0.94;

    const ssysBuckets: number[][] = Array.from({ length: steps + 1 }, () => []);
    const gsriBuckets: number[][] = Array.from({ length: steps + 1 }, () => []);
    const pDoomBuckets: number[][] = Array.from({ length: steps + 1 }, () => []);
    const pDoomKernelBuckets: number[][] = Array.from({ length: steps + 1 }, () => []);

    let breachedRuns = 0;
    const breachStepSum: number[] = [];

    for (let r = 0; r < effectiveRuns; r++) {
      let ssys = 0.72 * Math.min(1.25, 0.8 + riskSensitivity * 0.2);
      let gsri = 0.56 * Math.min(1.2, 0.85 + riskSensitivity * 0.15);
      let pdoom = Math.max(0.0005, basePDoomPct / 100);
      let pdoomKernel = Math.max(0.000005, (basePDoomPct / 100) * 0.003);
      let runBreached = false;

      for (let i = 0; i <= steps; i++) {
        if (i > 0) {
          const z1 = sampleStandardNormal(rng);
          const z2 = sampleStandardNormal(rng) * 0.65 + z1 * 0.35;
          const shock = z1 * volatilitySigma * Math.sqrt(riskSensitivity);
          const tailJump = rng() < 0.025 * riskSensitivity ? Math.abs(sampleStandardNormal(rng)) * volatilitySigma * 2.2 : 0;

          ssys = Math.min(1.0, Math.max(0.08, ssys + baseDrift + shock + tailJump));
          gsri = Math.min(
            1.0,
            Math.max(0.06, gsri + baseDrift * 0.82 + z2 * volatilitySigma * 0.85 + tailJump * 0.7)
          );
          pdoom = Math.min(
            0.35,
            Math.max(0.0002, pdoom * pDoomBaseMult * (1 + shock * 0.9 + tailJump * 1.4))
          );
          pdoomKernel = Math.min(
            0.015,
            Math.max(0.000001, pdoomKernel * kernelBaseMult * (1 + shock * 0.75 + tailJump * 1.2))
          );
        }

        if (!runBreached && ssys >= ssysCeiling) {
          runBreached = true;
          breachStepSum.push(i);
        }

        ssysBuckets[i].push(ssys);
        gsriBuckets[i].push(gsri);
        pDoomBuckets[i].push(pdoom);
        pDoomKernelBuckets[i].push(pdoomKernel);
      }

      if (runBreached) breachedRuns += 1;
    }

    const data = ssysBuckets.map((vals, i) => {
      vals.sort((a, b) => a - b);
      const gSorted = gsriBuckets[i].sort((a, b) => a - b);
      const pdSorted = pDoomBuckets[i].sort((a, b) => a - b);
      const pkSorted = pDoomKernelBuckets[i].sort((a, b) => a - b);

      const p10 = percentile(vals, 10);
      const p50 = percentile(vals, 50);
      const p90 = percentile(vals, 90);
      const dayLabel = horizon === '30d' ? `D+${i}` : horizon === '90d' ? `D+${i * 2}` : `W+${i}`;

      return {
        interval: dayLabel,
        S_sys_p10: parseFloat(p10.toFixed(3)),
        S_sys: parseFloat(p50.toFixed(3)),
        S_sys_p90: parseFloat(p90.toFixed(3)),
        S_sys_band: [parseFloat(p10.toFixed(3)), parseFloat(p90.toFixed(3))] as [number, number],
        G_SRI: parseFloat(percentile(gSorted, 50).toFixed(3)),
        p_doom: parseFloat((percentile(pdSorted, 50) * 100).toFixed(3)),
        p_doom_var95: parseFloat((percentile(pdSorted, 95) * 100).toFixed(3)),
        p_doom_kernel: parseFloat(percentile(pkSorted, 90).toFixed(6)),
        p_doom_kernel_pct: parseFloat((percentile(pkSorted, 90) * 100).toFixed(4)),
      };
    });

    const breachProbPct = (breachedRuns / effectiveRuns) * 100;
    const meanBreachStep =
      breachStepSum.length > 0
        ? breachStepSum.reduce((a, b) => a + b, 0) / breachStepSum.length
        : null;
    const finalVar95PDoom = data[data.length - 1]?.p_doom_var95 ?? basePDoomPct;
    const peakPDoomKernel = Math.max(...data.map((d) => d.p_doom_kernel));

    return {
      data,
      effectiveRuns,
      breachProbPct,
      meanBreachStep,
      finalVar95PDoom,
      peakPDoomKernel,
    };
  }, [
    horizon,
    policy,
    agentSpawnsPerDay,
    basePDoomPct,
    riskSensitivity,
    volatilitySigma,
    ssysCeiling,
    mcIterations,
    simSeedOffset,
  ]);

  const { data: forecastData, peakPDoomKernel } = simulation;
  const isPDoomKernelBreached = peakPDoomKernel >= pDoomKernelThreshold;

  useEffect(() => {
    if (isPDoomKernelBreached) {
      const alertKey = `${policy}-${horizon}-${pDoomKernelThreshold.toFixed(6)}-${peakPDoomKernel.toFixed(6)}`;
      if (lastAlertKeyRef.current !== alertKey) {
        lastAlertKeyRef.current = alertKey;
        showToast(
          `p(doom)_kernel P90 peak (${peakPDoomKernel.toFixed(6)} / ${(peakPDoomKernel * 100).toFixed(4)}%) crossed threshold (${pDoomKernelThreshold.toFixed(6)}).`,
          {
            title: 'p(doom)_kernel Threshold Crossed [SIMULATED]',
            variant: 'CRITICAL',
            detail: `Policy=${policy} | Sensitivity=${riskSensitivity.toFixed(2)}x | Containment: Engage EAIP v2.4 semantic firewall & hardware enclave SCRAM lock.`,
            durationMs: 6500,
          }
        );
      }
    } else {
      lastAlertKeyRef.current = '';
    }
  }, [isPDoomKernelBreached, peakPDoomKernel, pDoomKernelThreshold, policy, horizon, riskSensitivity, showToast]);

  const handleManualThresholdTest = () => {
    showToast(
      `Manual containment check: P90 peak p(doom)_kernel = ${peakPDoomKernel.toFixed(6)} vs ceiling ${pDoomKernelThreshold.toFixed(6)}.`,
      {
        title: isPDoomKernelBreached
          ? 'p(doom)_kernel Threshold Breach Active'
          : 'p(doom)_kernel Within Safety Ceiling',
        variant: isPDoomKernelBreached ? 'CRITICAL' : 'INFO',
        detail: isPDoomKernelBreached
          ? 'Execute PB-01 Hardware Air-Gap & 5-of-7 Quorum Review.'
          : 'Continue continuous zkML & TEE PCR_MATCH supervision.',
      }
    );
  };

  const breachUnit = horizon === '30d' ? 'days' : horizon === '90d' ? '×2d steps' : 'weeks';
  const recommendedAction =
    simulation.breachProbPct >= 45
      ? 'CRITICAL: High Monte Carlo breach probability. Deploy EAIP v2.4 semantic filters and lower delegation depth to L=0.'
      : simulation.breachProbPct >= 12
      ? 'ELEVATED: Tail-risk variance approaching ceiling. Pre-arm circuit breakers and tighten p(doom)_kernel gate.'
      : 'NOMINAL: Systemic risk trajectories remain well bounded inside safety envelope.';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-3">
            <TrendingUp className="text-cyan-400" />
            RISKFORECASTER: MONTE CARLO TRAJECTORY SIMULATION
          </h1>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Interactive Box-Muller Monte Carlo forecasting of S_sys, G-SRI, p(doom), and p(doom)_kernel — [SIMULATED / PLACEHOLDER].
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
            {(['30d', '90d', '365d'] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHorizon(h)}
                className={`px-3 py-1.5 rounded transition-colors ${
                  horizon === h
                    ? 'bg-cyan-900/60 text-cyan-300 border border-cyan-700/60 font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {h.toUpperCase()}
              </button>
            ))}
          </div>
          <button
            type="button"
            data-testid="rerun-monte-carlo-btn"
            onClick={() => setSimSeedOffset((s) => s + 1)}
            className="px-3 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-600 text-white font-bold flex items-center gap-1.5"
          >
            <Activity className="w-3.5 h-3.5" />
            Re-Sample
          </button>
          <button
            type="button"
            onClick={resetParameters}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 flex items-center gap-1"
            title="Reset sliders to baseline"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Interactive Parameter Sliders for p(doom) & Risk-Sensitivity Thresholds */}
      <div
        data-testid="pdoom-kernel-threshold-panel"
        className={`rounded-xl border p-5 font-mono text-xs space-y-4 ${
          isPDoomKernelBreached
            ? 'bg-rose-950/25 border-rose-500/80'
            : 'bg-slate-900 border-slate-800'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {isPDoomKernelBreached ? (
                <AlertTriangle className="w-4 h-4 text-rose-400 animate-pulse" />
              ) : (
                <Sliders className="w-4 h-4 text-cyan-400" />
              )}
              <span className="font-bold text-slate-100 uppercase tracking-wide">
                Monte Carlo p(doom) &amp; Risk-Sensitivity Controls
              </span>
              <span
                data-testid="pdoom-kernel-status-badge"
                className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                  isPDoomKernelBreached
                    ? 'bg-rose-950 text-rose-300 border-rose-600'
                    : 'bg-emerald-950 text-emerald-300 border-emerald-700'
                }`}
              >
                {isPDoomKernelBreached ? 'THRESHOLD BREACHED' : 'WITHIN CEILING'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Adjust sliders to recompute {simulation.effectiveRuns.toLocaleString()} stochastic paths and P10/P50/P90 confidence bands in real time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-slate-300">
              <span>Runs:</span>
              <select
                aria-label="Monte Carlo iteration count"
                data-testid="mc-iterations-select"
                value={mcIterations}
                onChange={(e) => setMcIterations(Number(e.target.value))}
                className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100"
              >
                <option value={250}>250</option>
                <option value={500}>500</option>
                <option value={1000}>1,000</option>
                <option value={2500}>2,500</option>
              </select>
            </label>

            <button
              type="button"
              data-testid="trigger-pdoom-kernel-toast-btn"
              onClick={handleManualThresholdTest}
              className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold flex items-center gap-1.5 transition-colors"
            >
              <BellRing className="w-3.5 h-3.5" />
              Check Threshold
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pt-2 border-t border-slate-800/80">
          {/* Base p(doom) slider */}
          <label className="space-y-1.5">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-300">Base p(doom) Rate (%)</span>
              <span className="text-amber-300 font-bold" data-testid="base-pdoom-value">
                {basePDoomPct.toFixed(2)}%
              </span>
            </div>
            <input
              type="range"
              aria-label="Base p(doom) percentage"
              data-testid="base-pdoom-slider"
              min={0.05}
              max={10.0}
              step={0.05}
              value={basePDoomPct}
              onChange={(e) => setBasePDoomPct(parseFloat(e.target.value))}
              className="accent-amber-400 w-full"
            />
            <div className="flex justify-between text-[9px] text-slate-500">
              <span>0.05% (Tight)</span>
              <span>10.0% (Severe)</span>
            </div>
          </label>

          {/* Risk-Sensitivity Multiplier slider */}
          <label className="space-y-1.5">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-300">Risk-Sensitivity Multiplier</span>
              <span className="text-cyan-300 font-bold" data-testid="risk-sensitivity-value">
                {riskSensitivity.toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              aria-label="Risk sensitivity multiplier"
              data-testid="risk-sensitivity-slider"
              min={0.5}
              max={2.0}
              step={0.05}
              value={riskSensitivity}
              onChange={(e) => setRiskSensitivity(parseFloat(e.target.value))}
              className="accent-cyan-400 w-full"
            />
            <div className="flex justify-between text-[9px] text-slate-500">
              <span>0.50× (Conservative)</span>
              <span>2.00× (Ultra-Sensitive)</span>
            </div>
          </label>

          {/* S_sys Breach Ceiling slider */}
          <label className="space-y-1.5">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-300">S_sys Breach Threshold Ceiling</span>
              <span className="text-rose-300 font-bold" data-testid="ssys-ceiling-value">
                {ssysCeiling.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              aria-label="Systemic risk ceiling threshold"
              data-testid="ssys-ceiling-slider"
              min={0.5}
              max={0.98}
              step={0.01}
              value={ssysCeiling}
              onChange={(e) => setSsysCeiling(parseFloat(e.target.value))}
              className="accent-rose-400 w-full"
            />
            <div className="flex justify-between text-[9px] text-slate-500">
              <span>0.50 (Strict)</span>
              <span>0.98 (Permissive)</span>
            </div>
          </label>

          {/* Shock Volatility slider */}
          <label className="space-y-1.5">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-300">Shock Volatility (σ)</span>
              <span className="text-indigo-300 font-bold">{volatilitySigma.toFixed(3)}</span>
            </div>
            <input
              type="range"
              aria-label="Monte Carlo shock volatility sigma"
              data-testid="volatility-sigma-slider"
              min={0.005}
              max={0.08}
              step={0.002}
              value={volatilitySigma}
              onChange={(e) => setVolatilitySigma(parseFloat(e.target.value))}
              className="accent-indigo-400 w-full"
            />
            <div className="flex justify-between text-[9px] text-slate-500">
              <span>0.005 (Calm)</span>
              <span>0.080 (Turbulent)</span>
            </div>
          </label>

          {/* p(doom)_kernel Alert Threshold slider */}
          <label className="space-y-1.5">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-300">p(doom)_kernel Gate Ceiling</span>
              <span className="text-purple-300 font-bold">{pDoomKernelThreshold.toFixed(5)}</span>
            </div>
            <input
              type="range"
              aria-label="p(doom)_kernel alert threshold"
              data-testid="pdoom-kernel-threshold-slider"
              min={0.00001}
              max={0.0005}
              step={0.00001}
              value={pDoomKernelThreshold}
              onChange={(e) => setPDoomKernelThreshold(parseFloat(e.target.value))}
              className="accent-purple-400 w-full"
            />
            <div className="flex justify-between text-[9px] text-slate-500">
              <span>0.00001</span>
              <span>0.00050</span>
            </div>
          </label>

          {/* Autonomous Agent Spawns/day */}
          <label className="space-y-1.5">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-300">Autonomous Agent Spawns / Day</span>
              <span className="text-emerald-300 font-bold">{agentSpawnsPerDay}</span>
            </div>
            <input
              type="range"
              aria-label="Agent spawns per day"
              min={20}
              max={500}
              step={20}
              value={agentSpawnsPerDay}
              onChange={(e) => setAgentSpawnsPerDay(Number(e.target.value))}
              className="accent-emerald-400 w-full"
            />
            <div className="flex justify-between text-[9px] text-slate-500">
              <span>20 / day</span>
              <span>500 / day</span>
            </div>
          </label>
        </div>
      </div>

      {/* Policy Selector Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          data-testid="policy-unconstrained-card"
          onClick={() => setPolicy('BASELINE_UNCONSTRAINED')}
          className={`p-5 rounded-xl border transition-all cursor-pointer ${
            policy === 'BASELINE_UNCONSTRAINED'
              ? 'border-red-500 bg-red-950/20 shadow-[0_0_15px_rgba(239,68,68,0.2)]'
              : 'border-slate-800 bg-slate-900 hover:border-slate-700'
          }`}
        >
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-mono font-bold text-red-400">UNCONSTRAINED</span>
            <span className="text-[10px] font-mono bg-red-950 text-red-400 px-2 py-0.5 rounded border border-red-800/50">
              HIGH RISK
            </span>
          </div>
          <div className="text-sm font-semibold text-slate-200 mb-1">
            Status Quo Multi-Agent Mesh
          </div>
          <div className="text-xs text-slate-400">
            Autonomous sub-agent spawning without EAIP delegation envelopes.
          </div>
        </div>

        <div
          onClick={() => setPolicy('PROACTIVE_CONTAINMENT')}
          className={`p-5 rounded-xl border transition-all cursor-pointer ${
            policy === 'PROACTIVE_CONTAINMENT'
              ? 'border-cyan-500 bg-cyan-950/20 shadow-[0_0_15px_rgba(6,182,212,0.2)]'
              : 'border-slate-800 bg-slate-900 hover:border-slate-700'
          }`}
        >
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-mono font-bold text-cyan-400">PROACTIVE EAIP</span>
            <span className="text-[10px] font-mono bg-emerald-950 text-emerald-400 px-2 py-0.5 rounded border border-emerald-800/50">
              RECOMMENDED
            </span>
          </div>
          <div className="text-sm font-semibold text-slate-200 mb-1">
            EAIP v2.4 Semantic Firewalls
          </div>
          <div className="text-xs text-slate-400">
            Continuous zkML attestation, token rate limiting, and ML-DSA signatures.
          </div>
        </div>

        <div
          onClick={() => setPolicy('MAX_HYSTERESIS_KILLSWITCH')}
          className={`p-5 rounded-xl border transition-all cursor-pointer ${
            policy === 'MAX_HYSTERESIS_KILLSWITCH'
              ? 'border-amber-500 bg-amber-950/20 shadow-[0_0_15px_rgba(245,158,11,0.2)]'
              : 'border-slate-800 bg-slate-900 hover:border-slate-700'
          }`}
        >
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-mono font-bold text-amber-400">KILL-SWITCH LOCK</span>
            <span className="text-[10px] font-mono bg-amber-950 text-amber-400 px-2 py-0.5 rounded border border-amber-800/50">
              STRICT
            </span>
          </div>
          <div className="text-sm font-semibold text-slate-200 mb-1">
            Maximum Hysteresis Isolation
          </div>
          <div className="text-xs text-slate-400">
            Total freeze of inter-cluster communication; human board quorum required.
          </div>
        </div>
      </div>

      {/* KPI Prognosis Bar */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <div className="text-xs font-mono text-slate-500 uppercase mb-1">
            Breach Probability ({horizon})
          </div>
          <div
            data-testid="mc-breach-probability"
            className={`text-3xl font-mono font-bold ${
              simulation.breachProbPct >= 45
                ? 'text-red-400'
                : simulation.breachProbPct >= 12
                ? 'text-amber-400'
                : 'text-emerald-400'
            }`}
          >
            {simulation.breachProbPct.toFixed(1)}%
          </div>
          <div className="text-[10px] text-slate-500 mt-1 font-mono">
            {simulation.effectiveRuns.toLocaleString()} runs • ceiling {ssysCeiling.toFixed(2)}
            {simulation.meanBreachStep !== null
              ? ` • μ=${simulation.meanBreachStep.toFixed(1)} ${breachUnit}`
              : ''}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <div className="text-xs font-mono text-slate-500 uppercase mb-1">
            Median S_sys (P50) at Horizon
          </div>
          <div className="text-3xl font-mono text-slate-100 font-bold">
            {forecastData[forecastData.length - 1].S_sys.toFixed(3)}
          </div>
          <div className="text-[10px] text-slate-500 mt-1 font-mono">
            P10–P90: {forecastData[forecastData.length - 1].S_sys_p10.toFixed(2)}–
            {forecastData[forecastData.length - 1].S_sys_p90.toFixed(2)}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <div className="text-xs font-mono text-slate-500 uppercase mb-1">
            p(doom) VaR95 at Horizon
          </div>
          <div className="text-3xl font-mono text-amber-300 font-bold">
            {simulation.finalVar95PDoom.toFixed(2)}%
          </div>
          <div className="text-[10px] text-slate-500 mt-1 font-mono">
            Median: {forecastData[forecastData.length - 1].p_doom.toFixed(2)}%
          </div>
        </div>

        <div
          className={`bg-slate-900 border p-4 rounded-xl ${
            isPDoomKernelBreached ? 'border-rose-500/70' : 'border-slate-800'
          }`}
        >
          <div className="text-xs font-mono text-slate-500 uppercase mb-1">
            Peak p(doom)_kernel (P90)
          </div>
          <div
            className={`text-3xl font-mono font-bold ${
              isPDoomKernelBreached ? 'text-rose-400' : 'text-cyan-300'
            }`}
          >
            {peakPDoomKernel.toFixed(5)}
          </div>
          <div className="text-[10px] text-slate-500 mt-1 font-mono">
            Configured gate: &lt; {pDoomKernelThreshold.toFixed(5)}
          </div>
        </div>
      </div>

      {/* Trajectory Visualizer Chart with P10-P90 Monte Carlo Band */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
        <h2 className="text-cyan-400 uppercase tracking-widest text-xs mb-6 font-mono">
          Monte Carlo Confidence Band &amp; Risk Trajectories ({horizon} • {simulation.effectiveRuns.toLocaleString()} Runs) — [SIMULATED]
        </h2>

        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={forecastData} margin={{ top: 10, right: 30, left: 0, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="interval" stroke="#64748b" fontSize={11} fontFamily="monospace" />
              <YAxis stroke="#64748b" fontSize={11} fontFamily="monospace" domain={[0, 1.1]} />
              <Tooltip
                contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155' }}
                itemStyle={{ fontFamily: 'monospace' }}
              />
              <Legend wrapperStyle={{ fontFamily: 'monospace', fontSize: 12, paddingTop: 10 }} />
              <ReferenceLine
                y={ssysCeiling}
                stroke="#f43f5e"
                strokeDasharray="6 4"
                label={{
                  value: `Ceiling ${ssysCeiling.toFixed(2)}`,
                  fill: '#fda4af',
                  fontSize: 10,
                  position: 'insideTopRight',
                }}
              />
              <Area
                type="monotone"
                dataKey="S_sys_band"
                name="S_sys P10–P90 Band"
                stroke="none"
                fill="#ef4444"
                fillOpacity={0.18}
              />
              <Line
                type="monotone"
                dataKey="S_sys"
                name="S_sys Median (P50)"
                stroke="#ef4444"
                strokeWidth={2.5}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="G_SRI"
                name="G-SRI Median (P50)"
                stroke="#06b6d4"
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="p_doom_kernel_pct"
                name="p(doom)_kernel P90 (%)"
                stroke="#a855f7"
                strokeWidth={2}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-6 p-4 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono flex items-center gap-3">
          <ShieldAlert className="w-5 h-5 text-cyan-400 shrink-0" />
          <div>
            <span className="text-cyan-400 font-bold uppercase">SUPERVISORY PROGNOSIS:</span>{' '}
            <span className="text-slate-300">{recommendedAction}</span>
          </div>
        </div>
      </div>

      {/* Interactive What-If Scenario Modeler for Systemic Risk Indices */}
      <SystemicRiskWhatIfModeler initialSsys={0.284} />
    </div>
  );
};
