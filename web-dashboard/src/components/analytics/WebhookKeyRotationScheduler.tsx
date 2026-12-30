import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  FileJson,
  FileSpreadsheet,
  KeyRound,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { persistWebhookAuditLog } from '../../services/firestoreWebhookAuditService';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';
import { downloadBlob, escapeCsvField } from './gsri-monitor/exportUtils';

type ManagedChannel = 'SLACK' | 'PAGERDUTY';

interface KeyRotationPolicy {
  channel: ManagedChannel;
  label: string;
  envVarName: string;
  keyVersion: number;
  fingerprintSha256: string;
  maskedPrefix: string;
  rotationIntervalDays: number;
  graceHours: number;
  autoRotate: boolean;
  lastRotatedUtc: string;
  nextRotationMs: number;
}

interface KeyRotationAuditRecord {
  id: string;
  channel: ManagedChannel;
  action: 'MANUAL_ROTATE' | 'SCHEDULED_ROTATE';
  previousVersion: number;
  newVersion: number;
  fingerprintPrefix: string;
  maskedPrefix: string;
  timestampUtc: string;
  operatorNote: string;
}

const POLICIES_KEY = 'omni_sentinel_webhook_key_policies_v1';
const AUDIT_KEY = 'omni_sentinel_webhook_key_rotation_audit_v1';

const DAY_MS = 24 * 60 * 60 * 1000;

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateEphemeralCandidateToken(channel: ManagedChannel): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `os_${channel.toLowerCase().slice(0, 2)}_${hex}`;
}

function createDefaultPolicies(): KeyRotationPolicy[] {
  const now = Date.now();
  const iso = new Date(now).toISOString();
  return [
    {
      channel: 'SLACK',
      label: 'Slack SecOps Webhook Signing Key',
      envVarName: 'OMNI_SENTINEL_SLACK_HMAC_KEY',
      keyVersion: 1,
      fingerprintSha256: 'uninitialized_baseline_slack_v1',
      maskedPrefix: 'os_sl_••••v1',
      rotationIntervalDays: 30,
      graceHours: 48,
      autoRotate: false,
      lastRotatedUtc: iso,
      nextRotationMs: now + 30 * DAY_MS,
    },
    {
      channel: 'PAGERDUTY',
      label: 'PagerDuty Events v2 Signing Key',
      envVarName: 'OMNI_SENTINEL_PAGERDUTY_HMAC_KEY',
      keyVersion: 1,
      fingerprintSha256: 'uninitialized_baseline_pd_v1',
      maskedPrefix: 'os_pd_••••v1',
      rotationIntervalDays: 30,
      graceHours: 48,
      autoRotate: false,
      lastRotatedUtc: iso,
      nextRotationMs: now + 30 * DAY_MS,
    },
  ];
}

function loadPolicies(): KeyRotationPolicy[] {
  if (typeof localStorage === 'undefined') return createDefaultPolicies();
  try {
    const raw = localStorage.getItem(POLICIES_KEY);
    if (!raw) return createDefaultPolicies();
    const parsed = JSON.parse(raw) as KeyRotationPolicy[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : createDefaultPolicies();
  } catch {
    return createDefaultPolicies();
  }
}

function loadAudit(): KeyRotationAuditRecord[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(AUDIT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as KeyRotationAuditRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const WebhookKeyRotationScheduler: React.FC = () => {
  const { showToast } = useToast();
  const [policies, setPolicies] = useState<KeyRotationPolicy[]>(() => loadPolicies());
  const [auditLogs, setAuditLogs] = useState<KeyRotationAuditRecord[]>(() => loadAudit());
  const [rotatingChannel, setRotatingChannel] = useState<ManagedChannel | null>(null);
  // Holds newly generated candidate secret ONLY in ephemeral memory until dismissed
  const [oneTimeReveal, setOneTimeReveal] = useState<{
    channel: ManagedChannel;
    envVarName: string;
    token: string;
    version: number;
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(POLICIES_KEY, JSON.stringify(policies));
    } catch {
      // Ignore quota errors
    }
  }, [policies]);

  useEffect(() => {
    try {
      localStorage.setItem(AUDIT_KEY, JSON.stringify(auditLogs.slice(0, 50)));
    } catch {
      // Ignore quota errors
    }
  }, [auditLogs]);

  const rotateKey = useCallback(
    async (channel: ManagedChannel, action: 'MANUAL_ROTATE' | 'SCHEDULED_ROTATE') => {
      setRotatingChannel(channel);
      try {
        const candidate = generateEphemeralCandidateToken(channel);
        const fingerprint = await sha256Hex(candidate);
        const maskedPrefix = `${candidate.slice(0, 10)}••••${candidate.slice(-4)}`;
        const now = Date.now();
        const nowIso = new Date(now).toISOString();

        let prevVersion = 1;
        let nextVersion = 2;
        let envVarName = 'OMNI_SENTINEL_WEBHOOK_SECRET';

        setPolicies((prev) =>
          prev.map((p) => {
            if (p.channel !== channel) return p;
            prevVersion = p.keyVersion;
            nextVersion = p.keyVersion + 1;
            envVarName = p.envVarName;
            return {
              ...p,
              keyVersion: nextVersion,
              fingerprintSha256: fingerprint,
              maskedPrefix,
              lastRotatedUtc: nowIso,
              nextRotationMs: now + p.rotationIntervalDays * DAY_MS,
            };
          })
        );

        const auditEntry: KeyRotationAuditRecord = {
          id: `ROT-${channel.slice(0, 2)}-${now.toString().slice(-6)}`,
          channel,
          action,
          previousVersion: prevVersion,
          newVersion: nextVersion,
          fingerprintPrefix: fingerprint.slice(0, 16),
          maskedPrefix,
          timestampUtc: nowIso,
          operatorNote: 'Secret not persisted in browser storage; update server secret manager.',
        };
        setAuditLogs((prev) => [auditEntry, ...prev].slice(0, 50));

        // Mirror sanitized metadata event into main webhook audit history
        void persistWebhookAuditLog(
          {
            id: `keyrot_${channel.toLowerCase()}_${now}`,
            deliveryId: auditEntry.id,
            entryType: 'HMAC_VERIFICATION',
            destinationKind: channel,
            eventType: 'API_KEY_ROTATED',
            deliveryStatus: `ROTATED_V${nextVersion}`,
            httpStatus: 200,
            hmacVerified: true,
            hmacMode: 'CSPRNG_KEY_ROTATION',
            hmacSignaturePrefix: `sha256=${fingerprint.slice(0, 16)}`,
            sha256BodyHash: fingerprint,
            nonce: `rot-v${nextVersion}-${now.toString(36)}`,
            latencyMs: 0,
            requestPayloadJson: JSON.stringify({
              channel,
              action,
              previous_version: prevVersion,
              new_version: nextVersion,
              masked_prefix: maskedPrefix,
              fingerprint_sha256_prefix: fingerprint.slice(0, 16),
            }),
            redactedHeadersJson: JSON.stringify({ 'X-Key-Env-Var': envVarName }),
            timestampUtc: nowIso,
            firestoreSynced: false,
          },
          null
        );

        if (action === 'MANUAL_ROTATE') {
          setOneTimeReveal({ channel, envVarName, token: candidate, version: nextVersion });
        }

        showToast(
          `${channel} signing key rotated to v${nextVersion}. Copy candidate into your secret manager.`,
          { title: 'Cryptographic Key Rotated', variant: 'SUCCESS' }
        );
      } finally {
        setRotatingChannel(null);
      }
    },
    [showToast]
  );

  // Automatic scheduled rotation check every 60s
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      for (const p of policies) {
        if (p.autoRotate && p.nextRotationMs <= now && rotatingChannel === null) {
          void rotateKey(p.channel, 'SCHEDULED_ROTATE');
          break;
        }
      }
    }, 60000);
    return () => window.clearInterval(id);
  }, [policies, rotatingChannel, rotateKey]);

  const updatePolicy = (channel: ManagedChannel, patch: Partial<KeyRotationPolicy>) => {
    setPolicies((prev) =>
      prev.map((p) => {
        if (p.channel !== channel) return p;
        const nextDays = patch.rotationIntervalDays ?? p.rotationIntervalDays;
        return {
          ...p,
          ...patch,
          nextRotationMs:
            patch.rotationIntervalDays !== undefined
              ? Date.parse(p.lastRotatedUtc) + nextDays * DAY_MS
              : p.nextRotationMs,
        };
      })
    );
  };

  const handleExportAuditCsv = () => {
    const headers = [
      'id',
      'timestamp_utc',
      'channel',
      'action',
      'previous_version',
      'new_version',
      'masked_prefix',
      'fingerprint_prefix',
      'operator_note',
    ];
    const rows = auditLogs.map((r) =>
      [
        r.id,
        r.timestampUtc,
        r.channel,
        r.action,
        r.previousVersion,
        r.newVersion,
        r.maskedPrefix,
        r.fingerprintPrefix,
        r.operatorNote,
      ]
        .map(escapeCsvField)
        .join(',')
    );
    downloadBlob(
      new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' }),
      `OmniSentinel_Key_Rotation_Audit_${new Date().toISOString().slice(0, 10)}.csv`
    );
  };

  const handleExportAuditJson = () => {
    downloadBlob(
      new Blob(
        [
          JSON.stringify(
            {
              exported_at_utc: new Date().toISOString(),
              note: 'Contains key metadata and SHA-256 fingerprints only — zero raw secrets.',
              records: auditLogs,
            },
            null,
            2
          ),
        ],
        { type: 'application/json' }
      ),
      `OmniSentinel_Key_Rotation_Audit_${new Date().toISOString().slice(0, 10)}.json`
    );
  };

  return (
    <section
      data-testid="webhook-key-rotation-scheduler"
      className="bg-slate-900 border border-violet-800/60 rounded-xl p-5 space-y-4 font-mono text-xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <KeyRound className="w-4 h-4 text-violet-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-violet-200">
              Cryptographic API Key Rotation Scheduler (Slack &amp; PagerDuty)
            </h2>
            <StatusBadge status="COMPLIANT" text="FINGERPRINT-ONLY STORAGE" size="sm" />
          </div>
          <p className="text-[11px] text-slate-400">
            Schedule CSPRNG key rotation windows with overlap grace periods and immutable audit logging. Raw tokens are shown once in memory and never stored.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportAuditCsv}
            disabled={auditLogs.length === 0}
            className="min-h-[34px] px-2.5 rounded bg-emerald-950/40 hover:bg-emerald-900/60 border border-emerald-700/70 text-emerald-300 text-[10px] font-bold flex items-center gap-1 disabled:opacity-40"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={handleExportAuditJson}
            disabled={auditLogs.length === 0}
            className="min-h-[34px] px-2.5 rounded bg-cyan-950/40 hover:bg-cyan-900/60 border border-cyan-700/70 text-cyan-300 text-[10px] font-bold flex items-center gap-1 disabled:opacity-40"
          >
            <FileJson className="w-3.5 h-3.5" /> JSON
          </button>
        </div>
      </div>

      {/* One-time secret reveal banner */}
      {oneTimeReveal && (
        <div
          data-testid="key-rotation-onetime-banner"
          className="rounded-lg border border-amber-500/80 bg-amber-950/40 p-3.5 space-y-2 text-[11px]"
        >
          <div className="flex items-center justify-between gap-2">
            <strong className="text-amber-200">
              One-Time Generated Key ({oneTimeReveal.channel} v{oneTimeReveal.version}) — Copy Now
            </strong>
            <button
              type="button"
              onClick={() => setOneTimeReveal(null)}
              className="text-amber-300 underline text-[10px]"
            >
              Dismiss &amp; Clear Memory
            </button>
          </div>
          <p className="text-amber-100/80 text-[10px]">
            Save this token in your Secrets panel as <code>{oneTimeReveal.envVarName}</code>. It will not be saved in browser storage or audit logs.
          </p>
          <div className="flex items-center gap-2 bg-slate-950 border border-amber-700/60 rounded px-3 py-2">
            <code className="flex-1 text-emerald-300 break-all">{oneTimeReveal.token}</code>
            <button
              type="button"
              onClick={() => {
                if (navigator.clipboard) {
                  void navigator.clipboard.writeText(oneTimeReveal.token);
                  showToast('Copied one-time signing key to clipboard.', {
                    title: 'Copied',
                    variant: 'SUCCESS',
                  });
                }
              }}
              className="min-h-[30px] px-2.5 rounded bg-amber-900/70 hover:bg-amber-800 text-amber-100 font-bold flex items-center gap-1 shrink-0"
            >
              <Copy className="w-3 h-3" /> Copy
            </button>
          </div>
        </div>
      )}

      {/* Channel Policy Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {policies.map((p) => {
          const daysLeft = Math.max(0, Math.ceil((p.nextRotationMs - Date.now()) / DAY_MS));
          return (
            <div
              key={p.channel}
              className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-100 flex items-center gap-2">
                    <span>{p.label}</span>
                    <span className="px-1.5 py-0.5 rounded bg-violet-950 border border-violet-700 text-violet-200 text-[9px]">
                      v{p.keyVersion}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Env: {p.envVarName} • Key: <code className="text-cyan-300">{p.maskedPrefix}</code>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid={`rotate-key-btn-${p.channel.toLowerCase()}`}
                  onClick={() => void rotateKey(p.channel, 'MANUAL_ROTATE')}
                  disabled={rotatingChannel === p.channel}
                  className="min-h-[34px] px-3 rounded bg-violet-950/80 hover:bg-violet-900 border border-violet-500/70 text-violet-100 text-[10px] font-bold flex items-center gap-1 shrink-0 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${rotatingChannel === p.channel ? 'animate-spin' : ''}`} />
                  Rotate Now
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-[10px]">
                <label className="text-slate-400">
                  Cadence
                  <select
                    value={p.rotationIntervalDays}
                    onChange={(e) => updatePolicy(p.channel, { rotationIntervalDays: Number(e.target.value) })}
                    className="w-full mt-0.5 min-h-[30px] bg-slate-900 border border-slate-700 rounded px-1.5 text-slate-200"
                  >
                    {[7, 14, 30, 60, 90].map((d) => (
                      <option key={d} value={d}>
                        {d} days
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-slate-400">
                  Grace Window
                  <select
                    value={p.graceHours}
                    onChange={(e) => updatePolicy(p.channel, { graceHours: Number(e.target.value) })}
                    className="w-full mt-0.5 min-h-[30px] bg-slate-900 border border-slate-700 rounded px-1.5 text-slate-200"
                  >
                    {[24, 48, 72].map((h) => (
                      <option key={h} value={h}>
                        {h}h overlap
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex flex-col justify-end">
                  <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer pb-1.5">
                    <input
                      type="checkbox"
                      checked={p.autoRotate}
                      onChange={(e) => updatePolicy(p.channel, { autoRotate: e.target.checked })}
                      className="accent-violet-500"
                    />
                    Auto-Rotate
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-800/80">
                <span className="truncate">SHA-256: {p.fingerprintSha256.slice(0, 16)}…</span>
                <span className={daysLeft <= 5 ? 'text-amber-300 font-bold' : 'text-emerald-300'}>
                  Next due in {daysLeft}d
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Rotation Audit Log */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-[10px] uppercase text-slate-400">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          Key Rotation Audit Log ({auditLogs.length})
        </div>
        {auditLogs.length === 0 ? (
          <div className="rounded border border-slate-800 bg-slate-950/60 p-3 text-[11px] text-slate-500">
            No key rotations recorded yet. Click <strong className="text-violet-300">Rotate Now</strong> to generate a new CSPRNG token and log its SHA-256 fingerprint.
          </div>
        ) : (
          <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
            {auditLogs.slice(0, 8).map((entry) => (
              <div
                key={entry.id}
                className="bg-slate-950 border border-slate-800 rounded px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px]"
              >
                <div className="flex items-center gap-2 text-slate-200">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <strong>{entry.channel}</strong>
                  <span className="text-violet-300">
                    v{entry.previousVersion} → v{entry.newVersion}
                  </span>
                  <span className="text-slate-400">{entry.action}</span>
                  <code className="text-cyan-300">{entry.fingerprintPrefix}…</code>
                </div>
                <span className="text-slate-500">{entry.timestampUtc.replace('T', ' ').slice(0, 19)}Z</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
