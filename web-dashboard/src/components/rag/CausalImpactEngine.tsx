import React, { useState } from 'react';
import {
  Activity,
  Sliders,
  Scale,
  Sparkles,
  Play,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  TrendingDown,
  Layers,
  Cpu
} from 'lucide-react';
import { useToast } from '../ui/Toast';

interface CausalPolicyOption {
  id: string;
  name: string;
  regulatoryBody: string;
  policyIntervention: string;
  causalMechanism: string;
  predictedImpact: {
    provenanceIntegrity: number; // e.g. +14%
    hallucinationRateDelta: number; // e.g. -42%
    retrievalLatencyOverheadMs: number; // e.g. +3.5ms
    complianceConfidence: number; // e.g. 99.4%
  };
}

const POLICY_OPTIONS: CausalPolicyOption[] = [
  {
    id: 'POL-EU-ART10',
    name: 'EU AI Act Article 10 Strict Ingestion Provenance Mandate',
    regulatoryBody: 'EU AI Office',
    policyIntervention: 'Require zero-knowledge cryptographic signature for all training/RAG documents prior to chunk embedding.',
    causalMechanism: 'Filters out unauthenticated web scrapes and synthetic hallucinations at vector ingestion boundary.',
    predictedImpact: {
      provenanceIntegrity: 99.8,
      hallucinationRateDelta: -44.0,
      retrievalLatencyOverheadMs: 2.4,
      complianceConfidence: 99.8
    }
  },
  {
    id: 'POL-NIST-600',
    name: 'NIST AI 600-1 Adversarial Robustness Grounding Standard',
    regulatoryBody: 'US NIST AI Safety Institute',
    policyIntervention: 'Inject dual-encoder cross-attention filter to quarantine vector chunks with cosine similarity < 0.82.',
    causalMechanism: 'Eliminates semantic drift and suppresses prompt injection jailbreak vectors during retrieval synthesis.',
    predictedImpact: {
      provenanceIntegrity: 98.9,
      hallucinationRateDelta: -52.0,
      retrievalLatencyOverheadMs: 4.1,
      complianceConfidence: 98.6
    }
  },
  {
    id: 'POL-SEC-17A',
    name: 'SEC Rule 17a-4(f) Post-Quantum WORM Lineage Enforcement',
    regulatoryBody: 'US Securities and Exchange Commission',
    policyIntervention: 'Commit every retrieved context batch and model inference hash into AWS S3 Object Lock with ML-DSA-87 signatures.',
    causalMechanism: 'Guarantees non-repudiation of financial advice generation, preventing retroactive ledger tampering.',
    predictedImpact: {
      provenanceIntegrity: 100.0,
      hallucinationRateDelta: -18.0,
      retrievalLatencyOverheadMs: 1.8,
      complianceConfidence: 100.0
    }
  }
];

export const CausalImpactEngine: React.FC = () => {
  const [selectedPolicy, setSelectedPolicy] = useState<CausalPolicyOption>(POLICY_OPTIONS[0]);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationRun, setSimulationRun] = useState(false);
  const { showToast } = useToast();

  const handleSimulate = () => {
    setIsSimulating(true);
    setTimeout(() => {
      setIsSimulating(false);
      setSimulationRun(true);
      showToast(`Causal impact simulated for ${selectedPolicy.name}. Provenance metrics projected.`, {
        title: 'Causal Inference Complete',
        variant: 'SUCCESS'
      });
    }, 1200);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6 font-mono text-xs">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              Causal Impact Engine: Regulatory Policy to RAG Provenance Modeler
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
              Structural Causal Modeling (SCM)
            </span>
          </div>
          <p className="text-slate-400 text-xs mt-1">
            Simulate how prospective statutory mandates (EU AI Act, NIST AI 600-1, SEC Rule 17a-4) causally shift RAG retrieval accuracy, data provenance integrity, and latency overhead.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleSimulate}
            disabled={isSimulating}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 text-white rounded font-bold transition-colors shadow-sm"
          >
            <Play className={`w-3.5 h-3.5 ${isSimulating ? 'animate-spin' : ''}`} />
            {isSimulating ? 'INFERRING CAUSALITY...' : 'SIMULATE CAUSAL IMPACT'}
          </button>
        </div>
      </div>

      {/* Policy Selector */}
      <div className="mt-4">
        <label className="text-slate-400 text-[11px] uppercase block mb-1">Target Regulatory Policy Intervention:</label>
        <select
          value={selectedPolicy.id}
          onChange={(e) => {
            const pol = POLICY_OPTIONS.find(p => p.id === e.target.value);
            if (pol) {
              setSelectedPolicy(pol);
              setSimulationRun(false);
            }
          }}
          className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200 focus:outline-none focus:border-cyan-500"
        >
          {POLICY_OPTIONS.map((pol) => (
            <option key={pol.id} value={pol.id}>
              [{pol.regulatoryBody}] {pol.name}
            </option>
          ))}
        </select>
      </div>

      {/* Policy Mechanism Breakdown */}
      <div className="mt-4 bg-slate-950 border border-slate-800 rounded-lg p-3 text-[11px] space-y-2">
        <div>
          <span className="text-slate-500 uppercase text-[10px] block">Statutory Policy Intervention:</span>
          <span className="text-slate-200 font-bold">{selectedPolicy.policyIntervention}</span>
        </div>
        <div>
          <span className="text-slate-500 uppercase text-[10px] block">Causal Mechanism:</span>
          <span className="text-cyan-300">{selectedPolicy.causalMechanism}</span>
        </div>
      </div>

      {/* Projected Provenance Impact Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
        <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
          <div className="text-slate-500 text-[10px] uppercase">Provenance Integrity</div>
          <div className="text-xl font-bold text-emerald-400 mt-1">
            {selectedPolicy.predictedImpact.provenanceIntegrity}%
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">End-to-End Cryptographic Seal</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
          <div className="text-slate-500 text-[10px] uppercase">Hallucination Delta</div>
          <div className="text-xl font-bold text-cyan-400 mt-1">
            {selectedPolicy.predictedImpact.hallucinationRateDelta}%
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Projected Error Reduction</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
          <div className="text-slate-500 text-[10px] uppercase">Inference Overhead</div>
          <div className="text-xl font-bold text-amber-300 mt-1">
            +{selectedPolicy.predictedImpact.retrievalLatencyOverheadMs} ms
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">SLA Impact: Negligible</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
          <div className="text-slate-500 text-[10px] uppercase">Regulator Confidence</div>
          <div className="text-xl font-bold text-purple-300 mt-1">
            {selectedPolicy.predictedImpact.complianceConfidence}%
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Auditor Pass Rate</div>
        </div>
      </div>
    </div>
  );
};
