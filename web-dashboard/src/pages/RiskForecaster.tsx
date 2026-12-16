import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  TrendingUp,
  ShieldAlert,
  BellRing,
  Sliders,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { SystemicRiskWhatIfModeler } from '../components/analytics/SystemicRiskWhatIfModeler';
import { useToast } from '../components/ui/Toast';

type PolicyMode = 'BASELINE_UNCONSTRAINED' | 'PROACTIVE_CONTAINMENT' | 'MAX_HYSTERESIS_KILLSWITCH';

export const RiskForecaster: React.FC = () => {
  const { showToast } = useToast();
  const [horizon, setHorizon] = useState<'30d' | '90d' | '365d'>('90d');
  const [policy, setPolicy] = useState<PolicyMode>('PROACTIVE_CONTAINMENT');
  const [agentSpawnsPerDay, setAgentSpawnsPerDay] = useState(120);
  // Configurable p(doom)_kernel safety ceiling (default: 0.00010 == 0.010%)
  const [pDoomKernelThreshold, setPDoomKernelThreshold] = useState<number>(0.0001);
  const lastAlertKeyRef = useRef<string>('');

  // Generate predictive trajectory data deterministically based on policy, horizon & spawn load
  const forecastData = useMemo(() => {
    const pointsCount = horizon === '30d' ? 30 : horizon === '90d' ? 45 : 52;
    const data = [];

    let currentSsys = 0.925;
    let currentPdoom = 0.0125;
    let currentPdoomKernel = 0.000038;
    let currentGsri = 0.65;

    const spawnPressure = Math.max(0.5, agentSpawnsPerDay / 120);
    const driftFactor =
      policy === 'BASELINE_UNCONSTRAINED'
        ? 0.015 * spawnPressure
        : policy === 'PROACTIVE_CONTAINMENT'
        ? -0.006
        : -0.025;

    const kernelMultiplier =
      policy === 'BASELINE_UNCONSTRAINED'
        ? 1.035 + (spawnPressure - 1) * 0.02
        : policy === 'PROACTIVE_CONTAINMENT'
        ? 0.965
        : 0.92;

    for (let i = 0; i <= pointsCount; i++) {
      const dayLabel = horizon === '30d' ? `D+${i}` : horizon === '90d' ? `D+${i * 2}` : `W+${i}`;
      const wave = Math.sin(i * 0.65) * 0.008;

      currentSsys = Math.min(1.0, Math.max(0.1, currentSsys + driftFactor + wave));
      currentGsri = Math.min(1.0, Math.max(0.1, currentGsri + driftFactor * 0.8 + wave));
      currentPdoom = Math.min(
        0.2,
        Math.max(0.001, currentPdoom * (policy === 'BASELINE_UNCONSTRAINED' ? 1.03 : 0.97))
      );
      currentPdoomKernel = Math.min(
        0.01,
        Math.max(0.000001, currentPdoomKernel * kernelMultiplier)
      );

      data.push({
        interval: dayLabel,
        S_sys: parseFloat(currentSsys.toFixed(3)),
        G_SRI: parseFloat(currentGsri.toFixed(3)),
        p_doom: parseFloat((currentPdoom * 100).toFixed(3)), // % scale
        p_doom_kernel: parseFloat(currentPdoomKernel.toFixed(6)), // raw probability
        p_doom_kernel_pct: parseFloat((currentPdoomKernel * 100).toFixed(4)),
      });
    }
    return data;
  }, [horizon, policy, agentSpawnsPerDay]);

  const peakPDoomKernel = useMemo(
    () => Math.max(...forecastData.map((d) => d.p_doom_kernel)),
    [forecastData]
  );

  const isPDoomKernelBreached = peakPDoomKernel >= pDoomKernelThreshold;

  // Trigger ToastProvider alert whenever p(doom)_kernel crosses configurable threshold
  useEffect(() => {
    if (isPDoomKernelBreached) {
      const alertKey = `${policy}-${horizon}-${pDoomKernelThreshold.toFixed(6)}-${peakPDoomKernel.toFixed(6)}`;
      if (lastAlertKeyRef.current !== alertKey) {
        lastAlertKeyRef.current = alertKey;
        showToast(
          `p(doom)_kernel peak (${peakPDoomKernel.toFixed(6)} / ${(peakPDoomKernel * 100).toFixed(4)}%) crossed threshold (${pDoomKernelThreshold.toFixed(6)}).`,
          {
            title: 'p(doom)_kernel Threshold Crossed [SIMULATED]',
            variant: 'CRITICAL',
            detail: `Policy=${policy} | Horizon=${horizon} | Containment: Engage EAIP v2.4 semantic firewall & hardware enclave SCRAM lock.`,
            durationMs: 6500,
          }
        );
      }
    } else {
      lastAlertKeyRef.current = '';
    }
  }, [isPDoomKernelBreached, peakPDoomKernel, pDoomKernelThreshold, policy, horizon, showToast]);

  const handleManualThresholdTest = () => {
    showToast(
      `Manual containment check: current peak p(doom)_kernel = ${peakPDoomKernel.toFixed(6)} vs ceiling ${pDoomKernelThreshold.toFixed(6)}.`,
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

  const breachProbability =
    policy === 'BASELINE_UNCONSTRAINED'
      ? '74.2%'
      : policy === 'PROACTIVE_CONTAINMENT'
      ? '3.8%'
      : '0.4%';

  const recommendedAction =
    policy === 'BASELINE_UNCONSTRAINED'
      ? 'CRITICAL: Deploy EAIP v2.4 semantic filters immediately to halt uncontrolled agent replication.'
      : policy === 'PROACTIVE_CONTAINMENT'
      ? 'NOMINAL: Systemic risk parameters stabilizing. Maintain continuous zero-trust attestation.'
      : 'CONTAINED: Maximum quarantine active. Prepare gradual rollback via Board quorum.';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-3">
            <TrendingUp className="text-cyan-400" />
            RISKFORECASTER: PREDICTIVE TRAJECTORY SIMULATION
          </h1>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Monte Carlo forecasting of [FICTIONAL] systemic risk indices (S_sys, G-SRI, p(doom), p(doom)_kernel) — [SIMULATED / PLACEHOLDER].
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs font-mono">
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
      </div>

      {/* Configurable p(doom)_kernel Alert Threshold Control Bar */}
      <div
        data-testid="pdoom-kernel-threshold-panel"
        className={`rounded-xl border p-4 font-mono text-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
          isPDoomKernelBreached
            ? 'bg-rose-950/30 border-rose-500/80'
            : 'bg-slate-900 border-slate-800'
        }`}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            {isPDoomKernelBreached ? (
              <AlertTriangle className="w-4 h-4 text-rose-400 animate-pulse" />
            ) : (
              <Sliders className="w-4 h-4 text-cyan-400" />
            )}
            <span className="font-bold text-slate-100">
              Configurable p(doom)_kernel Toast Notification Threshold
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
            Triggers ToastProvider alert when peak projected p(doom)_kernel ({peakPDoomKernel.toFixed(6)}) meets or exceeds ceiling ({pDoomKernelThreshold.toFixed(6)}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-slate-300">
            <span>Threshold:</span>
            <input
              type="range"
              aria-label="p(doom)_kernel alert threshold"
              data-testid="pdoom-kernel-threshold-slider"
              min={0.00001}
              max={0.0005}
              step={0.00001}
              value={pDoomKernelThreshold}
              onChange={(e) => setPDoomKernelThreshold(parseFloat(e.target.value))}
              className="accent-cyan-400 w-36"
            />
            <span className="text-cyan-300 font-bold w-20">
              {pDoomKernelThreshold.toFixed(5)}
            </span>
          </label>

          <label className="flex items-center gap-2 text-slate-300">
            <span>Spawns/day:</span>
            <input
              type="number"
              aria-label="Agent spawns per day"
              min={20}
              max={500}
              step={20}
              value={agentSpawnsPerDay}
              onChange={(e) =>
                setAgentSpawnsPerDay(Math.max(20, Math.min(500, Number(e.target.value) || 120)))
              }
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1 w-20 text-slate-100"
            />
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
            className={`text-3xl font-mono font-bold ${
              policy === 'BASELINE_UNCONSTRAINED'
                ? 'text-red-400'
                : policy === 'PROACTIVE_CONTAINMENT'
                ? 'text-emerald-400'
                : 'text-amber-400'
            }`}
          >
            {breachProbability}
          </div>
          <div className="text-[10px] text-slate-500 mt-1 font-mono">
            Simulated across 10,000 Monte Carlo runs
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <div className="text-xs font-mono text-slate-500 uppercase mb-1">
            Projected S_sys at Horizon
          </div>
          <div className="text-3xl font-mono text-slate-100 font-bold">
            {forecastData[forecastData.length - 1].S_sys}
          </div>
          <div className="text-[10px] text-slate-500 mt-1 font-mono">
            Systemic threshold ceiling: 0.850
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <div className="text-xs font-mono text-slate-500 uppercase mb-1">
            Projected p(doom) Rate
          </div>
          <div className="text-3xl font-mono text-slate-100 font-bold">
            {forecastData[forecastData.length - 1].p_doom}%
          </div>
          <div className="text-[10px] text-slate-500 mt-1 font-mono">
            Fiduciary target: &lt; 0.050%
          </div>
        </div>

        <div
          className={`bg-slate-900 border p-4 rounded-xl ${
            isPDoomKernelBreached ? 'border-rose-500/70' : 'border-slate-800'
          }`}
        >
          <div className="text-xs font-mono text-slate-500 uppercase mb-1">
            Peak p(doom)_kernel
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

      {/* Trajectory Visualizer Chart */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
        <h2 className="text-cyan-400 uppercase tracking-widest text-xs mb-6 font-mono">
          Forward-Looking Trajectory Curves ({horizon}) — [SIMULATED / PLACEHOLDER]
        </h2>

        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={forecastData} margin={{ top: 10, right: 30, left: 0, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="interval" stroke="#64748b" fontSize={11} fontFamily="monospace" />
              <YAxis stroke="#64748b" fontSize={11} fontFamily="monospace" domain={[0, 1.1]} />
              <Tooltip
                contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155' }}
                itemStyle={{ fontFamily: 'monospace' }}
              />
              <Legend wrapperStyle={{ fontFamily: 'monospace', fontSize: 12, paddingTop: 10 }} />
              <Line
                type="monotone"
                dataKey="S_sys"
                name="S_sys (Systemic Risk)"
                stroke="#ef4444"
                strokeWidth={2.5}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="G_SRI"
                name="G-SRI (Global Fragility)"
                stroke="#06b6d4"
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="p_doom"
                name="p(doom) % Scale"
                stroke="#f59e0b"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="p_doom_kernel_pct"
                name="p(doom)_kernel % Scale"
                stroke="#a855f7"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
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
