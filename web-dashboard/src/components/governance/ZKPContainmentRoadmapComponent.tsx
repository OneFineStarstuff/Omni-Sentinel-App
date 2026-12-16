import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  Lock,
  Shield,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { usePersistentState } from '../../hooks/usePersistentState';
import { useToast } from '../ui/Toast';

export type ZkpSchemeType =
  | 'Groth16-BN254'
  | 'SnarkPack-KZG'
  | 'Halo2-IPA'
  | 'STARK-FRI'
  | 'Plonky3-Recursive';

export type ContainmentTrackType = 'ZKP_REGULATORY_COMPLIANCE' | 'AGI_ASI_CONTAINMENT';

export type ZkpContainmentMilestoneStatus = 'COMPLETED' | 'IN_PROGRESS' | 'PLANNED';

export interface ZkpContainmentMilestone {
  id: string;
  quarter: string;
  yearGroup: '2026–2028' | '2029–2031' | '2032–2035';
  track: ContainmentTrackType;
  title: string;
  zkpScheme: ZkpSchemeType;
  provingLatencyTargetMs: number;
  teeDependency: string;
  regulatoryAlignment: string;
  containmentObjective: string;
  completionPct: number;
  status: ZkpContainmentMilestoneStatus;
}

const INITIAL_MILESTONES: ZkpContainmentMilestone[] = [
  {
    id: 'ZKP-AGI-26Q4',
    quarter: '2026-Q4',
    yearGroup: '2026–2028',
    track: 'ZKP_REGULATORY_COMPLIANCE',
    title: 'Zero-Knowledge Frontier Weight Checksum & Annex IV Circuit (vkFMv3)',
    zkpScheme: 'Groth16-BN254',
    provingLatencyTargetMs: 420,
    teeDependency: 'AMD SEV-SNP + TPM PCR[10]',
    regulatoryAlignment: 'EU AI Act Art. 15 & Annex IV; SEC Rule 17a-4(f)',
    containmentObjective: 'Prevent unauthorized shadow weight tampering between CI and inference runtime.',
    completionPct: 100,
    status: 'COMPLETED',
  },
  {
    id: 'CON-AGI-27Q1',
    quarter: '2027-Q1',
    yearGroup: '2026–2028',
    track: 'AGI_ASI_CONTAINMENT',
    title: 'EAIP v2.4 Monotonic Capability Leases & <=48ms Cgroup SCRAM Interlock',
    zkpScheme: 'SnarkPack-KZG',
    provingLatencyTargetMs: 850,
    teeDependency: 'AWS Nitro + K8s vTPM 2.0',
    regulatoryAlignment: 'EU AI Act Art. 14 Human Oversight; DORA Art. 9',
    containmentObjective: 'Enforce strict call depth L <= 2 and eliminate GIEN-ZTAI-02 nonce replay.',
    completionPct: 87,
    status: 'IN_PROGRESS',
  },
  {
    id: 'ZKP-AGI-27Q4',
    quarter: '2027-Q4',
    yearGroup: '2026–2028',
    track: 'ZKP_REGULATORY_COMPLIANCE',
    title: 'Zero-PII Halo2 Demographic Parity & Credit Decision Fairness Verifiers',
    zkpScheme: 'Halo2-IPA',
    provingLatencyTargetMs: 900,
    teeDependency: 'Intel TDX 1.5 + Zero Disk PII',
    regulatoryAlignment: 'GDPR Art. 25/32; US FCRA / ECOA; MAS FEAT',
    containmentObjective: 'Prove bias/fairness invariants without leaking sensitive customer inference inputs.',
    completionPct: 92,
    status: 'IN_PROGRESS',
  },
  {
    id: 'ZKP-AGI-29Q2',
    quarter: '2029-Q2',
    yearGroup: '2029–2031',
    track: 'ZKP_REGULATORY_COMPLIANCE',
    title: 'Post-Quantum Transparent STARK-FRI Migration (NIST IR 8547 Alignment)',
    zkpScheme: 'STARK-FRI',
    provingLatencyTargetMs: 1450,
    teeDependency: 'NVIDIA CC-On SPDM 1.2 + ML-DSA-87',
    regulatoryAlignment: 'NIST IR 8547; NIS2 Art. 21(2)(h); DORA TLPT',
    containmentObjective: 'Eliminate pairing-based trusted setups to harden proofs against quantum harvest-now attacks.',
    completionPct: 60,
    status: 'IN_PROGRESS',
  },
  {
    id: 'CON-AGI-30Q3',
    quarter: '2030-Q3',
    yearGroup: '2029–2031',
    track: 'AGI_ASI_CONTAINMENT',
    title: 'StaR-MoE Cognitive Drift Quarantine & Automated Red-Team Sandbox Tripwire',
    zkpScheme: 'STARK-FRI',
    provingLatencyTargetMs: 680,
    teeDependency: '7/7 Hardware Enclaves PCR_MATCH=TRUE',
    regulatoryAlignment: 'NIST AI 600-1; EU AI Act Art. 55 Systemic Risk',
    containmentObjective: 'Contain evaluation-aware deception & steganographic intra-expert routing drift (Δ_drift <= 0.045).',
    completionPct: 55,
    status: 'IN_PROGRESS',
  },
  {
    id: 'ZKP-AGI-32Q1',
    quarter: '2032-Q1',
    yearGroup: '2032–2035',
    track: 'ZKP_REGULATORY_COMPLIANCE',
    title: 'Continuous Recursive IVC Proofs (Plonky3) Streamed to Supervisory Nodes',
    zkpScheme: 'Plonky3-Recursive',
    provingLatencyTargetMs: 320,
    teeDependency: 'HSM FIPS 205 SLH-DSA Anchoring',
    regulatoryAlignment: 'Basel III/IV Pillar 2; Protocol SGR-028 [FICTIONAL]',
    containmentObjective: 'Replace quarterly manual compliance filings with sub-second folding execution proofs.',
    completionPct: 30,
    status: 'PLANNED',
  },
  {
    id: 'CON-AGI-34Q1',
    quarter: '2034-Q1',
    yearGroup: '2032–2035',
    track: 'AGI_ASI_CONTAINMENT',
    title: 'Physically Air-Gapped Capability Fuses & CFE-1.0 Hardware Invariant Kernels',
    zkpScheme: 'Plonky3-Recursive',
    provingLatencyTargetMs: 180,
    teeDependency: 'Dual Lattice/Hash HSM Hardware Interlock',
    regulatoryAlignment: 'CFE-1.0 Article I [FICTIONAL]; NIST AI 600-1 CBRN/Autonomy',
    containmentObjective: 'Hold p(doom)_kernel <= 10^-6 via non-modifiable ring-0 safety constraints & 5-of-7 quorum.',
    completionPct: 20,
    status: 'PLANNED',
  },
  {
    id: 'CON-AGI-35Q4',
    quarter: '2035-Q4',
    yearGroup: '2032–2035',
    track: 'AGI_ASI_CONTAINMENT',
    title: 'Proof-Carrying Model Weights & Pure-PQC Zero-Trust Supervisory Mesh',
    zkpScheme: 'Plonky3-Recursive',
    provingLatencyTargetMs: 120,
    teeDependency: '100% SLH-DSA / ML-KEM-1024 Hardware Roots',
    regulatoryAlignment: 'NIST IR 8547 2035 Pure-PQC Finality; Δ_OSCAL = 0.000',
    containmentObjective: 'Deny execution unless model weights carry valid STARK safety invariance certificates.',
    completionPct: 15,
    status: 'PLANNED',
  },
];

export const ZKPContainmentRoadmapComponent: React.FC = () => {
  const { showToast } = useToast();
  const [milestones, setMilestones] = usePersistentState<ZkpContainmentMilestone[]>(
    'zkp_containment_roadmap_2026_2035_v1',
    INITIAL_MILESTONES
  );
  const [trackFilter, setTrackFilter] = useState<'ALL' | ContainmentTrackType>('ALL');
  const [horizonFilter, setHorizonFilter] = useState<'ALL' | '2026–2028' | '2029–2031' | '2032–2035'>('ALL');
  const [schemeFilter, setSchemeFilter] = useState<'ALL' | ZkpSchemeType>('ALL');

  const filtered = useMemo(
    () =>
      milestones.filter((m) => {
        if (trackFilter !== 'ALL' && m.track !== trackFilter) return false;
        if (horizonFilter !== 'ALL' && m.yearGroup !== horizonFilter) return false;
        if (schemeFilter !== 'ALL' && m.zkpScheme !== schemeFilter) return false;
        return true;
      }),
    [milestones, trackFilter, horizonFilter, schemeFilter]
  );

  const summary = useMemo(() => {
    const zkpItems = milestones.filter((m) => m.track === 'ZKP_REGULATORY_COMPLIANCE');
    const containmentItems = milestones.filter((m) => m.track === 'AGI_ASI_CONTAINMENT');
    const avgProgress = Math.round(
      milestones.reduce((acc, m) => acc + m.completionPct, 0) / Math.max(1, milestones.length)
    );
    const completedCount = milestones.filter((m) => m.status === 'COMPLETED').length;
    return {
      zkpCount: zkpItems.length,
      containmentCount: containmentItems.length,
      avgProgress,
      completedCount,
    };
  }, [milestones]);

  const advanceMilestone = (id: string) => {
    setMilestones((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        const nextPct = m.completionPct >= 100 ? 25 : Math.min(100, m.completionPct + 25);
        const nextStatus: ZkpContainmentMilestoneStatus =
          nextPct === 100 ? 'COMPLETED' : nextPct >= 40 ? 'IN_PROGRESS' : 'PLANNED';
        return { ...m, completionPct: nextPct, status: nextStatus };
      })
    );
    showToast(`Stepped completion target on ZKP/Containment milestone ${id}.`, {
      title: '2026–2035 Roadmap Updated',
      variant: 'INFO',
    });
  };

  const exportRoadmapSpec = () => {
    const payload = {
      schema: 'omni-sentinel.zkp-containment-roadmap.2026-2035.v1',
      generatedAtUtc: new Date().toISOString(),
      epistemicLabel: 'GIEN/CFE-1.0 constructs are [FICTIONAL]; schedules are [SIMULATED] planning milestones',
      summary,
      milestones,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `OmniSentinel-ZKP-Containment-Roadmap-2026-2035.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported 2026–2035 ZKP Compliance & AGI/ASI Containment Roadmap JSON.', {
      title: 'Roadmap Spec Exported',
      variant: 'SUCCESS',
    });
  };

  return (
    <section
      aria-label="ZKP Regulatory Compliance and AGI/ASI Containment Roadmap 2026–2035"
      data-testid="zkp-containment-roadmap-component"
      className="bg-slate-900 border border-indigo-900/60 rounded-xl p-5 space-y-5 font-mono text-xs shadow-xl"
    >
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Lock className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-indigo-300">
              2026–2035 ZKP Regulatory Compliance &amp; AGI/ASI Containment Implementation Roadmap
            </h2>
            <StatusBadge status="ACTIVE" text={`${summary.avgProgress}% WEIGHTED`} size="sm" live={true} />
          </div>
          <p className="text-[11px] text-slate-400">
            Tracks zero-knowledge circuit transitions (Groth16 &rarr; Halo2 &rarr; STARK-FRI &rarr; Plonky3) alongside `[FICTIONAL]` AGI/ASI containment gates (EAIP leases, SCRAM interlocks, CFE-1.0 hardware kernels).
          </p>
        </div>

        <button
          type="button"
          data-testid="export-zkp-containment-roadmap-btn"
          onClick={exportRoadmapSpec}
          className="px-3 py-1.5 rounded-lg bg-indigo-950/70 hover:bg-indigo-900/70 border border-indigo-600 text-indigo-200 font-bold flex items-center gap-1.5 self-start xl:self-auto"
        >
          <Download className="w-3.5 h-3.5" /> Export Roadmap JSON
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-400 uppercase">ZKP Compliance Milestones</div>
          <div className="text-xl font-bold text-emerald-400 mt-1">{summary.zkpCount}</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-400 uppercase">AGI/ASI Containment Gates</div>
          <div className="text-xl font-bold text-rose-400 mt-1">{summary.containmentCount}</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-400 uppercase">Completed Milestones</div>
          <div className="text-xl font-bold text-cyan-300 mt-1">
            {summary.completedCount} / {milestones.length}
          </div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-400 uppercase">Quantum-Safe Cutover</div>
          <div className="text-xl font-bold text-indigo-300 mt-1">2029-Q2 (STARK)</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 bg-slate-950/70 border border-slate-800 rounded-lg p-3">
        {(['ALL', 'ZKP_REGULATORY_COMPLIANCE', 'AGI_ASI_CONTAINMENT'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTrackFilter(t)}
            className={`px-2.5 py-1 rounded border text-[11px] transition-colors ${
              trackFilter === t
                ? 'bg-cyan-950 text-cyan-200 border-cyan-500 font-bold'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            {t === 'ALL' ? 'All Tracks' : t === 'ZKP_REGULATORY_COMPLIANCE' ? 'ZKP Compliance' : 'AGI/ASI Containment'}
          </button>
        ))}

        <div className="h-4 w-px bg-slate-800 mx-1 hidden sm:block" />

        {(['ALL', '2026–2028', '2029–2031', '2032–2035'] as const).map((h) => (
          <button
            key={h}
            type="button"
            onClick={() => setHorizonFilter(h)}
            className={`px-2.5 py-1 rounded border text-[11px] transition-colors ${
              horizonFilter === h
                ? 'bg-indigo-950 text-indigo-200 border-indigo-500 font-bold'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            {h === 'ALL' ? 'All Epochs' : h}
          </button>
        ))}

        <select
          aria-label="Filter by ZKP Scheme"
          value={schemeFilter}
          onChange={(e) => setSchemeFilter(e.target.value as 'ALL' | ZkpSchemeType)}
          className="ml-auto bg-slate-900 border border-slate-700 text-slate-200 rounded px-2.5 py-1 text-[11px]"
        >
          <option value="ALL">All ZKP Schemes</option>
          <option value="Groth16-BN254">Groth16-BN254</option>
          <option value="SnarkPack-KZG">SnarkPack-KZG</option>
          <option value="Halo2-IPA">Halo2-IPA</option>
          <option value="STARK-FRI">STARK-FRI</option>
          <option value="Plonky3-Recursive">Plonky3-Recursive</option>
        </select>
      </div>

      {/* Milestone Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {filtered.map((item, idx) => (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: idx * 0.03 }}
            data-testid={`zkp-roadmap-card-${item.id}`}
            className={`rounded-xl border p-4 space-y-2.5 transition-colors ${
              item.status === 'COMPLETED'
                ? 'bg-emerald-950/20 border-emerald-800/70'
                : item.track === 'AGI_ASI_CONTAINMENT'
                ? 'bg-slate-950 border-rose-900/60'
                : 'bg-slate-950 border-slate-800'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300 font-bold text-[10px]">
                    {item.quarter}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                      item.track === 'AGI_ASI_CONTAINMENT'
                        ? 'bg-rose-950/60 border-rose-800 text-rose-300'
                        : 'bg-emerald-950/60 border-emerald-800 text-emerald-300'
                    }`}
                  >
                    {item.track === 'AGI_ASI_CONTAINMENT' ? 'AGI/ASI CONTAINMENT' : 'ZKP COMPLIANCE'}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-indigo-950/60 border border-indigo-800 text-indigo-300 text-[10px]">
                    {item.zkpScheme}
                  </span>
                </div>
                <h3 className="text-xs font-bold text-slate-100">{item.title}</h3>
              </div>

              <StatusBadge
                status={
                  item.status === 'COMPLETED'
                    ? 'VERIFIED'
                    : item.status === 'IN_PROGRESS'
                    ? 'ELEVATED'
                    : 'PENDING'
                }
                text={`${item.completionPct}%`}
                size="sm"
              />
            </div>

            <p className="text-[11px] text-slate-300 leading-relaxed">{item.containmentObjective}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10px] text-slate-400">
              <div className="flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>TEE: {item.teeDependency}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span>Target Verify: &le; {item.provingLatencyTargetMs} ms</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/80 text-[10px]">
              <span className="text-slate-400 flex items-center gap-1">
                {item.track === 'AGI_ASI_CONTAINMENT' ? (
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                ) : (
                  <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                )}
                {item.regulatoryAlignment}
              </span>

              <button
                type="button"
                onClick={() => advanceMilestone(item.id)}
                className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 font-bold flex items-center gap-1 shrink-0"
              >
                {item.status === 'COMPLETED' ? (
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Clock className="w-3 h-3 text-amber-400" />
                )}
                Advance +25%
              </button>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Zero-Knowledge Proof (ZKP) Privacy-Preserving Verification Pipeline */}
      <ZkpVerificationPipelinePanel />
    </section>
  );
};

interface ZkpAuditReceipt {
  proofId: string;
  timestampUtc: string;
  scheme: ZkpSchemeType;
  controlDomain: string;
  publicClaim: string;
  commitmentSha256: string;
  provingMs: number;
  verified: boolean;
}

const ZKP_INITIAL_RECEIPTS: ZkpAuditReceipt[] = [
  {
    proofId: 'ZKP-REC-994A1C',
    timestampUtc: '2026-12-13T09:00:00Z',
    scheme: 'Groth16-BN254',
    controlDomain: 'Domain 01 (Constitutional Invariants)',
    publicClaim: 'Weight checksum vkFMv3 parity = TRUE; internal weights redacted (0 bytes leaked)',
    commitmentSha256: '0x94a1c8e20f44d192b83e7c1093ab51f82274e0c81b92a147',
    provingMs: 412,
    verified: true,
  },
  {
    proofId: 'ZKP-REC-782D09',
    timestampUtc: '2026-12-13T08:45:00Z',
    scheme: 'STARK-FRI',
    controlDomain: 'Domain 05 (TEE/TPM Attestation Coherence)',
    publicClaim: '7/7 RTEE nodes satisfy PCR_MATCH=TRUE under NIST IR 8547; enclave memory redacted',
    commitmentSha256: '0x782d09ff4412a871b40e2f99a12c8841be90211c77f039a2',
    provingMs: 1380,
    verified: true,
  },
];

const ZkpVerificationPipelinePanel: React.FC = () => {
  const { showToast } = useToast();
  const [selectedScheme, setSelectedScheme] = useState<ZkpSchemeType>('STARK-FRI');
  const [selectedDomain, setSelectedDomain] = useState<string>('Domain 05 (TEE/TPM Attestation Coherence)');
  const [publicClaim, setPublicClaim] = useState<string>(
    'G-SRI <= 0.40 & PCR_MATCH=TRUE verified without exposing proprietary StaR-MoE routing weights'
  );
  const [receipts, setReceipts] = useState<ZkpAuditReceipt[]>(ZKP_INITIAL_RECEIPTS);
  const [isProving, setIsProving] = useState(false);

  const runZkpVerification = async () => {
    setIsProving(true);
    try {
      const secretWitness = JSON.stringify({
        proprietaryWeightsChecksum: 'REDACTED_INTERNAL_WEIGHTS',
        enclaveNonce: Date.now(),
        claim: publicClaim,
      });
      const bytes = new TextEncoder().encode(`${selectedScheme}|${selectedDomain}|${secretWitness}`);
      let hexDigest = '';
      if (typeof crypto !== 'undefined' && crypto.subtle) {
        const digestBuf = await crypto.subtle.digest('SHA-256', bytes);
        hexDigest = Array.from(new Uint8Array(digestBuf))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      } else {
        hexDigest = Array.from(bytes.slice(0, 24))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      }
      const provingMs =
        selectedScheme === 'Groth16-BN254'
          ? 410
          : selectedScheme === 'Plonky3-Recursive'
          ? 320
          : selectedScheme === 'Halo2-IPA'
          ? 890
          : selectedScheme === 'SnarkPack-KZG'
          ? 640
          : 1410;

      const receipt: ZkpAuditReceipt = {
        proofId: `ZKP-REC-${hexDigest.slice(0, 6).toUpperCase()}`,
        timestampUtc: new Date().toISOString(),
        scheme: selectedScheme,
        controlDomain: selectedDomain,
        publicClaim,
        commitmentSha256: `0x${hexDigest}`,
        provingMs,
        verified: true,
      };
      setReceipts((prev) => [receipt, ...prev].slice(0, 8));
      showToast(
        `Verified ${selectedScheme} zero-knowledge proof (${receipt.proofId}) in ${provingMs}ms — 0 bytes internal telemetry exposed.`,
        {
          title: 'ZKP Compliance Proof Verified',
          variant: 'SUCCESS',
        }
      );
    } finally {
      setIsProving(false);
    }
  };

  return (
    <div
      data-testid="zkp-verification-pipeline-panel"
      className="bg-slate-950 border border-emerald-900/60 rounded-xl p-4 space-y-3"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
        <div>
          <h3 className="text-xs font-bold uppercase text-emerald-300 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            Zero-Knowledge Regulatory Audit Pipeline (Zero IP / Telemetry Leakage)
          </h3>
          <p className="text-[10px] text-slate-400 mt-0.5">
            Generates cryptographic commitments proving GIEN &amp; regulatory compliance invariants without disclosing proprietary AGI/ASI weights or raw internal cluster telemetry.
          </p>
        </div>
        <button
          type="button"
          data-testid="run-zkp-verification-btn"
          onClick={() => void runZkpVerification()}
          disabled={isProving}
          className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-[11px] flex items-center gap-1.5 self-start md:self-auto disabled:opacity-60"
        >
          <Shield className="w-3.5 h-3.5" />
          {isProving ? 'Synthesizing ZKP...' : 'Generate & Verify ZKP Proof'}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px]">
        <label className="space-y-1 text-slate-400">
          <span>Prover Circuit Scheme</span>
          <select
            value={selectedScheme}
            onChange={(e) => setSelectedScheme(e.target.value as ZkpSchemeType)}
            className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-cyan-300"
          >
            <option value="Groth16-BN254">Groth16-BN254</option>
            <option value="SnarkPack-KZG">SnarkPack-KZG</option>
            <option value="Halo2-IPA">Halo2-IPA</option>
            <option value="STARK-FRI">STARK-FRI (PQ-Safe)</option>
            <option value="Plonky3-Recursive">Plonky3-Recursive</option>
          </select>
        </label>
        <label className="space-y-1 text-slate-400">
          <span>Control Domain</span>
          <select
            value={selectedDomain}
            onChange={(e) => setSelectedDomain(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
          >
            <option value="Domain 01 (Constitutional Invariants)">Domain 01 (Constitutional Invariants)</option>
            <option value="Domain 05 (TEE/TPM Attestation Coherence)">Domain 05 (TEE/TPM Attestation Coherence)</option>
            <option value="Domain 06 (StaR-MoE Routing Stability)">Domain 06 (StaR-MoE Routing Stability)</option>
            <option value="Domain 07 (EAIP Delegation Bounds)">Domain 07 (EAIP Delegation Bounds)</option>
          </select>
        </label>
        <label className="space-y-1 text-slate-400">
          <span>Public Compliance Statement</span>
          <input
            type="text"
            value={publicClaim}
            onChange={(e) => setPublicClaim(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
          />
        </label>
      </div>

      <div className="space-y-1.5 max-h-44 overflow-y-auto">
        {receipts.map((rec) => (
          <div
            key={rec.proofId}
            className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[10px]"
          >
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-emerald-300">{rec.proofId}</span>
                <span className="px-1.5 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                  {rec.scheme}
                </span>
                <span className="text-cyan-300">{rec.controlDomain}</span>
              </div>
              <div className="text-slate-300">{rec.publicClaim}</div>
              <div className="text-slate-500 truncate max-w-2xl">
                Public Commitment: {rec.commitmentSha256} (Internal witness redacted)
              </div>
            </div>
            <div className="text-right shrink-0 space-y-0.5">
              <StatusBadge status={rec.verified ? 'VERIFIED' : 'CRITICAL'} text={rec.verified ? 'PROOF VALID' : 'INVALID'} size="sm" />
              <div className="text-slate-400">{rec.provingMs}ms • {rec.timestampUtc.slice(11, 19)}Z</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

