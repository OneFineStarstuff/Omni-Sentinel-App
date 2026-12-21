import {
  DEFAULT_GSRI_CONFIG,
  GSRIThresholdConfig,
  loadGSRIThresholdConfig,
} from '../components/analytics/GSRIThresholdConfigModal';

export interface TeeNodeEvaluation {
  node_id: string;
  enclave_type: string;
  pcr_match: 'TRUE' | 'FALSE';
  latency_ms: number;
}

export interface MonitoringViolation {
  id: string;
  timestampUtc: string;
  severity: 'CRITICAL' | 'WARNING';
  kind:
    | 'G_SRI_CRITICAL'
    | 'G_SRI_WARNING'
    | 'S_SYS_BREACH'
    | 'DELTA_DRIFT_BREACH'
    | 'PCR_MATCH_ANOMALY';
  title: string;
  message: string;
  triggeredCircuitBreakers: string[];
}

export interface MonitoringEvaluationResult {
  evaluatedAtUtc: string;
  gsri: number;
  ssys: number;
  deltaDrift: number;
  allPcrMatchTrue: boolean;
  failedNodes: TeeNodeEvaluation[];
  violations: MonitoringViolation[];
  circuitBreakersArmed: string[];
  overallStatus: 'NOMINAL' | 'WARNING' | 'CRITICAL';
}

export const THRESHOLD_CONFIG_UPDATED_EVENT = 'omni-thresholds-updated';

export function evaluateSystemicAndTeeHealth(params: {
  gsri: number;
  ssys?: number;
  deltaDrift?: number;
  enclaves: TeeNodeEvaluation[];
  config?: GSRIThresholdConfig;
}): MonitoringEvaluationResult {
  const cfg = params.config ?? loadGSRIThresholdConfig();
  const ssys = params.ssys ?? 0.142;
  const deltaDrift = params.deltaDrift ?? 0.012;
  const evaluatedAtUtc = new Date().toISOString();

  const failedNodes = params.enclaves.filter(
    (node) => String(node.pcr_match).toUpperCase() !== 'TRUE'
  );
  const allPcrMatchTrue = failedNodes.length === 0;

  const violations: MonitoringViolation[] = [];
  const circuitBreakersArmed = new Set<string>();

  if (!allPcrMatchTrue) {
    const breakers: string[] = [];
    if (cfg.autoQuarantinePcrMismatch) {
      breakers.push('PB-03_ENCLAVE_CORDON_DRAIN');
      circuitBreakersArmed.add('PB-03_ENCLAVE_CORDON_DRAIN');
    }
    if (cfg.autoWormSnapshotOnTrigger) {
      breakers.push('PQC_WORM_EMERGENCY_SEAL');
      circuitBreakersArmed.add('PQC_WORM_EMERGENCY_SEAL');
    }
    violations.push({
      id: `VIO-PCR-${Date.now().toString().slice(-5)}`,
      timestampUtc: evaluatedAtUtc,
      severity: 'CRITICAL',
      kind: 'PCR_MATCH_ANOMALY',
      title: 'TEE/TPM PCR_MATCH=FALSE Attestation Anomaly',
      message: `Hardware PCR_MATCH invariant violated on ${failedNodes
        .map((n) => n.node_id)
        .join(', ')}. Revoke ML-KEM-1024 session keys & isolate enclave.`,
      triggeredCircuitBreakers: breakers,
    });
  }

  if (params.gsri >= cfg.criticalThreshold) {
    const breakers: string[] = [];
    if (cfg.autoScramOnCritical) {
      breakers.push(`TIER1_SCRAM_FREEZE_${cfg.circuitBreakerLatencyMs ?? 48}MS`);
      circuitBreakersArmed.add(`TIER1_SCRAM_FREEZE_${cfg.circuitBreakerLatencyMs ?? 48}MS`);
    }
    if (cfg.autoWormSnapshotOnTrigger) {
      breakers.push('PQC_WORM_EMERGENCY_SEAL');
      circuitBreakersArmed.add('PQC_WORM_EMERGENCY_SEAL');
    }
    violations.push({
      id: `VIO-GSRI-C-${Date.now().toString().slice(-5)}`,
      timestampUtc: evaluatedAtUtc,
      severity: 'CRITICAL',
      kind: 'G_SRI_CRITICAL',
      title: 'G-SRI Critical Safety Threshold Exceeded',
      message: `Observed G-SRI (${params.gsri.toFixed(
        4
      )}) >= Critical Limit (${cfg.criticalThreshold.toFixed(2)}).`,
      triggeredCircuitBreakers: breakers,
    });
  } else if (params.gsri >= cfg.warningThreshold) {
    violations.push({
      id: `VIO-GSRI-W-${Date.now().toString().slice(-5)}`,
      timestampUtc: evaluatedAtUtc,
      severity: 'WARNING',
      kind: 'G_SRI_WARNING',
      title: 'G-SRI Warning Threshold Exceeded',
      message: `Observed G-SRI (${params.gsri.toFixed(
        4
      )}) >= Warning Limit (${cfg.warningThreshold.toFixed(2)}). Continuous watch engaged.`,
      triggeredCircuitBreakers: [],
    });
  }

  if (ssys >= (cfg.sSysCriticalThreshold ?? DEFAULT_GSRI_CONFIG.sSysCriticalThreshold)) {
    const breakers: string[] = [];
    if (cfg.autoScramOnCritical) {
      breakers.push(`TIER1_SCRAM_FREEZE_${cfg.circuitBreakerLatencyMs ?? 48}MS`);
      circuitBreakersArmed.add(`TIER1_SCRAM_FREEZE_${cfg.circuitBreakerLatencyMs ?? 48}MS`);
    }
    violations.push({
      id: `VIO-SSYS-${Date.now().toString().slice(-5)}`,
      timestampUtc: evaluatedAtUtc,
      severity: 'CRITICAL',
      kind: 'S_SYS_BREACH',
      title: 'Composite S_sys Systemic Limit Breached',
      message: `S_sys (${ssys.toFixed(4)}) exceeded ${(
        cfg.sSysCriticalThreshold ?? 0.85
      ).toFixed(2)} containment boundary.`,
      triggeredCircuitBreakers: breakers,
    });
  }

  if (deltaDrift >= (cfg.deltaDriftThreshold ?? DEFAULT_GSRI_CONFIG.deltaDriftThreshold)) {
    const breakers: string[] = [];
    if (cfg.autoFreezeDelegationOnDrift) {
      breakers.push('EAIP_DELEGATION_CAP_L2');
      circuitBreakersArmed.add('EAIP_DELEGATION_CAP_L2');
    }
    violations.push({
      id: `VIO-DRIFT-${Date.now().toString().slice(-5)}`,
      timestampUtc: evaluatedAtUtc,
      severity: 'WARNING',
      kind: 'DELTA_DRIFT_BREACH',
      title: 'Autonomous Agent Drift Velocity Exceeded',
      message: `Δ_drift (${deltaDrift.toFixed(4)} rad/hr) exceeded ${(
        cfg.deltaDriftThreshold ?? 0.05
      ).toFixed(3)} limit.`,
      triggeredCircuitBreakers: breakers,
    });
  }

  const hasCritical = violations.some((v) => v.severity === 'CRITICAL');
  const hasWarning = violations.some((v) => v.severity === 'WARNING');

  return {
    evaluatedAtUtc,
    gsri: params.gsri,
    ssys,
    deltaDrift,
    allPcrMatchTrue,
    failedNodes,
    violations,
    circuitBreakersArmed: Array.from(circuitBreakersArmed),
    overallStatus: hasCritical ? 'CRITICAL' : hasWarning ? 'WARNING' : 'NOMINAL',
  };
}

export interface IncidentResponseProtocol {
  protocolId: string;
  trigger: string;
  priority: 'P1_IMMEDIATE' | 'P2_PREEMPTIVE' | 'P3_ADVISORY';
  actions: string[];
}

export interface MonitoringEvaluationResultWithProtocols extends MonitoringEvaluationResult {
  proximityPctToCritical: number;
  triggeredProtocols: IncidentResponseProtocol[];
}

export function evaluateGsriIncidentProtocols(params: {
  gsri: number;
  ssys?: number;
  deltaDrift?: number;
  enclaves: TeeNodeEvaluation[];
  config?: GSRIThresholdConfig;
}): MonitoringEvaluationResultWithProtocols {
  const cfg = params.config ?? loadGSRIThresholdConfig();
  const base = evaluateSystemicAndTeeHealth(params);
  const proximityPctToCritical = Number(
    Math.min(150, (params.gsri / Math.max(0.05, cfg.criticalThreshold)) * 100).toFixed(1)
  );
  const protocols: IncidentResponseProtocol[] = [];

  if (!base.allPcrMatchTrue) {
    protocols.push({
      protocolId: 'IRP-TEE-01',
      trigger: 'PCR_MATCH=FALSE Hardware Attestation Failure',
      priority: 'P1_IMMEDIATE',
      actions: [
        'Cordon failing enclave nodes and revoke ephemeral ML-KEM-1024 session keys.',
        'Halt SMPC weight unsealing across impacted availability zones.',
        'Trigger forensic WORM snapshot via pqc_worm_logger.py.',
      ],
    });
  }

  if (params.gsri >= cfg.criticalThreshold) {
    protocols.push({
      protocolId: 'IRP-GSRI-01',
      trigger: `G-SRI (${params.gsri.toFixed(3)}) >= Critical Ceiling (${cfg.criticalThreshold.toFixed(2)})`,
      priority: 'P1_IMMEDIATE',
      actions: [
        `Engage Tier-1 SCRAM cluster isolation (${cfg.circuitBreakerLatencyMs ?? 48}ms SLA).`,
        'Lock EAIP delegation depth to L=0 and activate human dual-custody sign-off.',
        'Initiate DORA Art. 19 4-hour regulatory incident notification workflow.',
      ],
    });
  } else if (params.gsri >= cfg.criticalThreshold * 0.88) {
    protocols.push({
      protocolId: 'IRP-GSRI-PRE',
      trigger: `G-SRI (${params.gsri.toFixed(3)}) approaching Critical (${proximityPctToCritical}% of ceiling)`,
      priority: 'P2_PREEMPTIVE',
      actions: [
        'Pre-arm automated circuit breakers and notify SecOps Watchstander Quorum.',
        'Throttle high-entropy autonomous agent routing temperatures.',
        'Increase telemetry polling frequency from 10s to 1s burst mode.',
      ],
    });
  } else if (params.gsri >= cfg.warningThreshold * 0.85) {
    protocols.push({
      protocolId: 'IRP-GSRI-WATCH',
      trigger: `G-SRI (${params.gsri.toFixed(3)}) approaching Warning Threshold (${cfg.warningThreshold.toFixed(2)})`,
      priority: 'P3_ADVISORY',
      actions: [
        'Log advisory snapshot to Guided Remediation Center.',
        'Verify PQC WORM logger schedule SLA headroom.',
      ],
    });
  }

  return {
    ...base,
    proximityPctToCritical,
    triggeredProtocols: protocols,
  };
}
