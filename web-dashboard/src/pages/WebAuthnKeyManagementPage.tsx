import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Fingerprint,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Usb,
  Activity,
} from 'lucide-react';
import { useGovernance, type UserRole } from '../context/GovernanceContext';
import { getAuthHeaders, ROLE_PERMISSION_MATRIX, validateTokenWithBackend } from '../services/rbacTokenService';
import {
  enrollHardwareSecurityKey,
  isWebAuthnSupported,
  listEnrolledSecurityKeys,
  revokeSecurityKey,
  verifyHardwareSecurityKeyForRole,
  type EnrolledSecurityKey,
  type WebAuthnAttachment,
  type WebAuthnAuditEntry,
} from '../services/webAuthnService';
import { useToast } from '../components/ui/Toast';

interface AttestationValidationReport {
  checked_at_utc: string;
  validator_version: string;
  required_invariant: string;
  overall_status: string;
  total_nodes: number;
  verified_nodes: number;
  critical_deviations: number;
  warning_deviations: number;
  deviations: Array<{
    node_id: string;
    enclave_type: string;
    severity: string;
    kind: string;
    pcr_match: string;
    reason: string;
  }>;
  audit_pipeline_chain: {
    intact: boolean;
    entries_checked: number;
    head_hash: string;
    reason: string;
  };
}

const ROLE_OPTIONS: UserRole[] = [
  'SECOPS',
  'REGULATOR',
  'CHIEF_RISK_OFFICER',
  'AI_SAFETY_ENGINEER',
  'AUDITOR',
];

export const WebAuthnKeyManagementPage: React.FC = () => {
  const { userRole, setUserRole } = useGovernance();
  const { showToast } = useToast();
  const [supported] = useState<boolean>(() => isWebAuthnSupported());

  const [credentials, setCredentials] = useState<EnrolledSecurityKey[]>([]);
  const [auditLog, setAuditLog] = useState<WebAuthnAuditEntry[]>([]);
  const [verificationLevel, setVerificationLevel] = useState<string>('WEBAUTHN_CHALLENGE_ORIGIN_FLAGS_RPID_CHECK');
  const [loadingKeys, setLoadingKeys] = useState(false);
  const [keysError, setKeysError] = useState<string | null>(null);

  const [label, setLabel] = useState('');
  const [attachment, setAttachment] = useState<WebAuthnAttachment>('cross-platform');
  const [targetRole, setTargetRole] = useState<UserRole>('SECOPS');
  const [busyAction, setBusyAction] = useState<'enroll' | 'verify' | string | null>(null);
  const [actionBanner, setActionBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [attestationReport, setAttestationReport] = useState<AttestationValidationReport | null>(null);
  const [attestationBusy, setAttestationBusy] = useState(false);

  const refreshKeys = useCallback(async () => {
    setLoadingKeys(true);
    setKeysError(null);
    try {
      const data = await listEnrolledSecurityKeys();
      setCredentials(data.credentials);
      setAuditLog(data.audit_log);
      setVerificationLevel(data.verification_level);
    } catch (err) {
      setKeysError(err instanceof Error ? err.message : 'Unable to fetch enrolled security keys.');
    } finally {
      setLoadingKeys(false);
    }
  }, []);

  const refreshAttestation = useCallback(async () => {
    try {
      const res = await fetch('/api/vardata/attestation/validation', {
        headers: { Accept: 'application/json', ...getAuthHeaders() },
        cache: 'no-store',
      });
      if (res.ok) {
        setAttestationReport((await res.json()) as AttestationValidationReport);
      }
    } catch {
      // backend optional in static preview
    }
  }, []);

  useEffect(() => {
    void refreshKeys();
    void refreshAttestation();
  }, [refreshKeys, refreshAttestation]);

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('enroll');
    setActionBanner(null);
    try {
      const res = await enrollHardwareSecurityKey(targetRole, attachment, label);
      setLabel('');
      setActionBanner({ kind: 'ok', text: res.message });
      if (res.verified && res.role in ROLE_PERMISSION_MATRIX) {
        await validateTokenWithBackend(res.escalation_token || null);
        setUserRole(res.role as UserRole);
      }
      showToast(`Security key registered for ${res.role}.`, { title: 'FIDO2 Key Enrolled', variant: 'SUCCESS' });
      await refreshKeys();
    } catch (err) {
      setActionBanner({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Security key registration failed.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleTestVerify = async (role: UserRole) => {
    setBusyAction('verify');
    setActionBanner(null);
    try {
      const res = await verifyHardwareSecurityKeyForRole(role);
      setActionBanner({ kind: 'ok', text: res.message });
      if (res.verified && res.role in ROLE_PERMISSION_MATRIX) {
        await validateTokenWithBackend(res.escalation_token || null);
        setUserRole(res.role as UserRole);
      }
      showToast(`Verified hardware assertion for ${res.role}.`, { title: 'Session Escalated', variant: 'SUCCESS' });
      await refreshKeys();
    } catch (err) {
      setActionBanner({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Assertion verification failed.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRevoke = async (cred: EnrolledSecurityKey) => {
    setBusyAction(cred.credential_id);
    setActionBanner(null);
    try {
      const res = await revokeSecurityKey(cred.credential_id, `Revoked by ${userRole} operator`);
      setActionBanner({ kind: 'ok', text: res.message });
      showToast(res.message, { title: 'Security Key Revoked', variant: 'WARNING' });
      await refreshKeys();
    } catch (err) {
      setActionBanner({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to revoke key.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunAttestationValidation = async (simulateNode?: string) => {
    setAttestationBusy(true);
    try {
      const res = await fetch('/api/vardata/attestation/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify(simulateNode ? { simulateDeviationNode: simulateNode } : {}),
        cache: 'no-store',
      });
      const data = (await res.json().catch(() => ({}))) as AttestationValidationReport & { message?: string };
      if (!res.ok) {
        showToast(data.message || `Attestation check denied (HTTP ${res.status}).`, {
          title: 'Validation Error',
          variant: 'ERROR',
        });
        return;
      }
      setAttestationReport(data);
      showToast(
        data.critical_deviations > 0
          ? `Detected ${data.critical_deviations} PCR_MATCH=TRUE deviation(s) — logged to audit pipeline.`
          : `All ${data.verified_nodes}/${data.total_nodes} TEE/TPM nodes satisfied PCR_MATCH=TRUE.`,
        {
          title: data.critical_deviations > 0 ? 'Attestation Deviation Detected' : 'Strict Attestation Passed',
          variant: data.critical_deviations > 0 ? 'ERROR' : 'SUCCESS',
        }
      );
    } catch {
      showToast('Attestation validator endpoint unreachable.', { title: 'Network Error', variant: 'ERROR' });
    } finally {
      setAttestationBusy(false);
    }
  };

  const activeCount = credentials.filter((c) => !c.revoked).length;
  const revokedCount = credentials.filter((c) => c.revoked).length;

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-emerald-400 font-mono text-xs uppercase tracking-widest">
            <Fingerprint className="w-4 h-4" />
            <span>FIDO2 / WebAuthn Identity & Hardware Trust</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-100">
            WebAuthn Security Key Management
          </h1>
          <p className="text-xs text-slate-400 max-w-2xl">
            Register, inspect, verify, and revoke FIDO2 hardware keys and platform biometric passkeys used for operator role escalation. Revoking a key immediately invalidates any active escalation token minted from it.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`px-3 py-1 rounded-full text-[11px] font-mono font-bold border ${
              supported
                ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                : 'bg-amber-950/60 border-amber-700 text-amber-300'
            }`}
          >
            {supported ? 'WEBAUTHN SUPPORTED' : 'WEBAUTHN UNAVAILABLE'}
          </span>
          <button
            type="button"
            data-testid="webauthn-refresh-btn"
            onClick={() => {
              void refreshKeys();
              void refreshAttestation();
            }}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-mono flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingKeys ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 font-mono">
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4">
          <div className="text-[10px] text-slate-400 uppercase">Active Keys</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">{activeCount}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Authorized for step-up escalation</div>
        </div>
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4">
          <div className="text-[10px] text-slate-400 uppercase">Revoked Keys</div>
          <div className="text-2xl font-bold text-rose-400 mt-1">{revokedCount}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Tokens immediately invalidated</div>
        </div>
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4">
          <div className="text-[10px] text-slate-400 uppercase">Verification Level</div>
          <div className="text-xs font-bold text-cyan-300 mt-2 break-all">{verificationLevel}</div>
          <div className="text-[10px] text-slate-500 mt-1">120s single-use CSPRNG challenge</div>
        </div>
      </div>

      {!supported && (
        <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-800/80 text-xs font-mono text-amber-200 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
          <span>
            `PublicKeyCredential` is unavailable in this browser context or sandboxed iframe. Open over HTTPS or localhost with a FIDO2 hardware key or platform passkey authenticator to register and verify tokens.
          </span>
        </div>
      )}

      {actionBanner && (
        <div
          role={actionBanner.kind === 'err' ? 'alert' : 'status'}
          className={`p-3.5 rounded-xl border text-xs font-mono flex items-start gap-2.5 ${
            actionBanner.kind === 'ok'
              ? 'bg-emerald-950/50 border-emerald-700 text-emerald-200'
              : 'bg-rose-950/50 border-rose-700 text-rose-200'
          }`}
        >
          {actionBanner.kind === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
          )}
          <span>{actionBanner.text}</span>
        </div>
      )}

      {/* Enroll New Token Form */}
      <form
        onSubmit={(e) => void handleEnroll(e)}
        className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-sm font-bold font-mono text-slate-100 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-emerald-400" />
            Register New FIDO2 Security Key or Biometric Passkey
          </h2>
          <span className="text-[10px] font-mono text-slate-400">
            Session store only • Full COSE/ECDSA P-256 verification requires a dedicated WebAuthn server library in production
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-[10px] font-mono text-slate-400 uppercase block">Token Label</label>
            <input
              type="text"
              data-testid="webauthn-key-label-input"
              maxLength={80}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. YubiKey 5C Primary"
              className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-mono text-slate-400 uppercase block">Authorized Role</label>
            <select
              data-testid="webauthn-enroll-role-select"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value as UserRole)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-100 focus:border-emerald-500 focus:outline-none"
            >
              {ROLE_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-mono text-slate-400 uppercase block">Authenticator Type</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAttachment('cross-platform')}
                className={`min-h-[42px] rounded-lg border text-xs font-mono flex items-center justify-center gap-1.5 ${
                  attachment === 'cross-platform'
                    ? 'bg-emerald-950/70 border-emerald-500 text-emerald-200 font-bold'
                    : 'bg-slate-950 border-slate-700 text-slate-400 hover:bg-slate-800'
                }`}
              >
                <Usb className="w-3.5 h-3.5" /> USB Hardware
              </button>
              <button
                type="button"
                onClick={() => setAttachment('platform')}
                className={`min-h-[42px] rounded-lg border text-xs font-mono flex items-center justify-center gap-1.5 ${
                  attachment === 'platform'
                    ? 'bg-emerald-950/70 border-emerald-500 text-emerald-200 font-bold'
                    : 'bg-slate-950 border-slate-700 text-slate-400 hover:bg-slate-800'
                }`}
              >
                <Cpu className="w-3.5 h-3.5" /> Biometric
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            data-testid="webauthn-register-key-btn"
            disabled={!supported || busyAction !== null}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-mono font-bold flex items-center gap-2 disabled:opacity-50"
          >
            <Fingerprint className="w-4 h-4" />
            {busyAction === 'enroll' ? 'Waiting for Authenticator...' : 'Register Security Key'}
          </button>
          <button
            type="button"
            data-testid="webauthn-test-assert-btn"
            disabled={!supported || busyAction !== null}
            onClick={() => void handleTestVerify(targetRole)}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-emerald-700/70 text-emerald-200 text-xs font-mono font-bold flex items-center gap-2 disabled:opacity-50"
          >
            <ShieldCheck className="w-4 h-4" />
            {busyAction === 'verify' ? 'Verifying...' : `Test Verify (${targetRole})`}
          </button>
        </div>
      </form>

      {/* Enrolled Credentials Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
        <h2 className="text-sm font-bold font-mono text-slate-100 flex items-center gap-2">
          <Lock className="w-4 h-4 text-cyan-400" />
          Enrolled FIDO2 Credentials ({credentials.length})
        </h2>

        {keysError && (
          <div className="text-xs font-mono text-rose-300 bg-rose-950/40 border border-rose-800 rounded-lg p-3">
            {keysError}
          </div>
        )}

        {credentials.length === 0 ? (
          <div className="text-xs font-mono text-slate-400 bg-slate-950/70 border border-dashed border-slate-800 rounded-xl p-6 text-center">
            No WebAuthn security keys enrolled in this server session yet. Register a hardware key or biometric passkey above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] text-slate-400 uppercase">
                  <th className="py-2 pr-3">Label / ID</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Roles</th>
                  <th className="py-2 pr-3">SignCount</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Last Used</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {credentials.map((cred) => (
                  <tr key={cred.credential_id} className="hover:bg-slate-800/30">
                    <td className="py-2.5 pr-3">
                      <div className="font-bold text-slate-100">{cred.label}</div>
                      <div className="text-[10px] text-slate-500">{cred.credential_id.slice(0, 20)}...</div>
                    </td>
                    <td className="py-2.5 pr-3 text-[11px] text-slate-300">
                      {cred.attachment === 'platform' ? 'Platform Biometric' : 'Hardware USB'}
                    </td>
                    <td className="py-2.5 pr-3 text-cyan-300">{cred.roles.join(', ')}</td>
                    <td className="py-2.5 pr-3 tabular-nums text-slate-300">{cred.sign_count}</td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          cred.revoked
                            ? 'bg-rose-950/70 border-rose-700 text-rose-300'
                            : 'bg-emerald-950/70 border-emerald-700 text-emerald-300'
                        }`}
                      >
                        {cred.revoked ? 'REVOKED' : 'ACTIVE'}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-[10px] text-slate-400">
                      {cred.last_used_at_utc ? cred.last_used_at_utc.replace('T', ' ').slice(0, 19) : '—'}
                    </td>
                    <td className="py-2.5 text-right">
                      {!cred.revoked && (
                        <button
                          type="button"
                          data-testid={`webauthn-revoke-${cred.credential_id.slice(0, 8)}`}
                          disabled={busyAction !== null}
                          onClick={() => void handleRevoke(cred)}
                          className="min-h-[36px] px-3 py-1 rounded-lg bg-rose-950/70 hover:bg-rose-900 border border-rose-700 text-rose-200 text-[10px] font-bold inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <Trash2 className="w-3 h-3" /> Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Dedicated TEE/TPM Strict PCR_MATCH=TRUE Attestation Validation Panel */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold font-mono text-slate-100 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              TEE &amp; TPM Strict Attestation Validator (PCR_MATCH=TRUE Pipeline)
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Validates enclave PCR measurements and appends every deviation to a SHA-256 hash-chained audit pipeline log.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="run-attestation-validation-btn"
              disabled={attestationBusy}
              onClick={() => void handleRunAttestationValidation()}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-cyan-950 hover:bg-cyan-900 border border-cyan-600 text-cyan-200 text-xs font-mono font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              <Activity className="w-3.5 h-3.5" /> Run Validation Sweep
            </button>
            <button
              type="button"
              data-testid="simulate-pcr-deviation-btn"
              disabled={attestationBusy}
              onClick={() => void handleRunAttestationValidation('ANY')}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-amber-950/70 hover:bg-amber-900 border border-amber-700 text-amber-200 text-xs font-mono font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              <AlertTriangle className="w-3.5 h-3.5" /> Simulate Deviation
            </button>
          </div>
        </div>

        {attestationReport && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-xs">
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
              <div className="text-[10px] text-slate-400 uppercase">Overall Status</div>
              <div
                className={`font-bold mt-1 ${
                  attestationReport.overall_status === 'STRICT_PASS'
                    ? 'text-emerald-400'
                    : attestationReport.overall_status === 'WARNING'
                    ? 'text-amber-400'
                    : 'text-rose-400'
                }`}
              >
                {attestationReport.overall_status}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {attestationReport.verified_nodes}/{attestationReport.total_nodes} verified PCR_MATCH=TRUE
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
              <div className="text-[10px] text-slate-400 uppercase">Audit Hash Chain</div>
              <div
                className={`font-bold mt-1 ${
                  attestationReport.audit_pipeline_chain?.intact ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {attestationReport.audit_pipeline_chain?.intact ? 'CHAIN INTACT' : 'CHAIN BROKEN'}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {attestationReport.audit_pipeline_chain?.entries_checked ?? 0} entries chained (SHA-256)
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
              <div className="text-[10px] text-slate-400 uppercase">Last Checked</div>
              <div className="text-slate-200 font-bold mt-1">
                {attestationReport.checked_at_utc.replace('T', ' ').slice(0, 19)} UTC
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                Head: {attestationReport.audit_pipeline_chain?.head_hash?.slice(0, 16)}...
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Audit Log */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
        <h2 className="text-sm font-bold font-mono text-slate-100">
          WebAuthn Security Event Log ({auditLog.length})
        </h2>
        {auditLog.length === 0 ? (
          <div className="text-xs font-mono text-slate-500">No WebAuthn events recorded yet in this session.</div>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {auditLog.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-950 border border-slate-800 font-mono text-[11px]"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                      ev.event === 'REVOKE' || ev.event === 'ASSERT_REJECTED'
                        ? 'bg-rose-950 border-rose-700 text-rose-300'
                        : 'bg-emerald-950 border-emerald-700 text-emerald-300'
                    }`}
                  >
                    {ev.event}
                  </span>
                  <span className="text-slate-200">{ev.detail}</span>
                </div>
                <span className="text-[10px] text-slate-500">
                  {ev.role} • {ev.timestampUtc.replace('T', ' ').slice(0, 19)} UTC
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
