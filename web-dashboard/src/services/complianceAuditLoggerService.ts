import { jsPDF } from 'jspdf';
import { telemetry as baselineTelemetry } from '../data/mockData';
import { OSCAL_AUDIT_LOG_STORAGE_KEY } from '../components/compliance/OSCALAuditLog';

export const COMPLIANCE_AUDIT_LOGGER_STORAGE_KEY =
  'omni_sentinel_compliance_audit_logger_v1';

export interface RealTimeAttestationSummary {
  logId: string;
  sequence: number;
  capturedAtUtc: string;
  triggerMode: 'AUTO_POLL' | 'MANUAL_EXPORT';
  epistemicLabel: 'SIMULATED_PLACEHOLDER_TELEMETRY';
  pqcWormStatus: {
    lastBatchId: string;
    lastStatus: string;
    lastExecutionUtc: string;
    s3ObjectLockMode: string;
    s3VersioningEnabled: boolean;
    retentionYears: number;
  };
  teeTpmStatus: {
    totalNodes: number;
    verifiedNodes: number;
    pcrMatchCondition: 'TRUE' | 'FALSE';
    attestationDensityPct: number;
  };
  oscalChainStatus: {
    auditEventsLogged: number;
    latestOscalVersion: string;
    deltaOscal: number;
  };
  systemicIndices: {
    s_sys: number;
    g_sri: number;
    c_sri: number;
    p_doom_2026: number;
    p_doom_kernel: number;
    delta_drift: number;
  };
  prevSummaryHash: string;
  sha384Digest: string;
  signatureFips204: string;
}

function deterministicSha384LikeHex(input: string): string {
  const seeds = [0x811c9dc5, 0x9e3779b9, 0x85ebca6b, 0xc2b2ae35, 0x27d4eb2f, 0x165667b1];
  const words = [...seeds];
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    for (let j = 0; j < words.length; j++) {
      words[j] = Math.imul(words[j] ^ (ch + j * 13 + i), 16777619 + j * 2);
    }
  }
  return words
    .map((w) => (w >>> 0).toString(16).padStart(8, '0'))
    .join('')
    .padEnd(96, 'a7c4e9102f3b58d64019ab72c8e1d543');
}

async function computeSha384Hex(input: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(input);
      const buf = await crypto.subtle.digest('SHA-384', encoded);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback below for non-secure test contexts
  }
  return deterministicSha384LikeHex(input);
}

async function safeFetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export function loadLoggedAttestationSummaries(): RealTimeAttestationSummary[] {
  try {
    const raw = localStorage.getItem(COMPLIANCE_AUDIT_LOGGER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLoggedAttestationSummaries(
  entries: RealTimeAttestationSummary[]
): void {
  try {
    localStorage.setItem(
      COMPLIANCE_AUDIT_LOGGER_STORAGE_KEY,
      JSON.stringify(entries.slice(0, 60))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export async function collectAndLogAttestationSummary(
  triggerMode: 'AUTO_POLL' | 'MANUAL_EXPORT' = 'MANUAL_EXPORT'
): Promise<{
  summary: RealTimeAttestationSummary;
  history: RealTimeAttestationSummary[];
}> {
  const nowIso = new Date().toISOString();

  const [wormStatusJson, monthlyAuditJson, teeStatusJson, telemetrySnapshotJson] =
    await Promise.all([
      safeFetchJson<Record<string, any>>('/vardata/pqc_worm_logger_status.json'),
      safeFetchJson<Record<string, any>>('/vardata/monthly_worm_tee_compliance_report_latest.json'),
      safeFetchJson<Array<Record<string, any>>>('/vardata/tee_tpm_attestation_status.json'),
      safeFetchJson<Record<string, any>>('/vardata/telemetry_snapshot.json'),
    ]);

  let oscalAuditCount = 2;
  let latestOscalVersion = '1.2.3';
  try {
    const rawOscal = localStorage.getItem(OSCAL_AUDIT_LOG_STORAGE_KEY);
    if (rawOscal) {
      const parsedOscal = JSON.parse(rawOscal);
      if (Array.isArray(parsedOscal)) {
        oscalAuditCount = parsedOscal.length;
        if (parsedOscal[0]?.oscalVersion) {
          latestOscalVersion = String(parsedOscal[0].oscalVersion);
        }
      }
    }
  } catch {
    // ignore
  }

  const teeNodes = Array.isArray(teeStatusJson) ? teeStatusJson : [];
  const verifiedNodes =
    teeNodes.length > 0
      ? teeNodes.filter(
          (n) =>
            String(n.pcr_match).toUpperCase() === 'TRUE' &&
            n.expected_digest === n.observed_digest
        ).length
      : 7;
  const totalNodes = teeNodes.length > 0 ? teeNodes.length : 7;
  const allPcrMatch = totalNodes > 0 && verifiedNodes === totalNodes;

  const prevHistory = loadLoggedAttestationSummaries();
  const sequence =
    prevHistory.length > 0
      ? Math.max(...prevHistory.map((h) => h.sequence)) + 1
      : 1;
  const prevSummaryHash =
    prevHistory.length > 0
      ? prevHistory[0].sha384Digest
      : '0000000000000000000000000000000000000000000000000000000000000000';

  const corePayload = {
    logId: `ATT-LOG-${String(sequence).padStart(4, '0')}`,
    sequence,
    capturedAtUtc: nowIso,
    triggerMode,
    epistemicLabel: 'SIMULATED_PLACEHOLDER_TELEMETRY' as const,
    pqcWormStatus: {
      lastBatchId: String(
        wormStatusJson?.last_batch_id ?? 'BATCH-PQC-20261202115520-0012'
      ),
      lastStatus: String(wormStatusJson?.last_status ?? 'SUCCESS'),
      lastExecutionUtc: String(
        wormStatusJson?.last_execution ?? '2026-12-02T11:55:20.138840+00:00'
      ),
      s3ObjectLockMode: String(
        monthlyAuditJson?.executive_kpis?.s3_default_retention_mode ?? 'COMPLIANCE'
      ),
      s3VersioningEnabled: Boolean(
        monthlyAuditJson?.executive_kpis?.s3_versioning_enabled ?? true
      ),
      retentionYears: Number(
        monthlyAuditJson?.executive_kpis?.s3_retention_years ?? 10
      ),
    },
    teeTpmStatus: {
      totalNodes,
      verifiedNodes,
      pcrMatchCondition: allPcrMatch ? ('TRUE' as const) : ('FALSE' as const),
      attestationDensityPct: Number(((verifiedNodes / totalNodes) * 100).toFixed(2)),
    },
    oscalChainStatus: {
      auditEventsLogged: oscalAuditCount,
      latestOscalVersion,
      deltaOscal: Number(
        telemetrySnapshotJson?.delta_oscal ?? baselineTelemetry.delta_oscal
      ),
    },
    systemicIndices: {
      s_sys: Number(telemetrySnapshotJson?.s_sys ?? baselineTelemetry.s_sys),
      g_sri: Number(telemetrySnapshotJson?.g_sri ?? baselineTelemetry.g_sri),
      c_sri: Number(telemetrySnapshotJson?.c_sri ?? baselineTelemetry.c_sri),
      p_doom_2026: Number(
        telemetrySnapshotJson?.p_doom_2026 ?? baselineTelemetry.p_doom_2026
      ),
      p_doom_kernel: Number(
        telemetrySnapshotJson?.p_doom_kernel ?? 0.00018
      ),
      delta_drift: Number(
        telemetrySnapshotJson?.delta_drift ?? baselineTelemetry.delta_drift
      ),
    },
    prevSummaryHash,
  };

  const sha384Digest = await computeSha384Hex(JSON.stringify(corePayload));
  const summary: RealTimeAttestationSummary = {
    ...corePayload,
    sha384Digest,
    signatureFips204: `mldsa87_${sha384Digest.slice(0, 64)}`,
  };

  const updatedHistory = [summary, ...prevHistory].slice(0, 60);
  saveLoggedAttestationSummaries(updatedHistory);

  return { summary, history: updatedHistory };
}

export async function exportRealTimeAttestationSummary(
  format: 'JSON' | 'CSV' | 'PDF'
): Promise<{ fileName: string; summary: RealTimeAttestationSummary; count: number }> {
  const { summary, history } = await collectAndLogAttestationSummary('MANUAL_EXPORT');
  const dateSlug = new Date().toISOString().slice(0, 10);

  if (format === 'JSON') {
    const fileName = `OmniSentinel-Attestation-Summary-${dateSlug}.json`;
    const bundle = {
      service: 'complianceAuditLoggerService.ts',
      exportedAtUtc: new Date().toISOString(),
      epistemicNotice:
        'GIEN constructs are [FICTIONAL]; telemetry values are [SIMULATED — PLACEHOLDER VALUES ONLY].',
      latestSummary: summary,
      recentAuditChain: history.slice(0, 25),
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    return { fileName, summary, count: history.length };
  }

  if (format === 'CSV') {
    const fileName = `OmniSentinel-Attestation-Summary-${dateSlug}.csv`;
    const headers = [
      'logId',
      'sequence',
      'capturedAtUtc',
      'triggerMode',
      'pcrMatch',
      'teeVerifiedNodes',
      'lastWormBatchId',
      's3ObjectLockMode',
      's3VersioningEnabled',
      's_sys',
      'g_sri',
      'p_doom_kernel',
      'delta_drift',
      'delta_oscal',
      'sha384Digest',
    ];
    const rows = history.slice(0, 25).map((entry) =>
      [
        entry.logId,
        entry.sequence,
        entry.capturedAtUtc,
        entry.triggerMode,
        entry.teeTpmStatus.pcrMatchCondition,
        `${entry.teeTpmStatus.verifiedNodes}/${entry.teeTpmStatus.totalNodes}`,
        entry.pqcWormStatus.lastBatchId,
        entry.pqcWormStatus.s3ObjectLockMode,
        entry.pqcWormStatus.s3VersioningEnabled,
        entry.systemicIndices.s_sys,
        entry.systemicIndices.g_sri,
        entry.systemicIndices.p_doom_kernel,
        entry.systemicIndices.delta_drift,
        entry.oscalChainStatus.deltaOscal,
        entry.sha384Digest,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    return { fileName, summary, count: history.length };
  }

  // PDF Export
  const fileName = `OmniSentinel-Attestation-Summary-${dateSlug}.pdf`;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(34, 211, 238);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('OMNI-SENTINEL AUTOMATED COMPLIANCE ATTESTATION SUMMARY', 14, 12);
  doc.setTextColor(203, 213, 225);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    `Log ID: ${summary.logId} | Captured UTC: ${summary.capturedAtUtc} | [SIMULATED TELEMETRY]`,
    14,
    20
  );

  let y = 38;
  const lines = [
    `<title>Omni-Sentinel Real-Time Attestation Summary (${summary.logId})</title>`,
    `<abstract>Automated attestation snapshot linking TEE/TPM PCR_MATCH=${summary.teeTpmStatus.pcrMatchCondition}, PQC WORM batch ${summary.pqcWormStatus.lastBatchId}, and OSCAL v${summary.oscalChainStatus.latestOscalVersion} delta monitoring.</abstract>`,
    `1. TEE/TPM Attestation: PCR_MATCH=${summary.teeTpmStatus.pcrMatchCondition} (${summary.teeTpmStatus.verifiedNodes}/${summary.teeTpmStatus.totalNodes} nodes, ${summary.teeTpmStatus.attestationDensityPct}%)`,
    `2. PQC WORM S3 Object Lock: Batch ${summary.pqcWormStatus.lastBatchId} (${summary.pqcWormStatus.lastStatus}) | Mode: ${summary.pqcWormStatus.s3ObjectLockMode} (${summary.pqcWormStatus.retentionYears}Y) | Versioning: ${summary.pqcWormStatus.s3VersioningEnabled}`,
    `3. OSCAL Chain Integrity: ${summary.oscalChainStatus.auditEventsLogged} events | Delta_OSCAL=${summary.oscalChainStatus.deltaOscal.toFixed(4)}`,
    `4. Systemic Indices: S_sys=${summary.systemicIndices.s_sys.toFixed(3)} | G-SRI=${summary.systemicIndices.g_sri.toFixed(3)} | C-SRI=${summary.systemicIndices.c_sri.toFixed(3)} | p(doom)_kernel=${summary.systemicIndices.p_doom_kernel.toFixed(6)}`,
    `5. Cryptographic Envelope: SHA-384=${summary.sha384Digest.slice(0, 48)}...`,
    `   FIPS 204 ML-DSA-87 (Simulated): ${summary.signatureFips204.slice(0, 48)}...`,
  ];
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9);
  lines.forEach((line) => {
    const wrapped = doc.splitTextToSize(line, 180);
    doc.text(wrapped, 14, y);
    y += wrapped.length * 5.2 + 2;
  });

  doc.save(fileName);
  return { fileName, summary, count: history.length };
}

let activeTimerId: number | null = null;

export function startAutomatedComplianceAuditLogger(
  intervalMs = 60000,
  onLogged?: (payload: {
    summary: RealTimeAttestationSummary;
    history: RealTimeAttestationSummary[];
  }) => void
): () => void {
  if (activeTimerId !== null) {
    window.clearInterval(activeTimerId);
    activeTimerId = null;
  }
  void collectAndLogAttestationSummary('AUTO_POLL').then((res) => {
    onLogged?.(res);
  });
  activeTimerId = window.setInterval(() => {
    void collectAndLogAttestationSummary('AUTO_POLL').then((res) => {
      onLogged?.(res);
    });
  }, Math.max(10000, intervalMs));

  return () => {
    if (activeTimerId !== null) {
      window.clearInterval(activeTimerId);
      activeTimerId = null;
    }
  };
}
