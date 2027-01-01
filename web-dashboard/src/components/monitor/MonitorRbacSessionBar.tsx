import React, { useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, ShieldOff, X } from 'lucide-react';
import { useGovernance, type UserRole } from '../../context/GovernanceContext';
import {
  ROLE_PERMISSION_MATRIX,
  setInMemoryOperatorToken,
  subscribeAuthSession,
  validateTokenWithBackend,
  type AuthSessionSnapshot,
} from '../../services/rbacTokenService';
import { useToast } from '../ui/Toast';

export const MonitorRbacSessionBar: React.FC = () => {
  const { userRole, setUserRole } = useGovernance();
  const { showToast } = useToast();
  const [session, setSession] = useState<AuthSessionSnapshot | null>(null);
  const [tokenDraft, setTokenDraft] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const unsub = subscribeAuthSession(setSession);
    return unsub;
  }, []);

  const grantedScopes = ROLE_PERMISSION_MATRIX[userRole] ?? [];

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const cleaned = tokenDraft.trim();
      setInMemoryOperatorToken(cleaned || null);
      const res = await validateTokenWithBackend(cleaned || null, 'monitoring:read');
      if (res.authenticated && res.role && res.role in ROLE_PERMISSION_MATRIX) {
        setUserRole(res.role as UserRole);
      }
      if (cleaned) setTokenDraft('');
      showToast(res.message, {
        title:
          res.authMode === 'PREVIEW_UNCONFIGURED'
            ? 'Preview Auth Mode'
            : res.authenticated
            ? 'Operator Token Verified'
            : 'Token Rejected',
        variant:
          res.authMode === 'PREVIEW_UNCONFIGURED'
            ? 'INFO'
            : res.authenticated
            ? 'SUCCESS'
            : 'ERROR',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleClear = () => {
    setInMemoryOperatorToken(null);
    setTokenDraft('');
    showToast('Cleared in-memory operator token.', {
      title: 'Session Cleared',
      variant: 'INFO',
    });
  };

  const badgeTone =
    session?.backendStatus === 'VALID'
      ? 'border-emerald-500/70 bg-emerald-950/50 text-emerald-300'
      : session?.backendStatus === 'INVALID'
      ? 'border-rose-500/70 bg-rose-950/50 text-rose-300'
      : session?.backendStatus === 'PREVIEW_OPEN'
      ? 'border-amber-500/60 bg-amber-950/40 text-amber-200'
      : 'border-slate-700 bg-slate-950 text-slate-300';

  return (
    <section
      data-testid="monitor-rbac-session-bar"
      className="bg-slate-900 border border-slate-800 rounded-xl p-4 font-mono text-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3"
    >
      <div className="space-y-1.5 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          {session?.backendStatus === 'INVALID' ? (
            <ShieldOff className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" />
          )}
          <span className="font-bold text-slate-100 uppercase tracking-wider">
            RBAC &amp; Bearer Token Session
          </span>
          <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${badgeTone}`}>
            {session?.backendStatus === 'VALID'
              ? 'TOKEN VERIFIED (ENFORCED)'
              : session?.backendStatus === 'INVALID'
              ? 'TOKEN REJECTED'
              : session?.backendStatus === 'PREVIEW_OPEN'
              ? 'PREVIEW MODE (ENV UNSET)'
              : session?.hasToken
              ? `TOKEN SET (${session.tokenPreview})`
              : 'NO TOKEN IN MEMORY'}
          </span>
          <span className="px-2 py-0.5 rounded border border-cyan-800/70 bg-cyan-950/40 text-cyan-300 text-[10px] font-bold">
            ROLE: {userRole}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
          <span>Active scopes:</span>
          {grantedScopes.map((scope) => (
            <span
              key={scope}
              className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-300"
            >
              {scope}
            </span>
          ))}
        </div>
      </div>

      <form onSubmit={(e) => void handleVerify(e)} className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <KeyRound className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="password"
            autoComplete="off"
            data-testid="monitor-bearer-token-input"
            aria-label="Operator bearer token"
            value={tokenDraft}
            onChange={(e) => setTokenDraft(e.target.value)}
            placeholder="Bearer token (in-memory)..."
            className="min-h-[38px] w-52 pl-8 pr-2.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          data-testid="monitor-verify-token-btn"
          disabled={busy}
          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-cyan-950/70 hover:bg-cyan-900 border border-cyan-600/80 text-cyan-200 font-bold disabled:opacity-50"
        >
          {busy ? 'Checking...' : 'Validate'}
        </button>
        {session?.hasToken && (
          <button
            type="button"
            data-testid="monitor-clear-token-btn"
            onClick={handleClear}
            aria-label="Clear in-memory token"
            className="min-h-[38px] min-w-[38px] rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 flex items-center justify-center"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </form>
    </section>
  );
};
