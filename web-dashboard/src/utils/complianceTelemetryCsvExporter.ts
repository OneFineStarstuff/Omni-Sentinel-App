import { DomainStatus, Telemetry } from '../types';

export type LogSeverityLevel = 'CRITICAL' | 'HIGH' | 'WARNING' | 'NOMINAL';
export type TelemetryLogSource =
  | 'WEBSOCKET'
  | 'RXJS_SIM'
  | 'TEE_TPM'
  | 'PQC_WORM'
  | 'CIRCUIT_BREAKER'
  | 'EAIP_FIREWALL';

export interface TelemetryAnomalyRecord {
  id: string;
  timestampUtc: string;
  severity: LogSeverityLevel;
  source: TelemetryLogSource;
  clusterOrEnclave: string;
  metricName: string;
  observedValue: string;
  thresholdValue: string;
  message: string;
  acknowledged?: boolean;
}

export interface ComplianceAlertCsvRecord {
  id: string;
  severity: string;
  domain: string;
  title: string;
  detail: string;
  acknowledged?: boolean;
}

export interface ComplianceTelemetryCsvParams {
  telemetry: Telemetry;
  driftScore: number;
  overallPosture?: string;
  streamSource?: string;
  domains?: DomainStatus[];
  alerts?: ComplianceAlertCsvRecord[];
  anomalies?: TelemetryAnomalyRecord[];
  fileNamePrefix?: string;
}

export interface CsvExportResult {
  fileName: string;
  rowCount: number;
  exportedAtUtc: string;
}

const DEFAULT_COMPLIANCE_FRAMEWORKS = [
  { id: 'FW-EU-AI-ACT', name: 'EU AI Act (Arts. 9-15, 51-55)', coverage: '97.2%', status: 'ALIGNED', evidence: 'Annex IV dossier & CFE-1.0 gates' },
  { id: 'FW-DORA', name: 'DORA (Reg. EU 2022/2554)', coverage: '96.5%', status: 'ALIGNED', evidence: '4h SLA clock & 48ms isolation' },
  { id: 'FW-NIST-RMF', name: 'NIST AI RMF 1.0 & AI 600-1', coverage: '98.0%', status: 'ALIGNED', evidence: 'PromptArchitect & drift monitoring' },
  { id: 'FW-ISO-42001', name: 'ISO/IEC 42001:2023 (AIMS)', coverage: '95.8%', status: 'ALIGNED', evidence: 'OSCAL 1.2.3 SSP bindings' },
  { id: 'FW-SEC-17A4', name: 'SEC Rule 17a-4(f) / FINRA 4511', coverage: '100.0%', status: 'VERIFIED', evidence: 'S3 Object Lock COMPLIANCE (10Y)' },
  { id: 'FW-NIST-PQC', name: 'NIST FIPS 203 / 204 / 205', coverage: '94.9%', status: 'ACTIVE', evidence: 'ML-KEM-1024, ML-DSA-87, SLH-DSA' },
];

// Escape RFC 4180 cells and neutralize spreadsheet formula injection (=, +, -, @)
function csvEscape(raw: unknown): string {
  const str = String(raw ?? '');
  const trimmed = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(trimmed)) {
    return `"${trimmed.replace(/"/g, '""')}"`;
  }
  return trimmed;
}

function triggerCsvDownload(fileName: string, rows: string[][]): void {
  const csvContent = '\uFEFF' + rows.map((row) => row.map(csvEscape).join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportComplianceAndTelemetryLogsCsv(
  params: ComplianceTelemetryCsvParams
): CsvExportResult {
  const {
    telemetry,
    driftScore,
    overallPosture = 'NOMINAL',
    streamSource = 'SIMULATED_FALLBACK',
    domains = [],
    alerts = [],
    anomalies = [],
    fileNamePrefix = 'OmniSentinel-Compliance-Telemetry-Logs',
  } = params;

  const exportedAtUtc = new Date().toISOString();
  const fileName = `${fileNamePrefix}-${exportedAtUtc.slice(0, 10)}.csv`;

  const rows: string[][] = [
    [
      'RECORD_TYPE',
      'RECORD_ID',
      'TIMESTAMP_UTC',
      'SEVERITY',
      'SOURCE_OR_FRAMEWORK',
      'METRIC_OR_CONTROL',
      'OBSERVED_VALUE',
      'THRESHOLD_OR_TARGET',
      'STATUS',
      'DETAIL_OR_NOTE',
      'PROVENANCE',
    ],
    [
      'METADATA',
      'META-EXPORT-01',
      exportedAtUtc,
      'INFO',
      'OMNI-SENTINEL-V2.4',
      'Platform Posture Snapshot',
      overallPosture,
      'NOMINAL',
      'EXPORTED',
      `Stream=${streamSource} | All GIEN constructs [FICTIONAL]`,
      'SIMULATED_PLACEHOLDER',
    ],
    [
      'TELEMETRY',
      'KPI-S_SYS',
      exportedAtUtc,
      telemetry.s_sys >= 0.85 ? 'CRITICAL' : telemetry.s_sys >= 0.45 ? 'WARNING' : 'NOMINAL',
      streamSource,
      'S_sys (Composite Systemic Risk)',
      telemetry.s_sys.toFixed(4),
      '< 0.8500',
      telemetry.s_sys >= 0.85 ? 'BREACH' : 'OK',
      'Weighted systemic risk composite',
      'SIMULATED_PLACEHOLDER',
    ],
    [
      'TELEMETRY',
      'KPI-G_SRI',
      exportedAtUtc,
      telemetry.g_sri >= 0.6 ? 'CRITICAL' : telemetry.g_sri >= 0.45 ? 'WARNING' : 'NOMINAL',
      streamSource,
      'G-SRI (Global Systemic Risk Index)',
      telemetry.g_sri.toFixed(4),
      '< 0.6000',
      telemetry.g_sri >= 0.6 ? 'BREACH' : 'OK',
      'Cross-cluster macro-stability index',
      'SIMULATED_PLACEHOLDER',
    ],
    [
      'TELEMETRY',
      'KPI-C_SRI',
      exportedAtUtc,
      telemetry.c_sri >= 0.6 ? 'CRITICAL' : 'NOMINAL',
      streamSource,
      'C-SRI (Contagion Systemic Risk)',
      telemetry.c_sri.toFixed(4),
      '< 0.6000',
      'OK',
      'Lateral contagion propagation index',
      'SIMULATED_PLACEHOLDER',
    ],
    [
      'TELEMETRY',
      'KPI-PDOOM-26',
      exportedAtUtc,
      telemetry.p_doom_2026 >= 0.15 ? 'CRITICAL' : telemetry.p_doom_2026 >= 0.05 ? 'WARNING' : 'NOMINAL',
      streamSource,
      'p(doom) 2026 (%)',
      `${telemetry.p_doom_2026.toFixed(4)}%`,
      '< 0.0500%',
      'OK',
      'Tail-risk existential containment estimate',
      'SIMULATED_PLACEHOLDER',
    ],
    [
      'TELEMETRY',
      'KPI-DRIFT',
      exportedAtUtc,
      driftScore >= 0.12 ? 'CRITICAL' : driftScore >= 0.05 ? 'WARNING' : 'NOMINAL',
      streamSource,
      'Delta_drift (Representation Drift)',
      driftScore.toFixed(4),
      '< 0.0500',
      driftScore >= 0.05 ? 'WATCH' : 'OK',
      'Cosine embedding drift vs golden baseline',
      'SIMULATED_PLACEHOLDER',
    ],
    [
      'TELEMETRY',
      'KPI-OSCAL',
      exportedAtUtc,
      telemetry.delta_oscal >= 0.02 ? 'WARNING' : 'NOMINAL',
      'OSCAL-1.2.3',
      'Delta_OSCAL (Policy Delta)',
      telemetry.delta_oscal.toFixed(4),
      '< 0.0200',
      'OK',
      'Runtime vs OSCAL SSP baseline divergence',
      'SIMULATED_PLACEHOLDER',
    ],
  ];

  DEFAULT_COMPLIANCE_FRAMEWORKS.forEach((fw) => {
    rows.push([
      'COMPLIANCE_FRAMEWORK',
      fw.id,
      exportedAtUtc,
      'INFO',
      fw.name,
      'Framework Alignment Coverage',
      fw.coverage,
      '>= 95.0%',
      fw.status,
      fw.evidence,
      'SIMULATED_PLACEHOLDER',
    ]);
  });

  domains.forEach((dom) => {
    rows.push([
      'CONTROL_DOMAIN',
      dom.id,
      exportedAtUtc,
      dom.status === 'CRITICAL' || dom.status === 'FAIL'
        ? 'CRITICAL'
        : dom.status === 'DEGRADED' || dom.status === 'WARN'
        ? 'WARNING'
        : 'NOMINAL',
      'GIEN_CONTROL_DOMAINS',
      dom.name,
      dom.status,
      'NOMINAL',
      dom.status,
      `Last verified: ${dom.lastVerified}`,
      'SIMULATED_PLACEHOLDER',
    ]);
  });

  alerts.forEach((al) => {
    rows.push([
      'COMPLIANCE_ALERT',
      al.id,
      exportedAtUtc,
      al.severity,
      al.domain,
      al.title,
      al.acknowledged ? 'ACKNOWLEDGED' : 'OPEN',
      'RESOLVED',
      al.acknowledged ? 'ACK' : 'ACTIVE',
      al.detail,
      'SIMULATED_PLACEHOLDER',
    ]);
  });

  anomalies.forEach((an) => {
    rows.push([
      'TELEMETRY_ANOMALY_LOG',
      an.id,
      an.timestampUtc,
      an.severity,
      an.source,
      `${an.clusterOrEnclave} :: ${an.metricName}`,
      an.observedValue,
      an.thresholdValue,
      an.acknowledged ? 'ACK' : 'ACTIVE',
      an.message,
      'SIMULATED_PLACEHOLDER',
    ]);
  });

  triggerCsvDownload(fileName, rows);
  return {
    fileName,
    rowCount: rows.length - 1,
    exportedAtUtc,
  };
}

export function exportAnomalyLogsCsv(
  anomalies: TelemetryAnomalyRecord[],
  filterSummary: string
): CsvExportResult {
  const exportedAtUtc = new Date().toISOString();
  const fileName = `OmniSentinel-Filtered-GSRI-Anomalies-${exportedAtUtc.slice(0, 10)}.csv`;

  const rows: string[][] = [
    [
      'ANOMALY_ID',
      'TIMESTAMP_UTC',
      'SEVERITY',
      'TELEMETRY_SOURCE',
      'CLUSTER_OR_ENCLAVE',
      'METRIC',
      'OBSERVED',
      'THRESHOLD',
      'STATUS',
      'MESSAGE',
      'ACTIVE_FILTER',
    ],
  ];

  anomalies.forEach((a) => {
    rows.push([
      a.id,
      a.timestampUtc,
      a.severity,
      a.source,
      a.clusterOrEnclave,
      a.metricName,
      a.observedValue,
      a.thresholdValue,
      a.acknowledged ? 'ACKNOWLEDGED' : 'OPEN',
      a.message,
      filterSummary,
    ]);
  });

  triggerCsvDownload(fileName, rows);
  return {
    fileName,
    rowCount: anomalies.length,
    exportedAtUtc,
  };
}
