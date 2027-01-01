import React, { useEffect, useState } from 'react';
import { Fingerprint, ShieldCheck, ShieldOff, Timer, AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  setInMemoryOperatorToken,
  subscribeAuthSession,
  type AuthSessionSnapshot,
} from '../../services/rbacTokenService';
import { isWebAuthnSupported } from '../../services/webAuthnService';
import { useToast } from '../ui/Toast';

function formatCountdown(remainingSec: number): string {
  const clamped = Math.max(0, Math.floor(remainingSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const WebAuthnHeaderBadge: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [session, setSession] = useState<AuthSessionSnapshot | null>(null);
  const [nowSec, setNowSec] = useState<number>(() => Math.floor(Date.now() / 1000));
  const [supported] = useState<boolean>(() => isWebAuthnSupported());
  const [expiredNotified, setExpiredNotified] = useState(false);

  useEffect(() => {
    const unsub = subscribeAuthSession((snap) => {
      setSession(snap);
      if (snap.hasToken && snap.claims?.exp && snap.claims.exp > Math.floor(Date.now() / 1000)) {
        setExpiredNotified(false);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const exp = session?.claims?.exp;
  const isWebAuthnToken = Boolean(session?.claims?.sub?.startsWith('webauthn:'));
  const hasTimedSession = Boolean(session?.hasToken && typeof exp === 'number');
  const remainingSec = hasTimedSession ? (exp as number) - nowSec : null;
  const isExpired = hasTimedSession && remainingSec !== null && remainingSec <= 0;

  useEffect(() => {
    if (isExpired && !expiredNotified) {
      setExpiredNotified(true);
      setInMemoryOperatorToken(null);
      showToast('Your escalated WebAuthn / operator session token expired and was cleared from memory.', {
        title: 'Session TTL Expired',
        variant: 'WARNING',
      });
    }
  }, [isExpired, expiredNotified, showToast]);

  const badgeTone = !supported
    ? 'bg-slate-950/90 border-slate-700 text-slate-400 hover:border-slate-500'
    : isExpired
    ? 'bg-rose-950/80 border-rose-600/80 text-rose-200 hover:bg-rose-900/70'
    : hasTimedSession && remainingSec !== null && remainingSec <= 60
    ? 'bg-rose-950/70 border-rose-500/80 text-rose-200 hover:bg-rose-900/60'
    : hasTimedSession && remainingSec !== null && remainingSec <= 180
    ? 'bg-amber-950/70 border-amber-500/80 text-amber-200 hover:bg-amber-900/60'
    : isWebAuthnToken || (session?.hasToken && session.backendStatus === 'VALID')
    ? 'bg-emerald-950/70 border-emerald-500/80 text-emerald-200 hover:bg-emerald-900/60'
    : 'bg-slate-950/90 border-cyan-800/70 text-cyan-300 hover:border-cyan-500';

  const statusLabel = !supported
    ? 'KEY N/A'
    : isExpired
    ? 'TTL EXPIRED'
    : isWebAuthnToken
    ? `FIDO2 ${session?.claims?.role || 'ACTIVE'}`
    : hasTimedSession
    ? 'SESSION LIVE'
    : 'FIDO2 READY';

  const tooltip = !supported
    ? 'WebAuthn unavailable in this browser context. Click to open Security Key Management.'
    : isWebAuthnToken && remainingSec !== null && remainingSec > 0
    ? `Verified WebAuthn session (${session?.claims?.role || 'operator'}). TTL remaining: ${formatCountdown(remainingSec)}. Click to manage keys.`
    : hasTimedSession && remainingSec !== null && remainingSec > 0
    ? `Active operator token TTL: ${formatCountdown(remainingSec)}. Click to manage WebAuthn keys.`
    : 'WebAuthn authenticator ready. Click to register, inspect, or revoke security keys.';

  return (
    <button
      type="button"
      data-testid="header-webauthn-status-badge"
      onClick={() => navigate('/security-keys')}
      title={tooltip}
      className={`min-h-[32px] px-2.5 py-1 rounded-full border font-mono text-[10px] font-bold flex items-center gap-1.5 transition-colors ${badgeTone}`}
    >
      {!supported ? (
        <ShieldOff className="w-3.5 h-3.5 shrink-0" />
      ) : isExpired ? (
        <AlertTriangle className="w-3.5 h-3.5 shrink-0 animate-pulse" />
      ) : isWebAuthnToken ? (
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <Fingerprint className="w-3.5 h-3.5 shrink-0" />
      )}
      <span className="hidden sm:inline whitespace-nowrap">{statusLabel}</span>
      {hasTimedSession && remainingSec !== null && remainingSec > 0 && (
        <span
          data-testid="header-session-ttl-countdown"
          className="inline-flex items-center gap-1 pl-1.5 ml-0.5 border-l border-current/30 tabular-nums"
        >
          <Timer className="w-3 h-3 shrink-0" />
          <span>{formatCountdown(remainingSec)}</span>
        </span>
      )}
    </button>
  );
};
