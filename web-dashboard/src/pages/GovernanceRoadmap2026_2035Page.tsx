import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  Cpu,
  Layers,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { StatusBadge } from '../components/ui/StatusBadge';
import { usePersistentState } from '../hooks/usePersistentState';
import { OmniSentinelRoadmapTimeline } from '../components/governance/OmniSentinelRoadmapTimeline';
import { ZKPContainmentRoadmapComponent } from '../components/governance/ZKPContainmentRoadmapComponent';
import { EnterpriseRoadmapVisualizer } from '../components/governance/EnterpriseRoadmapVisualizer';
import { useToast } from '../components/ui/Toast';

interface ArchitectureUpdateItem {
  id: string;
  component: string;
  epoch: string;
  versionTarget: string;
  standardRef: string;
  progressPct: number;
  status: 'COMPLETED' | 'IN_PROGRESS' | 'SCHEDULED';
  summary: string;
}

interface ZkpComplianceTask {
  id: string;
  scheme: string;
  regulation: string;
  taskTitle: string;
  targetQuarter: string;
  provingMs: number;
  done: boolean;
}

const REFERENCE_ARCH_UPDATES: ArchitectureUpdateItem[] = [
  {
    id: 'ARCH-EAIP-24',
    component: 'EAIP v2.4 Monotonic Delegation Kernel [FICTIONAL]',
    epoch: '2026–2027',
    versionTarget: 'v2.4.12 (GIEN-ZTAI-02)',
    standardRef: 'TPM PCR[10] Capability Leases • Depth L<=3',
    progressPct: 87,
    status: 'IN_PROGRESS',
    summary: 'Deploying ephemeral mTLS nonces and replay protection across 14,892 modeled RTEE enclaves.',
  },
  {
    id: 'ARCH-PQC-2026',
    component: 'PQC Hybrid-to-Pure Crypto Stack',
    epoch: '2026–2030',
    versionTarget: 'FIPS 203/204/205 + IR 8547',
    standardRef: 'ML-KEM-1024 • ML-DSA-87 • SLH-DSA-256s',
    progressPct: 100,
    status: 'COMPLETED',
    summary: 'CBOM tracking and 10-year S3 Object Lock COMPLIANCE batch sealing active across control plane.',
  },
  {
    id: 'ARCH-OSCAL-123',
    component: 'OSCAL v1.2.3 SSP & OPA-Rego Gatekeeper',
    epoch: '2026–2028',
    versionTarget: 'OSCAL 1.2.3 / OPA v0.70',
    standardRef: 'SC-12 • SC-13 • AU-9 • EU AI Act Annex IV',
    progressPct: 96,
    status: 'COMPLETED',
    summary: 'Automated JSON/XML Ajv Draft-07 validation with immutable OSCALAuditLog hash chaining.',
  },
  {
    id: 'ARCH-STAR-MOE',
    component: 'StaR-MoE Routing & Entropy Stabilizer [FICTIONAL]',
    epoch: '2027–2031',
    versionTarget: '64→128 Experts (H >= 3.85 nats)',
    standardRef: 'Supervision Panels 13–15 • <=48ms SCRAM',
    progressPct: 74,
    status: 'IN_PROGRESS',
    summary: 'Stabilizing expert utilization load balance and automated cgroup quarantine during capability spikes.',
  },
  {
    id: 'ARCH-LIGHTCONE-35',
    component: 'Relativistic CFE-1.0 Hardware Kernels [FICTIONAL]',
    epoch: '2031–2035',
    versionTarget: 'CFE-1.0 Pulsar-Timed DAG',
    standardRef: 'p(doom)_kernel <= 10^-5 Autonomous Invariants',
    progressPct: 42,
    status: 'SCHEDULED',
    summary: 'Embedding non-bypassable ring-0 invariant kernels for causal-cone separated autonomous enclaves.',
  },
];

const INITIAL_ZKP_TASKS: ZkpComplianceTask[] = [
  {
    id: 'ZKP-TASK-01',
    scheme: 'Groth16-BN254',
    regulation: 'EU AI Act Art. 15 & Art. 55',
    taskTitle: 'Attest frontier model weight checksum parity (vkFMv3) without IP leakage',
    targetQuarter: '2026-Q4',
    provingMs: 410,
    done: true,
  },
  {
    id: 'ZKP-TASK-02',
    scheme: 'SnarkPack-KZG',
    regulation: 'DORA Art. 19 & Basel III/IV',
    taskTitle: 'Batch-compress hourly systemic risk & containment proofs into single 1.8KB receipt',
    targetQuarter: '2027-Q2',
    provingMs: 890,
    done: true,
  },
  {
    id: 'ZKP-TASK-03',
    scheme: 'Halo2-IPA',
    regulation: 'US FCRA / ECOA & MAS FEAT',
    taskTitle: 'Generate zero-knowledge demographic parity & non-discrimination audit certificates',
    targetQuarter: '2027-Q4',
    provingMs: 1120,
    done: false,
  },
  {
    id: 'ZKP-TASK-04',
    scheme: 'STARK-FRI',
    regulation: 'NIST IR 8547 / Quantum-Safe',
    taskTitle: 'Eliminate trusted setup via post-quantum hash-based STARK execution traces',
    targetQuarter: '2029-Q2',
    provingMs: 1480,
    done: false,
  },
  {
    id: 'ZKP-TASK-05',
    scheme: 'Plonky3-Recursive',
    regulation: 'ICGC/GASO Treaty Audits [FICTIONAL]',
    taskTitle: 'Stream continuous recursive IVC proofs directly from RTEE enclaves to regulators',
    targetQuarter: '2032-Q1',
    provingMs: 640,
    done: false,
  },
];

export const GovernanceRoadmap2026_2035Page: React.FC = () => {
  const { showToast } = useToast();
  const [zkpTasks, setZkpTasks] = usePersistentState<ZkpComplianceTask[]>(
    'omni_sentinel_roadmap_zkp_tasks_v1',
    INITIAL_ZKP_TASKS
  );
  const [liveTelemetry, setLiveTelemetry] = useState<{
    lastBatchId: string;
    pcrMatch: string;
    teeRatio: string;
    lastUpdatedUtc: string;
  }>({
    lastBatchId: 'BATCH-PQC-20261202115520-0012',
    pcrMatch: 'TRUE',
    teeRatio: '7/7',
    lastUpdatedUtc: new Date().toISOString(),
  });

  const refreshLiveStatus = async () => {
    try {
      const [wormRes, monthlyRes] = await Promise.allSettled([
        fetch('/vardata/pqc_worm_logger_status.json', { cache: 'no-store' }),
        fetch('/vardata/monthly_worm_tee_compliance_report_latest.json', { cache: 'no-store' }),
      ]);
      const worm =
        wormRes.status === 'fulfilled' && wormRes.value.ok ? await wormRes.value.json() : null;
      const monthly =
        monthlyRes.status === 'fulfilled' && monthlyRes.value.ok
          ? await monthlyRes.value.json()
          : null;

      setLiveTelemetry({
        lastBatchId: String(worm?.last_batch_id ?? 'BATCH-PQC-20261202115520-0012'),
        pcrMatch:
          monthly?.executive_kpis?.tee_tpm_pcr_match_condition === 'PCR_MATCH=FALSE'
            ? 'FALSE'
            : 'TRUE',
        teeRatio: String(monthly?.executive_kpis?.tee_tpm_verified_nodes ?? '7/7'),
        lastUpdatedUtc: new Date().toISOString(),
      });
    } catch {
      setLiveTelemetry((prev) => ({ ...prev, lastUpdatedUtc: new Date().toISOString() }));
    }
  };

  useEffect(() => {
    void refreshLiveStatus();
    const id = window.setInterval(() => {
      void refreshLiveStatus();
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  const zkpStats = useMemo(() => {
    const completed = zkpTasks.filter((t) => t.done).length;
    const pct = Math.round((completed / Math.max(1, zkpTasks.length)) * 100);
    const avgLatency = Math.round(
      zkpTasks.reduce((acc, t) => acc + t.provingMs, 0) / Math.max(1, zkpTasks.length)
    );
    return { completed, total: zkpTasks.length, pct, avgLatency };
  }, [zkpTasks]);

  const archAvgPct = useMemo(() => {
    return Math.round(
      REFERENCE_ARCH_UPDATES.reduce((acc, a) => acc + a.progressPct, 0) /
        REFERENCE_ARCH_UPDATES.length
    );
  }, []);

  const toggleZkpTask = (id: string) => {
    setZkpTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
    );
    showToast(`Updated ZKP regulatory compliance milestone ${id}.`, {
      title: 'ZKP Compliance Tracker Updated',
      variant: 'INFO',
    });
  };

  return (
    <div
      data-testid="governance-roadmap-2026-2035-page"
      className="space-y-6 animate-in fade-in duration-500 font-mono"
    >
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-xl p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-cyan-400" />
            <h1 className="text-lg font-bold text-slate-100 uppercase tracking-wide">
              2026–2035 AGI/ASI Governance Roadmap &amp; Architecture Tracker
            </h1>
            <StatusBadge
              status="ACTIVE"
              text={`PCR_MATCH=${liveTelemetry.pcrMatch} (${liveTelemetry.teeRatio})`}
              size="sm"
            />
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Real-time operational cockpit for 40-quarter `[FICTIONAL]` AGI/ASI containment milestones, reference architecture transitions, and zero-knowledge-proof (zkML) regulatory tasks. All forecast metrics `[SIMULATED]`.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refreshLiveStatus()}
          className="px-3.5 py-2 rounded-lg bg-cyan-950/60 hover:bg-cyan-900/70 border border-cyan-700 text-cyan-200 text-xs font-bold flex items-center gap-1.5 self-start xl:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Sync Telemetry
        </button>
      </div>

      {/* Live Telemetry & Progress KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-[10px] text-slate-400 uppercase flex items-center justify-between">
            <span>Reference Architecture Readiness</span>
            <Layers className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-2xl font-bold text-indigo-300 mt-1">{archAvgPct}%</div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            5 Core Trackers (EAIP, PQC, OSCAL, MoE, CFE)
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-[10px] text-slate-400 uppercase flex items-center justify-between">
            <span>ZKP Regulatory Compliance</span>
            <Lock className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">
            {zkpStats.completed} / {zkpStats.total} ({zkpStats.pct}%)
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            Mean Prover Latency: {zkpStats.avgLatency}ms
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-[10px] text-slate-400 uppercase flex items-center justify-between">
            <span>Hardware Attestation Gate</span>
            <Cpu className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold text-cyan-300 mt-1">
            PCR_MATCH={liveTelemetry.pcrMatch}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {liveTelemetry.teeRatio} Enclaves Verified
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-[10px] text-slate-400 uppercase flex items-center justify-between">
            <span>WORM Anchor Batch</span>
            <Activity className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-sm font-bold text-slate-100 mt-2 truncate">
            {liveTelemetry.lastBatchId}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">
            Synced: {liveTelemetry.lastUpdatedUtc.slice(11, 19)} UTC
          </div>
        </div>
      </div>

      {/* Interactive 2026–2035 Enterprise Roadmap Visualizer (ZKP + WORM Audit Milestones) */}
      <EnterpriseRoadmapVisualizer />

      {/* Reference Architecture Updates + ZKP Compliance Tasks Split */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 text-xs">
        {/* Reference Architecture Updates */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-sm font-bold uppercase text-indigo-300 flex items-center gap-2">
              <Layers className="w-4 h-4" /> Reference Architecture Updates (2026–2035)
            </h2>
            <span className="text-[10px] text-slate-400">Live Posture</span>
          </div>
          <div className="space-y-3">
            {REFERENCE_ARCH_UPDATES.map((item) => (
              <div
                key={item.id}
                className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-cyan-300 font-bold">{item.component}</span>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {item.epoch} • {item.versionTarget} • {item.standardRef}
                    </div>
                  </div>
                  <StatusBadge
                    status={
                      item.status === 'COMPLETED'
                        ? 'VERIFIED'
                        : item.status === 'IN_PROGRESS'
                          ? 'AMBER'
                          : 'INFO'
                    }
                    text={`${item.progressPct}% ${item.status}`}
                    size="sm"
                  />
                </div>
                <p className="text-[11px] text-slate-300">{item.summary}</p>
                <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${
                      item.progressPct === 100
                        ? 'bg-emerald-500'
                        : item.progressPct >= 70
                          ? 'bg-cyan-500'
                          : 'bg-indigo-500'
                    }`}
                    style={{ width: `${item.progressPct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ZKP Regulatory Compliance Task Monitor */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-sm font-bold uppercase text-emerald-300 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" /> ZKP Regulatory Compliance Tasks (Interactive)
            </h2>
            <span className="text-[10px] text-emerald-400 font-bold">
              {zkpStats.completed}/{zkpStats.total} Verified
            </span>
          </div>
          <div className="space-y-2.5">
            {zkpTasks.map((task) => (
              <button
                key={task.id}
                type="button"
                data-testid={`zkp-task-${task.id}`}
                onClick={() => toggleZkpTask(task.id)}
                className={`w-full text-left p-3.5 rounded-lg border flex items-start justify-between gap-3 transition-colors ${
                  task.done
                    ? 'bg-emerald-950/25 border-emerald-700/70 text-emerald-100'
                    : 'bg-slate-950 border-slate-800 hover:border-cyan-600 text-slate-200'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {task.done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-bold text-xs flex flex-wrap items-center gap-2">
                      <span>{task.scheme}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300">
                        {task.targetQuarter}
                      </span>
                      <span className="text-[10px] text-indigo-300">{task.regulation}</span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1">{task.taskTitle}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[10px] text-slate-400">Prove Time</div>
                  <div className="font-bold text-cyan-300">{task.provingMs} ms</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive 2026-2035 ZKP Compliance Pipeline & AGI/ASI Containment Roadmap */}
      <ZKPContainmentRoadmapComponent />

      {/* Full Interactive 2026-2035 Milestone Schema Validator & Timeline */}
      <OmniSentinelRoadmapTimeline />
    </div>
  );
};
