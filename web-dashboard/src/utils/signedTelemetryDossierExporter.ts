import { telemetry as baselineTelemetry } from '../data/mockData';

export interface SignedDiagnosticSamplePayload {
  timestampUtc: string;
  cpuPct: number;
  memoryPct: number;
  memoryUsedGb: number;
  memoryTotalGb: number;
  heartbeatLatencyMs: number;
  clusterHz: number;
  enclavesVerified: number;
  enclavesTotal: number;
  starMoeCpuPct: number;
  zkmlCpuPct: number;
  opaGateCpuPct: number;
}

export interface SignedTelemetryDossierInput {
  sourceComponent: string;
  telemetryIndices?: {
    s_sys?: number;
    g_sri?: number;
    c_sri?: number;
    delta_drift?: number;
    p_doom_2026?: number;
    p_doom_kernel?: number;
  };
  diagnostics?: {
    latestSample: SignedDiagnosticSamplePayload;
    recentSamples: SignedDiagnosticSamplePayload[];
    thresholds: {
      cpuAlertThresholdPct: number;
      memoryAlertThresholdPct: number;
      heartbeatMaxLatencyMs: number;
      maxMissedHeartbeats: number;
    };
    missedHeartbeats: number;
    heartbeatFailureActive: boolean;
  };
  alertEvents?: Array<{
    id: string;
    timestampUtc: string;
    severity: string;
    channel: string;
    message: string;
  }>;
}

export interface SignedTelemetryJsonDossier {
  schema: string;
  exportedAtUtc: string;
  dossierTags: {
    title: string;
    abstract: string;
    contentSummary: string;
  };
  epistemicClassification: {
    fictionalConstructs: string[];
    realStatutesAndStandards: string[];
    placeholderNotice: string;
  };
  sourceComponent: string;
  telemetrySnapshot: {
    s_sys: number;
    g_sri: number;
    c_sri: number;
    cgr_i: number;
    ccr_i: number;
    a_sri: number;
    p_sri: number;
    p_doom_2026: number;
    p_doom_kernel: number;
    delta_drift: number;
    delta_oscal: number;
  };
  systemDiagnostics: SignedTelemetryDossierInput['diagnostics'] | null;
  recentPushAndAlertEvents: SignedTelemetryDossierInput['alertEvents'];
  cryptographicSeal: {
    hashAlgorithm: 'SHA-384';
    signatureAlgorithm: 'NIST FIPS 204 ML-DSA-87 (Simulated Client Seal)';
    sha384Digest: string;
    signatureFips204: string;
  };
}

async function computeSha384Hex(payload: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(payload);
    const digest = await window.crypto.subtle.digest('SHA-384', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash).toString(16).padStart(96, '0');
}

export async function buildSignedTelemetryJsonDossier(
  input: SignedTelemetryDossierInput
): Promise<SignedTelemetryJsonDossier> {
  const exportedAtUtc = new Date().toISOString();
  const telemetrySnapshot = {
    s_sys: input.telemetryIndices?.s_sys ?? baselineTelemetry.s_sys,
    g_sri: input.telemetryIndices?.g_sri ?? baselineTelemetry.g_sri,
    c_sri: input.telemetryIndices?.c_sri ?? baselineTelemetry.c_sri,
    cgr_i: baselineTelemetry.cgr_i,
    ccr_i: baselineTelemetry.ccr_i,
    a_sri: baselineTelemetry.a_sri,
    p_sri: baselineTelemetry.p_sri,
    p_doom_2026: input.telemetryIndices?.p_doom_2026 ?? baselineTelemetry.p_doom_2026,
    p_doom_kernel: input.telemetryIndices?.p_doom_kernel ?? 0.00018,
    delta_drift: input.telemetryIndices?.delta_drift ?? baselineTelemetry.delta_drift,
    delta_oscal: baselineTelemetry.delta_oscal,
  };

  const unsignedCore = {
    schema: 'omni-sentinel.signed-telemetry-dossier.v1',
    exportedAtUtc,
    dossierTags: {
      title: `[FICTIONAL] Omni-Sentinel Real-Time Telemetry & System Diagnostics Signed Dossier (${exportedAtUtc.slice(0, 10)})`,
      abstract:
        'Cryptographically sealed JSON dossier capturing real-time systemic-risk indices, host CPU/memory diagnostics, cognitive cluster heartbeat telemetry, and TEE/TPM PCR_MATCH verification state. All GIEN constructs are [FICTIONAL] and metrics are [SIMULATED — PLACEHOLDER VALUES ONLY].',
      contentSummary: `S_sys=${telemetrySnapshot.s_sys.toFixed(4)}, G-SRI=${telemetrySnapshot.g_sri.toFixed(4)}, CPU=${
        input.diagnostics?.latestSample.cpuPct.toFixed(1) ?? 'N/A'
      }%, Heartbeat=${input.diagnostics?.latestSample.heartbeatLatencyMs.toFixed(2) ?? 'N/A'}ms`,
    },
    epistemicClassification: {
      fictionalConstructs: [
        'GIEN Mesh',
        'Protocol SGR-028',
        'CFE-1.0',
        'StaR-MoE',
        'S_sys / G-SRI / C-SRI / p(doom)_kernel',
      ],
      realStatutesAndStandards: [
        'Regulation (EU) 2024/1689 (EU AI Act)',
        'Regulation (EU) 2022/2554 (DORA)',
        'NIST FIPS 203 / 204 / 205',
        'NIST OSCAL v1.2.3',
      ],
      placeholderNotice: 'SIMULATED — PLACEHOLDER VALUES ONLY — NOT LIVE MEASUREMENTS',
    },
    sourceComponent: input.sourceComponent,
    telemetrySnapshot,
    systemDiagnostics: input.diagnostics ?? null,
    recentPushAndAlertEvents: input.alertEvents ?? [],
  };

  const sha384Digest = await computeSha384Hex(JSON.stringify(unsignedCore));

  return {
    ...unsignedCore,
    cryptographicSeal: {
      hashAlgorithm: 'SHA-384',
      signatureAlgorithm: 'NIST FIPS 204 ML-DSA-87 (Simulated Client Seal)',
      sha384Digest,
      signatureFips204: `mldsa87_${sha384Digest.slice(0, 64)}`,
    },
  };
}

export async function exportSignedTelemetryJsonDossier(
  input: SignedTelemetryDossierInput
): Promise<{ fileName: string; dossier: SignedTelemetryJsonDossier }> {
  const dossier = await buildSignedTelemetryJsonDossier(input);
  const tsSlug = dossier.exportedAtUtc.replace(/[:.]/g, '-').slice(0, 19);
  const fileName = `OmniSentinel-Signed-Telemetry-Dossier-${tsSlug}Z.json`;

  const blob = new Blob([JSON.stringify(dossier, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);

  return { fileName, dossier };
}
