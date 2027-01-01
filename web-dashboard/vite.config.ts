import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const API_SCRIPT = path.join(REPO_ROOT, 'sentinel_vardata_api.py');

function runVardataAction(action: string, payload: Record<string, unknown> = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      'python3',
      [API_SCRIPT, '--action', action, '--payload-json', JSON.stringify(payload)],
      { cwd: REPO_ROOT, timeout: 15000, maxBuffer: 10 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) {
          reject(new Error(stderr || err.message));
          return;
        }
        resolve(stdout.trim());
      }
    );
  });
}

function readRequestBody(req: NodeJS.ReadableStream): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => {
      data += String(chunk);
    });
    req.on('end', () => {
      if (!data.trim()) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(data);
        resolve(typeof parsed === 'object' && parsed !== null ? parsed : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

const ROLE_SCOPES: Record<string, string[]> = {
  REGULATOR: ['monitoring:read', 'monitoring:write', 'webhook:dispatch', 'webhook:inspect', 'export:download', 'zkp:verify', 'remediate:execute'],
  SECOPS: ['monitoring:read', 'monitoring:write', 'webhook:dispatch', 'webhook:inspect', 'export:download', 'zkp:verify', 'remediate:execute'],
  CHIEF_RISK_OFFICER: ['monitoring:read', 'webhook:inspect', 'export:download', 'zkp:verify'],
  AI_SAFETY_ENGINEER: ['monitoring:read', 'zkp:verify'],
  AUDITOR: ['monitoring:read', 'webhook:inspect', 'export:download', 'zkp:verify'],
};

const ROUTE_REQUIRED_SCOPE: Record<string, string> = {
  'GET /overview': 'monitoring:read',
  'GET /worm-validation': 'monitoring:read',
  'GET /tee-status': 'monitoring:read',
  'GET /gsri-monitor': 'monitoring:read',
  'GET /schedule-verification': 'monitoring:read',
  'POST /remediate/worm-commit': 'remediate:execute',
  'POST /remediate/run-validator': 'remediate:execute',
  'POST /remediate/tee-restore': 'remediate:execute',
  'POST /remediate/tee-simulate-mismatch': 'remediate:execute',
  'POST /alerts/ack': 'monitoring:write',
  'POST /monitor/evaluate': 'monitoring:write',
  'POST /monitor/verify-worm-tee': 'monitoring:write',
  'POST /webhook/test-delivery': 'webhook:dispatch',
  'POST /webhook/batch-test': 'webhook:dispatch',
  'POST /webhook/verify-hmac': 'webhook:inspect',
  'POST /webhook/test-replay': 'webhook:inspect',
};

const WEBAUTHN_CHALLENGE_TTL_MS = 120_000;
const WEBAUTHN_MAX_CHALLENGES = 200;
const WEBAUTHN_ESCALATION_TTL_MS = 15 * 60 * 1000;
const WEBAUTHN_SESSION_SECRET =
  (process.env.OMNI_SENTINEL_WEBAUTHN_SESSION_SECRET || '').trim() ||
  crypto.randomBytes(32).toString('hex');

interface WebAuthnChallengeRecord {
  challenge: string;
  action: 'create' | 'get';
  targetRole: string;
  rpId: string;
  expiresAt: number;
}

interface WebAuthnCredentialRecord {
  credentialId: string;
  label: string;
  attachment: 'cross-platform' | 'platform';
  roles: Set<string>;
  signCount: number;
  userVerifiedOnEnroll: boolean;
  createdAtUtc: string;
  lastUsedAtUtc: string | null;
  revoked: boolean;
  revokedAtUtc: string | null;
}

interface WebAuthnAuditEntry {
  id: string;
  timestampUtc: string;
  event: 'ENROLL' | 'ASSERT_OK' | 'ASSERT_REJECTED' | 'REVOKE';
  credentialId: string;
  role: string;
  detail: string;
}

const webauthnChallenges = new Map<string, WebAuthnChallengeRecord>();
const webauthnCredentials = new Map<string, WebAuthnCredentialRecord>();
const webauthnAuditLog: WebAuthnAuditEntry[] = [];

function recordWebAuthnAudit(
  event: WebAuthnAuditEntry['event'],
  credentialId: string,
  role: string,
  detail: string
): void {
  webauthnAuditLog.unshift({
    id: crypto.randomUUID(),
    timestampUtc: new Date().toISOString(),
    event,
    credentialId,
    role,
    detail,
  });
  if (webauthnAuditLog.length > 150) {
    webauthnAuditLog.length = 150;
  }
}

function toBase64Url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const mod = padded.length % 4;
  return Buffer.from(mod === 0 ? padded : padded + '='.repeat(4 - mod), 'base64');
}

function constantTimeStringEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

function issueWebAuthnEscalationToken(params: {
  role: string;
  credentialId: string;
  userVerified: boolean;
}): { token: string; expiresAtUtc: string } {
  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = nowSec + Math.floor(WEBAUTHN_ESCALATION_TTL_MS / 1000);
  const payload = {
    sub: `webauthn:${params.credentialId.slice(0, 12)}`,
    role: params.role,
    scopes: ROLE_SCOPES[params.role] || ['monitoring:read'],
    iat: nowSec,
    exp: expSec,
    cred_id: params.credentialId,
    uv: params.userVerified,
  };
  const payloadB64 = toBase64Url(Buffer.from(JSON.stringify(payload), 'utf8'));
  const sig = crypto
    .createHmac('sha256', WEBAUTHN_SESSION_SECRET)
    .update(payloadB64)
    .digest();
  return {
    token: `we.${payloadB64}.${toBase64Url(sig)}`,
    expiresAtUtc: new Date(expSec * 1000).toISOString(),
  };
}

function verifyWebAuthnEscalationToken(
  token: string
): { valid: true; role: string; subject: string; scopes: string[] } | { valid: false; reason: string } {
  if (!token.startsWith('we.')) {
    return { valid: false, reason: 'Not a WebAuthn escalation token.' };
  }
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1] || !parts[2]) {
    return { valid: false, reason: 'Malformed WebAuthn escalation token.' };
  }
  const expectedSig = toBase64Url(
    crypto.createHmac('sha256', WEBAUTHN_SESSION_SECRET).update(parts[1]).digest()
  );
  if (!constantTimeStringEqual(expectedSig, parts[2])) {
    return { valid: false, reason: 'Invalid escalation token signature.' };
  }
  try {
    const payload = JSON.parse(fromBase64Url(parts[1]).toString('utf8')) as Record<string, unknown>;
    const role = String(payload.role || '').toUpperCase();
    const exp = Number(payload.exp || 0);
    if (!role || !(role in ROLE_SCOPES)) {
      return { valid: false, reason: 'Unknown role in escalation token.' };
    }
    if (!Number.isFinite(exp) || exp <= Math.floor(Date.now() / 1000)) {
      return { valid: false, reason: 'WebAuthn escalation token has expired.' };
    }
    const credId = String(payload.cred_id || '');
    if (credId) {
      const registered = webauthnCredentials.get(credId);
      if (registered && registered.revoked) {
        return { valid: false, reason: 'WebAuthn security key has been revoked.' };
      }
    }
    const scopes = Array.isArray(payload.scopes)
      ? payload.scopes.map((s) => String(s))
      : ROLE_SCOPES[role];
    return {
      valid: true,
      role,
      subject: String(payload.sub || `webauthn:${role.toLowerCase()}`),
      scopes,
    };
  } catch {
    return { valid: false, reason: 'Unreadable escalation token payload.' };
  }
}

function resolveRpId(req: any): string {
  const configured = (process.env.OMNI_WEBAUTHN_RP_ID || '').trim();
  if (configured) return configured;
  const rawHost = String(req.headers?.host || 'localhost').trim();
  try {
    const parsed = new URL(`http://${rawHost}`);
    return parsed.hostname || 'localhost';
  } catch {
    return rawHost.split(':')[0] || 'localhost';
  }
}

function pruneWebAuthnChallenges(now: number): void {
  for (const [id, rec] of webauthnChallenges.entries()) {
    if (rec.expiresAt <= now) {
      webauthnChallenges.delete(id);
    }
  }
  while (webauthnChallenges.size >= WEBAUTHN_MAX_CHALLENGES) {
    const oldestKey = webauthnChallenges.keys().next().value;
    if (!oldestKey) break;
    webauthnChallenges.delete(oldestKey);
  }
}

function handleWebAuthnChallenge(req: any, body: Record<string, unknown>): { status: number; body: Record<string, unknown> } {
  const action = body.action === 'get' ? 'get' : body.action === 'create' ? 'create' : null;
  const targetRole = String(body.targetRole || '').trim().toUpperCase();
  if (!action) {
    return { status: 400, body: { message: "Invalid WebAuthn action; expected 'create' or 'get'." } };
  }
  if (!targetRole || !(targetRole in ROLE_SCOPES)) {
    return { status: 400, body: { message: `Invalid targetRole '${targetRole}'.` } };
  }
  const now = Date.now();
  pruneWebAuthnChallenges(now);
  const challengeId = crypto.randomUUID();
  const challenge = toBase64Url(crypto.randomBytes(32));
  const rpId = resolveRpId(req);
  const expiresAt = now + WEBAUTHN_CHALLENGE_TTL_MS;

  webauthnChallenges.set(challengeId, {
    challenge,
    action,
    targetRole,
    rpId,
    expiresAt,
  });

  const allowCredentials: string[] = [];
  if (action === 'get') {
    for (const cred of webauthnCredentials.values()) {
      if (cred.roles.has(targetRole)) {
        allowCredentials.push(cred.credentialId);
      }
    }
  }

  return {
    status: 200,
    body: {
      challenge_id: challengeId,
      challenge,
      rp_id: rpId,
      rp_name: 'Omni-Sentinel Governance Console',
      timeout: 60000,
      allow_credentials: allowCredentials,
      expires_at_utc: new Date(expiresAt).toISOString(),
    },
  };
}

function handleWebAuthnVerify(req: any, body: Record<string, unknown>): { status: number; body: Record<string, unknown> } {
  const action = body.action === 'get' ? 'get' : body.action === 'create' ? 'create' : null;
  const challengeId = String(body.challenge_id || '').trim();
  const targetRole = String(body.targetRole || '').trim().toUpperCase();
  const credentialId = String(body.credential_id || '').trim();
  const clientDataB64 = String(body.client_data_json || '').trim();
  const authDataB64 = String(body.authenticator_data || '').trim();
  const signatureB64 = String(body.signature || '').trim();

  if (!action || !challengeId || !targetRole || !credentialId || !clientDataB64) {
    return { status: 400, body: { verified: false, message: 'Missing required WebAuthn verification fields.' } };
  }

  // Single-use challenge consumption (delete immediately before validation).
  const record = webauthnChallenges.get(challengeId);
  webauthnChallenges.delete(challengeId);
  if (!record || record.expiresAt <= Date.now()) {
    return { status: 401, body: { verified: false, message: 'WebAuthn challenge is missing, already used, or expired.' } };
  }
  if (record.action !== action || record.targetRole !== targetRole) {
    return { status: 401, body: { verified: false, message: 'WebAuthn challenge does not match requested action or role.' } };
  }

  let clientData: Record<string, unknown>;
  try {
    clientData = JSON.parse(fromBase64Url(clientDataB64).toString('utf8')) as Record<string, unknown>;
  } catch {
    return { status: 400, body: { verified: false, message: 'Invalid clientDataJSON encoding.' } };
  }

  const expectedType = action === 'create' ? 'webauthn.create' : 'webauthn.get';
  if (clientData.type !== expectedType) {
    return { status: 401, body: { verified: false, message: `Unexpected WebAuthn type '${String(clientData.type)}'.` } };
  }
  const clientChallenge = String(clientData.challenge || '');
  if (!constantTimeStringEqual(clientChallenge, record.challenge)) {
    return { status: 401, body: { verified: false, message: 'WebAuthn challenge mismatch.' } };
  }

  const originRaw = String(clientData.origin || '').trim();
  let originMatched = false;
  try {
    const parsedOrigin = new URL(originRaw);
    const reqOrigin = String(req.headers?.origin || '').trim();
    const isSecureContext =
      parsedOrigin.protocol === 'https:' ||
      parsedOrigin.hostname === 'localhost' ||
      parsedOrigin.hostname === '127.0.0.1';
    const matchesRpId =
      parsedOrigin.hostname === record.rpId ||
      parsedOrigin.hostname.endsWith(`.${record.rpId}`);
    const matchesHeader = !reqOrigin || originRaw === reqOrigin;
    originMatched = isSecureContext && matchesRpId && matchesHeader;
  } catch {
    originMatched = false;
  }
  if (!originMatched) {
    return { status: 401, body: { verified: false, origin_matched: false, message: `WebAuthn origin '${originRaw}' does not match RP ID '${record.rpId}'.` } };
  }

  let userPresent = false;
  let userVerified = false;
  let signCount = 0;

  if (action === 'get' && !authDataB64) {
    return { status: 400, body: { verified: false, message: 'Missing authenticatorData for WebAuthn assertion.' } };
  }
  if (authDataB64) {
    const authData = fromBase64Url(authDataB64);
    if (authData.length < 37) {
      return { status: 400, body: { verified: false, message: 'authenticatorData is truncated (< 37 bytes).' } };
    }
    const rpIdHash = authData.subarray(0, 32);
    const expectedRpHash = crypto.createHash('sha256').update(record.rpId, 'utf8').digest();
    if (!crypto.timingSafeEqual(rpIdHash, expectedRpHash)) {
      return { status: 401, body: { verified: false, message: 'RP ID hash mismatch in authenticatorData.' } };
    }
    const flags = authData[32];
    userPresent = (flags & 0x01) === 0x01;
    userVerified = (flags & 0x04) === 0x04;
    signCount = authData.readUInt32BE(33);
    if (!userPresent) {
      return { status: 401, body: { verified: false, user_present: false, message: 'User Presence (UP) flag was not asserted by the authenticator.' } };
    }
  }

  const labelRaw = String(body.label || '').trim().slice(0, 80);
  const attachment: 'cross-platform' | 'platform' =
    body.attachment === 'platform' ? 'platform' : 'cross-platform';

  if (action === 'create') {
    const existing = webauthnCredentials.get(credentialId);
    const nowIso = new Date().toISOString();
    if (existing) {
      if (existing.revoked) {
        recordWebAuthnAudit('ASSERT_REJECTED', credentialId, targetRole, 'Attempted to reuse revoked credential ID.');
        return { status: 403, body: { verified: false, message: 'This security key was revoked. Use a different key or authenticator.' } };
      }
      existing.roles.add(targetRole);
      existing.signCount = Math.max(existing.signCount, signCount);
      existing.lastUsedAtUtc = nowIso;
      if (labelRaw) existing.label = labelRaw;
    } else {
      webauthnCredentials.set(credentialId, {
        credentialId,
        label: labelRaw || (attachment === 'platform' ? 'Platform Biometric Passkey' : 'Hardware Security Key'),
        attachment,
        roles: new Set([targetRole]),
        signCount,
        userVerifiedOnEnroll: userVerified,
        createdAtUtc: nowIso,
        lastUsedAtUtc: nowIso,
        revoked: false,
        revokedAtUtc: null,
      });
    }
    recordWebAuthnAudit('ENROLL', credentialId, targetRole, `Enrolled ${attachment} key (${labelRaw || 'unnamed'}).`);
  } else {
    const registered = webauthnCredentials.get(credentialId);
    if (!registered) {
      recordWebAuthnAudit('ASSERT_REJECTED', credentialId, targetRole, 'Unregistered credential presented.');
      return { status: 401, body: { verified: false, message: 'Security key is not enrolled on this server. Enroll it first.' } };
    }
    if (registered.revoked) {
      recordWebAuthnAudit('ASSERT_REJECTED', credentialId, targetRole, 'Revoked credential presented.');
      return { status: 401, body: { verified: false, message: 'Security key has been revoked and cannot escalate roles.' } };
    }
    if (!registered.roles.has(targetRole)) {
      recordWebAuthnAudit('ASSERT_REJECTED', credentialId, targetRole, `Key lacks role ${targetRole}.`);
      return { status: 403, body: { verified: false, message: `Security key is not authorized for role ${targetRole}. Enroll it for ${targetRole} first.` } };
    }
    if (!signatureB64) {
      recordWebAuthnAudit('ASSERT_REJECTED', credentialId, targetRole, 'Missing assertion signature.');
      return { status: 400, body: { verified: false, message: 'Missing WebAuthn assertion signature.' } };
    }
    if ((registered.signCount > 0 || signCount > 0) && signCount <= registered.signCount) {
      recordWebAuthnAudit('ASSERT_REJECTED', credentialId, targetRole, 'Signature counter did not advance.');
      return { status: 401, body: { verified: false, message: 'Authenticator signature counter did not advance (possible cloned key).' } };
    }
    registered.signCount = signCount;
    registered.lastUsedAtUtc = new Date().toISOString();
    recordWebAuthnAudit('ASSERT_OK', credentialId, targetRole, `Verified assertion (UV=${userVerified}, signCount=${signCount}).`);
  }

  const { token, expiresAtUtc } = issueWebAuthnEscalationToken({
    role: targetRole,
    credentialId,
    userVerified,
  });

  return {
    status: 200,
    body: {
      verified: true,
      action,
      role: targetRole,
      credential_id: credentialId,
      user_present: userPresent,
      user_verified: userVerified,
      origin_matched: originMatched,
      rp_id: record.rpId,
      escalation_token: token,
      expires_at_utc: expiresAtUtc,
      verification_level: 'WEBAUTHN_CHALLENGE_ORIGIN_FLAGS_RPID_CHECK',
      message:
        action === 'create'
          ? `Security key enrolled for ${targetRole} (challenge, origin, RP ID hash & flags verified). Full COSE/ECDSA P-256 signature verification requires a dedicated WebAuthn server library in production.`
          : `Hardware key assertion accepted for ${targetRole} (challenge, origin, RP ID hash, UP/UV flags & signCount verified). Full COSE/ECDSA P-256 signature verification requires a dedicated WebAuthn server library in production.`,
    },
  };
}

function handleWebAuthnListCredentials(): { status: number; body: Record<string, unknown> } {
  const credentials = Array.from(webauthnCredentials.values()).map((c) => ({
    credential_id: c.credentialId,
    label: c.label,
    attachment: c.attachment,
    roles: Array.from(c.roles),
    sign_count: c.signCount,
    user_verified_on_enroll: c.userVerifiedOnEnroll,
    created_at_utc: c.createdAtUtc,
    last_used_at_utc: c.lastUsedAtUtc,
    revoked: c.revoked,
    revoked_at_utc: c.revokedAtUtc,
  }));
  return {
    status: 200,
    body: {
      credentials,
      active_count: credentials.filter((c) => !c.revoked).length,
      revoked_count: credentials.filter((c) => c.revoked).length,
      audit_log: webauthnAuditLog.slice(0, 50),
      verification_level: 'WEBAUTHN_CHALLENGE_ORIGIN_FLAGS_RPID_CHECK',
    },
  };
}

function handleWebAuthnRevokeCredential(body: Record<string, unknown>): { status: number; body: Record<string, unknown> } {
  const credentialId = String(body.credential_id || '').trim();
  const reason = String(body.reason || 'Revoked by operator').trim().slice(0, 120);
  if (!credentialId) {
    return { status: 400, body: { revoked: false, message: 'Missing credential_id.' } };
  }
  const existing = webauthnCredentials.get(credentialId);
  if (!existing) {
    return { status: 404, body: { revoked: false, message: 'Security key not found.' } };
  }
  existing.revoked = true;
  existing.revokedAtUtc = new Date().toISOString();
  recordWebAuthnAudit('REVOKE', credentialId, Array.from(existing.roles).join(','), reason);
  return {
    status: 200,
    body: {
      revoked: true,
      credential_id: credentialId,
      revoked_at_utc: existing.revokedAtUtc,
      message: `Security key '${existing.label}' revoked. Any active escalation tokens minted from it are now invalidated.`,
    },
  };
}

function authorizeMiddlewareRequest(
  req: any,
  requiredScope?: string
): { status: number; body: Record<string, unknown> } {
  const header = String(req.headers?.authorization || '').trim();
  const bearerToken = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '';

  // Always verify WebAuthn escalation tokens if presented.
  if (bearerToken.startsWith('we.')) {
    const escalated = verifyWebAuthnEscalationToken(bearerToken);
    if (!escalated.valid) {
      return {
        status: 401,
        body: { authenticated: false, auth_mode: 'WEBAUTHN_ESCALATION', scopes: [], message: escalated.reason },
      };
    }
    if (requiredScope && !escalated.scopes.includes(requiredScope) && !escalated.scopes.includes('*')) {
      return {
        status: 403,
        body: {
          authenticated: false,
          auth_mode: 'WEBAUTHN_ESCALATION',
          role: escalated.role,
          scopes: escalated.scopes,
          message: `Escalated role ${escalated.role} lacks required scope '${requiredScope}'.`,
        },
      };
    }
    return {
      status: 200,
      body: {
        authenticated: true,
        auth_mode: 'WEBAUTHN_ESCALATION',
        role: escalated.role,
        subject: escalated.subject,
        scopes: escalated.scopes,
        message: `Authenticated via WebAuthn escalation as ${escalated.role}.`,
      },
    };
  }

  const entries: Array<{ token: string; role: string; scopes: string[]; subject: string }> = [];
  const rawJson = (process.env.OMNI_SENTINEL_API_TOKENS_JSON || '').trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed && typeof parsed === 'object') {
        for (const [tok, meta] of Object.entries(parsed as Record<string, any>)) {
          if (typeof tok !== 'string' || tok.trim().length < 8) continue;
          if (meta && typeof meta === 'object') {
            const role = String(meta.role || 'AUDITOR').toUpperCase();
            const scopes = Array.isArray(meta.scopes)
              ? meta.scopes.map((s: any) => String(s))
              : ROLE_SCOPES[role] || ['monitoring:read'];
            entries.push({ token: tok.trim(), role, scopes, subject: String(meta.subject || role.toLowerCase()) });
          } else if (typeof meta === 'string') {
            const role = meta.toUpperCase();
            entries.push({ token: tok.trim(), role, scopes: ROLE_SCOPES[role] || ['monitoring:read'], subject: role.toLowerCase() });
          }
        }
      }
    } catch {
      // ignore malformed env JSON
    }
  }
  const single = (process.env.OMNI_SENTINEL_OPERATOR_TOKEN || '').trim();
  if (single) {
    entries.push({ token: single, role: 'SECOPS', scopes: ROLE_SCOPES.SECOPS, subject: 'env-operator' });
  }
  const enforced = entries.length > 0 || process.env.OMNI_SENTINEL_ENFORCE_AUTH === '1';
  if (!enforced) {
    return {
      status: 200,
      body: {
        authenticated: true,
        auth_mode: 'PREVIEW_UNCONFIGURED',
        role: 'PREVIEW',
        scopes: ROLE_SCOPES.REGULATOR,
        message: 'Preview mode: configure OMNI_SENTINEL_OPERATOR_TOKEN or OMNI_SENTINEL_API_TOKENS_JSON to enforce bearer RBAC.',
      },
    };
  }

  if (!header.toLowerCase().startsWith('bearer ')) {
    return {
      status: 401,
      body: { authenticated: false, auth_mode: 'ENFORCED', scopes: [], message: 'Missing Authorization: Bearer <token> header.' },
    };
  }
  const provided = Buffer.from(bearerToken, 'utf8');
  if (provided.length === 0) {
    return {
      status: 401,
      body: { authenticated: false, auth_mode: 'ENFORCED', scopes: [], message: 'Empty bearer token.' },
    };
  }

  const matched = entries.find((item) => {
    const expected = Buffer.from(item.token, 'utf8');
    return expected.length === provided.length && crypto.timingSafeEqual(expected, provided);
  });

  if (!matched) {
    return {
      status: 401,
      body: { authenticated: false, auth_mode: 'ENFORCED', scopes: [], message: 'Invalid operator bearer token.' },
    };
  }

  if (requiredScope && !matched.scopes.includes(requiredScope) && !matched.scopes.includes('*')) {
    return {
      status: 403,
      body: {
        authenticated: false,
        auth_mode: 'ENFORCED',
        role: matched.role,
        scopes: matched.scopes,
        message: `Role ${matched.role} lacks required scope '${requiredScope}'.`,
      },
    };
  }

  return {
    status: 200,
    body: {
      authenticated: true,
      auth_mode: 'ENFORCED',
      role: matched.role,
      subject: matched.subject,
      scopes: matched.scopes,
      message: `Authenticated as ${matched.role}.`,
    },
  };
}

function createVardataMiddlewarePlugin(): Plugin {
  const registerMiddleware = (middlewares: any) => {
    middlewares.use('/api/vardata', async (req: any, res: any, next: any) => {
      const [rawPath, rawQuery = ''] = (req.url || '/').split('?');
      const urlPath = rawPath.replace(/\/+$/, '') || '/';
      const method = (req.method || 'GET').toUpperCase();

      const sendJson = (status: number, body: string) => {
        res.statusCode = status;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(body);
      };

      try {
        if (method === 'GET' && urlPath === '/health') {
          sendJson(
            200,
            JSON.stringify({ status: 'ok', service: 'vite-vardata-bridge', timestamp: new Date().toISOString() })
          );
          return;
        }
        if (method === 'GET' && urlPath === '/auth/verify') {
          const scopeParam = new URLSearchParams(rawQuery).get('scope') || undefined;
          const result = authorizeMiddlewareRequest(req, scopeParam);
          sendJson(result.status, JSON.stringify(result.body));
          return;
        }
        if (method === 'POST' && urlPath === '/auth/webauthn/challenge') {
          const payload = await readRequestBody(req);
          const result = handleWebAuthnChallenge(req, payload);
          sendJson(result.status, JSON.stringify(result.body));
          return;
        }
        if (method === 'POST' && urlPath === '/auth/webauthn/verify') {
          const payload = await readRequestBody(req);
          const result = handleWebAuthnVerify(req, payload);
          sendJson(result.status, JSON.stringify(result.body));
          return;
        }
        if (method === 'GET' && urlPath === '/auth/webauthn/credentials') {
          const result = handleWebAuthnListCredentials();
          sendJson(result.status, JSON.stringify(result.body));
          return;
        }
        if (method === 'POST' && urlPath === '/auth/webauthn/revoke') {
          const authCheck = authorizeMiddlewareRequest(req, 'monitoring:write');
          if (authCheck.status !== 200) {
            sendJson(authCheck.status, JSON.stringify(authCheck.body));
            return;
          }
          const payload = await readRequestBody(req);
          const result = handleWebAuthnRevokeCredential(payload);
          sendJson(result.status, JSON.stringify(result.body));
          return;
        }
        if (method === 'GET' && urlPath === '/attestation/validation') {
          sendJson(200, await runVardataAction('attestation-validation'));
          return;
        }
        if (method === 'POST' && urlPath === '/attestation/validate') {
          const authCheck = authorizeMiddlewareRequest(req, 'monitoring:write');
          if (authCheck.status !== 200) {
            sendJson(authCheck.status, JSON.stringify(authCheck.body));
            return;
          }
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('attestation-validate', payload));
          return;
        }
        const requiredScope = ROUTE_REQUIRED_SCOPE[`${method} ${urlPath}`];
        if (requiredScope) {
          const authCheck = authorizeMiddlewareRequest(req, requiredScope);
          if (authCheck.status !== 200) {
            sendJson(authCheck.status, JSON.stringify(authCheck.body));
            return;
          }
        }
        if (method === 'GET' && urlPath === '/overview') {
          sendJson(200, await runVardataAction('overview'));
          return;
        }
        if (method === 'GET' && urlPath === '/worm-validation') {
          sendJson(200, await runVardataAction('worm-validation'));
          return;
        }
        if (method === 'GET' && urlPath === '/tee-status') {
          sendJson(200, await runVardataAction('tee-status'));
          return;
        }
        if (method === 'POST' && urlPath === '/remediate/worm-commit') {
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('worm-commit', payload));
          return;
        }
        if (method === 'POST' && urlPath === '/remediate/run-validator') {
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('run-validator', payload));
          return;
        }
        if (method === 'POST' && urlPath === '/remediate/tee-restore') {
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('tee-restore', payload));
          return;
        }
        if (method === 'POST' && urlPath === '/remediate/tee-simulate-mismatch') {
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('tee-simulate-mismatch', payload));
          return;
        }
        if (method === 'POST' && urlPath === '/alerts/ack') {
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('ack-alert', payload));
          return;
        }
        if (method === 'GET' && urlPath === '/gsri-monitor') {
          sendJson(200, await runVardataAction('gsri-monitor'));
          return;
        }
        if (method === 'GET' && urlPath === '/schedule-verification') {
          sendJson(200, await runVardataAction('schedule-verification'));
          return;
        }
        if (method === 'POST' && urlPath === '/monitor/evaluate') {
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('evaluate-gsri-monitor', payload));
          return;
        }
        if (method === 'POST' && urlPath === '/monitor/verify-worm-tee') {
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('verify-worm-tee', payload));
          return;
        }
        if (method === 'POST' && urlPath === '/webhook/test-delivery') {
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('webhook-test-delivery', payload));
          return;
        }
        if (method === 'POST' && urlPath === '/webhook/batch-test') {
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('webhook-batch-test', payload));
          return;
        }
        if (method === 'POST' && urlPath === '/webhook/verify-hmac') {
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('webhook-verify-hmac', payload));
          return;
        }
        if (method === 'POST' && urlPath === '/webhook/test-replay') {
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('webhook-test-replay', payload));
          return;
        }
        next();
      } catch (error: any) {
        sendJson(
          500,
          JSON.stringify({ error: error?.message || 'Failed to invoke vardata backend API' })
        );
      }
    });
  };

  return {
    name: 'sentinel-vardata-api-middleware',
    configureServer(server) {
      registerMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      registerMiddleware(server.middlewares);
    },
  };
}

export default defineConfig({
  plugins: [react(), createVardataMiddlewarePlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('recharts')) return 'vendor-recharts';
          if (id.includes('d3')) return 'vendor-d3';
          if (id.includes('jspdf') || id.includes('html2canvas') || id.includes('canvg')) return 'vendor-pdf';
          if (id.includes('framer-motion')) return 'vendor-motion';
          if (id.includes('firebase')) return 'vendor-firebase';
          if (id.includes('lucide-react')) return 'vendor-icons';
          if (id.includes('react-router') || id.includes('react-dom') || id.includes('/react/')) {
            return 'vendor-react';
          }
          if (id.includes('rxjs') || id.includes('ajv') || id.includes('fuse.js')) {
            return 'vendor-utils';
          }
        },
      },
    },
  },
});