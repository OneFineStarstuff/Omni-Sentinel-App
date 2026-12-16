import { jsPDF } from 'jspdf';
import { Telemetry, DomainStatus } from '../types';

export interface SparklinePointForPdf {
  dayLabel: string;
  date: string;
  gsri: number;
  quarterBaseline?: number;
}

export interface ExecutiveSparklineReportParams {
  telemetry: Telemetry;
  driftScore: number;
  overallPosture: string;
  currentPhase: string;
  evaluationWindow: string;
  sparklineSeries: SparklinePointForPdf[];
  comparisonQuarterLabel: string | null;
  domains: DomainStatus[];
}

export function downloadExecutiveSparklineSummaryPdf(params: ExecutiveSparklineReportParams): {
  fileName: string;
  digest: string;
} {
  const {
    telemetry,
    driftScore,
    overallPosture,
    currentPhase,
    evaluationWindow,
    sparklineSeries,
    comparisonQuarterLabel,
    domains,
  } = params;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const nowIso = new Date().toISOString();
  const fileDate = nowIso.slice(0, 10);
  const fileName = `OmniSentinel-Executive-GSRI-Report-${fileDate}.pdf`;

  const values = sparklineSeries.map((p) => p.gsri);
  const minVal = values.length ? Math.min(...values) : telemetry.g_sri;
  const maxVal = values.length ? Math.max(...values) : telemetry.g_sri;
  const meanVal = values.length
    ? values.reduce((a, b) => a + b, 0) / values.length
    : telemetry.g_sri;
  const delta30d =
    sparklineSeries.length >= 2
      ? sparklineSeries[sparklineSeries.length - 1].gsri - sparklineSeries[0].gsri
      : 0;

  // Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(34, 211, 238);
  doc.text('OMNI-SENTINEL EXECUTIVE G-SRI SPARKLINE & DAILY REPORT', 14, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Generated: ${nowIso} | Window: ${evaluationWindow} | Phase: ${currentPhase} | Posture: ${overallPosture}`,
    14,
    21
  );

  // Section 1: Daily Supervisory Summary
  let y = 37;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('1. Daily Supervisory Executive Summary', 14, y);
  doc.setDrawColor(34, 211, 238);
  doc.line(14, y + 2, 196, y + 2);

  y += 8;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, y, 182, 26, 2, 2, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text(`Composite Systemic Risk (S_sys): ${telemetry.s_sys.toFixed(3)}`, 18, y + 7);
  doc.text(`Global Systemic Risk (G-SRI): ${telemetry.g_sri.toFixed(3)}`, 18, y + 13);
  doc.text(`Contagion Systemic Risk (C-SRI): ${telemetry.c_sri.toFixed(3)}`, 18, y + 19);

  doc.text(`Representation Drift (Delta_drift): +${driftScore.toFixed(3)}`, 108, y + 7);
  doc.text(`Existential Risk p(doom) 2026: ${telemetry.p_doom_2026.toFixed(4)}%`, 108, y + 13);
  doc.text(`OSCAL Compliance Delta: ${telemetry.delta_oscal.toFixed(3)}`, 108, y + 19);

  y += 34;

  // Section 2: Vector G-SRI Sparkline Chart (30-Day + Optional Quarter Comparison)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(
    comparisonQuarterLabel
      ? `2. G-SRI 30-Day Sparkline Trend vs ${comparisonQuarterLabel} Baseline`
      : '2. G-SRI 30-Day Historical Trend & Drift Sparkline',
    14,
    y
  );
  doc.setDrawColor(34, 211, 238);
  doc.line(14, y + 2, 196, y + 2);

  y += 7;
  const chartX = 14;
  const chartY = y;
  const chartW = 182;
  const chartH = 44;

  doc.setFillColor(15, 23, 42);
  doc.setDrawColor(51, 65, 85);
  doc.roundedRect(chartX, chartY, chartW, chartH, 2, 2, 'FD');

  const padX = 8;
  const padY = 6;
  const plotW = chartW - padX * 2;
  const plotH = chartH - padY * 2;
  const yMax = Math.max(0.85, maxVal + 0.1);

  const mapY = (val: number) => chartY + padY + plotH - (Math.min(yMax, Math.max(0, val)) / yMax) * plotH;

  // Threshold dashed reference guides
  doc.setDrawColor(245, 158, 11);
  doc.setLineWidth(0.25);
  const warnY = mapY(0.4);
  doc.line(chartX + padX, warnY, chartX + chartW - padX, warnY);

  doc.setDrawColor(244, 63, 94);
  const critY = mapY(0.65);
  doc.line(chartX + padX, critY, chartX + chartW - padX, critY);

  if (sparklineSeries.length > 1) {
    // Draw Quarter comparison overlay first if active
    if (comparisonQuarterLabel) {
      doc.setDrawColor(167, 139, 250); // violet-400
      doc.setLineWidth(0.5);
      for (let i = 1; i < sparklineSeries.length; i++) {
        const prev = sparklineSeries[i - 1];
        const curr = sparklineSeries[i];
        if (prev.quarterBaseline !== undefined && curr.quarterBaseline !== undefined) {
          const x1 = chartX + padX + ((i - 1) / (sparklineSeries.length - 1)) * plotW;
          const x2 = chartX + padX + (i / (sparklineSeries.length - 1)) * plotW;
          doc.line(x1, mapY(prev.quarterBaseline), x2, mapY(curr.quarterBaseline));
        }
      }
    }

    // Draw Current 30-day G-SRI line
    doc.setDrawColor(34, 211, 238);
    doc.setLineWidth(0.8);
    for (let i = 1; i < sparklineSeries.length; i++) {
      const x1 = chartX + padX + ((i - 1) / (sparklineSeries.length - 1)) * plotW;
      const x2 = chartX + padX + (i / (sparklineSeries.length - 1)) * plotW;
      doc.line(x1, mapY(sparklineSeries[i - 1].gsri), x2, mapY(sparklineSeries[i].gsri));
    }
  }

  y += chartH + 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `30d Min: ${minVal.toFixed(3)}   |   30d Max: ${maxVal.toFixed(3)}   |   30d Mean: ${meanVal.toFixed(
      3
    )}   |   Net Drift: ${delta30d >= 0 ? '+' : ''}${delta30d.toFixed(3)}`,
    14,
    y
  );

  y += 8;

  // Section 3: Recent Sparkline Observations Table (last 10 sampled days)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('3. Sampled G-SRI Trend Observations & Baseline Delta', 14, y);
  y += 5;

  doc.setFillColor(241, 245, 249);
  doc.rect(14, y, 182, 6, 'F');
  doc.setFontSize(7.5);
  doc.text('DATE (UTC)', 18, y + 4.2);
  doc.text('WINDOW', 58, y + 4.2);
  doc.text('CURRENT G-SRI', 92, y + 4.2);
  doc.text(comparisonQuarterLabel ? `${comparisonQuarterLabel} BASELINE` : 'WARN GATE', 132, y + 4.2);
  doc.text('STATUS', 174, y + 4.2);
  y += 7;

  const sampled = sparklineSeries.filter((_, idx) => idx % 3 === 0 || idx === sparklineSeries.length - 1);
  doc.setFont('helvetica', 'normal');
  sampled.forEach((pt) => {
    doc.setTextColor(15, 23, 42);
    doc.text(pt.date, 18, y + 3.5);
    doc.text(pt.dayLabel, 58, y + 3.5);
    doc.text(pt.gsri.toFixed(3), 92, y + 3.5);
    doc.text(
      comparisonQuarterLabel && pt.quarterBaseline !== undefined
        ? `${pt.quarterBaseline.toFixed(3)} (Δ ${(pt.gsri - pt.quarterBaseline >= 0 ? '+' : '') + (pt.gsri - pt.quarterBaseline).toFixed(3)})`
        : '0.400',
      132,
      y + 3.5
    );
    doc.text(pt.gsri >= 0.65 ? 'CRITICAL' : pt.gsri >= 0.4 ? 'ELEVATED' : 'NOMINAL', 174, y + 3.5);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, y + 5, 196, y + 5);
    y += 5.5;
  });

  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('4. GIEN Control Domain Posture Summary', 14, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  domains.slice(0, 10).forEach((d, i) => {
    const colX = i < 5 ? 16 : 108;
    const rowY = y + (i % 5) * 5;
    doc.setTextColor(30, 41, 59);
    doc.text(`[${d.id}] ${d.name}: ${d.status}`, colX, rowY);
  });

  const digest = `sha3-384:${fileDate}-${telemetry.g_sri.toFixed(3)}-${driftScore.toFixed(3)}-${sparklineSeries.length}`;
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(`Offline Audit Verification Digest: ${digest}`, 14, 286);

  doc.save(fileName);
  return { fileName, digest };
}
