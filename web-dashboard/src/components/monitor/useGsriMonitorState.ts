import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { telemetry } from '../../data/mockData';
import { useToast } from '../ui/Toast';
import { useGovernance } from '../../context/GovernanceContext';
import { hasRolePermission } from '../../services/rbacTokenService';
import { publishWormTeeVerificationResult } from '../../services/wormTeeVerificationWatcher';
import {
  EndpointConnectionMode,
  OMNI_SENTINEL_ENDPOINTS,
  pollOmniSentinelEndpoints,
} from '../../services/omniSentinelEndpointClient';
import {
  TelemetryConnectionState,
  telemetryService,
} from '../../services/telemetryService';
import type { WebhookTestDeliveryResponse } from '../../services/vardataApiService';
import {
  AlertItem,
  EnclaveAttestationNode,
  GsriChartPoint,
  HealthAnomaly,
  INITIAL_ENCLAVE_NODES,
  INITIAL_HISTORICAL_ALERTS,
  INITIAL_WORM_COMMIT_LOGS,
  WormCommitLogRow,
} from '../analytics/gsri-monitor/types';
import {
  exportIncidentLogsToCsv,
  exportIncidentLogsToJson,
} from '../analytics/gsri-monitor/exportUtils';
import { resolveDataSourceKind } from '../analytics/gsri-monitor/DataSourceBadge';
import { EMAIL_RECIPIENT, S3_BUCKET, SLACK_CHANNEL } from './types';

export function useGsriMonitorState() {
  const { showToast } = useToast();
  const { telemetrySourceMode, userRole } = useGovernance();

  const [warningThreshold, setWarningThreshold] = useState(0.40);
  const [criticalThreshold, setCriticalThreshold] = useState(0.65);

  const [currentGSRI, setCurrentGSRI] = useState(telemetry.g_sri);
  const [audibleEnabled, setAudibleEnabled] = useState(true);
  const [loggerStatus, setLoggerStatus] = useState<'SUCCESS' | 'FAILED' | 'OVERDUE'>('OVERDUE');
  const [enclaveNodes, setEnclaveNodes] = useState<EnclaveAttestationNode[]>(INITIAL_ENCLAVE_NODES);
  const [region4Degraded, setRegion4Degraded] = useState(true);
  const [lastBatchId, setLastBatchId] = useState('BATCH-PQC-20261116181458-0011');
  const [lastCommitTime, setLastCommitTime] = useState('2026-11-16T18:14:58.756921+00:00');
  const [elapsedMinutes, setElapsedMinutes] = useState(13514);
  const [isCommitting, setIsCommitting] = useState(false);
  const [hasSimulatedEvent, setHasSimulatedEvent] = useState(false);

  const [alerts, setAlerts] = useState<AlertItem[]>(INITIAL_HISTORICAL_ALERTS);
  const [selectedAlert, setSelectedAlert] = useState<AlertItem | null>(null);
  const [inspectedWebhookRecord, setInspectedWebhookRecord] =
    useState<WebhookTestDeliveryResponse | null>(null);
  const [hmacDrawerOpen, setHmacDrawerOpen] = useState(false);
  const [wormCommitLogs, setWormCommitLogs] =
    useState<WormCommitLogRow[]>(INITIAL_WORM_COMMIT_LOGS);

  const [chartData, setChartData] = useState<GsriChartPoint[]>([
    { time: '-60m', gsri: 0.24, p_doom: 0.011 },
    { time: '-50m', gsri: 0.29, p_doom: 0.011 },
    { time: '-40m', gsri: 0.34, p_doom: 0.012 },
    { time: '-30m', gsri: 0.42, p_doom: 0.012 },
    { time: '-20m', gsri: 0.51, p_doom: 0.012 },
    { time: '-10m', gsri: 0.58, p_doom: 0.012 },
    { time: 'Now', gsri: telemetry.g_sri, p_doom: telemetry.p_doom_2026 },
  ]);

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

  const dataSourceKind = useMemo(
    () =>
      resolveDataSourceKind(
        telemetrySourceMode === 'MOCK' ? 'LOCAL_BASELINE_FALLBACK' : endpointMode,
        telemetrySourceMode === 'LIVE' && wsState === 'CONNECTED',
        hasSimulatedEvent
      ),
    [telemetrySourceMode, endpointMode, wsState, hasSimulatedEvent]
  );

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
          setHasSimulatedEvent(false);

          const label = res.fetchedAtUtc.slice(11, 19);
          setChartData((prev) => [
            ...prev.slice(-11),
            { time: label, gsri: nextGsri, p_doom: res.telemetry.p_doom_2026 },
          ]);

          if (res.enclaveNodes && res.enclaveNodes.length > 0) {
            setEnclaveNodes(res.enclaveNodes);
            const violated = res.enclaveNodes.filter((n) => n.pcr_match !== 'TRUE');
            const breachSig = `${
              nextGsri >= criticalThreshold ? 'CRIT' : nextGsri >= warningThreshold ? 'WARN' : 'OK'
            }|${violated.map((v) => v.node_id).join(',')}`;
            if (
              (nextGsri >= criticalThreshold || violated.length > 0) &&
              breachSig !== lastBreachAlertSignatureRef.current
            ) {
              lastBreachAlertSignatureRef.current = breachSig;
              const triggeredTitle =
                violated.length > 0
                  ? `Live Endpoint Attestation Alert: PCR_MATCH=FALSE on ${violated
                      .map((v) => v.node_id)
                      .join(', ')}`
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
                  dispatched_channels: [`SLACK (${SLACK_CHANNEL})`, `EMAIL (${EMAIL_RECIPIENT})`],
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
    [criticalThreshold, warningThreshold, showToast]
  );

  useEffect(() => {
    if (telemetrySourceMode === 'MOCK') {
      setEndpointMode('LOCAL_BASELINE_FALLBACK');
      return;
    }
    void handlePollEndpoints(false);
  }, [telemetrySourceMode, handlePollEndpoints]);

  useEffect(() => {
    if (telemetrySourceMode === 'MOCK' || pollIntervalMs <= 0) return;
    const id = window.setInterval(() => {
      void handlePollEndpoints(false);
    }, pollIntervalMs);
    return () => window.clearInterval(id);
  }, [telemetrySourceMode, pollIntervalMs, handlePollEndpoints]);

  useEffect(() => {
    const unsubStatus = telemetryService.subscribeStatus((state) => setWsState(state));
    const unsubData = telemetryService.subscribe((frame) => {
      if (typeof frame.g_sri === 'number') {
        setCurrentGSRI(frame.g_sri);
        setLiveSSys(frame.s_sys);
        if (typeof frame.c_sri === 'number') setLiveCSri(frame.c_sri);
        if (typeof frame.p_doom_2026 === 'number') setLivePDoom2026(frame.p_doom_2026);
        setLiveDeltaDrift(frame.delta_drift);
        setHasSimulatedEvent(false);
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

  const healthAnomalies = useMemo<HealthAnomaly[]>(() => {
    const anomalies: HealthAnomaly[] = [];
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
        finding:
          'region4-vtpm-attestation-plane reporting 503 DEGRADED (148ms); 13% edge nodes pending ZTAI-02 cutover.',
        remediation: 'Complete liboqs constant-time rollout on remaining 13% Region-4 edge pods.',
      });
    }
    if (liveDeltaDrift > 0.045) {
      anomalies.push({
        id: 'ANOM-DRIFT',
        severity: 'WARNING',
        subsystem: 'Cognitive Cosine Drift Gate',
        finding: `Δ_drift = ${liveDeltaDrift.toFixed(3)} exceeds 0.045 rad/hr threshold.`,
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
    liveDeltaDrift,
  ]);

  const speakAlert = useCallback(
    (text: string) => {
      if (audibleEnabled && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.0;
        utterance.pitch = 0.85;
        window.speechSynthesis.speak(utterance);
      }
    },
    [audibleEnabled]
  );

  const simulateGSRIBreach = useCallback(() => {
    const breachValue = 0.89;
    setHasSimulatedEvent(true);
    setCurrentGSRI(breachValue);
    setChartData((prev) => [...prev.slice(1), { time: 'Now', gsri: breachValue, p_doom: 0.19 }]);
    const alert: AlertItem = {
      alert_id: `ALT-GSRI-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toISOString(),
      severity: 'CRITICAL',
      alert_type: 'G_SRI_CRITICAL_THRESHOLD_EXCEEDED',
      title: `Global Systemic Risk Index CRITICAL Breach: ${breachValue} >= ${criticalThreshold.toFixed(2)}`,
      dispatched_channels: [`SLACK (${SLACK_CHANNEL})`, `EMAIL (${EMAIL_RECIPIENT})`],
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
  }, [criticalThreshold, warningThreshold, speakAlert]);

  const simulatePQCFailure = useCallback(() => {
    setHasSimulatedEvent(true);
    setLoggerStatus('FAILED');
    const failedBatch = `BATCH-PQC-${Date.now().toString().slice(-6)}`;
    const alert: AlertItem = {
      alert_id: `ALT-PQC-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toISOString(),
      severity: 'CRITICAL',
      alert_type: 'PQC_WORM_S3_COMMIT_FAILURE',
      title: 'pqc_worm_logger.py Failed to Commit WORM Batch to AWS S3 Object Lock on Schedule',
      dispatched_channels: [`SLACK (${SLACK_CHANNEL})`, `EMAIL (${EMAIL_RECIPIENT})`],
      details: {
        condition_id: 'COND-01-WORM-S3-LOCK',
        component: 'pqc_worm_logger.py',
        target_s3_bucket: S3_BUCKET,
        batch_id: failedBatch,
        failure_reason: 'S3 ObjectLockPutObjectFailed: Bucket compliance lock policy rejection (LegalHold Misconfigured)',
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
          .map((n) => ({ nodeId: n.node_id, enclaveType: n.enclave_type, pcrMatch: 'FALSE', digestParity: false })),
      },
    });
    speakAlert('Critical failure: PQC WORM logger failed to commit immutable audit batch to AWS S3 Object Lock.');
  }, [elapsedMinutes, enclaveNodes, speakAlert, teePcrStatus, verifiedEnclaveCount]);

  const simulateTEEPCRMismatch = useCallback(() => {
    setHasSimulatedEvent(true);
    const nextNodes = enclaveNodes.map((node) =>
      node.node_id === 'TEE-INTEL-02'
        ? { ...node, pcr_match: 'FALSE' as const, observed_digest: '0xDEADBEEF00000000CF91A83210948123BAD0', latency_ms: 4.85 }
        : node
    );
    setEnclaveNodes(nextNodes);
    const alert: AlertItem = {
      alert_id: `ALT-TEE-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toISOString(),
      severity: 'CRITICAL',
      alert_type: 'TEE_TPM_ATTESTATION_PCR_MISMATCH',
      title: 'TEE/TPM Attestation Violation: Node TEE-INTEL-02 Reporting PCR_MATCH=FALSE',
      dispatched_channels: [`SLACK (${SLACK_CHANNEL})`, `EMAIL (${EMAIL_RECIPIENT})`],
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
        latestBatchStatus: loggerStatus === 'FAILED' ? 'FAILED' : loggerStatus === 'SUCCESS' ? 'COMMITTED_LOCKED' : 'OVERDUE',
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
          .map((n) => ({ nodeId: n.node_id, enclaveType: n.enclave_type, pcrMatch: 'FALSE', digestParity: false })),
      },
    });
    speakAlert('Critical hardware security alert: TEE and TPM attestation status deviated from PCR MATCH TRUE.');
  }, [elapsedMinutes, enclaveNodes, lastBatchId, loggerStatus, speakAlert]);

  const resetToNominal = useCallback(() => {
    setHasSimulatedEvent(false);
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
  }, [lastBatchId, showToast]);

  const runOnDemandCommit = useCallback(() => {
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
            .map((n) => ({ nodeId: n.node_id, enclaveType: n.enclave_type, pcrMatch: 'FALSE', digestParity: false })),
        },
      });
      showToast(`Committed WORM audit batch ${newBatch} to S3 Object Lock (COMPLIANCE 10Y).`, {
        title: 'S3 WORM Batch Committed',
        variant: 'SUCCESS',
      });
    }, 600);
  }, [enclaveNodes, showToast, teePcrStatus, verifiedEnclaveCount]);

  const handleExportCsv = useCallback(() => {
    if (!hasRolePermission(userRole, 'export:download')) {
      showToast(`Role ${userRole} lacks 'export:download' permission.`, {
        title: 'Export Restricted',
        variant: 'WARNING',
      });
      return;
    }
    exportIncidentLogsToCsv(alerts);
    showToast(`Exported ${alerts.length} forensic incident records to CSV.`, {
      title: 'Incident CSV Exported',
      variant: 'SUCCESS',
    });
  }, [alerts, showToast, userRole]);

  const handleExportJson = useCallback(() => {
    if (!hasRolePermission(userRole, 'export:download')) {
      showToast(`Role ${userRole} lacks 'export:download' permission.`, {
        title: 'Export Restricted',
        variant: 'WARNING',
      });
      return;
    }
    exportIncidentLogsToJson({
      currentGSRI,
      warningThreshold,
      criticalThreshold,
      loggerStatus,
      lastBatchId,
      lastCommitTime,
      teePcrStatus,
      verifiedEnclaveCount,
      enclaveNodes,
      healthAnomalies,
      alerts,
      dataSourceMode: dataSourceKind,
    });
    showToast(`Exported ${alerts.length} forensic incident records & enclave state to JSON.`, {
      title: 'Incident JSON Exported',
      variant: 'SUCCESS',
    });
  }, [
    alerts,
    criticalThreshold,
    currentGSRI,
    dataSourceKind,
    enclaveNodes,
    healthAnomalies,
    lastBatchId,
    lastCommitTime,
    loggerStatus,
    showToast,
    teePcrStatus,
    userRole,
    verifiedEnclaveCount,
    warningThreshold,
  ]);

  const openInspector = useCallback((record: WebhookTestDeliveryResponse) => {
    setInspectedWebhookRecord(record);
    setHmacDrawerOpen(true);
  }, []);

  return {
    warningThreshold,
    setWarningThreshold,
    criticalThreshold,
    setCriticalThreshold,
    currentGSRI,
    audibleEnabled,
    setAudibleEnabled,
    loggerStatus,
    enclaveNodes,
    lastBatchId,
    lastCommitTime,
    elapsedMinutes,
    isCommitting,
    alerts,
    selectedAlert,
    setSelectedAlert,
    inspectedWebhookRecord,
    hmacDrawerOpen,
    setHmacDrawerOpen,
    wormCommitLogs,
    chartData,
    pollIntervalMs,
    setPollIntervalMs,
    isPollingEndpoints,
    endpointMode,
    wsState,
    wsEnabled,
    setWsEnabled,
    lastEndpointSyncUtc,
    endpointLatencyMs,
    activeTelemetryEndpoint,
    activeAttestationEndpoint,
    liveSSys,
    liveCSri,
    livePDoom2026,
    liveDeltaDrift,
    dataSourceKind,
    teePcrStatus,
    verifiedEnclaveCount,
    healthAnomalies,
    handlePollEndpoints,
    simulateGSRIBreach,
    simulatePQCFailure,
    simulateTEEPCRMismatch,
    resetToNominal,
    runOnDemandCommit,
    handleExportCsv,
    handleExportJson,
    openInspector,
  };
}
