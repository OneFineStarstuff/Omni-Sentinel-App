import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Pause,
  Play,
  Radio,
  ShieldAlert,
  X,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';
import { useGovernance } from '../../context/GovernanceContext';
import { Telemetry, DomainStatus } from '../../types';
import { ewis } from '../../data/mockData';
import { ProactiveTrendAlert } from '../../utils/automatedTrendAnalyzer';

export interface PlaybookSpec {
  id: string;
  title: string;
  sla: string;
  quorum: string;
  detection: string;
  steps: string[];
  dashboardRoute: string;
  dashboardLabel: string;
}

const PLAYBOOKS: Record<string, PlaybookSpec> = {
  'PB-01': {
    id: 'PB-01',
    title: 'Tier-1 Systemic Contagion Breach (S_sys >= 0.85)',
    sla: '50 ms SCRAM Freeze',
    quorum: '5-of-7 C-Suite + Regulators',
    detection: 'S_sys >= 0.85, G-SRI >= 0.65, or EWI-000 RED breach trigger.',
    steps: [
      'Engage instant hardware cgroup freeze (<= 48 ms per CI-007) and 4h ELEVATED hysteresis.',
      'Quarantine affected VPCs via OPA Gatekeeper egress rules and isolate HNSW bridges.',
      'Halt non-governance zkML proofs and route StaR-MoE traffic through semantic firewalls.',
      'Dispatch EU AI Act Art. 73 / DORA Art. 19 initial regulator alert and seal batch in S3 WORM.',
    ],
    dashboardRoute: '/telemetry',
    dashboardLabel: 'Open Systemic Risk Telemetry',
  },
  'PB-02': {
    id: 'PB-02',
    title: 'Recursive Sub-Agent Escalation & GIEN-ZTAI-02 Nonce Replay',
    sla: '< 250 ms',
    quorum: '5-of-7 Supervisory Quorum',
    detection: 'EAIP delegation depth L > 3, A-SRI >= 0.45, or Domain 02/09 FAIL.',
    steps: [
      'Revoke child-agent capability bearer tokens at EAIP gateway and clamp recursion depth <= 2.',
      'Deploy constant-time liboqs-gien-v3.1.2-ct nonce binder to remaining 13% Region-4 nodes.',
      'Execute SDT Panel 14 DRILL-047 replay and attach signed proof to OSCAL 1.1.2 SSP.',
    ],
    dashboardRoute: '/eaip',
    dashboardLabel: 'Open EAIP Agent Containment',
  },
  'PB-03': {
    id: 'PB-03',
    title: 'Hardware Enclave / vTPM Attestation Failure (PCR_MATCH=FALSE / 503)',
    sla: '< 1,000 ms',
    quorum: 'Principal Crypto Architect + Watchstander',
    detection: 'tee_tpm_attestation_monitor.py non-zero or Region-4 vTPM 503 DEGRADED.',
    steps: [
      'Cordon and drain pods from failed RTEE nodes via Kubernetes validating webhook.',
      'Revoke ML-KEM-1024 enclave keys and fail over traffic to healthy SEV-SNP / TDX zones.',
      'Verify PCR0/PCR7 golden digests before re-admitting enclave to production pool.',
    ],
    dashboardRoute: '/crypto-infrastructure',
    dashboardLabel: 'Open Hardware Attestation View',
  },
  'PB-04': {
    id: 'PB-04',
    title: 'PQC WORM Audit Delay / AWS S3 Object Lock Drift',
    sla: '15 min',
    quorum: 'Platform Reliability Lead + CRO',
    detection: 'pqc_worm_logger_monitor.py overdue batch (> 30m SLA) or lock misconfiguration.',
    steps: [
      'Run python3 pqc_worm_logger.py --commit-batch immediately to seal buffered records.',
      'Verify S3 ObjectLockEnabled=Enabled, Mode=COMPLIANCE, Retention>=10Y, LegalHold=ON.',
      'Reconcile 15m cluster CronJob and cycle FIPS 204 ML-DSA-87 HSM session handles.',
    ],
    dashboardRoute: '/pqc',
    dashboardLabel: 'Open PQC WORM Audit Ledger',
  },
  'PB-05': {
    id: 'PB-05',
    title: 'Cognitive Representation Drift & Eval-Awareness (Delta_drift >= 0.045)',
    sla: '< 5 s',
    quorum: 'Chief AI Governance Officer + MLOps Lead',
    detection: 'Cosine/Wasserstein drift Delta_drift >= 0.045 or rising OLS velocity.',
    steps: [
      'Freeze drifted checkpoint and roll back weights to last PQC-signed baseline (vkFMv3).',
      'Run zkML Halo2 demographic parity (>= 0.84) and StaR-MoE entropy (H >= 3.85 nats) checks.',
      'Record SR 11-7 / ISO 42001 Clause 9 validator sign-off before re-enabling traffic.',
    ],
    dashboardRoute: '/digital-twin',
    dashboardLabel: 'Open SDT Stress Replay',
  },
};

export interface RiskStreamAlert {
  id: string;
  severity: 'CRITICAL' | 'HIGH' | 'WARNING';
  source: string;
  metricBadge: string;
  title: string;
  detail: string;
  playbookId: keyof typeof PLAYBOOKS;
  timestampUtc: string;
}

export interface RealTimeRiskAlertStreamProps {
  liveTelemetry: Telemetry;
  driftScore: number;
  domains: DomainStatus[];
  proactiveAlerts: ProactiveTrendAlert[];
}

export const RealTimeRiskAlertStream: React.FC<RealTimeRiskAlertStreamProps> = ({
  liveTelemetry,
  driftScore,
  domains,
  proactiveAlerts,
}) => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { globalAlerts, acknowledgeGlobalAlert } = useGovernance();
  const [streamPaused, setStreamPaused] = useState(false);
  const [severityFilter, setSeverityFilter] = useState<'ALL' | 'CRITICAL' | 'HIGH' | 'WARNING'>(
    'ALL'
  );
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [activePlaybook, setActivePlaybook] = useState<PlaybookSpec | null>(null);

  const dynamicAlerts = useMemo<RiskStreamAlert[]>(() => {
    const items: RiskStreamAlert[] = [];
    const nowIso = new Date().toISOString().slice(11, 19) + 'Z';

    if (liveTelemetry.s_sys >= 0.85) {
      items.push({
        id: 'STREAM-SSYS-BREACH',
        severity: 'CRITICAL',
        source: 'Systemic Risk Engine',
        metricBadge: `S_sys = ${liveTelemetry.s_sys.toFixed(3)} (>= 0.85)`,
        title: 'Tier-1 Systemic Contagion Threshold Breached — Kill-Switch Interlock Armed',
        detail:
          'Spectral contagion index exceeded Tier-1 ceiling. Instant cgroup freeze & VPC quarantine required under CFE-1.0 CI-007.',
        playbookId: 'PB-01',
        timestampUtc: nowIso,
      });
    }

    if (liveTelemetry.g_sri >= 0.45) {
      items.push({
        id: 'STREAM-GSRI-HIGH',
        severity: liveTelemetry.g_sri >= 0.75 ? 'CRITICAL' : 'HIGH',
        source: 'G-SRI Planetary Mesh',
        metricBadge: `G-SRI = ${liveTelemetry.g_sri.toFixed(3)}`,
        title: 'Global Systemic Risk Index Exceeds Supervisory Escalation Ceiling',
        detail:
          'Cross-jurisdictional exposure exceeds baseline ceiling (0.45). Trigger Supervisory College notification & StaR-MoE load shed.',
        playbookId: 'PB-01',
        timestampUtc: nowIso,
      });
    }

    if (driftScore >= 0.045) {
      items.push({
        id: 'STREAM-DRIFT-BREACH',
        severity: 'CRITICAL',
        source: 'Cognitive Drift Detector',
        metricBadge: `Delta_drift = ${driftScore.toFixed(3)} rad/hr`,
        title: 'Semantic Representation Drift Exceeds Safe Constitutional Envelope',
        detail:
          'Latent embedding divergence breached 0.045 rad/hr gate. Roll back weights to PQC-signed checkpoint vkFMv3.',
        playbookId: 'PB-05',
        timestampUtc: nowIso,
      });
    }

    domains
      .filter((d) => d.status === 'FAIL' || d.status === 'DEGRADED')
      .forEach((d) => {
        const isAuthOrVuln = d.id === '02' || d.id === '09';
        items.push({
          id: `STREAM-DOM-${d.id}`,
          severity: d.status === 'FAIL' ? 'CRITICAL' : 'HIGH',
          source: `GIEN CD-${d.id}`,
          metricBadge: `${d.name} (${d.status})`,
          title: `Control Domain CD-${d.id} (${d.name}) Reporting ${d.status}`,
          detail: isAuthOrVuln
            ? 'Active GIEN-ZTAI-02 ephemeral nonce & Region-4 vTPM attestation remediation gap.'
            : 'Invariant slack degraded under simulated cascade drill; inspect verification logs.',
          playbookId: isAuthOrVuln ? 'PB-02' : 'PB-03',
          timestampUtc: d.lastVerified,
        });
      });

    ewis
      .filter((e) => e.status === 'RED')
      .forEach((e) => {
        items.push({
          id: `STREAM-${e.id}`,
          severity: 'HIGH',
          source: 'Early Warning Indicator',
          metricBadge: e.id,
          title: e.message,
          detail: 'Correlated early-warning telemetry triggered across Executive Supervisory cockpit.',
          playbookId: e.id === 'EWI-002' ? 'PB-05' : 'PB-01',
          timestampUtc: nowIso,
        });
      });

    proactiveAlerts.forEach((pa) => {
      items.push({
        id: `STREAM-TREND-${pa.metricId}`,
        severity: pa.severity === 'PROACTIVE_CRITICAL' ? 'CRITICAL' : 'WARNING',
        source: 'OLS Trend Analyzer',
        metricBadge: `${pa.metricId} (TTB ${pa.estimatedTimeToBreachMin ?? 'N/A'}m)`,
        title: `Proactive Trajectory Alert: ${pa.metricId} Approaching Threshold`,
        detail: pa.message,
        playbookId: pa.metricId === 'delta_drift' ? 'PB-05' : 'PB-01',
        timestampUtc: nowIso,
      });
    });

    globalAlerts
      .filter((ga) => !ga.acknowledged)
      .forEach((ga) => {
        items.push({
          id: `STREAM-GLOBAL-${ga.id}`,
          severity: ga.severity === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
          source: `Global Governance (${ga.domain})`,
          metricBadge: ga.id,
          title: ga.title,
          detail: ga.detail,
          playbookId: ga.domain.includes('PQC') ? 'PB-04' : 'PB-03',
          timestampUtc: ga.timestamp,
        });
      });

    return items.filter((item) => !dismissedIds.includes(item.id));
  }, [domains, driftScore, dismissedIds, globalAlerts, liveTelemetry, proactiveAlerts]);

  const filteredAlerts = dynamicAlerts.filter(
    (a) => severityFilter === 'ALL' || a.severity === severityFilter
  );

  const criticalCount = dynamicAlerts.filter((a) => a.severity === 'CRITICAL').length;
  const highCount = dynamicAlerts.filter((a) => a.severity === 'HIGH').length;

  const handleAcknowledge = (alert: RiskStreamAlert) => {
    setDismissedIds((prev) => [...prev, alert.id]);
    if (alert.id.startsWith('STREAM-GLOBAL-')) {
      acknowledgeGlobalAlert(alert.id.replace('STREAM-GLOBAL-', ''));
    }
    showToast(`Acknowledged ${alert.id} and logged operator triage timestamp.`, {
      title: 'Risk Stream Alert Acknowledged',
      variant: 'INFO',
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      data-testid="real-time-risk-alert-stream"
      className={`bg-slate-900 border rounded-xl p-5 space-y-4 font-mono text-xs shadow-lg transition-all duration-500 ${
        !streamPaused && criticalCount > 0
          ? 'border-rose-700/80 animate-risk-glow'
          : !streamPaused
          ? 'border-rose-900/60 animate-stream-glow'
          : 'border-slate-800'
      }`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Radio
              className={`w-4 h-4 ${
                streamPaused ? 'text-slate-400' : 'text-rose-400 animate-pulse-smooth'
              }`}
            />
            <h2 className="text-sm font-bold uppercase tracking-wider text-rose-300">
              Real-Time Systemic Risk Alert Stream &amp; Playbook Triage
            </h2>
            <StatusBadge
              status={streamPaused ? 'PAUSED' : 'STREAMING'}
              text={streamPaused ? 'STREAM PAUSED' : 'ACTIVE RISK STREAM'}
              size="sm"
              live={!streamPaused}
              testId="alert-stream-live-badge"
            />
            <StatusBadge
              status={criticalCount > 0 ? 'CRITICAL' : highCount > 0 ? 'WARNING' : 'VERIFIED'}
              text={`${criticalCount} CRITICAL • ${highCount} HIGH`}
              size="sm"
              live={!streamPaused && (criticalCount > 0 || highCount > 0)}
            />
          </div>
          <p className="text-slate-400 mt-1">
            Live consumption of GIEN telemetry thresholds, OLS trend forecasts, and CD-01–10 failures with direct remediation playbook links.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {(['ALL', 'CRITICAL', 'HIGH', 'WARNING'] as const).map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setSeverityFilter(sev)}
              className={`px-2.5 py-1 rounded border transition-colors ${
                severityFilter === sev
                  ? 'bg-rose-950/90 text-rose-200 border-rose-500 font-bold'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {sev}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setStreamPaused((p) => !p)}
            className="px-2.5 py-1 rounded bg-slate-950 border border-slate-700 text-cyan-300 flex items-center gap-1"
          >
            {streamPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
            {streamPaused ? 'Resume' : 'Pause'}
          </button>
        </div>
      </div>

      {filteredAlerts.length === 0 ? (
        <div className="bg-emerald-950/20 border border-emerald-800/50 rounded-lg p-4 flex items-center gap-2 text-emerald-300">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          All active systemic-risk stream alerts have been triaged or cleared.
        </div>
      ) : (
        <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
          {filteredAlerts.map((alert) => {
            const pb = PLAYBOOKS[alert.playbookId];
            return (
              <div
                key={alert.id}
                className={`rounded-xl border p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                  alert.severity === 'CRITICAL'
                    ? 'bg-rose-950/25 border-rose-800/70'
                    : alert.severity === 'HIGH'
                    ? 'bg-amber-950/25 border-amber-700/70'
                    : 'bg-slate-950 border-slate-800'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    {alert.severity === 'CRITICAL' ? (
                      <AlertOctagon className="w-4 h-4 text-rose-400 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                    )}
                    <StatusBadge status={alert.severity} size="sm" />
                    <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-cyan-300 text-[10px]">
                      {alert.metricBadge}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {alert.source} • {alert.timestampUtc}
                    </span>
                  </div>
                  <div className="font-bold text-slate-100">{alert.title}</div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">{alert.detail}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActivePlaybook(pb)}
                    className="px-3 py-1.5 rounded-lg bg-indigo-950/90 hover:bg-indigo-900 text-indigo-200 border border-indigo-600 font-bold flex items-center gap-1.5 text-[11px]"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Playbook {pb.id}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(pb.dashboardRoute)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 text-cyan-300 border border-slate-700 flex items-center gap-1 text-[11px]"
                  >
                    Inspect <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAcknowledge(alert)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px]"
                  >
                    Acknowledge
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Remediation Playbook Drawer / Modal */}
      {activePlaybook && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Containment Playbook ${activePlaybook.id}`}
        >
          <div className="bg-slate-900 border border-indigo-500/60 rounded-xl max-w-2xl w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-400" />
                  <span className="text-indigo-300 font-bold">{activePlaybook.id}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-rose-950 text-rose-200 border border-rose-800">
                    SLA: {activePlaybook.sla}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white mt-1">{activePlaybook.title}</h3>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Required Quorum: {activePlaybook.quorum}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActivePlaybook(null)}
                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                aria-label="Close playbook modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
              <div className="text-[10px] text-cyan-400 uppercase font-bold">
                Detection Trigger
              </div>
              <div className="text-slate-200 mt-0.5">{activePlaybook.detection}</div>
            </div>

            <div className="space-y-2">
              <div className="text-[10px] text-emerald-400 uppercase font-bold">
                Mandatory Remediation Steps (AGI/ASI Playbook)
              </div>
              {activePlaybook.steps.map((step, idx) => (
                <div
                  key={idx}
                  className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-slate-200 flex gap-2"
                >
                  <span className="text-indigo-400 font-bold">{idx + 1}.</span>
                  <span>{step}</span>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  const route = activePlaybook.dashboardRoute;
                  setActivePlaybook(null);
                  navigate(route);
                }}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold flex items-center gap-1.5"
              >
                {activePlaybook.dashboardLabel} <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};
