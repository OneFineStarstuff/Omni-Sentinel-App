import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Code2,
  KeyRound,
  Layers,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Webhook,
  XCircle,
} from 'lucide-react';
import {
  runAdminWebhookReplayTest,
  sendAdminWebhookBatchTest,
  sendAdminWebhookTestDelivery,
  verifyAdminWebhookHmac,
  WebhookBatchDestination,
  WebhookBatchTestResponse,
  WebhookHmacVerifyResponse,
  WebhookReplayTestResponse,
  WebhookTestDeliveryResponse,
} from '../../services/vardataApiService';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';
import {
  buildAuditEntryFromDelivery,
  buildAuditEntryFromHmacVerify,
  persistWebhookAuditLog,
} from '../../services/firestoreWebhookAuditService';
import { subscribeAuthUser } from '../../services/firestoreRemediationService';
import { useWebhookRetryQueue } from '../../hooks/useWebhookRetryQueue';
import { WebhookRetryQueuePanel } from './WebhookRetryQueuePanel';
import { webhookTokenBucketLimiter } from '../../services/webhookTokenBucketLimiter';

type TestTab = 'DELIVERY' | 'BATCH' | 'HMAC' | 'REPLAY';

interface DestinationDraft extends WebhookBatchDestination {
  id: string;
  enabled: boolean;
  url: string;
  placeholder: string;
}

const PAYLOAD_TEMPLATES: Record<'G_SRI_THRESHOLD_EXCEEDED' | 'TEE_PCR_MATCH_FALSE', Record<string, unknown>> = {
  G_SRI_THRESHOLD_EXCEEDED: {
    text: '[CUSTOM TEST] Global Systemic Risk Index exceeded critical threshold (0.72 >= 0.65).',
    priority: 'CRITICAL',
    metrics: {
      g_sri: 0.72,
      threshold_limit: 0.65,
      s_sys: 0.89,
      delta_drift: 0.072,
    },
    custom_tags: ['admin-test', 'gsri-breach', 'slack-pagerduty-verify'],
  },
  TEE_PCR_MATCH_FALSE: {
    text: '[CUSTOM TEST] Node TEE-INTEL-02 reported PCR_MATCH=FALSE (digest mismatch).',
    priority: 'CRITICAL',
    metrics: {
      tee_node_id: 'TEE-INTEL-02',
      pcr_register: 'MRTD / RTMR[0..3]',
      pcr_match: 'FALSE',
    },
    custom_tags: ['admin-test', 'pcr-mismatch', 'enclave-isolation'],
  },
};

const DEFAULT_DESTINATIONS: DestinationDraft[] = [
  {
    id: 'slack',
    kind: 'SLACK',
    label: 'Slack SecOps Channel',
    enabled: true,
    url: '',
    placeholder: 'https://hooks.slack.com/services/... (blank = env/spool)',
  },
  {
    id: 'pagerduty',
    kind: 'PAGERDUTY',
    label: 'PagerDuty Events v2',
    enabled: true,
    url: '',
    placeholder: 'https://events.pagerduty.com/v2/enqueue (blank = env/spool)',
  },
  {
    id: 'generic',
    kind: 'GENERIC',
    label: 'Custom HTTPS Webhook',
    enabled: false,
    url: '',
    placeholder: 'https://siem.example.org/webhooks/omni-sentinel',
  },
];

export interface AdminWebhookTestingPanelProps {
  onInspectRecord?: (record: WebhookTestDeliveryResponse) => void;
}

export const AdminWebhookTestingPanel: React.FC<AdminWebhookTestingPanelProps> = ({
  onInspectRecord,
}) => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<TestTab>('DELIVERY');
  const [authUid, setAuthUid] = useState<string | null>(null);

  useEffect(() => subscribeAuthUser((user) => setAuthUid(user?.uid ?? null)), []);

  const retryQueue = useWebhookRetryQueue({
    authUid,
    onAttemptComplete: (res) => {
      if (res.delivery_status.startsWith('DELIVERED')) {
        showToast(`Retry succeeded for ${res.destination_label ?? res.destination_kind} (${res.delivery_id}).`, {
          title: 'Webhook Retry Delivered',
          variant: 'SUCCESS',
        });
      }
    },
  });

  // Shared event & custom JSON payload editor state
  const [eventType, setEventType] = useState<'G_SRI_THRESHOLD_EXCEEDED' | 'TEE_PCR_MATCH_FALSE'>(
    'G_SRI_THRESHOLD_EXCEEDED'
  );
  const [useCustomPayload, setUseCustomPayload] = useState(false);
  const [customPayloadText, setCustomPayloadText] = useState<string>(() =>
    JSON.stringify(PAYLOAD_TEMPLATES.G_SRI_THRESHOLD_EXCEEDED, null, 2)
  );

  // Single delivery state
  const [webhookUrl, setWebhookUrl] = useState('');
  const [deliveryBusy, setDeliveryBusy] = useState(false);
  const [lastDelivery, setLastDelivery] = useState<WebhookTestDeliveryResponse | null>(null);

  // Multi-destination batch state
  const [destinations, setDestinations] = useState<DestinationDraft[]>(DEFAULT_DESTINATIONS);
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchResult, setBatchResult] = useState<WebhookBatchTestResponse | null>(null);

  // HMAC state
  const [hmacPayload, setHmacPayload] = useState('');
  const [hmacSignature, setHmacSignature] = useState('');
  const [hmacBusy, setHmacBusy] = useState(false);
  const [hmacResult, setHmacResult] = useState<WebhookHmacVerifyResponse | null>(null);

  // Replay state
  const [replayEventId, setReplayEventId] = useState('');
  const [replayNonce, setReplayNonce] = useState('');
  const [replayTimestamp, setReplayTimestamp] = useState('');
  const [replayBusy, setReplayBusy] = useState(false);
  const [replayHistory, setReplayHistory] = useState<WebhookReplayTestResponse[]>([]);

  const parsedCustomPayload = useMemo((): {
    valid: boolean;
    obj?: Record<string, unknown>;
    error?: string;
  } => {
    if (!useCustomPayload) return { valid: true };
    try {
      const parsed = JSON.parse(customPayloadText);
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        return { valid: false, error: 'Payload must be a JSON object ({ ... }).' };
      }
      return { valid: true, obj: parsed as Record<string, unknown> };
    } catch (err) {
      return { valid: false, error: err instanceof Error ? err.message : 'Invalid JSON syntax' };
    }
  }, [useCustomPayload, customPayloadText]);

  const handleEventTypeChange = (nextType: 'G_SRI_THRESHOLD_EXCEEDED' | 'TEE_PCR_MATCH_FALSE') => {
    setEventType(nextType);
    if (!useCustomPayload) {
      setCustomPayloadText(JSON.stringify(PAYLOAD_TEMPLATES[nextType], null, 2));
    }
  };

  const handleFormatCustomJson = () => {
    if (!parsedCustomPayload.valid || !parsedCustomPayload.obj) {
      showToast(parsedCustomPayload.error ?? 'Fix JSON syntax before formatting.', {
        title: 'Invalid JSON',
        variant: 'WARNING',
      });
      return;
    }
    setCustomPayloadText(JSON.stringify(parsedCustomPayload.obj, null, 2));
  };

  const handleResetCustomJson = () => {
    setCustomPayloadText(JSON.stringify(PAYLOAD_TEMPLATES[eventType], null, 2));
  };

  const hydrateFromDelivery = (res: WebhookTestDeliveryResponse) => {
    setLastDelivery(res);
    setHmacPayload(res.canonical_payload_json);
    setHmacSignature(res.hmac_signature);
    setHmacResult(null);
    setReplayEventId(res.test_event_id);
    setReplayNonce(res.nonce);
    setReplayTimestamp(res.timestamp_utc);
  };

  const handleSendTest = async () => {
    if (useCustomPayload && !parsedCustomPayload.valid) {
      showToast(parsedCustomPayload.error ?? 'Fix custom JSON payload before sending.', {
        title: 'Invalid Custom Payload',
        variant: 'ERROR',
      });
      return;
    }
    const gate = webhookTokenBucketLimiter.tryConsume(1);
    if (!gate.allowed) {
      const retrySec = (gate.retryAfterMs / 1000).toFixed(1);
      const nowIso = new Date().toISOString();
      void persistWebhookAuditLog(
        {
          id: `rl_${Date.now()}`,
          deliveryId: `RATE-LIMIT-${Date.now()}`,
          entryType: 'DELIVERY',
          destinationKind: 'GENERIC',
          eventType,
          deliveryStatus: 'RATE_LIMITED_429',
          httpStatus: 429,
          hmacVerified: false,
          hmacMode: 'SKIPPED_THROTTLED',
          hmacSignaturePrefix: 'none',
          nonce: `rl-${Date.now()}`,
          latencyMs: 0,
          requestPayloadJson: JSON.stringify({ event_type: eventType, reason: 'token_bucket_exhausted', retry_after_ms: gate.retryAfterMs }),
          redactedHeadersJson: JSON.stringify({ 'Retry-After': retrySec }),
          timestampUtc: nowIso,
          firestoreSynced: false,
        },
        authUid
      );
      showToast(`HTTP 429 Rate Limited — token bucket exhausted. Retry in ${retrySec}s.`, {
        title: 'Rate Limit Exceeded',
        variant: 'WARNING',
      });
      return;
    }
    setDeliveryBusy(true);
    try {
      const res = await sendAdminWebhookTestDelivery({
        eventType,
        webhookUrl: webhookUrl.trim() || undefined,
        customPayload: useCustomPayload ? parsedCustomPayload.obj : undefined,
      });
      hydrateFromDelivery(res);
      void persistWebhookAuditLog(buildAuditEntryFromDelivery(res, 'DELIVERY'), authUid);

      const blocked = res.delivery_status.startsWith('BLOCKED');
      const retryCheck = retryQueue.enqueueFailedDelivery(res, {
        url: webhookUrl.trim() || undefined,
        customPayload: useCustomPayload ? parsedCustomPayload.obj : undefined,
      });
      showToast(
        blocked
          ? `Webhook URL blocked by safety policy (${res.error_detail ?? 'unsafe host'}). Not retried.`
          : retryCheck.queued
          ? `Delivery failed (${res.delivery_status}). Queued for exponential backoff retry.`
          : `Test payload processed: ${res.delivery_status} (${res.latency_ms}ms).`,
        {
          title: 'Admin Webhook Test',
          variant: blocked ? 'ERROR' : retryCheck.queued ? 'WARNING' : 'SUCCESS',
        }
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Webhook test failed', {
        title: 'Webhook Delivery Error',
        variant: 'ERROR',
      });
    } finally {
      setDeliveryBusy(false);
    }
  };

  const handleRunBatchVerification = async () => {
    if (useCustomPayload && !parsedCustomPayload.valid) {
      showToast(parsedCustomPayload.error ?? 'Fix custom JSON payload before batch verification.', {
        title: 'Invalid Custom Payload',
        variant: 'ERROR',
      });
      return;
    }
    const enabledDestinations = destinations
      .filter((d) => d.enabled)
      .map((d) => ({ kind: d.kind, label: d.label, url: d.url.trim() || undefined }));

    if (enabledDestinations.length === 0) {
      showToast('Enable at least one destination (Slack, PagerDuty, or Generic).', {
        title: 'No Destinations Selected',
        variant: 'WARNING',
      });
      return;
    }

    const gate = webhookTokenBucketLimiter.tryConsume(1);
    if (!gate.allowed) {
      const retrySec = (gate.retryAfterMs / 1000).toFixed(1);
      const nowIso = new Date().toISOString();
      void persistWebhookAuditLog(
        {
          id: `rl_batch_${Date.now()}`,
          deliveryId: `RATE-LIMIT-BATCH-${Date.now()}`,
          entryType: 'BATCH_DELIVERY',
          destinationKind: 'GENERIC',
          eventType,
          deliveryStatus: 'RATE_LIMITED_429',
          httpStatus: 429,
          hmacVerified: false,
          hmacMode: 'SKIPPED_THROTTLED',
          hmacSignaturePrefix: 'none',
          nonce: `rlb-${Date.now()}`,
          latencyMs: 0,
          requestPayloadJson: JSON.stringify({ event_type: eventType, destination_count: enabledDestinations.length, reason: 'token_bucket_exhausted', retry_after_ms: gate.retryAfterMs }),
          redactedHeadersJson: JSON.stringify({ 'Retry-After': retrySec }),
          timestampUtc: nowIso,
          firestoreSynced: false,
        },
        authUid
      );
      showToast(`HTTP 429 Rate Limited — batch throttled. Retry in ${retrySec}s.`, {
        title: 'Rate Limit Exceeded',
        variant: 'WARNING',
      });
      return;
    }

    setBatchBusy(true);
    try {
      const res = await sendAdminWebhookBatchTest({
        eventType,
        destinations: enabledDestinations,
        customPayload: useCustomPayload ? parsedCustomPayload.obj : undefined,
      });
      setBatchResult(res);
      if (res.results.length > 0) {
        hydrateFromDelivery(res.results[0]);
      }
      let queuedCount = 0;
      for (const item of res.results) {
        void persistWebhookAuditLog(buildAuditEntryFromDelivery(item, 'BATCH_DELIVERY'), authUid);
        const destDraft = destinations.find((d) => d.kind === item.destination_kind);
        const rq = retryQueue.enqueueFailedDelivery(item, {
          url: destDraft?.url.trim() || undefined,
          customPayload: useCustomPayload ? parsedCustomPayload.obj : undefined,
        });
        if (rq.queued) queuedCount += 1;
      }
      showToast(
        `Batch complete: ${res.delivered_count} delivered, ${res.spooled_count} spooled, ${res.blocked_count} blocked${
          queuedCount > 0 ? `, ${queuedCount} queued for retry` : ''
        }.`,
        {
          title: 'Multi-Destination Batch Test',
          variant: res.blocked_count > 0 || queuedCount > 0 ? 'WARNING' : 'SUCCESS',
        }
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Batch verification failed', {
        title: 'Batch Test Error',
        variant: 'ERROR',
      });
    } finally {
      setBatchBusy(false);
    }
  };

  const handleVerifyHmac = async () => {
    if (!hmacPayload.trim()) {
      showToast('Send a test delivery or enter a JSON payload first.', {
        title: 'Payload Required',
        variant: 'WARNING',
      });
      return;
    }
    setHmacBusy(true);
    try {
      const res = await verifyAdminWebhookHmac({
        rawPayload: hmacPayload,
        signature: hmacSignature,
      });
      setHmacResult(res);
      void persistWebhookAuditLog(
        buildAuditEntryFromHmacVerify(
          res,
          hmacPayload,
          hmacSignature,
          lastDelivery?.delivery_id
        ),
        authUid
      );
      showToast(
        res.verified
          ? `HMAC signature verified (${res.mode}).`
          : `Signature mismatch detected (${res.mode}).`,
        {
          title: 'HMAC Verification',
          variant: res.verified ? 'SUCCESS' : 'WARNING',
        }
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'HMAC verification error', {
        title: 'Verification Error',
        variant: 'ERROR',
      });
    } finally {
      setHmacBusy(false);
    }
  };

  const handleTamperPayload = () => {
    if (!hmacPayload) return;
    setHmacPayload((prev) => `${prev} `);
    setHmacResult(null);
  };

  const runReplayCheck = async (mode: 'CURRENT' | 'FRESH' | 'EXPIRED') => {
    setReplayBusy(true);
    try {
      let eventId = replayEventId || `REPLAY-${Date.now().toString().slice(-6)}`;
      let nonce = replayNonce || `nonce-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
      let ts = replayTimestamp || new Date().toISOString();

      if (mode === 'FRESH') {
        eventId = `REPLAY-${Date.now().toString().slice(-6)}`;
        nonce = `nonce-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
        ts = new Date().toISOString();
        setReplayEventId(eventId);
        setReplayNonce(nonce);
        setReplayTimestamp(ts);
      } else if (mode === 'EXPIRED') {
        ts = new Date(Date.now() - 15 * 60 * 1000).toISOString();
      }

      const res = await runAdminWebhookReplayTest({
        eventId,
        nonce,
        eventTimestampUtc: ts,
        maxSkewSeconds: 300,
      });
      setReplayHistory((prev) => [res, ...prev].slice(0, 8));
      showToast(`${res.status}: ${res.reason}`, {
        title: 'Replay Protection Test',
        variant: res.accepted ? 'SUCCESS' : 'WARNING',
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Replay test error', {
        title: 'Replay Test Error',
        variant: 'ERROR',
      });
    } finally {
      setReplayBusy(false);
    }
  };

  const updateDestination = (id: string, patch: Partial<DestinationDraft>) => {
    setDestinations((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  return (
    <section
      data-testid="admin-webhook-testing-panel"
      className="cockpit-hud-card neon-glow-cyan bg-slate-900 border border-cyan-800/60 rounded-xl p-5 font-mono text-xs space-y-4"
    >
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Webhook className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-100 terminal-accent-text">
              Administrative Webhook Testing Panel
            </h2>
            <StatusBadge
              status={lastDelivery?.server_secret_configured ? 'COMPLIANT' : 'INFO'}
              text={
                lastDelivery
                  ? lastDelivery.server_secret_configured
                    ? 'HMAC SECRET ARMED'
                    : 'UNSIGNED FALLBACK (SET SECRET)'
                  : 'READY'
              }
              size="sm"
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Edit custom JSON payloads, run multi-destination Slack &amp; PagerDuty batch checks, verify HMAC-SHA256 proofs, and test replay defenses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800" role="tablist" aria-label="Webhook test modes">
          {([
            { id: 'DELIVERY', label: 'Single Delivery', icon: Send },
            { id: 'BATCH', label: 'Batch (Slack/PD)', icon: Layers },
            { id: 'HMAC', label: 'HMAC Verify', icon: KeyRound },
            { id: 'REPLAY', label: 'Replay Tests', icon: RotateCcw },
          ] as const).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              data-testid={`webhook-test-tab-${id.toLowerCase()}`}
              onClick={() => setActiveTab(id)}
              className={`min-h-[38px] px-3 py-1.5 rounded text-[11px] font-bold flex items-center gap-1.5 transition-all ${
                activeTab === id
                  ? 'bg-cyan-900/70 text-cyan-200 border border-cyan-500/70'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Shared Scenario Selector + Custom JSON Payload Editor (for Delivery & Batch) */}
      {(activeTab === 'DELIVERY' || activeTab === 'BATCH') && (
        <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3.5 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-[10px] uppercase text-slate-400" htmlFor="webhook-event-type">
                Scenario:
              </label>
              <select
                id="webhook-event-type"
                data-testid="webhook-test-event-select"
                value={eventType}
                onChange={(e) =>
                  handleEventTypeChange(e.target.value as 'G_SRI_THRESHOLD_EXCEEDED' | 'TEE_PCR_MATCH_FALSE')
                }
                className="min-h-[36px] bg-slate-900 border border-slate-700 rounded px-2.5 text-slate-200"
              >
                <option value="G_SRI_THRESHOLD_EXCEEDED">G-SRI Critical Threshold Exceeded (0.72)</option>
                <option value="TEE_PCR_MATCH_FALSE">TEE/TPM Attestation PCR_MATCH=FALSE</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="toggle-custom-payload-editor-btn"
                onClick={() => setUseCustomPayload((v) => !v)}
                className={`min-h-[36px] px-3 py-1 rounded border text-[11px] font-bold flex items-center gap-1.5 ${
                  useCustomPayload
                    ? 'bg-violet-950/70 border-violet-500/80 text-violet-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                {useCustomPayload ? 'Custom Payload: ON' : 'Custom Payload: OFF'}
              </button>
              {useCustomPayload && (
                <>
                  <StatusBadge
                    status={parsedCustomPayload.valid ? 'COMPLIANT' : 'CRITICAL'}
                    text={parsedCustomPayload.valid ? 'VALID JSON' : 'SYNTAX ERROR'}
                    size="sm"
                  />
                  <button
                    type="button"
                    data-testid="format-custom-payload-btn"
                    onClick={handleFormatCustomJson}
                    className="min-h-[36px] px-2.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[10px]"
                  >
                    Format
                  </button>
                  <button
                    type="button"
                    data-testid="reset-custom-payload-btn"
                    onClick={handleResetCustomJson}
                    className="min-h-[36px] px-2.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[10px]"
                  >
                    Reset Template
                  </button>
                </>
              )}
            </div>
          </div>

          {useCustomPayload && (
            <div className="space-y-1.5">
              <textarea
                aria-label="Custom webhook JSON payload editor"
                data-testid="webhook-custom-payload-editor"
                rows={7}
                value={customPayloadText}
                onChange={(e) => setCustomPayloadText(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-[11px] text-emerald-300 font-mono focus:outline-none focus:border-cyan-500"
              />
              {!parsedCustomPayload.valid && (
                <p className="text-[11px] text-rose-400">
                  {parsedCustomPayload.error}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === 'DELIVERY' && (
        <div className="space-y-3" data-testid="webhook-delivery-section">
          <div>
            <label className="block text-[10px] uppercase text-slate-400 mb-1" htmlFor="webhook-target-url">
              Optional HTTPS Webhook URL (leave blank to use env / local signed spool)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="webhook-target-url"
                data-testid="webhook-test-url-input"
                type="url"
                placeholder="https://hooks.slack.com/services/..."
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                className="flex-1 min-h-[42px] bg-slate-950 border border-slate-700 rounded-lg px-3 text-slate-200 placeholder:text-slate-600"
              />
              <button
                type="button"
                data-testid="webhook-send-test-btn"
                onClick={() => void handleSendTest()}
                disabled={deliveryBusy || (useCustomPayload && !parsedCustomPayload.valid)}
                className="min-h-[42px] px-4 rounded-lg bg-cyan-900/70 hover:bg-cyan-800/80 border border-cyan-500/70 text-cyan-100 font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                {deliveryBusy ? 'Dispatching…' : 'Send Test Payload'}
              </button>
            </div>
          </div>

          {lastDelivery && (
            <div
              data-testid="webhook-delivery-receipt"
              className="bg-slate-950/90 border border-slate-800 rounded-lg p-3.5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <StatusBadge
                    status={
                      lastDelivery.delivery_status.startsWith('DELIVERED')
                        ? 'COMPLIANT'
                        : lastDelivery.delivery_status.startsWith('BLOCKED')
                        ? 'CRITICAL'
                        : 'INFO'
                    }
                    text={lastDelivery.delivery_status}
                    size="sm"
                  />
                  <span className="text-slate-300 font-bold">{lastDelivery.delivery_id}</span>
                  <span className="text-slate-500">{lastDelivery.latency_ms}ms</span>
                </div>
                <button
                  type="button"
                  data-testid="inspect-single-delivery-hmac-btn"
                  onClick={() => onInspectRecord?.(lastDelivery)}
                  className="min-h-[34px] px-2.5 py-1 rounded bg-cyan-950/70 hover:bg-cyan-900/70 border border-cyan-600/70 text-cyan-200 text-[10px] font-bold flex items-center gap-1"
                >
                  <KeyRound className="w-3 h-3" />
                  Inspect HMAC
                </button>
              </div>
              <p className="text-[11px] text-slate-400 break-all">
                Endpoint: <span className="text-slate-200">{lastDelivery.endpoint_url}</span>
                {lastDelivery.error_detail ? (
                  <span className="text-rose-400 ml-2">({lastDelivery.error_detail})</span>
                ) : null}
              </p>
              <p className="text-[11px] text-slate-400 break-all">
                Signature: <span className="text-cyan-300">{lastDelivery.hmac_signature}</span>
              </p>
              <pre className="bg-slate-900 border border-slate-800 rounded p-2.5 text-[10px] text-emerald-300 overflow-x-auto max-h-40">
                {JSON.stringify(lastDelivery.payload, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}

      {activeTab === 'BATCH' && (
        <div className="space-y-3" data-testid="webhook-batch-section">
          <div className="space-y-2">
            {destinations.map((dest) => (
              <div
                key={dest.id}
                className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 flex flex-col md:flex-row md:items-center gap-2.5"
              >
                <label className="flex items-center gap-2 min-w-[190px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dest.enabled}
                    onChange={(e) => updateDestination(dest.id, { enabled: e.target.checked })}
                    data-testid={`batch-dest-toggle-${dest.id}`}
                    className="w-4 h-4 accent-cyan-500"
                  />
                  <span className="font-bold text-slate-200">{dest.label}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300">
                    {dest.kind}
                  </span>
                </label>
                <input
                  type="url"
                  aria-label={`${dest.label} webhook URL`}
                  data-testid={`batch-dest-url-${dest.id}`}
                  value={dest.url}
                  placeholder={dest.placeholder}
                  onChange={(e) => updateDestination(dest.id, { url: e.target.value })}
                  disabled={!dest.enabled}
                  className="flex-1 min-h-[38px] bg-slate-900 border border-slate-700 rounded px-3 text-[11px] text-slate-200 placeholder:text-slate-600 disabled:opacity-40"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">
              Slack &amp; PagerDuty payloads are formatted to each provider&rsquo;s schema and signed independently.
            </span>
            <button
              type="button"
              data-testid="webhook-run-batch-btn"
              onClick={() => void handleRunBatchVerification()}
              disabled={batchBusy || (useCustomPayload && !parsedCustomPayload.valid)}
              className="min-h-[40px] px-4 rounded-lg bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-500/70 text-emerald-100 font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              <Layers className="w-3.5 h-3.5" />
              {batchBusy ? 'Running Batch…' : 'Run Batch Verification'}
            </button>
          </div>

          {batchResult && (
            <div className="space-y-2 pt-2 border-t border-slate-800" data-testid="webhook-batch-results">
              <div className="flex flex-wrap items-center gap-3 text-[11px]">
                <span className="text-slate-300 font-bold">
                  Total: {batchResult.total_destinations}
                </span>
                <span className="text-emerald-400">Delivered: {batchResult.delivered_count}</span>
                <span className="text-cyan-300">Spooled: {batchResult.spooled_count}</span>
                <span className="text-rose-400">Blocked: {batchResult.blocked_count}</span>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                {batchResult.results.map((item) => (
                  <div
                    key={item.delivery_id}
                    className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-100">
                        {item.destination_label} ({item.destination_kind})
                      </span>
                      <StatusBadge
                        status={
                          item.delivery_status.startsWith('DELIVERED')
                            ? 'COMPLIANT'
                            : item.delivery_status.startsWith('BLOCKED')
                            ? 'CRITICAL'
                            : 'INFO'
                        }
                        text={item.delivery_status}
                        size="sm"
                      />
                    </div>
                    <p className="text-[10px] text-slate-400 truncate">
                      {item.endpoint_url} • {item.latency_ms}ms • HTTP {item.http_status ?? 'SPOOL'}
                    </p>
                    <div className="flex items-center justify-between gap-2">
                      <code className="text-[10px] text-cyan-300 truncate">
                        {item.hmac_signature.slice(0, 32)}…
                      </code>
                      <button
                        type="button"
                        data-testid={`inspect-batch-hmac-${(item.destination_kind ?? 'generic').toLowerCase()}`}
                        onClick={() => onInspectRecord?.(item)}
                        className="min-h-[32px] px-2.5 rounded bg-cyan-950/70 hover:bg-cyan-900/70 border border-cyan-600/70 text-cyan-200 text-[10px] font-bold flex items-center gap-1 shrink-0"
                      >
                        <KeyRound className="w-3 h-3" />
                        Inspect HMAC
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'HMAC' && (
        <div className="space-y-3" data-testid="webhook-hmac-section">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] uppercase text-slate-400 mb-1" htmlFor="hmac-payload-textarea">
                Raw JSON Payload
              </label>
              <textarea
                id="hmac-payload-textarea"
                data-testid="webhook-hmac-payload-input"
                rows={5}
                value={hmacPayload}
                onChange={(e) => setHmacPayload(e.target.value)}
                placeholder='{"event":"G_SRI_THRESHOLD_EXCEEDED",...}'
                className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-[11px] text-slate-200"
              />
            </div>
            <div className="space-y-2.5">
              <div>
                <label className="block text-[10px] uppercase text-slate-400 mb-1" htmlFor="hmac-sig-input">
                  X-OmniSentinel-Signature Header
                </label>
                <input
                  id="hmac-sig-input"
                  data-testid="webhook-hmac-signature-input"
                  type="text"
                  value={hmacSignature}
                  onChange={(e) => setHmacSignature(e.target.value)}
                  placeholder="sha256=..."
                  className="w-full min-h-[42px] bg-slate-950 border border-slate-700 rounded-lg px-3 text-[11px] text-cyan-200"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="webhook-verify-hmac-btn"
                  onClick={() => void handleVerifyHmac()}
                  disabled={hmacBusy}
                  className="min-h-[40px] px-4 rounded-lg bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-600/70 text-emerald-200 font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {hmacBusy ? 'Verifying…' : 'Verify Signature'}
                </button>
                <button
                  type="button"
                  data-testid="webhook-tamper-payload-btn"
                  onClick={handleTamperPayload}
                  disabled={!hmacPayload}
                  className="min-h-[40px] px-3 rounded-lg bg-amber-950/60 hover:bg-amber-900/60 border border-amber-700/70 text-amber-200 flex items-center gap-1.5 disabled:opacity-50"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Tamper +1 Byte
                </button>
                {lastDelivery && onInspectRecord && (
                  <button
                    type="button"
                    onClick={() => onInspectRecord(lastDelivery)}
                    className="min-h-[40px] px-3 rounded-lg bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-700/70 text-cyan-200 flex items-center gap-1.5"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Open Inspector
                  </button>
                )}
              </div>
              {hmacResult && (
                <div
                  data-testid="webhook-hmac-result"
                  className={`rounded-lg border p-3 flex items-start gap-2 ${
                    hmacResult.verified
                      ? 'bg-emerald-950/30 border-emerald-700/70 text-emerald-200'
                      : 'bg-rose-950/30 border-rose-700/70 text-rose-200'
                  }`}
                >
                  {hmacResult.verified ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                  ) : (
                    <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                  )}
                  <div className="space-y-0.5 text-[11px]">
                    <p className="font-bold">
                      {hmacResult.status} ({hmacResult.mode})
                    </p>
                    <p className="text-slate-300">
                      Expected: {hmacResult.expected_prefix} • Provided: {hmacResult.provided_prefix}
                    </p>
                    {!hmacResult.server_secret_configured && (
                      <p className="text-amber-300">
                        Set OMNI_SENTINEL_WEBHOOK_SECRET in your server environment to enable keyed HMAC-SHA256 signing.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'REPLAY' && (
        <div className="space-y-3" data-testid="webhook-replay-section">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <input
              type="text"
              aria-label="Replay event ID"
              placeholder="Event ID"
              value={replayEventId}
              onChange={(e) => setReplayEventId(e.target.value)}
              className="min-h-[40px] bg-slate-950 border border-slate-700 rounded-lg px-3 text-slate-200"
            />
            <input
              type="text"
              aria-label="Replay nonce"
              placeholder="Unique Nonce"
              value={replayNonce}
              onChange={(e) => setReplayNonce(e.target.value)}
              className="min-h-[40px] bg-slate-950 border border-slate-700 rounded-lg px-3 text-slate-200"
            />
            <input
              type="text"
              aria-label="Replay timestamp UTC"
              placeholder="ISO-8601 UTC Timestamp"
              value={replayTimestamp}
              onChange={(e) => setReplayTimestamp(e.target.value)}
              className="min-h-[40px] bg-slate-950 border border-slate-700 rounded-lg px-3 text-slate-200"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="webhook-replay-fresh-btn"
              onClick={() => void runReplayCheck('FRESH')}
              disabled={replayBusy}
              className="min-h-[40px] px-3.5 rounded-lg bg-emerald-950/70 hover:bg-emerald-900/70 border border-emerald-600/70 text-emerald-200 font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Send Fresh Nonce
            </button>
            <button
              type="button"
              data-testid="webhook-replay-duplicate-btn"
              onClick={() => void runReplayCheck('CURRENT')}
              disabled={replayBusy || !replayNonce}
              className="min-h-[40px] px-3.5 rounded-lg bg-rose-950/70 hover:bg-rose-900/70 border border-rose-600/70 text-rose-200 font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Replay Same Nonce
            </button>
            <button
              type="button"
              data-testid="webhook-replay-expired-btn"
              onClick={() => void runReplayCheck('EXPIRED')}
              disabled={replayBusy}
              className="min-h-[40px] px-3.5 rounded-lg bg-amber-950/70 hover:bg-amber-900/70 border border-amber-600/70 text-amber-200 font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              <Clock className="w-3.5 h-3.5" />
              Test Expired Timestamp (-15m)
            </button>
          </div>

          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
            {replayHistory.length === 0 ? (
              <p className="text-[11px] text-slate-500">
                Click &ldquo;Send Fresh Nonce&rdquo;, then click &ldquo;Replay Same Nonce&rdquo; to verify duplicate rejection against the SQLite replay ledger.
              </p>
            ) : (
              replayHistory.map((item, idx) => (
                <div
                  key={`${item.nonce ?? 'n'}-${item.checked_at_utc}-${idx}`}
                  className="bg-slate-950/80 border border-slate-800 rounded px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <StatusBadge
                      status={item.accepted ? 'COMPLIANT' : 'CRITICAL'}
                      text={item.status}
                      size="sm"
                    />
                    <span className="text-slate-300 truncate">{item.reason}</span>
                  </div>
                  <span className="text-[10px] text-slate-500">
                    skew={item.skew_seconds ?? '—'}s
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <WebhookRetryQueuePanel
        queue={retryQueue.queue}
        maxRetries={retryQueue.maxRetries}
        baseDelayMs={retryQueue.baseDelayMs}
        paused={retryQueue.paused}
        nowMs={retryQueue.nowMs}
        eventType={eventType}
        onMaxRetriesChange={retryQueue.setMaxRetries}
        onBaseDelayChange={retryQueue.setBaseDelayMs}
        onTogglePaused={() => retryQueue.setPaused((p) => !p)}
        onRetryNow={retryQueue.retryNow}
        onCancel={retryQueue.cancelItem}
        onClearCompleted={retryQueue.clearCompleted}
        onSimulateRetry={(kind) => {
          const item = retryQueue.enqueueSimulatedFailure(kind, eventType);
          showToast(
            `Queued simulated ${kind} HTTP 503 failure (${item.deliveryId}) with exponential backoff.`,
            { title: 'Backoff Retry Test Queued', variant: 'INFO' }
          );
        }}
      />
    </section>
  );
};
