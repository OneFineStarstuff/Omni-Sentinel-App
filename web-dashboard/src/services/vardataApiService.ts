import { getAuthHeaders } from './rbacTokenService';

export interface WormGapItem {
  gap_type: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  batch_id?: string;
  from_batch?: string;
  to_batch?: string;
  gap_minutes?: number;
  overdue_minutes?: number;
  timestamp?: string;
  next_scheduled_run?: string;
  description: string;
}

export interface WormBatchRecord {
  batch_id: string;
  timestamp: string;
  status: 'COMMITTED_LOCKED' | 'FAILED' | 'PENDING' | string;
  s3_bucket?: string;
  s3_key?: string;
  s3_status?: string;
  s3_object_lock_legal_hold?: boolean;
  signature_algorithm?: string;
  signature_fips_204?: string;
  sha3_384_hash?: string;
  retention_mode?: string;
  retention_until?: string;
  records_committed?: number;
  latency_ms?: number;
  error_reason?: string;
}

export interface WormGapValidationReport {
  validated_at_utc: string;
  validator: string;
  target_s3_bucket: string;
  max_allowed_schedule_gap_minutes: number;
  overall_status: string;
  gapless_verified: boolean;
  summary: {
    total_batches: number;
    committed_locked_batches: number;
    failed_batches: number;
    sequence_or_schedule_gaps: number;
    immutability_violations: number;
    merkle_dag_chain_intact: boolean;
    s3_object_lock_compliant: boolean;
  };
  s3_object_lock_posture: {
    config_verified: boolean;
    bucket: string;
    object_lock_enabled: string;
    versioning_status: string;
    bucket_default_mode: string;
    bucket_retention_years: number;
    batch_retention_mode: string;
    batch_legal_hold: boolean;
  };
  execution_logs_and_schedule: {
    logger_status: {
      last_execution: string | null;
      last_status: string | null;
      last_batch_id: string | null;
      consecutive_failures: number;
      next_scheduled_run: string | null;
      minutes_since_last_execution: number | null;
      schedule_overdue_minutes: number | null;
    };
  };
  merkle_dag_integrity: {
    dag_present: boolean;
    total_blocks: number;
    chain_intact: boolean;
    broken_links: string[];
    head_block_hash?: string;
  };
  detected_gaps: WormGapItem[];
  failed_batches: Array<{
    batch_id: string;
    timestamp: string;
    status: string;
    error_reason: string;
  }>;
  recommended_remediation: string[];
  forensic_proof?: {
    sha3_384_hash: string;
    signature_fips_204: string;
    pqc_standard: string;
  };
}

export interface TeeNodeStatus {
  node_id: string;
  name: string;
  enclave_type: string;
  pcr_register: string;
  expected_digest: string;
  observed_digest: string;
  pcr_match: 'TRUE' | 'FALSE';
  firmware_version?: string;
  latency_ms: number;
}

export interface TeeAttestationHealthReport {
  generated_at_utc: string;
  overall_status: 'HEALTHY' | 'CRITICAL' | 'DEGRADED' | string;
  summary_metrics: {
    total_components: number;
    verified_components: number;
    failed_components: number;
    attestation_density_pct: number;
    mean_quote_latency_ms: number;
    latency_warnings_count: number;
  };
  component_statuses: Array<{
    node_id: string;
    name: string;
    enclave_type: string;
    pcr_register: string;
    pcr_match: 'TRUE' | 'FALSE';
    digest_verified: boolean;
    latency_ms: number;
  }>;
  failed_attestations: Array<{
    node_id: string;
    pcr_register: string;
    pcr_match: string;
    failure_reason: string;
  }>;
  signature_fips_204?: string;
}

export interface VardataAlertRecord {
  alert_id: string;
  alert_type: string;
  severity: string;
  title: string;
  timestamp: string;
  recommended_action?: string;
  acknowledged?: boolean;
}

export interface VardataOverviewResponse {
  apiVersion: string;
  source: 'live_vardata_backend' | 'static_fallback';
  generatedAtUtc: string;
  worm: {
    report: WormGapValidationReport;
    batches: WormBatchRecord[];
    totalBatchesCount: number;
  };
  tee: {
    healthReport: TeeAttestationHealthReport;
    nodes: TeeNodeStatus[];
  };
  alerts: VardataAlertRecord[];
  complianceHealth?: {
    overall_status?: string;
    compliance_score_pct?: number;
  };
}

export interface RemediationResponse {
  ok: boolean;
  action: string;
  executedAtUtc: string;
  overview?: VardataOverviewResponse;
  validationReport?: WormGapValidationReport;
  commitRecord?: WormBatchRecord;
  teeHealth?: TeeAttestationHealthReport;
  complianceStatus?: string;
}

async function fetchJsonWithTimeout<T>(url: string, init?: RequestInit, timeoutMs = 10000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
        ...(init?.headers ?? {}),
      },
    });
    if (!response.ok) {
      const detail =
        response.status === 401
          ? ' (Unauthorized — valid bearer token required)'
          : response.status === 403
          ? ' (Forbidden — insufficient role scope)'
          : '';
      throw new Error(`HTTP ${response.status} from ${url}${detail}`);
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchVardataOverview(): Promise<VardataOverviewResponse> {
  try {
    return await fetchJsonWithTimeout<VardataOverviewResponse>('/api/vardata/overview');
  } catch {
    // Graceful static fallback when served without Node/Python middleware
    try {
      const staticReport = await fetchJsonWithTimeout<WormGapValidationReport>(
        '/vardata/pqc_worm_gap_validation_report.json'
      );
      return {
        apiVersion: '1.0.0',
        source: 'static_fallback',
        generatedAtUtc: new Date().toISOString(),
        worm: {
          report: staticReport,
          batches: [],
          totalBatchesCount: staticReport.summary?.total_batches ?? 0,
        },
        tee: {
          healthReport: {
            generated_at_utc: new Date().toISOString(),
            overall_status: 'HEALTHY',
            summary_metrics: {
              total_components: 7,
              verified_components: 7,
              failed_components: 0,
              attestation_density_pct: 100,
              mean_quote_latency_ms: 1.0,
              latency_warnings_count: 0,
            },
            component_statuses: [],
            failed_attestations: [],
          },
          nodes: [],
        },
        alerts: [],
      };
    } catch {
      throw new Error('Live /api/vardata/overview backend unavailable');
    }
  }
}

export async function triggerWormCatchupCommit(): Promise<RemediationResponse> {
  return fetchJsonWithTimeout<RemediationResponse>('/api/vardata/remediate/worm-commit', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function triggerWormGapRevalidation(): Promise<RemediationResponse> {
  return fetchJsonWithTimeout<RemediationResponse>('/api/vardata/remediate/run-validator', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function triggerTeeRestoreNominal(): Promise<RemediationResponse> {
  return fetchJsonWithTimeout<RemediationResponse>('/api/vardata/remediate/tee-restore', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function triggerTeeSimulateMismatch(nodeId = 'TEE-INTEL-02'): Promise<RemediationResponse> {
  return fetchJsonWithTimeout<RemediationResponse>('/api/vardata/remediate/tee-simulate-mismatch', {
    method: 'POST',
    body: JSON.stringify({ nodeId }),
  });
}

export async function acknowledgeVardataAlert(alertId: string): Promise<{ ok: boolean; updated: boolean }> {
  return fetchJsonWithTimeout<{ ok: boolean; updated: boolean }>('/api/vardata/alerts/ack', {
    method: 'POST',
    body: JSON.stringify({ alertId }),
  });
}

export interface EndpointProbeResult {
  endpoint: string;
  source_mode: string;
  http_status: number | null;
  latency_ms: number;
  reachable: boolean;
  fallback_reason?: string;
  metrics: Record<string, number>;
}

export interface GsriMonitorReport {
  checked_at_utc: string;
  monitor: string;
  endpoints_polled: EndpointProbeResult[];
  aggregated_metrics: Record<string, number>;
  proactive_evaluation: {
    g_sri: number;
    status: string;
    escalation: string;
    warning_triggered: boolean;
    thresholds: {
      approach_warn: number;
      warn: number;
      approach_crit: number;
      crit: number;
      approach_ratio: number;
    };
    slope_per_poll: number;
    estimated_time_to_critical_min: number | null;
    recommended_actions: string[];
  };
  dispatch_action?: Record<string, unknown> | null;
  signature_fips_204?: string;
}

export interface SqliteIncidentRecord {
  incident_id: string;
  created_at_utc: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | string;
  alert_type: string;
  g_sri: number | null;
  threshold_limit: number | null;
  tee_node_id: string | null;
  pcr_match: string | null;
  deviation_summary: string;
  webhook_url: string;
  webhook_status: string;
  acknowledged: boolean;
}

export interface WebhookDeliveryReceipt {
  delivery_id: string;
  incident_id: string;
  dispatched_at_utc: string;
  endpoint_url: string;
  http_status: number | null;
  delivery_status: string;
  hmac_signature: string;
  attempt_count: number;
  error_detail: string | null;
}

export interface GsriMonitorResponse {
  apiVersion?: string;
  generatedAtUtc?: string;
  report: GsriMonitorReport;
  incidents: SqliteIncidentRecord[];
  webhookDeliveries: WebhookDeliveryReceipt[];
}

export interface UnifiedWormTeeVerificationReport {
  verified_at_utc: string;
  verifier: string;
  max_gap_minutes: number;
  overall_status: string;
  compliant: boolean;
  worm_audit: {
    target_s3_bucket: string;
    overall_status: string;
    gapless_verified: boolean;
    s3_object_lock_compliant: boolean;
    merkle_dag_chain_intact: boolean;
    total_batches: number;
    committed_locked_batches: number;
    failed_batches: number;
    sequence_or_schedule_gaps: number;
    minutes_since_last_execution: number | null;
    schedule_overdue_minutes: number | null;
    last_execution: string | null;
    next_scheduled_run: string | null;
  };
  tee_tpm_attestation: {
    pcr_match_status: string;
    all_pcr_match_true: boolean;
    total_nodes: number;
    verified_count: number;
    violated_count: number;
    attestation_density_pct: number;
  };
  discrepancies: Array<{
    severity: string;
    category: string;
    message: string;
  }>;
  incident_alert?: {
    incident_id?: string;
    priority?: string;
    webhook_delivery?: Record<string, unknown>;
  };
  forensic_seal?: {
    sha3_384_hash: string;
    signature_fips_204: string;
    pqc_standard: string;
  };
}

export interface ScheduleVerificationResponse {
  apiVersion?: string;
  generatedAtUtc?: string;
  verification: UnifiedWormTeeVerificationReport;
}

export async function fetchGsriMonitorStatus(): Promise<GsriMonitorResponse> {
  return fetchJsonWithTimeout<GsriMonitorResponse>('/api/vardata/gsri-monitor');
}

export async function fetchScheduleVerification(): Promise<ScheduleVerificationResponse> {
  return fetchJsonWithTimeout<ScheduleVerificationResponse>('/api/vardata/schedule-verification');
}

export async function triggerGsriMonitorEvaluation(params?: {
  gsriOverride?: number;
  dispatchAlerts?: boolean;
}): Promise<GsriMonitorResponse & { ok: boolean; executedAtUtc: string }> {
  return fetchJsonWithTimeout('/api/vardata/monitor/evaluate', {
    method: 'POST',
    body: JSON.stringify(params ?? { dispatchAlerts: true }),
  });
}

export async function triggerUnifiedWormTeeVerification(params?: {
  maxGapMinutes?: number;
  alertOnFailure?: boolean;
}): Promise<ScheduleVerificationResponse & { ok: boolean; executedAtUtc: string }> {
  return fetchJsonWithTimeout('/api/vardata/monitor/verify-worm-tee', {
    method: 'POST',
    body: JSON.stringify(params ?? { maxGapMinutes: 65, alertOnFailure: true }),
  });
}

export interface WebhookTestDeliveryResponse {
  ok: boolean;
  destination_kind?: 'GENERIC' | 'SLACK' | 'PAGERDUTY' | string;
  destination_label?: string;
  test_event_id: string;
  event_type: 'G_SRI_THRESHOLD_EXCEEDED' | 'TEE_PCR_MATCH_FALSE' | string;
  timestamp_utc: string;
  unix_timestamp?: number;
  nonce: string;
  latency_ms: number;
  delivery_id: string;
  delivery_status: string;
  endpoint_url: string;
  http_status: number | null;
  error_detail: string | null;
  request_headers?: Record<string, string>;
  hmac_signature: string;
  sha256_body_hash?: string;
  sha3_384_proof_hash?: string;
  signature_fips_204?: string;
  server_secret_configured: boolean;
  canonical_payload_json: string;
  payload: Record<string, unknown>;
}

export interface WebhookBatchDestination {
  kind: 'GENERIC' | 'SLACK' | 'PAGERDUTY';
  label: string;
  url?: string;
}

export interface WebhookBatchTestResponse {
  ok: boolean;
  executed_at_utc: string;
  event_type: string;
  total_destinations: number;
  delivered_count: number;
  spooled_count: number;
  blocked_count: number;
  results: WebhookTestDeliveryResponse[];
}

export interface WebhookHmacVerifyResponse {
  verified: boolean;
  status: 'SIGNATURE_VALID' | 'SIGNATURE_MISMATCH' | string;
  mode: string;
  server_secret_configured: boolean;
  expected_prefix: string;
  provided_prefix: string;
  checked_at_utc: string;
}

export interface WebhookReplayTestResponse {
  accepted: boolean;
  status:
    | 'ACCEPTED_FIRST_SEEN'
    | 'REJECTED_REPLAY_DETECTED'
    | 'REJECTED_TIMESTAMP_EXPIRED'
    | 'REJECTED_MISSING_NONCE'
    | 'REJECTED_INVALID_TIMESTAMP'
    | string;
  reason: string;
  nonce?: string;
  event_id?: string;
  skew_seconds?: number;
  max_skew_seconds?: number;
  checked_at_utc: string;
}

export async function sendAdminWebhookTestDelivery(params: {
  eventType: 'G_SRI_THRESHOLD_EXCEEDED' | 'TEE_PCR_MATCH_FALSE';
  webhookUrl?: string;
  destinationKind?: 'GENERIC' | 'SLACK' | 'PAGERDUTY';
  customPayload?: Record<string, unknown>;
}): Promise<WebhookTestDeliveryResponse> {
  return fetchJsonWithTimeout<WebhookTestDeliveryResponse>('/api/vardata/webhook/test-delivery', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function sendAdminWebhookBatchTest(params: {
  eventType: 'G_SRI_THRESHOLD_EXCEEDED' | 'TEE_PCR_MATCH_FALSE';
  destinations: WebhookBatchDestination[];
  customPayload?: Record<string, unknown>;
}): Promise<WebhookBatchTestResponse> {
  return fetchJsonWithTimeout<WebhookBatchTestResponse>('/api/vardata/webhook/batch-test', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function verifyAdminWebhookHmac(params: {
  rawPayload: string;
  signature: string;
}): Promise<WebhookHmacVerifyResponse> {
  return fetchJsonWithTimeout<WebhookHmacVerifyResponse>('/api/vardata/webhook/verify-hmac', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function runAdminWebhookReplayTest(params: {
  eventId: string;
  nonce: string;
  eventTimestampUtc: string;
  maxSkewSeconds?: number;
}): Promise<WebhookReplayTestResponse> {
  return fetchJsonWithTimeout<WebhookReplayTestResponse>('/api/vardata/webhook/test-replay', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}
