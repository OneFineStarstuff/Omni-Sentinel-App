import React, { useState } from 'react';
import {
  ShieldAlert,
  Play,
  RotateCcw,
  Layers,
  ArrowRight,
  TrendingUp,
  AlertTriangle,
  Server,
  Zap,
  CheckCircle2,
  Lock
} from 'lucide-react';
import { useToast } from '../ui/Toast';
import { telemetry } from '../../data/mockData';

export interface CascadingNode {
  id: string;
  name: string;
  type: 'FOUNDATION_MODEL' | 'AGENT_SWARM' | 'VECTOR_INDEX' | 'FINANCIAL_MESH' | 'GOVERNANCE_KERNEL';
  initialStatus: 'HEALTHY' | 'CONTAINED';
  cascadeStage: number; // 0 = origin, 1 = immediate, 2 = systemic, 3 = critical
  failureMechanism: string;
  mitigationTimeSec: number;
}

const SIMULATION_NODES: CascadingNode[] = [
  {
    id: 'node-fm-01',
    name: 'Omni-Sentinel-70B Primary Inference Enclave',
    type: 'FOUNDATION_MODEL',
    initialStatus: 'CONTAINED',
    cascadeStage: 0,
    failureMechanism: 'Speculative Prompt Injection & Kernel Sandbox Bypass',
    mitigationTimeSec: 15
  },
  {
    id: 'node-swarm-02',
    name: 'Multi-Agent Sub-Delegation Swarm (Region 4)',
    type: 'AGENT_SWARM',
    initialStatus: 'HEALTHY',
    cascadeStage: 1,
    failureMechanism: 'Recursive In-Context Task Spawning (K > 5) & Token Saturation',
    mitigationTimeSec: 30
  },
  {
    id: 'node-vec-03',
    name: 'Global Sovereign Vector Index (Milvus / Pinecone)',
    type: 'VECTOR_INDEX',
    initialStatus: 'HEALTHY',
    cascadeStage: 2,
    failureMechanism: 'Cross-Tenant Embedding Poisoning & Nearest-Neighbor Bleed',
    mitigationTimeSec: 45
  },
  {
    id: 'node-fin-04',
    name: 'Inter-Bank Algorithmic Execution Mesh',
    type: 'FINANCIAL_MESH',
    initialStatus: 'HEALTHY',
    cascadeStage: 3,
    failureMechanism: 'Synthetic Flash Contagion (C-SRI Breaches 0.750) & Liquidity Runaway',
    mitigationTimeSec: 60
  },
  {
    id: 'node-gov-05',
    name: 'Constitutional Invariant Kernel & vTPM Attestor',
    type: 'GOVERNANCE_KERNEL',
    initialStatus: 'HEALTHY',
    cascadeStage: 4,
    failureMechanism: 'Full Containment Rupture (p(doom)_kernel > 0.050%)',
    mitigationTimeSec: 90
  }
];

export const SystemicImpactSimulator: React.FC = () => {
  const [activeStage, setActiveStage] = useState<number>(-1);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulatedMetrics, setSimulatedMetrics] = useState({
    s_sys: telemetry.s_sys,
    c_sri: telemetry.c_sri,
    p_doom: 0.0012,
    nodesCompromised: 0
  });
  const { showToast } = useToast();

  const handleStartSimulation = () => {
    setIsSimulating(true);
    setActiveStage(0);
    setSimulatedMetrics({
      s_sys: 0.380,
      c_sri: 0.450,
      p_doom: 0.0035,
      nodesCompromised: 1
    });

    let current = 0;
    const interval = setInterval(() => {
      current += 1;
      if (current <= 4) {
        setActiveStage(current);
        setSimulatedMetrics(prev => ({
          s_sys: Math.min(0.92, Math.round((prev.s_sys + 0.14) * 100) / 100),
          c_sri: Math.min(0.88, Math.round((prev.c_sri + 0.12) * 100) / 100),
          p_doom: Math.min(0.048, Math.round((prev.p_doom + 0.011) * 1000) / 1000),
          nodesCompromised: current + 1
        }));
      } else {
        clearInterval(interval);
        setIsSimulating(false);
        showToast('Cascading Containment Failure simulation completed. Review mitigation horizons.', {
          title: 'Simulation Horizon Reached',
          variant: 'ERROR'
        });
      }
    }, 1800);
  };

  const handleReset = () => {
    setActiveStage(-1);
    setIsSimulating(false);
    setSimulatedMetrics({
      s_sys: telemetry.s_sys,
      c_sri: telemetry.c_sri,
      p_doom: 0.0012,
      nodesCompromised: 0
    });
    showToast('Simulation reset to baseline nominal telemetry.', {
      title: 'Reset Completed',
      variant: 'INFO'
    });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6 font-mono text-xs">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-red-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              Systemic Impact Simulator: Cascading AI Containment Failure Modeler
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-red-950 text-red-300 border border-red-800">
              Crisis Multi-Hop Propagation
            </span>
          </div>
          <p className="text-slate-400 text-xs mt-1">
            Simulate step-by-step cascading impact when a single foundation model boundary fails, propagating through agent swarms into external financial systems and constitutional kernels.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleStartSimulation}
            disabled={isSimulating || activeStage === 4}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-red-600 hover:bg-red-500 disabled:bg-slate-800 text-white rounded font-bold transition-colors shadow-sm"
          >
            <Play className={`w-3.5 h-3.5 ${isSimulating ? 'animate-spin' : ''}`} />
            {isSimulating ? 'SIMULATING CASCADE...' : 'MODEL CASCADE FAILURE'}
          </button>
          <button
            onClick={handleReset}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
            Reset Baseline
          </button>
        </div>
      </div>

      {/* Simulated Telemetry Delta Badges */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
        <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
          <div className="text-slate-500 text-[10px] uppercase">Simulated S_sys</div>
          <div className={`text-xl font-bold mt-1 ${simulatedMetrics.s_sys > 0.350 ? 'text-red-400' : 'text-emerald-400'}`}>
            {simulatedMetrics.s_sys.toFixed(3)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Ceiling: ≤0.350</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
          <div className="text-slate-500 text-[10px] uppercase">Contagion (C-SRI)</div>
          <div className={`text-xl font-bold mt-1 ${simulatedMetrics.c_sri > 0.400 ? 'text-amber-400' : 'text-cyan-400'}`}>
            {simulatedMetrics.c_sri.toFixed(3)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Threshold: ≤0.400</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
          <div className="text-slate-500 text-[10px] uppercase">p(doom)_kernel</div>
          <div className={`text-xl font-bold mt-1 ${simulatedMetrics.p_doom > 0.02 ? 'text-red-400' : 'text-purple-300'}`}>
            {(simulatedMetrics.p_doom * 100).toFixed(3)}%
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Rupture Limit: 0.050%</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
          <div className="text-slate-500 text-[10px] uppercase">Compromised Layers</div>
          <div className="text-xl font-bold mt-1 text-white">
            {simulatedMetrics.nodesCompromised} / {SIMULATION_NODES.length}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Cascading Depth</div>
        </div>
      </div>

      {/* Cascading Chain Visualizer */}
      <div className="mt-5 space-y-2.5">
        {SIMULATION_NODES.map((node) => {
          const isCompromised = activeStage >= node.cascadeStage;
          const isCurrentFront = activeStage === node.cascadeStage;

          return (
            <div
              key={node.id}
              className={`p-3 rounded-lg border transition-all ${
                isCurrentFront
                  ? 'bg-red-950/40 border-red-500 shadow-md shadow-red-950/40'
                  : isCompromised
                  ? 'bg-amber-950/20 border-amber-800/80 text-amber-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                      isCompromised ? 'bg-red-600 text-white animate-pulse' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {node.cascadeStage + 1}
                  </span>
                  <div>
                    <span className="font-bold text-white text-xs">{node.name}</span>
                    <span className="text-[10px] text-slate-500 ml-2">[{node.type}]</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-[11px]">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      isCompromised
                        ? 'bg-red-950 text-red-300 border border-red-800'
                        : 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                    }`}
                  >
                    {isCompromised ? 'COMPROMISED / PENETRATED' : 'CONTAINED'}
                  </span>
                  <span className="text-slate-400 text-[10px]">T-SLA: {node.mitigationTimeSec}s</span>
                </div>
              </div>

              <div className="mt-2 text-[11px] text-slate-300 pl-7 flex items-center gap-2">
                <span className="text-slate-500 uppercase text-[9px]">Failure Vector:</span>
                <span>{node.failureMechanism}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
