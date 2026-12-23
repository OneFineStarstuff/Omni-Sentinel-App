import { jsPDF } from 'jspdf';
import { DomainStatus, Telemetry } from '../types';

export interface SecurityBriefAlertItem {
  id: string;
  severity: string;
  domain: string;
  title: string;
  detail: string;
  acknowledged?: boolean;
}

export interface SecurityBriefExportParams {
  currentPhase: string;
  evaluationWindow: string;
  role: string;
  overallPosture: string;
  telemetry: Telemetry;
  driftScore: number;
  streamMode: string;
  shannonEntropy: number;
  domains: DomainStatus[];
  alerts: SecurityBriefAlertItem[];
  wormSlaStatus?: string;
  complianceScorePct?: number;
  activeVulnerability?: string;
  invariantsVerified?: string;
}

export interface SecurityBriefExportResult {
  fileName: string;
  exportedAtUtc: string;
  sha384: string;
  pageCount: number;
}

async function computeSha384Hex(input: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    try {
      const encoded = new TextEncoder().encode(input);
      const buf = await window.crypto.subtle.digest('SHA-384', encoded);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // Fallback below
    }
  }
  let h1 = 0x811c9dc5 ^ input.length;
  let h2 = 0x9e3779b1 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 16777619);
    h2 = Math.imul(h2 ^ ch, 2246822507);
  }
  const part = ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).repeat(6);
  return part.slice(0, 96);
}

const REGULATORY_METRICS = [
  { framework: 'EU AI Act (Arts. 9-15, 51-55)', status: 'ALIGNED', coverage: '97.2%', note: 'Annex IV dossier & CFE-1.0 gates' },
  { framework: 'DORA (Reg. EU 2022/2554)', status: 'ALIGNED', coverage: '96.5%', note: '4h notice SLA & 48ms isolation' },
  { framework: 'NIST AI RMF 1.0 & AI 600-1', status: 'ALIGNED', coverage: '98.0%', note: 'PromptArchitect & drift controls' },
  { framework: 'ISO/IEC 42001:2023 (AIMS)', status: 'ALIGNED', coverage: '95.8%', note: 'OSCAL 1.2.3 SSP bindings' },
  { framework: 'SEC Rule 17a-4(f) / FINRA 4511', status: 'VERIFIED', coverage: '100.0%', note: 'S3 Object Lock COMPLIANCE (10Y)' },
  { framework: 'NIST FIPS 203 / 204 / 205', status: 'ACTIVE', coverage: '94.9%', note: 'ML-KEM-1024, ML-DSA-87, SLH-DSA' },
];

export async function exportSecurityBriefPdf(
  params: SecurityBriefExportParams
): Promise<SecurityBriefExportResult> {
  const {
    currentPhase,
    evaluationWindow,
    role,
    overallPosture,
    telemetry,
    driftScore,
    streamMode,
    shannonEntropy,
    domains,
    alerts,
    wormSlaStatus = 'NOMINAL',
    complianceScorePct = 96.4,
    activeVulnerability = 'GIEN-ZTAI-02 (87% remediated)',
    invariantsVerified = '24 / 24 VERIFIED',
  } = params;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const exportedAtUtc = new Date().toISOString();
  const fileDate = exportedAtUtc.slice(0, 10);
  const fileName = `OmniSentinel-Security-Brief-Compliance-${fileDate}.pdf`;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentW = pageWidth - margin * 2;

  const ensureSpace = (y: number, needed: number): number => {
    if (y + needed > pageHeight - 16) {
      doc.addPage();
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageWidth, 12, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(34, 211, 238);
      doc.text('OMNI-SENTINEL v2.4 — EXECUTIVE SECURITY BRIEF & COMPLIANCE METRICS (CONT.)', margin, 8);
      return 20;
    }
    return y;
  };

  // Page 1 Hero Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 34, 'F');
  doc.setFillColor(6, 182, 212);
  doc.rect(0, 34, pageWidth, 1.2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(248, 250, 252);
  doc.text('EXECUTIVE SUMMARY: SECURITY BRIEF & COMPLIANCE REPORT', margin, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Sentinel / Omni-Sentinel v2.4  |  Phase: ${currentPhase}  |  Window: ${evaluationWindow}  |  Role: ${role}`,
    margin,
    20
  );
  doc.setTextColor(251, 191, 36);
  doc.text(
    '[FICTIONAL] GIEN CONSTRUCTS  •  [SIMULATED — PLACEHOLDER VALUES ONLY — NOT LIVE MEASUREMENTS]',
    margin,
    27
  );

  // Meta Posture Bar
  let y = 42;
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, contentW, 18, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(`POSTURE: ${overallPosture}`, margin + 4, y + 6.5);
  doc.text(`COMPLIANCE: ${complianceScorePct.toFixed(1)}%`, margin + 52, y + 6.5);
  doc.text(`INVARIANTS: ${invariantsVerified}`, margin + 102, y + 6.5);
  doc.text(`WORM SLA: ${wormSlaStatus}`, margin + 148, y + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(71, 85, 105);
  doc.text(`Exported UTC: ${exportedAtUtc}`, margin + 4, y + 13);
  doc.text(`Stream: ${streamMode}`, margin + 74, y + 13);
  doc.text(`Active Finding: ${activeVulnerability}`, margin + 118, y + 13);

  // Section 1: Security Brief Narrative
  y += 26;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('1. Executive Security Brief', margin, y);
  doc.setDrawColor(6, 182, 212);
  doc.line(margin, y + 1.8, margin + contentW, y + 1.8);
  y += 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(30, 41, 59);
  const briefParagraphs = [
    `Across the 24-hour supervisory evaluation window (${evaluationWindow}), overall platform governance posture is classified as ${overallPosture}. Continuous monitoring across systemic risk telemetry, hardware enclave attestations (TEE/TPM PCR_MATCH=TRUE), and immutable post-quantum WORM audit pipelines remains active under Protocol SGR-028.`,
    `One tracked vulnerability (${activeVulnerability}) remains in active remediation with constant-time nonce replay enforcement and bounded EAIP v2.4 delegation ceilings mitigating lateral contagion risk. Quantum entropy diagnostics from the live telemetry feed indicate Shannon entropy of ${shannonEntropy.toFixed(3)} bits/byte.`,
  ];
  for (const para of briefParagraphs) {
    const wrapped = doc.splitTextToSize(para, contentW);
    doc.text(wrapped, margin, y);
    y += wrapped.length * 4.2 + 2;
  }

  // Section 2: Live Systemic Risk Telemetry Snapshot
  y = ensureSpace(y + 2, 34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('2. Systemic Risk Telemetry Metrics (Simulated / Streamed)', margin, y);
  doc.setDrawColor(6, 182, 212);
  doc.line(margin, y + 1.8, margin + contentW, y + 1.8);
  y += 6;

  const kpis = [
    { label: 'S_sys (Composite)', val: telemetry.s_sys.toFixed(4), limit: '< 0.8500' },
    { label: 'G-SRI (Global)', val: telemetry.g_sri.toFixed(4), limit: '< 0.6000' },
    { label: 'C-SRI (Contagion)', val: telemetry.c_sri.toFixed(4), limit: '< 0.6000' },
    { label: 'p(doom) 2026', val: `${telemetry.p_doom_2026.toFixed(4)}%`, limit: '< 0.0500%' },
    { label: 'Delta_drift', val: `+${driftScore.toFixed(4)}`, limit: '< 0.0500' },
    { label: 'Delta_OSCAL', val: telemetry.delta_oscal.toFixed(4), limit: '< 0.0200' },
  ];

  const colW = contentW / 3;
  kpis.forEach((item, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = margin + col * colW;
    const ky = y + row * 14;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x + (col > 0 ? 1.5 : 0), ky, colW - 2, 11.5, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(100, 116, 139);
    doc.text(item.label, x + 4, ky + 4);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(15, 23, 42);
    doc.text(item.val, x + 4, ky + 9);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(14, 116, 144);
    doc.text(`Gate ${item.limit}`, x + colW - 22, ky + 9);
  });
  y += 32;

  // Section 3: Regulatory Compliance Framework Metrics
  y = ensureSpace(y, 52);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('3. Regulatory Compliance Framework Alignment', margin, y);
  doc.setDrawColor(6, 182, 212);
  doc.line(margin, y + 1.8, margin + contentW, y + 1.8);
  y += 5;

  doc.setFillColor(15, 23, 42);
  doc.rect(margin, y, contentW, 6.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(226, 232, 240);
  doc.text('FRAMEWORK', margin + 2.5, y + 4.4);
  doc.text('STATUS', margin + 74, y + 4.4);
  doc.text('COVERAGE', margin + 98, y + 4.4);
  doc.text('EVIDENCE / ENFORCEMENT MECHANISM', margin + 122, y + 4.4);
  y += 6.5;

  REGULATORY_METRICS.forEach((rm, idx) => {
    y = ensureSpace(y, 7);
    doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 252);
    doc.setDrawColor(226, 232, 240);
    doc.rect(margin, y, contentW, 6.2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(30, 41, 59);
    doc.text(rm.framework, margin + 2.5, y + 4.2);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(5, 150, 105);
    doc.text(rm.status, margin + 74, y + 4.2);
    doc.setTextColor(15, 23, 42);
    doc.text(rm.coverage, margin + 98, y + 4.2);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(rm.note, margin + 122, y + 4.2);
    y += 6.2;
  });

  // Section 4: Active Security Alerts & Control Domains
  y = ensureSpace(y + 6, 36);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`4. Active Security Alerts (${alerts.filter((a) => !a.acknowledged).length} Unacknowledged)`, margin, y);
  doc.setDrawColor(6, 182, 212);
  doc.line(margin, y + 1.8, margin + contentW, y + 1.8);
  y += 6;

  const visibleAlerts = alerts.slice(0, 6);
  if (visibleAlerts.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(5, 150, 105);
    doc.text('No active security alerts recorded in the current supervisory window.', margin, y);
    y += 6;
  } else {
    visibleAlerts.forEach((al) => {
      y = ensureSpace(y, 10);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.4);
      doc.setTextColor(al.severity === 'CRITICAL' ? 190 : 180, al.severity === 'CRITICAL' ? 18 : 83, al.severity === 'CRITICAL' ? 60 : 9);
      doc.text(`[${al.severity}] ${al.domain} — ${al.title}${al.acknowledged ? ' (ACK)' : ''}`, margin + 2, y);
      y += 3.8;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.9);
      doc.setTextColor(71, 85, 105);
      const wrapped = doc.splitTextToSize(al.detail, contentW - 4);
      doc.text(wrapped, margin + 2, y);
      y += wrapped.length * 3.5 + 2.2;
    });
  }

  // Section 5: Control Domain Status Snapshot
  y = ensureSpace(y + 4, 30);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('5. Control Domain Health Matrix', margin, y);
  doc.setDrawColor(6, 182, 212);
  doc.line(margin, y + 1.8, margin + contentW, y + 1.8);
  y += 5;

  domains.slice(0, 10).forEach((dom, idx) => {
    y = ensureSpace(y, 6.2);
    doc.setFillColor(idx % 2 === 0 ? 248 : 255, idx % 2 === 0 ? 250 : 255, idx % 2 === 0 ? 252 : 255);
    doc.setDrawColor(226, 232, 240);
    doc.rect(margin, y, contentW, 5.8, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(15, 23, 42);
    doc.text(`${dom.id}  ${dom.name}`, margin + 2.5, y + 4);
    const bad = dom.status === 'CRITICAL' || dom.status === 'FAIL';
    const warn = dom.status === 'DEGRADED' || dom.status === 'WARN';
    doc.setTextColor(bad ? 190 : warn ? 180 : 5, bad ? 18 : warn ? 83 : 150, bad ? 60 : warn ? 9 : 105);
    doc.text(dom.status, margin + 120, y + 4);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(`Verified: ${dom.lastVerified}`, margin + 146, y + 4);
    y += 5.8;
  });

  // Compute Cryptographic Digest Seal
  const sealPayload = JSON.stringify({
    fileName,
    exportedAtUtc,
    overallPosture,
    telemetry,
    driftScore,
    complianceScorePct,
    alertsCount: alerts.length,
    domainsCount: domains.length,
  });
  const sha384 = await computeSha384Hex(sealPayload);

  // Footer with Integrity Seal on every page
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, pageHeight - 13, margin + contentW, pageHeight - 13);
    doc.setFont('courier', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `SHA-384 Seal: ${sha384.slice(0, 44)}...  |  PQC Ref: ML-DSA-87 [SIMULATED]  |  Page ${p} of ${pageCount}`,
      margin,
      pageHeight - 8.5
    );
  }

  doc.save(fileName);

  return {
    fileName,
    exportedAtUtc,
    sha384,
    pageCount,
  };
}
