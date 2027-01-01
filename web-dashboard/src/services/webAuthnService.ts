import type { UserRole } from '../context/GovernanceContext';
import { getAuthHeaders, parseBearerTokenClaims, getActiveBearerToken, setInMemoryOperatorToken } from './rbacTokenService';

export type WebAuthnAttachment = 'cross-platform' | 'platform';

export interface WebAuthnVerifyResponse {
  verified: boolean;
  action: 'create' | 'get';
  role: string;
  credential_id?: string;
  user_present: boolean;
  user_verified: boolean;
  origin_matched: boolean;
  rp_id: string;
  escalation_token?: string;
  expires_at_utc?: string;
  message: string;
  verification_level: string;
}

export interface EnrolledSecurityKey {
  credential_id: string;
  label: string;
  attachment: WebAuthnAttachment;
  roles: string[];
  sign_count: number;
  user_verified_on_enroll: boolean;
  created_at_utc: string;
  last_used_at_utc: string | null;
  revoked: boolean;
  revoked_at_utc: string | null;
}

export interface WebAuthnAuditEntry {
  id: string;
  timestampUtc: string;
  event: 'ENROLL' | 'ASSERT_OK' | 'ASSERT_REJECTED' | 'REVOKE';
  credentialId: string;
  role: string;
  detail: string;
}

export interface WebAuthnCredentialsResponse {
  credentials: EnrolledSecurityKey[];
  active_count: number;
  revoked_count: number;
  audit_log: WebAuthnAuditEntry[];
  verification_level: string;
}

export interface WebAuthnStatusState {
  supported: boolean;
  registeredCredentialIds: string[];
  lastVerifiedAtUtc: string | null;
  lastRole: string | null;
  lastUserVerified: boolean;
}

function base64UrlToUint8Array(base64Url: string): Uint8Array {
  const padded = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const mod = padded.length % 4;
  const normalized = mod === 0 ? padded : padded + '='.repeat(4 - mod);
  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function arrayBufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function isWebAuthnSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.credentials?.create) &&
    Boolean(navigator.credentials?.get)
  );
}

interface ChallengePayload {
  challenge_id: string;
  challenge: string;
  rp_id: string;
  rp_name: string;
  timeout: number;
  allow_credentials: string[];
  expires_at_utc: string;
}

async function requestChallenge(params: {
  action: 'create' | 'get';
  targetRole: UserRole;
}): Promise<ChallengePayload> {
  const res = await fetch('/api/vardata/auth/webauthn/challenge', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'OmniSentinelDashboard',
    },
    body: JSON.stringify({
      action: params.action,
      targetRole: params.targetRole,
    }),
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => ({}))) as Partial<ChallengePayload> & { message?: string; error?: string };
  if (!res.ok || !data.challenge || !data.challenge_id) {
    throw new Error(data.message || data.error || `Failed to obtain WebAuthn challenge (HTTP ${res.status}).`);
  }
  return {
    challenge_id: data.challenge_id,
    challenge: data.challenge,
    rp_id: data.rp_id || window.location.hostname,
    rp_name: data.rp_name || 'Omni-Sentinel Governance Console',
    timeout: data.timeout ?? 60000,
    allow_credentials: Array.isArray(data.allow_credentials) ? data.allow_credentials : [],
    expires_at_utc: data.expires_at_utc || new Date(Date.now() + 120000).toISOString(),
  };
}

export async function enrollHardwareSecurityKey(
  targetRole: UserRole,
  attachment: WebAuthnAttachment = 'cross-platform',
  label?: string
): Promise<WebAuthnVerifyResponse> {
  if (!isWebAuthnSupported()) {
    throw new Error('WebAuthn / FIDO2 is unavailable in this browser context (requires HTTPS or localhost).');
  }

  const ch = await requestChallenge({ action: 'create', targetRole });
  const userIdBytes = new Uint8Array(16);
  crypto.getRandomValues(userIdBytes);

  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge: base64UrlToUint8Array(ch.challenge).buffer as ArrayBuffer,
      rp: {
        name: ch.rp_name,
        id: ch.rp_id,
      },
      user: {
        id: userIdBytes.buffer as ArrayBuffer,
        name: `operator-${targetRole.toLowerCase()}@omni-sentinel`,
        displayName: `Omni-Sentinel Operator (${targetRole})`,
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 }, // ES256 (ECDSA P-256)
        { type: 'public-key', alg: -257 }, // RS256
      ],
      authenticatorSelection: {
        authenticatorAttachment: attachment,
        residentKey: 'preferred',
        userVerification: 'preferred',
      },
      timeout: ch.timeout,
      attestation: 'none',
    },
  })) as PublicKeyCredential | null;

  if (!credential) {
    throw new Error('Hardware key registration was cancelled or returned empty credential.');
  }

  const attestationResponse = credential.response as AuthenticatorAttestationResponse;
  const authDataBuffer =
    typeof attestationResponse.getAuthenticatorData === 'function'
      ? attestationResponse.getAuthenticatorData()
      : null;

  const verifyRes = await fetch('/api/vardata/auth/webauthn/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'OmniSentinelDashboard',
    },
    body: JSON.stringify({
      action: 'create',
      challenge_id: ch.challenge_id,
      targetRole,
      label: label?.trim() || undefined,
      attachment,
      credential_id: arrayBufferToBase64Url(credential.rawId),
      client_data_json: arrayBufferToBase64Url(attestationResponse.clientDataJSON),
      authenticator_data: authDataBuffer ? arrayBufferToBase64Url(authDataBuffer) : undefined,
      attestation_object: arrayBufferToBase64Url(attestationResponse.attestationObject),
    }),
    cache: 'no-store',
  });

  const payload = (await verifyRes.json().catch(() => ({}))) as WebAuthnVerifyResponse;
  if (!verifyRes.ok || !payload.verified) {
    throw new Error(payload.message || `Server rejected WebAuthn enrollment (HTTP ${verifyRes.status}).`);
  }

  if (payload.escalation_token) {
    setInMemoryOperatorToken(payload.escalation_token);
  }
  return payload;
}

export async function verifyHardwareSecurityKeyForRole(
  targetRole: UserRole
): Promise<WebAuthnVerifyResponse> {
  if (!isWebAuthnSupported()) {
    throw new Error('WebAuthn / FIDO2 is unavailable in this browser context (requires HTTPS or localhost).');
  }

  const ch = await requestChallenge({ action: 'get', targetRole });
  const allowCredentials: PublicKeyCredentialDescriptor[] = ch.allow_credentials.map((id) => ({
    type: 'public-key',
    id: base64UrlToUint8Array(id).buffer as ArrayBuffer,
  }));

  const assertion = (await navigator.credentials.get({
    publicKey: {
      challenge: base64UrlToUint8Array(ch.challenge).buffer as ArrayBuffer,
      rpId: ch.rp_id,
      allowCredentials: allowCredentials.length > 0 ? allowCredentials : undefined,
      userVerification: 'preferred',
      timeout: ch.timeout,
    },
  })) as PublicKeyCredential | null;

  if (!assertion) {
    throw new Error('Hardware security key verification was cancelled.');
  }

  const assertResponse = assertion.response as AuthenticatorAssertionResponse;
  const verifyRes = await fetch('/api/vardata/auth/webauthn/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'OmniSentinelDashboard',
    },
    body: JSON.stringify({
      action: 'get',
      challenge_id: ch.challenge_id,
      targetRole,
      credential_id: arrayBufferToBase64Url(assertion.rawId),
      client_data_json: arrayBufferToBase64Url(assertResponse.clientDataJSON),
      authenticator_data: arrayBufferToBase64Url(assertResponse.authenticatorData),
      signature: arrayBufferToBase64Url(assertResponse.signature),
    }),
    cache: 'no-store',
  });

  const payload = (await verifyRes.json().catch(() => ({}))) as WebAuthnVerifyResponse;
  if (!verifyRes.ok || !payload.verified) {
    throw new Error(payload.message || `Server rejected WebAuthn assertion (HTTP ${verifyRes.status}).`);
  }

  if (payload.escalation_token) {
    setInMemoryOperatorToken(payload.escalation_token);
  }
  return payload;
}

export async function listEnrolledSecurityKeys(): Promise<WebAuthnCredentialsResponse> {
  const res = await fetch('/api/vardata/auth/webauthn/credentials', {
    method: 'GET',
    headers: { Accept: 'application/json', ...getAuthHeaders() },
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => ({}))) as Partial<WebAuthnCredentialsResponse> & { message?: string };
  if (!res.ok) {
    throw new Error(data.message || `Failed to load security keys (HTTP ${res.status}).`);
  }
  return {
    credentials: Array.isArray(data.credentials) ? data.credentials : [],
    active_count: typeof data.active_count === 'number' ? data.active_count : 0,
    revoked_count: typeof data.revoked_count === 'number' ? data.revoked_count : 0,
    audit_log: Array.isArray(data.audit_log) ? data.audit_log : [],
    verification_level: data.verification_level || 'WEBAUTHN_CHALLENGE_ORIGIN_FLAGS_RPID_CHECK',
  };
}

export async function revokeSecurityKey(
  credentialId: string,
  reason = 'Revoked from Security Key Management Console'
): Promise<{ revoked: boolean; revoked_at_utc?: string; message: string }> {
  const res = await fetch('/api/vardata/auth/webauthn/revoke', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify({ credential_id: credentialId, reason }),
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => ({}))) as {
    revoked?: boolean;
    revoked_at_utc?: string;
    message?: string;
  };
  if (!res.ok || !data.revoked) {
    throw new Error(data.message || `Failed to revoke security key (HTTP ${res.status}).`);
  }
  // Immediately clear active in-memory escalation token if it was issued by the revoked key.
  const active = getActiveBearerToken();
  const claims = parseBearerTokenClaims(active);
  if (claims?.sub && claims.sub === `webauthn:${credentialId.slice(0, 12)}`) {
    setInMemoryOperatorToken(null);
  }
  return {
    revoked: true,
    revoked_at_utc: data.revoked_at_utc,
    message: data.message || 'Security key revoked.',
  };
}

