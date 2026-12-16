import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Filter,
  Grid3X3,
  LayoutGrid,
  Search,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Info,
} from 'lucide-react';
import { GIEN_CONTROL_DOMAINS, ControlDomainSpec } from '../../data/gienDossierData';
import { StatusBadge } from '../ui/StatusBadge';

export interface DomainFrameworkMappingCell {
  frameworkId: string;
  frameworkName: string;
  epistemicTag: 'REAL STATUTE / STANDARD' | 'FICTIONAL';
  clauses: string;
  coverageState: 'COMPLIANT' | 'PARTIAL' | 'MAPPED';
  rationale: string;
}

export interface GIENDomainRegulatoryRow {
  domain: ControlDomainSpec;
  mappings: Record<string, DomainFrameworkMappingCell>;
}

const TARGET_FRAMEWORKS: {
  id: string;
  shortName: string;
  epistemicTag: 'REAL STATUTE / STANDARD' | 'FICTIONAL';
}[] = [
  { id: 'EU_AI_ACT', shortName: 'EU AI Act', epistemicTag: 'REAL STATUTE / STANDARD' },
  { id: 'DORA', shortName: 'DORA', epistemicTag: 'REAL STATUTE / STANDARD' },
  { id: 'GDPR', shortName: 'GDPR', epistemicTag: 'REAL STATUTE / STANDARD' },
  { id: 'NIS2', shortName: 'NIS2', epistemicTag: 'REAL STATUTE / STANDARD' },
  { id: 'NIST_AI_RMF', shortName: 'NIST AI RMF / 600-1', epistemicTag: 'REAL STATUTE / STANDARD' },
  { id: 'ISO_42001', shortName: 'ISO/IEC 42001', epistemicTag: 'REAL STATUTE / STANDARD' },
  { id: 'SEC_17A4', shortName: 'SEC Rule 17a-4(f)', epistemicTag: 'REAL STATUTE / STANDARD' },
  { id: 'BASEL_SR11_7', shortName: 'Basel III/IV & SR 11-7', epistemicTag: 'REAL STATUTE / STANDARD' },
];

const DOMAIN_CLAUSES: Record<
  string,
  Record<string, { clauses: string; state: 'COMPLIANT' | 'PARTIAL' | 'MAPPED'; rationale: string }>
> = {
  'CD-01': {
    EU_AI_ACT: { clauses: 'Art. 9, Art. 14, Art. 51', state: 'COMPLIANT', rationale: 'Hardware kill-switches & CFE-1.0 constitutional invariants enforce human oversight overrides.' },
    DORA: { clauses: 'Art. 5, Art. 6', state: 'COMPLIANT', rationale: 'Board governance accountability and formal ICT control boundaries.' },
    GDPR: { clauses: 'Art. 22', state: 'COMPLIANT', rationale: 'Automated decision override guarantees.' },
    NIS2: { clauses: 'Art. 20', state: 'COMPLIANT', rationale: 'Management body accountability for cyber-governance.' },
    NIST_AI_RMF: { clauses: 'GOVERN 1.1–1.5', state: 'COMPLIANT', rationale: 'Top-level risk tolerances and legal invariant mapping.' },
    ISO_42001: { clauses: 'Clause 5 & Annex A.2', state: 'COMPLIANT', rationale: 'Leadership policy commitment and AIMS objectives.' },
    SEC_17A4: { clauses: '§ 240.17a-4(f)(3)', state: 'MAPPED', rationale: 'Signed quorum authorization records preserved in WORM storage.' },
    BASEL_SR11_7: { clauses: 'SR 11-7 § III', state: 'COMPLIANT', rationale: 'Board-level governance, model inventory, and risk tolerance boundaries.' },
  },
  'CD-02': {
    EU_AI_ACT: { clauses: 'Art. 15 (Accuracy & Robustness)', state: 'PARTIAL', rationale: 'Cosine drift monitoring active (Δ_drift gate); GIEN-ZTAI-02 [FICTIONAL] patch at 87%.' },
    DORA: { clauses: 'Art. 9, Art. 10', state: 'PARTIAL', rationale: 'Anomaly detection operational; Region-4 firmware attestation rollout finishing.' },
    GDPR: { clauses: 'Art. 5(1)(d)', state: 'COMPLIANT', rationale: 'Accuracy and automated representation sanity checks.' },
    NIS2: { clauses: 'Art. 21(2)(e)', state: 'COMPLIANT', rationale: 'Secure model deployment lifecycle and drift verification.' },
    NIST_AI_RMF: { clauses: 'MEASURE 2.5–2.11', state: 'COMPLIANT', rationale: 'StaR-MoE Shannon entropy and latent drift telemetry.' },
    ISO_42001: { clauses: 'Clause 9.1', state: 'COMPLIANT', rationale: 'Continuous performance evaluation and drift monitoring.' },
    SEC_17A4: { clauses: 'FINRA 3110', state: 'MAPPED', rationale: 'Supervisory review logs for model behavior shifts.' },
    BASEL_SR11_7: { clauses: 'SR 11-7 § V', state: 'COMPLIANT', rationale: 'Ongoing model validation and backtesting stability gates.' },
  },
  'CD-03': {
    EU_AI_ACT: { clauses: 'Art. 12 (Record-Keeping)', state: 'COMPLIANT', rationale: 'Automatic PQC-signed event logs and Merkle-DAG proofs.' },
    DORA: { clauses: 'Art. 9(2), Art. 12', state: 'COMPLIANT', rationale: 'Immutable cryptographic logs using NIST FIPS 203/204/205 primitives.' },
    GDPR: { clauses: 'Art. 25, Art. 32', state: 'COMPLIANT', rationale: 'Zero-retention Halo2-IPA proofs and ML-KEM-1024 transport encryption.' },
    NIS2: { clauses: 'Art. 21(2)(h)', state: 'COMPLIANT', rationale: 'Policy and procedures on cryptography and PQC transition.' },
    NIST_AI_RMF: { clauses: 'MEASURE 2.7 / FIPS 204', state: 'COMPLIANT', rationale: 'ML-DSA-87 integrity signatures on all telemetry & audit batches.' },
    ISO_42001: { clauses: 'Annex A.8 / A.9', state: 'COMPLIANT', rationale: 'Cryptographic information protection and audit-log integrity.' },
    SEC_17A4: { clauses: 'Rule 17a-4(f)(2)', state: 'COMPLIANT', rationale: 'AWS S3 Object Lock COMPLIANCE 10Y WORM + Legal Hold.' },
    BASEL_SR11_7: { clauses: 'BCBS 239', state: 'COMPLIANT', rationale: 'Verifiable risk data aggregation and audit lineage.' },
  },
  'CD-04': {
    EU_AI_ACT: { clauses: 'Art. 15(4) (Cybersecurity)', state: 'PARTIAL', rationale: '7/7 local TEE/TPM PCR_MATCH=TRUE; modeled Region-4 density at 98.71% vs 99.5% SLA.' },
    DORA: { clauses: 'Art. 9, Art. 24', state: 'PARTIAL', rationale: 'Hardware confidential compute & TLPT readiness verified; edge vTPM PCR0 refresh ongoing.' },
    GDPR: { clauses: 'Art. 32(1)(a)-(b)', state: 'COMPLIANT', rationale: 'Confidential compute SEV-SNP / TDX memory encryption prevents PII exposure.' },
    NIS2: { clauses: 'Art. 21(2)(a)-(d)', state: 'COMPLIANT', rationale: 'Zero-trust admission controls and supply-chain hardware roots.' },
    NIST_AI_RMF: { clauses: 'MANAGE 2.4', state: 'COMPLIANT', rationale: 'Automated enclave isolation on PCR_MATCH=FALSE.' },
    ISO_42001: { clauses: 'Clause 8 / Annex A.6', state: 'COMPLIANT', rationale: 'Operational zero-trust environment controls.' },
    SEC_17A4: { clauses: '§ 240.17a-4(f)(2)(ii)', state: 'COMPLIANT', rationale: 'Hardware-backed KMS/HSM sealing of WORM batches.' },
    BASEL_SR11_7: { clauses: 'BCBS OPE-50', state: 'COMPLIANT', rationale: 'Critical ICT hardware resilience and single-point-failure mitigation.' },
  },
  'CD-05': {
    EU_AI_ACT: { clauses: 'Art. 9, Art. 55', state: 'COMPLIANT', rationale: 'Real-time systemic-risk telemetry (G-SRI, S_sys, p(doom)_kernel) [FICTIONAL].' },
    DORA: { clauses: 'Art. 16, Art. 18', state: 'COMPLIANT', rationale: 'Concentration risk & systemic ICT dependency tracking.' },
    GDPR: { clauses: 'Art. 35 (DPIA)', state: 'MAPPED', rationale: 'Risk scoring triggers automated impact assessment reviews.' },
    NIS2: { clauses: 'Art. 21(2)(a)', state: 'COMPLIANT', rationale: 'Continuous risk analysis and telemetry alerting.' },
    NIST_AI_RMF: { clauses: 'MAP 5.1 & MEASURE 4.1', state: 'COMPLIANT', rationale: 'Quantitative impact tracking and pre-breach OLS trend detection.' },
    ISO_42001: { clauses: 'Clause 6.1.2', state: 'COMPLIANT', rationale: 'Structured AI risk assessment process.' },
    SEC_17A4: { clauses: 'Rule 17a-4(b)', state: 'COMPLIANT', rationale: 'Time-series risk telemetry snapshots archived.' },
    BASEL_SR11_7: { clauses: 'Basel Pillar 2 / SR 26-2 [SCENARIO]', state: 'COMPLIANT', rationale: 'Macroprudential algorithmic tail-risk monitoring.' },
  },
  'CD-06': {
    EU_AI_ACT: { clauses: 'Annex IV, Art. 11, Art. 43', state: 'COMPLIANT', rationale: 'OSCAL 1.2.3 SSP & Technical Documentation automation.' },
    DORA: { clauses: 'Art. 5–15, Art. 28', state: 'COMPLIANT', rationale: 'Register of Information & OPA-Rego policy gates.' },
    GDPR: { clauses: 'Art. 24, Art. 30', state: 'COMPLIANT', rationale: 'Verifiable compliance-as-code records of processing.' },
    NIS2: { clauses: 'Art. 21', state: 'COMPLIANT', rationale: 'Unified statutory control traceability.' },
    NIST_AI_RMF: { clauses: 'GOVERN 1.6 / OSCAL 1.2.3', state: 'COMPLIANT', rationale: 'Continuous OSCAL Assessment Results & Ajv schema validation.' },
    ISO_42001: { clauses: 'Clause 7.5 & Clause 10', state: 'COMPLIANT', rationale: 'Documented information control and continual improvement.' },
    SEC_17A4: { clauses: 'Rule 17a-4(i)', state: 'COMPLIANT', rationale: 'Machine-readable JSON/XML/PDF regulator export packages.' },
    BASEL_SR11_7: { clauses: 'SR 11-7 § VI', state: 'COMPLIANT', rationale: 'Comprehensive model governance documentation.' },
  },
  'CD-07': {
    EU_AI_ACT: { clauses: 'Art. 14, Art. 52', state: 'PARTIAL', rationale: 'EAIP v2.4 delegation bounds (L<=3); steganographic logit scrubber partial remediation.' },
    DORA: { clauses: 'Art. 9, Art. 17', state: 'COMPLIANT', rationale: 'Autonomous agent boundary containment & canary sandboxing.' },
    GDPR: { clauses: 'Art. 22', state: 'COMPLIANT', rationale: 'Human-in-the-loop approval for elevated delegation depth.' },
    NIS2: { clauses: 'Art. 21(2)(j)', state: 'COMPLIANT', rationale: 'Multi-factor supervisory authorization for agent escalation.' },
    NIST_AI_RMF: { clauses: 'AI 600-1 § 2.3 (Agency)', state: 'COMPLIANT', rationale: 'Mitigates uncontrolled recursive agent spawning and tool misuse.' },
    ISO_42001: { clauses: 'Annex A.9.3', state: 'COMPLIANT', rationale: 'Human oversight and runtime behavioral constraints.' },
    SEC_17A4: { clauses: 'FINRA AI Notice 24-09', state: 'MAPPED', rationale: 'Supervision of autonomous broker/trading sub-agents.' },
    BASEL_SR11_7: { clauses: 'SR 26-2 [SCENARIO]', state: 'COMPLIANT', rationale: 'Agentic autonomy bounds & containment stress checks.' },
  },
  'CD-08': {
    EU_AI_ACT: { clauses: 'Art. 9(6)-(8), Art. 55(1)(b)', state: 'COMPLIANT', rationale: 'Adversarial red-teaming & Digital Twin Panels 13–15 stress drills.' },
    DORA: { clauses: 'Art. 24–27 (TLPT)', state: 'COMPLIANT', rationale: 'Threat-Led Penetration Testing & deterministic replay verification.' },
    GDPR: { clauses: 'Art. 32(1)(d)', state: 'COMPLIANT', rationale: 'Regular testing and evaluation of technical security effectiveness.' },
    NIS2: { clauses: 'Art. 21(2)(f)', state: 'COMPLIANT', rationale: 'Cybersecurity risk-management effectiveness testing.' },
    NIST_AI_RMF: { clauses: 'MEASURE 2.6 & MANAGE 4.2', state: 'COMPLIANT', rationale: 'Red-team stress scenario replay against DRILL-042–047.' },
    ISO_42001: { clauses: 'Clause 9.2', state: 'COMPLIANT', rationale: 'Internal audit & deterministic scenario verification.' },
    SEC_17A4: { clauses: 'Reg SCI Stress Testing', state: 'MAPPED', rationale: 'Annual/daily business-continuity stress evidence archived.' },
    BASEL_SR11_7: { clauses: 'Basel Pillar 2 Stress Tests', state: 'COMPLIANT', rationale: 'Liquidity contagion & tail-shock digital twin simulations.' },
  },
  'CD-09': {
    EU_AI_ACT: { clauses: 'Art. 73 (Serious Incidents)', state: 'PARTIAL', rationale: 'Automated alerting active; GIEN-ZTAI-02 [FICTIONAL] patch rollout at 87%.' },
    DORA: { clauses: 'Art. 17–20 (4h/24h/72h/1m)', state: 'COMPLIANT', rationale: 'DORARiskMonitor enforces mandatory EU reporting timers.' },
    GDPR: { clauses: 'Art. 33 (72h Breach Notice)', state: 'COMPLIANT', rationale: 'Supervisory authority escalation workflow integrated.' },
    NIS2: { clauses: 'Art. 23 (24h/72h Reporting)', state: 'COMPLIANT', rationale: 'Automated CSIRT early warning & Slack/SMTP webhook alerts.' },
    NIST_AI_RMF: { clauses: 'MANAGE 4.1–4.3', state: 'COMPLIANT', rationale: 'Post-incident remediation playbooks and SQLite audit logging.' },
    ISO_42001: { clauses: 'Clause 10.1', state: 'COMPLIANT', rationale: 'Nonconformity and corrective action tracking.' },
    SEC_17A4: { clauses: 'SEC Reg S-P (2024)', state: 'COMPLIANT', rationale: '30-day incident notification evidence preservation.' },
    BASEL_SR11_7: { clauses: 'BCBS Operational Resilience', state: 'COMPLIANT', rationale: 'Severe-but-plausible incident containment & recovery drills.' },
  },
  'CD-10': {
    EU_AI_ACT: { clauses: 'Art. 56 (Codes of Practice)', state: 'MAPPED', rationale: 'Aligns long-horizon constitutional governance with systemic AI codes.' },
    DORA: { clauses: 'Art. 11(6) (Long-Term BCP)', state: 'COMPLIANT', rationale: 'Immutable multi-decade continuity and cold-vault resilience.' },
    GDPR: { clauses: 'Art. 89 (Archiving)', state: 'MAPPED', rationale: 'Integrity safeguards for long-term public-interest governance archives.' },
    NIS2: { clauses: 'Art. 7 (National Strategies)', state: 'MAPPED', rationale: 'Cross-border cooperative supervisory alignment.' },
    NIST_AI_RMF: { clauses: 'GOVERN 6 (Ecosystem)', state: 'COMPLIANT', rationale: 'Multi-stakeholder treaty & supply-chain governance.' },
    ISO_42001: { clauses: 'Clause 4.1–4.2', state: 'COMPLIANT', rationale: 'External regulatory context and interested party alignment.' },
    SEC_17A4: { clauses: '§ 240.17a-4(f) Multi-Decade', state: 'COMPLIANT', rationale: 'Long-horizon cryptographic verification via SLH-DSA.' },
    BASEL_SR11_7: { clauses: 'FSB Cross-Border Accord', state: 'MAPPED', rationale: 'Cooperative multilateral supervisory college harmonization.' },
  },
};

export const GIENControlDomainRegulatoryGrid: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDomain, setSelectedDomain] = useState<string>('ALL');
  const [selectedFramework, setSelectedFramework] = useState<string>('ALL');
  const [quickFrameworks, setQuickFrameworks] = useState<string[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'MATRIX_GRID' | 'DOMAIN_CARDS'>('MATRIX_GRID');
  const [selectedCell, setSelectedCell] = useState<{
    domain: ControlDomainSpec;
    frameworkId: string;
  }>({
    domain: GIEN_CONTROL_DOMAINS[0],
    frameworkId: 'EU_AI_ACT',
  });

  const rows: GIENDomainRegulatoryRow[] = useMemo(() => {
    return GIEN_CONTROL_DOMAINS.map((domain) => {
      const domainMap = DOMAIN_CLAUSES[domain.code] || {};
      const mappings: Record<string, DomainFrameworkMappingCell> = {};
      TARGET_FRAMEWORKS.forEach((fw) => {
        const entry = domainMap[fw.id] || {
          clauses: 'General Governance Alignment',
          state: 'MAPPED' as const,
          rationale: 'Mapped through Sentinel v2.4 control plane.',
        };
        mappings[fw.id] = {
          frameworkId: fw.id,
          frameworkName: fw.shortName,
          epistemicTag: fw.epistemicTag,
          clauses: entry.clauses,
          coverageState: entry.state,
          rationale: entry.rationale,
        };
      });
      return { domain, mappings };
    });
  }, []);

  const visibleFrameworks = useMemo(() => {
    if (quickFrameworks.length > 0) {
      return TARGET_FRAMEWORKS.filter((fw) => quickFrameworks.includes(fw.id));
    }
    if (selectedFramework !== 'ALL') {
      return TARGET_FRAMEWORKS.filter((fw) => fw.id === selectedFramework);
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      const matchedFwColumns = TARGET_FRAMEWORKS.filter((fw) =>
        fw.shortName.toLowerCase().includes(q) || fw.id.toLowerCase().replace(/_/g, ' ').includes(q)
      );
      if (matchedFwColumns.length > 0 && matchedFwColumns.length < TARGET_FRAMEWORKS.length) {
        return matchedFwColumns;
      }
    }
    return TARGET_FRAMEWORKS;
  }, [quickFrameworks, selectedFramework, searchQuery]);

  const toggleQuickFramework = (fwId: string) => {
    setSelectedFramework('ALL');
    setQuickFrameworks((prev) =>
      prev.includes(fwId) ? prev.filter((id) => id !== fwId) : [...prev, fwId]
    );
  };

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter(({ domain, mappings }) => {
      const domainMatch = selectedDomain === 'ALL' || domain.code === selectedDomain;
      if (!domainMatch) return false;
      const statusMatch = selectedStatus === 'ALL' || domain.status === selectedStatus;
      if (!statusMatch) return false;
      if (!q) return true;

      const domainTextMatch =
        domain.code.toLowerCase().includes(q) ||
        domain.name.toLowerCase().includes(q) ||
        domain.description.toLowerCase().includes(q) ||
        domain.oscalControlId.toLowerCase().includes(q) ||
        domain.subControls.some(
          (sc) => sc.id.toLowerCase().includes(q) || sc.title.toLowerCase().includes(q)
        );

      const cellMatch = visibleFrameworks.some((fw) => {
        const m = mappings[fw.id];
        if (!m) return false;
        return (
          m.frameworkName.toLowerCase().includes(q) ||
          m.clauses.toLowerCase().includes(q) ||
          m.rationale.toLowerCase().includes(q) ||
          m.coverageState.toLowerCase().includes(q)
        );
      });

      return domainTextMatch || cellMatch;
    });
  }, [rows, searchQuery, selectedDomain, selectedStatus, visibleFrameworks]);

  const inspectedMapping = useMemo(() => {
    const row = rows.find((r) => r.domain.code === selectedCell.domain.code) || rows[0];
    const fwMeta =
      TARGET_FRAMEWORKS.find((f) => f.id === selectedCell.frameworkId) || TARGET_FRAMEWORKS[0];
    return {
      domain: row.domain,
      framework: fwMeta,
      cell: row.mappings[fwMeta.id],
    };
  }, [rows, selectedCell]);

  return (
    <section
      data-testid="gien-control-domain-regulatory-grid"
      className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5 shadow-xl"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Grid3X3 className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-bold text-slate-100">
              [FICTIONAL] GIEN Control Domains 01–10 ↔ Regulatory Framework Mapping Grid
            </h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-950/60 text-amber-300 border border-amber-700/60">
              CD-01..CD-10 [FICTIONAL] → [REAL STATUTE / STANDARD]
            </span>
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Interactive searchable crosswalk mapping all 10 [FICTIONAL] GIEN Control Domains to EU AI Act, DORA, GDPR, NIS2, NIST AI RMF, ISO 42001, SEC 17a-4(f), and Basel/SR 11-7. Compliance percentages are [SIMULATED — PLACEHOLDER VALUES ONLY].
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs bg-slate-950 p-1 rounded-lg border border-slate-800">
          <button
            type="button"
            data-testid="grid-mode-matrix-btn"
            onClick={() => setViewMode('MATRIX_GRID')}
            className={`px-3 py-1.5 rounded flex items-center gap-1.5 transition-colors ${
              viewMode === 'MATRIX_GRID'
                ? 'bg-cyan-900/60 text-cyan-300 border border-cyan-700/60 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" /> Matrix Grid
          </button>
          <button
            type="button"
            data-testid="grid-mode-cards-btn"
            onClick={() => setViewMode('DOMAIN_CARDS')}
            className={`px-3 py-1.5 rounded flex items-center gap-1.5 transition-colors ${
              viewMode === 'DOMAIN_CARDS'
                ? 'bg-cyan-900/60 text-cyan-300 border border-cyan-700/60 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" /> Domain Cards
          </button>
        </div>
      </div>

      {/* Search & Live Filter Toolbar */}
      <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 flex flex-col gap-3 font-mono text-xs">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-400 flex items-center gap-1 font-bold">
              <Filter className="w-3.5 h-3.5 text-cyan-400" /> Domain (01–10):
            </span>
            <select
              aria-label="Filter GIEN control domain"
              data-testid="domain-grid-domain-select"
              value={selectedDomain}
              onChange={(e) => setSelectedDomain(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-slate-200 px-2.5 py-1.5 rounded-lg focus:outline-none focus:border-cyan-500"
            >
              <option value="ALL">ALL DOMAINS (CD-01–CD-10)</option>
              {GIEN_CONTROL_DOMAINS.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.code}: {d.name}
                </option>
              ))}
            </select>

            <span className="text-slate-400 font-bold ml-1">Framework:</span>
            <select
              aria-label="Filter regulatory framework"
              data-testid="domain-grid-framework-select"
              value={selectedFramework}
              onChange={(e) => {
                setQuickFrameworks([]);
                setSelectedFramework(e.target.value);
              }}
              className="bg-slate-900 border border-slate-700 text-slate-200 px-2.5 py-1.5 rounded-lg focus:outline-none focus:border-cyan-500"
            >
              <option value="ALL">ALL FRAMEWORKS ({TARGET_FRAMEWORKS.length})</option>
              {TARGET_FRAMEWORKS.map((fw) => (
                <option key={fw.id} value={fw.id}>
                  {fw.shortName}
                </option>
              ))}
            </select>

            <span className="text-slate-400 font-bold ml-1">Status:</span>
            <select
              aria-label="Filter GIEN domain status"
              data-testid="domain-grid-status-select"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-slate-200 px-2.5 py-1.5 rounded-lg focus:outline-none focus:border-cyan-500"
            >
              <option value="ALL">ALL STATUSES</option>
              <option value="VERIFIED">VERIFIED ONLY</option>
              <option value="NOMINAL">NOMINAL ONLY</option>
              <option value="ELEVATED">ELEVATED ONLY</option>
            </select>
          </div>

          <div className="flex items-center gap-2 w-full xl:w-96">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                data-testid="domain-grid-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Live query CD-01..CD-10, EU AI Act, DORA, GDPR, NIS2..."
                className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>
            {(selectedDomain !== 'ALL' ||
              selectedFramework !== 'ALL' ||
              quickFrameworks.length > 0 ||
              selectedStatus !== 'ALL' ||
              searchQuery.trim() !== '') && (
              <button
                type="button"
                data-testid="domain-grid-reset-btn"
                onClick={() => {
                  setSelectedDomain('ALL');
                  setSelectedFramework('ALL');
                  setQuickFrameworks([]);
                  setSelectedStatus('ALL');
                  setSearchQuery('');
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 shrink-0"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Multi-Framework Quick Filter Pills (EU AI Act, DORA, GDPR, NIS2, etc.) */}
        <div
          data-testid="domain-grid-framework-pills"
          className="flex flex-wrap items-center gap-1.5 pt-1"
        >
          <span className="text-[10px] text-slate-500 uppercase mr-1">Focus Regimes:</span>
          <button
            type="button"
            data-testid="fw-pill-ALL"
            onClick={() => {
              setQuickFrameworks([]);
              setSelectedFramework('ALL');
            }}
            className={`px-2 py-1 rounded border text-[10px] transition-colors ${
              quickFrameworks.length === 0 && selectedFramework === 'ALL'
                ? 'bg-cyan-950/70 border-cyan-500 text-cyan-200 font-bold'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            All ({TARGET_FRAMEWORKS.length})
          </button>
          {TARGET_FRAMEWORKS.map((fw) => {
            const active = quickFrameworks.includes(fw.id) || selectedFramework === fw.id;
            return (
              <button
                key={fw.id}
                type="button"
                data-testid={`fw-pill-${fw.id}`}
                onClick={() => toggleQuickFramework(fw.id)}
                className={`px-2 py-1 rounded border text-[10px] transition-colors ${
                  active
                    ? 'bg-indigo-950/80 border-indigo-400 text-indigo-200 font-bold'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {fw.shortName}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 border-t border-slate-800/80 pt-2">
          <span>
            Live Matrix View: <strong className="text-cyan-300">{filteredRows.length}/10</strong>{' '}
            GIEN Domains × <strong className="text-cyan-300">{visibleFrameworks.length}</strong>{' '}
            Regulatory Framework(s)
          </span>
          <span className="text-[10px] text-slate-500">
            Click any cell to inspect statutory clauses, OSCAL control IDs &amp; remediation evidence
          </span>
        </div>
      </div>

      {/* View Mode 1: Interactive Matrix Grid */}
      {viewMode === 'MATRIX_GRID' ? (
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/60">
          <table className="w-full text-left font-mono text-xs border-collapse">
            <thead className="bg-slate-950 text-slate-400 uppercase text-[10px] border-b border-slate-800">
              <tr>
                <th className="py-3 px-3 sticky left-0 bg-slate-950 z-10 min-w-[230px]">
                  GIEN Control Domain [FICTIONAL]
                </th>
                <th className="py-3 px-2.5 text-center">Score [SIMULATED]</th>
                {visibleFrameworks.map((fw) => (
                  <th key={fw.id} className="py-3 px-2.5 text-center min-w-[125px]">
                    <div className="text-slate-200">{fw.shortName}</div>
                    <div className="text-[9px] text-cyan-400 font-normal">[{fw.epistemicTag}]</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredRows.map(({ domain, mappings }) => (
                <tr key={domain.code} className="hover:bg-slate-900/70 transition-colors">
                  <td className="py-2.5 px-3 sticky left-0 bg-slate-900/95 border-r border-slate-800/70">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-cyan-300">{domain.code} [FICTIONAL]</span>
                      <StatusBadge status={domain.status} size="sm" />
                    </div>
                    <div className="text-[11px] text-slate-200 font-semibold mt-0.5">
                      {domain.name}
                    </div>
                    <div className="text-[9px] text-slate-500">{domain.oscalControlId}</div>
                  </td>

                  <td className="py-2.5 px-2.5 text-center">
                    <span
                      className={`font-bold ${
                        domain.complianceScore >= 98
                          ? 'text-emerald-400'
                          : domain.complianceScore >= 93
                          ? 'text-cyan-300'
                          : 'text-amber-300'
                      }`}
                    >
                      {domain.complianceScore}%
                    </span>
                    <div className="text-[9px] text-slate-500">
                      {domain.openFindings} finding(s)
                    </div>
                  </td>

                  {visibleFrameworks.map((fw) => {
                    const cell = mappings[fw.id];
                    const isSelected =
                      selectedCell.domain.code === domain.code &&
                      selectedCell.frameworkId === fw.id;
                    const badgeColor =
                      cell.coverageState === 'COMPLIANT'
                        ? 'bg-emerald-950/60 border-emerald-700/70 text-emerald-300'
                        : cell.coverageState === 'PARTIAL'
                        ? 'bg-amber-950/60 border-amber-700/70 text-amber-300'
                        : 'bg-indigo-950/60 border-indigo-700/70 text-indigo-300';

                    return (
                      <td key={fw.id} className="p-1.5 text-center align-middle">
                        <button
                          type="button"
                          data-testid={`grid-cell-${domain.code}-${fw.id}`}
                          onClick={() => setSelectedCell({ domain, frameworkId: fw.id })}
                          className={`w-full rounded-lg p-2 border text-left transition-all ${badgeColor} ${
                            isSelected
                              ? 'ring-2 ring-cyan-400 scale-[1.02]'
                              : 'hover:border-cyan-500/80'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[10px] font-bold">
                            <span>{cell.coverageState}</span>
                            {cell.coverageState === 'COMPLIANT' ? (
                              <CheckCircle2 className="w-3 h-3 shrink-0" />
                            ) : cell.coverageState === 'PARTIAL' ? (
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                            ) : (
                              <Info className="w-3 h-3 shrink-0" />
                            )}
                          </div>
                          <div className="text-[10px] opacity-90 truncate mt-0.5" title={cell.clauses}>
                            {cell.clauses}
                          </div>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
              {filteredRows.length === 0 && (
                <tr>
                  <td
                    colSpan={2 + visibleFrameworks.length}
                    className="py-8 text-center text-slate-500"
                  >
                    No GIEN domains or regulatory mappings match "{searchQuery}".
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        /* View Mode 2: Interactive Domain Card Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono">
          {filteredRows.map(({ domain, mappings }) => (
            <div
              key={domain.code}
              className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-cyan-300">{domain.code} [FICTIONAL]</span>
                    <StatusBadge status={domain.status} size="sm" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-100 mt-1">{domain.name}</h3>
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold text-emerald-400">
                    {domain.complianceScore}%
                  </div>
                  <div className="text-[9px] text-slate-500">[SIMULATED]</div>
                </div>
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed">{domain.description}</p>

              <div className="grid grid-cols-2 gap-1.5">
                {visibleFrameworks.map((fw) => {
                  const cell = mappings[fw.id];
                  return (
                    <button
                      key={fw.id}
                      type="button"
                      onClick={() => setSelectedCell({ domain, frameworkId: fw.id })}
                      className="text-left p-2 rounded border border-slate-800 bg-slate-900 hover:border-cyan-500/70 transition-colors"
                    >
                      <div className="flex items-center justify-between text-[10px] font-bold text-slate-200">
                        <span>{fw.shortName}</span>
                        <span
                          className={
                            cell.coverageState === 'COMPLIANT'
                              ? 'text-emerald-400'
                              : cell.coverageState === 'PARTIAL'
                              ? 'text-amber-300'
                              : 'text-indigo-300'
                          }
                        >
                          {cell.coverageState}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 truncate mt-0.5">
                        {cell.clauses}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Interactive Cell Detail & Sub-Control Inspector */}
      <div
        data-testid="domain-grid-inspector"
        className="bg-slate-950 border border-cyan-900/60 rounded-xl p-4 font-mono text-xs space-y-2"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="flex flex-wrap items-center gap-2">
            {inspectedMapping.cell.coverageState === 'PARTIAL' ? (
              <ShieldAlert className="w-4 h-4 text-amber-400" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
            )}
            <span className="font-bold text-cyan-300">
              {inspectedMapping.domain.code} ({inspectedMapping.domain.name}) [FICTIONAL]
            </span>
            <span className="text-slate-500">→</span>
            <span className="font-bold text-slate-100">
              {inspectedMapping.framework.shortName} [{inspectedMapping.framework.epistemicTag}]
            </span>
          </div>
          <StatusBadge status={inspectedMapping.cell.coverageState} size="sm" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          <div>
            <div className="text-[10px] text-slate-500 uppercase">Statutory Articles / Clauses</div>
            <div className="text-slate-200 font-semibold mt-0.5">
              {inspectedMapping.cell.clauses}
            </div>
            <div className="text-[10px] text-slate-500 mt-1">
              OSCAL ID: {inspectedMapping.domain.oscalControlId}
            </div>
          </div>
          <div className="md:col-span-2">
            <div className="text-[10px] text-slate-500 uppercase">Control Traceability &amp; Evidence</div>
            <div className="text-slate-300 mt-0.5 leading-relaxed">
              {inspectedMapping.cell.rationale}
            </div>
            <div className="flex flex-wrap gap-2 mt-2">
              {inspectedMapping.domain.subControls.map((sc) => (
                <span
                  key={sc.id}
                  className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-300"
                >
                  {sc.id}: {sc.title} ({sc.status})
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
