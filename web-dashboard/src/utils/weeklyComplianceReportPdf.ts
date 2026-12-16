import { jsPDF } from 'jspdf';
import { computeSha384Hex } from './signedTagDossierPdf';

export interface WeeklyWormLoggerStatus {
  last_execution?: string;
  last_status?: string;
  last_batch_id?: string;
  last_hash?: string;
  last_signature?: string;
  dag_hash?: string;
  error?: string | null;
  consecutive_failures?: number;
  next_scheduled_run?: string;
}

export interface WeeklyWormBatchItem {
  batch_id: string;
  timestamp: string;
  status: 'COMMITTED_LOCKED' | 'FAILED';
  s3_bucket: string;
  s3_status: string;
  s3_object_lock_legal_hold?: boolean;
  signature_algorithm: string;
  retention_mode: string;
  records_committed?: number;
  latency_ms: number;
  error_reason?: string;
}

export interface WeeklyTeeNodeItem {
  node_id: string;
  name: string;
  enclave_type: string;
  pcr_register: string;
  expected_digest: string;
  observed_digest: string;
  pcr_match: 'TRUE' | 'FALSE' | 'ATTESTATION_FAILED';
  firmware_version: string;
  latency_ms: number;
}

export interface WeeklyZkpItem {
  id: string;
  circuitId: string;
  scheme: string;
  controlDomain: string;
  provingTimeMs: number;
  verifyTimeMs: number;
  status: string;
}

export interface WeeklyComplianceReportParams {
  wormLoggerStatus: WeeklyWormLoggerStatus | null;
  wormBatches: WeeklyWormBatchItem[];
  teeNodes: WeeklyTeeNodeItem[];
  zkpChecks: WeeklyZkpItem[];
  overallStatus: string;
  containmentStatus?: string;
}

export interface WeeklyComplianceReportResult {
  fileName: string;
  sha384: string;
  signature: string;
  generatedAtUtc: string;
  windowStartUtc: string;
  windowEndUtc: string;
}

export async function exportWeeklyComplianceReportPdf(
  params: WeeklyComplianceReportParams
): Promise<WeeklyComplianceReportResult> {
  const {
    wormLoggerStatus,
    wormBatches,
    teeNodes,
    zkpChecks,
    overallStatus,
    containmentStatus = 'STANDBY',
  } = params;

  const now = new Date();
  const generatedAtUtc = now.toISOString();
  const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const windowStartUtc = weekStart.toISOString().slice(0, 10) + 'T00:00:00Z';
  const windowEndUtc = generatedAtUtc.slice(0, 10) + 'T23:59:59Z';

  const lockedBatches = wormBatches.filter((b) => b.status === 'COMMITTED_LOCKED');
  const failedBatches = wormBatches.filter((b) => b.status === 'FAILED');
  const recent7dBatches = wormBatches.filter((b) => {
    const ts = Date.parse(b.timestamp);
    return !Number.isNaN(ts) && ts >= weekStart.getTime();
  });
  const totalRecordsCommitted = lockedBatches.reduce(
    (sum, b) => sum + (Number(b.records_committed) || 0),
    0
  );
  const pcrVerifiedCount = teeNodes.filter(
    (n) =>
      String(n.pcr_match).toUpperCase() === 'TRUE' &&
      n.expected_digest === n.observed_digest
  ).length;

  const canonicalData = JSON.stringify({
    windowStartUtc,
    windowEndUtc,
    generatedAtUtc,
    overallStatus,
    containmentStatus,
    wormLoggerStatus,
    lockedCount: lockedBatches.length,
    failedCount: failedBatches.length,
    pcrVerifiedCount,
    teeCount: teeNodes.length,
  });
  const sha384 = await computeSha384Hex(canonicalData);
  const signature = `mldsa87_${sha384.slice(0, 48)}`;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(34, 211, 238);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('OMNI-SENTINEL — WEEKLY TEE/TPM & PQC WORM COMPLIANCE REPORT', 14, 12);
  doc.setTextColor(203, 213, 225);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    `7-Day Audit Window: ${windowStartUtc} -> ${windowEndUtc} | Generated: ${generatedAtUtc}`,
    14,
    20
  );

  let y = 36;
  const ensureSpace = (needed: number) => {
    if (y + needed > 276) {
      doc.addPage();
      y = 18;
    }
  };

  // Section 1: Weekly Executive Health Overview
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('1. Weekly Audit Activity & System Health Summary [SIMULATED TELEMETRY]', 14, y);
  doc.setDrawColor(14, 116, 144);
  doc.line(14, y + 2, 196, y + 2);
  y += 7;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, y, 182, 28, 2, 2, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text(`Overall Compliance Posture: ${overallStatus}`, 18, y + 7);
  doc.text(`TEE/TPM Node Coherence: ${pcrVerifiedCount}/${teeNodes.length} PCR_MATCH=TRUE`, 18, y + 13);
  doc.text(
    `Partial Containment State: ${containmentStatus} | ZKP Circuits: ${zkpChecks.filter((z) => z.status === 'VERIFIED').length}/${zkpChecks.length} VERIFIED`,
    18,
    y + 19
  );
  doc.text(
    `WORM Batches (7d / Total): ${recent7dBatches.length} / ${wormBatches.length} (${lockedBatches.length} LOCKED, ${failedBatches.length} FAILED, ${totalRecordsCommitted} records)`,
    18,
    y + 25
  );
  y += 35;

  // Section 2: pqc_worm_logger.py Status
  ensureSpace(34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('2. pqc_worm_logger.py Daemon & S3 Object Lock Telemetry', 14, y);
  doc.line(14, y + 2, 196, y + 2);
  y += 7;

  doc.setFont('courier', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(30, 41, 59);
  const loggerLines = [
    `Last Execution UTC  : ${wormLoggerStatus?.last_execution || 'N/A'}`,
    `Daemon Status       : ${wormLoggerStatus?.last_status || 'UNKNOWN'} (Consecutive Failures: ${wormLoggerStatus?.consecutive_failures ?? 0})`,
    `Last Committed Batch: ${wormLoggerStatus?.last_batch_id || wormBatches[0]?.batch_id || 'N/A'}`,
    `Merkle-DAG Root Hash: ${wormLoggerStatus?.dag_hash || 'N/A'}`,
    `Next Scheduled Run  : ${wormLoggerStatus?.next_scheduled_run || 'Cron / 15-min cycle'}`,
  ];
  loggerLines.forEach((line) => {
    doc.text(line, 16, y);
    y += 4.5;
  });
  y += 3;

  // Section 3: TEE & TPM Node Verification Table
  ensureSpace(45);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`3. Hardware TEE & TPM Attestation Matrix (${pcrVerifiedCount}/${teeNodes.length} Verified)`, 14, y);
  doc.line(14, y + 2, 196, y + 2);
  y += 6;

  doc.setFillColor(241, 245, 249);
  doc.rect(14, y, 182, 6, 'F');
  doc.setFontSize(7.5);
  doc.text('NODE ID', 16, y + 4.2);
  doc.text('ENCLAVE', 44, y + 4.2);
  doc.text('PCR REGISTER', 76, y + 4.2);
  doc.text('PARITY / MATCH', 132, y + 4.2);
  doc.text('LATENCY', 174, y + 4.2);
  y += 7;

  doc.setFont('courier', 'normal');
  doc.setFontSize(7.2);
  teeNodes.forEach((node) => {
    ensureSpace(8);
    const parity = node.expected_digest === node.observed_digest;
    doc.setTextColor(15, 23, 42);
    doc.text(node.node_id, 16, y + 3.5);
    doc.text(node.enclave_type, 44, y + 3.5);
    doc.text(node.pcr_register.slice(0, 28), 76, y + 3.5);
    doc.text(`${node.pcr_match} (${parity ? 'PARITY_OK' : 'MISMATCH'})`, 132, y + 3.5);
    doc.text(`${node.latency_ms}ms`, 174, y + 3.5);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, y + 5, 196, y + 5);
    y += 5.8;
  });
  y += 5;

  // Section 4: Recent PQC WORM Batch History
  ensureSpace(38);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('4. Recent PQC WORM S3 Object Lock Batches', 14, y);
  doc.line(14, y + 2, 196, y + 2);
  y += 6;

  doc.setFont('courier', 'normal');
  doc.setFontSize(7.2);
  wormBatches.slice(0, 8).forEach((b) => {
    ensureSpace(7);
    doc.setTextColor(30, 41, 59);
    doc.text(
      `${b.batch_id} | ${b.s3_status} | ${b.signature_algorithm} | ${b.timestamp.slice(0, 19)}Z`,
      16,
      y + 3.5
    );
    y += 5;
  });
  y += 4;

  // Cryptographic Footer Seal
  ensureSpace(28);
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(14, 116, 144);
  doc.rect(14, y, 182, 24, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('WEEKLY COMPLIANCE ATTESTATION SEAL (SHA-384 + SIMULATED ML-DSA-87 FIPS 204)', 17, y + 6);
  doc.setFont('courier', 'normal');
  doc.setFontSize(7);
  doc.text(`SHA-384 Digest: 0x${sha384}`, 17, y + 12);
  doc.text(`Signature: ${signature}`, 17, y + 17);
  doc.text('Epistemic Notice: [SIMULATED — PLACEHOLDER TELEMETRY] | Statutory Ref: SEC Rule 17a-4(f), DORA Art. 12', 17, y + 21.5);

  const fileName = `OmniSentinel-Weekly-Compliance-Report-${generatedAtUtc.slice(0, 10)}.pdf`;
  doc.save(fileName);

  return {
    fileName,
    sha384: `0x${sha384}`,
    signature,
    generatedAtUtc,
    windowStartUtc,
    windowEndUtc,
  };
}
