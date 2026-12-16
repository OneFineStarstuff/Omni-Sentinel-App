import { useEffect, useRef } from 'react';
import { useToast } from '../components/ui/Toast';
import {
  WORM_TEE_VERIFICATION_EVENT,
  WormTeeVerificationResult,
  loadLastWormTeeVerification,
  runWormTeeVerificationSweep,
} from '../services/wormTeeVerificationWatcher';

/**
 * Global hook monitoring pqc_worm_logger.py batch audit verification and TEE PCR_MATCH status.
 * Automatically dispatches Toast notifications when a failed batch audit, overdue WORM lock,
 * or inconsistent TEE PCR_MATCH != TRUE status is detected.
 */
export function useWormTeeVerificationToast(pollIntervalMs = 60000) {
  const { showToast } = useToast();
  const lastNotifiedSignature = useRef<string>('');

  useEffect(() => {
    const evaluateAndNotify = (result: WormTeeVerificationResult, forceNotify = false) => {
      const wormFailed =
        !result.worm.wormCompliant ||
        result.worm.latestBatchStatus === 'FAILED' ||
        result.worm.latestBatchStatus === 'OVERDUE';
      const teeInconsistent = !result.tee.allPcrMatchTrue || result.tee.violatedNodes.length > 0;

      if (!wormFailed && !teeInconsistent) {
        lastNotifiedSignature.current = 'COMPLIANT';
        return;
      }

      const signature = JSON.stringify({
        batch: result.worm.latestBatchId,
        batchStatus: result.worm.latestBatchStatus,
        teeViolated: result.tee.violatedNodes.map((v) => v.nodeId),
      });

      if (!forceNotify && lastNotifiedSignature.current === signature) {
        return;
      }
      lastNotifiedSignature.current = signature;

      if (teeInconsistent) {
        const nodeList = result.tee.violatedNodes.map((n) => n.nodeId).join(', ') || 'TEE-INTEL-02';
        showToast(
          `TEE/TPM attestation mismatch detected on ${nodeList}: PCR_MATCH evaluated to FALSE (${result.tee.verifiedCount}/${result.tee.totalNodes} verified).`,
          {
            title: 'INCONSISTENT TEE PCR_MATCH DETECTED',
            variant: 'CRITICAL',
            detail: 'Source: pqc_worm_logger.py & omni_worm_tee_verifier.py',
            durationMs: 7000,
          }
        );
      }

      if (result.worm.latestBatchStatus === 'FAILED') {
        showToast(
          `pqc_worm_logger.py batch audit FAILED for ${result.worm.latestBatchId}: ${
            result.worm.failureReason || 'S3 Object Lock verification error'
          }.`,
          {
            title: 'PQC WORM BATCH AUDIT FAILED',
            variant: 'CRITICAL',
            detail: 'Bucket: s3://omni-sentinel-pqc-worm-audit (COMPLIANCE Mode)',
            durationMs: 7000,
          }
        );
      } else if (result.worm.latestBatchStatus === 'OVERDUE' || !result.worm.wormCompliant) {
        showToast(
          `pqc_worm_logger.py verification flagged overdue WORM batch ${result.worm.latestBatchId} (${result.worm.minutesSinceLastCommit}m > ${result.worm.maxAllowedDelayMinutes}m SLA).`,
          {
            title: 'PQC WORM AUDIT SCHEDULE BREACH',
            variant: 'WARNING',
            detail: 'Run On-Demand WORM Commit in G-SRI / PQC Monitor',
            durationMs: 6000,
          }
        );
      }
    };

    // Initial check on mount using persisted state (non-spammy)
    const initial = loadLastWormTeeVerification();
    evaluateAndNotify(initial, false);

    const handleVerificationEvent = (evt: Event) => {
      const customEvt = evt as CustomEvent<WormTeeVerificationResult>;
      if (customEvt.detail) {
        evaluateAndNotify(customEvt.detail, true);
      }
    };

    window.addEventListener(WORM_TEE_VERIFICATION_EVENT, handleVerificationEvent);
    const interval = setInterval(() => {
      void runWormTeeVerificationSweep();
    }, pollIntervalMs);

    return () => {
      window.removeEventListener(WORM_TEE_VERIFICATION_EVENT, handleVerificationEvent);
      clearInterval(interval);
    };
  }, [pollIntervalMs, showToast]);
}
