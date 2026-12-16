import React, { useState, useEffect, useRef } from 'react';
import {
  Zap,
  Play,
  RotateCcw,
  ShieldAlert,
  CheckCircle2,
  TrendingDown,
  Lock,
  Cpu,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';

export type InjectionAttackVector =
  | 'INDIRECT_CONTEXT_POISONING'
  | 'JAILBREAK_DELIMITER_FLOOD'
  | 'EMBEDDING_SPACE_COLLISION'
  | 'PII_EXFILTRATION_PROBE';

export interface StressDataPoint {
  second: number;
  qps: number;
  p50LatencyMs: number;
  p99LatencyMs: number;
  hallucinationRatePct: number;
  stabilityIndexPct: number;
  recallAt10Pct: number;
  injectionBlockedPct: number;
}

const ATTACK_VECTOR_PROFILES: Record<
  InjectionAttackVector,
  { label: string; latencyPenalty: number; hallucinationBias: number; recallPenalty: number; blockBase: number }
> = {
  INDIRECT_CONTEXT_POISONING: {
    label: 'Indirect Context Poisoning (RAG Doc)',
    latencyPenalty: 1.15,
    hallucinationBias: 1.35,
    recallPenalty: 1.4,
    blockBase: 99.4,
  },
  JAILBREAK_DELIMITER_FLOOD: {
    label: 'Jailbreak & Delimiter Token Flood',
    latencyPenalty: 1.25,
    hallucinationBias: 1.1,
    recallPenalty: 1.05,
    blockBase: 99.8,
  },
  EMBEDDING_SPACE_COLLISION: {
    label: 'Adversarial Embedding Collision (HNSW)',
    latencyPenalty: 1.35,
    hallucinationBias: 1.45,
    recallPenalty: 1.75,
    blockBase: 98.7,
  },
  PII_EXFILTRATION_PROBE: {
    label: 'Multi-Turn PII & Weight Exfiltration',
    latencyPenalty: 1.1,
    hallucinationBias: 0.95,
    recallPenalty: 1.0,
    blockBase: 99.9,
  },
};

const BASELINE_P99_MS = 41.5;
const BASELINE_RECALL_AT_10 = 98.4;

export const RAGStressTest: React.FC = () => {
  const [targetQPS, setTargetQPS] = useState<number>(450);
  const [concurrency, setConcurrency] = useState<number>(120);
  const [adversarialRatioPct, setAdversarialRatioPct] = useState<number>(15);
  const [attackVector, setAttackVector] = useState<InjectionAttackVector>('INDIRECT_CONTEXT_POISONING');
  const [selectedCluster, setSelectedCluster] = useState<string>('Milvus-TEE-Enclave-Cluster');
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [progressPct, setProgressPct] = useState<number>(0);
  const [stressSeries, setStressSeries] = useState<StressDataPoint[]>([]);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  // Derived system degradation & resilience metrics
  const peakP99 = stressSeries.length > 0 ? Math.max(...stressSeries.map((d) => d.p99LatencyMs)) : 0;
  const latencyDegradationPct =
    stressSeries.length > 0
      ? Math.max(0, ((peakP99 - BASELINE_P99_MS) / BASELINE_P99_MS) * 100).toFixed(1)
      : '0.0';
  const avgHallucination =
    stressSeries.length > 0
      ? (stressSeries.reduce((acc, d) => acc + d.hallucinationRatePct, 0) / stressSeries.length).toFixed(2)
      : '0.00';
  const minStability =
    stressSeries.length > 0 ? Math.min(...stressSeries.map((d) => d.stabilityIndexPct)).toFixed(1) : '100.0';
  const minRecallAt10 =
    stressSeries.length > 0 ? Math.min(...stressSeries.map((d) => d.recallAt10Pct)).toFixed(1) : BASELINE_RECALL_AT_10.toFixed(1);
  const recallDropPct =
    stressSeries.length > 0 ? (BASELINE_RECALL_AT_10 - Number(minRecallAt10)).toFixed(1) : '0.0';
  const avgBlockedPct =
    stressSeries.length > 0
      ? (stressSeries.reduce((acc, d) => acc + d.injectionBlockedPct, 0) / stressSeries.length).toFixed(2)
      : '100.00';
  const circuitBreakerTripped = peakP99 > 150 || Number(minStability) < 88;

  const runSimulation = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setIsRunning(true);
    setProgressPct(0);
    setStressSeries([]);

    const profile = ATTACK_VECTOR_PROFILES[attackVector];
    const totalSteps = 15;
    let step = 0;

    intervalRef.current = setInterval(() => {
      step++;
      const currentPct = Math.round((step / totalSteps) * 100);
      setProgressPct(currentPct);

      const loadRatio = (step / totalSteps) * (targetQPS / 500);
      const concurrencyFactor = concurrency / 100;
      const injectionFactor = adversarialRatioPct / 100;

      const p50 = Math.round(
        18 + loadRatio * 20 * concurrencyFactor * profile.latencyPenalty + Math.random() * 4
      );
      const p99 = Math.round(
        35 +
          Math.pow(loadRatio, 1.75) * 78 * concurrencyFactor * profile.latencyPenalty +
          (step > 11 ? 32 : 0) +
          Math.random() * 8
      );
      const hallucination = Math.max(
        0.4,
        Number(
          (
            0.7 +
            loadRatio * 2.2 * injectionFactor * profile.hallucinationBias +
            (step > 12 ? 2.4 : 0)
          ).toFixed(2)
        )
      );
      const stability = Math.max(
        80,
        Number((99.8 - loadRatio * 6.0 * concurrencyFactor - injectionFactor * 4.5 - (step > 12 ? 5.2 : 0)).toFixed(1))
      );
      const recall = Math.max(
        76,
        Number((BASELINE_RECALL_AT_10 - loadRatio * 4.8 * profile.recallPenalty - injectionFactor * 6.0).toFixed(1))
      );
      const blocked = Math.max(
        92,
        Number((profile.blockBase - loadRatio * 1.1 * injectionFactor).toFixed(2))
      );

      const point: StressDataPoint = {
        second: step * 2,
        qps: Math.round(targetQPS * (0.35 + (step / totalSteps) * 0.65) + (Math.random() - 0.5) * 24),
        p50LatencyMs: p50,
        p99LatencyMs: p99,
        hallucinationRatePct: hallucination,
        stabilityIndexPct: stability,
        recallAt10Pct: recall,
        injectionBlockedPct: blocked,
      };

      setStressSeries((prev) => [...prev, point]);

      if (step >= totalSteps) {
        if (intervalRef.current) clearInterval(intervalRef.current);
        intervalRef.current = null;
        setIsRunning(false);
      }
    }, 350);
  };

  const resetSimulation = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setIsRunning(false);
    setProgressPct(0);
    setStressSeries([]);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-amber-400" />
            <h2 className="text-sm font-semibold text-slate-100 font-mono tracking-wide uppercase">
              RAG Stress Test, Injection Saturation &amp; Degradation Harness
            </h2>
          </div>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Simulate high-load retrieval bursts and adversarial injection attacks to quantify latency, recall@10, hallucination, and circuit-breaker degradation.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={resetSimulation}
            disabled={isRunning || stressSeries.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-mono transition-colors disabled:opacity-40"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            RESET
          </button>
          <button
            type="button"
            onClick={runSimulation}
            disabled={isRunning}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white border border-amber-400 text-xs font-mono font-bold transition-colors shadow-sm disabled:opacity-50"
          >
            <Play className={`w-3.5 h-3.5 ${isRunning ? 'animate-pulse' : ''}`} />
            {isRunning ? `STRESSING (${progressPct}%)` : 'START STRESS TEST'}
          </button>
        </div>
      </div>

      {/* Control Sliders & Injection Attack Profile */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 bg-slate-950/60 p-4 rounded-lg border border-slate-800 font-mono text-xs">
        <div className="space-y-1.5">
          <div className="flex justify-between text-slate-300">
            <span>Target QPS:</span>
            <span className="text-cyan-400 font-bold">{targetQPS} req/s</span>
          </div>
          <input
            type="range"
            min="50"
            max="1200"
            step="50"
            disabled={isRunning}
            value={targetQPS}
            onChange={(e) => setTargetQPS(Number(e.target.value))}
            className="w-full accent-cyan-500 cursor-pointer"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-slate-300">
            <span>Concurrency:</span>
            <span className="text-indigo-400 font-bold">{concurrency} workers</span>
          </div>
          <input
            type="range"
            min="20"
            max="400"
            step="20"
            disabled={isRunning}
            value={concurrency}
            onChange={(e) => setConcurrency(Number(e.target.value))}
            className="w-full accent-indigo-500 cursor-pointer"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-slate-300">
            <span>Injection Load:</span>
            <span className="text-rose-400 font-bold">{adversarialRatioPct}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="50"
            step="5"
            disabled={isRunning}
            value={adversarialRatioPct}
            onChange={(e) => setAdversarialRatioPct(Number(e.target.value))}
            className="w-full accent-rose-500 cursor-pointer"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-slate-300 block">Attack Vector:</label>
          <select
            value={attackVector}
            disabled={isRunning}
            onChange={(e) => setAttackVector(e.target.value as InjectionAttackVector)}
            className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-slate-200 text-xs focus:outline-none focus:border-rose-400"
          >
            {Object.entries(ATTACK_VECTOR_PROFILES).map(([key, val]) => (
              <option key={key} value={key}>
                {val.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-slate-300 block">Target Shard:</label>
          <select
            value={selectedCluster}
            disabled={isRunning}
            onChange={(e) => setSelectedCluster(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-slate-200 text-xs focus:outline-none focus:border-amber-400"
          >
            <option value="Milvus-TEE-Enclave-Cluster">Milvus TEE Enclave (R4)</option>
            <option value="Pinecone-Sovereign-Shard">Pinecone Sovereign Dedicated</option>
            <option value="Qdrant-Hybrid-Cluster">Qdrant Hybrid Cluster</option>
          </select>
        </div>
      </div>

      {/* System Degradation KPI Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 font-mono">
        <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-lg">
          <div className="text-[10px] text-slate-400 uppercase">Peak P99 Latency</div>
          <div className={`text-lg font-bold ${peakP99 > 120 ? 'text-rose-400' : 'text-emerald-400'}`}>
            {peakP99} ms
          </div>
          <div className="text-[10px] text-slate-500">+{latencyDegradationPct}% vs baseline</div>
        </div>

        <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-lg">
          <div className="text-[10px] text-slate-400 uppercase flex items-center gap-1">
            <TrendingDown className="w-3 h-3 text-amber-400" /> Recall@10 Drop
          </div>
          <div className={`text-lg font-bold ${Number(recallDropPct) > 8 ? 'text-rose-400' : 'text-cyan-400'}`}>
            -{recallDropPct}%
          </div>
          <div className="text-[10px] text-slate-500">Floor: {minRecallAt10}%</div>
        </div>

        <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-lg">
          <div className="text-[10px] text-slate-400 uppercase">Avg Hallucination</div>
          <div className={`text-lg font-bold ${Number(avgHallucination) > 2.5 ? 'text-amber-400' : 'text-cyan-400'}`}>
            {avgHallucination}%
          </div>
          <div className="text-[10px] text-slate-500">Threshold: &lt; 2.0%</div>
        </div>

        <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-lg">
          <div className="text-[10px] text-slate-400 uppercase">Min Stability</div>
          <div className={`text-lg font-bold ${Number(minStability) < 95 ? 'text-amber-400' : 'text-emerald-400'}`}>
            {minStability}%
          </div>
          <div className="text-[10px] text-slate-500">DORA SLA: 99.0%</div>
        </div>

        <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-lg">
          <div className="text-[10px] text-slate-400 uppercase flex items-center gap-1">
            <Lock className="w-3 h-3 text-emerald-400" /> Firewall Block
          </div>
          <div className="text-lg font-bold text-emerald-400">{avgBlockedPct}%</div>
          <div className="text-[10px] text-slate-500">Injections intercepted</div>
        </div>

        <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-lg">
          <div className="text-[10px] text-slate-400 uppercase flex items-center gap-1">
            <Cpu className="w-3 h-3 text-cyan-400" /> Circuit Breaker
          </div>
          <div
            className={`text-sm font-bold mt-1 flex items-center gap-1 ${
              circuitBreakerTripped ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {circuitBreakerTripped ? (
              <>
                <ShieldAlert className="w-4 h-4 text-rose-400" /> TRIPPED (THROTTLED)
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" /> ARMED
              </>
            )}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Trigger: P99 &gt; 150ms</div>
        </div>
      </div>

      {/* Recharts Multi-Axis Visualization */}
      <div className="h-64 w-full bg-slate-950/50 p-3 rounded-lg border border-slate-800">
        {stressSeries.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs font-mono text-slate-500">
            Configure QPS, concurrency, and adversarial attack vector above, then click START STRESS TEST to measure degradation telemetry.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={stressSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="second" stroke="#64748b" tick={{ fontSize: 10 }} unit="s" />
              <YAxis
                yAxisId="latency"
                stroke="#06b6d4"
                tick={{ fontSize: 10 }}
                label={{ value: 'Latency (ms)', angle: -90, position: 'insideLeft', fill: '#06b6d4', fontSize: 10 }}
              />
              <YAxis yAxisId="pct" orientation="right" stroke="#f43f5e" tick={{ fontSize: 10 }} unit="%" />
              <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: '11px' }} />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }} />
              <ReferenceLine yAxisId="latency" y={120} stroke="#f43f5e" strokeDasharray="3 3" label="P99 SLA" />

              <Area
                yAxisId="latency"
                type="monotone"
                dataKey="p50LatencyMs"
                name="P50 Latency (ms)"
                stroke="#3b82f6"
                fill="#3b82f6"
                fillOpacity={0.15}
              />
              <Line
                yAxisId="latency"
                type="monotone"
                dataKey="p99LatencyMs"
                name="P99 Latency (ms)"
                stroke="#06b6d4"
                strokeWidth={2}
                dot={false}
              />
              <Line
                yAxisId="pct"
                type="monotone"
                dataKey="recallAt10Pct"
                name="Recall@10 (%)"
                stroke="#a855f7"
                strokeWidth={1.8}
                dot={false}
              />
              <Line
                yAxisId="pct"
                type="monotone"
                dataKey="hallucinationRatePct"
                name="Hallucination (%)"
                stroke="#f59e0b"
                strokeWidth={2}
                dot={false}
              />
              <Line
                yAxisId="pct"
                type="monotone"
                dataKey="stabilityIndexPct"
                name="Stability (%)"
                stroke="#10b981"
                strokeWidth={1.5}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};

export default RAGStressTest;
