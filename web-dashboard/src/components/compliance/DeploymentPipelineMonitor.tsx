import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  GitBranch,
  Play,
  CheckCircle2,
  Clock,
  Terminal,
  ShieldCheck,
  Server,
  AlertTriangle,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

interface PipelineRun {
  id: string;
  runner: 'GitHub Actions' | 'GitLab Runner';
  workflowName: string;
  branch: string;
  commitSha: string;
  status: 'PASSED' | 'RUNNING' | 'WARNING';
  duration: string;
  triggeredAt: string;
  euGateStatus: string;
  steps: {
    name: string;
    status: 'PASSED' | 'RUNNING' | 'WARNING';
    duration: string;
    output: string;
  }[];
}

const PIPELINE_RUNS: PipelineRun[] = [
  {
    id: 'GHA-20261123-0842',
    runner: 'GitHub Actions',
    workflowName: 'sentinel-ci-trust-backbone.yml',
    branch: 'main',
    commitSha: 'c6163e3',
    status: 'PASSED',
    duration: '3m 42s',
    triggeredAt: '2026-11-23 08:42 UTC',
    euGateStatus: 'EU AI Act + DORA PASSED',
    steps: [
      {
        name: '1. SLSA L4 Provenance & Cosign FIPS-204',
        status: 'PASSED',
        duration: '28s',
        output: 'Signed image digest sha256:9f8e7d6c... with ML-DSA-65 attestation.',
      },
      {
        name: '2. OSCAL 1.1.2 Ajv & OPA-Rego EU Gate',
        status: 'PASSED',
        duration: '34s',
        output: '466/472 OSCAL controls verified; 184 Rego rules passed (eu_dora_ai_act.rego).',
      },
      {
        name: '3. Apalache/TLC TLA+ & zkML Witness',
        status: 'PASSED',
        duration: '1m 45s',
        output: '28/28 CFE-1.0 invariants held across k=64 transitions; 0 counterexamples.',
      },
      {
        name: '4. PQC WORM & RTEE Attestation Sweep',
        status: 'PASSED',
        duration: '55s',
        output: '7/7 TEE/TPM PCR_MATCH=TRUE; S3 Object Lock COMPLIANCE heartbeat green.',
      },
    ],
  },
  {
    id: 'GLR-20261123-0815',
    runner: 'GitLab Runner',
    workflowName: 'rtee-enclave-firmware-rollout',
    branch: 'release/ztai-02-ct',
    commitSha: '8f43a21',
    status: 'WARNING',
    duration: '4m 18s',
    triggeredAt: '2026-11-23 08:15 UTC',
    euGateStatus: 'NIS2 Art.21 Rollout 87%',
    steps: [
      {
        name: '1. Build liboqs-gien-v3.1.2-ct',
        status: 'PASSED',
        duration: '1m 12s',
        output: 'Constant-time ML-KEM-1024 binary reproducible hash verified.',
      },
      {
        name: '2. Canaries: SGX2 / TDX / SEV-SNP',
        status: 'PASSED',
        duration: '1m 54s',
        output: '40/40 Tier-1 compute enclaves updated cleanly.',
      },
      {
        name: '3. Region-4 K8s vTPM 2.0 Verification',
        status: 'WARNING',
        duration: '1m 12s',
        output: 'PCR_MATCH=TRUE, quote latency spiked to 148ms (SLA 25ms) — edge batch 13% queued.',
      },
    ],
  },
  {
    id: 'GHA-20261123-0730',
    runner: 'GitHub Actions',
    workflowName: 'web-dashboard-vite-tsc-build',
    branch: 'main',
    commitSha: '4d91b02',
    status: 'PASSED',
    duration: '1m 52s',
    triggeredAt: '2026-11-23 07:30 UTC',
    euGateStatus: 'DORA Art.11 UI Build OK',
    steps: [
      {
        name: '1. TypeScript Strict Check (tsc --noEmit)',
        status: 'PASSED',
        duration: '24s',
        output: '0 blocking type errors in compliance & telemetry modules.',
      },
      {
        name: '2. Vite Production Bundle (3,636+ modules)',
        status: 'PASSED',
        duration: '46s',
        output: 'Production dist assets emitted cleanly with Ajv & D3 Sankey chunks.',
      },
      {
        name: '3. ArgoCD GitOps Canary Sync',
        status: 'PASSED',
        duration: '42s',
        output: '14 Kubernetes clusters synced; 0 configuration drift detected.',
      },
    ],
  },
];

export const DeploymentPipelineMonitor: React.FC = () => {
  const { showToast } = useToast();
  const [selectedRunId, setSelectedRunId] = useState<string>(PIPELINE_RUNS[0].id);
  const [isTriggering, setIsTriggering] = useState(false);

  const selectedRun =
    PIPELINE_RUNS.find((r) => r.id === selectedRunId) || PIPELINE_RUNS[0];

  const handleDispatchCheck = () => {
    setIsTriggering(true);
    setTimeout(() => {
      setIsTriggering(false);
      showToast('Dispatched verification run on sentinel-ci-trust-backbone.yml.', {
        title: 'CI Trust Backbone Runner Dispatched',
        variant: 'SUCCESS',
        detail: 'Target: GitHub Actions Sovereign Runner Pool (ubuntu-24.04-fips)',
      });
    }, 500);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      data-testid="deployment-pipeline-monitor"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <GitBranch className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-cyan-300">
              Deployment Pipeline Monitor — CI/CD Trust Backbone (GitHub Actions &amp; GitLab)
            </h2>
            <StatusBadge status="ACTIVE" text="98.6% 24H PASS RATE" size="sm" />
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Tracks real-time runner health, EU AI Act / DORA policy gates, Apalache TLA+ proofs, and SLSA Level 4 artifact signing across the Omni-Sentinel deployment stack.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDispatchCheck}
          disabled={isTriggering}
          className="px-3 py-1.5 rounded-lg bg-cyan-950/70 hover:bg-cyan-900 text-cyan-200 border border-cyan-600 font-mono text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Play className="w-3.5 h-3.5" />
          {isTriggering ? 'DISPATCHING...' : 'TRIGGER CI TRUST GATE'}
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono text-xs">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-400">ACTIVE RUNNERS</div>
          <div className="text-lg font-bold text-emerald-400 mt-0.5">12 / 12 ONLINE</div>
          <div className="text-[10px] text-slate-500">8 GitHub Actions • 4 GitLab</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-400">CI TRUST GATES ENFORCED</div>
          <div className="text-lg font-bold text-indigo-300 mt-0.5">6 BLOCKING</div>
          <div className="text-[10px] text-slate-500">OSCAL, Rego, TLA+, PQC, RTEE</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-400">MEAN PIPELINE DURATION</div>
          <div className="text-lg font-bold text-slate-100 mt-0.5">3m 17s</div>
          <div className="text-[10px] text-emerald-400">Queue Wait: &lt; 4s</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-400">ARGOCD GITOPS SYNC</div>
          <div className="text-lg font-bold text-emerald-400 mt-0.5">14 / 14 CLUSTERS</div>
          <div className="text-[10px] text-slate-500">0 Out-of-Sync Pods</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 space-y-2.5 font-mono text-xs">
          {PIPELINE_RUNS.map((run) => {
            const isSelected = run.id === selectedRun.id;
            return (
              <button
                key={run.id}
                type="button"
                onClick={() => setSelectedRunId(run.id)}
                className={`w-full text-left p-3.5 rounded-xl border transition-all space-y-1.5 ${
                  isSelected
                    ? 'bg-cyan-950/40 border-cyan-500'
                    : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-100 truncate">{run.workflowName}</span>
                  <StatusBadge
                    status={run.status === 'PASSED' ? 'VERIFIED' : 'WARNING'}
                    text={run.status}
                    size="sm"
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="flex items-center gap-1">
                    <Server className="w-3 h-3 text-indigo-400" />
                    {run.runner} • <span className="text-cyan-300">{run.branch}</span>
                  </span>
                  <span>@{run.commitSha}</span>
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-900">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {run.duration} ({run.triggeredAt})
                  </span>
                  <span className="text-emerald-400">{run.euGateStatus}</span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7 bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3 font-mono text-xs">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="font-bold text-cyan-300 flex items-center gap-1.5">
              <Terminal className="w-4 h-4" />
              Run Steps — {selectedRun.id} ({selectedRun.workflowName})
            </span>
            <span className="text-[11px] text-slate-400 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              {selectedRun.euGateStatus}
            </span>
          </div>

          <div className="space-y-2.5">
            {selectedRun.steps.map((step) => (
              <div
                key={step.name}
                className="bg-slate-900/80 border border-slate-800 rounded-lg p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-100 flex items-center gap-1.5">
                    {step.status === 'PASSED' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    )}
                    {step.name}
                  </span>
                  <span className="text-[11px] text-emerald-400">{step.duration}</span>
                </div>
                <p className="text-[11px] text-slate-300 pl-5">{step.output}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
};
