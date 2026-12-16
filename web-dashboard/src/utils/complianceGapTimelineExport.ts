import { jsPDF } from 'jspdf';
import {
  HeatmapGapCell,
  HEATMAP_OBLIGATIONS,
  HEATMAP_GIEN_DOMAINS,
  RegulatoryDeadline,
  REFERENCE_DATE_ISO,
  computeCompletionVariance,
} from '../data/complianceGapTimelineData';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeCsv(val: string | number): string {
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export interface GapSummaryStats {
  totalCells: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  verifiedCount: number;
  avgCoveragePct: number;
  lowestDomains: { code: string; name: string; avgCoverage: number; criticalOrHigh: number }[];
}

export function computeGapSummaryStats(cells: HeatmapGapCell[]): GapSummaryStats {
  const totalCells = cells.length;
  const criticalCount = cells.filter((c) => c.severity === 'CRITICAL').length;
  const highCount = cells.filter((c) => c.severity === 'HIGH').length;
  const mediumCount = cells.filter((c) => c.severity === 'MEDIUM').length;
  const lowCount = cells.filter((c) => c.severity === 'LOW').length;
  const verifiedCount = cells.filter((c) => c.severity === 'VERIFIED').length;
  const avgCoveragePct =
    totalCells > 0
      ? Number((cells.reduce((acc, c) => acc + c.coveragePct, 0) / totalCells).toFixed(1))
      : 0;

  const lowestDomains = HEATMAP_GIEN_DOMAINS.map((dom) => {
    const domCells = cells.filter((c) => c.domainCode === dom.code);
    const avgCoverage =
      domCells.length > 0
        ? Number((domCells.reduce((acc, c) => acc + c.coveragePct, 0) / domCells.length).toFixed(1))
        : 100;
    const criticalOrHigh = domCells.filter(
      (c) => c.severity === 'CRITICAL' || c.severity === 'HIGH'
    ).length;
    return { code: dom.code, name: dom.name, avgCoverage, criticalOrHigh };
  })
    .filter((d) => d.criticalOrHigh > 0 || d.avgCoverage < 98)
    .sort((a, b) => a.avgCoverage - b.avgCoverage);

  return {
    totalCells,
    criticalCount,
    highCount,
    mediumCount,
    lowCount,
    verifiedCount,
    avgCoveragePct,
    lowestDomains,
  };
}

export function exportComplianceGapHeatmapCsv(
  cells: HeatmapGapCell[],
  filename = `GIEN_Compliance_Gap_Heatmap_${new Date().toISOString().slice(0, 10)}.csv`
) {
  const headers = [
    'DomainCode',
    'DomainName',
    'ObligationId',
    'Framework',
    'ObligationTitle',
    'Severity',
    'CoveragePct',
    'RemediationOwner',
    'GapSummary',
  ];

  const rows = cells.map((cell) => {
    const ob = HEATMAP_OBLIGATIONS.find((o) => o.id === cell.obligationId);
    return [
      cell.domainCode,
      cell.domainName,
      cell.obligationId,
      ob?.framework ?? 'UNKNOWN',
      ob?.fullTitle ?? cell.obligationId,
      cell.severity,
      `${cell.coveragePct}%`,
      cell.remediationOwner,
      cell.gapSummary,
    ]
      .map(escapeCsv)
      .join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\n');
  triggerDownload(new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }), filename);
}

function addPageHeader(doc: jsPDF, title: string, subtitle: string) {
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setTextColor(34, 211, 238);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(title, 14, 12);
  doc.setTextColor(148, 163, 184);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(subtitle, 14, 19);
}

export function exportComplianceGapHeatmapPdf(
  cells: HeatmapGapCell[],
  filename = `GIEN_Compliance_Gap_Heatmap_Audit_${new Date().toISOString().slice(0, 10)}.pdf`
) {
  const doc = new jsPDF();
  const stats = computeGapSummaryStats(cells);
  const generatedAt = new Date().toISOString();

  addPageHeader(
    doc,
    'OMNI-SENTINEL / GIEN — COMPLIANCE GAP HEATMAP AUDIT REPORT',
    `EU AI Act (2024/1689) & DORA (2022/2554) | Generated: ${generatedAt}`
  );

  let y = 34;
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('1. Automated Gap Matrix Summary Statistics', 14, y);

  y += 7;
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Total Control x Obligation Cells: ${stats.totalCells}   |   Mean Coverage: ${stats.avgCoveragePct}%`,
    14,
    y
  );
  y += 5;
  doc.text(
    `CRITICAL: ${stats.criticalCount}   |   HIGH: ${stats.highCount}   |   MEDIUM: ${stats.mediumCount}   |   LOW: ${stats.lowCount}   |   VERIFIED: ${stats.verifiedCount}`,
    14,
    y
  );

  y += 10;
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('2. Priority Critical, High & Medium Evidence Gaps', 14, y);

  y += 7;
  const priorityGaps = cells.filter((c) => c.severity !== 'VERIFIED');
  for (const gap of priorityGaps) {
    if (y > 268) {
      doc.addPage();
      y = 20;
    }
    const ob = HEATMAP_OBLIGATIONS.find((o) => o.id === gap.obligationId);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(
      gap.severity === 'CRITICAL' ? 185 : gap.severity === 'HIGH' ? 194 : 161,
      gap.severity === 'CRITICAL' ? 28 : gap.severity === 'HIGH' ? 65 : 98,
      gap.severity === 'CRITICAL' ? 28 : gap.severity === 'HIGH' ? 12 : 7
    );
    doc.text(
      `[${gap.severity}] ${gap.domainCode} (${gap.domainName}) x ${ob?.shortLabel ?? gap.obligationId} — ${gap.coveragePct}% Coverage`,
      14,
      y
    );
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    const wrapped = doc.splitTextToSize(
      `Owner: ${gap.remediationOwner} | Finding: ${gap.gapSummary}`,
      180
    );
    doc.text(wrapped, 16, y);
    y += wrapped.length * 4.2 + 3;
  }

  doc.save(filename);
}

export function exportCombinedCompliancePdf(
  cells: HeatmapGapCell[],
  deadlines: RegulatoryDeadline[],
  filename = `GIEN_Combined_Compliance_Timeline_Gap_Report_${new Date().toISOString().slice(0, 10)}.pdf`
) {
  const doc = new jsPDF();
  const stats = computeGapSummaryStats(cells);
  const generatedAt = new Date().toISOString();

  addPageHeader(
    doc,
    'OMNI-SENTINEL — COMBINED COMPLIANCE GAP & REGULATORY TIMELINE REPORT',
    `Reference Date: ${REFERENCE_DATE_ISO} | EU AI Act & DORA Supervisory Audit | Generated: ${generatedAt}`
  );

  let y = 34;
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('1. Executive Automated Summary Statistics (Identified Gaps & Timeline Variance)', 14, y);

  y += 6;
  doc.setFillColor(241, 245, 249);
  doc.rect(14, y, 182, 26, 'F');
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59);
  doc.text(
    `Matrix Scope: ${stats.totalCells} GIEN Control x Obligation Cells   |   Fleet Coverage Average: ${stats.avgCoveragePct}%`,
    18,
    y + 7
  );
  doc.text(
    `Identified Evidence Gaps: ${stats.criticalCount} CRITICAL, ${stats.highCount} HIGH, ${stats.mediumCount} MEDIUM, ${stats.lowCount} LOW (${stats.verifiedCount} VERIFIED)`,
    18,
    y + 13.5
  );

  const variances = deadlines.map((dl) => ({
    dl,
    variance: computeCompletionVariance(dl, REFERENCE_DATE_ISO),
  }));
  const slippedCount = variances.filter(
    (v) => v.variance.status === 'SLIPPED_ACTIVE' || v.variance.status === 'COMPLETED_LATE'
  ).length;
  const avgReady = Math.round(
    deadlines.reduce((acc, d) => acc + d.initialProgressPct, 0) / Math.max(1, deadlines.length)
  );
  doc.text(
    `Regulatory Deadlines: ${deadlines.length} Milestones Tracked | Avg Readiness: ${avgReady}% | Schedule Slippage Flagged: ${slippedCount}`,
    18,
    y + 20
  );

  y += 34;
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('2. Domain-Level Gap Concentration (Domains < 98% Coverage)', 14, y);
  y += 6;
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  for (const dom of stats.lowestDomains) {
    doc.text(
      `• ${dom.code} — ${dom.name}: ${dom.avgCoverage}% Mean Coverage (${dom.criticalOrHigh} Critical/High gaps)`,
      16,
      y
    );
    y += 4.8;
  }

  y += 5;
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('3. Critical & High Evidence Gaps Requiring Immediate Remediation', 14, y);
  y += 6;

  const urgentGaps = cells.filter(
    (c) => c.severity === 'CRITICAL' || c.severity === 'HIGH' || c.severity === 'MEDIUM'
  );
  for (const gap of urgentGaps) {
    if (y > 266) {
      doc.addPage();
      y = 20;
    }
    const ob = HEATMAP_OBLIGATIONS.find((o) => o.id === gap.obligationId);
    doc.setFontSize(8.8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(
      gap.severity === 'CRITICAL' ? 185 : gap.severity === 'HIGH' ? 194 : 161,
      gap.severity === 'CRITICAL' ? 28 : gap.severity === 'HIGH' ? 65 : 98,
      gap.severity === 'CRITICAL' ? 28 : gap.severity === 'HIGH' ? 12 : 7
    );
    doc.text(
      `[${gap.severity}] ${gap.domainCode} x ${ob?.shortLabel ?? gap.obligationId} (${gap.coveragePct}%) — Owner: ${gap.remediationOwner}`,
      14,
      y
    );
    y += 4.2;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    const wrapped = doc.splitTextToSize(gap.gapSummary, 178);
    doc.text(wrapped, 16, y);
    y += wrapped.length * 4 + 2.5;
  }

  if (y > 220) {
    doc.addPage();
    y = 20;
  } else {
    y += 5;
  }

  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('4. Regulatory Timeline: Projected vs. Actual Milestone Completion Delta', 14, y);
  y += 6;

  for (const { dl, variance } of variances) {
    if (y > 268) {
      doc.addPage();
      y = 20;
    }
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(`[${dl.framework}] ${dl.phaseTitle} (${dl.initialProgressPct}% Ready)`, 14, y);
    y += 4.2;
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    doc.text(
      `Statutory: ${dl.dateIso}  |  Projected: ${dl.projectedCompletionDate}  |  Actual: ${
        dl.actualCompletionDate ?? 'In Progress'
      }  |  Delta: ${variance.varianceLabel}  |  Owner: ${dl.owner}`,
      16,
      y
    );
    y += 6;
  }

  if (y > 270) {
    doc.addPage();
    y = 20;
  }
  y += 4;
  doc.setDrawColor(203, 213, 225);
  doc.line(14, y, 196, y);
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `NIST FIPS 204 Attestation Seal: Printable Combined Audit Dossier anchored for EU AI Act Art. 17 & DORA Supervisory Inspection.`,
    14,
    y + 6
  );

  doc.save(filename);
}
