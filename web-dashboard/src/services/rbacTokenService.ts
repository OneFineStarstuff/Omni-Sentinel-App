import type { UserRole } from '../context/GovernanceContext';

export type RoutePermissionScope =
  | 'monitoring:read'
  | 'monitoring:write'
  | 'webhook:dispatch'
  | 'webhook:inspect'
  | 'export:download'
  | 'zkp:verify'
  | 'remediate:execute';

export const ROLE_PERMISSION_MATRIX: Record<UserRole, readonly RoutePermissionScope[]> = {
  REGULATOR: [
    'monitoring:read',
    'monitoring:write',
    'webhook:dispatch',
    'webhook:inspect',
    'export:download',
    'zkp:verify',
    'remediate:execute',
  ],
  SECOPS: [
    'monitoring:read',
    'monitoring:write',
    'webhook:dispatch',
    'webhook:inspect',
    'export:download',
    'zkp:verify',
    'remediate:execute',
  ],
  CHIEF_RISK_OFFICER: [
    'monitoring:read',
    'webhook:inspect',
    'export:download',
    'zkp:verify',
  ],
  AI_SAFETY_ENGINEER: [
    'monitoring:read',
    'zkp:verify',
  ],
  AUDITOR: [
    'monitoring:read',
    'webhook:inspect',
    'export:download',
    'zkp:verify',
  ],
};

export interface ParsedTokenClaims {
  sub?: string;
  role?: string;
  scopes?: string[];
  exp?: number;
  iss?: string;
  format: 'JWT' | 'OPAQUE_BEARER' | 'INVALID';
  expired: boolean;
}

export interface BackendAuthVerifyResult {
  authenticated: boolean;
  authMode: 'ENFORCED' | 'PREVIEW_UNCONFIGURED';
  role?: string;
  scopes: string[];
  expiresAtUtc?: string | null;
  subject?: string;
  message: string;
  checkedAtUtc: string;
}

export interface AuthSessionSnapshot {
  hasToken: boolean;
  tokenPreview: string | null;
  claims: ParsedTokenClaims | null;
  backendStatus: 'UNCHECKED' | 'VALID' | 'INVALID' | 'PREVIEW_OPEN' | 'UNREACHABLE';
  backendMode: 'UNKNOWN' | 'ENFORCED' | 'PREVIEW_UNCONFIGURED';
  backendMessage: string | null;
  backendScopes: string[];
  lastCheckedUtc: string | null;
}

type SessionListener = (snapshot: AuthSessionSnapshot) => void;

// Held strictly in JS memory — never persisted to localStorage or sessionStorage.
let inMemoryBearerToken: string | null = null;
let firebaseIdToken: string | null = null;
let lastBackendResult: BackendAuthVerifyResult | null = null;
let lastBackendStatus: AuthSessionSnapshot['backendStatus'] = 'UNCHECKED';
const listeners = new Set<SessionListener>();

function decodeBase64UrlSegment(segment: string): Record<string, unknown> | null {
  try {
    const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
    const mod = padded.length % 4;
    const normalized = mod === 0 ? padded : padded + '='.repeat(4 - mod);
    const decoded = atob(normalized);
    const parsed = JSON.parse(decoded);
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function parseBearerTokenClaims(rawToken: string | null): ParsedTokenClaims | null {
  if (!rawToken) return null;
  const trimmed = rawToken.trim().replace(/^Bearer\s+/i, '');
  if (!trimmed || trimmed.length < 12) {
    return { format: 'INVALID', expired: true };
  }
  const parts = trimmed.split('.');
  if (parts.length === 3) {
    const payload = decodeBase64UrlSegment(parts[1]);
    if (!payload) return { format: 'INVALID', expired: true };
    const exp = typeof payload.exp === 'number' ? payload.exp : undefined;
    const nowSec = Math.floor(Date.now() / 1000);
    const expired = typeof exp === 'number' ? exp <= nowSec : false;
    const scopes = Array.isArray(payload.scopes)
      ? payload.scopes.map((s) => String(s))
      : typeof payload.scope === 'string'
      ? payload.scope.split(/\s+/).filter(Boolean)
      : undefined;
    return {
      format: 'JWT',
      sub: typeof payload.sub === 'string' ? payload.sub : undefined,
      role: typeof payload.role === 'string' ? payload.role : undefined,
      scopes,
      exp,
      iss: typeof payload.iss === 'string' ? payload.iss : undefined,
      expired,
    };
  }
  return {
    format: 'OPAQUE_BEARER',
    expired: false,
  };
}

function maskTokenPreview(token: string | null): string | null {
  if (!token) return null;
  const clean = token.trim().replace(/^Bearer\s+/i, '');
  if (clean.length <= 8) return '••••';
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
}

function buildSnapshot(): AuthSessionSnapshot {
  const active = getActiveBearerToken();
  return {
    hasToken: Boolean(active),
    tokenPreview: maskTokenPreview(active),
    claims: parseBearerTokenClaims(active),
    backendStatus: lastBackendStatus,
    backendMode: lastBackendResult?.authMode ?? 'UNKNOWN',
    backendMessage: lastBackendResult?.message ?? null,
    backendScopes: lastBackendResult?.scopes ?? [],
    lastCheckedUtc: lastBackendResult?.checkedAtUtc ?? null,
  };
}

function emit(): void {
  const snap = buildSnapshot();
  listeners.forEach((cb) => cb(snap));
}

export function getActiveBearerToken(): string | null {
  return inMemoryBearerToken || firebaseIdToken || null;
}

export function setInMemoryOperatorToken(token: string | null): AuthSessionSnapshot {
  const cleaned = token ? token.trim().replace(/^Bearer\s+/i, '') : '';
  inMemoryBearerToken = cleaned.length > 0 ? cleaned : null;
  lastBackendStatus = 'UNCHECKED';
  lastBackendResult = null;
  emit();
  return buildSnapshot();
}

export function setFirebaseSessionIdToken(token: string | null): void {
  firebaseIdToken = token && token.trim().length > 0 ? token.trim() : null;
  emit();
}

export function getAuthHeaders(): Record<string, string> {
  const token = getActiveBearerToken();
  const headers: Record<string, string> = {
    'X-Requested-With': 'OmniSentinelDashboard',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export function hasRolePermission(role: UserRole, scope: RoutePermissionScope): boolean {
  const granted = ROLE_PERMISSION_MATRIX[role] ?? [];
  return granted.includes(scope);
}

export function hasAllPermissions(
  role: UserRole,
  requiredScopes?: readonly RoutePermissionScope[]
): boolean {
  if (!requiredScopes || requiredScopes.length === 0) return true;
  return requiredScopes.every((scope) => hasRolePermission(role, scope));
}

export function getAuthSessionSnapshot(): AuthSessionSnapshot {
  return buildSnapshot();
}

export function subscribeAuthSession(listener: SessionListener): () => void {
  listeners.add(listener);
  listener(buildSnapshot());
  return () => {
    listeners.delete(listener);
  };
}

export async function validateTokenWithBackend(
  overrideToken?: string | null,
  requiredScope?: RoutePermissionScope
): Promise<BackendAuthVerifyResult> {
  const candidate =
    overrideToken !== undefined
      ? overrideToken
        ? overrideToken.trim().replace(/^Bearer\s+/i, '')
        : null
      : getActiveBearerToken();

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Requested-With': 'OmniSentinelDashboard',
  };
  if (candidate) {
    headers.Authorization = `Bearer ${candidate}`;
  }

  const query = requiredScope ? `?scope=${encodeURIComponent(requiredScope)}` : '';
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(`/api/vardata/auth/verify${query}`, {
      method: 'GET',
      headers,
      signal: controller.signal,
      cache: 'no-store',
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const authMode =
      data.auth_mode === 'ENFORCED' ? 'ENFORCED' : 'PREVIEW_UNCONFIGURED';
    const result: BackendAuthVerifyResult = {
      authenticated: res.ok && Boolean(data.authenticated),
      authMode,
      role: typeof data.role === 'string' ? data.role : undefined,
      scopes: Array.isArray(data.scopes) ? data.scopes.map((s) => String(s)) : [],
      expiresAtUtc: typeof data.expires_at_utc === 'string' ? data.expires_at_utc : null,
      subject: typeof data.subject === 'string' ? data.subject : undefined,
      message:
        typeof data.message === 'string'
          ? data.message
          : res.ok
          ? 'Token verified by backend.'
          : `HTTP ${res.status}: Access denied.`,
      checkedAtUtc: new Date().toISOString(),
    };
    lastBackendResult = result;
    if (res.ok && authMode === 'PREVIEW_UNCONFIGURED') {
      lastBackendStatus = 'PREVIEW_OPEN';
    } else if (res.ok && result.authenticated) {
      lastBackendStatus = 'VALID';
    } else {
      lastBackendStatus = 'INVALID';
    }
    emit();
    return result;
  } catch {
    const fallback: BackendAuthVerifyResult = {
      authenticated: false,
      authMode: 'PREVIEW_UNCONFIGURED',
      scopes: [],
      message: 'Backend auth verifier unreachable — running client-side preview guard.',
      checkedAtUtc: new Date().toISOString(),
    };
    lastBackendResult = fallback;
    lastBackendStatus = 'UNREACHABLE';
    emit();
    return fallback;
  } finally {
    window.clearTimeout(timer);
  }
}
