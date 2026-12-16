export interface WormAuditVerificationStatus {
  wormCompliant: boolean;
  latestBatchId: string;
  latestBatchStatus: 'COMMITTED_LOCKED' | 'FAILED' | 'OVERDUE';
  minutesSinceLastCommit: number;
  maxAllowedDelayMinutes: number;
  s3ObjectLockVerified: boolean;
  failureReason?: string;
}

export interface TeePcrNodeStatus {
  nodeId: string;
  enclaveType: string;
  pcrMatch: 'TRUE' | 'FALSE' | 'ATTESTATION_FAILED';
  digestParity: boolean;
}

export interface WormTeeVerificationResult {
  checkedAtUtc: string;
  overallStatus: 'COMPLIANT' | 'ATTENTION_REQUIRED' | 'CRITICAL_NON_COMPLIANT';
  worm: WormAuditVerificationStatus;
  tee: {
    allPcrMatchTrue: boolean;
    verifiedCount: number;
    totalNodes: number;
    violatedNodes: TeePcrNodeStatus[];
  };
}

export const WORM_TEE_VERIFICATION_EVENT = 'omni-worm-tee-verification-event';
export const WORM_TEE_STORAGE_KEY = 'omni_sentinel_worm_tee_verification_v1';

const DEFAULT_VERIFICATION_RESULT: WormTeeVerificationResult = {
  checkedAtUtc: new Date().toISOString(),
  overallStatus: 'ATTENTION_REQUIRED',
  worm: {
    wormCompliant: false,
    latestBatchId: 'BATCH-PQC-20261116181458-0011',
    latestBatchStatus: 'OVERDUE',
    minutesSinceLastCommit: 13999,
    maxAllowedDelayMinutes: 30,
    s3ObjectLockVerified: true,
    failureReason:
      'Latest pqc_worm_logger.py batch commit exceeded 30m S3 Object Lock schedule SLA.',
  },
  tee: {
    allPcrMatchTrue: true,
    verifiedCount: 7,
    totalNodes: 7,
    violatedNodes: [],
  },
};

export function loadLastWormTeeVerification(): WormTeeVerificationResult {
  try {
    const raw = localStorage.getItem(WORM_TEE_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as WormTeeVerificationResult;
    }
  } catch {
    // fallback
  }
  return DEFAULT_VERIFICATION_RESULT;
}

export function publishWormTeeVerificationResult(result: WormTeeVerificationResult): void {
  try {
    localStorage.setItem(WORM_TEE_STORAGE_KEY, JSON.stringify(result));
  } catch {
    // ignore storage quota errors
  }
  window.dispatchEvent(new CustomEvent(WORM_TEE_VERIFICATION_EVENT, { detail: result }));
}

export async function runWormTeeVerificationSweep(): Promise<WormTeeVerificationResult> {
  // Attempt to query backend/static report if served under /vardata/compliance_health_report.json
  try {
    const res = await fetch('/vardata/compliance_health_report.json', { cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      const worm = json.pqc_worm_verification || {};
      const tee = json.tee_tpm_pcr_verification || {};
      const parsed: WormTeeVerificationResult = {
        checkedAtUtc: json.generated_at_utc || new Date().toISOString(),
        overallStatus: json.overall_compliance_health || 'ATTENTION_REQUIRED',
        worm: {
          wormCompliant: Boolean(worm.worm_compliant),
          latestBatchId: worm.latest_batch_id || 'UNKNOWN',
          latestBatchStatus:
            worm.latest_batch_status === 'FAILED'
              ? 'FAILED'
              : worm.schedule_sla_met
              ? 'COMMITTED_LOCKED'
              : 'OVERDUE',
          minutesSinceLastCommit: Number(worm.minutes_since_last_commit ?? 0),
          maxAllowedDelayMinutes: Number(worm.max_allowed_delay_minutes ?? 30),
          s3ObjectLockVerified: Boolean(worm.s3_object_lock_config?.config_verified ?? true),
          failureReason: Array.isArray(worm.issues) && worm.issues.length > 0 ? worm.issues[0] : undefined,
        },
        tee: {
          allPcrMatchTrue: Boolean(tee.all_pcr_match_true),
          verifiedCount: Number(tee.verified_count ?? 7),
          totalNodes: Number(tee.total_nodes ?? 7),
          violatedNodes: Array.isArray(tee.violated_nodes)
            ? tee.violated_nodes.map((n: any) => ({
                nodeId: n.node_id,
                enclaveType: n.enclave_type,
                pcrMatch: n.pcr_match,
                digestParity: Boolean(n.digest_parity),
              }))
            : [],
        },
      };
      publishWormTeeVerificationResult(parsed);
      return parsed;
    }
  } catch {
    // fallback to stored/canonical verification state
  }

  const current = loadLastWormTeeVerification();
  publishWormTeeVerificationResult(current);
  return current;
}
