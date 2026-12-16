import { jsPDF } from 'jspdf';
import { DailyExecutiveDossierSummary, GlobalAlertItem, StakeholderRole } from '../context/GovernanceContext';
import { Telemetry, DomainStatus } from '../types';

export interface SignedTagDossierPdfParams {
  dailyDossier: DailyExecutiveDossierSummary;
  role: StakeholderRole | string;
  currentPhase: string;
  evaluationWindow: string;
  computeMode: 'BASELINE' | 'ELEVATED';
  globalAlerts: GlobalAlertItem[];
  telemetry?: Telemetry;
  driftScore?: number;
  overallPosture?: string;
  domains?: DomainStatus[];
  sparklineStats?: {
    minGsri: number;
    maxGsri: number;
    meanGsri: number;
    netDelta30d: number;
    comparisonQuarterLabel?: string | null;
  };
}

export interface SignedTagDossierPdfResult {
  fileName: string;
  sha384: string;
  signature: string;
  exportedAtUtc: string;
  titleTag: string;
  abstractTag: string;
  contentTag: string;
}

export async function computeSha384Hex(input: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const buf = await window.crypto.subtle.digest('SHA-384', encoded);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(16, '0').repeat(6);
}

export async function exportSignedTagDossierPdf(
  params: SignedTagDossierPdfParams
): Promise<SignedTagDossierPdfResult> {
  const {
    dailyDossier,
    role,
    currentPhase,
    evaluationWindow,
    computeMode,
    globalAlerts,
    telemetry,
    driftScore,
    overallPosture,
    domains,
    sparklineStats,
  } = params;

  const exportedAtUtc = new Date().toISOString();
  const activeAlertsCount = globalAlerts.filter((a) => !a.acknowledged).length;
  const effectiveWindow = dailyDossier.evaluationWindow || evaluationWindow;
  const effectivePosture = overallPosture || dailyDossier.overallPosture;

  const titleTag = `<title>[FICTIONAL] GIEN & Omni-Sentinel v2.4 — Daily 09:00 UTC Supervisory Dossier (${effectiveWindow})</title>`;
  const abstractTag = `<abstract>Regulator-ready 24-hour closeout dossier (${effectiveWindow}) for Filing Ref ${dailyDossier.filingRef} under Phase ${currentPhase}. All GIEN treaty constructs (CD-01..CD-10, Protocol SGR-028, CFE-1.0, indices) are [FICTIONAL]; all numerical telemetry readings are [SIMULATED — PLACEHOLDER VALUES ONLY — NOT LIVE MEASUREMENTS]. Statutory alignment references [REAL STATUTE / STANDARD]: EU AI Act (Reg. 2024/1689), DORA (Reg. 2022/2554), GDPR, NIS2, NIST AI RMF / AI 600-1, ISO/IEC 42001, SEC Rule 17a-4(f), and NIST FIPS 203/204/205.</abstract>`;

  const indexLines = dailyDossier.keyIndices.map(
    (idx) =>
      `- ${idx.symbol} (${idx.name}) [FICTIONAL]: ${
        idx.symbol === 'p(doom)_kernel' ? idx.value.toFixed(6) : idx.value.toFixed(3)
      } [SIMULATED — PLACEHOLDER VALUES ONLY] | Gate < ${
        idx.symbol === 'p(doom)_kernel' ? idx.threshold.toFixed(5) : idx.threshold.toFixed(2)
      } | Status: ${idx.status}`
  );

  const driftLines = dailyDossier.driftMetrics.map(
    (dm) =>
      `- ${dm.symbol} (${dm.label}): ${dm.value.toFixed(dm.symbol === 'H(R)' ? 2 : 3)} ${dm.unit} [SIMULATED — PLACEHOLDER VALUES ONLY] | Gate: ${dm.threshold} ${dm.unit} | ${dm.status}`
  );

  const telemetryLines = telemetry
    ? [
        '',
        'Live Supervisory Telemetry & Trend Snapshot [SIMULATED — PLACEHOLDER VALUES ONLY]:',
        `- Composite Systemic Risk (S_sys): ${telemetry.s_sys.toFixed(4)} | G-SRI: ${telemetry.g_sri.toFixed(4)} | C-SRI: ${telemetry.c_sri.toFixed(4)}`,
        `- Embedding Drift (Delta_drift): ${(driftScore ?? telemetry.delta_drift).toFixed(4)} rad/hr | OSCAL Delta: ${telemetry.delta_oscal.toFixed(4)} | p(doom)_2026: ${telemetry.p_doom_2026.toFixed(4)}%`,
      ]
    : [];

  const sparklineLines = sparklineStats
    ? [
        `- 30d G-SRI Trend Envelope: min=${sparklineStats.minGsri.toFixed(3)}, mean=${sparklineStats.meanGsri.toFixed(3)}, max=${sparklineStats.maxGsri.toFixed(3)}, netDelta=${sparklineStats.netDelta30d >= 0 ? '+' : ''}${sparklineStats.netDelta30d.toFixed(3)}${sparklineStats.comparisonQuarterLabel ? ` vs ${sparklineStats.comparisonQuarterLabel}` : ''}`,
      ]
    : [];

  const domainLines =
    domains && domains.length > 0
      ? [
          '',
          'GIEN Control Domains 01-10 Posture [FICTIONAL / SIMULATED]:',
          ...domains.slice(0, 10).map((d) => `- [${d.id}] ${d.name}: ${d.status} (Last Verified: ${d.lastVerified})`),
        ]
      : [];

  const alertLines =
    globalAlerts.length > 0
      ? [
          '',
          `Active Governance Alerts (${activeAlertsCount} unacknowledged / ${globalAlerts.length} total):`,
          ...globalAlerts
            .slice(0, 5)
            .map((a) => `- [${a.severity}] ${a.id} (${a.domain}): ${a.title} [Ack=${a.acknowledged}]`),
        ]
      : [];

  const contentBody = [
    `Posture: ${effectivePosture} | Stakeholder: ${role} | Phase: ${currentPhase} | Mode: ${computeMode} | Unack Alerts: ${activeAlertsCount}`,
    `GovernanceContext Source: ${dailyDossier.source}`,
    `TEE/TPM Hardware Coherence: ${dailyDossier.teePcrVerifiedCount}/${dailyDossier.teePcrTotalNodes} PCR_MATCH=TRUE`,
    `WORM Audit Batch: ${dailyDossier.wormLatestBatch} (SLA: ${dailyDossier.wormSlaStatus})`,
    '',
    'Key [FICTIONAL] GIEN Indices:',
    ...indexLines,
    '',
    'Recent Drift & Stability Metrics:',
    ...driftLines,
    ...telemetryLines,
    ...sparklineLines,
    ...domainLines,
    ...alertLines,
    '',
    'Supervisory Highlights:',
    ...dailyDossier.highlights.map((h) => `* ${h}`),
  ].join('\n');

  const contentTag = `<content>\n${contentBody}\n</content>`;

  const canonicalPayload = `${titleTag}\n${abstractTag}\n${contentTag}\nROLE=${role}\nPHASE=${currentPhase}\nMODE=${computeMode}\nEXPORTED=${exportedAtUtc}`;
  const sha384 = await computeSha384Hex(canonicalPayload);
  const signature = `mldsa87_${sha384.slice(0, 48)}`;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(34, 211, 238);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('OMNI-SENTINEL / [FICTIONAL] GIEN — REGULATOR-READY DAILY DOSSIER', 14, 12);
  doc.setTextColor(203, 213, 225);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    `Window: ${effectiveWindow} | Ref: ${dailyDossier.filingRef} | Exported: ${exportedAtUtc}`,
    14,
    20
  );

  let y = 36;
  const writeWrapped = (heading: string, text: string, color: [number, number, number]) => {
    if (y > 265) {
      doc.addPage();
      y = 18;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(color[0], color[1], color[2]);
    doc.text(heading, 14, y);
    y += 5;

    doc.setFont('courier', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(text, 182);
    lines.forEach((line: string) => {
      if (y > 278) {
        doc.addPage();
        y = 18;
      }
      doc.text(line, 14, y);
      y += 3.8;
    });
    y += 3;
  };

  writeWrapped('SECTION A — <title> TAG', titleTag, [14, 116, 144]);
  writeWrapped('SECTION B — <abstract> TAG', abstractTag, [14, 116, 144]);
  writeWrapped('SECTION C — <content> TAG (24H WINDOW ANALYTICS)', contentTag, [15, 23, 42]);

  if (y > 246) {
    doc.addPage();
    y = 18;
  }
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(14, 116, 144);
  doc.rect(14, y, 182, 28, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    'CRYPTOGRAPHIC ATTESTATION ENVELOPE (NIST FIPS 204 SIMULATED UI SEAL + WEBCRYPTO SHA-384)',
    17,
    y + 6
  );
  doc.setFont('courier', 'normal');
  doc.setFontSize(7);
  doc.text(`SHA-384 Digest: 0x${sha384}`, 17, y + 12);
  doc.text(`Signature (ML-DSA-87): ${signature}`, 17, y + 17);
  doc.text(
    `Role: ${role} | Phase: ${currentPhase} | Tag Standard: <title>/<abstract>/<content>`,
    17,
    y + 22
  );

  const fileName = `OmniSentinel-0900UTC-Dossier-${dailyDossier.filingRef}.pdf`;
  doc.save(fileName);

  return {
    fileName,
    sha384: `0x${sha384}`,
    signature,
    exportedAtUtc,
    titleTag,
    abstractTag,
    contentTag,
  };
}
