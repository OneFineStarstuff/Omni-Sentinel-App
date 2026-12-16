import React, { useState, useMemo } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  FileCode2,
  Download,
  Filter,
  Search,
  CheckCircle2,
  XCircle,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  Code,
  Layers,
  Scale,
  RefreshCw,
  FileText
} from 'lucide-react';
import { jsPDF } from 'jspdf';

export interface OPAPolicyMapping {
  policyId: string;
  policyName: string;
  packagePath: string;
  regoRule: string;
  ruleSummary: string;
  frameworkId: string;
  frameworkName: string;
  statutoryArticle: string;
  enforcementMode: 'BLOCKING_ENFORCE' | 'AUDIT_LOG' | 'CIRCUIT_BREAKER' | 'WARN_THROTTLE';
  status: 'PASS' | 'WARN' | 'FAIL';
  evalLatencyMs: number;
  lastEvaluationUtc: string;
  regoSnippet: string;
}

export const OPA_FRAMEWORK_MAPPINGS: OPAPolicyMapping[] = [
  {
    policyId: 'OPA-EU-01',
    policyName: 'GPAI Systemic Risk Automated Mitigation',
    packagePath: 'omni_sentinel.eu_ai_act.systemic_risk',
    regoRule: 'deny_systemic_unbounded_compute',
    ruleSummary: 'Restricts training runs exceeding 10^25 FLOPs without real-time adverse incident reporting and red-team evaluation.',
    frameworkId: 'EU_AI_ACT',
    frameworkName: 'EU AI Act (Reg. 2024/1689)',
    statutoryArticle: 'Article 51 & 55 (Systemic Risks in GPAI)',
    enforcementMode: 'CIRCUIT_BREAKER',
    status: 'PASS',
    evalLatencyMs: 0.42,
    lastEvaluationUtc: '2026-10-15T02:30:15Z',
    regoSnippet: `package omni_sentinel.eu_ai_act.systemic_risk

default allow = true

deny_systemic_unbounded_compute if {
    input.training.cumulative_flops > 1e25
    not input.audit.red_teaming_complete
}`
  },
  {
    policyId: 'OPA-EU-02',
    policyName: 'High-Risk Technical Documentation & Logging',
    packagePath: 'omni_sentinel.eu_ai_act.logging',
    regoRule: 'require_immutable_event_logging',
    ruleSummary: 'Mandates automatic logging of events throughout system lifecycle and post-quantum WORM storage verification.',
    frameworkId: 'EU_AI_ACT',
    frameworkName: 'EU AI Act (Reg. 2024/1689)',
    statutoryArticle: 'Article 12 (Record-Keeping)',
    enforcementMode: 'BLOCKING_ENFORCE',
    status: 'PASS',
    evalLatencyMs: 0.38,
    lastEvaluationUtc: '2026-10-15T02:35:00Z',
    regoSnippet: `package omni_sentinel.eu_ai_act.logging

default allow = false

allow if {
    input.telemetry.pqc_signature_verified == true
    input.telemetry.worm_committed == true
}`
  },
  {
    policyId: 'OPA-NIST-01',
    policyName: 'AI RMF Generative Prompt Safety Boundary',
    packagePath: 'omni_sentinel.nist.prompt_safety',
    regoRule: 'block_indirect_prompt_injection',
    ruleSummary: 'Enforces dual-token boundary isolation to prevent recursive context hijack and prompt injection attacks.',
    frameworkId: 'NIST_AI_RMF',
    frameworkName: 'NIST AI 600-1 / AI RMF 1.0',
    statutoryArticle: 'MEASURE 2.11 & MANAGE 4.1',
    enforcementMode: 'BLOCKING_ENFORCE',
    status: 'PASS',
    evalLatencyMs: 0.55,
    lastEvaluationUtc: '2026-10-15T02:40:12Z',
    regoSnippet: `package omni_sentinel.nist.prompt_safety

default allow = true

allow = false if {
    input.prompt.adversarial_similarity > 0.82
    input.prompt.contains_system_delimiter == true
}`
  },
  {
    policyId: 'OPA-NIST-02',
    policyName: 'Continuous Model Representation Drift Bound',
    packagePath: 'omni_sentinel.nist.drift_monitor',
    regoRule: 'enforce_drift_velocity_cap',
    ruleSummary: 'Monitors embedding distribution shifts and throttles inference when delta drift exceeds statutory threshold (0.05).',
    frameworkId: 'NIST_AI_RMF',
    frameworkName: 'NIST AI 600-1 / AI RMF 1.0',
    statutoryArticle: 'MAP 1.5 & MEASURE 2.7',
    enforcementMode: 'WARN_THROTTLE',
    status: 'WARN',
    evalLatencyMs: 0.61,
    lastEvaluationUtc: '2026-10-15T02:42:00Z',
    regoSnippet: `package omni_sentinel.nist.drift_monitor

default throttle_required = false

throttle_required if {
    input.telemetry.delta_drift > 0.050
    input.telemetry.drift_velocity > 0.015
}`
  },
  {
    policyId: 'OPA-ISO-01',
    policyName: 'ISO 42001 AI Management System Access Control',
    packagePath: 'omni_sentinel.iso42001.access_control',
    regoRule: 'verify_stakeholder_role_entitlement',
    ruleSummary: 'Restricts model checkpoint retraining and hyperparameter modification to authenticated MLOps engineers.',
    frameworkId: 'ISO_42001',
    frameworkName: 'ISO/IEC 42001:2023 (AIMS)',
    statutoryArticle: 'Annex A.9 (AI System Life Cycle Controls)',
    enforcementMode: 'BLOCKING_ENFORCE',
    status: 'PASS',
    evalLatencyMs: 0.29,
    lastEvaluationUtc: '2026-10-15T02:44:00Z',
    regoSnippet: `package omni_sentinel.iso42001.access_control

default allow = false

allow if {
    input.user.role in ["CHIEF_RISK_OFFICER", "LEAD_MLOPS_ENGINEER"]
    input.action in ["DEPLOY_CHECKPOINT", "ROLLBACK_CHECKPOINT"]
}`
  },
  {
    policyId: 'OPA-DORA-01',
    policyName: 'DORA Operational ICT Resilience & TEE Failover',
    packagePath: 'omni_sentinel.dora.ict_resilience',
    regoRule: 'check_tee_attestation_density',
    ruleSummary: 'Verifies that confidential compute nodes maintain valid hardware TPM attestation quotes and PCR golden hashes.',
    frameworkId: 'DORA',
    frameworkName: 'DORA (Regulation 2022/2554)',
    statutoryArticle: 'Article 28 (ICT Third-Party Risk)',
    enforcementMode: 'CIRCUIT_BREAKER',
    status: 'WARN',
    evalLatencyMs: 0.72,
    lastEvaluationUtc: '2026-10-15T02:45:10Z',
    regoSnippet: `package omni_sentinel.dora.ict_resilience

default healthy = false

healthy if {
    input.tee.attestation_density >= 99.50
    input.tee.pcr_match == true
}`
  },
  {
    policyId: 'OPA-MAS-01',
    policyName: 'MAS FEAT Algorithmic Fairness & Parity Guard',
    packagePath: 'omni_sentinel.mas_feat.fairness',
    regoRule: 'enforce_disparate_impact_floor',
    ruleSummary: 'Rejects underwriting scoring outputs where demographic disparate impact drops below the statutory 0.80 minimum floor.',
    frameworkId: 'MAS_FEAT',
    frameworkName: 'Singapore MAS FEAT / Veritas',
    statutoryArticle: 'Fairness Principles (F1-F4)',
    enforcementMode: 'BLOCKING_ENFORCE',
    status: 'PASS',
    evalLatencyMs: 0.48,
    lastEvaluationUtc: '2026-10-15T02:45:30Z',
    regoSnippet: `package omni_sentinel.mas_feat.fairness

default score_approved = false

score_approved if {
    input.fairness.disparate_impact_ratio >= 0.80
    input.fairness.sample_size_adequate == true
}`
  },
  {
    policyId: 'OPA-SR11-01',
    policyName: 'Federal Reserve SR 11-7 / SR 26-2 Model Validation',
    packagePath: 'omni_sentinel.sr11_7.validation',
    regoRule: 'require_independent_benchmark_challenger',
    ruleSummary: 'Enforces challenger model comparison before approving tier-1 automated decision algorithm checkpoint updates.',
    frameworkId: 'FED_SR_11_7',
    frameworkName: 'Federal Reserve SR 11-7 / SR 26-2',
    statutoryArticle: 'Core MRM Validation Guidance',
    enforcementMode: 'BLOCKING_ENFORCE',
    status: 'PASS',
    evalLatencyMs: 0.52,
    lastEvaluationUtc: '2026-10-15T02:46:00Z',
    regoSnippet: `package omni_sentinel.sr11_7.validation

default approved = false

approved if {
    input.validation.challenger_tested == true
    input.validation.independent_signoff == true
}`
  }
];

export const ComplianceMatrix: React.FC = () => {
  const [selectedFramework, setSelectedFramework] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedPolicyId, setExpandedPolicyId] = useState<string | null>(null);

  const frameworksList = useMemo(() => {
    const set = new Set(OPA_FRAMEWORK_MAPPINGS.map((m) => m.frameworkName));
    return ['ALL', ...Array.from(set)];
  }, []);

  const filteredMappings = useMemo(() => {
    return OPA_FRAMEWORK_MAPPINGS.filter((m) => {
      const matchFramework = selectedFramework === 'ALL' || m.frameworkName === selectedFramework;
      const matchStatus = selectedStatus === 'ALL' || m.status === selectedStatus;
      const matchSearch =
        searchQuery === '' ||
        m.policyName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.packagePath.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.statutoryArticle.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.ruleSummary.toLowerCase().includes(searchQuery.toLowerCase());
      return matchFramework && matchStatus && matchSearch;
    });
  }, [selectedFramework, selectedStatus, searchQuery]);

  // Export JSON functionality
  const exportJSON = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(filteredMappings, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `opa_compliance_matrix_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Export PDF functionality
  const exportPDF = () => {
    const doc = new jsPDF();
    const timestamp = new Date().toISOString();

    // Top Header Banner
    doc.setFillColor(15, 23, 42); // slate-900
    doc.rect(0, 0, 210, 30, 'F');
    doc.setFontSize(15);
    doc.setTextColor(34, 211, 238); // cyan-400
    doc.text('OMNI-SENTINEL: OPA REGO COMPLIANCE MATRIX', 14, 14);

    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184); // slate-400
    doc.text(`REGULATORY AUDIT CROSSWALK | EXPORTED (UTC): ${timestamp}`, 14, 22);

    let y = 40;
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(`Active OPA Policy to Regulatory Framework Mappings (${filteredMappings.length} Active)`, 14, y);
    doc.setDrawColor(203, 213, 225);
    doc.line(14, y + 2, 196, y + 2);
    y += 10;

    filteredMappings.forEach((item, index) => {
      if (y > 270) {
        doc.addPage();
        y = 20;
      }

      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text(`${index + 1}. [${item.status}] ${item.policyName} (${item.policyId})`, 14, y);

      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(`Framework: ${item.frameworkName} | Article: ${item.statutoryArticle}`, 16, y + 5);
      doc.text(`Package: ${item.packagePath} | Mode: ${item.enforcementMode} | Latency: ${item.evalLatencyMs}ms`, 16, y + 9);
      doc.text(`Summary: ${item.ruleSummary.slice(0, 110)}...`, 16, y + 13);

      y += 18;
    });

    doc.save(`opa_compliance_matrix_dossier_${Date.now()}.pdf`);
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-5">
      {/* Top Controls & Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Scale className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-semibold text-slate-100 font-mono tracking-wide">
              OPA REGO TO GLOBAL FRAMEWORK COMPLIANCE MATRIX
            </h2>
          </div>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Real-time policy-as-code mapping across EU AI Act, NIST AI RMF, ISO 42001, DORA, and statutory standards.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={exportJSON}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-mono transition-colors"
            title="Export matrix in machine-readable JSON format"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            JSON EXPORT
          </button>
          <button
            onClick={exportPDF}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white border border-cyan-400 text-xs font-mono font-bold transition-colors shadow-sm"
            title="Export audit-ready PDF report with timestamps"
          >
            <FileText className="w-3.5 h-3.5" />
            AUDIT PDF EXPORT
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Search Input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search policy, framework, article..."
            className="w-full bg-slate-950 border border-slate-800 rounded px-8 py-1.5 text-xs font-mono text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>

        {/* Framework Filter */}
        <div>
          <select
            value={selectedFramework}
            onChange={(e) => setSelectedFramework(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            {frameworksList.map((fw) => (
              <option key={fw} value={fw}>
                Framework: {fw}
              </option>
            ))}
          </select>
        </div>

        {/* Status Filter */}
        <div>
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            <option value="ALL">Status: All Statuses</option>
            <option value="PASS">Status: PASS Only</option>
            <option value="WARN">Status: WARN Only</option>
            <option value="FAIL">Status: FAIL Only</option>
          </select>
        </div>
      </div>

      {/* Mappings Table */}
      <div className="overflow-x-auto border border-slate-800 rounded-lg">
        <table className="w-full text-left font-mono text-xs">
          <thead className="bg-slate-950/80 text-slate-400 border-b border-slate-800 uppercase text-[10px] tracking-wider">
            <tr>
              <th className="py-2.5 px-3">Policy & Package</th>
              <th className="py-2.5 px-3">Regulatory Framework</th>
              <th className="py-2.5 px-3">Statutory Article</th>
              <th className="py-2.5 px-3">Enforcement Mode</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Latency</th>
              <th className="py-2.5 px-3 text-center">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {filteredMappings.map((item) => {
              const isExpanded = expandedPolicyId === item.policyId;
              return (
                <React.Fragment key={item.policyId}>
                  <tr className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-200">{item.policyName}</div>
                      <div className="text-[10px] text-slate-500 font-mono">{item.packagePath}</div>
                    </td>
                    <td className="py-2.5 px-3 text-cyan-300">{item.frameworkName}</td>
                    <td className="py-2.5 px-3 text-slate-300 font-mono text-[11px]">{item.statutoryArticle}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded text-[10px] bg-slate-800 border border-slate-700 text-slate-300">
                        {item.enforcementMode}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      {item.status === 'PASS' && (
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-bold text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> PASS
                        </span>
                      )}
                      {item.status === 'WARN' && (
                        <span className="inline-flex items-center gap-1 text-amber-400 font-bold text-[11px]">
                          <AlertTriangle className="w-3.5 h-3.5" /> WARN
                        </span>
                      )}
                      {item.status === 'FAIL' && (
                        <span className="inline-flex items-center gap-1 text-rose-400 font-bold text-[11px]">
                          <XCircle className="w-3.5 h-3.5" /> FAIL
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-400">{item.evalLatencyMs}ms</td>
                    <td className="py-2.5 px-3 text-center">
                      <button
                        onClick={() => setExpandedPolicyId(isExpanded ? null : item.policyId)}
                        className="p-1 rounded hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition-colors"
                        title="View Rego snippet"
                      >
                        {isExpanded ? <ChevronDown className="w-4 h-4 text-cyan-400" /> : <ChevronRight className="w-4 h-4" />}
                      </button>
                    </td>
                  </tr>

                  {/* Expanded Rego Details Row */}
                  {isExpanded && (
                    <tr className="bg-slate-950/70 border-b border-slate-800">
                      <td colSpan={7} className="p-4 space-y-3">
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center text-xs text-slate-400">
                          <div>
                            <strong>Summary:</strong> {item.ruleSummary}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            Last Evaluated: {item.lastEvaluationUtc}
                          </div>
                        </div>

                        <div>
                          <div className="text-[11px] font-semibold text-slate-300 mb-1 flex items-center gap-1.5 font-mono">
                            <Code className="w-3.5 h-3.5 text-cyan-400" />
                            Rego Policy Definition ({item.regoRule})
                          </div>
                          <pre className="p-3 rounded bg-slate-900 border border-slate-800 text-[11px] text-emerald-300 font-mono overflow-x-auto">
                            {item.regoSnippet}
                          </pre>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Summary Footer Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-slate-400 pt-2 border-t border-slate-800">
        <div>
          Showing <strong className="text-slate-200">{filteredMappings.length}</strong> of{' '}
          <strong className="text-slate-200">{OPA_FRAMEWORK_MAPPINGS.length}</strong> active mapped policies
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 text-emerald-400">
            <CheckCircle2 className="w-3 h-3" /> 6 Passing
          </span>
          <span className="flex items-center gap-1 text-amber-400">
            <AlertTriangle className="w-3 h-3" /> 2 Warning
          </span>
          <span className="flex items-center gap-1 text-cyan-400">
            <ShieldCheck className="w-3 h-3" /> 100% Policy-to-Code Traceability
          </span>
        </div>
      </div>
    </div>
  );
};

export default ComplianceMatrix;
