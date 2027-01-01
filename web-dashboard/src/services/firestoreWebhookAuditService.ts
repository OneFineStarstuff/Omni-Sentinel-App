import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  limit,
} from 'firebase/firestore';
import { getFirebaseClients } from './firestoreRemediationService';
import type {
  WebhookHmacVerifyResponse,
  WebhookTestDeliveryResponse,
} from './vardataApiService';

export type WebhookAuditEntryType =
  | 'DELIVERY'
  | 'BATCH_DELIVERY'
  | 'HMAC_VERIFICATION'
  | 'REPLAY_TEST';

export type WebhookAuditDestinationKind = 'SLACK' | 'PAGERDUTY' | 'GENERIC' | 'LOCAL_HMAC';

export interface WebhookAuditLogEntry {
  id: string;
  deliveryId: string;
  entryType: WebhookAuditEntryType;
  destinationKind: WebhookAuditDestinationKind;
  eventType: string;
  deliveryStatus: string;
  httpStatus: number;
  hmacVerified: boolean;
  hmacMode: string;
  hmacSignaturePrefix: string;
  sha256BodyHash?: string;
  sha3384ProofHash?: string;
  signatureFips204?: string;
  nonce: string;
  latencyMs: number;
  requestPayloadJson: string;
  redactedHeadersJson: string;
  originIp?: string;
  payloadTags?: string[];
  timestampUtc: string;
  firestoreSynced: boolean;
  fromCache?: boolean;
}

const LOCAL_STORAGE_KEY = 'omni_sentinel_webhook_audit_logs_v1';
const MAX_LOCAL_RECORDS = 150;
const SENSITIVE_HEADER_KEYS = [
  'authorization',
  'cookie',
  'set-cookie',
  'x-api-key',
  'x-auth-token',
  'x-secret',
  'proxy-authorization',
];

export const WEBHOOK_AUDIT_UPDATED_EVENT = 'omni-sentinel:webhook-audit-updated';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `wh_${Date.now()}`;
}

export function redactHeadersForAudit(
  headers: Record<string, string> | undefined
): Record<string, string> {
  if (!headers) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    const lower = k.toLowerCase();
    if (SENSITIVE_HEADER_KEYS.some((s) => lower.includes(s))) {
      out[k] = '[REDACTED]';
    } else if (lower.includes('signature') && typeof v === 'string' && v.length > 28) {
      out[k] = `${v.slice(0, 28)}…[sig]`;
    } else {
      out[k] = String(v).slice(0, 256);
    }
  }
  return out;
}

function truncateUtf8(str: string, maxBytes: number): string {
  if (str.length <= maxBytes) return str;
  return `${str.slice(0, maxBytes - 18)}…[truncated]`;
}

function timestampToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function loadLocalWebhookAuditLogs(): WebhookAuditLogEntry[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as WebhookAuditLogEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalWebhookAuditLogs(entries: WebhookAuditLogEntry[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(
      LOCAL_STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_LOCAL_RECORDS))
    );
    window.dispatchEvent(new CustomEvent(WEBHOOK_AUDIT_UPDATED_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

function appendLocalWebhookAuditLog(entry: WebhookAuditLogEntry): void {
  const existing = loadLocalWebhookAuditLogs().filter((e) => e.id !== entry.id);
  saveLocalWebhookAuditLogs([entry, ...existing]);
}

function normalizeDestinationKind(raw?: string): WebhookAuditDestinationKind {
  const up = String(raw ?? 'GENERIC').toUpperCase();
  if (up === 'SLACK' || up === 'PAGERDUTY' || up === 'LOCAL_HMAC') return up;
  return 'GENERIC';
}

export function extractOriginIpFromAuditData(
  payloadJson: string,
  headersJson: string
): string | undefined {
  try {
    const h = JSON.parse(headersJson) as Record<string, unknown>;
    for (const key of Object.keys(h)) {
      const lower = key.toLowerCase();
      if (lower === 'x-forwarded-for' || lower === 'x-real-ip' || lower === 'x-origin-ip') {
        const val = String(h[key] ?? '').split(',')[0].trim();
        if (val) return val.slice(0, 64);
      }
    }
  } catch {
    // ignore invalid header JSON
  }
  try {
    const p = JSON.parse(payloadJson) as Record<string, unknown>;
    const ip = p.origin_ip ?? p.source_ip ?? p.client_ip;
    if (typeof ip === 'string' && ip.trim()) return ip.trim().slice(0, 64);
  } catch {
    // ignore invalid payload JSON
  }
  return undefined;
}

export function extractPayloadTagsFromJson(payloadJson: string): string[] {
  try {
    const p = JSON.parse(payloadJson) as Record<string, unknown>;
    const out = new Set<string>();
    const raw = p.custom_tags ?? p.tags;
    if (Array.isArray(raw)) {
      for (const item of raw) {
        const clean = String(item).trim().toLowerCase();
        if (clean) out.add(clean.slice(0, 48));
      }
    }
    if (typeof p.priority === 'string' && p.priority.trim()) {
      out.add(`priority:${p.priority.trim().toLowerCase()}`);
    }
    return Array.from(out).slice(0, 20);
  } catch {
    return [];
  }
}

export function buildAuditEntryFromDelivery(
  res: WebhookTestDeliveryResponse,
  entryType: WebhookAuditEntryType = 'DELIVERY'
): WebhookAuditLogEntry {
  const safeHeaders = redactHeadersForAudit(res.request_headers);
  const redactedHeadersJson = truncateUtf8(JSON.stringify(safeHeaders), 7500);
  const requestPayloadJson = truncateUtf8(res.canonical_payload_json || '{}', 60000);
  const id = sanitizeId(`${entryType.toLowerCase()}_${res.delivery_id}`);
  return {
    id,
    deliveryId: res.delivery_id.slice(0, 128),
    entryType,
    destinationKind: normalizeDestinationKind(res.destination_kind),
    eventType: String(res.event_type ?? 'WEBHOOK_TEST').slice(0, 120),
    deliveryStatus: String(res.delivery_status ?? 'UNKNOWN').slice(0, 80),
    httpStatus: Math.max(0, Math.min(599, Number(res.http_status ?? 0) || 0)),
    hmacVerified: Boolean(res.server_secret_configured),
    hmacMode: res.server_secret_configured ? 'KEYED_HMAC_SHA256' : 'UNSIGNED_SHA256_FALLBACK',
    hmacSignaturePrefix: String(res.hmac_signature ?? 'none').slice(0, 48),
    sha256BodyHash: res.sha256_body_hash?.slice(0, 128),
    sha3384ProofHash: res.sha3_384_proof_hash?.slice(0, 128),
    signatureFips204: res.signature_fips_204?.slice(0, 160),
    nonce: String(res.nonce || `nonce-${Date.now()}`).slice(0, 128),
    latencyMs: Math.max(0, Number(res.latency_ms ?? 0) || 0),
    requestPayloadJson,
    redactedHeadersJson,
    originIp: extractOriginIpFromAuditData(requestPayloadJson, redactedHeadersJson),
    payloadTags: extractPayloadTagsFromJson(requestPayloadJson),
    timestampUtc: res.timestamp_utc || new Date().toISOString(),
    firestoreSynced: false,
  };
}

export function buildAuditEntryFromHmacVerify(
  verifyRes: WebhookHmacVerifyResponse,
  rawPayload: string,
  providedSignature: string,
  deliveryId?: string
): WebhookAuditLogEntry {
  const nowIso = new Date().toISOString();
  const safeId = sanitizeId(`hmac_${deliveryId ?? 'manual'}_${Date.now()}`);
  return {
    id: safeId,
    deliveryId: (deliveryId ?? `HMAC-${Date.now().toString().slice(-8)}`).slice(0, 128),
    entryType: 'HMAC_VERIFICATION',
    destinationKind: 'LOCAL_HMAC',
    eventType: 'HMAC_SIGNATURE_CHECK',
    deliveryStatus: String(verifyRes.status || (verifyRes.verified ? 'VALID' : 'INVALID')).slice(
      0,
      80
    ),
    httpStatus: verifyRes.verified ? 200 : 401,
    hmacVerified: Boolean(verifyRes.verified),
    hmacMode: String(verifyRes.mode || 'UNKNOWN').slice(0, 64),
    hmacSignaturePrefix: (providedSignature || verifyRes.provided_prefix || 'none').slice(0, 48),
    nonce: `hmac-check-${Date.now().toString(36)}`,
    latencyMs: 0,
    requestPayloadJson: truncateUtf8(rawPayload || '{}', 60000),
    redactedHeadersJson: JSON.stringify({
      'X-Verification-Mode': verifyRes.mode,
      'X-Expected-Prefix': verifyRes.expected_prefix,
      'X-Provided-Prefix': verifyRes.provided_prefix,
    }),
    timestampUtc: nowIso,
    firestoreSynced: false,
  };
}

export function toInspectableDeliveryRecord(
  entry: WebhookAuditLogEntry
): WebhookTestDeliveryResponse {
  let payload: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(entry.requestPayloadJson);
    if (typeof parsed === 'object' && parsed !== null) {
      payload = parsed as Record<string, unknown>;
    }
  } catch {
    payload = { raw: entry.requestPayloadJson };
  }

  let headers: Record<string, string> = {};
  try {
    const parsed = JSON.parse(entry.redactedHeadersJson);
    if (typeof parsed === 'object' && parsed !== null) {
      headers = parsed as Record<string, string>;
    }
  } catch {
    headers = {};
  }

  return {
    ok: !entry.deliveryStatus.startsWith('BLOCKED') && entry.deliveryStatus !== 'INVALID',
    delivery_id: entry.deliveryId,
    test_event_id: entry.deliveryId,
    event_type: entry.eventType,
    destination_kind: entry.destinationKind,
    destination_label: entry.destinationKind,
    endpoint_url: 'audited-record',
    error_detail: null,
    timestamp_utc: entry.timestampUtc,
    unix_timestamp: Math.floor(new Date(entry.timestampUtc).getTime() / 1000) || undefined,
    nonce: entry.nonce,
    hmac_signature: entry.hmacSignaturePrefix,
    sha256_body_hash: entry.sha256BodyHash,
    sha3_384_proof_hash: entry.sha3384ProofHash,
    signature_fips_204: entry.signatureFips204,
    server_secret_configured: entry.hmacMode.startsWith('KEYED'),
    request_headers: headers,
    canonical_payload_json: entry.requestPayloadJson,
    payload,
    delivery_status: entry.deliveryStatus,
    http_status: entry.httpStatus,
    latency_ms: entry.latencyMs,
  };
}

export async function persistWebhookAuditLog(
  entry: WebhookAuditLogEntry,
  userId?: string | null
): Promise<{ syncedToFirestore: boolean; error?: string }> {
  appendLocalWebhookAuditLog(entry);
  if (!userId) {
    return { syncedToFirestore: false };
  }
  try {
    const { db } = getFirebaseClients();
    const safeId = sanitizeId(entry.id);
    const ref = doc(db, 'users', userId, 'webhook_audit_logs', safeId);
    const payload: Record<string, unknown> = {
      userId,
      deliveryId: entry.deliveryId,
      entryType: entry.entryType,
      destinationKind: entry.destinationKind,
      eventType: entry.eventType,
      deliveryStatus: entry.deliveryStatus,
      httpStatus: entry.httpStatus,
      hmacVerified: entry.hmacVerified,
      hmacMode: entry.hmacMode,
      hmacSignaturePrefix: entry.hmacSignaturePrefix,
      nonce: entry.nonce,
      latencyMs: entry.latencyMs,
      requestPayloadJson: entry.requestPayloadJson,
      redactedHeadersJson: entry.redactedHeadersJson,
      timestampUtc: entry.timestampUtc,
      createdAt: serverTimestamp(),
    };
    if (entry.sha256BodyHash) payload.sha256BodyHash = entry.sha256BodyHash;
    if (entry.sha3384ProofHash) payload.sha3384ProofHash = entry.sha3384ProofHash;
    if (entry.signatureFips204) payload.signatureFips204 = entry.signatureFips204;
    if (entry.originIp) payload.originIp = entry.originIp;
    if (entry.payloadTags && entry.payloadTags.length > 0) payload.payloadTags = entry.payloadTags;

    await setDoc(ref, payload);
    appendLocalWebhookAuditLog({ ...entry, firestoreSynced: true });
    return { syncedToFirestore: true };
  } catch (err) {
    return {
      syncedToFirestore: false,
      error: err instanceof Error ? err.message : 'Failed to write webhook audit log to Firestore',
    };
  }
}

export function subscribeWebhookAuditLogs(
  userId: string,
  onLogs: (entries: WebhookAuditLogEntry[]) => void,
  onError: (err: Error) => void
): () => void {
  try {
    const { db } = getFirebaseClients();
    const colRef = collection(db, 'users', userId, 'webhook_audit_logs');
    const q = query(
      colRef,
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    return onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snapshot) => {
        const items: WebhookAuditLogEntry[] = snapshot.docs.map((snap) => {
          const d = snap.data();
          const hasPending = snap.metadata.hasPendingWrites;
          return {
            id: snap.id,
            deliveryId: String(d.deliveryId ?? snap.id),
            entryType: (d.entryType as WebhookAuditEntryType) ?? 'DELIVERY',
            destinationKind: normalizeDestinationKind(String(d.destinationKind ?? 'GENERIC')),
            eventType: String(d.eventType ?? ''),
            deliveryStatus: String(d.deliveryStatus ?? ''),
            httpStatus: Number(d.httpStatus ?? 0),
            hmacVerified: Boolean(d.hmacVerified),
            hmacMode: String(d.hmacMode ?? ''),
            hmacSignaturePrefix: String(d.hmacSignaturePrefix ?? ''),
            sha256BodyHash: d.sha256BodyHash ? String(d.sha256BodyHash) : undefined,
            sha3384ProofHash: d.sha3384ProofHash ? String(d.sha3384ProofHash) : undefined,
            signatureFips204: d.signatureFips204 ? String(d.signatureFips204) : undefined,
            nonce: String(d.nonce ?? ''),
            latencyMs: Number(d.latencyMs ?? 0),
            requestPayloadJson: String(d.requestPayloadJson ?? '{}'),
            redactedHeadersJson: String(d.redactedHeadersJson ?? '{}'),
            timestampUtc: String(d.timestampUtc ?? timestampToIso(d.createdAt)),
            firestoreSynced: !hasPending,
            fromCache: snap.metadata.fromCache,
          };
        });
        onLogs(items);
      },
      (err) => onError(err)
    );
  } catch (err) {
    onError(err instanceof Error ? err : new Error('Firestore subscription failed'));
    return () => {};
  }
}

export async function deleteFirestoreWebhookAuditLog(
  userId: string,
  logId: string
): Promise<void> {
  const { db } = getFirebaseClients();
  const safeId = sanitizeId(logId);
  await deleteDoc(doc(db, 'users', userId, 'webhook_audit_logs', safeId));
}
