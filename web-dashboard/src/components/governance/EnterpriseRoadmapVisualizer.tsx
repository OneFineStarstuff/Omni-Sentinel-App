import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Database,
  GitBranch,
  Globe,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { usePersistentState } from '../../hooks/usePersistentState';

type PillarFilter = 'ALL' | 'ZKP_COMPLIANCE' | 'WORM_AUDIT' | 'CONTAINMENT' | 'EAIP_TREATY';

interface EnterpriseMilestone {
  id: string;
  year: number;
  quarter: string;
  epoch: '2026–2028' | '2029–2031' | '2032–2035';
  pillar: Exclude<PillarFilter, 'ALL'>;
  title: string;
  owner: string;
  summary: string;
  deliverables: string[];
  standards: string;
  dependsOn?: string;
  defaultDone: boolean;
}

const ENTERPRISE_ROADMAP_MILESTONES: EnterpriseMilestone[] = [
  {
    id: 'RM-2026-WORM1',
    year: 2026,
    quarter: 'Q3',
    epoch: '2026–2028',
    pillar: 'WORM_AUDIT',
    title: 'PQC WORM S3 Object Lock COMPLIANCE Pipeline',
    owner: 'Crypto & SRE Platform',
    summary:
      'Automate 15-minute pqc_worm_logger.py batch commits signed with FIPS 204 ML-DSA-87 into 10-year immutable AWS S3 Object Lock storage.',
    deliverables: [
      'Kubernetes CronJob + dead-man watchdog SLA (<=30 min)',
      'pqc_worm_execution_auditor.py gap & Legal Hold verification',
      'SHA3-384 Merkle-DAG head hash notarization',
    ],
    standards: 'NIST FIPS 204 • SEC 17a-4 • DORA Art. 19',
    defaultDone: true,
  },
  {
    id: 'RM-2026-ZKP1',
    year: 2026,
    quarter: 'Q4',
    epoch: '2026–2028',
    pillar: 'ZKP_COMPLIANCE',
    title: 'Groth16 Model Weight & Compliance Proof Receipts',
    owner: 'Privacy & Assurance Lab',
    summary:
      'Verify frontier model integrity and EU AI Act Art. 15 thresholds using zero-knowledge proofs without exposing proprietary weights or PII.',
    deliverables: [
      'Circuit templates for weight checksum parity (vkFMv3)',
      'Automated verifier API for external supervisory auditors',
      'OSCAL 1.2.3 receipt embedding for Annex IV packages',
    ],
    standards: 'EU AI Act Art. 15/55 • Groth16-BN254',
    dependsOn: 'RM-2026-WORM1',
    defaultDone: true,
  },
  {
    id: 'RM-2027-EAIP',
    year: 2027,
    quarter: 'Q2',
    epoch: '2026–2028',
    pillar: 'EAIP_TREATY',
    title: 'EAIP v2.4 Monotonic Delegation & Safety Handshakes',
    owner: 'Multi-Agent Mesh Team',
    summary:
      'Enforce cryptographic capability leases, replay-resistant nonces, and depth caps across enterprise autonomous agent clusters.',
    deliverables: [
      'TPM PCR[10] nonce binding on agent-to-agent calls',
      'Delegation depth cap (L <= 3) via OPA/Rego policy gates',
      'Cross-organization trust registry federation pilot',
    ],
    standards: 'EAIP v2.4 [FICTIONAL] • ISO/IEC 42001',
    defaultDone: false,
  },
  {
    id: 'RM-2027-CONT',
    year: 2027,
    quarter: 'Q4',
    epoch: '2026–2028',
    pillar: 'CONTAINMENT',
    title: 'Sub-50ms Hardware Cgroup SCRAM & Tee Attestation',
    owner: 'Runtime Security Eng',
    summary:
      'Couple real-time G-SRI breach evaluation with automated hardware enclave PCR_MATCH=FALSE isolation and <=48ms execution freeze.',
    deliverables: [
      'Unified 7-node TEE/TPM/vTPM continuous quote sweep',
      'Slack & PagerDuty HMAC-signed escalation webhooks',
      'Tier-1 supervisory hysteresis lock (4-hour cool-down)',
    ],
    standards: 'NIST AI RMF 1.0 • AMD SEV-SNP • Intel TDX',
    dependsOn: 'RM-2026-WORM1',
    defaultDone: false,
  },
  {
    id: 'RM-2028-ZKP2',
    year: 2028,
    quarter: 'Q3',
    epoch: '2026–2028',
    pillar: 'ZKP_COMPLIANCE',
    title: 'Recursive SnarkPack Hourly Systemic-Risk Proofs',
    owner: 'ZKP Engineering Group',
    summary:
      'Compress hourly G-SRI, C-SRI, and drift compliance logs into sub-2KB recursive proofs for regulator-ready supervisory submission.',
    deliverables: [
      'SnarkPack-KZG batch aggregator (<900ms prove latency)',
      'Cross-jurisdiction mutual proof verification bridge',
      'Public read-only verification widget for board packs',
    ],
    standards: 'DORA Art. 19 • Basel III/IV • Halo2-IPA',
    dependsOn: 'RM-2026-ZKP1',
    defaultDone: false,
  },
  {
    id: 'RM-2029-WORM2',
    year: 2029,
    quarter: 'Q2',
    epoch: '2029–2031',
    pillar: 'WORM_AUDIT',
    title: 'Cross-Region PQC WORM Ledger Replication & SLH-DSA',
    owner: 'Global Infrastructure',
    summary:
      'Dual-sign WORM audit roots with stateless hash-based SLH-DSA-256s across sovereign regions to protect decade-long regulatory archives.',
    deliverables: [
      'Active-active us-gov / eu-central WORM Merkle parity',
      'Automated monthly tamper-evidence drill verification',
      'Zero-downtime hybrid-to-pure PQC key rotation',
    ],
    standards: 'NIST FIPS 205 (SLH-DSA) • IR 8547',
    dependsOn: 'RM-2026-WORM1',
    defaultDone: false,
  },
  {
    id: 'RM-2030-CONT',
    year: 2030,
    quarter: 'Q4',
    epoch: '2029–2031',
    pillar: 'CONTAINMENT',
    title: 'Autonomous Recursive-Spawning Containment Kernels',
    owner: 'Frontier Containment Lab',
    summary:
      'Hardware-enforced compute and token velocity quotas preventing self-multiplying AI agents from exceeding authorized delegation envelopes.',
    deliverables: [
      'Formal Apalache/TLC safety invariants at ring-0 boundary',
      'Real-time Shannon entropy routing collapse alarms',
      'Isolated shadow Digital Twin stress-drill automation',
    ],
    standards: 'CFE-1.0 [FICTIONAL] • IEEE P7000',
    dependsOn: 'RM-2027-CONT',
    defaultDone: false,
  },
  {
    id: 'RM-2031-ZKP3',
    year: 2031,
    quarter: 'Q3',
    epoch: '2029–2031',
    pillar: 'ZKP_COMPLIANCE',
    title: 'Post-Quantum STARK Regulatory Attestation Fabric',
    owner: 'Formal Methods & Legal',
    summary:
      'Migrate long-horizon regulatory proofs from elliptic-curve pairings to quantum-resistant transparent STARKs with zero trusted setup.',
    deliverables: [
      'PQ-STARK verifier compiled for air-gapped terminals',
      'Automated treaty-clause satisfaction certificates',
      'Real-time drift proof anchoring inside WORM ledger',
    ],
    standards: 'PQ-STARK • Post-2030 Quantum Resilience',
    dependsOn: 'RM-2028-ZKP2',
    defaultDone: false,
  },
  {
    id: 'RM-2033-TREATY',
    year: 2033,
    quarter: 'Q2',
    epoch: '2032–2035',
    pillar: 'EAIP_TREATY',
    title: 'International Sovereign AI Verification Federation',
    owner: 'Global Governance Council',
    summary:
      'Establish interoperable bilateral inspection nodes linking enterprise Omni-Sentinel telemetry with multinational AI safety institutes.',
    deliverables: [
      'Federated supervisory API with role-scoped redaction',
      'Joint frontier compute registry & incident treaties',
      'Multiversal governance node simulation harness [FICTIONAL]',
    ],
    standards: 'UN / G7 Frontier AI Accord [MODELED]',
    dependsOn: 'RM-2027-EAIP',
    defaultDone: false,
  },
  {
    id: 'RM-2035-WORM3',
    year: 2035,
    quarter: 'Q4',
    epoch: '2032–2035',
    pillar: 'WORM_AUDIT',
    title: 'Decade-Scale Sovereign WORM & CFE-1.0 Assurance Seal',
    owner: 'Executive Cognitive Oversight',
    summary:
      'Complete 10-year continuous cryptographically verifiable WORM audit continuity across AGI/ASI containment checkpoints with zero unverified gaps.',
    deliverables: [
      'Full 2026–2035 Merkle-DAG archival continuity proof',
      'Continuous autonomous ZKP + WORM regulator dashboard',
      'Next-decade (2036–2045) governance charter ratification',
    ],
    standards: 'GIEN Ω-GAR [FICTIONAL] • FIPS 203/204/205',
    dependsOn: 'RM-2029-WORM2',
    defaultDone: false,
  },
];

const PILLAR_META: Record<
  PillarFilter,
  { label: string; color: string; badge: string }
> = {
  ALL: { label: 'All Pillars', color: 'text-cyan-300', badge: 'bg-cyan-950/60 border-cyan-700 text-cyan-300' },
  ZKP_COMPLIANCE: { label: 'ZKP Compliance', color: 'text-violet-300', badge: 'bg-violet-950/60 border-violet-700 text-violet-300' },
  WORM_AUDIT: { label: 'WORM Audit', color: 'text-emerald-300', badge: 'bg-emerald-950/60 border-emerald-700 text-emerald-300' },
  CONTAINMENT: { label: 'Containment', color: 'text-rose-300', badge: 'bg-rose-950/60 border-rose-700 text-rose-300' },
  EAIP_TREATY: { label: 'EAIP & Treaty', color: 'text-amber-300', badge: 'bg-amber-950/60 border-amber-700 text-amber-300' },
};

const PILLAR_ICON: Record<Exclude<PillarFilter, 'ALL'>, React.FC<{ className?: string }>> = {
  ZKP_COMPLIANCE: Lock,
  WORM_AUDIT: Database,
  CONTAINMENT: ShieldCheck,
  EAIP_TREATY: Globe,
};

export const EnterpriseRoadmapVisualizer: React.FC = () => {
  const [filter, setFilter] = useState<PillarFilter>('ALL');
  const [completedIds, setCompletedIds] = usePersistentState<string[]>(
    'omni_sentinel_enterprise_roadmap_done_v1',
    ENTERPRISE_ROADMAP_MILESTONES.filter((m) => m.defaultDone).map((m) => m.id)
  );
  const [selectedId, setSelectedId] = useState<string>(ENTERPRISE_ROADMAP_MILESTONES[0].id);

  const visibleMilestones = useMemo(
    () =>
      ENTERPRISE_ROADMAP_MILESTONES.filter((m) =>
        filter === 'ALL' ? true : m.pillar === filter
      ),
    [filter]
  );

  const selectedMilestone = useMemo(
    () =>
      ENTERPRISE_ROADMAP_MILESTONES.find((m) => m.id === selectedId) ??
      ENTERPRISE_ROADMAP_MILESTONES[0],
    [selectedId]
  );

  const completionPct = Math.round(
    (completedIds.length / ENTERPRISE_ROADMAP_MILESTONES.length) * 100
  );

  const toggleMilestoneDone = (id: string) => {
    setCompletedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <section
      data-testid="enterprise-roadmap-visualizer"
      className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5 font-mono"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <Sparkles className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-bold uppercase tracking-wider text-slate-100">
              Interactive AGI/ASI Governance Roadmap Visualizer (2026–2035)
            </h2>
            <StatusBadge status="INFO" text="SIMULATED ROADMAP" size="sm" />
          </div>
          <p className="text-xs text-slate-400">
            Explore milestones spanning Zero-Knowledge Proof (ZKP) regulatory compliance, PQC WORM audit verification, hardware containment, and EAIP/treaty federation. GIEN constructs are fictional planning models.
          </p>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5 min-w-[200px]">
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-slate-400">Overall Completion</span>
            <span className="text-emerald-300 font-bold">
              {completedIds.length}/{ENTERPRISE_ROADMAP_MILESTONES.length} ({completionPct}%)
            </span>
          </div>
          <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-linear-to-r from-cyan-500 via-violet-500 to-emerald-400 transition-all duration-300"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Pillar Filter Chips */}
      <div className="flex flex-wrap gap-2">
        {(Object.keys(PILLAR_META) as PillarFilter[]).map((key) => {
          const active = filter === key;
          const count =
            key === 'ALL'
              ? ENTERPRISE_ROADMAP_MILESTONES.length
              : ENTERPRISE_ROADMAP_MILESTONES.filter((m) => m.pillar === key).length;
          return (
            <button
              key={key}
              type="button"
              data-testid={`roadmap-filter-${key.toLowerCase()}`}
              onClick={() => setFilter(key)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-[11px] font-bold transition-all ${
                active
                  ? `${PILLAR_META[key].badge} shadow-md`
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              {PILLAR_META[key].label} ({count})
            </button>
          );
        })}
      </div>

      {/* Interactive Horizon Timeline Grid + Selected Milestone Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-2.5">
          {(['2026–2028', '2029–2031', '2032–2035'] as const).map((epoch) => {
            const items = visibleMilestones.filter((m) => m.epoch === epoch);
            if (items.length === 0) return null;
            return (
              <div key={epoch} className="space-y-2">
                <div className="text-[10px] uppercase tracking-widest text-slate-500 font-bold flex items-center gap-2 pt-1">
                  <span className="w-2 h-2 rounded-full bg-cyan-500" />
                  Epoch {epoch}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {items.map((ms) => {
                    const isSelected = ms.id === selectedMilestone.id;
                    const isDone = completedIds.includes(ms.id);
                    const Icon = PILLAR_ICON[ms.pillar];
                    return (
                      <button
                        key={ms.id}
                        type="button"
                        data-testid={`roadmap-node-${ms.id}`}
                        onClick={() => setSelectedId(ms.id)}
                        className={`text-left p-3.5 rounded-lg border transition-all duration-200 space-y-1.5 ${
                          isSelected
                            ? 'bg-slate-800/90 border-cyan-500 shadow-lg shadow-cyan-950/30'
                            : 'bg-slate-950 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold text-slate-400">
                            {ms.year} {ms.quarter}
                          </span>
                          <span className={`text-[9px] px-1.5 py-0.5 rounded border ${PILLAR_META[ms.pillar].badge}`}>
                            {PILLAR_META[ms.pillar].label}
                          </span>
                        </div>
                        <div className="flex items-start gap-2">
                          <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${PILLAR_META[ms.pillar].color}`} />
                          <span className="text-xs font-bold text-slate-100 leading-snug">
                            {ms.title}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[10px] pt-1">
                          <span className="text-slate-500 truncate">{ms.id}</span>
                          {isDone ? (
                            <span className="text-emerald-400 flex items-center gap-1 font-bold">
                              <CheckCircle2 className="w-3 h-3" /> Complete
                            </span>
                          ) : (
                            <span className="text-amber-300 flex items-center gap-1">
                              <Clock className="w-3 h-3" /> Planned
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Milestone Inspector */}
        <aside className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-4 h-fit sticky top-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className={`text-[10px] px-2 py-0.5 rounded border font-bold ${PILLAR_META[selectedMilestone.pillar].badge}`}>
                {PILLAR_META[selectedMilestone.pillar].label}
              </span>
              <span className="text-[11px] text-slate-400">
                Target: <strong className="text-slate-200">{selectedMilestone.year} {selectedMilestone.quarter}</strong>
              </span>
            </div>

            <div>
              <span className="text-[10px] text-cyan-400 font-bold">{selectedMilestone.id}</span>
              <h3 className="text-sm font-bold text-slate-100 mt-0.5">
                {selectedMilestone.title}
              </h3>
              <p className="text-[11px] text-slate-300 mt-2 leading-relaxed">
                {selectedMilestone.summary}
              </p>
            </div>

            <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3 space-y-1.5 text-[11px]">
              <span className="text-[10px] uppercase text-slate-500 font-bold block">
                Key Deliverables
              </span>
              <ul className="space-y-1 text-slate-300 list-disc list-inside">
                {selectedMilestone.deliverables.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-1 gap-2 text-[11px]">
              <div className="bg-slate-900/80 border border-slate-800 rounded p-2.5">
                <span className="text-[10px] text-slate-500 block">Responsible Track Owner</span>
                <strong className="text-slate-200">{selectedMilestone.owner}</strong>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 rounded p-2.5">
                <span className="text-[10px] text-slate-500 block">Standards &amp; Frameworks</span>
                <strong className="text-cyan-300">{selectedMilestone.standards}</strong>
              </div>
              {selectedMilestone.dependsOn && (
                <div className="bg-slate-900/80 border border-slate-800 rounded p-2.5 flex items-center gap-2">
                  <GitBranch className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="text-slate-300">
                    Depends on:{' '}
                    <button
                      type="button"
                      onClick={() => setSelectedId(selectedMilestone.dependsOn!)}
                      className="text-amber-300 underline font-bold hover:text-amber-200"
                    >
                      {selectedMilestone.dependsOn}
                    </button>
                  </span>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            data-testid="roadmap-toggle-complete-btn"
            onClick={() => toggleMilestoneDone(selectedMilestone.id)}
            className={`w-full min-h-[44px] rounded-lg border font-bold text-xs transition-colors flex items-center justify-center gap-2 ${
              completedIds.includes(selectedMilestone.id)
                ? 'bg-emerald-950/60 border-emerald-600 text-emerald-300 hover:bg-emerald-900/60'
                : 'bg-cyan-950/70 border-cyan-600 text-cyan-200 hover:bg-cyan-900/70'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            {completedIds.includes(selectedMilestone.id)
              ? 'Marked Complete (Click to Reopen)'
              : 'Mark Milestone Complete'}
          </button>
        </aside>
      </div>
    </section>
  );
};
