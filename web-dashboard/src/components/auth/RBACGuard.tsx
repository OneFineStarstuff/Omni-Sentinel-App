import React, { useEffect, useState } from 'react';
import { ShieldCheck, Lock, ArrowLeft, UserCheck, KeyRound, Fingerprint, Usb, Cpu, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useGovernance, UserRole } from '../../context/GovernanceContext';
import {
  hasAllPermissions,
  ROLE_PERMISSION_MATRIX,
  setInMemoryOperatorToken,
  subscribeAuthSession,
  validateTokenWithBackend,
  type AuthSessionSnapshot,
  type RoutePermissionScope,
} from '../../services/rbacTokenService';
import {
  enrollHardwareSecurityKey,
  isWebAuthnSupported,
  verifyHardwareSecurityKeyForRole,
  type WebAuthnAttachment,
  type WebAuthnVerifyResponse,
} from '../../services/webAuthnService';

interface RBACGuardProps {
  children: React.ReactNode;
  allowedRoles: UserRole[];
  viewTitle: string;
  requiredScopes?: RoutePermissionScope[];
}

const ALL_ROLES: { role: UserRole; label: string; desc: string }[] = [
  { role: 'REGULATOR', label: 'Regulator / Supervisory Authority', desc: 'Full sovereign oversight, OSCAL, & compliance matrices' },
  { role: 'CHIEF_RISK_OFFICER', label: 'Chief Risk Officer (CRO)', desc: 'Systemic risk indices, forecaster models, & capital buffers' },
  { role: 'AI_SAFETY_ENGINEER', label: 'AI Safety & Alignment Engineer', desc: 'Constitutional invariants, RAG governance, & prompt architect' },
  { role: 'SECOPS', label: 'SecOps / Infrastructure Commander', desc: 'PQC ledger, hardware TEE attestation, & emergency SCRAM' },
  { role: 'AUDITOR', label: 'Independent Statutory Auditor', desc: 'Read-only access to audit trails, WORM logs, & evidence packs' },
];

export const RBACGuard: React.FC<RBACGuardProps> = ({
  children,
  allowedRoles,
  viewTitle,
  requiredScopes = [],
}) => {
  const { userRole, setUserRole } = useGovernance();
  const navigate = useNavigate();
  const [session, setSession] = useState<AuthSessionSnapshot | null>(null);
  const [tokenDraft, setTokenDraft] = useState('');
  const [validating, setValidating] = useState(false);

  const webAuthnSupported = isWebAuthnSupported();
  const [escalationTargetRole, setEscalationTargetRole] = useState<UserRole>(
    allowedRoles[0] || 'SECOPS'
  );
  const [attachment, setAttachment] = useState<WebAuthnAttachment>('cross-platform');
  const [webAuthnBusy, setWebAuthnBusy] = useState<'enroll' | 'verify' | null>(null);
  const [webAuthnError, setWebAuthnError] = useState<string | null>(null);
  const [webAuthnResult, setWebAuthnResult] = useState<WebAuthnVerifyResponse | null>(null);
  const [registeredKeys, setRegisteredKeys] = useState<string[]>([]);

  useEffect(() => {
    const unsub = subscribeAuthSession(setSession);
    return unsub;
  }, []);

  useEffect(() => {
    if (allowedRoles.length > 0 && !allowedRoles.includes(escalationTargetRole)) {
      setEscalationTargetRole(allowedRoles[0]);
    }
  }, [allowedRoles, escalationTargetRole]);

  const handleEnrollHardwareKey = async () => {
    setWebAuthnBusy('enroll');
    setWebAuthnError(null);
    setWebAuthnResult(null);
    try {
      const res = await enrollHardwareSecurityKey(escalationTargetRole, attachment);
      setWebAuthnResult(res);
      if (res.credential_id) {
        setRegisteredKeys((prev) =>
          prev.includes(res.credential_id as string) ? prev : [...prev, res.credential_id as string]
        );
      }
      if (res.verified && res.role in ROLE_PERMISSION_MATRIX) {
        await validateTokenWithBackend(res.escalation_token || null, requiredScopes[0]);
        setUserRole(res.role as UserRole);
      }
    } catch (err) {
      setWebAuthnError(err instanceof Error ? err.message : 'Hardware security key enrollment failed.');
    } finally {
      setWebAuthnBusy(null);
    }
  };

  const handleVerifyAndEscalate = async () => {
    setWebAuthnBusy('verify');
    setWebAuthnError(null);
    setWebAuthnResult(null);
    try {
      const res = await verifyHardwareSecurityKeyForRole(escalationTargetRole);
      setWebAuthnResult(res);
      if (res.verified && res.role in ROLE_PERMISSION_MATRIX) {
        await validateTokenWithBackend(res.escalation_token || null, requiredScopes[0]);
        setUserRole(res.role as UserRole);
      }
    } catch (err) {
      setWebAuthnError(err instanceof Error ? err.message : 'Hardware security key verification failed.');
    } finally {
      setWebAuthnBusy(null);
    }
  };

  const roleAllowed = allowedRoles.includes(userRole);
  const scopesAllowed = hasAllPermissions(userRole, requiredScopes);
  const tokenRejectedByServer =
    session?.backendMode === 'ENFORCED' && session?.backendStatus === 'INVALID';
  const tokenExpired = Boolean(session?.hasToken && session?.claims?.expired);

  const isAuthorized = roleAllowed && scopesAllowed && !tokenRejectedByServer && !tokenExpired;

  const handleValidateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidating(true);
    try {
      const cleaned = tokenDraft.trim();
      setInMemoryOperatorToken(cleaned || null);
      const res = await validateTokenWithBackend(cleaned || null, requiredScopes[0]);
      if (res.authenticated && res.role && res.role in ROLE_PERMISSION_MATRIX) {
        setUserRole(res.role as UserRole);
      }
      if (cleaned) {
        setTokenDraft('');
      }
    } finally {
      setValidating(false);
    }
  };

  if (isAuthorized) {
    return <>{children}</>;
  }

  return (
    <div
      role="alert"
      data-testid="rbac-access-restricted"
      className="min-h-[500px] flex items-center justify-center p-6 animate-in fade-in duration-300"
    >
      <div className="bg-slate-900 border border-red-800/80 rounded-2xl max-w-xl w-full p-8 shadow-2xl shadow-red-950/40 text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-red-950/80 border border-red-700 mx-auto flex items-center justify-center shadow-lg shadow-red-950">
          <Lock className="w-8 h-8 text-red-400" />
        </div>

        <div>
          <span className="bg-red-950 text-red-400 font-mono text-xs px-3 py-1 rounded-full border border-red-800 uppercase tracking-widest">
            RBAC Access Restricted
          </span>
          <h2 className="text-xl font-bold text-slate-100 mt-3">{viewTitle}</h2>
          <p className="text-xs text-slate-400 mt-2 leading-relaxed">
            Access to this route is enforced under Protocol SGR-028 role segregation and scope-bound operator token validation.
          </p>
        </div>

        {/* Current Role vs Required */}
        <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 text-left space-y-2.5 font-mono text-xs">
          <div className="flex justify-between items-center border-b border-slate-800/80 pb-2">
            <span className="text-slate-400">Current User Role:</span>
            <span className="text-amber-400 font-bold">{userRole}</span>
          </div>
          <div className="flex justify-between items-center gap-2">
            <span className="text-slate-400 shrink-0">Required Roles:</span>
            <span className="text-cyan-400 font-bold text-right">{allowedRoles.join(', ')}</span>
          </div>
          {requiredScopes.length > 0 && (
            <div className="flex justify-between items-center gap-2">
              <span className="text-slate-400 shrink-0">Required Scopes:</span>
              <span className="text-violet-300 font-bold text-right">{requiredScopes.join(', ')}</span>
            </div>
          )}
          <div className="flex justify-between items-center gap-2 border-t border-slate-800/80 pt-2">
            <span className="text-slate-400 shrink-0">Token Status:</span>
            <span
              className={`font-bold ${
                tokenRejectedByServer || tokenExpired
                  ? 'text-rose-400'
                  : session?.hasToken
                  ? 'text-emerald-400'
                  : 'text-slate-400'
              }`}
            >
              {tokenExpired
                ? 'EXPIRED (in-memory)'
                : tokenRejectedByServer
                ? 'REJECTED BY SERVER'
                : session?.hasToken
                ? `SET (${session.tokenPreview})`
                : 'NONE (preview role)'}
            </span>
          </div>
        </div>

        {/* In-Memory Operator Token Validator */}
        <form onSubmit={(e) => void handleValidateToken(e)} className="text-left space-y-2">
          <label className="text-[11px] font-mono text-cyan-300 uppercase tracking-wider flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>Validate Operator Bearer Token (In-Memory Only)</span>
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="password"
              autoComplete="off"
              data-testid="rbac-token-input"
              value={tokenDraft}
              onChange={(e) => setTokenDraft(e.target.value)}
              placeholder="Paste operator bearer token..."
              className="flex-1 min-h-[42px] px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200 focus:border-cyan-500 focus:outline-none"
            />
            <button
              type="submit"
              data-testid="rbac-token-validate-btn"
              disabled={validating}
              className="min-h-[42px] px-4 py-2 rounded-lg bg-cyan-950/70 hover:bg-cyan-900 border border-cyan-600/80 text-cyan-200 text-xs font-mono font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <ShieldCheck className="w-3.5 h-3.5" /> {validating ? 'Verifying...' : 'Verify Token'}
            </button>
          </div>
          {session?.backendMessage && (
            <p className="text-[10px] font-mono text-slate-400">{session.backendMessage}</p>
          )}
        </form>

        {/* WebAuthn / FIDO2 Hardware Token Role Escalation */}
        <div
          data-testid="rbac-webauthn-panel"
          className="text-left p-4 rounded-xl bg-slate-950/85 border border-emerald-800/60 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] font-mono text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
              <Fingerprint className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>WebAuthn / FIDO2 Hardware Key Role Escalation</span>
            </div>
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                webAuthnSupported
                  ? 'bg-emerald-950/60 border-emerald-700/70 text-emerald-300'
                  : 'bg-amber-950/60 border-amber-700/70 text-amber-300'
              }`}
            >
              {webAuthnSupported ? 'WEBAUTHN READY' : 'UNAVAILABLE'}
            </span>
          </div>

          <p className="text-[10px] font-mono text-slate-400 leading-relaxed">
            Step up your session using a FIDO2 security key or platform authenticator. Single-use CSPRNG challenges (120s TTL), origin binding, RP ID hash, and UP/UV flags are validated server-side to mint a 15-minute in-memory escalation token.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-[10px] font-mono text-slate-400 uppercase block">
                Target Escalation Role
              </label>
              <select
                data-testid="webauthn-role-select"
                value={escalationTargetRole}
                onChange={(e) => setEscalationTargetRole(e.target.value as UserRole)}
                className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-slate-100 focus:border-emerald-500 focus:outline-none"
              >
                {allowedRoles.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-mono text-slate-400 uppercase block">
                Authenticator Type
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="webauthn-attach-cross-platform"
                  onClick={() => setAttachment('cross-platform')}
                  className={`min-h-[40px] px-2 rounded-lg text-[10px] font-mono border flex items-center justify-center gap-1 transition-colors ${
                    attachment === 'cross-platform'
                      ? 'bg-emerald-950/70 border-emerald-500 text-emerald-200'
                      : 'bg-slate-900 border-slate-700 text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  <Usb className="w-3 h-3" /> USB Key
                </button>
                <button
                  type="button"
                  data-testid="webauthn-attach-platform"
                  onClick={() => setAttachment('platform')}
                  className={`min-h-[40px] px-2 rounded-lg text-[10px] font-mono border flex items-center justify-center gap-1 transition-colors ${
                    attachment === 'platform'
                      ? 'bg-emerald-950/70 border-emerald-500 text-emerald-200'
                      : 'bg-slate-900 border-slate-700 text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  <Cpu className="w-3 h-3" /> Platform
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              data-testid="webauthn-enroll-btn"
              disabled={!webAuthnSupported || webAuthnBusy !== null}
              onClick={() => void handleEnrollHardwareKey()}
              className="flex-1 min-h-[44px] px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-emerald-700/70 text-emerald-200 text-xs font-mono font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Fingerprint className="w-3.5 h-3.5" />
              {webAuthnBusy === 'enroll' ? 'Touch Key...' : 'Enroll Security Key'}
            </button>
            <button
              type="button"
              data-testid="webauthn-verify-escalate-btn"
              disabled={!webAuthnSupported || webAuthnBusy !== null}
              onClick={() => void handleVerifyAndEscalate()}
              className="flex-1 min-h-[44px] px-3 py-2 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/80 text-emerald-100 text-xs font-mono font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {webAuthnBusy === 'verify' ? 'Verifying Key...' : 'Verify & Escalate Role'}
            </button>
          </div>

          {registeredKeys.length > 0 && (
            <div className="text-[10px] font-mono text-emerald-300/90">
              Session enrolled keys: {registeredKeys.length} ({registeredKeys[registeredKeys.length - 1].slice(0, 14)}...)
            </div>
          )}

          {!webAuthnSupported && (
            <div className="p-2.5 rounded-lg bg-amber-950/40 border border-amber-800/70 text-[10px] font-mono text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
              <span>
                WebAuthn (`PublicKeyCredential`) is not available in this browser or sandbox iframe. Open on HTTPS or localhost with a FIDO2 hardware key or passkey authenticator to escalate roles.
              </span>
            </div>
          )}

          {webAuthnError && (
            <div
              role="alert"
              data-testid="webauthn-error-banner"
              className="p-2.5 rounded-lg bg-rose-950/50 border border-rose-800/80 text-[10px] font-mono text-rose-200 flex items-start gap-2"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-400" />
              <span>{webAuthnError}</span>
            </div>
          )}

          {webAuthnResult && (
            <div
              data-testid="webauthn-success-banner"
              className="p-2.5 rounded-lg bg-emerald-950/50 border border-emerald-700/80 text-[10px] font-mono text-emerald-200 space-y-1"
            >
              <div className="flex items-center gap-1.5 font-bold">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>
                  Verified {webAuthnResult.role} • UP={String(webAuthnResult.user_present)} • UV={String(webAuthnResult.user_verified)}
                </span>
              </div>
              <div className="text-emerald-300/80">{webAuthnResult.message}</div>
              <div className="text-[9px] text-slate-400">
                Verification level: {webAuthnResult.verification_level}
                {webAuthnResult.expires_at_utc ? ` • Expires ${webAuthnResult.expires_at_utc}` : ''}
              </div>
            </div>
          )}
        </div>

        {/* Role Switcher for Testing / Demonstration */}
        <div className="pt-2 text-left">
          <div className="text-[11px] font-mono text-amber-300/90 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Client-Side Role Switcher (UI Preview Only)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {ALL_ROLES.map(({ role, label }) => {
              const isAllowed = allowedRoles.includes(role);
              const isActive = role === userRole;
              return (
                <button
                  key={role}
                  type="button"
                  data-testid={`rbac-switch-role-${role.toLowerCase()}`}
                  onClick={() => setUserRole(role)}
                  className={`px-3 py-2 min-h-[48px] rounded-lg text-left text-xs font-mono transition-all border ${
                    isActive
                      ? 'bg-cyan-950/60 border-cyan-500 text-cyan-300'
                      : isAllowed
                      ? 'bg-slate-950 border-emerald-800/60 text-emerald-300 hover:bg-emerald-950/30'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:bg-slate-800/40'
                  }`}
                >
                  <div className="font-bold flex items-center justify-between gap-2">
                    <span>{role}</span>
                    {isAllowed && <span className="text-[10px] text-emerald-400">Authorized</span>}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">{label}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-800 flex justify-center">
          <button
            type="button"
            data-testid="rbac-return-home-btn"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[48px] rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Return to Executive Summary
          </button>
        </div>
      </div>
    </div>
  );
};
