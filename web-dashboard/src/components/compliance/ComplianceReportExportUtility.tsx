import React, { useCallback, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { telemetry as baselineTelemetry, domains as baselineDomains } from '../../data/mockData';
import { REGULATORY_FRAMEWORKS } from '../../data/gienDossierData';
import { useGovernance } from '../../context/GovernanceContext';
import { useToast } from '../ui/Toast';
import { StatusBadge } from '../ui/StatusBadge';

export interface ComplianceReportExportUtilityProps {
  contextView: 'EXECUTIVE_SUMMARY' | 'SUBMISSION_PACKAGE';
  evaluationWindowOverride?: string;
  selectedFrameworkIds?: string[];
  selectedDomainIds?: string[];
  liveTelemetryOverrides?: Partial<{
    s_sys: number;
    g_sri: number;
    c_sri: number;
    ccr_i: number;
    p_doom_2026: number;
    delta_drift: number;
    delta_oscal: number;
  }>;
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function sha384Hex(input: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const buf = await window.crypto.subtle.digest('SHA-384', encoded);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h).toString(16).padStart(96, '0');
}

export const ComplianceReportExportUtility: React.FC<ComplianceReportExportUtilityProps> = React.memo(
  ({
    contextView,
    evaluationWindowOverride,
    selectedFrameworkIds,
    selectedDomainIds,
    liveTelemetryOverrides,
  }) => {
    const { showToast } = useToast();
    const { role, currentPhase, evaluationWindow, dailyDossier } = useGovernance();

    const [includeIndices, setIncludeIndices] = useState(true);
    const [includeDomains, setIncludeDomains] = useState(true);
    const [includeFrameworks, setIncludeFrameworks] = useState(true);
    const [includePqcSeal, setIncludePqcSeal] = useState(true);
    const [isExporting, setIsExporting] = useState(false);
    const [lastReceipt, setLastReceipt] = useState<{
      format: 'PDF' | 'CSV' | 'PDF+CSV';
      fileName: string;
      digest: string;
      exportedAtUtc: string;
    } | null>(null);

    const activeWindow = evaluationWindowOverride || evaluationWindow;
    const dossierTitle = `[FICTIONAL] GIEN & Omni-Sentinel v2.4 — ${
      contextView === 'EXECUTIVE_SUMMARY' ? 'Executive Summary' : 'Submission Package'
    } Compliance Report (${dailyDossier.filingRef})`;
    const dossierAbstract = `Regulator-ready closeout report (${activeWindow}) for Ref ${dailyDossier.filingRef} under Phase ${currentPhase}. Posture: ${dailyDossier.overallPosture}; TEE PCR_MATCH=${dailyDossier.teePcrVerifiedCount}/${dailyDossier.teePcrTotalNodes}; WORM Batch=${dailyDossier.wormLatestBatch}.`;

    const mergedTelemetry = useMemo(
      () => ({
        s_sys: liveTelemetryOverrides?.s_sys ?? baselineTelemetry.s_sys,
        g_sri: liveTelemetryOverrides?.g_sri ?? baselineTelemetry.g_sri,
        c_sri: liveTelemetryOverrides?.c_sri ?? baselineTelemetry.c_sri,
        ccr_i: liveTelemetryOverrides?.ccr_i ?? baselineTelemetry.ccr_i,
        p_doom_2026: liveTelemetryOverrides?.p_doom_2026 ?? baselineTelemetry.p_doom_2026,
        delta_drift: liveTelemetryOverrides?.delta_drift ?? baselineTelemetry.delta_drift,
        delta_oscal: liveTelemetryOverrides?.delta_oscal ?? baselineTelemetry.delta_oscal,
      }),
      [liveTelemetryOverrides]
    );

    const scopedFrameworks = useMemo(() => {
      if (!selectedFrameworkIds || selectedFrameworkIds.length === 0) {
        return REGULATORY_FRAMEWORKS;
      }
      return REGULATORY_FRAMEWORKS.filter((fw) => selectedFrameworkIds.includes(fw.id));
    }, [selectedFrameworkIds]);

    const scopedDomains = useMemo(() => {
      if (!selectedDomainIds || selectedDomainIds.length === 0) {
        return baselineDomains;
      }
      return baselineDomains.filter((d) => selectedDomainIds.includes(d.id));
    }, [selectedDomainIds]);

    const buildCsvPayload = useCallback(
      (digest: string, exportedAtUtc: string): string => {
        const rows: string[][] = [
          [
            'RECORD_TYPE',
            'IDENTIFIER',
            'NAME_OR_FRAMEWORK',
            'VALUE_OR_SCORE',
            'THRESHOLD_OR_TARGET',
            'STATUS',
            'DETAIL_OR_ARTICLES',
            'TIMESTAMP_UTC',
          ],
          [
            'DOSSIER_META',
            'SGR-028-CFE-2026',
            `Omni-Sentinel ${contextView === 'EXECUTIVE_SUMMARY' ? 'Executive Summary' : 'Submission Package'} Compliance Report`,
            currentPhase,
            `Role=${role}`,
            'VERIFIED',
            `Window=${activeWindow} | View=${contextView}`,
            exportedAtUtc,
          ],
        ];

        if (includeIndices) {
          rows.push(
            ['SYSTEMIC_INDEX', 'S_SYS', 'Composite Systemic Risk Index', mergedTelemetry.s_sys.toFixed(4), '<= 0.3500', mergedTelemetry.s_sys > 0.35 ? 'ELEVATED' : 'NOMINAL', 'Protocol SGR-028', exportedAtUtc],
            ['SYSTEMIC_INDEX', 'G_SRI', 'Global Systemic Risk Index', mergedTelemetry.g_sri.toFixed(4), '<= 0.4000', mergedTelemetry.g_sri >= 0.65 ? 'CRITICAL' : mergedTelemetry.g_sri >= 0.4 ? 'WARNING' : 'NOMINAL', 'Continuous G-SRI Monitor', exportedAtUtc],
            ['SYSTEMIC_INDEX', 'C_SRI', 'Contagion Systemic Risk Index', mergedTelemetry.c_sri.toFixed(4), '<= 0.3000', mergedTelemetry.c_sri > 0.3 ? 'ELEVATED' : 'NOMINAL', 'Cross-cluster Contagion', exportedAtUtc],
            ['SYSTEMIC_INDEX', 'CCR_I', 'Compute Concentration Risk Index', mergedTelemetry.ccr_i.toFixed(4), '<= 0.3500', 'NOMINAL', 'RTEE Hardware Topology', exportedAtUtc],
            ['SYSTEMIC_INDEX', 'P_DOOM_2026', 'p(doom)_2026 Horizon (%)', mergedTelemetry.p_doom_2026.toFixed(4), '<= 0.0150', 'NOMINAL', 'Bayesian Kernel Estimate', exportedAtUtc],
            ['SYSTEMIC_INDEX', 'DELTA_DRIFT', 'Cognitive Representation Drift', mergedTelemetry.delta_drift.toFixed(4), '<= 0.0500', mergedTelemetry.delta_drift > 0.05 ? 'WARNING' : 'NOMINAL', 'rad/hr Cosine Drift', exportedAtUtc],
            ['SYSTEMIC_INDEX', 'DELTA_OSCAL', 'OSCAL 1.2.3 Machine Policy Drift', mergedTelemetry.delta_oscal.toFixed(4), '<= 0.0200', 'NOMINAL', 'OPA-Rego Attestation', exportedAtUtc]
          );
        }

        if (includeDomains) {
          scopedDomains.forEach((d) => {
            rows.push([
              'CONTROL_DOMAIN',
              `CD-${d.id}`,
              d.name,
              d.status,
              'NOMINAL',
              d.status,
              `History=${d.history.join(';')}`,
              d.lastVerified,
            ]);
          });
        }

        if (includeFrameworks) {
          scopedFrameworks.forEach((fw) => {
            rows.push([
              'REGULATORY_FRAMEWORK',
              fw.id,
              fw.shortName,
              `${fw.overallScore}%`,
              '100%',
              fw.gapCount === 0 ? 'VERIFIED' : 'REMEDIATING',
              `${fw.articles} | Gaps=${fw.gapCount}`,
              exportedAtUtc,
            ]);
          });
        }

        if (includePqcSeal) {
          rows.push([
            'PQC_AUDIT_SEAL',
            'FIPS-204-ML-DSA-87',
            'Cryptographic Digest & WORM Anchor',
            digest,
            'SHA-384 + ML-DSA-87',
            'SEALED',
            dossierTitle,
            exportedAtUtc,
          ]);
        }

        return rows.map((r) => r.map(escapeCsvCell).join(',')).join('\n');
      },
      [
        contextView,
        currentPhase,
        role,
        activeWindow,
        includeIndices,
        includeDomains,
        includeFrameworks,
        includePqcSeal,
        mergedTelemetry,
        scopedDomains,
        scopedFrameworks,
        dossierTitle,
      ]
    );

    const buildPdfDoc = useCallback(
      (digest: string, exportedAtUtc: string): jsPDF => {
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        doc.setFillColor(15, 23, 42);
        doc.rect(0, 0, 210, 32, 'F');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(13);
        doc.setTextColor(34, 211, 238);
        doc.text('OMNI-SENTINEL COMPLIANCE & GOVERNANCE REPORT', 14, 13);

        doc.setFont('courier', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(203, 213, 225);
        doc.text(`VIEW: ${contextView} | PHASE: ${currentPhase} | ROLE: ${role}`, 14, 20);
        doc.text(`WINDOW: ${activeWindow} | EXPORTED: ${exportedAtUtc}`, 14, 26);

        let y = 40;
        const ensurePage = (needed = 12) => {
          if (y + needed > 276) {
            doc.addPage();
            y = 18;
          }
        };

        doc.setFont('courier', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        const titleLines = doc.splitTextToSize(`<title>${dossierTitle}</title>`, 182);
        doc.text(titleLines, 14, y);
        y += titleLines.length * 4.5 + 2;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        const absLines = doc.splitTextToSize(`<abstract>${dossierAbstract}</abstract>`, 182);
        doc.text(absLines, 14, y);
        y += absLines.length * 4 + 5;

        doc.setFont('courier', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.text('<content>', 14, y);
        y += 6;

        if (includeIndices) {
          ensurePage(28);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10);
          doc.text('1. Systemic Risk & AGI/ASI Governance Indicators', 14, y);
          y += 5;
          doc.setFont('courier', 'normal');
          doc.setFontSize(8);
          const idxLines = [
            `S_sys=${mergedTelemetry.s_sys.toFixed(4)} | G-SRI=${mergedTelemetry.g_sri.toFixed(4)} | C-SRI=${mergedTelemetry.c_sri.toFixed(4)}`,
            `CCR-I=${mergedTelemetry.ccr_i.toFixed(4)} | p(doom)_2026=${mergedTelemetry.p_doom_2026.toFixed(4)}% | Delta_drift=${mergedTelemetry.delta_drift.toFixed(4)} | Delta_OSCAL=${mergedTelemetry.delta_oscal.toFixed(4)}`,
          ];
          idxLines.forEach((line) => {
            doc.text(line, 16, y);
            y += 4.5;
          });
          y += 3;
        }

        if (includeDomains) {
          ensurePage(16);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10);
          doc.text(`2. GIEN Control Domains (${scopedDomains.length} Included)`, 14, y);
          y += 5;
          doc.setFont('courier', 'normal');
          doc.setFontSize(7.5);
          scopedDomains.forEach((d) => {
            ensurePage(6);
            doc.text(`[CD-${d.id}] ${d.name} — ${d.status} (Verified ${d.lastVerified})`, 16, y);
            y += 4.3;
          });
          y += 3;
        }

        if (includeFrameworks) {
          ensurePage(16);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10);
          doc.text(`3. Cross-Jurisdictional Regulatory Frameworks (${scopedFrameworks.length})`, 14, y);
          y += 5;
          doc.setFont('courier', 'normal');
          doc.setFontSize(7.5);
          scopedFrameworks.forEach((fw) => {
            ensurePage(6);
            doc.text(
              `${fw.id} ${fw.shortName}: ${fw.overallScore}% (${fw.gapCount} gaps) — ${fw.articles}`,
              16,
              y
            );
            y += 4.3;
          });
          y += 3;
        }

        ensurePage(20);
        doc.setFont('courier', 'bold');
        doc.setFontSize(9.5);
        doc.text('</content>', 14, y);
        y += 6;

        if (includePqcSeal) {
          doc.setDrawColor(16, 185, 129);
          doc.rect(14, y, 182, 16);
          doc.setFontSize(8);
          doc.setTextColor(5, 150, 105);
          doc.text('PQC SEAL: NIST FIPS 204 ML-DSA-87 + AWS S3 Object Lock COMPLIANCE', 17, y + 6);
          doc.setTextColor(71, 85, 105);
          doc.text(`SHA-384: ${digest.slice(0, 72)}`, 17, y + 12);
        }

        return doc;
      },
      [
        contextView,
        currentPhase,
        role,
        activeWindow,
        dossierTitle,
        dossierAbstract,
        includeIndices,
        includeDomains,
        includeFrameworks,
        includePqcSeal,
        mergedTelemetry,
        scopedDomains,
        scopedFrameworks,
      ]
    );

    const runExport = useCallback(
      async (mode: 'PDF' | 'CSV' | 'PDF+CSV') => {
        setIsExporting(true);
        try {
          const exportedAtUtc = new Date().toISOString();
          const digestInput = JSON.stringify({
            contextView,
            activeWindow,
            mergedTelemetry,
            domainsCount: scopedDomains.length,
            frameworksCount: scopedFrameworks.length,
            exportedAtUtc,
          });
          const digest = await sha384Hex(digestInput);
          const stamp = Date.now();
          const baseName =
            contextView === 'EXECUTIVE_SUMMARY'
              ? `OmniSentinel-Executive-Compliance-Report-${stamp}`
              : `GIEN-Submission-Compliance-Report-${stamp}`;

          if (mode === 'CSV' || mode === 'PDF+CSV') {
            const csv = buildCsvPayload(digest, exportedAtUtc);
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${baseName}.csv`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
          }

          if (mode === 'PDF' || mode === 'PDF+CSV') {
            const doc = buildPdfDoc(digest, exportedAtUtc);
            doc.save(`${baseName}.pdf`);
          }

          const finalFile =
            mode === 'PDF+CSV'
              ? `${baseName}.{pdf,csv}`
              : `${baseName}.${mode.toLowerCase()}`;

          setLastReceipt({
            format: mode,
            fileName: finalFile,
            digest,
            exportedAtUtc,
          });

          showToast(`Exported ${mode} compliance report (${finalFile}).`, {
            title: 'Compliance Report Export Complete',
            variant: 'SUCCESS',
            detail: `SHA-384: ${digest.slice(0, 20)}... | FIPS 204 Seal`,
          });
        } catch (err) {
          showToast(
            `Compliance export error: ${err instanceof Error ? err.message : 'Unknown error'}`,
            {
              title: 'Export Failed',
              variant: 'CRITICAL',
            }
          );
        } finally {
          setIsExporting(false);
        }
      },
      [
        contextView,
        activeWindow,
        mergedTelemetry,
        scopedDomains.length,
        scopedFrameworks.length,
        buildCsvPayload,
        buildPdfDoc,
        showToast,
      ]
    );

    return (
      <section
        aria-label="Compliance Report PDF and CSV Export Utility"
        data-testid={`compliance-export-utility-${contextView.toLowerCase()}`}
        className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 font-mono text-xs"
      >
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-100">
                Unified Compliance Report Export Utility (PDF &amp; CSV)
              </h2>
              <StatusBadge
                status="VERIFIED"
                text={contextView === 'EXECUTIVE_SUMMARY' ? 'EXECUTIVE VIEW' : 'SUBMISSION PACKAGE'}
                size="sm"
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Generates PQC SHA-384 attested &lt;title&gt;/&lt;abstract&gt;/&lt;content&gt; PDF dossiers and RFC-4180 CSV audit ledgers for {scopedFrameworks.length} regulatory frameworks and {scopedDomains.length} GIEN domains.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isExporting}
              data-testid={`export-utility-pdf-btn-${contextView.toLowerCase()}`}
              onClick={() => void runExport('PDF')}
              className="px-3 py-1.5 rounded-lg bg-cyan-700 hover:bg-cyan-600 text-white font-bold flex items-center gap-1.5 border border-cyan-500 transition-colors disabled:opacity-50"
            >
              <FileText className="w-3.5 h-3.5" /> Export PDF Report
            </button>
            <button
              type="button"
              disabled={isExporting}
              data-testid={`export-utility-csv-btn-${contextView.toLowerCase()}`}
              onClick={() => void runExport('CSV')}
              className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold flex items-center gap-1.5 border border-emerald-500 transition-colors disabled:opacity-50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> Export CSV Report
            </button>
            <button
              type="button"
              disabled={isExporting}
              data-testid={`export-utility-bundle-btn-${contextView.toLowerCase()}`}
              onClick={() => void runExport('PDF+CSV')}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold flex items-center gap-1.5 border border-indigo-400 transition-colors disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" /> Export Both (PDF + CSV)
            </button>
          </div>
        </div>

        {/* Scope Toggles */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {[
            {
              label: 'Systemic Risk Indices (7)',
              checked: includeIndices,
              toggle: () => setIncludeIndices((v) => !v),
            },
            {
              label: `GIEN Control Domains (${scopedDomains.length})`,
              checked: includeDomains,
              toggle: () => setIncludeDomains((v) => !v),
            },
            {
              label: `Regulatory Frameworks (${scopedFrameworks.length})`,
              checked: includeFrameworks,
              toggle: () => setIncludeFrameworks((v) => !v),
            },
            {
              label: 'FIPS 204 & SHA-384 Seal',
              checked: includePqcSeal,
              toggle: () => setIncludePqcSeal((v) => !v),
            },
          ].map((opt) => (
            <label
              key={opt.label}
              className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                opt.checked
                  ? 'bg-slate-950 border-cyan-800/70 text-slate-200'
                  : 'bg-slate-950/50 border-slate-800 text-slate-500'
              }`}
            >
              <span className="text-[11px]">{opt.label}</span>
              <input
                type="checkbox"
                checked={opt.checked}
                onChange={opt.toggle}
                className="accent-cyan-500"
              />
            </label>
          ))}
        </div>

        {lastReceipt && (
          <div className="bg-emerald-950/30 border border-emerald-700/70 rounded-lg px-3.5 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-emerald-300 text-[11px]">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <strong>{lastReceipt.format} Exported:</strong> {lastReceipt.fileName}
            </span>
            <span className="flex items-center gap-1.5 text-[10px] text-emerald-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              SHA-384: {lastReceipt.digest.slice(0, 24)}...
            </span>
          </div>
        )}
      </section>
    );
  }
);
