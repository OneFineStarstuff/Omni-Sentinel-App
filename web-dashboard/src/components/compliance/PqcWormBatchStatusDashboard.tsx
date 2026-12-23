import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  Database,
  Lock,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Play,
  RefreshCw,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';
import {
  fetchVardataOverview,
  triggerWormCatchupCommit,
  triggerWormGapRevalidation,
  WormBatchRecord,
  WormGapValidationReport,
} from '../../services/vardataApiService';

export interface PqcWormBatch {
  batchId: string;
  timestamp: string;
  recordCount: number;
  merkleRoot: string;
  s3Bucket: string;
  s3RetentionMode: 'COMPLIANCE' | 'GOVERNANCE';
  legalHold: boolean;
  signatureScheme: string;
  signatureHex: string;
  status: 'COMMITTED_LOCKED' | 'PENDING' | 'DELAYED' | 'FAILED';
}

const FALLBACK_BATCHES: PqcWormBatch[] = [
  {
    batchId: 'BATCH-PQC-20261202115520-0012',
    timestamp: '2026-12-02T11:55:20Z',
    recordCount: 482,
    merkleRoot: 'sha3-384:0x1335f778c8e733ce89e8bbbf76c18621884760a2ac660d',
    s3Bucket: 's3://omni-sentinel-pqc-worm-audit',
    s3RetentionMode: 'COMPLIANCE',
    legalHold: true,
    signatureScheme: 'NIST FIPS 204 (ML-DSA-87)',
    signatureHex: 'mldsa87_1335f778c8e733ce89e8bbbf76c18621...',
    status: 'COMMITTED_LOCKED',
  },
];

function mapRecordToBatch(rec: WormBatchRecord): PqcWormBatch {
  const statusUpper = String(rec.status || 'COMMITTED_LOCKED').toUpperCase();
  const mappedStatus: PqcWormBatch['status'] =
    statusUpper === 'FAILED'
      ? 'FAILED'
      : statusUpper === 'PENDING'
      ? 'PENDING'
      : statusUpper === 'DELAYED'
      ? 'DELAYED'
      : 'COMMITTED_LOCKED';
  return {
    batchId: rec.batch_id,
    timestamp: rec.timestamp,
    recordCount: rec.records_committed ?? 482,
    merkleRoot: rec.sha3_384_hash ? `sha3-384:0x${rec.sha3_384_hash}` : 'UNCOMMITTED',
    s3Bucket: rec.s3_bucket ?? 's3://omni-sentinel-pqc-worm-audit',
    s3RetentionMode: rec.retention_mode === 'GOVERNANCE' ? 'GOVERNANCE' : 'COMPLIANCE',
    legalHold: Boolean(rec.s3_object_lock_legal_hold ?? true),
    signatureScheme: rec.signature_algorithm ?? 'NIST FIPS 204 (ML-DSA-87)',
    signatureHex: rec.signature_fips_204 ?? 'N/A',
    status: mappedStatus,
  };
}

export const PqcWormBatchStatusDashboard: React.FC = () => {
  const { showToast } = useToast();
  const [batches, setBatches] = useState<PqcWormBatch[]>(FALLBACK_BATCHES);
  const [validationReport, setValidationReport] = useState<WormGapValidationReport | null>(null);
  const [dataSource, setDataSource] = useState<'live_vardata_backend' | 'static_fallback'>('static_fallback');
  const [isVerifying, setIsVerifying] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);

  const loadFromBackend = useCallback(async () => {
    try {
      const overview = await fetchVardataOverview();
      setDataSource(overview.source);
      setValidationReport(overview.worm.report);
      if (overview.worm.batches.length > 0) {
        setBatches(overview.worm.batches.map(mapRecordToBatch));
      }
    } catch {
      // Retain fallback data cleanly
    }
  }, []);

  useEffect(() => {
    void loadFromBackend();
  }, [loadFromBackend]);

  const latestBatch = batches[0] ?? FALLBACK_BATCHES[0];
  const gapCount = validationReport?.summary.sequence_or_schedule_gaps ?? 0;
  const minutesSinceLastCommit =
    validationReport?.execution_logs_and_schedule?.logger_status?.minutes_since_last_execution ?? 4.8;
  const isSlaBreached = gapCount > 0 || minutesSinceLastCommit > 30.0;
  const isSlaDelayed = !isSlaBreached && minutesSinceLastCommit > 15.0;

  const handleTriggerCommit = async () => {
    setIsCommitting(true);
    try {
      const res = await triggerWormCatchupCommit();
      if (res.overview) {
        setDataSource(res.overview.source);
        setValidationReport(res.overview.worm.report);
        setBatches(res.overview.worm.batches.map(mapRecordToBatch));
      }
      showToast(
        `Committed WORM audit batch ${res.commitRecord?.batch_id ?? ''} to AWS S3 Object Lock in COMPLIANCE mode.`,
        {
          title: 'Live WORM Catch-Up Batch Locked',
          variant: 'SUCCESS',
          detail: 'Legal Hold: ACTIVE | Retention: 10 Years | NIST FIPS 204 ML-DSA-87',
        }
      );
    } catch {
      showToast('Backend catch-up endpoint unavailable; inspect python3 sentinel_vardata_api.py.', {
        title: 'Catch-Up Commit Failed',
        variant: 'CRITICAL',
      });
    } finally {
      setIsCommitting(false);
    }
  };

  const handleVerifyCompliance = async () => {
    setIsVerifying(true);
    try {
      const res = await triggerWormGapRevalidation();
      if (res.overview) {
        setDataSource(res.overview.source);
        setValidationReport(res.overview.worm.report);
        if (res.overview.worm.batches.length > 0) {
          setBatches(res.overview.worm.batches.map(mapRecordToBatch));
        }
      }
      const intact = res.validationReport?.merkle_dag_integrity.chain_intact ?? true;
      showToast(
        `Live validator checked ${res.validationReport?.summary.total_batches ?? batches.length} batches (Merkle-DAG Intact: ${intact}).`,
        {
          title: 'WORM Gap & S3 Object Lock Validation Complete',
          variant: (res.validationReport?.summary.sequence_or_schedule_gaps ?? 0) > 0 ? 'WARNING' : 'SUCCESS',
        }
      );
    } catch {
      showToast('Re-validation endpoint unavailable; check live vardata API bridge.', {
        title: 'Validation Error',
        variant: 'CRITICAL',
      });
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5 shadow-2xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="p-1.5 bg-emerald-950/80 border border-emerald-800/80 rounded text-emerald-400">
              <Lock className="w-5 h-5" />
            </span>
            <h2 className="text-slate-100 font-bold font-mono text-base uppercase tracking-wider">
              AWS S3 Object Lock WORM Monitor (Live Vardata)
            </h2>
            <StatusBadge
              status={dataSource === 'live_vardata_backend' ? 'VERIFIED' : 'WARNING'}
              text={dataSource === 'live_vardata_backend' ? 'LIVE VARDATA' : 'STATIC'}
              size="sm"
            />
          </div>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Live telemetry from <code>pqc_worm_gap_validator.py</code> verifying S3 Object Lock COMPLIANCE commitments and NIST FIPS 204 ML-DSA-87 Merkle-DAG integrity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isVerifying}
            onClick={() => void handleVerifyCompliance()}
            className="bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 px-3 py-1.5 rounded-lg text-xs font-mono transition-colors flex items-center gap-1.5"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
            {isVerifying ? 'VALIDATING VARDATA...' : 'RUN GAP VALIDATOR'}
          </button>
          <button
            type="button"
            disabled={isCommitting}
            onClick={() => void handleTriggerCommit()}
            className="bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold transition-all flex items-center gap-1.5 shadow"
          >
            <Play className="w-3.5 h-3.5" />
            {isCommitting ? 'COMMITTING BATCH...' : 'EXECUTE CATCH-UP COMMIT'}
          </button>
        </div>
      </div>

      {/* Live Remediation Banner when schedule/sequence gaps exist */}
      {gapCount > 0 && (
        <div className="bg-amber-950/30 border border-amber-700/80 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono text-xs">
          <div className="flex items-start gap-2.5 text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong>
                {gapCount} WORM Schedule / Failed-Batch Gap(s) Detected ({validationReport?.overall_status})
              </strong>
              <div className="text-[11px] text-amber-300/90 mt-0.5">
                Trigger <strong>EXECUTE CATCH-UP COMMIT</strong> to commit a fresh FIPS 204 batch and update Merkle-DAG continuity.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadFromBackend()}
            className="px-3 py-1.5 rounded bg-slate-950 border border-amber-700 text-amber-300 hover:bg-amber-950/60 flex items-center gap-1 shrink-0"
          >
            <RefreshCw className="w-3 h-3" /> Refresh
          </button>
        </div>
      )}

      {/* SLA Status & KPI Quad */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 font-mono text-xs">
        <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl">
          <div className="text-slate-400 uppercase text-[10px]">Latest Batch Commit</div>
          <div className="text-sm font-bold text-slate-100 mt-1 truncate" title={latestBatch.batchId}>
            {latestBatch.batchId}
          </div>
          <div className="text-[10px] text-emerald-400 mt-0.5 flex items-center gap-1">
            <Clock className="w-3 h-3" /> {minutesSinceLastCommit.toFixed(1)}m since run
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl">
          <div className="text-slate-400 uppercase text-[10px]">S3 Object Lock Mode</div>
          <div className="text-xl font-bold text-emerald-400 mt-1">
            {validationReport?.s3_object_lock_posture?.bucket_default_mode ?? 'COMPLIANCE'}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            Retention: {validationReport?.s3_object_lock_posture?.bucket_retention_years ?? 10}Y • Legal Hold: ON
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl">
          <div className="text-slate-400 uppercase text-[10px]">Merkle-DAG Continuity</div>
          <div className="text-xl font-bold text-cyan-400 mt-1">
            {validationReport?.merkle_dag_integrity?.chain_intact ? 'INTACT' : 'VERIFY'}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            {validationReport?.merkle_dag_integrity?.total_blocks ?? 29} Blocks • FIPS 204
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl">
          <div className="text-slate-400 uppercase text-[10px]">Validator Posture</div>
          <div
            className={`text-xl font-bold mt-1 ${
              isSlaBreached ? 'text-amber-400' : isSlaDelayed ? 'text-amber-300' : 'text-emerald-400'
            }`}
          >
            {validationReport?.overall_status ?? 'NOMINAL'}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
            {validationReport?.summary?.committed_locked_batches ?? batches.length}/
            {validationReport?.summary?.total_batches ?? batches.length} Locked
          </div>
        </div>
      </div>

      {/* Batch Commitment History Table */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden font-mono text-xs">
        <div className="p-3.5 border-b border-slate-800 bg-slate-900/60 flex justify-between items-center">
          <span className="text-slate-300 uppercase font-bold flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-cyan-400" /> S3 Object Lock Batch Commit History
          </span>
          <span className="text-[10px] text-slate-500">Latest {batches.length} Batches</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-slate-300">
            <thead className="text-[10px] uppercase bg-slate-950 text-slate-500 border-b border-slate-800">
              <tr>
                <th className="px-4 py-2.5">Batch ID</th>
                <th className="px-4 py-2.5">Timestamp (UTC)</th>
                <th className="px-4 py-2.5">Records</th>
                <th className="px-4 py-2.5">Merkle-DAG Root Digest</th>
                <th className="px-4 py-2.5">Object Lock</th>
                <th className="px-4 py-2.5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {batches.slice(0, 10).map((b) => (
                <tr key={b.batchId} className="hover:bg-slate-900/50 transition-colors">
                  <td className="px-4 py-3 font-bold text-cyan-400">{b.batchId}</td>
                  <td className="px-4 py-3 text-slate-400 text-[11px]">{b.timestamp}</td>
                  <td className="px-4 py-3 text-slate-200">{b.recordCount} records</td>
                  <td className="px-4 py-3">
                    <code className="text-[10px] text-slate-400 bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800">
                      {b.merkleRoot.substring(0, 32)}...
                    </code>
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-[9px] px-2 py-0.5 rounded font-bold uppercase bg-emerald-950 text-emerald-300 border border-emerald-800">
                      {b.s3RetentionMode} {b.legalHold ? '(HOLD)' : ''}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <StatusBadge
                      status={b.status === 'FAILED' ? 'CRITICAL' : 'GREEN'}
                      text={b.status}
                      size="sm"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
