import { useCallback, useEffect, useRef, useState } from 'react';
import {
  sendAdminWebhookTestDelivery,
  WebhookBatchDestination,
  WebhookTestDeliveryResponse,
} from '../services/vardataApiService';
import {
  buildAuditEntryFromDelivery,
  persistWebhookAuditLog,
} from '../services/firestoreWebhookAuditService';
import {
  RETRY_QUEUE_SNAPSHOT_KEY,
  RETRY_QUEUE_UPDATED_EVENT,
} from '../components/analytics/WebhookRetryMetricsPanel';

export type RetryItemStatus =
  | 'WAITING'
  | 'RETRYING'
  | 'SUCCEEDED'
  | 'EXHAUSTED'
  | 'CANCELLED'
  | 'SKIPPED_BLOCKED';

export interface WebhookRetryItem {
  id: string;
  deliveryId: string;
  destinationKind: WebhookBatchDestination['kind'];
  destinationLabel: string;
  eventType: 'G_SRI_THRESHOLD_EXCEEDED' | 'TEE_PCR_MATCH_FALSE';
  url?: string;
  customPayload?: Record<string, unknown>;
  simulatedTransient?: boolean;
  attempts: number;
  maxRetries: number;
  lastError: string;
  lastHttpStatus: number;
  status: RetryItemStatus;
  nextRetryAtMs: number | null;
  lastBackoffMs: number | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  lastResult?: WebhookTestDeliveryResponse;
}

export function isPolicyBlockedStatus(status: string): boolean {
  return status.toUpperCase().startsWith('BLOCKED');
}

export function isRetryableDelivery(res: WebhookTestDeliveryResponse): boolean {
  const s = (res.delivery_status || '').toUpperCase();
  if (isPolicyBlockedStatus(s)) return false;
  if (s.startsWith('DELIVERED')) return false;
  if (s.startsWith('SPOOLED')) return false;
  if (res.http_status === 429) return true;
  if (typeof res.http_status === 'number' && res.http_status >= 500) return true;
  if (s.startsWith('FAILED') || s.includes('TIMEOUT') || s.includes('NETWORK')) return true;
  return false;
}

export function computeExponentialBackoffMs(
  attemptIndex: number,
  baseDelayMs: number,
  maxDelayMs = 30000
): number {
  const exp = Math.max(0, attemptIndex - 1);
  const raw = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, exp));
  const jitter = Math.floor(Math.random() * 350);
  return Math.round(raw + jitter);
}

interface UseWebhookRetryQueueOptions {
  authUid: string | null;
  onAttemptComplete?: (res: WebhookTestDeliveryResponse, item: WebhookRetryItem) => void;
}

export function useWebhookRetryQueue({ authUid, onAttemptComplete }: UseWebhookRetryQueueOptions) {
  const [queue, setQueue] = useState<WebhookRetryItem[]>([]);
  const [maxRetries, setMaxRetries] = useState<number>(3);
  const [baseDelayMs, setBaseDelayMs] = useState<number>(2000);
  const [paused, setPaused] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const inFlightRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(
          RETRY_QUEUE_SNAPSHOT_KEY,
          JSON.stringify({ updatedAtUtc: new Date().toISOString(), items: queue })
        );
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(RETRY_QUEUE_UPDATED_EVENT));
      }
    } catch {
      // ignore storage quota errors
    }
  }, [queue]);

  const executeRetry = useCallback(
    async (item: WebhookRetryItem) => {
      if (inFlightRef.current.has(item.id)) return;
      inFlightRef.current.add(item.id);
      const attemptNum = item.attempts + 1;
      const nowIso = new Date().toISOString();

      setQueue((prev) =>
        prev.map((entry) =>
          entry.id === item.id
            ? {
                ...entry,
                status: 'RETRYING',
                attempts: attemptNum,
                nextRetryAtMs: null,
                updatedAtUtc: nowIso,
              }
            : entry
        )
      );

      try {
        if (item.simulatedTransient) {
          await new Promise((resolve) => window.setTimeout(resolve, 420));
          const succeeded = attemptNum >= item.maxRetries || attemptNum >= 3;
          const statusLabel = succeeded ? 'DELIVERED_RETRY_OK' : 'FAILED_HTTP_503_TRANSIENT';
          const httpStatus = succeeded ? 200 : 503;
          const latencyMs = 140 + Math.floor(Math.random() * 210);
          const simResponse: WebhookTestDeliveryResponse = {
            ok: succeeded,
            delivery_id: `${item.deliveryId}-R${attemptNum}`,
            test_event_id: item.deliveryId,
            event_type: item.eventType,
            destination_kind: item.destinationKind,
            destination_label: `${item.destinationLabel} (Retry #${attemptNum})`,
            endpoint_url:
              item.destinationKind === 'SLACK'
                ? 'simulated://hooks.slack.com/backoff-test'
                : item.destinationKind === 'PAGERDUTY'
                ? 'simulated://events.pagerduty.com/backoff-test'
                : 'simulated://siem.example.org/backoff-test',
            error_detail: succeeded ? null : 'Simulated HTTP 503 Service Unavailable',
            timestamp_utc: new Date().toISOString(),
            unix_timestamp: Math.floor(Date.now() / 1000),
            nonce: `retry-${attemptNum}-${Date.now().toString(36)}`,
            hmac_signature: `sha256=retry_sim_${item.deliveryId.slice(-8)}_${attemptNum}`,
            server_secret_configured: true,
            request_headers: {
              'Content-Type': 'application/json',
              'X-OmniSentinel-Retry-Attempt': `${attemptNum}/${item.maxRetries}`,
              'X-OmniSentinel-Destination': item.destinationKind,
            },
            canonical_payload_json: JSON.stringify(
              item.customPayload ?? {
                event: item.eventType,
                retry_attempt: attemptNum,
                simulated_transient_test: true,
              }
            ),
            payload: item.customPayload ?? {
              event: item.eventType,
              retry_attempt: attemptNum,
              simulated_transient_test: true,
            },
            delivery_status: statusLabel,
            http_status: httpStatus,
            latency_ms: latencyMs,
          };

          void persistWebhookAuditLog(buildAuditEntryFromDelivery(simResponse, 'DELIVERY'), authUid);

          if (succeeded) {
            setQueue((prev) =>
              prev.map((entry) =>
                entry.id === item.id
                  ? {
                      ...entry,
                      status: 'SUCCEEDED',
                      lastHttpStatus: httpStatus,
                      lastError: '',
                      nextRetryAtMs: null,
                      updatedAtUtc: new Date().toISOString(),
                      lastResult: simResponse,
                    }
                  : entry
              )
            );
            onAttemptComplete?.(simResponse, item);
          } else if (attemptNum >= item.maxRetries) {
            setQueue((prev) =>
              prev.map((entry) =>
                entry.id === item.id
                  ? {
                      ...entry,
                      status: 'EXHAUSTED',
                      lastHttpStatus: httpStatus,
                      lastError: 'Simulated HTTP 503 (max retries reached)',
                      nextRetryAtMs: null,
                      updatedAtUtc: new Date().toISOString(),
                      lastResult: simResponse,
                    }
                  : entry
              )
            );
            onAttemptComplete?.(simResponse, item);
          } else {
            const backoff = computeExponentialBackoffMs(attemptNum + 1, baseDelayMs);
            setQueue((prev) =>
              prev.map((entry) =>
                entry.id === item.id
                  ? {
                      ...entry,
                      status: 'WAITING',
                      lastHttpStatus: httpStatus,
                      lastError: 'Simulated HTTP 503 — scheduling exponential backoff',
                      lastBackoffMs: backoff,
                      nextRetryAtMs: Date.now() + backoff,
                      updatedAtUtc: new Date().toISOString(),
                      lastResult: simResponse,
                    }
                  : entry
              )
            );
          }
          return;
        }

        const res = await sendAdminWebhookTestDelivery({
          eventType: item.eventType,
          webhookUrl: item.url || undefined,
          customPayload: item.customPayload,
        });

        void persistWebhookAuditLog(buildAuditEntryFromDelivery(res, 'DELIVERY'), authUid);
        onAttemptComplete?.(res, item);

        if (isPolicyBlockedStatus(res.delivery_status)) {
          setQueue((prev) =>
            prev.map((entry) =>
              entry.id === item.id
                ? {
                    ...entry,
                    status: 'SKIPPED_BLOCKED',
                    lastHttpStatus: res.http_status ?? 0,
                    lastError: res.error_detail ?? 'Blocked by outbound safety policy',
                    nextRetryAtMs: null,
                    updatedAtUtc: new Date().toISOString(),
                    lastResult: res,
                  }
                : entry
            )
          );
        } else if (!isRetryableDelivery(res)) {
          setQueue((prev) =>
            prev.map((entry) =>
              entry.id === item.id
                ? {
                    ...entry,
                    status: 'SUCCEEDED',
                    lastHttpStatus: res.http_status ?? 200,
                    lastError: '',
                    nextRetryAtMs: null,
                    updatedAtUtc: new Date().toISOString(),
                    lastResult: res,
                  }
                : entry
            )
          );
        } else if (attemptNum >= item.maxRetries) {
          setQueue((prev) =>
            prev.map((entry) =>
              entry.id === item.id
                ? {
                    ...entry,
                    status: 'EXHAUSTED',
                    lastHttpStatus: res.http_status ?? 0,
                    lastError: res.error_detail ?? res.delivery_status,
                    nextRetryAtMs: null,
                    updatedAtUtc: new Date().toISOString(),
                    lastResult: res,
                  }
                : entry
            )
          );
        } else {
          const backoff = computeExponentialBackoffMs(attemptNum + 1, baseDelayMs);
          setQueue((prev) =>
            prev.map((entry) =>
              entry.id === item.id
                ? {
                    ...entry,
                    status: 'WAITING',
                    lastHttpStatus: res.http_status ?? 0,
                    lastError: res.error_detail ?? res.delivery_status,
                    lastBackoffMs: backoff,
                    nextRetryAtMs: Date.now() + backoff,
                    updatedAtUtc: new Date().toISOString(),
                    lastResult: res,
                  }
                : entry
            )
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Network error during retry';
        if (attemptNum >= item.maxRetries) {
          setQueue((prev) =>
            prev.map((entry) =>
              entry.id === item.id
                ? {
                    ...entry,
                    status: 'EXHAUSTED',
                    lastError: msg,
                    nextRetryAtMs: null,
                    updatedAtUtc: new Date().toISOString(),
                  }
                : entry
            )
          );
        } else {
          const backoff = computeExponentialBackoffMs(attemptNum + 1, baseDelayMs);
          setQueue((prev) =>
            prev.map((entry) =>
              entry.id === item.id
                ? {
                    ...entry,
                    status: 'WAITING',
                    lastError: msg,
                    lastBackoffMs: backoff,
                    nextRetryAtMs: Date.now() + backoff,
                    updatedAtUtc: new Date().toISOString(),
                  }
                : entry
            )
          );
        }
      } finally {
        inFlightRef.current.delete(item.id);
      }
    },
    [authUid, baseDelayMs, onAttemptComplete]
  );

  // Tick timer to drive countdowns & trigger due retries
  useEffect(() => {
    const id = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (paused) return;
      const dueItems = queue.filter(
        (item) =>
          item.status === 'WAITING' &&
          item.nextRetryAtMs !== null &&
          item.nextRetryAtMs <= current &&
          !inFlightRef.current.has(item.id)
      );
      for (const due of dueItems) {
        void executeRetry(due);
      }
    }, 350);
    return () => window.clearInterval(id);
  }, [queue, paused, executeRetry]);

  const enqueueFailedDelivery = useCallback(
    (
      res: WebhookTestDeliveryResponse,
      options?: { url?: string; customPayload?: Record<string, unknown> }
    ): { queued: boolean; reason: string } => {
      if (isPolicyBlockedStatus(res.delivery_status)) {
        return { queued: false, reason: 'blocked_by_safety_policy' };
      }
      if (!isRetryableDelivery(res)) {
        return { queued: false, reason: 'not_retryable' };
      }
      const kindRaw = String(res.destination_kind ?? 'GENERIC').toUpperCase();
      const kind: WebhookBatchDestination['kind'] =
        kindRaw === 'SLACK' || kindRaw === 'PAGERDUTY' ? kindRaw : 'GENERIC';
      const backoff = computeExponentialBackoffMs(1, baseDelayMs);
      const nowIso = new Date().toISOString();
      const item: WebhookRetryItem = {
        id: `rq-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
        deliveryId: res.delivery_id,
        destinationKind: kind,
        destinationLabel: res.destination_label ?? kind,
        eventType:
          res.event_type === 'TEE_PCR_MATCH_FALSE'
            ? 'TEE_PCR_MATCH_FALSE'
            : 'G_SRI_THRESHOLD_EXCEEDED',
        url: options?.url,
        customPayload: options?.customPayload,
        attempts: 0,
        maxRetries,
        lastError: res.error_detail ?? res.delivery_status,
        lastHttpStatus: res.http_status ?? 0,
        status: 'WAITING',
        nextRetryAtMs: Date.now() + backoff,
        lastBackoffMs: backoff,
        createdAtUtc: nowIso,
        updatedAtUtc: nowIso,
        lastResult: res,
      };
      setQueue((prev) => [item, ...prev].slice(0, 25));
      return { queued: true, reason: 'enqueued' };
    },
    [baseDelayMs, maxRetries]
  );

  const enqueueSimulatedFailure = useCallback(
    (
      kind: 'SLACK' | 'PAGERDUTY',
      eventType: 'G_SRI_THRESHOLD_EXCEEDED' | 'TEE_PCR_MATCH_FALSE'
    ) => {
      const backoff = computeExponentialBackoffMs(1, baseDelayMs);
      const nowIso = new Date().toISOString();
      const simId = `SIM-${kind.slice(0, 2)}-${Date.now().toString().slice(-6)}`;
      const item: WebhookRetryItem = {
        id: `rq-sim-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
        deliveryId: simId,
        destinationKind: kind,
        destinationLabel: kind === 'SLACK' ? 'Slack SecOps Channel' : 'PagerDuty Events v2',
        eventType,
        simulatedTransient: true,
        attempts: 0,
        maxRetries,
        lastError: 'Simulated HTTP 503 transient outage (testing exponential backoff)',
        lastHttpStatus: 503,
        status: 'WAITING',
        nextRetryAtMs: Date.now() + backoff,
        lastBackoffMs: backoff,
        createdAtUtc: nowIso,
        updatedAtUtc: nowIso,
      };
      setQueue((prev) => [item, ...prev].slice(0, 25));
      return item;
    },
    [baseDelayMs, maxRetries]
  );

  const retryNow = useCallback(
    (id: string) => {
      const target = queue.find((item) => item.id === id);
      if (target && (target.status === 'WAITING' || target.status === 'EXHAUSTED')) {
        void executeRetry(target);
      }
    },
    [queue, executeRetry]
  );

  const cancelItem = useCallback((id: string) => {
    setQueue((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              status: 'CANCELLED',
              nextRetryAtMs: null,
              updatedAtUtc: new Date().toISOString(),
            }
          : item
      )
    );
  }, []);

  const clearCompleted = useCallback(() => {
    setQueue((prev) =>
      prev.filter((item) => item.status === 'WAITING' || item.status === 'RETRYING')
    );
  }, []);

  return {
    queue,
    maxRetries,
    setMaxRetries,
    baseDelayMs,
    setBaseDelayMs,
    paused,
    setPaused,
    nowMs,
    enqueueFailedDelivery,
    enqueueSimulatedFailure,
    retryNow,
    cancelItem,
    clearCompleted,
  };
}
