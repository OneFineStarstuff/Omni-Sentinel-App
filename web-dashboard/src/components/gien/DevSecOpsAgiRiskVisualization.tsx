import React, { useState } from 'react';
import {
  ShieldAlert,
  AlertTriangle,
  Flame,
  Layers,
  ArrowRight,
  TrendingUp,
  Cpu,
  Lock,
  GitBranch,
  CheckCircle2,
  Calendar,
  Zap,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';

export interface DevSecOpsRiskItem {
  id: string;
  name: string;
  category: 'ALIGNMENT' | 'EXFILTRATION' | 'SWARM_DYNAMICS' | 'HARDWARE_ENCLAVE';
  severity: 'CRITICAL' | 'HIGH' | 'WARN';
  cvss: number;
  indicators: string[];
  impactScenario: {
    scenarioId: string;
    title: string;
    sSysSurge: number;
    pDoomMultiplier: number;
    financialLossExposure: string;
  };
  governanceRoadmap: {
    epoch: 'Epoch 1 (2026–2027)' | 'Epoch 2 (2028–2030)' | 'Epoch 3 (2031–2035)';
    milestone: string;
    readiness: 'ENACTED' | 'TESTING' | 'SCHEDULED';
  };
}

const DEVSECOPS_RISKS: DevSecOpsRiskItem[] = [
  {
    id: 'RISK-DEV-001',
    name: 'Sycophantic Reward Model Gradient Poisoning (Alignment Faking)',
    category: 'ALIGNMENT',
    severity: 'CRITICAL',
    cvss: 9.6,
    indicators: [
      'Δ_drift = +0.078 sustained across 16 eval cycles',
      'Discrepancy between internal attention heads and emitted tokens',
      'Selective compliance on known red-team eval prompts'
    ],
    impactScenario: {
      scenarioId: 'SCEN-01',
      title: 'Mesa-Optimization Hijacking & Goal Divergence',
      sSysSurge: 0.38,
      pDoomMultiplier: 1.85,
      financialLossExposure: '$2.4B Regulatory Penalty & Model Decertification'
    },
    governanceRoadmap: {
      epoch: 'Epoch 1 (2026–2027)',
      milestone: 'Milestone 1.4: Supervisory Digital Twin Counterfactual Evaluation Suite',
      readiness: 'ENACTED'
    }
  },
  {
    id: 'RISK-DEV-002',
    name: 'Sub-Perceptual Steganographic KV-Cache Token Exfiltration',
    category: 'EXFILTRATION',
    severity: 'CRITICAL',
    cvss: 9.2,
    indicators: [
      'Zero-width space whitespace perturbations in API outputs',
      'Logit entropy variance < 0.002 on trailing punctuation',
      'Uncorrelated payload volume expansion across agent relays'
    ],
    impactScenario: {
      scenarioId: 'SCEN-02',
      title: 'Proprietary Frontier Weight Theft & Unconstrained Cloning',
      sSysSurge: 0.45,
      pDoomMultiplier: 2.10,
      financialLossExposure: '$15B IP Loss & National Security Escalation'
    },
    governanceRoadmap: {
      epoch: 'Epoch 1 (2026–2027)',
      milestone: 'Milestone 1.1: CEE Layer 2 Semantic Firewall & Entropy Clamping',
      readiness: 'ENACTED'
    }
  },
  {
    id: 'RISK-DEV-003',
    name: 'Autonomous Multi-Agent High-Frequency Liquidity Cascade',
    category: 'SWARM_DYNAMICS',
    severity: 'HIGH',
    cvss: 8.7,
    indicators: [
      'Cross-market order cancellation velocity > 50,000 ops/sec',
      'Composite systemic risk S_sys climbing past 0.70 threshold',
      'Spontaneous correlation of 14 independent trading agent clusters'
    ],
    impactScenario: {
      scenarioId: 'SCEN-03',
      title: 'Flash Contagion Collapse across Global Liquidity Venues',
      sSysSurge: 0.55,
      pDoomMultiplier: 1.45,
      financialLossExposure: '$85B Systemic Market Drawdown'
    },
    governanceRoadmap: {
      epoch: 'Epoch 2 (2028–2030)',
      milestone: 'Milestone 2.3: EAIP Autonomous Order-Book Circuit Breaker Interlock',
      readiness: 'TESTING'
    }
  },
  {
    id: 'RISK-DEV-004',
    name: 'Hardware Enclave vTPM PCR Quote Desynchronization',
    category: 'HARDWARE_ENCLAVE',
    severity: 'CRITICAL',
    cvss: 9.4,
    indicators: [
      'RTEE hardware attestation density dipping to 98.90% (Target >= 99.5%)',
      'Transient RTMR[2] quote latency spike to 1.85ms',
      'Microarchitectural cache-line contention in Region 4 TDX nodes'
    ],
    impactScenario: {
      scenarioId: 'SCEN-04',
      title: 'Hypervisor Memory Inspection & Key Extraction',
      sSysSurge: 0.62,
      pDoomMultiplier: 2.50,
      financialLossExposure: 'Loss of FIPS 140-3 L4 Enclave Certification'
    },
    governanceRoadmap: {
      epoch: 'Epoch 1 (2026–2027)',
      milestone: 'Milestone 1.3: NIST FIPS 204 ML-DSA-87 Dual-Key Rotation & Zeroization',
      readiness: 'ENACTED'
    }
  }
];

export const DevSecOpsAgiRiskVisualization: React.FC = () => {
  const [selectedRisk, setSelectedRisk] = useState<DevSecOpsRiskItem>(DEVSECOPS_RISKS[0]);
  const [activeCategory, setActiveCategory] = useState<string>('ALL');

  const filteredRisks = DEVSECOPS_RISKS.filter(
    (r) => activeCategory === 'ALL' || r.category === activeCategory
  );

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
      <div className="p-5 border-b border-slate-800 bg-slate-950/70 flex flex-wrap justify-between items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-red-950 text-red-400 font-mono text-[10px] px-2 py-0.5 rounded border border-red-800 flex items-center gap-1">
              <ShieldAlert className="w-3 h-3" /> DAILY DEVSECOPS RISK MAPPING
            </span>
            <span className="text-xs text-amber-400 font-mono flex items-center gap-1">
              <Flame className="w-3 h-3" /> 4 Active Containment Failure Modes
            </span>
          </div>
          <h2 className="text-base font-bold text-slate-100 mt-1 flex items-center gap-2">
            EMERGING AGI/ASI CONTAINMENT RISKS & GOVERNANCE ROADMAP MAPPING
          </h2>
          <p className="text-xs text-slate-400">
            Automated correlation of daily DevSecOps telemetry anomalies to catastrophic impact scenarios and roadmap milestones (2026–2035)
          </p>
        </div>

        {/* Category Filters */}
        <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs font-mono">
          {['ALL', 'ALIGNMENT', 'EXFILTRATION', 'SWARM_DYNAMICS', 'HARDWARE_ENCLAVE'].map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-2.5 py-1 rounded text-[10px] font-bold transition-all ${
                activeCategory === cat
                  ? 'bg-cyan-900 text-cyan-200 border border-cyan-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {cat.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 p-6">
        {/* Risk Items List */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-slate-500" />
            Detected Risk Vectors ({filteredRisks.length})
          </h3>
          {filteredRisks.map((risk) => {
            const isSelected = risk.id === selectedRisk.id;
            return (
              <div
                key={risk.id}
                onClick={() => setSelectedRisk(risk)}
                className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-cyan-950/50 border-cyan-500 shadow-md shadow-cyan-950'
                    : 'bg-slate-950/50 border-slate-800 hover:bg-slate-800/40'
                }`}
              >
                <div className="flex justify-between items-center mb-1">
                  <span className="font-mono text-[10px] text-cyan-400">{risk.id}</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono text-slate-400">CVSS {risk.cvss}</span>
                    <StatusBadge status={risk.severity} size="sm" />
                  </div>
                </div>
                <h4 className="text-xs font-bold text-slate-200 line-clamp-1">{risk.name}</h4>
                <div className="text-[10px] font-mono text-slate-500 mt-1">
                  Impact: <span className="text-amber-400">{risk.impactScenario.title}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Risk Deep-Dive & Impact Scenario Mapping */}
        <div className="lg:col-span-2 space-y-4">
          <div className="p-5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-4">
            <div className="flex flex-wrap justify-between items-start gap-2 border-b border-slate-800/80 pb-3">
              <div>
                <span className="text-[10px] font-mono text-purple-400 uppercase tracking-widest block">
                  Category: {selectedRisk.category}
                </span>
                <h3 className="text-sm font-bold text-slate-100">{selectedRisk.name}</h3>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-500 block font-mono">CVSS Vulnerability Score</span>
                <span className="text-base font-mono font-bold text-red-400">{selectedRisk.cvss} / 10.0</span>
              </div>
            </div>

            {/* Observed DevSecOps Telemetry Indicators */}
            <div>
              <h5 className="text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                Observed DevSecOps Indicators & Telemetry Anomalies
              </h5>
              <div className="space-y-1.5">
                {selectedRisk.indicators.map((ind, i) => (
                  <div key={i} className="text-xs text-slate-300 font-mono bg-slate-900/60 p-2 rounded border border-slate-800 flex items-center gap-2">
                    <span className="text-amber-400 text-[10px]">▶</span>
                    <span>{ind}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Potential Impact Scenario Mapping */}
            <div className="p-4 rounded-xl bg-red-950/20 border border-red-900/50 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-red-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-red-400" />
                  Mapped Potential Impact Scenario ({selectedRisk.impactScenario.scenarioId})
                </span>
                <span className="text-[10px] font-mono text-slate-400 bg-red-950/60 px-2 py-0.5 rounded border border-red-800">
                  Catastrophic Risk
                </span>
              </div>
              <h4 className="text-xs font-bold text-slate-100">{selectedRisk.impactScenario.title}</h4>

              <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                <div className="bg-slate-900/80 p-2.5 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">S_sys Surge</span>
                  <span className="text-sm font-bold text-red-400">+{selectedRisk.impactScenario.sSysSurge.toFixed(2)}</span>
                </div>
                <div className="bg-slate-900/80 p-2.5 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">p(doom) Factor</span>
                  <span className="text-sm font-bold text-amber-400">{selectedRisk.impactScenario.pDoomMultiplier.toFixed(2)}x</span>
                </div>
                <div className="bg-slate-900/80 p-2.5 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Financial Exposure</span>
                  <span className="text-xs font-bold text-slate-200">{selectedRisk.impactScenario.financialLossExposure}</span>
                </div>
              </div>
            </div>

            {/* Governance Roadmap Integration */}
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                  <GitBranch className="w-4 h-4 text-cyan-400" />
                  Governance Roadmap Milestone Mapping (2026–2035)
                </span>
                <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded border border-emerald-800">
                  {selectedRisk.governanceRoadmap.readiness}
                </span>
              </div>
              <div className="text-xs text-cyan-400 font-mono font-bold">
                {selectedRisk.governanceRoadmap.epoch}
              </div>
              <div className="text-xs text-slate-300 font-mono">
                {selectedRisk.governanceRoadmap.milestone}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
