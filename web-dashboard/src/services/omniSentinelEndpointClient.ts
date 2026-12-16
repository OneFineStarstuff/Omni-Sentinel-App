import { telemetry as baselineTelemetry } from '../data/mockData';

export interface EndpointEnclaveNode {
  node_id: string;
  name: string;
  enclave_type: string;
  pcr_register: string;
  expected_digest: string;
  observed_digest: string;
  pcr_match: 'TRUE' | 'FALSE';
  latency_ms: number;
}

export interface EndpointTelemetrySnapshot {
  s_sys: number;
  g_sri: number;
  c_sri: number;
  p_doom_2026: number;
  delta_drift: number;
  delta_oscal?: number;
  timestamp_utc: string;
}

export type EndpointConnectionMode =
  | 'LIVE_API'
  | 'DAEMON_SNAPSHOT'
  | 'LOCAL_BASELINE_FALLBACK';

export interface OmniSentinelPollResult {
  mode: EndpointConnectionMode;
  telemetryEndpointUsed: string;
  attestationEndpointUsed: string;
  fetchedAtUtc: string;
  roundTripMs: number;
  telemetry: EndpointTelemetrySnapshot;
  enclaveNodes: EndpointEnclaveNode[] | null;
  wsStreamUrl: string;
  sseStreamUrl: string;
  endpointsHealth: {
    telemetryOk: boolean;
    attestationOk: boolean;
    telemetryStatus: string;
    attestationStatus: string;
  };
}

export const OMNI_SENTINEL_ENDPOINTS = {
  telemetryApi: '/api/v1/telemetry/systemic-risk',
  telemetryDaemonLocal: 'http://127.0.0.1:8080/api/v1/telemetry/systemic-risk',
  attestationApi: '/api/v1/attestation/tee-tpm',
  attestationDaemonLocal: 'http://127.0.0.1:8080/api/v1/attestation/tee-tpm',
  telemetrySnapshotFallback: '/vardata/telemetry_snapshot.json',
  attestationSnapshotFallback: '/vardata/tee_tpm_attestation_status.json',
  sseStreamUrl: 'http://127.0.0.1:8080/api/v1/telemetry/stream',
  wsStreamUrl: 'ws://localhost:8080/telemetry',
} as const;

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs = 1600
): Promise<{ ok: boolean; data: T | null; statusLabel: string }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return { ok: false, data: null, statusLabel: `HTTP ${res.status}` };
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json') && url.startsWith('/')) {
      // Vite SPA fallback returns text/html for unknown routes
      const text = await res.text();
      if (text.trimStart().startsWith('<')) {
        return { ok: false, data: null, statusLabel: 'SPA_HTML_FALLBACK' };
      }
      return { ok: true, data: JSON.parse(text) as T, statusLabel: 'HTTP 200' };
    }
    const json = (await res.json()) as T;
    return { ok: true, data: json, statusLabel: 'HTTP 200' };
  } catch {
    return { ok: false, data: null, statusLabel: 'UNREACHABLE' };
  } finally {
    window.clearTimeout(timer);
  }
}

function normalizeTelemetryPayload(raw: any): EndpointTelemetrySnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const gSri = Number(raw.g_sri ?? raw.gSri ?? raw.telemetry?.g_sri);
  if (!Number.isFinite(gSri)) return null;
  return {
    s_sys: Number(raw.s_sys ?? raw.sSys ?? baselineTelemetry.s_sys),
    g_sri: gSri,
    c_sri: Number(raw.c_sri ?? raw.cSri ?? baselineTelemetry.c_sri),
    p_doom_2026: Number(raw.p_doom_2026 ?? raw.p_doom ?? baselineTelemetry.p_doom_2026),
    delta_drift: Number(raw.delta_drift ?? baselineTelemetry.delta_drift),
    delta_oscal: Number(raw.delta_oscal ?? baselineTelemetry.delta_oscal),
    timestamp_utc: String(raw.timestamp_utc ?? raw.timestamp ?? new Date().toISOString()),
  };
}

function normalizeEnclaveNodes(raw: any): EndpointEnclaveNode[] | null {
  const list = Array.isArray(raw) ? raw : Array.isArray(raw?.nodes) ? raw.nodes : null;
  if (!list || list.length === 0) return null;
  return list.map((item: any, idx: number) => {
    const pcrMatchRaw = String(item.pcr_match ?? item.pcrMatch ?? 'TRUE').toUpperCase();
    const expected = String(item.expected_digest ?? item.expectedDigest ?? '0x0000');
    const observed = String(item.observed_digest ?? item.observedDigest ?? expected);
    return {
      node_id: String(item.node_id ?? item.nodeId ?? `TEE-NODE-${idx + 1}`),
      name: String(item.name ?? item.enclave_type ?? 'Confidential Enclave Node'),
      enclave_type: String(item.enclave_type ?? item.enclaveType ?? 'TEE_ENCLAVE'),
      pcr_register: String(item.pcr_register ?? item.pcrRegister ?? 'PCR[0,7,10]'),
      expected_digest: expected,
      observed_digest: observed,
      pcr_match: pcrMatchRaw === 'TRUE' && expected === observed ? 'TRUE' : 'FALSE',
      latency_ms: Number(item.latency_ms ?? item.latencyMs ?? 1.0),
    };
  });
}

export async function pollOmniSentinelEndpoints(options?: {
  telemetryUrl?: string;
  attestationUrl?: string;
}): Promise<OmniSentinelPollResult> {
  const startedAt = performance.now();
  const telemetryCandidates = [
    options?.telemetryUrl || OMNI_SENTINEL_ENDPOINTS.telemetryApi,
    OMNI_SENTINEL_ENDPOINTS.telemetryDaemonLocal,
    OMNI_SENTINEL_ENDPOINTS.telemetrySnapshotFallback,
  ];
  const attestationCandidates = [
    options?.attestationUrl || OMNI_SENTINEL_ENDPOINTS.attestationApi,
    OMNI_SENTINEL_ENDPOINTS.attestationDaemonLocal,
    OMNI_SENTINEL_ENDPOINTS.attestationSnapshotFallback,
  ];

  let telemetryData: EndpointTelemetrySnapshot | null = null;
  let telemetryUsed = telemetryCandidates[0];
  let telemetryStatus = 'UNREACHABLE';
  let telemetryIsLiveApi = false;

  for (let i = 0; i < telemetryCandidates.length; i++) {
    const candidate = telemetryCandidates[i];
    const resp = await fetchJsonWithTimeout<any>(candidate);
    if (resp.ok && resp.data) {
      const normalized = normalizeTelemetryPayload(resp.data);
      if (normalized) {
        telemetryData = normalized;
        telemetryUsed = candidate;
        telemetryStatus = resp.statusLabel;
        telemetryIsLiveApi = !candidate.endsWith('.json');
        break;
      }
    }
    telemetryStatus = resp.statusLabel;
  }

  let enclaveNodes: EndpointEnclaveNode[] | null = null;
  let attestationUsed = attestationCandidates[0];
  let attestationStatus = 'UNREACHABLE';
  let attestationIsLiveApi = false;

  for (let i = 0; i < attestationCandidates.length; i++) {
    const candidate = attestationCandidates[i];
    const resp = await fetchJsonWithTimeout<any>(candidate);
    if (resp.ok && resp.data) {
      const normalized = normalizeEnclaveNodes(resp.data);
      if (normalized) {
        enclaveNodes = normalized;
        attestationUsed = candidate;
        attestationStatus = resp.statusLabel;
        attestationIsLiveApi = !candidate.endsWith('.json');
        break;
      }
    }
    attestationStatus = resp.statusLabel;
  }

  const mode: EndpointConnectionMode =
    telemetryIsLiveApi || attestationIsLiveApi
      ? 'LIVE_API'
      : telemetryData || enclaveNodes
      ? 'DAEMON_SNAPSHOT'
      : 'LOCAL_BASELINE_FALLBACK';

  const roundTripMs = Math.max(1, Math.round(performance.now() - startedAt));
  const fetchedAtUtc = new Date().toISOString();

  return {
    mode,
    telemetryEndpointUsed: telemetryUsed,
    attestationEndpointUsed: attestationUsed,
    fetchedAtUtc,
    roundTripMs,
    telemetry: telemetryData ?? {
      s_sys: baselineTelemetry.s_sys,
      g_sri: baselineTelemetry.g_sri,
      c_sri: baselineTelemetry.c_sri,
      p_doom_2026: baselineTelemetry.p_doom_2026,
      delta_drift: baselineTelemetry.delta_drift,
      delta_oscal: baselineTelemetry.delta_oscal,
      timestamp_utc: fetchedAtUtc,
    },
    enclaveNodes,
    wsStreamUrl: OMNI_SENTINEL_ENDPOINTS.wsStreamUrl,
    sseStreamUrl: OMNI_SENTINEL_ENDPOINTS.sseStreamUrl,
    endpointsHealth: {
      telemetryOk: Boolean(telemetryData),
      attestationOk: Boolean(enclaveNodes),
      telemetryStatus,
      attestationStatus,
    },
  };
}
