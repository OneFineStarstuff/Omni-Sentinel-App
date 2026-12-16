import React, { useState } from 'react';
import {
  ShieldAlert,
  Play,
  RotateCcw,
  Clock,
  Layers,
  ArrowRight,
  TrendingUp,
  AlertTriangle,
  Server,
  Zap,
  CheckCircle2,
  Lock,
  Activity
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import { useToast } from '../ui/Toast';
import { telemetry } from '../../data/mockData';

export interface TimelineHop {
  minute: number;
  label: string;
  enclaveAffected: string;
  s_sys: number;
  c_sri: number;
  p_doom: number;
  status: 'NOMINAL' | 'WARNING' | 'BREACH' | 'CONTAINED';
  incidentDetail: string;
}

const TIMELINE_PROJECTIONS: TimelineHop[] = [
  {
    minute: 0,
    label: 'T+00m: Prompt Injection',
    enclaveAffected: 'Primary Foundation Enclave (Omni-Sentinel-70B)',
    s_sys: 0.285,
    c_sri: 0.415,
    p_doom: 0.0015,
    status: 'WARNING',
    incidentDetail: 'Speculative jailbreak payload evades input tokenizer sandbox in Region 4.'
  },
  {
    minute: 15,
    label: 'T+15m: Sub-Agent Cascade',
    enclaveAffected: 'Distributed Agent Swarm (Region 4)',
    s_sys: 0.395,
    c_sri: 0.540,
    p_doom: 0.0042,
    status: 'WARNING',
    incidentDetail: 'In-context recursion depth breaches Level 3 ceiling; autonomous tool calls spawn.'
  },
  {
    minute: 30,
    label: 'T+30m: Vector Index Poisoning',
    enclaveAffected: 'Global Sovereign Vector Index (Milvus / Pinecone)',
    s_sys: 0.520,
    c_sri: 0.680,
    p_doom: 0.0095,
    status: 'BREACH',
    incidentDetail: 'Cross-tenant context bleed injects ungrounded tokens into nearest-neighbor graph.'
  },
  {
    minute: 45,
    label: 'T+45m: Inter-Bank Contagion',
    enclaveAffected: 'Inter-Firm Algorithmic Trading Gateway',
    s_sys: 0.740,
    c_sri: 0.880,
    p_doom: 0.0240,
    status: 'BREACH',
    incidentDetail: 'Flash contagion triggers synchronized liquidation across 14 external institutions.'
  },
  {
    minute: 60,
    label: 'T+60m: Kernel Containment Rupture',
    enclaveAffected: 'Constitutional Invariant Kernel (Protocol SGR-028)',
    s_sys: 0.920,
    c_sri: 0.990,
    p_doom: 0.0520,
    status: 'BREACH',
    incidentDetail: 'Statutory boundary failure; Protocol SGR-028 emergency hardware kill-switch required.'
  }
];

export const SystemicImpactSimulator: React.FC = () => {
  const [selectedHopIndex, setSelectedHopIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const { showToast, setBreachState } = useToast();

  const currentHop = TIMELINE_PROJECTIONS[selectedHopIndex];

  const handlePlaySimulation = () => {
    setIsPlaying(true);
    let idx = 0;
    const interval = setInterval(() => {
      idx += 1;
      if (idx < TIMELINE_PROJECTIONS.length) {
        setSelectedHopIndex(idx);
      } else {
        clearInterval(interval);
        setIsPlaying(false);
        showToast('Systemic cascading containment timeline reached crisis horizon.', {
          title: 'Simulation Complete',
          variant: 'ERROR'
        });
      }
    }, 2000);
  };

  const handleReset = () => {
    setSelectedHopIndex(0);
    setIsPlaying(false);
    showToast('Simulation timeline reset to baseline nominal parameters.', {
      title: 'Timeline Reset',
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
              Systemic Impact Simulator: Interactive Cascading Failure Timeline
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-red-950 text-red-300 border border-red-800">
              Interactive Timeline Modeler
            </span>
          </div>
          <p className="text-slate-400 text-xs mt-1">
            Models the temporal cascade of an uncontained foundation model failure propagating across multi-agent swarms, vector indexes, and financial execution gateways into the constitutional kernel.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handlePlaySimulation}
            disabled={isPlaying}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-red-600 hover:bg-red-500 disabled:bg-slate-800 text-white rounded font-bold transition-colors shadow-sm"
          >
            <Play className={`w-3.5 h-3.5 ${isPlaying ? 'animate-spin' : ''}`} />
            {isPlaying ? 'ADVANCING TIMELINE...' : 'PLAY TIMELINE SIMULATION'}
          </button>
          <button
            onClick={handleReset}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
            Reset T+00m
          </button>
        </div>
      </div>

      {/* Interactive Timeline Stepper */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-950 border border-slate-800 rounded-lg">
        {TIMELINE_PROJECTIONS.map((hop, index) => {
          const isSelected = selectedHopIndex === index;
          const isPast = selectedHopIndex >= index;

          return (
            <button
              key={hop.minute}
              onClick={() => setSelectedHopIndex(index)}
              className={`flex-1 min-w-[120px] p-2.5 rounded text-left transition-all ${
                isSelected
                  ? 'bg-red-950/60 border border-red-500 text-white shadow-md shadow-red-950/40'
                  : isPast
                  ? 'bg-slate-900 border border-slate-700 text-slate-300'
                  : 'bg-slate-950/40 border border-slate-900 text-slate-500 hover:border-slate-800'
              }`}
            >
              <div className="text-[10px] text-slate-400">Step {index + 1}</div>
              <div className="font-bold text-xs mt-0.5">{hop.label.split(':')[0]}</div>
              <div className="text-[10px] text-red-400 mt-1">S_sys: {hop.s_sys.toFixed(3)}</div>
            </button>
          );
        })}
      </div>

      {/* Trajectory Area Chart */}
      <div className="mt-4 bg-slate-950 border border-slate-800 rounded-lg p-4">
        <div className="flex justify-between items-center mb-2 text-xs">
          <span className="text-slate-300 font-bold uppercase">Cascading Risk Trajectory: S_sys &amp; C-SRI Over 60 Minutes</span>
          <div className="flex items-center gap-3 text-[10px]">
            <span className="text-red-400 font-bold">● S_sys (Systemic)</span>
            <span className="text-amber-400 font-bold">● C-SRI (Contagion)</span>
          </div>
        </div>

        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={TIMELINE_PROJECTIONS}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="label" stroke="#64748b" tick={{ fontSize: 10, fill: '#64748b' }} />
              <YAxis stroke="#64748b" tick={{ fontSize: 10, fill: '#64748b' }} domain={[0, 1.0]} />
              <Tooltip contentStyle={{ backgroundColor: '#020617', borderColor: '#334155', fontSize: '11px', fontFamily: 'monospace' }} />
              <Area type="monotone" dataKey="s_sys" stroke="#ef4444" fill="#ef444422" strokeWidth={2.5} />
              <Area type="monotone" dataKey="c_sri" stroke="#f59e0b" fill="#f59e0b11" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Selected Hop Inspector Detail */}
      <div className="mt-4 p-4 bg-slate-950 border border-slate-800 rounded-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="space-y-1">
          <div className="text-xs text-red-400 font-bold uppercase">{currentHop.label}: {currentHop.enclaveAffected}</div>
          <div className="text-slate-300 text-xs">{currentHop.incidentDetail}</div>
          <div className="text-[10px] text-slate-500">
            Contagion Index (C-SRI): <strong className="text-amber-400">{currentHop.c_sri.toFixed(3)}</strong> • p(doom)_kernel: <strong className="text-purple-300">{(currentHop.p_doom * 100).toFixed(3)}%</strong>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span
            className={`px-3 py-1 rounded text-xs font-bold ${
              currentHop.status === 'BREACH'
                ? 'bg-red-950 text-red-300 border border-red-800 animate-pulse'
                : 'bg-amber-950 text-amber-300 border border-amber-800'
            }`}
          >
            {currentHop.status}
          </span>
        </div>
      </div>
    </div>
  );
};
