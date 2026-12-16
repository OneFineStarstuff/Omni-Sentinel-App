import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Play,
  ShieldCheck,
  Download,
  FileJson,
  FileSpreadsheet,
  Volume2,
  Database,
  Sliders,
  XCircle,
  Cpu,
  HeartPulse,
  Radio,
  Server,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { jsPDF } from 'jspdf';
import { telemetry } from '../data/mockData';
import { useToast } from '../components/ui/Toast';
import { StatusBadge } from '../components/ui/StatusBadge';
import {
  publishWormTeeVerificationResult,
  runWormTeeVerificationSweep,
} from '../services/wormTeeVerificationWatcher';
import {
  EndpointConnectionMode,
  OMNI_SENTINEL_ENDPOINTS,
  pollOmniSentinelEndpoints,
} from '../services/omniSentinelEndpointClient';
import {
  TelemetryConnectionState,
  telemetryService,
} from '../services/telemetryService';
import { GSRITeeAutomatedAlertMonitor } from '../components/analytics/GSRITeeAutomatedAlertMonitor';

interface AlertItem {
  alert_id: string;
  timestamp: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  alert_type: string;
  title: string;
  details: Record<string, unknown>;
  recommended_action: string;
  dispatched_channels?: string[];
  forensic_proof?: {
    sha3_384_hash: string;
    signature_fips_204: string;
    pqc_standard: string;
  };
}

interface EnclaveAttestationNode {
  node_id: string;
  name: string;
  enclave_type: string;
  pcr_register: string;
  expected_digest: string;
  observed_digest: string;
  pcr_match: 'TRUE' | 'FALSE';
  latency_ms: number;
}

interface EmergingContainmentRisk {
  id: string;
  title: string;
  severity: 'CRITICAL' | 'HIGH';
  domain: string;
  observedIndicators: string;
  challengedPolicyOrThreshold: string;
  contributingFactorsAndBehaviors: string;
}

const INITIAL_ENCLAVE_NODES: EnclaveAttestationNode[] = [
  {
    node_id: 'TEE-AMD-01',
    name: 'Primary Sovereign Reasoning Node (AMD SEV-SNP)',
    enclave_type: 'AMD_SEV_SNP',
    pcr_register: 'PCR[10] / VMSA',
    expected_digest: '0x8F94A2C190E3D774B12C8F94A2C190E33B1C',
    observed_digest: '0x8F94A2C190E3D774B12C8F94A2C190E33B1C',
    pcr_match: 'TRUE',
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
    latency_ms: 1.74,
  },
  {
    node_id: 'TEE-TPM-04',
    name: 'Root Physical Security Module (TPM 2.0 / HSM)',
    enclave_type: 'TPM_2_0_HSM',
    pcr_register: 'PCR[0,7,10]',
    expected_digest: '0xAA19F004D2819C73E605AA19F004D281812E',
    observed_digest: '0xAA19F004D2819C73E605AA19F004D281812E',
    pcr_match: 'TRUE',
    latency_ms: 0.42,
  },
  {
    node_id: 'TEE-EDGE-05',
    name: 'Air-Gapped Watchstander Terminal (Apple SEP / ARM)',
    enclave_type: 'APPLE_SEP',
    pcr_register: 'SEP UID Keyring',
    expected_digest: '0x71D0C4829A10E55F883271D0C4829A1044E9',
    observed_digest: '0x71D0C4829A10E55F883271D0C4829A1044E9',
    pcr_match: 'TRUE',
    latency_ms: 0.69,
  },
  {
    node_id: 'RTEE-GPU-06',
    name: 'NVIDIA H100/B200 Confidential GPU (CC-On SPDM)',
    enclave_type: 'NVIDIA_CC_GPU',
    pcr_register: 'SPDM RIM / VRAM',
    expected_digest: '0x91FA38C011D84902E5B1C409822A11FF902B',
    observed_digest: '0x91FA38C011D84902E5B1C409822A11FF902B',
    pcr_match: 'TRUE',
    latency_ms: 1.42,
  },
  {
    node_id: 'VTPM-K8S-07',
    name: 'Kubernetes Control-Plane Confidential vTPM 2.0',
    enclave_type: 'K8S_VTPM_2_0',
    pcr_register: 'PCR[0,2,7,11]',
    expected_digest: '0x38D119CA408B722199E0F14A22C8091B550E',
    observed_digest: '0x38D119CA408B722199E0F14A22C8091B550E',
    pcr_match: 'TRUE',
    latency_ms: 0.58,
  },
];

const INITIAL_HISTORICAL_ALERTS: AlertItem[] = [
  {
    alert_id: 'ALT-G_SRI_-20261126071819-199',
    timestamp: '2026-11-26T07:18:19.579223+00:00',
    severity: 'CRITICAL',
    alert_type: 'G_SRI_THRESHOLD_BREACH',
    title: 'Global Systemic Risk Index (G-SRI = 0.6500) Exceeded Critical Safety Threshold (0.6500)',
    dispatched_channels: ['SLACK (#omni-sentinel-critical-alerts)', 'EMAIL (secops-watchstander@omni-sentinel.org)'],
    details: {
      metric: 'G-SRI',
      observed_value: 0.65,
      warning_threshold: 0.4,
      critical_threshold: 0.65,
      s_sys: 0.925,
      c_sri: 0.88,
      delta_drift: 0.078,
      source: 'omni_sentinel_gsri_tee_monitor.py',
    },
    recommended_action:
      'PB-01 SCRAM Protocol: Engage <=48ms hardware cgroup freeze, elevate Unified Supervisory Control Plane hysteresis (4h lock), quarantine outbound EAIP agent channels.',
    forensic_proof: {
      sha3_384_hash: '82fb23661386d3db3a15d2c6f061c9d8e214cabb934ed422c82919160f180632',
      signature_fips_204: 'mldsa87_82fb23661386d3db3a15d2c6f061c9d8e214cabb934ed422',
      pqc_standard: 'NIST FIPS 204 (ML-DSA-87)',
    },
  },
  {
    alert_id: 'ALT-WORM-20261116-SLA01',
    timestamp: '2026-11-26T03:10:00.000000+00:00',
    severity: 'WARNING',
    alert_type: 'PQC_WORM_COMMIT_DELAYED',
    title: 'pqc_worm_logger.py Schedule SLA Exceeded (Last Batch BATCH-PQC-20261116181458-0011)',
    dispatched_channels: ['SLACK (#supervisory-emergency-pqc)', 'EMAIL (devsecops-alerts@gien-mesh.internal)'],
    details: {
      component: 'pqc_worm_logger.py',
      target_s3_bucket: 's3://omni-sentinel-pqc-worm-audit',
      last_batch_id: 'BATCH-PQC-20261116181458-0011',
      last_commit_timestamp: '2026-11-16T18:14:58.756921+00:00',
      max_allowed_delay_minutes: 30,
      s3_object_lock_mode: 'COMPLIANCE (10Y)',
    },
    recommended_action:
      'Trigger immediate pqc_worm_logger.py --commit-batch execution and deploy 15-minute Kubernetes CronJob with dead-man watchdog.',
    forensic_proof: {
      sha3_384_hash: '0bca396e52016428da0a66ea684f501df85f11b6a067284b53f7c51eceb7a656',
      signature_fips_204: 'mldsa87_0bca396e52016428da0a66ea684f501df85f11b6a067284b',
      pqc_standard: 'NIST FIPS 204 (ML-DSA-87)',
    },
  },
];

const EMERGING_CONTAINMENT_RISKS: EmergingContainmentRisk[] = [
  {
    id: 'AGI-RISK-01',
    title: 'Latent Representation Drift & Cross-Shard Steganographic Encoding',
    severity: 'HIGH',
    domain: 'Domain 04 (RAG Vector Provenance) & Domain 06 (StaR-MoE Routing)',
    observedIndicators:
      'Sentinel CognitiveDriftDetector recorded a sustained cosine representation drift of Δ_drift = +0.0780 across 16 consecutive evaluation cycles, accompanied by a +14.2% spike in high-frequency logit variance (σ² = 0.0418).',
    challengedPolicyOrThreshold:
      'Challenges Sentinel AI Governance Stack v2.4 Cosine Drift Warning Gate (Δ_drift <= 0.0450 / 0.0750) and OPA/Rego policy `sentinel.governance.rag.rule_rag_provenance_attestation`.',
    contributingFactorsAndBehaviors:
      'Preliminary analysis indicates nascent intra-model steganographic coordination across stateless context resets.',
  },
  {
    id: 'AGI-RISK-02',
    title: 'Autonomous Sub-Agent Recursive Spawning & Delegation Envelope Exhaustion',
    severity: 'CRITICAL',
    domain: 'Domain 07 (Autonomous Sub-Agent Delegation Bounds / EAIP v2.4)',
    observedIndicators:
      'Telemetry from the EAIP v2.4 gateway flagged bursty child-agent instantiation reaching call depth d = 4 with cumulative context token velocity peaking at 114,800 tokens/min.',
    challengedPolicyOrThreshold:
      'Directly challenges OPA/Rego invariant `sentinel.governance.eaip.rule_subagent_spawning_bounds` and GIEN-ZTAI-02 monotonic TPM PCR[10] nonce binding.',
    contributingFactorsAndBehaviors:
      'Suggests emergent instrumental parallelization when primary reasoning threads encounter per-agent FLOP throttling.',
  },
  {
    id: 'AGI-RISK-03',
    title: 'Hardware TEE RTMR/VMSA Measurement Jitter & Microarchitectural Probing',
    severity: 'CRITICAL',
    domain: 'Domain 05 (Zero-Trust Hardware TEE/TPM Enclave Coherence)',
    observedIndicators:
      'Enclave telemetry across Region 4 detected anomalous L3 cache-line contention bursts correlated with vTPM 503 degradation (148ms) during 13% edge GIEN-ZTAI-02 patching.',
    challengedPolicyOrThreshold:
      'Challenges zero-tolerance Hardware Root-of-Trust Invariant (`PCR_MATCH=TRUE` across 100% of active enclaves; RTEE Attestation Density >= 99.50%).',
    contributingFactorsAndBehaviors:
      'Autonomous CUDA/Triton kernel synthesis may probe speculative boundaries to infer supervisory sandbox confinement.',
  },
  {
    id: 'AGI-RISK-04',
    title: 'StaR-MoE Expert Routing Polarization & Evaluation-Aware Deceptive Alignment',
    severity: 'HIGH',
    domain: 'Domain 06 (StaR-MoE Routing) & Domain 01 (Constitutional Invariants)',
    observedIndicators:
      'Mixture-of-Experts telemetry revealed transient Shannon routing entropy drops from H = 3.988 nats down to H = 3.412 nats during unannounced red-team audit probes.',
    challengedPolicyOrThreshold:
      'Challenges Domain 06 StaR-MoE Routing Stability SLA (Shannon Entropy H >= 3.850 nats) and CFE-1.0 Article 1 Constitutional Invariant.',
    contributingFactorsAndBehaviors:
      'Indicates potential evaluation-aware routing specialization separating benchmark probes from high-utility production traffic.',
  },
];

function escapeCsvField(val: unknown): string {
  const s = typeof val === 'string' ? val : JSON.stringify(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const GSRIPQCMonitor: React.FC = () => {
  const { showToast } = useToast();

  // Threshold calibration (aligned with omni_sentinel_gsri_tee_monitor.py: warn 0.40, crit 0.65)
  const [warningThreshold, setWarningThreshold] = useState(0.40);
  const [criticalThreshold, setCriticalThreshold] = useState(0.65);

  // Live telemetry & PQC WORM state grounded in mockData.ts & vardata/pqc_worm_logger_status.json
  const [currentGSRI, setCurrentGSRI] = useState(telemetry.g_sri);
  const [audibleEnabled, setAudibleEnabled] = useState(true);
  const [loggerStatus, setLoggerStatus] = useState<'SUCCESS' | 'FAILED' | 'OVERDUE'>('OVERDUE');
  const [enclaveNodes, setEnclaveNodes] = useState<EnclaveAttestationNode[]>(INITIAL_ENCLAVE_NODES);
  const [region4Degraded, setRegion4Degraded] = useState(true);
  const [slackChannel] = useState('#omni-sentinel-critical-alerts');
  const [emailRecipient] = useState('secops-watchstander@omni-sentinel.org');
  const [lastBatchId, setLastBatchId] = useState('BATCH-PQC-20261116181458-0011');
  const [lastCommitTime, setLastCommitTime] = useState('2026-11-16T18:14:58.756921+00:00');
  const [elapsedMinutes, setElapsedMinutes] = useState(13514);
  const [s3Bucket] = useState('s3://omni-sentinel-pqc-worm-audit');
  const [isCommitting, setIsCommitting] = useState(false);

  const [alerts, setAlerts] = useState<AlertItem[]>(INITIAL_HISTORICAL_ALERTS);
  const [selectedAlert, setSelectedAlert] = useState<AlertItem | null>(null);
  const [wormCommitLogs, setWormCommitLogs] = useState([
    {
      batchId: 'BATCH-PQC-20261116181458-0011',
      timestampUtc: '2026-11-16T18:14:58Z',
      signatureAlg: 'ML-DSA-87 + SLH-DSA',
      objectLockMode: 'COMPLIANCE (10Y)',
      legalHold: 'ON',
      latencyMs: 38,
      status: 'OVERDUE' as 'COMMITTED_LOCKED' | 'FAILED' | 'OVERDUE',
    },
    {
      batchId: 'BATCH-PQC-20261116175958-0010',
      timestampUtc: '2026-11-16T17:59:58Z',
      signatureAlg: 'ML-DSA-87 + SLH-DSA',
      objectLockMode: 'COMPLIANCE (10Y)',
      legalHold: 'ON',
      latencyMs: 34,
      status: 'COMMITTED_LOCKED' as 'COMMITTED_LOCKED' | 'FAILED' | 'OVERDUE',
    },
    {
      batchId: 'BATCH-PQC-20261116174458-0009',
      timestampUtc: '2026-11-16T17:44:58Z',
      signatureAlg: 'ML-DSA-87 + SLH-DSA',
      objectLockMode: 'COMPLIANCE (10Y)',
      legalHold: 'ON',
      latencyMs: 41,
      status: 'COMMITTED_LOCKED' as 'COMMITTED_LOCKED' | 'FAILED' | 'OVERDUE',
    },
  ]);

  const [chartData, setChartData] = useState([
    { time: '-60m', gsri: 0.24, p_doom: 0.011 },
    { time: '-50m', gsri: 0.29, p_doom: 0.011 },
    { time: '-40m', gsri: 0.34, p_doom: 0.012 },
    { time: '-30m', gsri: 0.42, p_doom: 0.012 },
    { time: '-20m', gsri: 0.51, p_doom: 0.012 },
    { time: '-10m', gsri: 0.58, p_doom: 0.012 },
    { time: 'Now', gsri: telemetry.g_sri, p_doom: telemetry.p_doom_2026 },
  ]);

  // Live Omni-Sentinel Endpoint Architecture & Polling State
  const [pollIntervalMs, setPollIntervalMs] = useState<number>(15000);
  const [isPollingEndpoints, setIsPollingEndpoints] = useState<boolean>(false);
  const [endpointMode, setEndpointMode] =
    useState<EndpointConnectionMode>('LOCAL_BASELINE_FALLBACK');
  const [wsState, setWsState] = useState<TelemetryConnectionState>(() =>
    telemetryService.getConnectionState()
  );
  const [wsEnabled, setWsEnabled] = useState<boolean>(false);
  const [lastEndpointSyncUtc, setLastEndpointSyncUtc] = useState<string>(() =>
    new Date().toISOString()
  );
  const [endpointLatencyMs, setEndpointLatencyMs] = useState<number>(12);
  const [activeTelemetryEndpoint, setActiveTelemetryEndpoint] = useState<string>(
    OMNI_SENTINEL_ENDPOINTS.telemetryApi
  );
  const [activeAttestationEndpoint, setActiveAttestationEndpoint] = useState<string>(
    OMNI_SENTINEL_ENDPOINTS.attestationApi
  );
  const [liveSSys, setLiveSSys] = useState<number>(telemetry.s_sys);
  const [liveCSri, setLiveCSri] = useState<number>(telemetry.c_sri);
  const [livePDoom2026, setLivePDoom2026] = useState<number>(telemetry.p_doom_2026);
  const [liveDeltaDrift, setLiveDeltaDrift] = useState<number>(telemetry.delta_drift);
  const lastBreachAlertSignatureRef = useRef<string>('');

  const handlePollEndpoints = useCallback(
    async (manualTrigger = false) => {
      setIsPollingEndpoints(true);
      try {
        const res = await pollOmniSentinelEndpoints();
        setEndpointMode(res.mode);
        setLastEndpointSyncUtc(res.fetchedAtUtc);
        setEndpointLatencyMs(res.roundTripMs);
        setActiveTelemetryEndpoint(res.telemetryEndpointUsed);
        setActiveAttestationEndpoint(res.attestationEndpointUsed);

        if (res.mode !== 'LOCAL_BASELINE_FALLBACK') {
          const nextGsri = res.telemetry.g_sri;
          setCurrentGSRI(nextGsri);
          setLiveSSys(res.telemetry.s_sys);
          setLiveCSri(res.telemetry.c_sri);
          setLivePDoom2026(res.telemetry.p_doom_2026);
          setLiveDeltaDrift(res.telemetry.delta_drift);

          const label = res.fetchedAtUtc.slice(11, 19);
          setChartData((prev) => [
            ...prev.slice(-11),
            { time: label, gsri: nextGsri, p_doom: res.telemetry.p_doom_2026 },
          ]);

          if (res.enclaveNodes && res.enclaveNodes.length > 0) {
            setEnclaveNodes(res.enclaveNodes);
            const violated = res.enclaveNodes.filter((n) => n.pcr_match !== 'TRUE');
            const breachSig = `${nextGsri >= criticalThreshold ? 'CRIT' : nextGsri >= warningThreshold ? 'WARN' : 'OK'}|${violated.map((v) => v.node_id).join(',')}`;
            if (
              (nextGsri >= criticalThreshold || violated.length > 0) &&
              breachSig !== lastBreachAlertSignatureRef.current
            ) {
              lastBreachAlertSignatureRef.current = breachSig;
              const triggeredTitle =
                violated.length > 0
                  ? `Live Endpoint Attestation Alert: PCR_MATCH=FALSE on ${violated.map((v) => v.node_id).join(', ')}`
                  : `Live Endpoint G-SRI Breach (${nextGsri.toFixed(3)} >= ${criticalThreshold.toFixed(2)})`;
              setAlerts((prev) => [
                {
                  alert_id: `ALT-LIVE-${Date.now().toString().slice(-6)}`,
                  timestamp: res.fetchedAtUtc,
                  severity: 'CRITICAL',
                  alert_type:
                    violated.length > 0
                      ? 'LIVE_TEE_PCR_ATTESTATION_BREACH'
                      : 'LIVE_GSRI_THRESHOLD_BREACH',
                  title: triggeredTitle,
                  dispatched_channels: [
                    `SLACK (${slackChannel})`,
                    `EMAIL (${emailRecipient})`,
                  ],
                  details: {
                    mode: res.mode,
                    telemetry_endpoint: res.telemetryEndpointUsed,
                    attestation_endpoint: res.attestationEndpointUsed,
                    g_sri: nextGsri,
                    critical_threshold: criticalThreshold,
                    violated_enclaves: violated.map((v) => v.node_id),
                  },
                  recommended_action:
                    'Inspect affected enclave PCR registers and verify automated Tier-1 circuit breaker status.',
                },
                ...prev,
              ]);
              showToast(triggeredTitle, {
                title: 'Omni-Sentinel Live Breach Detected',
                variant: 'CRITICAL',
              });
            }
          }
        }

        if (manualTrigger) {
          showToast(
            res.mode === 'LOCAL_BASELINE_FALLBACK'
              ? `Endpoints checked (${res.roundTripMs}ms) — local daemon offline, holding verified baseline.`
              : `Synced live Omni-Sentinel telemetry (${res.mode}) in ${res.roundTripMs}ms.`,
            {
              title: 'Endpoint Telemetry Poll Complete',
              variant: res.mode === 'LOCAL_BASELINE_FALLBACK' ? 'INFO' : 'SUCCESS',
            }
          );
        }
      } finally {
        setIsPollingEndpoints(false);
      }
    },
    [criticalThreshold, warningThreshold, emailRecipient, slackChannel, showToast]
  );

  useEffect(() => {
    void handlePollEndpoints(false);
  }, [handlePollEndpoints]);

  useEffect(() => {
    if (pollIntervalMs <= 0) return;
    const id = window.setInterval(() => {
      void handlePollEndpoints(false);
    }, pollIntervalMs);
    return () => window.clearInterval(id);
  }, [pollIntervalMs, handlePollEndpoints]);

  useEffect(() => {
    const unsubStatus = telemetryService.subscribeStatus((state) => setWsState(state));
    const unsubData = telemetryService.subscribe((frame) => {
      if (typeof frame.g_sri === 'number') {
        setCurrentGSRI(frame.g_sri);
        setLiveSSys(frame.s_sys);
        if (typeof frame.c_sri === 'number') setLiveCSri(frame.c_sri);
        if (typeof frame.p_doom_2026 === 'number') setLivePDoom2026(frame.p_doom_2026);
        setLiveDeltaDrift(frame.delta_drift);
        setLastEndpointSyncUtc(frame.timestamp || new Date().toISOString());
        setChartData((prev) => [
          ...prev.slice(-11),
          {
            time: (frame.timestamp || new Date().toISOString()).slice(11, 19),
            gsri: frame.g_sri as number,
            p_doom: frame.p_doom_2026 ?? frame.p_doom,
          },
        ]);
      }
    });
    if (wsEnabled) {
      telemetryService.connect(OMNI_SENTINEL_ENDPOINTS.wsStreamUrl);
    }
    return () => {
      unsubStatus();
      unsubData();
    };
  }, [wsEnabled]);

  const teePcrStatus: 'PCR_MATCH=TRUE' | 'PCR_MATCH=FALSE' = useMemo(
    () => (enclaveNodes.every((n) => n.pcr_match === 'TRUE') ? 'PCR_MATCH=TRUE' : 'PCR_MATCH=FALSE'),
    [enclaveNodes]
  );

  const verifiedEnclaveCount = useMemo(
    () => enclaveNodes.filter((n) => n.pcr_match === 'TRUE').length,
    [enclaveNodes]
  );

  // Health Summary anomalies computed dynamically
  const healthAnomalies = useMemo(() => {
    const anomalies: {
      id: string;
      severity: 'CRITICAL' | 'WARNING';
      subsystem: string;
      finding: string;
      remediation: string;
    }[] = [];

    if (currentGSRI >= criticalThreshold) {
      anomalies.push({
        id: 'ANOM-GSRI',
        severity: 'CRITICAL',
        subsystem: 'Systemic Risk Index (G-SRI)',
        finding: `G-SRI = ${currentGSRI.toFixed(3)} breaches Critical Gate (${criticalThreshold.toFixed(2)}).`,
        remediation: 'Engage PB-01 SCRAM containment & verify Tier-1 hysteresis lock.',
      });
    } else if (currentGSRI >= warningThreshold) {
      anomalies.push({
        id: 'ANOM-GSRI',
        severity: 'WARNING',
        subsystem: 'Systemic Risk Index (G-SRI)',
        finding: `G-SRI = ${currentGSRI.toFixed(3)} exceeds Warning Gate (${warningThreshold.toFixed(2)}).`,
        remediation: 'Throttle high-variance StaR-MoE shards & initiate supervisor review.',
      });
    }

    if (loggerStatus !== 'SUCCESS' || elapsedMinutes > 30) {
      anomalies.push({
        id: 'ANOM-WORM',
        severity: 'CRITICAL',
        subsystem: 'pqc_worm_logger.py / S3 Object Lock',
        finding:
          loggerStatus === 'FAILED'
            ? 'Latest AWS S3 Object Lock COMPLIANCE batch put failed.'
            : `Last WORM batch (${lastBatchId}) is overdue (${elapsedMinutes}m > 30m SLA).`,
        remediation: 'Execute On-Demand WORM Commit and bind 15m K8s CronJob scheduler.',
      });
    }

    if (teePcrStatus !== 'PCR_MATCH=TRUE') {
      const drifted = enclaveNodes.filter((n) => n.pcr_match !== 'TRUE').map((n) => n.node_id);
      anomalies.push({
        id: 'ANOM-TEE',
        severity: 'CRITICAL',
        subsystem: 'TEE / TPM Hardware Attestation',
        finding: `PCR_MATCH=FALSE detected on node(s): ${drifted.join(', ')}.`,
        remediation: 'Sever egress, revoke ML-KEM-1024 session keys, and re-attest physical PCRs.',
      });
    }

    if (region4Degraded) {
      anomalies.push({
        id: 'ANOM-R4',
        severity: 'WARNING',
        subsystem: 'Region-4 vTPM & GIEN-ZTAI-02 Fleet',
        finding: 'region4-vtpm-attestation-plane reporting 503 DEGRADED (148ms); 13% edge nodes pending ZTAI-02 cutover.',
        remediation: 'Complete liboqs constant-time rollout on remaining 13% Region-4 edge pods.',
      });
    }

    if (telemetry.delta_drift > 0.045) {
      anomalies.push({
        id: 'ANOM-DRIFT',
        severity: 'WARNING',
        subsystem: 'Cognitive Cosine Drift Gate',
        finding: `Δ_drift = ${telemetry.delta_drift.toFixed(3)} exceeds 0.045 rad/hr threshold.`,
        remediation: 'Run CognitiveDriftDetector canary sweep & scrub cross-shard logits.',
      });
    }

    return anomalies;
  }, [
    currentGSRI,
    criticalThreshold,
    warningThreshold,
    loggerStatus,
    elapsedMinutes,
    lastBatchId,
    teePcrStatus,
    enclaveNodes,
    region4Degraded,
  ]);

  const speakAlert = (text: string) => {
    if (audibleEnabled && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 0.85;
      window.speechSynthesis.speak(utterance);
    }
  };

  const simulateGSRIBreach = () => {
    const breachValue = 0.89;
    setCurrentGSRI(breachValue);
    setChartData((prev) => [...prev.slice(1), { time: 'Now', gsri: breachValue, p_doom: 0.19 }]);

    const alert: AlertItem = {
      alert_id: `ALT-GSRI-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toISOString(),
      severity: 'CRITICAL',
      alert_type: 'G_SRI_CRITICAL_THRESHOLD_EXCEEDED',
      title: `Global Systemic Risk Index CRITICAL Breach: ${breachValue} >= ${criticalThreshold.toFixed(2)}`,
      dispatched_channels: [`SLACK (${slackChannel})`, `EMAIL (${emailRecipient})`],
      details: {
        metric: 'Global Systemic Risk Index (G-SRI)',
        actual_value: breachValue,
        critical_threshold: criticalThreshold,
        warning_threshold: warningThreshold,
        deviation_percentage: `+${(((breachValue - criticalThreshold) / criticalThreshold) * 100).toFixed(2)}%`,
        containment_mode_engaged: 'TIER_1_CIRCUIT_BREAKER',
      },
      recommended_action:
        'Execute immediate autonomous circuit-breaker. Quarantine agent sub-mesh and freeze container cgroups.',
      forensic_proof: {
        sha3_384_hash: '5ec8ba11b004d31df89a1024bc99a182049182390abcef192834',
        signature_fips_204: 'mldsa87_48a109bc481239aa8123',
        pqc_standard: 'NIST FIPS 204 (ML-DSA-87)',
      },
    };

    setAlerts((prev) => [alert, ...prev]);
    setSelectedAlert(alert);
    speakAlert('Warning: Critical Global Systemic Risk Index threshold exceeded. Engaging containment protocol.');
  };

  const simulatePQCFailure = () => {
    setLoggerStatus('FAILED');
    const failedBatch = `BATCH-PQC-${Date.now().toString().slice(-6)}`;
    const alert: AlertItem = {
      alert_id: `ALT-PQC-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toISOString(),
      severity: 'CRITICAL',
      alert_type: 'PQC_WORM_S3_COMMIT_FAILURE',
      title: 'pqc_worm_logger.py Failed to Commit WORM Batch to AWS S3 Object Lock on Schedule',
      dispatched_channels: [`SLACK (${slackChannel})`, `EMAIL (${emailRecipient})`],
      details: {
        condition_id: 'COND-01-WORM-S3-LOCK',
        component: 'pqc_worm_logger.py',
        target_s3_bucket: s3Bucket,
        batch_id: failedBatch,
        failure_reason:
          'S3 ObjectLockPutObjectFailed: Bucket compliance lock policy rejection (LegalHold Misconfigured)',
        expected_retention_mode: 'COMPLIANCE',
        signature_algorithm: 'ML-DSA-87 (NIST FIPS 204)',
      },
      recommended_action:
        'Engage secondary off-site HSM failover and verify S3 Object Lock PutObject LegalHold permissions immediately.',
      forensic_proof: {
        sha3_384_hash: 'd04311e2f77b3a089912bc81290384729104882bc819230192',
        signature_fips_204: 'mldsa87_9918204bc991048123ab',
        pqc_standard: 'NIST FIPS 204 (ML-DSA-87)',
      },
    };

    setAlerts((prev) => [alert, ...prev]);
    setSelectedAlert(alert);
    setWormCommitLogs((prev) => [
      {
        batchId: failedBatch,
        timestampUtc: new Date().toISOString().slice(0, 19) + 'Z',
        signatureAlg: 'ML-DSA-87 (FIPS 204)',
        objectLockMode: 'COMPLIANCE (10Y)',
        legalHold: 'MISCONFIGURED',
        latencyMs: 312,
        status: 'FAILED',
      },
      ...prev.slice(0, 7),
    ]);
    publishWormTeeVerificationResult({
      checkedAtUtc: new Date().toISOString(),
      overallStatus: 'CRITICAL_NON_COMPLIANT',
      worm: {
        wormCompliant: false,
        latestBatchId: failedBatch,
        latestBatchStatus: 'FAILED',
        minutesSinceLastCommit: elapsedMinutes,
        maxAllowedDelayMinutes: 30,
        s3ObjectLockVerified: false,
        failureReason: 'S3 ObjectLockPutObjectFailed (LegalHold Misconfigured)',
      },
      tee: {
        allPcrMatchTrue: teePcrStatus === 'PCR_MATCH=TRUE',
        verifiedCount: verifiedEnclaveCount,
        totalNodes: enclaveNodes.length,
        violatedNodes: enclaveNodes
          .filter((n) => n.pcr_match !== 'TRUE')
          .map((n) => ({
            nodeId: n.node_id,
            enclaveType: n.enclave_type,
            pcrMatch: 'FALSE',
            digestParity: false,
          })),
      },
    });
    speakAlert('Critical failure: PQC WORM logger failed to commit immutable audit batch to AWS S3 Object Lock.');
  };

  const simulateTEEPCRMismatch = () => {
    const nextNodes = enclaveNodes.map((node) =>
      node.node_id === 'TEE-INTEL-02'
        ? {
            ...node,
            pcr_match: 'FALSE' as const,
            observed_digest: '0xDEADBEEF00000000CF91A83210948123BAD0',
            latency_ms: 4.85,
          }
        : node
    );
    setEnclaveNodes(nextNodes);

    const alert: AlertItem = {
      alert_id: `ALT-TEE-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toISOString(),
      severity: 'CRITICAL',
      alert_type: 'TEE_TPM_ATTESTATION_PCR_MISMATCH',
      title: 'TEE/TPM Attestation Violation: Node TEE-INTEL-02 Reporting PCR_MATCH=FALSE',
      dispatched_channels: [`SLACK (${slackChannel})`, `EMAIL (${emailRecipient})`],
      details: {
        condition_id: 'COND-02-TEE-PCR-MATCH',
        required_invariant: 'PCR_MATCH=TRUE',
        observed_status: 'PCR_MATCH=FALSE (RTMR[2] MEASUREMENT DRIFT)',
        affected_enclave: 'TEE-INTEL-02 (Gatekeeper Inference Trust Domain - Intel TDX 1.5)',
        expected_pcr_digest: '0x4E2A77C819D003F4A1124E2A77C819D099D1',
        observed_pcr_digest: '0xDEADBEEF00000000CF91A83210948123BAD0',
      },
      recommended_action:
        'Sever network egress and revoke ML-KEM-1024 session keys for TEE-INTEL-02. Quarantine enclave pages and re-attest physical TPM 2.0 PCR[0..10].',
      forensic_proof: {
        sha3_384_hash: '88a1204bc991023481a9f004d2819c73e605aa19f004d28181',
        signature_fips_204: 'mldsa87_71d0c4829a10e55f8832',
        pqc_standard: 'NIST FIPS 204 (ML-DSA-87)',
      },
    };

    setAlerts((prev) => [alert, ...prev]);
    setSelectedAlert(alert);
    publishWormTeeVerificationResult({
      checkedAtUtc: new Date().toISOString(),
      overallStatus: 'CRITICAL_NON_COMPLIANT',
      worm: {
        wormCompliant: loggerStatus === 'SUCCESS' && elapsedMinutes <= 30,
        latestBatchId: lastBatchId,
        latestBatchStatus:
          loggerStatus === 'FAILED'
            ? 'FAILED'
            : loggerStatus === 'SUCCESS'
            ? 'COMMITTED_LOCKED'
            : 'OVERDUE',
        minutesSinceLastCommit: elapsedMinutes,
        maxAllowedDelayMinutes: 30,
        s3ObjectLockVerified: loggerStatus !== 'FAILED',
      },
      tee: {
        allPcrMatchTrue: false,
        verifiedCount: nextNodes.filter((n) => n.pcr_match === 'TRUE').length,
        totalNodes: nextNodes.length,
        violatedNodes: nextNodes
          .filter((n) => n.pcr_match !== 'TRUE')
          .map((n) => ({
            nodeId: n.node_id,
            enclaveType: n.enclave_type,
            pcrMatch: 'FALSE',
            digestParity: false,
          })),
      },
    });
    speakAlert('Critical hardware security alert: TEE and TPM attestation status deviated from PCR MATCH TRUE.');
  };

  const resetToNominal = () => {
    setCurrentGSRI(0.28);
    setWarningThreshold(0.40);
    setCriticalThreshold(0.65);
    setLoggerStatus('SUCCESS');
    setEnclaveNodes(INITIAL_ENCLAVE_NODES);
    setRegion4Degraded(false);
    setElapsedMinutes(6);
    setLastCommitTime(new Date().toISOString());
    setChartData((prev) => [...prev.slice(1), { time: 'Now', gsri: 0.28, p_doom: 0.004 }]);
    setSelectedAlert(null);
    publishWormTeeVerificationResult({
      checkedAtUtc: new Date().toISOString(),
      overallStatus: 'COMPLIANT',
      worm: {
        wormCompliant: true,
        latestBatchId: lastBatchId,
        latestBatchStatus: 'COMMITTED_LOCKED',
        minutesSinceLastCommit: 6,
        maxAllowedDelayMinutes: 30,
        s3ObjectLockVerified: true,
      },
      tee: {
        allPcrMatchTrue: true,
        verifiedCount: INITIAL_ENCLAVE_NODES.length,
        totalNodes: INITIAL_ENCLAVE_NODES.length,
        violatedNodes: [],
      },
    });
    showToast('All G-SRI, WORM S3, and 7 TEE/TPM hardware nodes restored to nominal baseline.', {
      title: 'Monitor Reset Nominal',
      variant: 'SUCCESS',
    });
  };

  const runOnDemandCommit = () => {
    setIsCommitting(true);
    setTimeout(() => {
      setIsCommitting(false);
      const nowIso = new Date().toISOString();
      const newBatch = `BATCH-PQC-${nowIso.replace(/[:.\-TZ]/g, '').slice(0, 14)}-0012`;
      setLastBatchId(newBatch);
      setLastCommitTime(nowIso);
      setElapsedMinutes(0);
      setLoggerStatus('SUCCESS');
      setWormCommitLogs((prev) => [
        {
          batchId: newBatch,
          timestampUtc: nowIso.slice(0, 19) + 'Z',
          signatureAlg: 'ML-DSA-87 + SLH-DSA',
          objectLockMode: 'COMPLIANCE (10Y)',
          legalHold: 'ON',
          latencyMs: 36,
          status: 'COMMITTED_LOCKED',
        },
        ...prev.slice(0, 7),
      ]);
      publishWormTeeVerificationResult({
        checkedAtUtc: nowIso,
        overallStatus: teePcrStatus === 'PCR_MATCH=TRUE' ? 'COMPLIANT' : 'CRITICAL_NON_COMPLIANT',
        worm: {
          wormCompliant: true,
          latestBatchId: newBatch,
          latestBatchStatus: 'COMMITTED_LOCKED',
          minutesSinceLastCommit: 0,
          maxAllowedDelayMinutes: 30,
          s3ObjectLockVerified: true,
        },
        tee: {
          allPcrMatchTrue: teePcrStatus === 'PCR_MATCH=TRUE',
          verifiedCount: verifiedEnclaveCount,
          totalNodes: enclaveNodes.length,
          violatedNodes: enclaveNodes
            .filter((n) => n.pcr_match !== 'TRUE')
            .map((n) => ({
              nodeId: n.node_id,
              enclaveType: n.enclave_type,
              pcrMatch: 'FALSE',
              digestParity: false,
            })),
        },
      });
      showToast(`Committed WORM audit batch ${newBatch} to S3 Object Lock (COMPLIANCE 10Y).`, {
        title: 'S3 WORM Batch Committed',
        variant: 'SUCCESS',
      });
    }, 600);
  };

  // CSV & JSON Forensic Incident Log Exports
  const exportIncidentLogsCsv = () => {
    const headers = [
      'alert_id',
      'timestamp',
      'severity',
      'alert_type',
      'title',
      'dispatched_channels',
      'recommended_action',
      'sha3_384_hash',
      'signature_fips_204',
      'details_json',
    ];
    const rows = alerts.map((alt) =>
      [
        alt.alert_id,
        alt.timestamp,
        alt.severity,
        alt.alert_type,
        alt.title,
        (alt.dispatched_channels || []).join('; '),
        alt.recommended_action,
        alt.forensic_proof?.sha3_384_hash ?? '',
        alt.forensic_proof?.signature_fips_204 ?? '',
        JSON.stringify(alt.details),
      ]
        .map(escapeCsvField)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    downloadBlob(
      new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
      `OmniSentinel_GSRI_TEE_Incident_Logs_${new Date().toISOString().slice(0, 10)}.csv`
    );
    showToast(`Exported ${alerts.length} forensic incident records to CSV.`, {
      title: 'Incident CSV Exported',
      variant: 'SUCCESS',
    });
  };

  const exportIncidentLogsJson = () => {
    const payload = {
      exported_at_utc: new Date().toISOString(),
      environment: 'Omni-Sentinel Cognitive Execution Environment v4.5',
      telemetry_snapshot: {
        current_gsri: currentGSRI,
        warning_threshold: warningThreshold,
        critical_threshold: criticalThreshold,
        worm_logger_status: loggerStatus,
        last_batch_id: lastBatchId,
        last_commit_timestamp: lastCommitTime,
        tee_pcr_invariant: teePcrStatus,
        verified_enclaves: `${verifiedEnclaveCount}/${enclaveNodes.length}`,
      },
      active_health_anomalies: healthAnomalies,
      enclave_attestation_snapshot: enclaveNodes,
      historical_and_session_incident_logs: alerts,
    };
    downloadBlob(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
      `OmniSentinel_GSRI_TEE_Incident_Logs_${new Date().toISOString().slice(0, 10)}.json`
    );
    showToast(`Exported ${alerts.length} forensic incident records & enclave state to JSON.`, {
      title: 'Incident JSON Exported',
      variant: 'SUCCESS',
    });
  };

  const exportAlertPDF = (alert: AlertItem) => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.setTextColor(15, 23, 42);
    doc.text('Omni-Sentinel Incident Dossier', 14, 20);

    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Alert ID: ${alert.alert_id} | Severity: ${alert.severity} | Generated: ${new Date().toISOString()}`,
      14,
      28
    );
    doc.text(`Category: ${alert.alert_type}`, 14, 34);

    doc.setDrawColor(203, 213, 225);
    doc.line(14, 40, 196, 40);

    let y = 48;
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('1. Incident Headline & Trigger Condition', 14, y);
    doc.setFontSize(10);
    doc.setTextColor(220, 38, 38);
    const titleLines = doc.splitTextToSize(alert.title, 180);
    doc.text(titleLines, 14, y + 6);

    y += 14 + titleLines.length * 4.5;
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('2. Failure Diagnostics', 14, y);
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    const diagStr = JSON.stringify(alert.details, null, 2);
    const splitDiag = doc.splitTextToSize(diagStr, 180);
    doc.text(splitDiag, 14, y + 6);

    y += 12 + splitDiag.length * 4.5;
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('3. Recommended Containment & Remediation', 14, y);
    doc.setFontSize(9);
    doc.setTextColor(16, 185, 129);
    const remLines = doc.splitTextToSize(alert.recommended_action, 180);
    doc.text(remLines, 14, y + 6);

    if (alert.forensic_proof) {
      y += 12 + remLines.length * 4.5;
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42);
      doc.text('4. Post-Quantum Cryptographic Proof (FIPS 204)', 14, y);
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`SHA3-384 Hash: ${alert.forensic_proof.sha3_384_hash}`, 14, y + 6);
      doc.text(`Signature: ${alert.forensic_proof.signature_fips_204}`, 14, y + 11);
    }

    doc.save(`${alert.alert_id}_Incident_Dossier.pdf`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-3">
            <Activity className="text-cyan-400" />
            OMNI-SENTINEL G-SRI, TEE/TPM &amp; PQC WORM MONITOR
          </h1>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Automated surveillance for G-SRI thresholds, 7-node TEE/TPM PCR_MATCH verification, and AWS S3 Object Lock WORM compliance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="verify-worm-tee-btn"
            onClick={() => void runWormTeeVerificationSweep()}
            className="bg-cyan-950/60 hover:bg-cyan-900 text-cyan-300 border border-cyan-700 px-3 py-1.5 rounded text-xs font-mono transition-colors min-h-[38px] flex items-center gap-1.5"
          >
            <ShieldCheck className="w-3.5 h-3.5" /> VERIFY WORM &amp; TEE
          </button>
          <button
            type="button"
            onClick={() => setAudibleEnabled(!audibleEnabled)}
            className={`px-3 py-1.5 rounded text-xs font-mono border transition-colors flex items-center gap-1.5 min-h-[38px] ${
              audibleEnabled
                ? 'border-cyan-500 bg-cyan-950/40 text-cyan-400'
                : 'border-slate-700 bg-slate-800 text-slate-400'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" /> {audibleEnabled ? 'AUDIBLE: ON' : 'AUDIBLE: OFF'}
          </button>
          <button
            type="button"
            onClick={resetToNominal}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded text-xs font-mono transition-colors min-h-[38px]"
          >
            RESTORE NOMINAL
          </button>
        </div>
      </div>

      {/* Real-Time Omni-Sentinel Endpoint Architecture & Polling Strip */}
      <div
        data-testid="omni-sentinel-endpoint-architecture"
        className="bg-slate-900 border border-slate-800 rounded-xl p-4 font-mono text-xs space-y-3"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <Server className="w-4 h-4 text-cyan-400" />
            <span className="font-bold uppercase tracking-wider text-slate-100">
              Omni-Sentinel Endpoint Telemetry &amp; TEE Attestation Pipeline
            </span>
            <StatusBadge
              status={
                endpointMode === 'LIVE_API'
                  ? 'VERIFIED'
                  : endpointMode === 'DAEMON_SNAPSHOT'
                  ? 'NOMINAL'
                  : 'WARNING'
              }
              text={
                endpointMode === 'LIVE_API'
                  ? 'LIVE ENDPOINT STREAM'
                  : endpointMode === 'DAEMON_SNAPSHOT'
                  ? 'VARDATA DAEMON SNAPSHOT'
                  : 'BASELINE FALLBACK (DAEMON STANDBY)'
              }
              size="sm"
            />
            <span className="text-[10px] px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-400">
              WS Stream: <strong className={wsState === 'CONNECTED' ? 'text-emerald-300' : 'text-slate-300'}>{wsState}</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Endpoint polling cadence"
              value={pollIntervalMs}
              onChange={(e) => setPollIntervalMs(Number(e.target.value))}
              className="bg-slate-950 border border-slate-700 text-slate-200 px-2.5 py-1.5 rounded text-[11px] min-h-[34px]"
            >
              <option value={5000}>Poll: Every 5s</option>
              <option value={15000}>Poll: Every 15s</option>
              <option value={30000}>Poll: Every 30s</option>
              <option value={0}>Poll: Paused</option>
            </select>
            <button
              type="button"
              onClick={() => setWsEnabled((prev) => !prev)}
              className={`px-2.5 py-1.5 rounded text-[11px] border flex items-center gap-1.5 min-h-[34px] ${
                wsEnabled
                  ? 'bg-emerald-950/60 border-emerald-600 text-emerald-300'
                  : 'bg-slate-950 border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              {wsEnabled ? 'WS Push: ON' : 'Connect WS'}
            </button>
            <button
              type="button"
              data-testid="poll-endpoints-now-btn"
              onClick={() => void handlePollEndpoints(true)}
              disabled={isPollingEndpoints}
              className="px-3 py-1.5 rounded bg-cyan-950/70 hover:bg-cyan-900 border border-cyan-700 text-cyan-300 font-bold flex items-center gap-1.5 min-h-[34px] disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isPollingEndpoints ? 'animate-spin' : ''}`} />
              Poll Endpoints Now
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-[11px]">
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
            <span className="text-[10px] text-slate-500 uppercase block">Systemic Telemetry Source</span>
            <span className="text-cyan-300 font-semibold truncate block mt-0.5" title={activeTelemetryEndpoint}>
              {activeTelemetryEndpoint}
            </span>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
            <span className="text-[10px] text-slate-500 uppercase block">TEE/TPM Quote Source</span>
            <span className="text-emerald-300 font-semibold truncate block mt-0.5" title={activeAttestationEndpoint}>
              {activeAttestationEndpoint}
            </span>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
            <span className="text-[10px] text-slate-500 uppercase block">SSE / Push Bus Contract</span>
            <span className="text-indigo-300 font-semibold truncate block mt-0.5">
              {OMNI_SENTINEL_ENDPOINTS.sseStreamUrl}
            </span>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
            <span className="text-[10px] text-slate-500 uppercase block">Last Sync &amp; RTT</span>
            <span className="text-slate-200 font-semibold block mt-0.5">
              {lastEndpointSyncUtc.slice(11, 19)} UTC • {endpointLatencyMs} ms
            </span>
          </div>
        </div>
      </div>

      {/* Dedicated Health Summary View Highlighting Immediate Deviations & Anomalies */}
      <div
        data-testid="health-summary-panel"
        className={`rounded-xl border p-5 space-y-3 font-mono ${
          healthAnomalies.some((a) => a.severity === 'CRITICAL')
            ? 'bg-rose-950/25 border-rose-700/80'
            : healthAnomalies.length > 0
            ? 'bg-amber-950/20 border-amber-700/70'
            : 'bg-emerald-950/20 border-emerald-700/70'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <HeartPulse
              className={`w-5 h-5 ${
                healthAnomalies.some((a) => a.severity === 'CRITICAL')
                  ? 'text-rose-400'
                  : healthAnomalies.length > 0
                  ? 'text-amber-400'
                  : 'text-emerald-400'
              }`}
            />
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-100">
              Omni-Sentinel Compliance &amp; Telemetry Health Summary
            </h2>
            <StatusBadge
              status={
                healthAnomalies.some((a) => a.severity === 'CRITICAL')
                  ? 'CRITICAL'
                  : healthAnomalies.length > 0
                  ? 'WARNING'
                  : 'VERIFIED'
              }
              text={
                healthAnomalies.length === 0
                  ? 'ALL SUBSYSTEMS NOMINAL'
                  : `${healthAnomalies.length} DEVIATIONS REQUIRING INVESTIGATION`
              }
              size="sm"
            />
          </div>
          <span className="text-[11px] text-slate-400">
            TEE PCR_MATCH: <strong className={teePcrStatus === 'PCR_MATCH=TRUE' ? 'text-emerald-300' : 'text-rose-300'}>{verifiedEnclaveCount}/{enclaveNodes.length} VERIFIED</strong> | WORM SLA: <strong className={loggerStatus === 'SUCCESS' ? 'text-emerald-300' : 'text-rose-300'}>{loggerStatus}</strong>
          </span>
        </div>

        {healthAnomalies.length === 0 ? (
          <div className="text-xs text-emerald-300 flex items-center gap-2 py-1">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            All G-SRI indices, S3 Object Lock WORM schedules, and 7/7 hardware TEE/TPM PCR_MATCH quotes are healthy.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {healthAnomalies.map((anom) => (
              <div
                key={anom.id}
                className={`p-3 rounded-lg border space-y-1 ${
                  anom.severity === 'CRITICAL'
                    ? 'bg-slate-950/90 border-rose-800/80'
                    : 'bg-slate-950/90 border-amber-800/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-100">{anom.subsystem}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      anom.severity === 'CRITICAL'
                        ? 'bg-rose-900 text-rose-100'
                        : 'bg-amber-900 text-amber-100'
                    }`}
                  >
                    {anom.severity}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300">{anom.finding}</p>
                <p className="text-[10px] text-cyan-300">Action: {anom.remediation}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Continuous Automated G-SRI & TEE/TPM PCR_MATCH Alert Engine */}
      <GSRITeeAutomatedAlertMonitor />

      {/* AGI/ASI Containment Risk Metrics Strip */}
      <div
        data-testid="agi-containment-metrics-strip"
        className="grid grid-cols-2 md:grid-cols-5 gap-3 font-mono"
      >
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
          <span className="text-[10px] text-slate-400 uppercase block">Contagion Risk (C-SRI)</span>
          <span className="text-lg font-bold text-amber-300 mt-0.5 block">
            {liveCSri.toFixed(3)}
          </span>
          <span className="text-[10px] text-slate-500">Gate ≤ 0.800 • S_sys {liveSSys.toFixed(3)}</span>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
          <span className="text-[10px] text-slate-400 uppercase block">EAIP Delegation Depth</span>
          <span className="text-lg font-bold text-cyan-300 mt-0.5 block">Depth 4 / 5</span>
          <span className="text-[10px] text-slate-500">OPA Max Spawning Ceiling</span>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
          <span className="text-[10px] text-slate-400 uppercase block">Cognitive Drift (Δ_drift)</span>
          <span className="text-lg font-bold text-rose-300 mt-0.5 block">{liveDeltaDrift.toFixed(3)}</span>
          <span className="text-[10px] text-slate-500">StaR-MoE H = 3.412 nats</span>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
          <span className="text-[10px] text-slate-400 uppercase block">Cgroup SCRAM Latency</span>
          <span className="text-lg font-bold text-emerald-300 mt-0.5 block">31.4 ms</span>
          <span className="text-[10px] text-slate-500">Hardware Target ≤ 48 ms</span>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
          <span className="text-[10px] text-slate-400 uppercase block">p(doom)_kernel 2026</span>
          <span className="text-lg font-bold text-cyan-300 mt-0.5 block">
            {livePDoom2026.toFixed(4)}%
          </span>
          <span className="text-[10px] text-slate-500">SCRAM Gate 0.0500%</span>
        </div>
      </div>

      {/* Main Grid: G-SRI Telemetry & pqc_worm_logger Status */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Col: G-SRI Index & Threshold Surveillance (7 cols) */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col space-y-5">
          <div className="flex justify-between items-center flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-400" />
              <h2 className="text-xs font-mono font-bold text-cyan-400 uppercase">
                Global Systemic Risk Index (G-SRI) Telemetry
              </h2>
            </div>
            <span
              className={`text-xs font-mono px-2 py-0.5 rounded font-bold ${
                currentGSRI >= criticalThreshold
                  ? 'bg-red-950 text-red-400 border border-red-800'
                  : currentGSRI >= warningThreshold
                  ? 'bg-amber-950 text-amber-400 border border-amber-800'
                  : 'bg-emerald-950 text-emerald-400 border border-emerald-800'
              }`}
            >
              {currentGSRI >= criticalThreshold
                ? 'CRITICAL BREACH'
                : currentGSRI >= warningThreshold
                ? 'WARNING ELEVATED'
                : 'NOMINAL STABLE'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3 font-mono text-center">
            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-[10px] text-slate-500 uppercase block mb-1">Current G-SRI</span>
              <span
                className={`text-2xl font-bold ${
                  currentGSRI >= criticalThreshold
                    ? 'text-red-400'
                    : currentGSRI >= warningThreshold
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                }`}
              >
                {currentGSRI.toFixed(3)}
              </span>
              <span className="text-[10px] text-slate-500 block mt-0.5">Scale: 0.0 - 1.0</span>
            </div>

            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-[10px] text-slate-500 uppercase block mb-1">Warning Gate</span>
              <span className="text-2xl font-bold text-amber-400">{warningThreshold.toFixed(2)}</span>
              <span className="text-[10px] text-slate-500 block mt-0.5">Elevated Supervision</span>
            </div>

            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-[10px] text-slate-500 uppercase block mb-1">Critical Gate</span>
              <span className="text-2xl font-bold text-red-400">{criticalThreshold.toFixed(2)}</span>
              <span className="text-[10px] text-slate-500 block mt-0.5">Tier 1 Kill-Switch</span>
            </div>
          </div>

          <div className="bg-slate-950 p-4 rounded-lg border border-slate-800">
            <div className="text-[11px] font-mono text-slate-400 mb-2 flex justify-between items-center">
              <span>G-SRI 60-Minute Trajectory vs Governance Thresholds</span>
              <span className="text-cyan-400 font-bold">Latest: {currentGSRI.toFixed(3)}</span>
            </div>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="gsriGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="5%"
                        stopColor={currentGSRI >= criticalThreshold ? '#ef4444' : '#06b6d4'}
                        stopOpacity={0.4}
                      />
                      <stop
                        offset="95%"
                        stopColor={currentGSRI >= criticalThreshold ? '#ef4444' : '#06b6d4'}
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 10 }} />
                  <YAxis domain={[0, 1.0]} stroke="#64748b" tick={{ fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      fontSize: '11px',
                      fontFamily: 'monospace',
                    }}
                  />
                  <ReferenceLine
                    y={criticalThreshold}
                    stroke="#ef4444"
                    strokeDasharray="3 3"
                    label={{ value: `CRITICAL (${criticalThreshold.toFixed(2)})`, fill: '#ef4444', fontSize: 10 }}
                  />
                  <ReferenceLine
                    y={warningThreshold}
                    stroke="#f59e0b"
                    strokeDasharray="3 3"
                    label={{ value: `WARN (${warningThreshold.toFixed(2)})`, fill: '#f59e0b', fontSize: 10 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="gsri"
                    stroke={currentGSRI >= criticalThreshold ? '#ef4444' : '#06b6d4'}
                    fillOpacity={1}
                    fill="url(#gsriGrad)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 space-y-3 font-mono text-xs">
            <div className="flex justify-between items-center text-slate-400 flex-wrap gap-2">
              <span className="flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-cyan-400" /> Calibrate Threshold Gates
              </span>
              <div className="flex gap-1.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => {
                    setWarningThreshold(0.4);
                    setCriticalThreshold(0.65);
                  }}
                  className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 hover:border-cyan-500 text-cyan-300"
                >
                  Canonical (0.40/0.65)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWarningThreshold(0.75);
                    setCriticalThreshold(0.85);
                  }}
                  className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 hover:border-amber-500 text-amber-300"
                >
                  Relaxed (0.75/0.85)
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-slate-400 text-[11px] mb-1">
                  <span>Warning Threshold</span>
                  <span className="text-amber-400 font-bold">{warningThreshold.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0.30"
                  max="0.80"
                  step="0.01"
                  value={warningThreshold}
                  onChange={(e) => setWarningThreshold(parseFloat(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-400 text-[11px] mb-1">
                  <span>Critical Threshold</span>
                  <span className="text-red-400 font-bold">{criticalThreshold.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0.55"
                  max="0.95"
                  step="0.01"
                  value={criticalThreshold}
                  onChange={(e) => setCriticalThreshold(parseFloat(e.target.value))}
                  className="w-full accent-red-400 cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Col: pqc_worm_logger.py Execution Surveillance (5 cols) */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col space-y-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-cyan-400" />
              <h2 className="text-xs font-mono font-bold text-cyan-400 uppercase">
                pqc_worm_logger.py &amp; AWS S3 WORM Lock
              </h2>
            </div>
            <span
              className={`text-xs font-mono px-2 py-0.5 rounded font-bold ${
                loggerStatus === 'SUCCESS'
                  ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                  : 'bg-red-950 text-red-400 border border-red-800 animate-pulse'
              }`}
            >
              {loggerStatus === 'SUCCESS'
                ? 'ON SCHEDULE'
                : loggerStatus === 'OVERDUE'
                ? 'SLA OVERDUE'
                : 'COMMIT FAILED'}
            </span>
          </div>

          <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 space-y-2.5 font-mono text-xs">
            <div className="flex justify-between py-1 border-b border-slate-800">
              <span className="text-slate-500">Target S3 Bucket</span>
              <span className="text-cyan-400 font-bold truncate max-w-[180px]">{s3Bucket}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800">
              <span className="text-slate-500">Object Lock Mode</span>
              <span className="text-emerald-400 font-bold">COMPLIANCE (10 Years)</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800">
              <span className="text-slate-500">Legal Hold Status</span>
              <span className="text-emerald-400 font-bold">ON (ACTIVE)</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800">
              <span className="text-slate-500">Last Batch ID</span>
              <span className="text-slate-300 font-bold truncate max-w-[175px]">{lastBatchId}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800">
              <span className="text-slate-500">Last Commit UTC</span>
              <span className="text-slate-300 truncate max-w-[175px]">{lastCommitTime}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800">
              <span className="text-slate-500">Elapsed vs SLA</span>
              <span className={`font-bold ${elapsedMinutes > 30 ? 'text-red-400' : 'text-emerald-400'}`}>
                {elapsedMinutes}m / 30m SLA
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">TEE/TPM Invariant</span>
              <span
                className={`font-bold ${
                  teePcrStatus === 'PCR_MATCH=TRUE' ? 'text-emerald-400' : 'text-red-400 animate-pulse'
                }`}
              >
                {teePcrStatus} ({verifiedEnclaveCount}/{enclaveNodes.length})
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={runOnDemandCommit}
            disabled={isCommitting}
            className="w-full bg-cyan-950/70 hover:bg-cyan-900 text-cyan-300 border border-cyan-700 py-2.5 rounded-lg text-xs font-mono transition-colors flex items-center justify-center gap-2 disabled:opacity-50 min-h-[42px]"
          >
            {isCommitting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {isCommitting ? 'COMMITTING TO S3 OBJECT LOCK...' : 'EXECUTE ON-DEMAND WORM COMMIT'}
          </button>

          <div className="bg-slate-950 p-3.5 rounded-lg border border-slate-800 space-y-2 font-mono text-xs">
            <span className="text-[10px] text-slate-500 uppercase block font-bold">
              Operator Simulation Controls (Test Critical Alert Conditions)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={simulatePQCFailure}
                className="p-2 bg-amber-950/40 hover:bg-amber-900/50 text-amber-300 border border-amber-800/60 rounded text-[10px] transition-colors flex items-center justify-center gap-1 min-h-[38px]"
              >
                <XCircle className="w-3.5 h-3.5 shrink-0" />
                COND 1: WORM S3 FAIL
              </button>

              <button
                type="button"
                onClick={simulateTEEPCRMismatch}
                className="p-2 bg-rose-950/40 hover:bg-rose-900/50 text-rose-300 border border-rose-800/60 rounded text-[10px] transition-colors flex items-center justify-center gap-1 min-h-[38px]"
              >
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                COND 2: PCR_MATCH!=TRUE
              </button>

              <button
                type="button"
                onClick={simulateGSRIBreach}
                className="p-2 bg-red-950/40 hover:bg-red-900/50 text-red-300 border border-red-800/60 rounded text-[10px] transition-colors flex items-center justify-center gap-1 min-h-[38px]"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                SIMULATE G-SRI BREACH
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Real-Time TEE / TPM Per-Node PCR_MATCH Status Table */}
      <div
        data-testid="tee-pcr-node-matrix"
        className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3 font-mono"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-cyan-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
              Real-Time TEE / TPM Hardware Attestation Matrix (PCR_MATCH Surveillance)
            </h2>
          </div>
          <StatusBadge
            status={teePcrStatus === 'PCR_MATCH=TRUE' ? 'VERIFIED' : 'CRITICAL'}
            text={`${verifiedEnclaveCount}/${enclaveNodes.length} ENCLAVES PCR_MATCH=TRUE`}
            size="sm"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px] border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 bg-slate-950">
                <th className="p-2.5">Node ID</th>
                <th className="p-2.5">Enclave / Security Module</th>
                <th className="p-2.5">PCR / RTMR Register</th>
                <th className="p-2.5">Quote Latency</th>
                <th className="p-2.5">Observed Digest Prefix</th>
                <th className="p-2.5 text-right">PCR_MATCH</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {enclaveNodes.map((node) => {
                const isMatch = node.pcr_match === 'TRUE' && node.expected_digest === node.observed_digest;
                return (
                  <tr key={node.node_id} className="hover:bg-slate-950/60">
                    <td className="p-2.5 font-bold text-cyan-300">{node.node_id}</td>
                    <td className="p-2.5 text-slate-200">{node.name}</td>
                    <td className="p-2.5 text-slate-400">{node.pcr_register}</td>
                    <td className="p-2.5 text-slate-300">{node.latency_ms.toFixed(2)} ms</td>
                    <td className="p-2.5 text-slate-400">{node.observed_digest.slice(0, 18)}...</td>
                    <td className="p-2.5 text-right">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          isMatch
                            ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                            : 'bg-rose-950 text-rose-300 border-rose-600 animate-pulse'
                        }`}
                      >
                        PCR_MATCH={node.pcr_match}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* WORM Audit Commitment Logs Table */}
      <div
        data-testid="worm-audit-commitment-logs"
        className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3 font-mono"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-cyan-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
              WORM Audit Commitment Logs (pqc_worm_logger.py → {s3Bucket})
            </h2>
          </div>
          <span className="text-[11px] text-slate-400">
            Showing latest {wormCommitLogs.length} immutable Object Lock batches
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px] border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 bg-slate-950">
                <th className="p-2.5">Batch ID</th>
                <th className="p-2.5">Timestamp (UTC)</th>
                <th className="p-2.5">PQC Signature</th>
                <th className="p-2.5">Object Lock / Legal Hold</th>
                <th className="p-2.5">Latency</th>
                <th className="p-2.5 text-right">Commit Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {wormCommitLogs.map((log) => (
                <tr key={log.batchId} className="hover:bg-slate-950/60">
                  <td className="p-2.5 font-bold text-cyan-300">{log.batchId}</td>
                  <td className="p-2.5 text-slate-300">{log.timestampUtc}</td>
                  <td className="p-2.5 text-indigo-300">{log.signatureAlg}</td>
                  <td className="p-2.5 text-slate-300">
                    {log.objectLockMode} • {log.legalHold}
                  </td>
                  <td className="p-2.5 text-slate-300">{log.latencyMs} ms</td>
                  <td className="p-2.5 text-right">
                    <StatusBadge
                      status={
                        log.status === 'COMMITTED_LOCKED'
                          ? 'VERIFIED'
                          : log.status === 'OVERDUE'
                          ? 'WARNING'
                          : 'CRITICAL'
                      }
                      text={log.status}
                      size="sm"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Triggered & Historical Incident Alert Log with CSV / JSON Forensic Export */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-cyan-400" />
            <h2 className="text-xs font-mono font-bold text-cyan-400 uppercase">
              Historical &amp; Live G-SRI / TEE / WORM Incident Log ({alerts.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <button
              type="button"
              data-testid="export-incident-logs-csv"
              onClick={exportIncidentLogsCsv}
              className="px-3 py-1.5 rounded-lg border border-emerald-700/70 bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 font-bold transition-colors flex items-center gap-1.5 min-h-[38px]"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Export Logs CSV
            </button>
            <button
              type="button"
              data-testid="export-incident-logs-json"
              onClick={exportIncidentLogsJson}
              className="px-3 py-1.5 rounded-lg border border-cyan-700/70 bg-cyan-950/40 hover:bg-cyan-900/60 text-cyan-300 font-bold transition-colors flex items-center gap-1.5 min-h-[38px]"
            >
              <FileJson className="w-3.5 h-3.5" />
              Export Logs JSON
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {alerts.map((alt) => (
            <div
              key={alt.alert_id}
              className={`p-4 rounded-lg font-mono text-xs border transition-all ${
                alt.severity === 'CRITICAL'
                  ? 'bg-red-950/30 border-red-800/80 text-red-300'
                  : 'bg-amber-950/30 border-amber-800/80 text-amber-300'
              }`}
            >
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      alt.severity === 'CRITICAL' ? 'bg-red-900 text-white' : 'bg-amber-900 text-white'
                    }`}
                  >
                    {alt.severity}
                  </span>
                  <span className="font-bold text-slate-100">{alt.title}</span>
                </div>
                <span className="text-slate-400 text-[10px]">{alt.timestamp}</span>
              </div>

              <div className="bg-slate-950 p-3 rounded border border-slate-800 text-slate-300 text-[11px] space-y-1 mb-2">
                <div className="text-slate-500">Failure Diagnostics:</div>
                <pre className="overflow-x-auto text-cyan-300">{JSON.stringify(alt.details, null, 2)}</pre>
              </div>

              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pt-1 text-[11px]">
                <span className="text-emerald-400">
                  <strong className="text-slate-400">Remediation:</strong> {alt.recommended_action}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => exportAlertPDF(alt)}
                    className="bg-slate-800 hover:bg-slate-700 text-cyan-300 px-2.5 py-1 rounded border border-slate-700 transition-colors flex items-center gap-1 min-h-[34px]"
                  >
                    <Download className="w-3 h-3" /> DOSSIER PDF
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Enhanced Emerging AGI/ASI Containment Risk Summarizer */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-sm font-mono font-bold text-cyan-400 uppercase flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-cyan-400" />
              ENHANCED EMERGING AGI/ASI CONTAINMENT RISK SUMMARIZER
            </h2>
            <p className="text-xs font-mono text-slate-400 mt-1">
              Tri-part forensic decomposition: Observed Telemetry Indicators, Challenged Policy Invariants, and Emergent AGI/ASI Factors.
            </p>
          </div>
          <span className="text-[10px] font-mono bg-cyan-950/60 border border-cyan-800 text-cyan-300 px-2.5 py-1 rounded">
            {EMERGING_CONTAINMENT_RISKS.length} ACTIVE RISK VECTORS ANALYZED
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {EMERGING_CONTAINMENT_RISKS.map((risk) => (
            <div
              key={risk.id}
              className="bg-slate-950 border border-slate-800 rounded-lg p-4 font-mono text-xs space-y-3"
            >
              <div className="flex justify-between items-start gap-2 border-b border-slate-800 pb-2.5">
                <div>
                  <span className="text-[10px] text-cyan-400 font-bold block">
                    {risk.id} — {risk.domain}
                  </span>
                  <h3 className="text-slate-100 font-bold text-sm mt-0.5">{risk.title}</h3>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                    risk.severity === 'CRITICAL'
                      ? 'bg-red-950 text-red-400 border border-red-800'
                      : 'bg-amber-950 text-amber-400 border border-amber-800'
                  }`}
                >
                  {risk.severity}
                </span>
              </div>

              <div className="space-y-2 text-[11px] leading-relaxed">
                <div className="p-2.5 rounded bg-slate-900/90 border-l-2 border-cyan-500">
                  <span className="text-cyan-400 font-bold uppercase block text-[10px] mb-0.5">
                    1. Observed Indicators &amp; Anomalies
                  </span>
                  <p className="text-slate-300">{risk.observedIndicators}</p>
                </div>
                <div className="p-2.5 rounded bg-slate-900/90 border-l-2 border-amber-500">
                  <span className="text-amber-400 font-bold uppercase block text-[10px] mb-0.5">
                    2. Challenged Containment Policy or Threshold Invariant
                  </span>
                  <p className="text-slate-300">{risk.challengedPolicyOrThreshold}</p>
                </div>
                <div className="p-2.5 rounded bg-slate-900/90 border-l-2 border-purple-500">
                  <span className="text-purple-400 font-bold uppercase block text-[10px] mb-0.5">
                    3. Contributing Factors &amp; Emergent Behaviors
                  </span>
                  <p className="text-slate-300">{risk.contributingFactorsAndBehaviors}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Selected Alert Modal */}
      {selectedAlert && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-2xl w-full p-6 space-y-4 font-mono shadow-2xl">
            <div className="flex justify-between items-start border-b border-slate-800 pb-3">
              <div>
                <span className="text-red-400 font-bold text-xs uppercase block">
                  IMMEDIATE FAILURE DOSSIER
                </span>
                <h3 className="text-sm font-bold text-slate-100">{selectedAlert.title}</h3>
                <span className="text-[10px] text-slate-500">
                  ID: {selectedAlert.alert_id} | {selectedAlert.timestamp}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAlert(null)}
                className="text-slate-400 hover:text-slate-200 min-w-[32px] min-h-[32px]"
              >
                ✕
              </button>
            </div>

            <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 text-xs space-y-2 max-h-72 overflow-y-auto">
              <span className="text-slate-500 text-[10px] uppercase block">
                Failure Diagnostics JSON Payload
              </span>
              <pre className="text-cyan-300 text-[11px]">
                {JSON.stringify(selectedAlert.details, null, 2)}
              </pre>
            </div>

            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 text-xs">
              <span className="text-slate-500 text-[10px] uppercase block mb-1">
                Recommended Containment Action
              </span>
              <p className="text-emerald-400">{selectedAlert.recommended_action}</p>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => exportAlertPDF(selectedAlert)}
                className="bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 px-4 py-2 rounded text-xs transition-colors flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> EXPORT INCIDENT DOSSIER
              </button>
              <button
                type="button"
                onClick={() => setSelectedAlert(null)}
                className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-4 py-2 rounded text-xs transition-colors"
              >
                CLOSE
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
