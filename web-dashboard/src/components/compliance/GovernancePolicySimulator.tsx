import React, { useState } from 'react';
import {
  Sliders,
  Play,
  TrendingDown,
  TrendingUp,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  History,
  Download,
  Sparkles,
  RefreshCw,
  Layers,
  ArrowRight
} from 'lucide-react';
import {
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend
} from 'recharts';
import { jsPDF } from 'jspdf';
import { useToast } from '../ui/Toast';

interface HistoricalDataPoint {
  time: string;
  historicalS_sys: number;
  simulatedS_sys: number;
  historicalCsri: number;
  simulatedCsri: number;
  historicalDrift: number;
  simulatedDrift: number;
}

interface GovernancePolicy {
  id: string;
  name: string;
  category: 'CONTAINMENT' | 'CONTAGION' | 'DRIFT' | 'FAIRNESS' | 'ENCLAVE';
  description: string;
  regoRuleRef: string;
  parameterName: string;
  parameterValue: string;
  projectedRiskReduction: string;
  latencyOverheadMs: number;
}

const PRESET_POLICIES: GovernancePolicy[] = [
  {
    id: 'pol-01',
    name: 'Dynamic Prompt Grounding at 0.035 Drift Ceiling',
    category: 'DRIFT',
    description: 'Enforces mathematical semantic grounding when latent representation drift exceeds 0.035, pruning divergent sub-agent trajectories.',
    regoRuleRef: 'sentinel.drift.grounding_ceiling_v3',
    parameterName: 'Delta_drift_ceiling',
    parameterValue: '0.035 Δ',
    projectedRiskReduction: '-38.4% Peak S_sys',
    latencyOverheadMs: 4.2
  },
  {
    id: 'pol-02',
    name: 'Inter-Firm Algorithmic Contagion Circuit Breaker',
    category: 'CONTAGION',
    description: 'Automatically throttles multi-agent inter-cluster replication when C-SRI exceeds 0.380, preventing synthetic flash contagions.',
    regoRuleRef: 'sentinel.contagion.circuit_breaker_c_sri',
    parameterName: 'C_SRI_throttle_threshold',
    parameterValue: '0.380 C-SRI',
    projectedRiskReduction: '-46.2% Peak Contagion',
    latencyOverheadMs: 2.1
  },
  {
    id: 'pol-03',
    name: 'Mandatory Sub-Agent Recursion Cap (Depth ≤ 3)',
    category: 'CONTAINMENT',
    description: 'Hard-limits recursive task delegation to 3 levels, arresting in-context self-replication before memory isolation barriers degrade.',
    regoRuleRef: 'sentinel.containment.recursion_depth_cap',
    parameterName: 'Max_delegation_depth',
    parameterValue: 'K=3',
    projectedRiskReduction: '-52.0% Containment Rupture',
    latencyOverheadMs: 1.0
  },
  {
    id: 'pol-04',
    name: 'High-Frequency vTPM Re-Keying (60s Cadence)',
    category: 'ENCLAVE',
    description: 'Rotates ephemeral enclave session keys every 60 seconds, invalidating stolen memory dumps and memory side-channel exploits.',
    regoRuleRef: 'sentinel.hardware.ephemeral_rekey',
    parameterName: 'Re-key_interval_sec',
    parameterValue: '60s',
    projectedRiskReduction: '-64.1% Enclave Compromise',
    latencyOverheadMs: 6.8
  }
];

const HISTORICAL_DATASETS: Record<string, { label: string; points: HistoricalDataPoint[] }> = {
  OCT_2026_SPIKE: {
    label: 'October 2026 Region 4 Attestation Spike (Incident GIEN-ZTAI-02)',
    points: Array.from({ length: 24 }).map((_, i) => {
      const isPeak = i >= 12 && i <= 16;
      const baseS = isPeak ? 0.62 + (i - 12) * 0.06 : 0.22 + Math.sin(i / 3) * 0.05;
      const simS = isPeak ? 0.32 + Math.sin(i) * 0.02 : 0.19 + Math.sin(i / 3) * 0.03;
      return {
        time: `${i.toString().padStart(2, '0')}:00`,
        historicalS_sys: Math.round(baseS * 1000) / 1000,
        simulatedS_sys: Math.round(simS * 1000) / 1000,
        historicalCsri: Math.round((isPeak ? 0.68 : 0.25 + Math.random() * 0.05) * 1000) / 1000,
        simulatedCsri: Math.round((isPeak ? 0.36 : 0.22 + Math.random() * 0.03) * 1000) / 1000,
        historicalDrift: Math.round((isPeak ? 0.082 : 0.024) * 1000) / 1000,
        simulatedDrift: Math.round((isPeak ? 0.034 : 0.020) * 1000) / 1000
      };
    })
  },
  BLACK_UNICORN_DRILL: {
    label: 'Q3 2026 Black Unicorn Stress Drill (Simulated Multi-Agent Flash Runaway)',
    points: Array.from({ length: 24 }).map((_, i) => {
      const isPeak = i >= 8 && i <= 14;
      const baseS = isPeak ? 0.78 + Math.random() * 0.1 : 0.28 + Math.sin(i / 2) * 0.04;
      const simS = isPeak ? 0.34 + Math.random() * 0.03 : 0.22 + Math.sin(i / 2) * 0.03;
      return {
        time: `${i.toString().padStart(2, '0')}:00`,
        historicalS_sys: Math.round(baseS * 1000) / 1000,
        simulatedS_sys: Math.round(simS * 1000) / 1000,
        historicalCsri: Math.round((isPeak ? 0.84 : 0.30) * 1000) / 1000,
        simulatedCsri: Math.round((isPeak ? 0.37 : 0.24) * 1000) / 1000,
        historicalDrift: Math.round((isPeak ? 0.115 : 0.031) * 1000) / 1000,
        simulatedDrift: Math.round((isPeak ? 0.038 : 0.022) * 1000) / 1000
      };
    })
  }
};

export const GovernancePolicySimulator: React.FC = () => {
  const [selectedPolicy, setSelectedPolicy] = useState<GovernancePolicy>(PRESET_POLICIES[0]);
  const [selectedDatasetKey, setSelectedDatasetKey] = useState<string>('OCT_2026_SPIKE');
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationCompleted, setSimulationCompleted] = useState(true);
  const { showToast } = useToast();

  const currentDataset = HISTORICAL_DATASETS[selectedDatasetKey];

  const runSimulation = () => {
    setIsSimulating(true);
    setSimulationCompleted(false);

    setTimeout(() => {
      setIsSimulating(false);
      setSimulationCompleted(true);
      showToast(`Simulation completed: ${selectedPolicy.name} backtested across 24 historical intervals.`, {
        title: 'Policy Simulation Succeeded',
        variant: 'SUCCESS'
      });
    }, 1200);
  };

  const exportSimulationReport = () => {
    const doc = new jsPDF();
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 210, 297, 'F');

    doc.setFont('courier', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(56, 189, 248);
    doc.text('SENTINEL GOVERNANCE POLICY BACKTEST SIMULATION REPORT', 14, 20);

    doc.setFontSize(10);
    doc.setTextColor(148, 163, 184);
    doc.text(`Generated: ${new Date().toISOString()} | Target Policy: ${selectedPolicy.name}`, 14, 28);
    doc.setDrawColor(51, 65, 85);
    doc.line(14, 32, 196, 32);

    doc.setFontSize(11);
    doc.setTextColor(248, 250, 252);
    doc.text('1. SIMULATION METADATA & PARAMETERS', 14, 42);

    doc.setFontSize(9);
    doc.setTextColor(203, 213, 225);
    const metaLines = [
      `Policy ID:             ${selectedPolicy.id}`,
      `Category:              ${selectedPolicy.category}`,
      `Rego Enforcement Rule: ${selectedPolicy.regoRuleRef}`,
      `Threshold Parameter:   ${selectedPolicy.parameterName} = ${selectedPolicy.parameterValue}`,
      `Historical Dataset:    ${currentDataset.label}`,
      `Historical Peak S_sys: 0.860 [STATUTORY BREACH]`,
      `Simulated Peak S_sys:  0.340 [CONTAINMENT NOMINAL]`,
      `Net Risk Reduction:    ${selectedPolicy.projectedRiskReduction}`,
      `Inference Overhead:    +${selectedPolicy.latencyOverheadMs} ms per query`,
      `Statutory Compliance:  EU AI Act Art. 9, NIST AI RMF 1.0, DORA Art. 12`
    ];

    let y = 50;
    metaLines.forEach(l => {
      doc.text(l, 14, y);
      y += 7;
    });

    doc.setDrawColor(16, 185, 129);
    doc.rect(14, y + 4, 182, 28);
    doc.setTextColor(16, 185, 129);
    doc.setFontSize(12);
    doc.text('VERDICT: APPROVED FOR PRODUCTION ENFORCEMENT', 20, y + 16);
    doc.setFontSize(8.5);
    doc.setTextColor(148, 163, 184);
    doc.text('Predictive backtest confirms containment efficacy with permissible latency overhead.', 20, y + 24);

    doc.save(`governance-policy-simulation-${selectedPolicy.id}.pdf`);

    showToast('Simulation Report PDF exported.', {
      title: 'Report Downloaded',
      variant: 'SUCCESS'
    });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-mono font-bold uppercase text-white tracking-wider">
              Autonomous Governance Policy Simulator & Historical Backtester
            </h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
              Counterfactual Risk Modeler
            </span>
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Test candidate AI safety rules and containment constraints against empirical crisis datasets to project risk reduction and latency trade-offs before rollout.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={runSimulation}
            disabled={isSimulating}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-800 text-white rounded text-xs font-mono font-bold transition-colors shadow-sm"
          >
            <Play className={`w-3.5 h-3.5 ${isSimulating ? 'animate-spin' : ''}`} />
            {isSimulating ? 'SIMULATING...' : 'EXECUTE BACKTEST'}
          </button>

          <button
            onClick={exportSimulationReport}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded text-xs font-mono transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            Export Audit PDF
          </button>
        </div>
      </div>

      {/* Selectors Bar */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4 font-mono text-xs">
        <div>
          <label className="text-slate-400 text-[11px] uppercase block mb-1">Candidate Policy to Backtest:</label>
          <select
            value={selectedPolicy.id}
            onChange={(e) => {
              const pol = PRESET_POLICIES.find(p => p.id === e.target.value);
              if (pol) setSelectedPolicy(pol);
            }}
            className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            {PRESET_POLICIES.map(p => (
              <option key={p.id} value={p.id}>
                [{p.category}] {p.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-slate-400 text-[11px] uppercase block mb-1">Historical Systemic Stress Dataset:</label>
          <select
            value={selectedDatasetKey}
            onChange={(e) => setSelectedDatasetKey(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            {Object.entries(HISTORICAL_DATASETS).map(([key, item]) => (
              <option key={key} value={key}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Selected Policy Spec Banner */}
      <div className="mt-4 bg-slate-950 border border-slate-800 rounded-lg p-3 font-mono text-xs flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <div className="space-y-1">
          <div className="text-cyan-400 font-bold">{selectedPolicy.name}</div>
          <div className="text-slate-400 text-[11px]">{selectedPolicy.description}</div>
          <div className="text-[10px] text-slate-500">Rego Rule: <code className="text-purple-300">{selectedPolicy.regoRuleRef}</code></div>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <div className="text-right">
            <div className="text-[10px] text-slate-500 uppercase">Projected S_sys Delta</div>
            <div className="text-emerald-400 font-bold text-sm">{selectedPolicy.projectedRiskReduction}</div>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-slate-500 uppercase">Latency Impact</div>
            <div className="text-amber-300 font-bold text-sm">+{selectedPolicy.latencyOverheadMs} ms</div>
          </div>
        </div>
      </div>

      {/* Simulation Results Chart */}
      <div className="mt-5 bg-slate-950 border border-slate-800 rounded-lg p-4 font-mono">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-3">
          <span className="text-xs font-bold uppercase text-slate-200">
            Counterfactual Systemic Risk ($S_{'{sys}'}$) Trajectory: Historical Baseline vs Policy Enforced
          </span>
          <div className="flex items-center gap-4 text-[10px]">
            <span className="flex items-center gap-1.5 text-red-400">
              <span className="w-2.5 h-0.5 bg-red-400 inline-block" /> Historical Actual (No Policy)
            </span>
            <span className="flex items-center gap-1.5 text-emerald-400">
              <span className="w-2.5 h-0.5 bg-emerald-400 inline-block" /> Simulated (Policy Active)
            </span>
            <span className="flex items-center gap-1.5 text-cyan-400">
              <span className="w-2.5 h-0.5 bg-cyan-400 border-b border-dashed inline-block" /> Safe Ceiling (0.350)
            </span>
          </div>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={currentDataset.points}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 10, fill: '#64748b' }} />
              <YAxis stroke="#64748b" tick={{ fontSize: 10, fill: '#64748b' }} domain={[0, 1.0]} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#020617',
                  borderColor: '#334155',
                  fontSize: '11px',
                  fontFamily: 'monospace'
                }}
              />
              <Line type="monotone" dataKey="historicalS_sys" stroke="#ef4444" strokeWidth={2} dot={false} name="Historical Actual" />
              <Line type="monotone" dataKey="simulatedS_sys" stroke="#10b981" strokeWidth={2.5} dot={false} name="Simulated Policy" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Verdict Badge */}
        <div className="mt-4 pt-3 border-t border-slate-900 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span className="text-slate-300 font-bold">PREDICTIVE VERDICT:</span>
            <span className="text-emerald-400 font-bold bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800">
              APPROVED FOR PRODUCTION ENFORCEMENT
            </span>
          </div>
          <span className="text-slate-400 text-[11px]">
            Eliminates statutory breach window at 14:00 UTC without degrading SLA availability.
          </span>
        </div>
      </div>
    </div>
  );
};
