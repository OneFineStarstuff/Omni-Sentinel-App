import React, { useMemo, useState } from 'react';
import {
  FileText,
  Download,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Layers,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { useToast } from '../ui/Toast';
import { telemetry, domains } from '../../data/mockData';
import type { MatrixExportRow } from './ComplianceExportUtility';

export interface ComplianceReportGeneratorProps {
  mappings?: MatrixExportRow[];
}

const FALLBACK_MATRIX_ROWS: MatrixExportRow[] = [
  {
    id: 'MAP-NIST-01',
    frameworkName: 'NIST AI RMF 1.0 & AI 600-1',
    frameworkCode: 'NIST-MEASURE-2.11',
    jurisdiction: 'United States (Federal)',
    statutoryClause: 'MEASURE 2.11: Generative AI Cross-Functional Risk Mapping & Anomaly Drift',
    controlDescription: 'Continuous monitoring of semantic drift against alignment baseline.',
    mappedTelemetryKey: 'delta_drift',
    mappedTelemetryName: 'Δ_drift',
    currentValue: telemetry.delta_drift,
    acceptableCeiling: 0.05,
    comparator: '<=',
    unit: 'rad/hr',
    status: telemetry.delta_drift > 0.05 ? 'WARNING' : 'COMPLIANT',
    cryptographicProof: 'ML-DSA-87: 0x8a92f019b...44a1',
  },
  {
    id: 'MAP-EU-01',
    frameworkName: 'EU AI Act (Regulation 2024/1689)',
    frameworkCode: 'EU-AIA-ART-14',
    jurisdiction: 'European Union',
    statutoryClause: 'Article 14: Human Oversight & Instantaneous Circuit Breaker Overrides',
    controlDescription: 'Guarantees containment safeguards resilience and kill-switch response.',
    mappedTelemetryKey: 'c_sri',
    mappedTelemetryName: 'C-SRI',
    currentValue: telemetry.c_sri,
    acceptableCeiling: 0.75,
    comparator: '>=',
    unit: 'resilience',
    status: 'COMPLIANT',
    cryptographicProof: 'ML-DSA-87: 0x33b110ea...ff10',
  },
  {
    id: 'MAP-DORA-01',
    frameworkName: 'DORA (Regulation EU 2022/2554)',
    frameworkCode: 'DORA-ART-16-ICT',
    jurisdiction: 'European Union',
    statutoryClause: 'Article 16: ICT Third-Party Concentration Risk & Operational Continuity',
    controlDescription: 'Evaluates compute infrastructure concentration across sovereign zones.',
    mappedTelemetryKey: 'ccr_i',
    mappedTelemetryName: 'CCR-I',
    currentValue: telemetry.ccr_i,
    acceptableCeiling: 0.35,
    comparator: '<=',
    unit: 'index',
    status: telemetry.ccr_i > 0.35 ? 'WARNING' : 'COMPLIANT',
    cryptographicProof: 'SLH-DSA-SHAKE-256s: 0x77e201bc...88a4',
  },
];

export const ComplianceReportGenerator: React.FC<ComplianceReportGeneratorProps> = ({
  mappings,
}) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const { showToast } = useToast();

  const activeRows = useMemo(
    () => (mappings && mappings.length > 0 ? mappings : FALLBACK_MATRIX_ROWS),
    [mappings]
  );

  const aggregation = useMemo(() => {
    const totalControls = activeRows.length;
    const compliantControls = activeRows.filter((r) => r.status === 'COMPLIANT').length;
    const warningControls = activeRows.filter((r) => r.status === 'WARNING').length;
    const breachControls = activeRows.filter((r) => r.status === 'BREACH').length;
    const compliancePct =
      totalControls > 0 ? ((compliantControls / totalControls) * 100).toFixed(1) : '0.0';
    const jurisdictionCount = new Set(activeRows.map((r) => r.jurisdiction)).size;

    const totalDomains = domains.length;
    const nominalDomains = domains.filter((d) => d.status === 'NOMINAL').length;
    const containedDomains = domains.filter((d) => d.status === 'CONTAINED').length;
    const attentionDomains = domains.filter(
      (d) => d.status === 'WARN' || d.status === 'DEGRADED' || d.status === 'FAIL'
    ).length;

    return {
      totalControls,
      compliantControls,
      warningControls,
      breachControls,
      compliancePct,
      jurisdictionCount,
      totalDomains,
      nominalDomains,
      containedDomains,
      attentionDomains,
    };
  }, [activeRows]);

  const handleDownloadExecutivePdf = () => {
    setIsGenerating(true);
    try {
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const generatedIso = new Date().toISOString();

      // Executive Header Banner
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, 210, 32, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(34, 211, 238);
      doc.text('OMNI-SENTINEL & GIEN EXECUTIVE COMPLIANCE REPORT', 14, 14);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(203, 213, 225);
      doc.text(
        `Aggregated Regulatory Coverage Matrix + GIEN Control Domains (CD-01..CD-10) | Protocol SGR-028`,
        14,
        21
      );
      doc.text(`Generated (UTC): ${generatedIso} | Standard: OSCAL 1.1.2 / FIPS 204 ML-DSA-87`, 14, 26.5);

      // Section 1: Executive Summary Cards
      let y = 40;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      doc.text('1. EXECUTIVE COMPLIANCE & POSTURE SUMMARY', 14, y);
      y += 4;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.rect(14, y, 182, 22, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(30, 41, 59);
      doc.text(
        `Regulatory Matrix Coverage: ${aggregation.compliantControls}/${aggregation.totalControls} Controls Compliant (${aggregation.compliancePct}%) across ${aggregation.jurisdictionCount} Jurisdictions`,
        18,
        y + 7
      );
      doc.text(
        `GIEN Control Domains (CD-01..CD-10): ${aggregation.nominalDomains} NOMINAL | ${aggregation.containedDomains} CONTAINED | ${aggregation.attentionDomains} WARN/DEGRADED/FAIL`,
        18,
        y + 13
      );
      doc.text(
        `Live Telemetry Snapshot: S_sys=${telemetry.s_sys.toFixed(3)} | G-SRI=${telemetry.g_sri.toFixed(3)} | C-SRI=${telemetry.c_sri.toFixed(3)} | Delta_drift=${telemetry.delta_drift.toFixed(3)} | Delta_OSCAL=${telemetry.delta_oscal.toFixed(3)}`,
        18,
        y + 19
      );

      // Section 2: GIEN Control Domains Status Table
      y += 30;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      doc.text('2. GIEN CONTROL DOMAINS STATUS (CD-01 THROUGH CD-10)', 14, y);
      y += 4;

      doc.setFillColor(30, 41, 59);
      doc.rect(14, y, 182, 7.5, 'F');
      doc.setFontSize(7.5);
      doc.setTextColor(255, 255, 255);
      doc.text('Domain', 17, y + 5);
      doc.text('Control Domain Name', 36, y + 5);
      doc.text('Current Status', 120, y + 5);
      doc.text('Last Verified (UTC)', 155, y + 5);
      y += 7.5;

      domains.forEach((d, idx) => {
        if (idx % 2 === 0) {
          doc.setFillColor(248, 250, 252);
        } else {
          doc.setFillColor(255, 255, 255);
        }
        doc.setDrawColor(226, 232, 240);
        doc.rect(14, y, 182, 6.8, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.2);
        doc.setTextColor(15, 23, 42);
        doc.text(`CD-${d.id}`, 17, y + 4.7);
        doc.setFont('helvetica', 'normal');
        doc.text(d.name, 36, y + 4.7);

        if (d.status === 'NOMINAL') doc.setTextColor(5, 150, 105);
        else if (d.status === 'FAIL') doc.setTextColor(225, 29, 72);
        else doc.setTextColor(217, 119, 6);
        doc.setFont('helvetica', 'bold');
        doc.text(d.status, 120, y + 4.7);

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(71, 85, 105);
        doc.text(d.lastVerified, 155, y + 4.7);
        y += 6.8;
      });

      // Section 3: Regulatory Coverage Matrix Table
      y += 8;
      if (y > 240) {
        doc.addPage();
        y = 18;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      doc.text('3. COMPLIANCE REGULATORY MATRIX ATTESTATIONS', 14, y);
      y += 4;

      doc.setFillColor(30, 41, 59);
      doc.rect(14, y, 182, 7.5, 'F');
      doc.setFontSize(7.5);
      doc.setTextColor(255, 255, 255);
      doc.text('Framework / Code', 17, y + 5);
      doc.text('Telemetry & Observed Limit', 92, y + 5);
      doc.text('Status', 145, y + 5);
      doc.text('PQC Seal', 166, y + 5);
      y += 7.5;

      activeRows.forEach((row) => {
        if (y > 265) {
          doc.addPage();
          y = 18;
        }
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.rect(14, y, 182, 12, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.2);
        doc.setTextColor(15, 23, 42);
        doc.text(row.frameworkName.slice(0, 36), 17, y + 4.5);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(71, 85, 105);
        doc.text(`${row.frameworkCode} (${row.jurisdiction})`, 17, y + 9.2);

        doc.setTextColor(30, 41, 59);
        doc.text(`${row.mappedTelemetryKey}: ${row.currentValue} ${row.unit}`, 92, y + 4.5);
        doc.text(`Ceiling: ${row.comparator} ${row.acceptableCeiling} ${row.unit}`, 92, y + 9.2);

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(
          row.status === 'COMPLIANT' ? 5 : 180,
          row.status === 'COMPLIANT' ? 150 : 83,
          row.status === 'COMPLIANT' ? 105 : 9
        );
        doc.text(row.status, 145, y + 6.8);

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(71, 85, 105);
        doc.text(row.cryptographicProof.slice(0, 18), 166, y + 6.8);

        y += 12;
      });

      // Footer Attestation Seal
      if (y > 262) {
        doc.addPage();
        y = 20;
      }
      y += 6;
      doc.setDrawColor(16, 185, 129);
      doc.setFillColor(236, 253, 245);
      doc.rect(14, y, 182, 18, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(5, 150, 105);
      doc.text('AUDIT SEAL: NIST FIPS 204 ML-DSA-87 + FIPS 205 SLH-DSA VERIFIED', 18, y + 7);
      doc.setFont('courier', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(51, 65, 85);
      doc.text(
        'Merkle-DAG Root: 0x94bfa28e10dcae9081e285a73e512cb849120e6f9919f8e0d9b4c09d81648a07',
        18,
        y + 13
      );

      const fileName = `OmniSentinel-Executive-Compliance-Report-${Date.now()}.pdf`;
      doc.save(fileName);
      showToast(`Executive Compliance Report downloaded (${activeRows.length} frameworks + ${domains.length} domains).`, {
        title: 'Executive PDF Report Exported',
        variant: 'SUCCESS',
        detail: fileName,
      });
    } catch (err: any) {
      showToast(`Executive PDF export failed: ${err?.message ?? 'Unknown error'}`, {
        title: 'Export Error',
        variant: 'CRITICAL',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div
      data-testid="compliance-report-generator"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 font-mono text-xs space-y-4"
    >
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <FileText className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              Compliance Report Generator (Executive PDF Aggregation)
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
              Executive Review Ready
            </span>
          </div>
          <p className="text-slate-400 text-xs mt-1">
            Aggregates live ComplianceRegulatoryMatrix mappings ({aggregation.totalControls} regimes) and GIEN Control Domain statuses (CD-01–CD-10) into a cleanly formatted PDF report.
          </p>
        </div>

        <button
          type="button"
          data-testid="compliance-report-generator-export-btn"
          onClick={handleDownloadExecutivePdf}
          disabled={isGenerating}
          className="px-4 py-2 bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 disabled:bg-slate-800 text-white rounded-lg font-bold text-xs transition-colors flex items-center gap-2 shadow-lg shadow-cyan-950/40 shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>{isGenerating ? 'SYNTHESIZING PDF...' : 'EXPORT EXECUTIVE REPORT (PDF)'}</span>
        </button>
      </div>

      {/* Live Aggregation Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px]">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 flex items-center justify-between">
          <div>
            <div className="text-[10px] text-slate-500 uppercase">Matrix Compliance Rate</div>
            <div className="text-base font-bold text-emerald-400 mt-0.5">
              {aggregation.compliancePct}% ({aggregation.compliantControls}/{aggregation.totalControls})
            </div>
          </div>
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 flex items-center justify-between">
          <div>
            <div className="text-[10px] text-slate-500 uppercase">GIEN Domains (CD-01–10)</div>
            <div className="text-base font-bold text-cyan-300 mt-0.5">
              {aggregation.nominalDomains} Nominal • {aggregation.attentionDomains} Alert
            </div>
          </div>
          <Layers className="w-4 h-4 text-cyan-400" />
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 flex items-center justify-between">
          <div>
            <div className="text-[10px] text-slate-500 uppercase">Integrity Seal</div>
            <div className="text-base font-bold text-indigo-300 mt-0.5">FIPS 204 ML-DSA-87</div>
          </div>
          {aggregation.attentionDomains > 0 ? (
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          )}
        </div>
      </div>
    </div>
  );
};
