import React, { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  Copy,
  FileCode2,
  Hash,
  KeyRound,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  verifyAdminWebhookHmac,
  WebhookHmacVerifyResponse,
  WebhookTestDeliveryResponse,
} from '../../services/vardataApiService';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';
import {
  buildAuditEntryFromHmacVerify,
  loadLocalWebhookAuditLogs,
  persistWebhookAuditLog,
} from '../../services/firestoreWebhookAuditService';
import { subscribeAuthUser } from '../../services/firestoreRemediationService';

export interface HmacSignatureInspectorDrawerProps {
  open: boolean;
  record: WebhookTestDeliveryResponse | null;
  onClose: () => void;
}

const SPRING_PANEL = {
  type: 'spring' as const,
  stiffness: 320,
  damping: 32,
  mass: 0.9,
};

export const HmacSignatureInspectorDrawer: React.FC<HmacSignatureInspectorDrawerProps> = ({
  open,
  record,
  onClose,
}) => {
  const { showToast } = useToast();
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<WebhookHmacVerifyResponse | null>(null);
  const [authUid, setAuthUid] = useState<string | null>(null);
  const [toleranceSeconds, setToleranceSeconds] = useState<number>(300);

  useEffect(() => subscribeAuthUser((user) => setAuthUid(user?.uid ?? null)), []);

  useEffect(() => {
    setVerifyResult(null);
  }, [record?.delivery_id]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const copyText = (label: string, value: string) => {
    if (!navigator.clipboard) {
      showToast('Clipboard API unavailable in this browser context.', {
        title: 'Copy Notice',
        variant: 'WARNING',
      });
      return;
    }
    void navigator.clipboard.writeText(value).then(() => {
      showToast(`Copied ${label} to clipboard.`, { title: 'Copied', variant: 'SUCCESS' });
    });
  };

  const handleVerifyLive = async () => {
    if (!record) return;
    setVerifying(true);
    try {
      const res = await verifyAdminWebhookHmac({
        rawPayload: record.canonical_payload_json,
        signature: record.hmac_signature,
      });
      setVerifyResult(res);
      void persistWebhookAuditLog(
        buildAuditEntryFromHmacVerify(
          res,
          record.canonical_payload_json,
          record.hmac_signature,
          record.delivery_id
        ),
        authUid
      );
      showToast(
        res.verified ? `HMAC proof valid (${res.mode}).` : `HMAC mismatch (${res.mode}).`,
        { title: 'Signature Verification', variant: res.verified ? 'SUCCESS' : 'WARNING' }
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Verification failed', {
        title: 'Verification Error',
        variant: 'ERROR',
      });
    } finally {
      setVerifying(false);
    }
  };

  const headers: Record<string, string> =
    record?.request_headers ??
    (record
      ? {
          'Content-Type': 'application/json',
          'User-Agent': 'OmniSentinel-AlertModule/3.1',
          'X-OmniSentinel-Incident-Id': record.test_event_id,
          'X-OmniSentinel-Destination': String(record.destination_kind ?? 'GENERIC'),
          'X-OmniSentinel-Timestamp': record.timestamp_utc,
          'X-OmniSentinel-Nonce': record.nonce,
          'X-OmniSentinel-Signature': record.hmac_signature,
          ...(record.signature_fips_204
            ? { 'X-Sentinel-PQC-Seal': record.signature_fips_204 }
            : {}),
        }
      : {});

  const unixTimestamp =
    record?.unix_timestamp ??
    (record?.timestamp_utc ? Math.floor(new Date(record.timestamp_utc).getTime() / 1000) : null);

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {open && (
          <motion.div
            key="hmac-inspector-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
            className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-label="HMAC Cryptographic Signature Inspector"
            data-testid="hmac-inspector-drawer"
            onClick={onClose}
          >
            <motion.aside
              key="hmac-inspector-panel"
              initial={{ x: '100%', opacity: 0.85, scale: 0.99 }}
              animate={{ x: 0, opacity: 1, scale: 1 }}
              exit={{ x: '100%', opacity: 0.9, scale: 0.99 }}
              transition={SPRING_PANEL}
              className="w-full max-w-2xl h-full bg-slate-950/95 backdrop-blur-xl border-l border-cyan-600/70 shadow-2xl shadow-cyan-950/40 flex flex-col font-mono text-xs overflow-hidden neon-glow-cyan will-change-transform"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-800 bg-slate-900/90 backdrop-blur-sm">
                <div className="flex items-center gap-2.5 min-w-0">
                  <motion.div
                    initial={{ rotate: -18, scale: 0.85 }}
                    animate={{ rotate: 0, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 22, delay: 0.06 }}
                    className="shrink-0"
                  >
                    <KeyRound className="w-5 h-5 text-cyan-400" />
                  </motion.div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold uppercase tracking-wider text-slate-100 terminal-accent-text truncate">
                      HMAC Cryptographic Signature Inspector
                    </h2>
                    <p className="text-[11px] text-slate-400 truncate">
                      {record
                        ? `${record.delivery_id} • ${record.destination_label ?? record.destination_kind ?? 'GENERIC'}`
                        : 'Inspect webhook headers, timestamps, and cryptographic proof hashes'}
                    </p>
                  </div>
                </div>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.94 }}
                  type="button"
                  aria-label="Close HMAC Inspector Drawer"
                  data-testid="close-hmac-inspector-btn"
                  onClick={onClose}
                  className="min-w-[40px] min-h-[40px] rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </motion.button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {!record ? (
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.08 }}
                    className="rounded-lg border border-slate-800 bg-slate-900/60 p-5 text-slate-400 space-y-2"
                  >
                    <p className="font-bold text-slate-200">No webhook delivery selected yet.</p>
                    <p className="text-[11px]">
                      Run a single payload delivery or multi-destination Slack/PagerDuty batch test in the Administrative Webhook Testing Panel, then click <strong className="text-cyan-300">Inspect HMAC</strong> to review headers, timestamps, and proof digests.
                    </p>
                  </motion.div>
                ) : (
                  <>
                    {/* Status & live verify */}
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.05, type: 'spring', stiffness: 360, damping: 28 }}
                      className="bg-slate-900/80 border border-slate-800 rounded-lg p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <StatusBadge
                            status={
                              record.delivery_status.startsWith('DELIVERED')
                                ? 'COMPLIANT'
                                : record.delivery_status.startsWith('BLOCKED')
                                ? 'CRITICAL'
                                : 'INFO'
                            }
                            text={record.delivery_status}
                            size="sm"
                          />
                          <StatusBadge
                            status={record.server_secret_configured ? 'COMPLIANT' : 'WARNING'}
                            text={
                              record.server_secret_configured
                                ? 'KEYED HMAC-SHA256'
                                : 'UNSIGNED SHA-256 FALLBACK'
                            }
                            size="sm"
                          />
                        </div>
                        <motion.button
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.96 }}
                          type="button"
                          data-testid="drawer-verify-hmac-btn"
                          onClick={() => void handleVerifyLive()}
                          disabled={verifying}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-600/70 text-emerald-200 font-bold flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          {verifying ? 'Verifying…' : 'Verify HMAC Live'}
                        </motion.button>
                      </div>

                      <AnimatePresence mode="wait">
                        {verifyResult && (
                          <motion.div
                            key={`${verifyResult.status}-${verifyResult.verified}`}
                            initial={{ opacity: 0, y: -6, scale: 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -6, scale: 0.98 }}
                            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                            data-testid="drawer-verify-hmac-result"
                            className={`rounded-lg border p-2.5 flex items-center gap-2 text-[11px] ${
                              verifyResult.verified
                                ? 'bg-emerald-950/30 border-emerald-700/70 text-emerald-200'
                                : 'bg-rose-950/30 border-rose-700/70 text-rose-200'
                            }`}
                          >
                            {verifyResult.verified ? (
                              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                            ) : (
                              <XCircle className="w-4 h-4 shrink-0 text-rose-400" />
                            )}
                            <span>
                              <strong>{verifyResult.status}</strong> ({verifyResult.mode}) • expected{' '}
                              {verifyResult.expected_prefix} vs provided {verifyResult.provided_prefix}
                            </span>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>

                    {/* Timestamps & Nonce */}
                    <motion.div
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.09, type: 'spring', stiffness: 360, damping: 28 }}
                      className="bg-slate-900/80 border border-slate-800 rounded-lg p-4 space-y-2.5"
                    >
                      <h3 className="font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-cyan-400" />
                        Timestamps &amp; Replay Nonce
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
                        <div className="bg-slate-950 border border-slate-800 rounded p-2.5">
                          <span className="text-slate-500 block">ISO-8601 UTC</span>
                          <strong className="text-slate-200 break-all">{record.timestamp_utc}</strong>
                        </div>
                        <div className="bg-slate-950 border border-slate-800 rounded p-2.5">
                          <span className="text-slate-500 block">Unix Epoch (s)</span>
                          <strong className="terminal-telemetry-readout text-cyan-300">
                            {unixTimestamp ?? '—'}
                          </strong>
                        </div>
                        <div className="bg-slate-950 border border-slate-800 rounded p-2.5">
                          <span className="text-slate-500 block">Latency / HTTP</span>
                          <strong className="text-slate-200">
                            {record.latency_ms}ms / {record.http_status ?? 'SPOOL'}
                          </strong>
                        </div>
                      </div>
                      <div className="bg-slate-950 border border-slate-800 rounded p-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[10px] text-slate-500 block">Unique Replay Nonce</span>
                          <code className="text-emerald-300 break-all">{record.nonce}</code>
                        </div>
                        <button
                          type="button"
                          aria-label="Copy nonce"
                          onClick={() => copyText('nonce', record.nonce)}
                          className="min-w-[36px] min-h-[36px] rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 flex items-center justify-center shrink-0"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Replay Attack Detection & Timestamp Tolerance Slider */}
                      {(() => {
                        const nowSec = Math.floor(Date.now() / 1000);
                        const signedSkewSec =
                          unixTimestamp !== null ? nowSec - unixTimestamp : null;
                        const absSkewSec =
                          signedSkewSec !== null ? Math.abs(signedSkewSec) : null;
                        const dupCount = record.nonce
                          ? loadLocalWebhookAuditLogs().filter(
                              (e) => e.nonce === record.nonce
                            ).length
                          : 0;
                        const isDuplicateReplay = dupCount > 1;
                        const isExpiredSkew =
                          absSkewSec !== null && absSkewSec > toleranceSeconds;
                        const isFutureSkew =
                          signedSkewSec !== null && signedSkewSec < -toleranceSeconds;
                        const ratioPct =
                          absSkewSec !== null
                            ? Math.min(100, Math.round((absSkewSec / toleranceSeconds) * 100))
                            : 0;

                        const verdict = isDuplicateReplay
                          ? 'DUPLICATE NONCE REPLAY'
                          : isFutureSkew
                          ? 'FUTURE CLOCK SKEW'
                          : isExpiredSkew
                          ? 'STALE TIMESTAMP'
                          : 'FRESH & UNIQUE';
                        const verdictBadge =
                          isDuplicateReplay || isExpiredSkew || isFutureSkew
                            ? 'CRITICAL'
                            : 'COMPLIANT';

                        return (
                          <div
                            data-testid="drawer-replay-detection-panel"
                            className="bg-slate-950/90 border border-slate-800 rounded-lg p-3 space-y-2.5 text-[11px]"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-slate-200 uppercase text-[10px]">
                                Replay Attack Detection Check
                              </span>
                              <StatusBadge status={verdictBadge} text={verdict} size="sm" />
                            </div>

                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[10px] text-slate-400">
                                <span>Timestamp Tolerance Window</span>
                                <strong className="text-cyan-300">{toleranceSeconds}s</strong>
                              </div>
                              <input
                                type="range"
                                min={30}
                                max={900}
                                step={30}
                                aria-label="Timestamp tolerance threshold in seconds"
                                data-testid="drawer-timestamp-tolerance-slider"
                                value={toleranceSeconds}
                                onChange={(e) => setToleranceSeconds(Number(e.target.value))}
                                className="w-full accent-cyan-500 cursor-pointer"
                              />
                              <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                                <div
                                  className={`h-full transition-all ${
                                    isExpiredSkew || isFutureSkew
                                      ? 'bg-rose-500'
                                      : ratioPct > 75
                                      ? 'bg-amber-400'
                                      : 'bg-emerald-400'
                                  }`}
                                  style={{ width: `${ratioPct}%` }}
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-[10px]">
                              <div className="text-slate-400">
                                Clock Skew:{' '}
                                <strong className={isExpiredSkew || isFutureSkew ? 'text-rose-300' : 'text-emerald-300'}>
                                  {signedSkewSec !== null
                                    ? `${signedSkewSec >= 0 ? '+' : ''}${signedSkewSec}s`
                                    : 'N/A'}
                                </strong>
                              </div>
                              <div className="text-slate-400 text-right">
                                Nonce Occurrences:{' '}
                                <strong className={isDuplicateReplay ? 'text-rose-300' : 'text-emerald-300'}>
                                  {dupCount}
                                </strong>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </motion.div>

                    {/* Cryptographic Proof Hashes */}
                    <motion.div
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.13, type: 'spring', stiffness: 360, damping: 28 }}
                      className="bg-slate-900/80 border border-slate-800 rounded-lg p-4 space-y-2.5"
                    >
                      <h3 className="font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
                        <Hash className="w-3.5 h-3.5 text-emerald-400" />
                        Cryptographic Proof Hashes
                      </h3>
                      {[
                        {
                          label: 'HMAC-SHA256 / Signature Header',
                          value: record.hmac_signature,
                          color: 'text-cyan-300',
                        },
                        {
                          label: 'SHA-256 Body Digest',
                          value: record.sha256_body_hash ?? 'Unavailable (legacy delivery)',
                          color: 'text-slate-200',
                        },
                        {
                          label: 'SHA3-384 Forensic Proof Digest',
                          value: record.sha3_384_proof_hash ?? 'Unavailable (legacy delivery)',
                          color: 'text-emerald-300',
                        },
                        {
                          label: 'NIST FIPS 204 ML-DSA-87 Token',
                          value: record.signature_fips_204 ?? 'Unavailable (legacy delivery)',
                          color: 'text-violet-300',
                        },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className="bg-slate-950 border border-slate-800 rounded p-2.5 flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <span className="text-[10px] text-slate-500 block">{item.label}</span>
                            <code className={`${item.color} break-all text-[11px]`}>
                              {item.value}
                            </code>
                          </div>
                          <button
                            type="button"
                            aria-label={`Copy ${item.label}`}
                            onClick={() => copyText(item.label, item.value)}
                            className="min-w-[36px] min-h-[36px] rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 flex items-center justify-center shrink-0"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </motion.div>

                    {/* Request Headers Table */}
                    <motion.div
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.17, type: 'spring', stiffness: 360, damping: 28 }}
                      className="bg-slate-900/80 border border-slate-800 rounded-lg p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold uppercase tracking-wider text-slate-200">
                          Signed Request Headers
                        </h3>
                        <button
                          type="button"
                          onClick={() => copyText('headers JSON', JSON.stringify(headers, null, 2))}
                          className="min-h-[34px] px-2.5 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[10px] flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" />
                          Copy Headers
                        </button>
                      </div>
                      <div className="border border-slate-800 rounded overflow-hidden">
                        {Object.entries(headers).map(([k, v]) => (
                          <div
                            key={k}
                            className="grid grid-cols-1 sm:grid-cols-3 gap-1 px-3 py-2 border-b last:border-b-0 border-slate-800/80 bg-slate-950/80"
                          >
                            <span className="text-cyan-400 font-bold break-all">{k}</span>
                            <span className="sm:col-span-2 text-slate-300 break-all">{v}</span>
                          </div>
                        ))}
                      </div>
                    </motion.div>

                    {/* Canonical Wire Payload */}
                    <motion.div
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.21, type: 'spring', stiffness: 360, damping: 28 }}
                      className="bg-slate-900/80 border border-slate-800 rounded-lg p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
                          <FileCode2 className="w-3.5 h-3.5 text-amber-400" />
                          Canonical Signed Wire Payload
                        </h3>
                        <button
                          type="button"
                          onClick={() =>
                            copyText('canonical payload', record.canonical_payload_json)
                          }
                          className="min-h-[34px] px-2.5 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[10px] flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" />
                          Copy JSON
                        </button>
                      </div>
                      <pre className="bg-slate-950 border border-slate-800 rounded p-3 text-[10px] text-emerald-300 overflow-x-auto max-h-56">
                        {JSON.stringify(record.payload, null, 2)}
                      </pre>
                    </motion.div>
                  </>
                )}
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
};
