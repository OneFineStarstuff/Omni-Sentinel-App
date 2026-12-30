import { jsPDF } from 'jspdf';
import type { AlertItem, EnclaveAttestationNode, HealthAnomaly } from './types';

export function escapeCsvField(val: unknown): string {
  const raw = typeof val === 'string' ? val : JSON.stringify(val ?? '');
  const s = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportIncidentLogsToCsv(alerts: AlertItem[]): void {
  const headers = [
    'alert_id',
    'timestamp',
    'severity',
    'alert_type',
    'title',
    'dispatched_channels',
    'recommended_action',
    'sha3_384_hash',
    'signature_fips_204',
    'details_json',
  ];
  const rows = alerts.map((alt) =>
    [
      alt.alert_id,
      alt.timestamp,
      alt.severity,
      alt.alert_type,
      alt.title,
      (alt.dispatched_channels || []).join('; '),
      alt.recommended_action,
      alt.forensic_proof?.sha3_384_hash ?? '',
      alt.forensic_proof?.signature_fips_204 ?? '',
      JSON.stringify(alt.details),
    ]
      .map(escapeCsvField)
      .join(',')
  );
  const csv = [headers.join(','), ...rows].join('\n');
  downloadBlob(
    new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
    `OmniSentinel_GSRI_TEE_Incident_Logs_${new Date().toISOString().slice(0, 10)}.csv`
  );
}

export interface IncidentJsonExportInput {
  currentGSRI: number;
  warningThreshold: number;
  criticalThreshold: number;
  loggerStatus: 'SUCCESS' | 'FAILED' | 'OVERDUE';
  lastBatchId: string;
  lastCommitTime: string;
  teePcrStatus: 'PCR_MATCH=TRUE' | 'PCR_MATCH=FALSE';
  verifiedEnclaveCount: number;
  enclaveNodes: EnclaveAttestationNode[];
  healthAnomalies: HealthAnomaly[];
  alerts: AlertItem[];
  dataSourceMode: string;
}

export function exportIncidentLogsToJson(input: IncidentJsonExportInput): void {
  const payload = {
    exported_at_utc: new Date().toISOString(),
    environment: 'Omni-Sentinel Cognitive Execution Environment v4.5',
    data_source_mode: input.dataSourceMode,
    telemetry_snapshot: {
      current_gsri: input.currentGSRI,
      warning_threshold: input.warningThreshold,
      critical_threshold: input.criticalThreshold,
      worm_logger_status: input.loggerStatus,
      last_batch_id: input.lastBatchId,
      last_commit_timestamp: input.lastCommitTime,
      tee_pcr_invariant: input.teePcrStatus,
      verified_enclaves: `${input.verifiedEnclaveCount}/${input.enclaveNodes.length}`,
    },
    active_health_anomalies: input.healthAnomalies,
    enclave_attestation_snapshot: input.enclaveNodes,
    historical_and_session_incident_logs: input.alerts,
  };
  downloadBlob(
    new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
    `OmniSentinel_GSRI_TEE_Incident_Logs_${new Date().toISOString().slice(0, 10)}.json`
  );
}

export function exportAlertDossierPdf(alert: AlertItem): void {
  const doc = new jsPDF();
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('Omni-Sentinel Incident Dossier', 14, 20);

  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Alert ID: ${alert.alert_id} | Severity: ${alert.severity} | Generated: ${new Date().toISOString()}`,
    14,
    28
  );
  doc.text(`Category: ${alert.alert_type}`, 14, 34);

  doc.setDrawColor(203, 213, 225);
  doc.line(14, 40, 196, 40);

  let y = 48;
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('1. Incident Headline & Trigger Condition', 14, y);
  doc.setFontSize(10);
  doc.setTextColor(220, 38, 38);
  const titleLines = doc.splitTextToSize(alert.title, 180);
  doc.text(titleLines, 14, y + 6);

  y += 14 + titleLines.length * 4.5;
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('2. Failure Diagnostics', 14, y);
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  const diagStr = JSON.stringify(alert.details, null, 2);
  const splitDiag = doc.splitTextToSize(diagStr, 180);
  doc.text(splitDiag, 14, y + 6);

  y += 12 + splitDiag.length * 4.5;
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('3. Recommended Containment & Remediation', 14, y);
  doc.setFontSize(9);
  doc.setTextColor(16, 185, 129);
  const remLines = doc.splitTextToSize(alert.recommended_action, 180);
  doc.text(remLines, 14, y + 6);

  if (alert.forensic_proof) {
    y += 12 + remLines.length * 4.5;
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('4. Post-Quantum Cryptographic Proof (FIPS 204)', 14, y);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`SHA3-384 Hash: ${alert.forensic_proof.sha3_384_hash}`, 14, y + 6);
    doc.text(`Signature: ${alert.forensic_proof.signature_fips_204}`, 14, y + 11);
  }

  doc.save(`${alert.alert_id}_Incident_Dossier.pdf`);
}
