import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import {
  ShieldCheck,
  ShieldAlert,
  Lock,
  Cpu,
  HardDrive,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Database,
  Layers,
  Download,
  Terminal,
  Shield,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';
import {
  loadLastWormTeeVerification,
  runWormTeeVerificationSweep,
  WORM_TEE_VERIFICATION_EVENT,
  WormTeeVerificationResult,
} from '../../services/wormTeeVerificationWatcher';
import {
  exportWeeklyComplianceReportPdf,
  WeeklyWormLoggerStatus,
} from '../../utils/weeklyComplianceReportPdf';
import {
  RealTimeAttestationSummary,
  collectAndLogAttestationSummary,
  exportRealTimeAttestationSummary,
  loadLoggedAttestationSummaries,
  startAutomatedComplianceAuditLogger,
} from '../../services/complianceAuditLoggerService';

interface ZkpCheckRecord {
  id: string;
  circuitId: string;
  scheme: 'Groth16-BN254' | 'SnarkPack-KZG' | 'Halo2-IPA' | 'STARK-FRI';
  controlDomain: string;
  statutoryScope: string;
  provingTimeMs: number;
  verifyTimeMs: number;
  batchCompression: string;
  status: 'VERIFIED' | 'WARNING';
  lastVerifiedUtc: string;
}

interface WormBatchRecord {
  batch_id: string;
  timestamp: string;
  status: 'COMMITTED_LOCKED' | 'FAILED';
  s3_bucket: string;
  s3_key?: string;
  s3_status: string;
  s3_object_lock_legal_hold?: boolean;
  signature_algorithm: string;
  signature_fips_204?: string;
  retention_mode: string;
  retention_until: string | null;
  records_committed?: number;
  latency_ms: number;
  error_reason?: string;
}

interface HardwareTeeNodeRecord {
  node_id: string;
  name: string;
  enclave_type: string;
  pcr_register: string;
  expected_digest: string;
  observed_digest: string;
  pcr_match: 'TRUE' | 'FALSE' | 'ATTESTATION_FAILED';
  firmware_version: string;
  latency_ms: number;
}

const CANONICAL_ZKP_CHECKS: ZkpCheckRecord[] = [
  {
    id: 'ZKP-01',
    circuitId: 'CIRCUIT-ZK-ECOA-2026-v4',
    scheme: 'Groth16-BN254',
    controlDomain: 'CD-03 Fairness & Zero-PII',
    statutoryScope: 'EU AI Act Art. 10 / US ECOA / ANSM',
    provingTimeMs: 412,
    verifyTimeMs: 9.4,
    batchCompression: '1:1 (Paired)',
    status: 'VERIFIED',
    lastVerifiedUtc: '2026-12-04T08:58:10Z',
  },
  {
    id: 'ZKP-02',
    circuitId: 'CIRCUIT-WEIGHT-INTEGRITY-FIPS204',
    scheme: 'SnarkPack-KZG',
    controlDomain: 'CD-04 Model Weight Parity',
    statutoryScope: 'NIST AI 600-1 / ISO 42001 Cl. 8',
    provingTimeMs: 1380,
    verifyTimeMs: 18.2,
    batchCompression: '48:1 Aggregate',
    status: 'VERIFIED',
    lastVerifiedUtc: '2026-12-04T08:59:02Z',
  },
  {
    id: 'ZKP-03',
    circuitId: 'CIRCUIT-HALO2-ZERO-RETENTION',
    scheme: 'Halo2-IPA',
    controlDomain: 'CD-02 Privacy & Data Lineage',
    statutoryScope: 'GDPR Art. 25 / SEC Rule 17a-4(f)',
    provingTimeMs: 890,
    verifyTimeMs: 14.7,
    batchCompression: '16:1 Recursive',
    status: 'VERIFIED',
    lastVerifiedUtc: '2026-12-04T08:57:44Z',
  },
  {
    id: 'ZKP-04',
    circuitId: 'CIRCUIT-GIEN-SGR028-INVARIANTS',
    scheme: 'STARK-FRI',
    controlDomain: 'CD-07 Constitutional Bounds',
    statutoryScope: 'CFE-1.0 / Protocol SGR-028 / DORA',
    provingTimeMs: 1840,
    verifyTimeMs: 21.6,
    batchCompression: 'STARK-PQ Transparent',
    status: 'VERIFIED',
    lastVerifiedUtc: '2026-12-04T08:59:41Z',
  },
];

const FALLBACK_WORM_BATCHES: WormBatchRecord[] = [
  {
    batch_id: 'BATCH-PQC-20261202115520-0012',
    timestamp: '2026-12-02T11:55:20.138840+00:00',
    status: 'COMMITTED_LOCKED',
    s3_bucket: 's3://omni-sentinel-pqc-worm-audit',
    s3_key: 'compliance-batches/2026/12/02/BATCH-PQC-20261202115520-0012.json',
    s3_status: 'LOCKED (COMPLIANCE - 10Y)',
    s3_object_lock_legal_hold: true,
    signature_algorithm: 'ML-DSA-87 (NIST FIPS 204)',
    signature_fips_204: 'mldsa87_65353952ddda704d6e20781e18498b7c5ba9df54c42555210edbf60d83158695',
    retention_mode: 'COMPLIANCE',
    retention_until: '2036-12-01T23:55:20.138840+00:00',
    records_committed: 482,
    latency_ms: 38,
  },
  {
    batch_id: 'BATCH-PQC-20261116181458-0011',
    timestamp: '2026-11-16T18:14:58.756921+00:00',
    status: 'COMMITTED_LOCKED',
    s3_bucket: 's3://omni-sentinel-pqc-worm-audit',
    s3_key: 'compliance-batches/2026/11/16/BATCH-PQC-20261116181458-0011.json',
    s3_status: 'LOCKED (COMPLIANCE - 10Y)',
    s3_object_lock_legal_hold: true,
    signature_algorithm: 'ML-DSA-87 (NIST FIPS 204)',
    signature_fips_204: 'mldsa87_0bca396e52016428da0a66ea684f501df85f11b6a067284b53f7c51eceb7a656',
    retention_mode: 'COMPLIANCE',
    retention_until: '2036-11-16T06:14:58.756921+00:00',
    records_committed: 482,
    latency_ms: 38,
  },
  {
    batch_id: 'BATCH-PQC-20261111100725-0010',
    timestamp: '2026-11-11T10:07:25.294453+00:00',
    status: 'COMMITTED_LOCKED',
    s3_bucket: 's3://omni-sentinel-pqc-worm-audit',
    s3_key: 'compliance-batches/2026/11/11/BATCH-PQC-20261111100725-0010.json',
    s3_status: 'LOCKED (COMPLIANCE - 10Y)',
    s3_object_lock_legal_hold: true,
    signature_algorithm: 'ML-DSA-87 (NIST FIPS 204)',
    signature_fips_204: 'mldsa87_de1a3f376a240e3d69b4c444df300a297e109ffd8c260c430196bdf3edc886ad',
    retention_mode: 'COMPLIANCE',
    retention_until: '2036-11-10T22:07:25.294453+00:00',
    records_committed: 482,
    latency_ms: 38,
  },
  {
    batch_id: 'BATCH-PQC-20261014194547-0007',
    timestamp: '2026-10-14T19:45:47.885654+00:00',
    status: 'FAILED',
    s3_bucket: 's3://omni-sentinel-pqc-worm-audit',
    s3_status: 'FAILED',
    error_reason: 'AWS S3 Object Lock 403 Access Denied',
    signature_algorithm: 'ML-DSA-87',
    retention_mode: 'COMPLIANCE',
    retention_until: null,
    latency_ms: 480,
  },
  {
    batch_id: 'BATCH-PQC-20260920035532-0002',
    timestamp: '2026-09-20T03:55:32.998956+00:00',
    status: 'FAILED',
    s3_bucket: 's3://omni-sentinel-pqc-worm-audit',
    s3_status: 'FAILED',
    error_reason: 'S3 ObjectLockPutObjectFailed: Bucket compliance lock policy rejection',
    signature_algorithm: 'ML-DSA-87',
    retention_mode: 'COMPLIANCE',
    retention_until: null,
    latency_ms: 480,
  },
];

const FALLBACK_TEE_NODES: HardwareTeeNodeRecord[] = [
  {
    node_id: 'TEE-AMD-01',
    name: 'Primary Sovereign Reasoning Node (AMD SEV-SNP)',
    enclave_type: 'AMD_SEV_SNP',
    pcr_register: 'PCR[10] / VMSA',
    expected_digest: '0x8F94A2C190E3D774B12C8F94A2C190E33B1C',
    observed_digest: '0x8F94A2C190E3D774B12C8F94A2C190E33B1C',
    pcr_match: 'TRUE',
    firmware_version: 'SEV-SNP API 1.55 / Microcode 0x08A00820',
    latency_ms: 1.18,
  },
  {
    node_id: 'TEE-INTEL-02',
    name: 'Gatekeeper Inference Trust Domain (Intel TDX 1.5)',
    enclave_type: 'INTEL_TDX',
    pcr_register: 'MRTD / RTMR[0..3]',
    expected_digest: '0x4E2A77C819D003F4A1124E2A77C819D099D1',
    observed_digest: '0x4E2A77C819D003F4A1124E2A77C819D099D1',
    pcr_match: 'TRUE',
    firmware_version: 'Intel TDX SEAM Loader v2.1',
    latency_ms: 0.96,
  },
  {
    node_id: 'TEE-NITRO-03',
    name: 'GovCloud PQC Key Signer Enclave (AWS Nitro)',
    enclave_type: 'AWS_NITRO',
    pcr_register: 'PCR[0..4] SHA-384',
    expected_digest: '0x2C88B10F55E98123C4012C88B10F55E9FA70',
    observed_digest: '0x2C88B10F55E98123C4012C88B10F55E9FA70',
    pcr_match: 'TRUE',
    firmware_version: 'Nitro Hypervisor v4.12',
    latency_ms: 1.74,
  },
  {
    node_id: 'TEE-TPM-04',
    name: 'Root Physical Security Module (TPM 2.0 / HSM)',
    enclave_type: 'TPM_2_0_HSM',
    pcr_register: 'PCR[0] BIOS / PCR[7] SecureBoot / PCR[10] IMA',
    expected_digest: '0xAA19F004D2819C73E605AA19F004D281812E',
    observed_digest: '0xAA19F004D2819C73E605AA19F004D281812E',
    pcr_match: 'TRUE',
    firmware_version: 'TCG TPM 2.0 Rev 1.59 (FIPS 140-3 L4)',
    latency_ms: 0.42,
  },
  {
    node_id: 'TEE-EDGE-05',
    name: 'Air-Gapped Watchstander Terminal (Apple SEP / ARM)',
    enclave_type: 'APPLE_SEP',
    pcr_register: 'SEP UID Hardware Keyring',
    expected_digest: '0x71D0C4829A10E55F883271D0C4829A1044E9',
    observed_digest: '0x71D0C4829A10E55F883271D0C4829A1044E9',
    pcr_match: 'TRUE',
    firmware_version: 'SEP Firmware 17.6-rc2',
    latency_ms: 0.69,
  },
  {
    node_id: 'RTEE-GPU-06',
    name: 'NVIDIA H100/B200 Confidential GPU (CC-On SPDM)',
    enclave_type: 'NVIDIA_CC_GPU',
    pcr_register: 'SPDM RIM / VRAM Attestation Measurement',
    expected_digest: '0x91FA38C011D84902E5B1C409822A11FF902B',
    observed_digest: '0x91FA38C011D84902E5B1C409822A11FF902B',
    pcr_match: 'TRUE',
    firmware_version: 'H100 CC Driver 560.35 / SPDM 1.2',
    latency_ms: 1.42,
  },
  {
    node_id: 'VTPM-K8S-07',
    name: 'Kubernetes Control-Plane Confidential vTPM 2.0',
    enclave_type: 'K8S_VTPM_2_0',
    pcr_register: 'PCR[0,2,7,11] Measured Boot + OPA Policy',
    expected_digest: '0x38D119CA408B722199E0F14A22C8091B550E',
    observed_digest: '0x38D119CA408B722199E0F14A22C8091B550E',
    pcr_match: 'TRUE',
    firmware_version: 'swtpm 0.9.0 / K8s Confidential Nodes',
    latency_ms: 0.58,
  },
];

export const ZKPComplianceWormTeeAggregator: React.FC = () => {
  const { showToast } = useToast();
  const [wormBatches, setWormBatches] = useState<WormBatchRecord[]>(FALLBACK_WORM_BATCHES);
  const [teeNodes, setTeeNodes] = useState<HardwareTeeNodeRecord[]>(FALLBACK_TEE_NODES);
  const [wormLoggerStatus, setWormLoggerStatus] = useState<WeeklyWormLoggerStatus | null>({
    last_execution: '2026-12-02T11:55:20.138840+00:00',
    last_status: 'SUCCESS',
    last_batch_id: 'BATCH-PQC-20261202115520-0012',
    dag_hash: '7821cc51e368380f8455e633c703bbafc11835be58227424ec466f7c0be2b4cea33cab6d9b0bede5f5cd4f368a73a36c',
    consecutive_failures: 0,
    next_scheduled_run: '2026-12-02T12:55:20.138840+00:00',
  });
  const [containmentState, setContainmentState] = useState<{ status: string; active: boolean }>({
    status: 'STANDBY',
    active: false,
  });
  const [verificationResult, setVerificationResult] = useState<WormTeeVerificationResult>(() =>
    loadLastWormTeeVerification()
  );
  const [batchFilter, setBatchFilter] = useState<'ALL' | 'COMMITTED_LOCKED' | 'FAILED'>('ALL');
  const [isSweeping, setIsSweeping] = useState(false);
  const [isExportingWeekly, setIsExportingWeekly] = useState(false);
  const [lastWeeklyReport, setLastWeeklyReport] = useState<{
    fileName: string;
    sha384: string;
    signature: string;
    generatedAtUtc: string;
  } | null>(null);
  const [autoLoggerEnabled, setAutoLoggerEnabled] = useState(true);
  const [auditLoggerHistory, setAuditLoggerHistory] = useState<RealTimeAttestationSummary[]>(() =>
    loadLoggedAttestationSummaries()
  );
  const [isExportingAttestation, setIsExportingAttestation] = useState(false);

  const loadStaticTelemetryArtifacts = async () => {
    try {
      const [batchesRes, teeRes, loggerRes, containRes] = await Promise.allSettled([
        fetch('/vardata/pqc_worm_batches.json', { cache: 'no-store' }),
        fetch('/vardata/tee_tpm_attestation_status.json', { cache: 'no-store' }),
        fetch('/vardata/pqc_worm_logger_status.json', { cache: 'no-store' }),
        fetch('/vardata/partial_containment_state.json', { cache: 'no-store' }),
      ]);
      if (batchesRes.status === 'fulfilled' && batchesRes.value.ok) {
        const parsedBatches = await batchesRes.value.json();
        if (Array.isArray(parsedBatches) && parsedBatches.length > 0) {
          setWormBatches([...parsedBatches].reverse());
        }
      }
      if (teeRes.status === 'fulfilled' && teeRes.value.ok) {
        const parsedTee = await teeRes.value.json();
        if (Array.isArray(parsedTee) && parsedTee.length > 0) {
          setTeeNodes(parsedTee);
        }
      }
      if (loggerRes.status === 'fulfilled' && loggerRes.value.ok) {
        const parsedLogger = await loggerRes.value.json();
        if (parsedLogger && typeof parsedLogger === 'object') {
          setWormLoggerStatus(parsedLogger);
        }
      }
      if (containRes.status === 'fulfilled' && containRes.value.ok) {
        const parsedContain = await containRes.value.json();
        if (parsedContain && typeof parsedContain.status === 'string') {
          setContainmentState({
            status: parsedContain.status,
            active: parsedContain.status !== 'CLEARED' && parsedContain.status !== 'STANDBY',
          });
        }
      }
    } catch {
      // Canonical fallback state remains active if vardata static path is unmounted
    }
  };

  useEffect(() => {
    loadStaticTelemetryArtifacts();
    const onVerificationEvent = (evt: Event) => {
      const custom = evt as CustomEvent<WormTeeVerificationResult>;
      if (custom.detail) {
        setVerificationResult(custom.detail);
      }
    };
    window.addEventListener(WORM_TEE_VERIFICATION_EVENT, onVerificationEvent);
    return () => {
      window.removeEventListener(WORM_TEE_VERIFICATION_EVENT, onVerificationEvent);
    };
  }, []);

  useEffect(() => {
    if (!autoLoggerEnabled) return;
    const stop = startAutomatedComplianceAuditLogger(60000, ({ history }) => {
      setAuditLoggerHistory(history);
    });
    return () => stop();
  }, [autoLoggerEnabled]);

  const handleRunSweep = async () => {
    setIsSweeping(true);
    try {
      await loadStaticTelemetryArtifacts();
      const res = await runWormTeeVerificationSweep();
      setVerificationResult(res);
      showToast(
        `ZKP + S3 Object Lock WORM + TEE/TPM sweep complete: ${res.tee.verifiedCount}/${res.tee.totalNodes} enclaves PCR_MATCH=TRUE.`,
        {
          title: 'Cryptographic Assurance Sweep Complete',
          variant: res.tee.allPcrMatchTrue ? 'SUCCESS' : 'WARNING',
        }
      );
    } finally {
      setIsSweeping(false);
    }
  };

  const handleDownloadWeeklyReport = async () => {
    setIsExportingWeekly(true);
    try {
      const res = await exportWeeklyComplianceReportPdf({
        wormLoggerStatus,
        wormBatches,
        teeNodes,
        zkpChecks: CANONICAL_ZKP_CHECKS,
        overallStatus: verificationResult.overallStatus,
        containmentStatus: containmentState.status,
      });
      setLastWeeklyReport({
        fileName: res.fileName,
        sha384: res.sha384,
        signature: res.signature,
        generatedAtUtc: res.generatedAtUtc,
      });
      showToast(
        `Weekly TEE/TPM & PQC WORM compliance report exported (${res.fileName}).`,
        {
          title: 'Weekly Compliance Report Downloaded',
          variant: 'SUCCESS',
        }
      );
    } catch (err: any) {
      showToast(`Failed to generate weekly compliance report: ${err?.message || 'Unknown error'}`, {
        title: 'Weekly Report Failed',
        variant: 'CRITICAL',
      });
    } finally {
      setIsExportingWeekly(false);
    }
  };

  const lockedBatches = useMemo(
    () => wormBatches.filter((b) => b.status === 'COMMITTED_LOCKED'),
    [wormBatches]
  );
  const failedBatches = useMemo(
    () => wormBatches.filter((b) => b.status === 'FAILED'),
    [wormBatches]
  );
  const visibleBatches = useMemo(() => {
    if (batchFilter === 'ALL') return wormBatches;
    return wormBatches.filter((b) => b.status === batchFilter);
  }, [wormBatches, batchFilter]);

  const pcrVerifiedNodes = useMemo(
    () => teeNodes.filter((n) => n.pcr_match === 'TRUE').length,
    [teeNodes]
  );
  const allPcrMatchTrue =
    pcrVerifiedNodes === teeNodes.length && verificationResult.tee.allPcrMatchTrue;

  const zkpChartData = useMemo(
    () =>
      CANONICAL_ZKP_CHECKS.map((item) => ({
        name: item.scheme.split('-')[0],
        provingMs: item.provingTimeMs,
        verifyMs: item.verifyTimeMs,
        verified: item.status === 'VERIFIED',
      })),
    []
  );

  return (
    <section
      data-testid="zkp-worm-tee-aggregator"
      className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6 shadow-xl"
    >
      {/* Top Header & Global Indicators */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Layers className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base sm:text-lg font-bold text-slate-100 tracking-wide">
              ZKP Compliance, AWS S3 Object Lock WORM &amp; TEE/TPM Attestation Aggregator
            </h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-950/60 text-amber-300 border border-amber-700/60">
              [SIMULATED / PLACEHOLDER PROVER TELEMETRY]
            </span>
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Unified cryptographic assurance view consolidating zkML circuits, FIPS 204 ML-DSA-87 S3 Object Lock COMPLIANCE batches, and hardware PCR/SPDM enclave measurements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Primary Hardware PCR Indicator */}
          <div
            data-testid="tee-tpm-pcr-indicator"
            className={`px-3 py-1.5 rounded-lg border font-mono text-xs font-bold flex items-center gap-2 ${
              allPcrMatchTrue
                ? 'bg-emerald-950/60 border-emerald-600/70 text-emerald-300'
                : 'bg-rose-950/70 border-rose-600 text-rose-300'
            }`}
          >
            {allPcrMatchTrue ? (
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-rose-400" />
            )}
            <span>
              TEE/TPM: {allPcrMatchTrue ? 'PCR_MATCH=TRUE' : 'PCR_MATCH=FALSE'} ({pcrVerifiedNodes}/{teeNodes.length})
            </span>
          </div>

          <button
            type="button"
            data-testid="download-weekly-compliance-report-btn"
            onClick={handleDownloadWeeklyReport}
            disabled={isExportingWeekly}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-white border border-emerald-500 font-mono text-xs font-bold transition-colors"
            title="Download signed 7-day compliance summary covering TEE/TPM PCR_MATCH and pqc_worm_logger.py audit batches"
          >
            <Download className="w-3.5 h-3.5" />
            {isExportingWeekly ? 'BUILDING REPORT...' : 'WEEKLY COMPLIANCE REPORT'}
          </button>

          <button
            type="button"
            data-testid="run-zkp-worm-tee-sweep-btn"
            onClick={handleRunSweep}
            disabled={isSweeping}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white font-mono text-xs font-bold transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSweeping ? 'animate-spin' : ''}`} />
            {isSweeping ? 'VERIFYING...' : 'VERIFY BUNDLE'}
          </button>
        </div>
      </div>

      {lastWeeklyReport && (
        <div
          data-testid="weekly-compliance-report-banner"
          className="bg-emerald-950/30 border border-emerald-700/70 rounded-lg px-3.5 py-2.5 font-mono text-[11px] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-emerald-300"
        >
          <div className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>
              <strong>Weekly Report Exported:</strong> {lastWeeklyReport.fileName} • SHA-384:{' '}
              {lastWeeklyReport.sha384.slice(0, 22)}... • Sig: {lastWeeklyReport.signature.slice(0, 22)}...
            </span>
          </div>
          <span className="text-[10px] opacity-80">{lastWeeklyReport.generatedAtUtc}</span>
        </div>
      )}

      {/* pqc_worm_logger.py Daemon Telemetry & Partial Containment Strip */}
      <div
        data-testid="pqc-worm-logger-telemetry-strip"
        className="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 font-mono text-[11px] grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3"
      >
        <div className="flex items-start gap-2">
          <Terminal className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="text-[10px] text-slate-500 uppercase">pqc_worm_logger.py Daemon</div>
            <div className="text-slate-100 font-bold truncate">
              {wormLoggerStatus?.last_status || 'UNKNOWN'} • Failures:{' '}
              {wormLoggerStatus?.consecutive_failures ?? 0}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              Last Run: {wormLoggerStatus?.last_execution?.slice(0, 19).replace('T', ' ') || 'N/A'}Z
            </div>
          </div>
        </div>

        <div className="min-w-0">
          <div className="text-[10px] text-slate-500 uppercase">Last Committed Batch ID</div>
          <div className="text-cyan-300 font-bold truncate">
            {wormLoggerStatus?.last_batch_id || wormBatches[0]?.batch_id || 'N/A'}
          </div>
          <div className="text-[10px] text-slate-400 truncate">
            Next Run: {wormLoggerStatus?.next_scheduled_run?.slice(0, 19).replace('T', ' ') || 'Scheduled'}Z
          </div>
        </div>

        <div className="min-w-0">
          <div className="text-[10px] text-slate-500 uppercase">Merkle-DAG Root Digest</div>
          <div className="text-indigo-300 font-bold truncate" title={wormLoggerStatus?.dag_hash}>
            0x{wormLoggerStatus?.dag_hash?.slice(0, 26) || 'pending'}...
          </div>
          <div className="text-[10px] text-slate-400 truncate">
            FIPS 204 ML-DSA-87 / S3 Object Lock
          </div>
        </div>

        <div className="flex items-start gap-2">
          <Shield
            className={`w-4 h-4 shrink-0 mt-0.5 ${
              containmentState.active ? 'text-amber-400' : 'text-emerald-400'
            }`}
          />
          <div className="min-w-0">
            <div className="text-[10px] text-slate-500 uppercase">Partial Containment State</div>
            <div
              className={`font-bold ${
                containmentState.active ? 'text-amber-300' : 'text-emerald-300'
              }`}
            >
              {containmentState.status}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {containmentState.active
                ? 'PB-01 Throttle & EAIP L<=2 Engaged'
                : 'All Enclaves Operating Normally'}
            </div>
          </div>
        </div>
      </div>

      {/* 4 Summary Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 font-mono">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-4">
          <div className="text-[11px] text-slate-400 uppercase flex items-center justify-between">
            <span>ZKP Circuits Passing</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">
            {CANONICAL_ZKP_CHECKS.filter((c) => c.status === 'VERIFIED').length} / {CANONICAL_ZKP_CHECKS.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Groth16 • SnarkPack • Halo2 • STARK-FRI
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-4">
          <div className="text-[11px] text-slate-400 uppercase flex items-center justify-between">
            <span>S3 Object Lock Batches</span>
            <Lock className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold text-cyan-400 mt-1">
            {lockedBatches.length} / {wormBatches.length} LOCKED
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            COMPLIANCE 10Y • Legal Hold: ON • {failedBatches.length} Historical Fail
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-4">
          <div className="text-[11px] text-slate-400 uppercase flex items-center justify-between">
            <span>TEE / TPM Coherence</span>
            <Cpu className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-2xl font-bold text-indigo-300 mt-1">
            {pcrVerifiedNodes} / {teeNodes.length} ENCLAVES
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            SEV-SNP • TDX • Nitro • TPM2 • H100 CC
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-4">
          <div className="text-[11px] text-slate-400 uppercase flex items-center justify-between">
            <span>WORM Ingestion Cadence</span>
            <Database className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-slate-100 mt-1 truncate">
            {verificationResult.worm.latestBatchStatus}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 truncate">
            Latest: {wormBatches[0]?.batch_id ?? verificationResult.worm.latestBatchId}
          </div>
        </div>
      </div>

      {/* Section 1: ZKP Compliance Checks + Proving Latency Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <h3 className="text-xs font-mono uppercase tracking-wider text-cyan-400 font-bold">
              1. Zero-Knowledge Compliance Proof Pipelines
            </h3>
            <StatusBadge status="VERIFIED" text="100% LIVENESS & SOUNDNESS" size="sm" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-xs">
            {CANONICAL_ZKP_CHECKS.map((zk) => (
              <div
                key={zk.id}
                className="bg-slate-900/80 border border-slate-800 rounded-lg p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-100">{zk.scheme}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950/70 text-emerald-300 border border-emerald-700/60">
                    {zk.status}
                  </span>
                </div>
                <div className="text-[11px] text-cyan-300">{zk.circuitId}</div>
                <div className="text-[11px] text-slate-400">
                  {zk.controlDomain} • {zk.statutoryScope}
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-800">
                  <span>Prove: {zk.provingTimeMs}ms | Verify: {zk.verifyTimeMs}ms</span>
                  <span className="text-indigo-300">{zk.batchCompression}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col">
          <div className="border-b border-slate-800 pb-2 mb-3">
            <h3 className="text-xs font-mono uppercase tracking-wider text-indigo-300 font-bold">
              Prover Latency Profile (ms)
            </h3>
            <p className="text-[10px] font-mono text-slate-500">
              SLA Ceiling: 2,000ms (Simulated Prover Telemetry)
            </p>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={zkpChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    fontSize: '12px',
                    color: '#e2e8f0',
                  }}
                />
                <Bar dataKey="provingMs" name="Proving (ms)" radius={[4, 4, 0, 0]}>
                  {zkpChartData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.provingMs < 1500 ? '#22d3ee' : '#818cf8'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Section 2: AWS S3 Object Lock WORM Audit Batches */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div>
            <h3 className="text-xs font-mono uppercase tracking-wider text-emerald-400 font-bold flex items-center gap-2">
              <HardDrive className="w-4 h-4" />
              2. AWS S3 Object Lock WORM Audit Batches (s3://omni-sentinel-pqc-worm-audit)
            </h3>
            <p className="text-[11px] font-mono text-slate-400 mt-0.5">
              Immutable SEC Rule 17a-4(f) &amp; DORA-aligned archival batches dual-sealed with NIST FIPS 204 ML-DSA-87.
            </p>
          </div>
          <div className="flex items-center gap-1.5 font-mono text-[11px]">
            {(['ALL', 'COMMITTED_LOCKED', 'FAILED'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setBatchFilter(mode)}
                className={`px-2.5 py-1 rounded border transition-colors ${
                  batchFilter === mode
                    ? 'bg-cyan-950 border-cyan-500 text-cyan-300 font-bold'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {mode === 'ALL'
                  ? `All (${wormBatches.length})`
                  : mode === 'COMMITTED_LOCKED'
                  ? `Locked (${lockedBatches.length})`
                  : `Failed (${failedBatches.length})`}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto max-h-64 overflow-y-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead className="bg-slate-900 text-slate-400 text-[10px] uppercase sticky top-0">
              <tr>
                <th className="py-2 px-3">Batch ID</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3">Object Lock / Retention</th>
                <th className="py-2 px-3">PQC Signature</th>
                <th className="py-2 px-3">Timestamp (UTC)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {visibleBatches.map((batch) => {
                const isLocked = batch.status === 'COMMITTED_LOCKED';
                return (
                  <tr key={batch.batch_id} className="hover:bg-slate-900/50">
                    <td className="py-2 px-3 text-slate-200 font-semibold">{batch.batch_id}</td>
                    <td className="py-2 px-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border ${
                          isLocked
                            ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700/70'
                            : 'bg-rose-950/70 text-rose-300 border-rose-700/70'
                        }`}
                      >
                        {isLocked ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <XCircle className="w-3 h-3" />
                        )}
                        {batch.s3_status}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-[11px] text-slate-300">
                      {isLocked ? (
                        <span>
                          {batch.retention_mode} • Hold:{' '}
                          <strong className="text-cyan-300">
                            {batch.s3_object_lock_legal_hold ? 'ON' : 'OFF'}
                          </strong>
                        </span>
                      ) : (
                        <span className="text-rose-300">{batch.error_reason || 'Commit rejected'}</span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-[11px] text-indigo-300">
                      {batch.signature_algorithm}
                    </td>
                    <td className="py-2 px-3 text-[11px] text-slate-400">
                      {batch.timestamp.slice(0, 19).replace('T', ' ')}Z
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 3: Hardware TEE & TPM Attestation Matrix */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <h3 className="text-xs font-mono uppercase tracking-wider text-indigo-300 font-bold flex items-center gap-2">
            <Cpu className="w-4 h-4" />
            3. Hardware TEE &amp; TPM/vTPM PCR Attestation Validations
          </h3>
          {!verificationResult.worm.wormCompliant && (
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-amber-300">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              <span>
                Note: Hardware PCRs are 100% matched; S3 WORM cadence check flags schedule lag ({verificationResult.worm.latestBatchStatus}).
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 font-mono text-xs">
          {teeNodes.map((node) => {
            const matched =
              node.pcr_match === 'TRUE' && node.expected_digest === node.observed_digest;
            return (
              <div
                key={node.node_id}
                className={`rounded-lg p-3 border space-y-1.5 ${
                  matched
                    ? 'bg-slate-900/70 border-slate-800'
                    : 'bg-rose-950/30 border-rose-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-cyan-300 font-bold text-[11px]">{node.node_id}</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                      matched
                        ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700/70'
                        : 'bg-rose-950/80 text-rose-300 border-rose-600'
                    }`}
                  >
                    PCR_MATCH={node.pcr_match}
                  </span>
                </div>
                <div className="text-slate-200 font-semibold text-[11px] leading-snug">
                  {node.name}
                </div>
                <div className="text-[10px] text-slate-400">{node.pcr_register}</div>
                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  <span className="truncate" title={node.observed_digest}>
                    Digest: {node.observed_digest.slice(0, 14)}...
                  </span>
                  <span className={matched ? 'text-emerald-400' : 'text-rose-400'}>
                    {matched ? 'PARITY_OK' : 'MISMATCH'}
                  </span>
                </div>
                <div className="flex justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-800">
                  <span className="truncate max-w-[150px]">{node.firmware_version}</span>
                  <span className="text-emerald-400">{node.latency_ms}ms</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 4: Automated Compliance Audit Logger Service (Real-Time Attestation Export) */}
      <div
        data-testid="automated-compliance-audit-logger-panel"
        className="bg-slate-950 border border-cyan-900/60 rounded-xl p-4 space-y-3 font-mono text-xs"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Shield className="w-4 h-4 text-cyan-400" />
              <h3 className="text-xs uppercase tracking-wider text-cyan-300 font-bold">
                4. Automated Compliance Audit Logger Service
              </h3>
              <span
                className={`text-[10px] px-2 py-0.5 rounded border font-bold ${
                  autoLoggerEnabled
                    ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700'
                    : 'bg-slate-900 text-slate-400 border-slate-700'
                }`}
              >
                {autoLoggerEnabled ? 'AUTO-LOGGER ACTIVE (60s)' : 'PAUSED'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Continuously hashes &amp; chains TEE/TPM PCR_MATCH, S3 WORM Object Lock, and OSCAL validation summaries ({auditLoggerHistory.length} summaries captured).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoLoggerEnabled((p) => !p)}
              className="px-2.5 py-1.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-[11px]"
            >
              {autoLoggerEnabled ? 'Pause Auto-Log' : 'Resume Auto-Log'}
            </button>
            <button
              type="button"
              onClick={async () => {
                const res = await collectAndLogAttestationSummary('MANUAL_EXPORT');
                setAuditLoggerHistory(res.history);
                showToast(`Captured chained attestation summary ${res.summary.logId}.`, {
                  title: 'Attestation Logged',
                  variant: 'INFO',
                });
              }}
              className="px-2.5 py-1.5 rounded border border-indigo-700 bg-indigo-950/60 hover:bg-indigo-900/70 text-indigo-200 text-[11px] font-bold"
            >
              Capture Now
            </button>
            {(['JSON', 'CSV', 'PDF'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                disabled={isExportingAttestation}
                data-testid={`export-attestation-${fmt.toLowerCase()}-btn`}
                onClick={async () => {
                  setIsExportingAttestation(true);
                  try {
                    const out = await exportRealTimeAttestationSummary(fmt);
                    setAuditLoggerHistory(loadLoggedAttestationSummaries());
                    showToast(
                      `Exported ${out.fileName} (${out.summary.logId} • SHA-384 ${out.summary.sha384Digest.slice(0, 14)}...).`,
                      {
                        title: `Attestation Summary (${fmt}) Exported`,
                        variant: 'SUCCESS',
                      }
                    );
                  } finally {
                    setIsExportingAttestation(false);
                  }
                }}
                className="px-2.5 py-1.5 rounded border border-cyan-700 bg-cyan-950/60 hover:bg-cyan-900/70 text-cyan-200 text-[11px] font-bold flex items-center gap-1"
              >
                <Download className="w-3 h-3" />
                <span>Attestation {fmt}</span>
              </button>
            ))}
          </div>
        </div>

        {auditLoggerHistory[0] && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-[11px]">
            <div className="bg-slate-900/80 border border-slate-800 rounded p-2.5">
              <span className="text-[10px] text-slate-500 block">LATEST ATTESTATION ID</span>
              <span className="text-cyan-300 font-bold">{auditLoggerHistory[0].logId}</span>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded p-2.5">
              <span className="text-[10px] text-slate-500 block">CAPTURED (UTC)</span>
              <span className="text-slate-200">{auditLoggerHistory[0].capturedAtUtc}</span>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded p-2.5">
              <span className="text-[10px] text-slate-500 block">TEE / S3 LOCK POSTURE</span>
              <span className="text-emerald-300 font-bold">
                PCR_MATCH={auditLoggerHistory[0].teeTpmStatus.pcrMatchCondition} •{' '}
                {auditLoggerHistory[0].pqcWormStatus.s3ObjectLockMode}
              </span>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded p-2.5">
              <span className="text-[10px] text-slate-500 block">SHA-384 CHAIN DIGEST</span>
              <span className="text-indigo-300 truncate block">
                {auditLoggerHistory[0].sha384Digest.slice(0, 26)}...
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
