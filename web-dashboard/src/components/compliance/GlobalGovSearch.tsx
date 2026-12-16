import React, { useState, useMemo, useRef, useEffect } from 'react';
import Fuse from 'fuse.js';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  X,
  FileCode2,
  BookOpen,
  Shield,
  Layers,
  ArrowRight,
  ExternalLink,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Code,
  Tag,
  ChevronRight,
  Command
} from 'lucide-react';

export interface GovSearchItem {
  id: string;
  title: string;
  category: 'REGULATORY_FRAMEWORK' | 'OPA_POLICY' | 'COMPLIANCE_DOC' | 'RUNBOOK' | 'CONSTITUTIONAL_INVARIANT';
  categoryLabel: string;
  identifier: string; // e.g. "EU-AIA-Art10", "policy.authz.allow", "DOC-SOP-042"
  jurisdiction: string;
  summary: string;
  tags: string[];
  route: string;
  policyCodeSnippet?: string;
  lastUpdated: string;
  complianceLevel: 'MANDATORY' | 'RECOMMENDED' | 'CRITICAL';
}

export const GOV_SEARCH_CORPUS: GovSearchItem[] = [
  // Regulatory Frameworks
  {
    id: 'REG-01',
    title: 'EU AI Act (Regulation 2024/1689) - High-Risk Classification & Risk Management',
    category: 'REGULATORY_FRAMEWORK',
    categoryLabel: 'Regulatory Framework',
    identifier: 'EU-AIA-Art9-Art10',
    jurisdiction: 'European Union (AI Office)',
    summary: 'Establishes mandatory continuous risk management systems, data governance, and technical documentation for high-risk AI and GPAI foundation models with systemic risks.',
    tags: ['EU AI Act', 'High-Risk', 'Data Governance', 'GPAI', 'Article 9', 'Article 10', 'Systemic Risk'],
    route: '/compliance',
    lastUpdated: '2026-08-15',
    complianceLevel: 'MANDATORY'
  },
  {
    id: 'REG-02',
    title: 'NIST AI Risk Management Framework (AI RMF 1.0 & AI 600-1 Generative AI Profile)',
    category: 'REGULATORY_FRAMEWORK',
    categoryLabel: 'Regulatory Framework',
    identifier: 'NIST-AIRMF-GOVERN-MAP-MEASURE-MANAGE',
    jurisdiction: 'United States (NIST / DOC)',
    summary: 'Core guidance covering Govern, Map, Measure, and Manage functions with cross-cutting controls for hallucination suppression, adversarial red-teaming, and model provenance.',
    tags: ['NIST', 'AI RMF', 'AI 600-1', 'Generative AI', 'Govern', 'Measure', 'Red Teaming'],
    route: '/compliance',
    lastUpdated: '2026-07-22',
    complianceLevel: 'MANDATORY'
  },
  {
    id: 'REG-03',
    title: 'ISO/IEC 42001:2023 - Artificial Intelligence Management System (AIMS)',
    category: 'REGULATORY_FRAMEWORK',
    categoryLabel: 'Regulatory Framework',
    identifier: 'ISO-42001-CLAUSE-4-10',
    jurisdiction: 'International Standards Organization (ISO/IEC)',
    summary: 'Specifies requirements for establishing, implementing, maintaining, and continually improving an Artificial Intelligence Management System across enterprise organizations.',
    tags: ['ISO 42001', 'AIMS', 'Enterprise Certification', 'Continuous Audit', 'Management System'],
    route: '/compliance',
    lastUpdated: '2026-06-30',
    complianceLevel: 'MANDATORY'
  },
  {
    id: 'REG-04',
    title: 'DORA (Digital Operational Resilience Act - Regulation 2022/2554)',
    category: 'REGULATORY_FRAMEWORK',
    categoryLabel: 'Regulatory Framework',
    identifier: 'DORA-REG-2022-2554-ART-28',
    jurisdiction: 'European Union (EBA / EIOPA / ESMA)',
    summary: 'Strict operational resilience, ICT third-party risk management, and sub-contractor AI model vendor supervisory oversight for financial entities.',
    tags: ['DORA', 'Operational Resilience', 'Financial Entities', 'Third-Party Risk', 'ICT Risk'],
    route: '/compliance',
    lastUpdated: '2026-09-01',
    complianceLevel: 'MANDATORY'
  },
  {
    id: 'REG-05',
    title: 'Federal Reserve SR 11-7 & SR 26-2 Guidance on Model Risk Management (MRM)',
    category: 'REGULATORY_FRAMEWORK',
    categoryLabel: 'Regulatory Framework',
    identifier: 'FRB-SR-11-7-SR-26-2',
    jurisdiction: 'United States (Federal Reserve & OCC)',
    summary: 'Supervisory expectations for rigorous model validation, ongoing monitoring, outcome analysis, and algorithmic drift containment for tier-1 bank holding companies.',
    tags: ['SR 11-7', 'SR 26-2', 'Model Risk', 'Model Validation', 'Federal Reserve', 'Banking'],
    route: '/risk-indices',
    lastUpdated: '2026-05-18',
    complianceLevel: 'MANDATORY'
  },
  {
    id: 'REG-06',
    title: 'Singapore MAS FEAT Principles & Veritas AI Fairness Toolkit',
    category: 'REGULATORY_FRAMEWORK',
    categoryLabel: 'Regulatory Framework',
    identifier: 'MAS-FEAT-VERITAS-V2',
    jurisdiction: 'Singapore (Monetary Authority of Singapore)',
    summary: 'Promotes Fairness, Ethics, Accountability, and Transparency in artificial intelligence algorithms deployed within financial institutions.',
    tags: ['MAS', 'FEAT', 'Veritas', 'Fairness', 'Singapore', 'Fintech'],
    route: '/ethics',
    lastUpdated: '2026-04-10',
    complianceLevel: 'RECOMMENDED'
  },
  {
    id: 'REG-07',
    title: 'Protocol SGR-028 & CFE-1.0 Interstellar AI Governance Accord',
    category: 'REGULATORY_FRAMEWORK',
    categoryLabel: 'Regulatory Framework',
    identifier: 'SGR-028-CFE-1.0',
    jurisdiction: 'Planetary Governance Mesh / GIEN',
    summary: 'Constitutional treaty-grade invariants specifying mathematical bounds on recursive self-improvement, cryptographic PQC ledgers, and automated SCRAM interlocks.',
    tags: ['SGR-028', 'CFE-1.0', 'Treaty Grade', 'GIEN', 'SCRAM', 'Constitutional Invariants'],
    route: '/constitutional-invariants',
    lastUpdated: '2026-10-01',
    complianceLevel: 'CRITICAL'
  },

  // OPA Rego Policies
  {
    id: 'OPA-01',
    title: 'OPA Policy: Tier-1 SCRAM Autonomous Circuit-Breaker Interlock',
    category: 'OPA_POLICY',
    categoryLabel: 'OPA Rego Policy',
    identifier: 'data.omni_sentinel.scram.circuit_breaker',
    jurisdiction: 'System-Wide Runtime Engine',
    summary: 'Monitors Composite Systemic Risk Index (S_sys) and G-SRI. If S_sys >= 0.850 or p(doom) >= 0.05, immediately halts agent execution containers via cgroup freeze within 50ms.',
    tags: ['OPA', 'Rego', 'SCRAM', 'Circuit Breaker', 'S_sys', 'Kill Switch', 'Containment'],
    route: '/systemic-telemetry',
    policyCodeSnippet: `package omni_sentinel.scram

default trip_circuit_breaker = false

trip_circuit_breaker if {
    input.telemetry.s_sys >= 0.850
}

trip_circuit_breaker if {
    input.telemetry.p_doom >= 0.050
}

trip_circuit_breaker if {
    input.hardware.pcr_match == false
    input.subsystem.criticality == "TIER_1"
}`,
    lastUpdated: '2026-10-12',
    complianceLevel: 'CRITICAL'
  },
  {
    id: 'OPA-02',
    title: 'OPA Policy: GDPR CCaaS Real-Time Privacy & PII Redaction Filter',
    category: 'OPA_POLICY',
    categoryLabel: 'OPA Rego Policy',
    identifier: 'data.omni_sentinel.privacy.gdpr_ccaas_redact',
    jurisdiction: 'Contact Center as a Service (CCaaS) / GDPR',
    summary: 'Enforces Privacy-Enhancing Technologies (PETs) across generative AI call summarization flows, verifying differential privacy epsilon bounds and zero-retention tokens.',
    tags: ['OPA', 'Rego', 'GDPR', 'CCaaS', 'PETs', 'PII', 'Differential Privacy'],
    route: '/compliance',
    policyCodeSnippet: `package omni_sentinel.privacy

default allow_transcript_summarization = false

allow_transcript_summarization if {
    input.pii_redaction_status == "CLEARED"
    input.differential_privacy_epsilon <= 1.2
    input.customer_consent_gdpr_art6 == true
    input.storage_encryption == "PQC_FIPS_203"
}`,
    lastUpdated: '2026-09-18',
    complianceLevel: 'MANDATORY'
  },
  {
    id: 'OPA-03',
    title: 'OPA Policy: Enterprise Agent Interoperability Protocol (EAIP) Recursion Cap',
    category: 'OPA_POLICY',
    categoryLabel: 'OPA Rego Policy',
    identifier: 'data.omni_sentinel.eaip.subagent_recursion_limit',
    jurisdiction: 'Agent Orchestration Swarm',
    summary: 'Restricts autonomous sub-agent spawning depth to max depth 3, requiring cryptographic bearer tokens signed by an authorized supervisor for each child task delegation.',
    tags: ['OPA', 'Rego', 'EAIP', 'Recursion Limit', 'Agent Containment', 'Bearer Tokens'],
    route: '/agent-interoperability',
    policyCodeSnippet: `package omni_sentinel.eaip

default allow_subagent_spawn = false

allow_subagent_spawn if {
    input.delegation.recursion_depth <= 3
    input.delegation.supervisor_sig_valid == true
    input.agent.sandboxed == true
}`,
    lastUpdated: '2026-09-25',
    complianceLevel: 'MANDATORY'
  },
  {
    id: 'OPA-04',
    title: 'OPA Policy: RAG Vector Document Provenance & Cosine Drift Gate',
    category: 'OPA_POLICY',
    categoryLabel: 'OPA Rego Policy',
    identifier: 'data.omni_sentinel.rag.provenance_verify',
    jurisdiction: 'Vector Database & RAG Pipeline',
    summary: 'Validates that retrieved vector embeddings are anchored to the NIST FIPS 204 Merkle-DAG and semantic cosine drift delta does not exceed 0.035Δ.',
    tags: ['OPA', 'Rego', 'RAG', 'Vector DB', 'Cosine Drift', 'Merkle-DAG', 'Provenance'],
    route: '/rag-governance',
    policyCodeSnippet: `package omni_sentinel.rag

default allow_context_injection = false

allow_context_injection if {
    input.vector.merkle_anchor_verified == true
    input.vector.cosine_drift_delta < 0.035
    input.vector.provenance_timestamp_age_sec <= 86400
}`,
    lastUpdated: '2026-10-05',
    complianceLevel: 'MANDATORY'
  },
  {
    id: 'OPA-05',
    title: 'OPA Policy: Disparate Impact & Statistical Parity Fairness Barrier',
    category: 'OPA_POLICY',
    categoryLabel: 'OPA Rego Policy',
    identifier: 'data.omni_sentinel.bias.disparate_impact_gate',
    jurisdiction: 'Model Inference Pipeline / EEOC / EU AI Act',
    summary: 'Halts credit, employment, or underwriting automated decisions if the model checkpoint exhibits a disparate impact ratio below 0.80 or absolute statistical parity difference above 0.10.',
    tags: ['OPA', 'Rego', 'Bias', 'Fairness', 'Disparate Impact', 'Statistical Parity', 'EEOC'],
    route: '/ethics',
    policyCodeSnippet: `package omni_sentinel.bias

default allow_model_decision = false

allow_model_decision if {
    input.fairness.disparate_impact_ratio >= 0.80
    input.fairness.disparate_impact_ratio <= 1.25
    abs(input.fairness.statistical_parity_diff) <= 0.10
}`,
    lastUpdated: '2026-08-20',
    complianceLevel: 'MANDATORY'
  },

  // Internal Compliance Documentation & SOPs
  {
    id: 'DOC-01',
    title: 'SOP-047: Standard Operating Procedure for Post-Quantum WORM Audit Reconciliation',
    category: 'COMPLIANCE_DOC',
    categoryLabel: 'Compliance Document',
    identifier: 'SOP-OMNI-047-PQC-WORM',
    jurisdiction: 'Internal DevSecOps & Audit Committee',
    summary: 'Step-by-step procedures for daily cryptographic verification of SHA3-384 Merkle DAG batches against AWS S3 Object Lock compliance storage.',
    tags: ['SOP', 'PQC WORM', 'S3 Object Lock', 'Merkle DAG', 'Audit', 'Daily Reconciliation'],
    route: '/pqc-audit',
    lastUpdated: '2026-09-14',
    complianceLevel: 'MANDATORY'
  },
  {
    id: 'DOC-02',
    title: 'Whitepaper: Privacy-Preserving Generative AI Call Summarization in CCaaS',
    category: 'COMPLIANCE_DOC',
    categoryLabel: 'Compliance Document',
    identifier: 'WP-CCAAS-GENAI-PRIVACY-V2',
    jurisdiction: 'Customer Experience & Trust Engineering',
    summary: 'Architectural blueprint combining client-side zero-knowledge token masking, differential privacy redaction, and sub-100ms LLM summarization without retaining voice transcripts.',
    tags: ['CCaaS', 'Call Summarization', 'Privacy', 'PETs', 'Zero-Knowledge', 'Whitepaper'],
    route: '/compliance',
    lastUpdated: '2026-07-15',
    complianceLevel: 'RECOMMENDED'
  },
  {
    id: 'DOC-03',
    title: 'Runbook: Autonomous Supervisory Agent Containment & SCRAM Recovery Protocol',
    category: 'RUNBOOK',
    categoryLabel: 'Technical Runbook',
    identifier: 'RBK-SEC-SCRAM-RECOVERY-09',
    jurisdiction: 'SecOps Incident Response Team',
    summary: 'Incident triage and remediation runbook for Tier-1 SCRAM triggers, detailing container freeze diagnostics, human supervisory voting quorums, and hysteresis unfreeze protocols.',
    tags: ['Runbook', 'SCRAM', 'Incident Response', 'Containment', 'Unfreeze', 'Quorum'],
    route: '/systemic-telemetry',
    lastUpdated: '2026-10-08',
    complianceLevel: 'CRITICAL'
  },
  {
    id: 'DOC-04',
    title: 'Technical Specification: OSCAL 1.1.2 Machine-Readable Compliance Catalog Integration',
    category: 'COMPLIANCE_DOC',
    categoryLabel: 'Compliance Document',
    identifier: 'SPEC-OSCAL-1-1-2-MAPPING',
    jurisdiction: 'Regulatory Engineering',
    summary: 'Defines JSON/YAML OSCAL 1.1.2 automated export schemas mapping 14 international regulatory frameworks to Omni-Sentinel telemetry tripwires.',
    tags: ['OSCAL', 'Machine Readable', 'JSON Schema', 'Automated Compliance', 'NIST'],
    route: '/oscal',
    lastUpdated: '2026-08-28',
    complianceLevel: 'MANDATORY'
  },
  {
    id: 'DOC-05',
    title: 'Runbook: Hardware TEE vTPM 2.0 Quote Validation and PCR Attestation Drift',
    category: 'RUNBOOK',
    categoryLabel: 'Technical Runbook',
    identifier: 'RBK-HW-TEE-TPM-PCR-VERIFY',
    jurisdiction: 'Infrastructure Security & Cloud Ops',
    summary: 'Operational runbook for diagnosing PCR mismatch alerts across AMD SEV-SNP and AWS Nitro compute nodes, validating endorsement certificates and refreshing quotes.',
    tags: ['TEE', 'vTPM', 'PCR Match', 'AMD SEV-SNP', 'AWS Nitro', 'Hardware Attestation'],
    route: '/crypto-infrastructure',
    lastUpdated: '2026-09-30',
    complianceLevel: 'CRITICAL'
  }
];

export const GlobalGovSearch: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [inspectedItem, setInspectedItem] = useState<GovSearchItem | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  // Configure Fuse.js instance with optimal fuzzy matching weights
  const fuse = useMemo(() => {
    return new Fuse(GOV_SEARCH_CORPUS, {
      keys: [
        { name: 'title', weight: 0.40 },
        { name: 'identifier', weight: 0.25 },
        { name: 'tags', weight: 0.15 },
        { name: 'summary', weight: 0.10 },
        { name: 'jurisdiction', weight: 0.05 },
        { name: 'policyCodeSnippet', weight: 0.05 }
      ],
      threshold: 0.35,
      ignoreLocation: true,
      includeScore: true,
      minMatchCharLength: 2
    });
  }, []);

  // Filter and execute Fuse.js search
  const searchResults: GovSearchItem[] = useMemo(() => {
    let results = GOV_SEARCH_CORPUS;
    if (query.trim()) {
      results = fuse.search(query.trim()).map(r => r.item);
    }
    if (selectedCategory !== 'ALL') {
      results = results.filter(item => item.category === selectedCategory);
    }
    return results;
  }, [query, selectedCategory, fuse]);

  // Reset selected index when results change
  useEffect(() => {
    setSelectedIndex(0);
  }, [searchResults]);

  // Handle keyboard shortcut (Ctrl+K or Cmd+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsOpen(prev => !prev);
      } else if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Focus input when modal opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 100);
    } else {
      setInspectedItem(null);
    }
  }, [isOpen]);

  const handleSelectResult = (item: GovSearchItem) => {
    setIsOpen(false);
    navigate(item.route);
  };

  const handleKeyDownInInput = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev < searchResults.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev > 0 ? prev - 1 : searchResults.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (searchResults[selectedIndex]) {
        handleSelectResult(searchResults[selectedIndex]);
      }
    }
  };

  const getCategoryBadge = (cat: GovSearchItem['category']) => {
    switch (cat) {
      case 'REGULATORY_FRAMEWORK':
        return <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-blue-950 text-blue-300 border border-blue-800">REGULATION</span>;
      case 'OPA_POLICY':
        return <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-purple-950 text-purple-300 border border-purple-800">OPA / REGO</span>;
      case 'COMPLIANCE_DOC':
        return <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-950 text-emerald-300 border border-emerald-800">COMPLIANCE DOC</span>;
      case 'RUNBOOK':
        return <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-amber-950 text-amber-300 border border-amber-800">RUNBOOK</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-700">INVARIANT</span>;
    }
  };

  const getCategoryIcon = (cat: GovSearchItem['category']) => {
    switch (cat) {
      case 'REGULATORY_FRAMEWORK':
        return <BookOpen className="w-4 h-4 text-blue-400" />;
      case 'OPA_POLICY':
        return <FileCode2 className="w-4 h-4 text-purple-400" />;
      case 'COMPLIANCE_DOC':
        return <Shield className="w-4 h-4 text-emerald-400" />;
      case 'RUNBOOK':
        return <Code className="w-4 h-4 text-amber-400" />;
      default:
        return <Layers className="w-4 h-4 text-cyan-400" />;
    }
  };

  return (
    <>
      {/* Header Search Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-2 bg-slate-950/90 hover:bg-slate-900 border border-slate-700/80 hover:border-cyan-500 rounded-full px-3 py-1.5 text-xs font-mono text-slate-300 hover:text-white transition-all shadow-inner"
        title="Search Global Governance, OPA Policies & Compliance Docs (Ctrl+K)"
        aria-label="Open Global Governance Search"
      >
        <Search className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
        <span className="hidden md:inline text-slate-400">Search Frameworks & OPA...</span>
        <span className="inline md:hidden text-slate-400">Search...</span>
        <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold bg-slate-800 text-slate-400 border border-slate-700 rounded">
          <Command className="w-2.5 h-2.5 inline" />K
        </kbd>
      </button>

      {/* Modal Dialog */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-20 px-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-150">
          <div
            className="w-full max-w-4xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
            onClick={e => e.stopPropagation()}
          >
            {/* Top Search Input Box */}
            <div className="p-4 border-b border-slate-800 flex items-center gap-3 bg-slate-950/60">
              <Search className="w-5 h-5 text-cyan-400 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={handleKeyDownInInput}
                placeholder="Fuzzy search across EU AI Act, NIST RMF, ISO 42001, OPA policies, SOPs, SCRAM..."
                className="w-full bg-transparent text-sm sm:text-base text-slate-100 placeholder-slate-500 font-mono focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="p-1 text-slate-400 hover:text-slate-200"
                  title="Clear query"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-2 py-1 text-xs font-mono text-slate-400 hover:text-slate-200 bg-slate-800 rounded border border-slate-700"
              >
                ESC
              </button>
            </div>

            {/* Category Filter Pills */}
            <div className="px-4 py-2 bg-slate-950 border-b border-slate-800 flex items-center gap-2 overflow-x-auto text-xs font-mono">
              <span className="text-slate-500 text-[11px] shrink-0 flex items-center gap-1">
                <Filter className="w-3 h-3" /> Filter:
              </span>
              {[
                { id: 'ALL', label: 'All Artifacts' },
                { id: 'REGULATORY_FRAMEWORK', label: 'Regulations' },
                { id: 'OPA_POLICY', label: 'OPA Policies' },
                { id: 'COMPLIANCE_DOC', label: 'Compliance Docs' },
                { id: 'RUNBOOK', label: 'Runbooks' },
              ].map(cat => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-2.5 py-0.5 rounded-full whitespace-nowrap transition-colors ${
                    selectedCategory === cat.id
                      ? 'bg-cyan-950 text-cyan-300 border border-cyan-700 font-semibold'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
              <span className="ml-auto text-[11px] text-slate-500 shrink-0">
                {searchResults.length} Results
              </span>
            </div>

            {/* Split Content: Results List & Preview Panel */}
            <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-slate-800">
              {/* Left Column: Results List */}
              <div className="md:col-span-7 overflow-y-auto max-h-[55vh] divide-y divide-slate-800/60 p-2">
                {searchResults.length === 0 ? (
                  <div className="p-8 text-center text-xs font-mono text-slate-500 space-y-2">
                    <AlertTriangle className="w-6 h-6 mx-auto text-amber-500" />
                    <p>No regulatory frameworks, OPA policies, or compliance documents match "{query}".</p>
                    <p className="text-[11px] text-slate-600">Try searching for "EU AI Act", "SCRAM", "GDPR", "NIST", or "PCR".</p>
                  </div>
                ) : (
                  searchResults.map((item, idx) => {
                    const isSelected = idx === selectedIndex;
                    const isInspected = inspectedItem?.id === item.id;
                    return (
                      <div
                        key={item.id}
                        onMouseEnter={() => setSelectedIndex(idx)}
                        className={`p-3 rounded-xl transition-all cursor-pointer font-mono flex flex-col gap-1.5 ${
                          isSelected
                            ? 'bg-cyan-950/60 border border-cyan-800/80 shadow-md'
                            : 'hover:bg-slate-800/50 border border-transparent'
                        }`}
                        onClick={() => handleSelectResult(item)}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {getCategoryIcon(item.category)}
                            <span className="text-xs font-bold text-slate-200 truncate">
                              {item.title}
                            </span>
                          </div>
                          {getCategoryBadge(item.category)}
                        </div>

                        <div className="flex items-center gap-2 text-[10px] text-slate-400">
                          <span className="text-cyan-400 font-bold">{item.identifier}</span>
                          <span>&bull;</span>
                          <span className="truncate">{item.jurisdiction}</span>
                        </div>

                        <p className="text-[11px] text-slate-300 line-clamp-2 leading-relaxed">
                          {item.summary}
                        </p>

                        <div className="flex items-center justify-between pt-1">
                          <div className="flex flex-wrap gap-1">
                            {item.tags.slice(0, 3).map((tag, tIdx) => (
                              <span
                                key={tIdx}
                                className="px-1.5 py-0.2 rounded text-[9px] bg-slate-950 text-slate-400 border border-slate-800"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                setInspectedItem(item);
                              }}
                              className="text-[10px] text-cyan-400 hover:text-cyan-200 underline flex items-center gap-0.5"
                            >
                              Inspect Details
                            </button>
                            <span className="text-slate-500 text-[10px] flex items-center gap-0.5">
                              Open <ChevronRight className="w-3 h-3" />
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Right Column: Instant Inspector & Code Preview Panel */}
              <div className="md:col-span-5 p-4 bg-slate-950/80 overflow-y-auto max-h-[55vh] font-mono text-xs space-y-4">
                {inspectedItem || searchResults[selectedIndex] ? (
                  (() => {
                    const active = inspectedItem || searchResults[selectedIndex];
                    return (
                      <div className="space-y-3 animate-in fade-in duration-150">
                        <div className="border-b border-slate-800 pb-2">
                          <div className="flex items-center justify-between text-[10px] text-slate-500 mb-1">
                            <span>IDENTIFIER: {active.identifier}</span>
                            <span className="text-emerald-400">{active.complianceLevel}</span>
                          </div>
                          <h4 className="text-sm font-bold text-slate-100 leading-snug">
                            {active.title}
                          </h4>
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            Jurisdiction: {active.jurisdiction}
                          </div>
                        </div>

                        <div>
                          <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Summary</div>
                          <p className="text-xs text-slate-300 leading-relaxed bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                            {active.summary}
                          </p>
                        </div>

                        {active.policyCodeSnippet && (
                          <div>
                            <div className="text-[10px] text-purple-400 uppercase tracking-wider mb-1 flex items-center justify-between">
                              <span>Rego Policy Implementation</span>
                              <span className="text-[9px] text-slate-500">OPA v0.68+</span>
                            </div>
                            <pre className="p-2.5 bg-slate-950 border border-purple-900/60 rounded-lg text-[10px] font-mono text-purple-200 overflow-x-auto leading-relaxed">
                              {active.policyCodeSnippet}
                            </pre>
                          </div>
                        )}

                        <div className="pt-2">
                          <button
                            type="button"
                            onClick={() => handleSelectResult(active)}
                            className="w-full py-2 px-3 rounded-lg bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-700 text-xs font-mono font-bold flex items-center justify-center gap-2 transition-colors"
                          >
                            <span>Navigate to {active.route}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })()
                ) : (
                  <div className="text-center text-slate-500 py-12 text-xs">
                    Hover over or select an item on the left to inspect regulatory text, OPA Rego code snippets, and audit references.
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-3 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between text-[11px] font-mono text-slate-500">
              <div className="flex items-center gap-4">
                <span>&uarr;&darr; Navigate</span>
                <span>&crarr; Open</span>
                <span>ESC Close</span>
              </div>
              <div className="flex items-center gap-2">
                <span>Fuzzy Scoring via Fuse.js</span>
                <span className="text-slate-700">&bull;</span>
                <span className="text-cyan-400">Omni-Sentinel Real-Time Catalog</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
