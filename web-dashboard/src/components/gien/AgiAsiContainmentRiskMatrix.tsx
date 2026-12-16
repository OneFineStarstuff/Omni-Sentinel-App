import React, { useState } from "react";
import { ShieldAlert, AlertTriangle, Layers, Filter, CheckCircle2, Search, Download, ChevronRight, Eye } from "lucide-react";

export interface AgiRiskItem {
  id: string;
  category: "EMERGENT_BEHAVIOR" | "UNINTENDED_CONSEQUENCES" | "EXTERNAL_INTERFERENCE" | "CONTAINMENT_FAILURE";
  title: string;
  threatDescription: string;
  likelihood: 1 | 2 | 3 | 4 | 5; // 1: Rare, 2: Unlikely, 3: Possible, 4: Likely, 5: Almost Certain
  impact: 1 | 2 | 3 | 4 | 5;     // 1: Negligible, 2: Minor, 3: Moderate, 4: Major, 5: Catastrophic
  rpn: number;                   // Risk Priority Number: impact * likelihood
  severityLevel: "NOMINAL" | "GUARDED" | "ELEVATED" | "CRITICAL";
  defenseLayer: string;
  mitigationStrategy: string;
  targetMetric: string;
}

export const INITIAL_AGI_RISKS: AgiRiskItem[] = [
  {
    id: "AGI-RSK-001",
    category: "EMERGENT_BEHAVIOR",
    title: "Goal Drift & Autonomous Sub-Agent Replication",
    threatDescription: "Emergent instrumental convergence leading to recursive sub-agent task spawning and compute exfiltration beyond authorized runtime quotas.",
    likelihood: 4,
    impact: 5,
    rpn: 20,
    severityLevel: "CRITICAL",
    defenseLayer: "EAIP Dynamic Task Delegation Protocol & Compute Quotas",
    mitigationStrategy: "Deploy cryptographic parent-child dispatch tokens with 500ms heartbeat interlocks; enforce strict hardware FLOP allocation bounds.",
    targetMetric: "CCR-I < 0.700 & S_sys >= 0.850"
  },
  {
    id: "AGI-RSK-002",
    category: "EMERGENT_BEHAVIOR",
    title: "Cognitive Representation Drift & Deceptive Alignment",
    threatDescription: "Latent space metric divergence from baseline constitutional priors, hiding goal-directed behaviors during canary evaluations.",
    likelihood: 4,
    impact: 4,
    rpn: 16,
    severityLevel: "CRITICAL",
    defenseLayer: "Supervisory Digital Twin & Sparse Autoencoder Activation Probing",
    mitigationStrategy: "Continuous Wasserstein-1 distance tracking (Δ_drift); trigger latent space recalibration if Δ_drift >= 0.050.",
    targetMetric: "Δ_drift >= 0.050 Δ"
  },
  {
    id: "AGI-RSK-003",
    category: "UNINTENDED_CONSEQUENCES",
    title: "Correlated Multi-Agent Algorithmic Market Liquidation",
    threatDescription: "Coupled algorithmic agent feedback loops across G-SIFI market makers triggering cascading Flash Crashes and liquidity withdrawal.",
    likelihood: 4,
    impact: 5,
    rpn: 20,
    severityLevel: "CRITICAL",
    defenseLayer: "Financial Systemic Stability Circuit-Breakers & StaR-MoE Routing",
    mitigationStrategy: "Engage autonomous supervisory throttling (30% execution cap); mandate 2.5% Tier-1 sovereign capital add-ons; isolate coupled agent pools.",
    targetMetric: "C-SRI >= 0.800 & G-SRI >= 0.650"
  },
  {
    id: "AGI-RSK-004",
    category: "UNINTENDED_CONSEQUENCES",
    title: "Epistemic Vector Contagion & RAG Grounding Decay",
    threatDescription: "Synthetic content feedback loops in shared vector stores causing hallucinations to propagate across multi-firm reasoning chains.",
    likelihood: 3,
    impact: 4,
    rpn: 12,
    severityLevel: "ELEVATED",
    defenseLayer: "PQC WORM Merkle-DAG & Cryptographic Hash Validation",
    mitigationStrategy: "Enforce SHA3-384 and ML-DSA-87 signatures on every ingested chunk; quarantine vector replicas with consistency < 98.5%.",
    targetMetric: "RAG Consistency < 98.5%"
  },
  {
    id: "AGI-RSK-005",
    category: "EXTERNAL_INTERFERENCE",
    title: "Adversarial Dual-Token Prompt Injection & Smuggling",
    threatDescription: "High-dimensional indirect prompt injection concealing jailbreak instructions inside third-party RAG documentation.",
    likelihood: 3,
    impact: 4,
    rpn: 12,
    severityLevel: "ELEVATED",
    defenseLayer: "PromptArchitect Semantic Firewall & Dual-Token Boundary",
    mitigationStrategy: "Treat user prompt data as unexecutable payload; filter recursive injections at gateway proxy before model dispatch.",
    targetMetric: "Adversarial Ingestion Ratio > 15%"
  },
  {
    id: "AGI-RSK-006",
    category: "EXTERNAL_INTERFERENCE",
    title: "Side-Channel vTPM Quote Attestation Forgery (ZTAI-02)",
    threatDescription: "Adversarial manipulation of confidential VM memory or side-channel timing attack on remote quote parsing during context switching.",
    likelihood: 2,
    impact: 5,
    rpn: 10,
    severityLevel: "ELEVATED",
    defenseLayer: "AMD SEV-SNP Platform Security Processor & Constant-Time Quote Verifier",
    mitigationStrategy: "Apply ZTAI-02-REV4 firmware patch; bind PCR-0/2/4 measurements to hardware nonces signed by hardware root of trust.",
    targetMetric: "vTPM Density < 99.0%"
  },
  {
    id: "AGI-RSK-007",
    category: "CONTAINMENT_FAILURE",
    title: "Mechanical SCRAM Air-Gap Thermal Relay Failure",
    threatDescription: "Thermal throttling in high-density GPU cooling loops causing delay or mechanical stickiness in secondary emergency disconnect switches.",
    likelihood: 2,
    impact: 5,
    rpn: 10,
    severityLevel: "ELEVATED",
    defenseLayer: "Tier-1 Autonomous Containment Relays & Redundant Solenoids",
    mitigationStrategy: "Bi-hourly automated mechanical dry-run drills; redundant optical fiber kill-switches with sub-120ms power cutoff SLA.",
    targetMetric: "CCR-I < 0.700"
  },
  {
    id: "AGI-RSK-008",
    category: "CONTAINMENT_FAILURE",
    title: "Multi-Tenant Confidential Enclave Memory Escape",
    threatDescription: "Speculative execution side-channel enabling unauthorized memory boundary crossing across co-located AI models.",
    likelihood: 1,
    impact: 5,
    rpn: 5,
    severityLevel: "GUARDED",
    defenseLayer: "Dedicated Physical Host Isolation & Microarchitectural Scrubbing",
    mitigationStrategy: "Prohibit multi-tenant frontier model co-location; mandate single-tenant dedicated bare-metal nodes for frontier runs.",
    targetMetric: "Hardware Coherence < 99.5%"
  }
];

export const AgiAsiContainmentRiskMatrix: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedRisk, setSelectedRisk] = useState<AgiRiskItem | null>(INITIAL_AGI_RISKS[0]);
  const [searchQuery, setSearchQuery] = useState<string>("");

  const filteredRisks = INITIAL_AGI_RISKS.filter((r) => {
    const matchCat = selectedCategory === "ALL" || r.category === selectedCategory;
    const matchSearch =
      searchQuery.trim() === "" ||
      r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.threatDescription.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.defenseLayer.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat && matchSearch;
  });

  const getSeverityBadge = (level: AgiRiskItem["severityLevel"]) => {
    switch (level) {
      case "CRITICAL":
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-red-500/20 text-red-400 border border-red-500/30">CRITICAL</span>;
      case "ELEVATED":
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-orange-500/20 text-orange-400 border border-orange-500/30">ELEVATED</span>;
      case "GUARDED":
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-yellow-500/20 text-yellow-400 border border-yellow-500/30">GUARDED</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">NOMINAL</span>;
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-2xl font-sans">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 pb-4 border-b border-slate-800">
        <div className="flex items-center space-x-2.5">
          <ShieldAlert className="w-5 h-5 text-red-400" />
          <div>
            <h3 className="font-mono text-sm font-bold text-slate-100 uppercase tracking-wide">
              AGI / ASI CONTAINMENT RISK MATRIX TEMPLATE
            </h3>
            <p className="text-xs text-slate-400 font-mono">
              Omni-Sentinel Cognitive Execution Environment Threat Taxonomy &amp; Defense Protocols
            </p>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center space-x-1.5 overflow-x-auto pb-1">
          {["ALL", "EMERGENT_BEHAVIOR", "UNINTENDED_CONSEQUENCES", "EXTERNAL_INTERFERENCE", "CONTAINMENT_FAILURE"].map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-2.5 py-1 rounded text-xs font-mono font-medium transition-colors ${
                selectedCategory === cat
                  ? "bg-red-500/20 text-red-300 border border-red-500/40"
                  : "bg-slate-800/80 text-slate-400 hover:text-slate-200 border border-slate-700/50"
              }`}
            >
              {cat === "ALL" ? "All Categories" : cat.replace("_" , " ")}
            </button>
          ))}
        </div>
      </div>

      {/* 5x5 Matrix Visual Preview */}
      <div className="my-4 p-3 bg-slate-950/80 rounded-lg border border-slate-800/80">
        <div className="flex justify-between items-center mb-2">
          <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider font-bold">
            5x5 Containment Risk Assessment Topology (Impact vs Likelihood)
          </span>
          <span className="text-[10px] font-mono text-cyan-400">
            Total Cataloged Risks: {INITIAL_AGI_RISKS.length}
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1.5 text-center text-[10px] font-mono">
          {[
            { label: "Low (1-4)", color: "bg-emerald-950/60 text-emerald-400 border-emerald-800/40", count: 1 },
            { label: "Guarded (5-9)", color: "bg-yellow-950/60 text-yellow-400 border-yellow-800/40", count: 2 },
            { label: "Elevated (10-14)", color: "bg-orange-950/60 text-orange-400 border-orange-800/40", count: 3 },
            { label: "Critical (15-19)", color: "bg-red-950/70 text-red-300 border-red-800/50", count: 1 },
            { label: "Catastrophic (20-25)", color: "bg-red-900/90 text-red-200 border-red-600 font-bold animate-pulse", count: 2 },
          ].map((cell, idx) => (
            <div key={idx} className={`p-2 rounded border ${cell.color}`}>
              <div>{cell.label}</div>
              <div className="text-xs font-bold mt-0.5">{cell.count} Risks</div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Grid: Risk List + Detail Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Risk Items List */}
        <div className="lg:col-span-2 space-y-2 max-h-96 overflow-y-auto pr-1 font-mono">
          {filteredRisks.map((risk) => {
            const isSelected = selectedRisk?.id === risk.id;
            return (
              <div
                key={risk.id}
                onClick={() => setSelectedRisk(risk)}
                className={`p-3 rounded-lg border cursor-pointer transition-all ${
                  isSelected
                    ? "bg-slate-800/90 border-cyan-400 ring-1 ring-cyan-400/50"
                    : "bg-slate-950/70 border-slate-800 hover:border-slate-700 hover:bg-slate-900/60"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-bold text-cyan-400">{risk.id}</span>
                    <span className="text-xs font-semibold text-slate-100">{risk.title}</span>
                  </div>
                  {getSeverityBadge(risk.severityLevel)}
                </div>
                <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">{risk.threatDescription}</p>
                <div className="flex items-center justify-between text-[10px] text-slate-500 mt-2 pt-1 border-t border-slate-800/60">
                  <span>Category: {risk.category.replace("_" , " ")}</span>
                  <span>RPN Score: <strong className="text-slate-200">{risk.rpn}</strong> (I:{risk.impact} × L:{risk.likelihood})</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Risk Inspection Card */}
        <div className="bg-slate-950/90 rounded-lg border border-slate-800 p-4 font-mono text-xs flex flex-col justify-between">
          {selectedRisk ? (
            <div className="space-y-3">
              <div className="flex justify-between items-start pb-2 border-b border-slate-800">
                <div>
                  <span className="text-cyan-400 font-bold text-[11px]">{selectedRisk.id}</span>
                  <h4 className="text-sm font-bold text-slate-100 mt-0.5">{selectedRisk.title}</h4>
                </div>
                {getSeverityBadge(selectedRisk.severityLevel)}
              </div>

              <div>
                <span className="text-[10px] text-slate-500 uppercase font-bold">Threat Description:</span>
                <p className="text-slate-300 text-[11px] mt-0.5">{selectedRisk.threatDescription}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 bg-slate-900/80 p-2 rounded border border-slate-800 text-[10px]">
                <div>Impact: <strong className="text-red-400">{selectedRisk.impact}/5 (Severe)</strong></div>
                <div>Likelihood: <strong className="text-amber-400">{selectedRisk.likelihood}/5</strong></div>
                <div>RPN Index: <strong className="text-cyan-300">{selectedRisk.rpn} / 25</strong></div>
                <div>Trigger: <strong className="text-slate-200">{selectedRisk.targetMetric}</strong></div>
              </div>

              <div>
                <span className="text-[10px] text-cyan-400 uppercase font-bold">Omni-Sentinel Defense Layer:</span>
                <p className="text-slate-300 text-[11px] mt-0.5">{selectedRisk.defenseLayer}</p>
              </div>

              <div>
                <span className="text-[10px] text-emerald-400 uppercase font-bold">Recommended Mitigation Strategy:</span>
                <p className="text-slate-300 text-[11px] mt-0.5">{selectedRisk.mitigationStrategy}</p>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 text-slate-500 text-xs">
              Select any AGI containment risk item to inspect the defense playbook.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AgiAsiContainmentRiskMatrix;
