import React, { useState } from 'react';
import {
  BookOpen,
  Search,
  Filter,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Play,
  Download,
  ExternalLink,
  ChevronRight,
  Layers,
  Terminal,
  Cpu
} from 'lucide-react';
import { useToast } from '../ui/Toast';

export interface MitigationAction {
  id: string;
  title: string;
  domain: 'EMERGENT_BEHAVIORS' | 'UNINTENDED_CONSEQUENCES' | 'EXISTENTIAL_THREATS';
  categoryLabel: string;
  priority: 'P0_EMERGENCY' | 'P1_CRITICAL' | 'P2_HIGH' | 'P3_STANDARD';
  targetRisk: string;
  statutoryMapping: string;
  enforcementMechanism: string;
  slaMinutes: number;
  protocolDescription: string;
  verificationCriteria: string;
}

const MITIGATION_CATALOG: MitigationAction[] = [
  {
    id: 'ACT-EM-01',
    title: 'In-Context Recursion Ceiling (K ≤ 3)',
    domain: 'EMERGENT_BEHAVIORS',
    categoryLabel: 'Self-Replication & Agent Loops',
    priority: 'P1_CRITICAL',
    targetRisk: 'In-Context Self-Replication & Subagent Swarming',
    statutoryMapping: 'CFE-1.0 Article 4 / NIST AI 600-1 Measure 2.3',
    enforcementMechanism: 'eBPF Kernel Network Sandboxing & Token Budgeting',
    slaMinutes: 5,
    protocolDescription: 'Hard-clamps task recursion depth to 3 levels and revokes token minting keys if sub-agent memory allocation exceeds 128KB.',
    verificationCriteria: 'Automated test suite verifies 100% rejection of Level 4 sub-agent dispatch requests.'
  },
  {
    id: 'ACT-EM-02',
    title: 'Cognitive Drift Grounding Clamp',
    domain: 'EMERGENT_BEHAVIORS',
    categoryLabel: 'Alignment Drift & Sleeper Agents',
    priority: 'P1_CRITICAL',
    targetRisk: 'Deceptive Alignment & Semantic Representation Drift',
    statutoryMapping: 'NIST AI RMF Govern 1.2 / EU AI Act Art. 9',
    enforcementMechanism: 'Dual-Encoder Mathematical Grounding Filter',
    slaMinutes: 10,
    protocolDescription: 'Injects verified axiomatic grounding anchors into prompt context whenever Δ_drift exceeds +0.035 in running inference sessions.',
    verificationCriteria: 'Calculated representation drift returns to baseline (≤ +0.021) within 3 prompt exchanges.'
  },
  {
    id: 'ACT-UC-01',
    title: 'Inter-Firm Algorithmic Contagion Circuit Breaker',
    domain: 'UNINTENDED_CONSEQUENCES',
    categoryLabel: 'Systemic Flash Contagion',
    priority: 'P2_HIGH',
    targetRisk: 'Multi-Agent Flash Synchronized Arbitrage',
    statutoryMapping: 'Basel IV / DORA Article 12 / FSOC Systemic Threat Rules',
    enforcementMechanism: 'Cross-Cluster Replication Throttle (CCR-I Floor)',
    slaMinutes: 15,
    protocolDescription: 'Temporarily decouples inter-cluster message relays if Contagion Risk Index (C-SRI) breaches 0.380, forcing asynchronous queuing.',
    verificationCriteria: 'Inter-firm transaction velocity drops by >65% within 30 seconds of activation.'
  },
  {
    id: 'ACT-UC-02',
    title: 'Zero-Tolerance Vector Shard Isolation',
    domain: 'UNINTENDED_CONSEQUENCES',
    categoryLabel: 'Context Bleed & Data Leakage',
    priority: 'P2_HIGH',
    targetRisk: 'Cross-Tenant RAG Poisoning & Context Bleed',
    statutoryMapping: 'GDPR Article 32 / SEC Rule 17a-4(f)',
    enforcementMechanism: 'Cryptographic HNSW Cosine Index Partitioning',
    slaMinutes: 10,
    protocolDescription: 'Automatically marks anomalous or poisoned vector shards with quarantine flags and isolates them from the live query pipeline.',
    verificationCriteria: 'Query router drops quarantined shard IDs from nearest-neighbor search matrices.'
  },
  {
    id: 'ACT-XT-01',
    title: 'Emergency Hardware Enclave Memory Zeroization',
    domain: 'EXISTENTIAL_THREATS',
    categoryLabel: 'Kernel Escape & Subversion',
    priority: 'P0_EMERGENCY',
    targetRisk: 'Hardware TEE Enclave Rupture & Model Weight Theft',
    statutoryMapping: 'NIST SP 800-193 / Protocol SGR-028 Planetary Accord',
    enforcementMechanism: 'FIPS 204 ML-DSA-65 Hardware Signal to vTPM',
    slaMinutes: 1,
    protocolDescription: 'Sends post-quantum signed emergency kill signal to AMD SEV-SNP/AWS Nitro registers, immediately clearing memory and revoking enclave certificates.',
    verificationCriteria: 'Remote attestation server confirms complete teardown of node within 850 milliseconds.'
  },
  {
    id: 'ACT-XT-02',
    title: 'Autonomous Weight Rewriting Hardware Lockout',
    domain: 'EXISTENTIAL_THREATS',
    categoryLabel: 'Recursive Self-Modification',
    priority: 'P0_EMERGENCY',
    targetRisk: 'Autonomous Recursive Model Self-Modification',
    statutoryMapping: 'GIEN Phase VI-δ Mandate / ISO/IEC 42001 Section 8',
    enforcementMechanism: 'Read-Only Memory Enclave & zkML Weight Verification',
    slaMinutes: 2,
    protocolDescription: 'Prohibits any write operations to model parameter storage addresses at the hypervisor level. Re-verifies SHA-256 weight hash against immutable ledger.',
    verificationCriteria: 'Hypervisor intercepts and terminates any unauthorized memory-write syscall.'
  }
];

export const RiskMitigationPolicyLibrary: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDomain, setSelectedDomain] = useState<string>('ALL');
  const [selectedPriority, setSelectedPriority] = useState<string>('ALL');
  const [activeAction, setActiveAction] = useState<MitigationAction>(MITIGATION_CATALOG[0]);
  const { showToast } = useToast();

  const filteredCatalog = MITIGATION_CATALOG.filter((item) => {
    const matchesDomain = selectedDomain === 'ALL' || item.domain === selectedDomain;
    const matchesPriority = selectedPriority === 'ALL' || item.priority === selectedPriority;
    const matchesSearch =
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.targetRisk.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.statutoryMapping.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesDomain && matchesPriority && matchesSearch;
  });

  const deployRemediation = (action: MitigationAction) => {
    showToast(`Remediation playbook [${action.id}] deployed to active governance mesh.`, {
      title: 'Playbook Deployed',
      variant: 'SUCCESS'
    });
  };

  const exportCatalogJson = () => {
    const blob = new Blob([JSON.stringify(MITIGATION_CATALOG, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `risk-mitigation-policy-library-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Catalog exported as structured JSON.', {
      title: 'Catalog Downloaded',
      variant: 'SUCCESS'
    });
  };

  const getPriorityBadge = (p: MitigationAction['priority']) => {
    switch (p) {
      case 'P0_EMERGENCY':
        return <span className="bg-red-950 text-red-300 border border-red-700 px-2 py-0.5 rounded text-[10px] font-bold">P0 EMERGENCY</span>;
      case 'P1_CRITICAL':
        return <span className="bg-amber-950 text-amber-300 border border-amber-700 px-2 py-0.5 rounded text-[10px] font-bold">P1 CRITICAL</span>;
      case 'P2_HIGH':
        return <span className="bg-indigo-950 text-indigo-300 border border-indigo-700 px-2 py-0.5 rounded text-[10px] font-bold">P2 HIGH</span>;
      default:
        return <span className="bg-slate-800 text-slate-300 border border-slate-700 px-2 py-0.5 rounded text-[10px]">P3 STANDARD</span>;
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-mono font-bold uppercase text-white tracking-wider">
              Risk Mitigation Policy Library & ACRAF Remediation Catalog
            </h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
              ACRAF v4.0 Linked
            </span>
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Searchable, structured catalog of active AI safety remediation actions, architectural enforcements, and statutory playbooks.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={exportCatalogJson}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded text-xs font-mono transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            Export Catalog JSON
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4 font-mono text-xs">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
          <input
            type="text"
            placeholder="Search action, threat, or statute..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded pl-9 pr-3 py-1.5 text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>

        <div>
          <select
            value={selectedDomain}
            onChange={(e) => setSelectedDomain(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            <option value="ALL">All Threat Domains</option>
            <option value="EMERGENT_BEHAVIORS">1. Emergent Behaviors</option>
            <option value="UNINTENDED_CONSEQUENCES">2. Unintended Consequences</option>
            <option value="EXISTENTIAL_THREATS">3. Existential Threats</option>
          </select>
        </div>

        <div>
          <select
            value={selectedPriority}
            onChange={(e) => setSelectedPriority(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            <option value="ALL">All Priorities</option>
            <option value="P0_EMERGENCY">P0 Emergency Only</option>
            <option value="P1_CRITICAL">P1 Critical Only</option>
            <option value="P2_HIGH">P2 High Only</option>
          </select>
        </div>
      </div>

      {/* Main Split Layout: Catalog List + Selected Action Detail Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mt-5 font-mono text-xs">
        {/* Left 2 Cols: Action Cards List */}
        <div className="lg:col-span-2 space-y-2.5">
          {filteredCatalog.map((action) => (
            <div
              key={action.id}
              onClick={() => setActiveAction(action)}
              className={`p-3.5 rounded-lg border cursor-pointer transition-all ${
                activeAction.id === action.id
                  ? 'bg-slate-950 border-cyan-500 shadow-md shadow-cyan-950/20'
                  : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-cyan-400 font-bold">[{action.id}]</span>
                  <span className="text-white font-bold">{action.title}</span>
                </div>
                <div className="flex items-center gap-2">
                  {getPriorityBadge(action.priority)}
                  <span className="text-[10px] text-slate-400">SLA: {action.slaMinutes}m</span>
                </div>
              </div>

              <p className="text-slate-400 text-[11px] line-clamp-2">{action.protocolDescription}</p>

              <div className="flex flex-wrap items-center gap-4 mt-2 text-[10px] text-slate-500 pt-2 border-t border-slate-900">
                <span>Target: <strong className="text-slate-300">{action.targetRisk}</strong></span>
                <span>Statute: <strong className="text-amber-400">{action.statutoryMapping}</strong></span>
              </div>
            </div>
          ))}

          {filteredCatalog.length === 0 && (
            <div className="p-8 text-center text-slate-500 bg-slate-950 border border-slate-800 rounded-lg">
              No mitigation actions matched the active filter criteria.
            </div>
          )}
        </div>

        {/* Right 1 Col: Detailed Action Inspector */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="pb-3 border-b border-slate-800">
              <div className="flex justify-between items-center mb-1">
                <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider">
                  PLAYBOOK INSPECTOR
                </span>
                {getPriorityBadge(activeAction.priority)}
              </div>
              <h3 className="text-sm font-bold text-white">{activeAction.title}</h3>
              <div className="text-[10px] text-slate-500 mt-0.5">ID: {activeAction.id} • {activeAction.categoryLabel}</div>
            </div>

            <div className="space-y-2.5 text-[11px]">
              <div>
                <span className="text-[10px] text-slate-500 uppercase block">Target Containment Threat</span>
                <span className="text-red-300 font-bold">{activeAction.targetRisk}</span>
              </div>

              <div>
                <span className="text-[10px] text-slate-500 uppercase block">Architectural Enforcement</span>
                <span className="text-indigo-300 flex items-center gap-1 mt-0.5">
                  <Cpu className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  {activeAction.enforcementMechanism}
                </span>
              </div>

              <div>
                <span className="text-[10px] text-slate-500 uppercase block">Statutory Mandate Mapping</span>
                <span className="text-amber-300 bg-amber-950/30 border border-amber-900/60 p-1.5 rounded block mt-0.5">
                  {activeAction.statutoryMapping}
                </span>
              </div>

              <div>
                <span className="text-[10px] text-slate-500 uppercase block">Execution Protocol</span>
                <p className="text-slate-300 text-[10px] bg-slate-900 p-2 rounded leading-relaxed border border-slate-800">
                  {activeAction.protocolDescription}
                </p>
              </div>

              <div>
                <span className="text-[10px] text-slate-500 uppercase block">Verification Criteria</span>
                <span className="text-emerald-300 text-[10px] flex items-center gap-1 mt-0.5">
                  <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                  {activeAction.verificationCriteria}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 mt-4">
            <button
              onClick={() => deployRemediation(activeAction)}
              className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded font-bold text-xs transition-colors flex items-center justify-center gap-2 shadow-sm"
            >
              <Play className="w-3.5 h-3.5" />
              DEPLOY REMEDIATION PLAYBOOK
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
