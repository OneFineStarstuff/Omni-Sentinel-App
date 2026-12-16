import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Scale, AlertCircle, CheckCircle2, Search, FileWarning } from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';

interface EuAiActDomainRow {
  articleRef: string;
  obligationTitle: string;
  statutoryDate: string;
  gienDomains: string[];
  existingEvidence: string;
  evidenceGap: string | null;
  gapSeverity: 'NONE' | 'MEDIUM' | 'HIGH';
  remediationOwner: string;
}

const EU_AI_ACT_MATRIX: EuAiActDomainRow[] = [
  {
    articleRef: 'Article 9',
    obligationTitle: 'Continuous Risk Management System',
    statutoryDate: '2 Aug 2026 (In Force)',
    gienDomains: ['CD-01', 'CD-02', 'CD-09'],
    existingEvidence: 'SystemicRiskTelemetry, GSRIPredictiveModel, SDT Panels 13–15, AGI/ASI Risk Framework.',
    evidenceGap: null,
    gapSeverity: 'NONE',
    remediationOwner: 'Chief Risk Officer',
  },
  {
    articleRef: 'Article 10',
    obligationTitle: 'Data & Data Governance (Provenance & Bias)',
    statutoryDate: '2 Aug 2026 (In Force)',
    gienDomains: ['CD-04', 'CD-07'],
    existingEvidence: 'RAGDataAudit, RAGStressTest, zkML Halo2 demographic parity circuit (>= 0.84 ratio).',
    evidenceGap: 'Bind RAG corpus hash manifests directly into CI merge artifacts for automated dataset lineage diffing.',
    gapSeverity: 'MEDIUM',
    remediationOwner: 'Chief AI Governance Officer',
  },
  {
    articleRef: 'Article 11 & Annex IV',
    obligationTitle: 'Technical Documentation & Model Cards',
    statutoryDate: '2 Aug 2026 (In Force)',
    gienDomains: ['CD-01', 'CD-10'],
    existingEvidence: 'OSCALValidationTool (local Ajv Draft-07) + OSCAL 1.1.2 SSP (466/472 controls).',
    evidenceGap: '6 OSCAL SSP control statements require automated Annex IV §2(d) architecture delta generation in CI.',
    gapSeverity: 'HIGH',
    remediationOwner: 'Head of DevSecOps',
  },
  {
    articleRef: 'Article 12',
    obligationTitle: 'Automatic Event Recording & Immutable Logging',
    statutoryDate: '2 Aug 2026 (In Force)',
    gienDomains: ['CD-08'],
    existingEvidence: 'pqc_worm_logger.py + PQCLedger (NIST FIPS 204/205 + S3 Object Lock COMPLIANCE 10Y).',
    evidenceGap: 'pqc_worm_logger_monitor.py flagged overdue batch gap (8268.7m > 30m SLA); 15m scheduler missing.',
    gapSeverity: 'HIGH',
    remediationOwner: 'Platform Reliability Lead',
  },
  {
    articleRef: 'Article 14',
    obligationTitle: 'Human Oversight & Emergency Stop (SCRAM)',
    statutoryDate: '2 Aug 2026 (In Force)',
    gienDomains: ['CD-03', 'CD-09'],
    existingEvidence: 'ExecutiveSummary Kill-Switch, VoiceCommander, EAIP depth <= 3 & 5-of-7 quorum interlocks.',
    evidenceGap: null,
    gapSeverity: 'NONE',
    remediationOwner: 'Supervisory Watchstander Lead',
  },
  {
    articleRef: 'Article 15',
    obligationTitle: 'Accuracy, Robustness & Cybersecurity',
    statutoryDate: '2 Aug 2026 (In Force)',
    gienDomains: ['CD-05', 'CD-06'],
    existingEvidence: 'tee_tpm_attestation_monitor.py (7/7 PCR_MATCH=TRUE), 48-node RTEE, OPA Gatekeeper.',
    evidenceGap: 'Complete final 13% edge rollout of liboqs-gien-v3.1.2-ct (GIEN-ZTAI-02) in Region-4.',
    gapSeverity: 'MEDIUM',
    remediationOwner: 'Principal Cryptography Architect',
  },
  {
    articleRef: 'Article 17 & Art. 55',
    obligationTitle: 'Quality Management System & GPAI Systemic Risk',
    statutoryDate: '2 Aug 2025 / 2 Aug 2026',
    gienDomains: ['CD-02', 'CD-10'],
    existingEvidence: 'CITrustBackbone matrix, policy/eu_dora_ai_act.rego, adversarial SDT Drills.',
    evidenceGap: 'Activate automated GitHub Actions PR workflow (.github/workflows/sentinel-ci-trust-backbone.yml) on protected main.',
    gapSeverity: 'HIGH',
    remediationOwner: 'Head of DevSecOps',
  },
];

export const EUAIACTComplianceMapping: React.FC = () => {
  const [onlyGaps, setOnlyGaps] = useState(false);
  const [query, setQuery] = useState('');

  const filtered = EU_AI_ACT_MATRIX.filter((row) => {
    const matchesGap = !onlyGaps || row.evidenceGap !== null;
    const q = query.trim().toLowerCase();
    const matchesQ =
      !q ||
      row.articleRef.toLowerCase().includes(q) ||
      row.obligationTitle.toLowerCase().includes(q) ||
      row.gienDomains.some((d) => d.toLowerCase().includes(q)) ||
      (row.evidenceGap || '').toLowerCase().includes(q);
    return matchesGap && matchesQ;
  });

  const gapCount = EU_AI_ACT_MATRIX.filter((r) => r.evidenceGap !== null).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      data-testid="eu-ai-act-compliance-mapping"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Scale className="w-4 h-4 text-indigo-400" />
            <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-indigo-300">
              EU AI Act (Reg. 2024/1689) High-Risk Obligations &amp; Missing Evidence Gap Matrix
            </h2>
            <StatusBadge
              status={gapCount > 0 ? 'WARNING' : 'COMPLIANT'}
              text={`${gapCount} EVIDENCE GAPS FLAGGED`}
              size="sm"
            />
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Cross-references GIEN Control Domains CD-01 through CD-10 against EU AI Act Chapter III High-Risk &amp; Chapter V GPAI obligations, spotlighting auditable remediation gaps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1">
            <Search className="w-3.5 h-3.5 text-slate-400 mr-1.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter article, domain, gap..."
              className="bg-transparent text-slate-100 focus:outline-none text-xs w-44"
            />
          </div>
          <button
            type="button"
            data-testid="toggle-only-gaps-btn"
            onClick={() => setOnlyGaps((prev) => !prev)}
            className={`px-3 py-1.5 rounded-lg border text-[11px] font-bold transition-colors flex items-center gap-1.5 ${
              onlyGaps
                ? 'bg-amber-950/80 text-amber-300 border-amber-500'
                : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
          >
            <FileWarning className="w-3.5 h-3.5" />
            {onlyGaps ? 'Showing Evidence Gaps Only' : `Highlight Gaps (${gapCount})`}
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left font-mono text-xs text-slate-300">
          <thead className="bg-slate-950 text-[10px] uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">EU AI Act Obligation</th>
              <th className="px-4 py-3">GIEN Domains</th>
              <th className="px-4 py-3">Verified Code &amp; Telemetry Evidence</th>
              <th className="px-4 py-3">Missing Evidence Gap</th>
              <th className="px-4 py-3">Severity / Owner</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {filtered.map((row) => (
              <tr key={row.articleRef} className="hover:bg-slate-800/40 align-top">
                <td className="px-4 py-3">
                  <div className="font-bold text-indigo-300">{row.articleRef}</div>
                  <div className="text-slate-100 font-semibold mt-0.5">{row.obligationTitle}</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">{row.statutoryDate}</div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {row.gienDomains.map((dom) => (
                      <span
                        key={dom}
                        className="px-1.5 py-0.5 rounded bg-cyan-950/70 text-cyan-300 border border-cyan-800/70 text-[10px]"
                      >
                        {dom}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3 text-[11px] text-slate-300 max-w-xs">
                  {row.existingEvidence}
                </td>
                <td className="px-4 py-3 text-[11px] max-w-xs">
                  {row.evidenceGap ? (
                    <div className="flex items-start gap-1.5 text-amber-300">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{row.evidenceGap}</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Complete — Zero Evidence Gaps</span>
                    </div>
                  )}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge
                    status={
                      row.gapSeverity === 'HIGH'
                        ? 'CRITICAL'
                        : row.gapSeverity === 'MEDIUM'
                        ? 'WARNING'
                        : 'VERIFIED'
                    }
                    text={row.gapSeverity === 'NONE' ? 'SATISFIED' : `${row.gapSeverity} GAP`}
                    size="sm"
                  />
                  <div className="text-[10px] text-slate-400 mt-1">{row.remediationOwner}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </motion.div>
  );
};
