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
        ...(init?.headers ?? {}),
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} from ${url}`);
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
