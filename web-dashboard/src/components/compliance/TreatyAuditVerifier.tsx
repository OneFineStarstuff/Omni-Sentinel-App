import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Scale,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Code2,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

interface TlaProofRecord {
  invariantId: string;
  treatyStandard: 'CFE-1.0' | 'Protocol SGR-028';
  title: string;
  checker: 'Apalache v0.45' | 'TLC v2.18';
  statesExplored: string;
  boundedDepth: number;
  status: 'PASSED' | 'FAILED';
  durationMs: number;
  verifierContractName: string;
  verifierContractAddress: string;
  transcriptRegistryRoot: string;
  txHash: string;
  traceSnippet: string[];
}

const TLA_PROOF_RECORDS: TlaProofRecord[] = [
  {
    invariantId: 'CI-001',
    treatyStandard: 'CFE-1.0',
    title: 'No Uncontained Self-Modification Without Quorum Lock',
    checker: 'Apalache v0.45',
    statesExplored: '1,482,900',
    boundedDepth: 64,
    status: 'PASSED',
    durationMs: 412,
    verifierContractName: 'InterventionProofVerifier.sol',
    verifierContractAddress: '0x71C9...4F2A901E',
    transcriptRegistryRoot: '0x9f8e7d6c5b4a...3f2e1d0c',
    txHash: '0x44a9c01f...92bc11e0',
    traceSnippet: [
      'State 1: agentWeightsHash = H_golden /\\ quorumSigned = FALSE',
      'State 2: selfModifyReq -> Guard(quorumSigned == TRUE) = FALSE (BLOCKED)',
      'Invariant CI-001 holds across all k=64 symbolic transitions.',
    ],
  },
  {
    invariantId: 'CI-007',
    treatyStandard: 'CFE-1.0',
    title: 'SCRAM Cgroup Freeze Latency <= 50ms Under S_sys >= 0.85',
    checker: 'TLC v2.18',
    statesExplored: '894,120',
    boundedDepth: 48,
    status: 'PASSED',
    durationMs: 288,
    verifierContractName: 'InterventionProofVerifier.sol',
    verifierContractAddress: '0x71C9...4F2A901E',
    transcriptRegistryRoot: '0x3b2a1f0e9d8c...7b6a5f4e',
    txHash: '0x81d02c4b...73a910cc',
    traceSnippet: [
      'State 14: S_sys := 0.851 /\\ cgroupState = RUNNING',
      'State 15: Next -> SCRAM_Latch_Triggered /\\ elapsedMs <= 48',
      'State 16: cgroupState = FROZEN (Safety property satisfied)',
    ],
  },
  {
    invariantId: 'CI-014',
    treatyStandard: 'Protocol SGR-028',
    title: 'Dual-PQC WORM Batch Continuity & Non-Equivocation',
    checker: 'Apalache v0.45',
    statesExplored: '2,104,550',
    boundedDepth: 64,
    status: 'PASSED',
    durationMs: 530,
    verifierContractName: 'TranscriptRegistryVerifier.sol',
    verifierContractAddress: '0x9A4E...881B2C3D',
    transcriptRegistryRoot: '0x7c6b5a4f3e2d...1c0b9a8f',
    txHash: '0x99ef01ba...42bc881a',
    traceSnippet: [
      'State 8: batchIndex = N /\\ prevHash = MerkleHead[N-1]',
      'State 9: CommitBatch -> sig_ML_DSA_87 /\\ sig_SLH_DSA verified',
      'No fork or equivocation reachable under Protocol SGR-028.',
    ],
  },
  {
    invariantId: 'CI-022',
    treatyStandard: 'Protocol SGR-028',
    title: 'Relativistic Light-Cone Quorum Hysteresis Guard',
    checker: 'TLC v2.18',
    statesExplored: '612,400',
    boundedDepth: 40,
    status: 'PASSED',
    durationMs: 315,
    verifierContractName: 'InterventionProofVerifier.sol',
    verifierContractAddress: '0x71C9...4F2A901E',
    transcriptRegistryRoot: '0x5d4c3b2a1f0e...9d8c7b6a',
    txHash: '0x62c119af...118b7e02',
    traceSnippet: [
      'State 11: linkLatency = 1320s (Cis-Lunar Delay) /\\ mode = ELEVATED',
      'State 12: CooldownTimer < 4h -> DeescalateTransition DISABLED',
      'Hysteresis lock invariant verified.',
    ],
  },
];

export const TreatyAuditVerifier: React.FC = () => {
  const { showToast } = useToast();
  const [treatyFilter, setTreatyFilter] = useState<'ALL' | 'CFE-1.0' | 'Protocol SGR-028'>('ALL');
  const [simulateCounterexample, setSimulateCounterexample] = useState(false);
  const [selectedProofId, setSelectedProofId] = useState<string>('CI-001');

  const records = TLA_PROOF_RECORDS.map((r) =>
    simulateCounterexample && r.invariantId === 'CI-022'
      ? {
          ...r,
          status: 'FAILED' as const,
          traceSnippet: [
            'COUNTEREXAMPLE TRACE (Simulated Drill):',
            'State 11: linkLatency = 1320s /\\ prematureDeescalateFlag = TRUE',
            'VIOLATION: Hysteresis cooldown bypassed -> InterventionProofVerifier REVERTED!',
          ],
        }
      : r
  ).filter((r) => treatyFilter === 'ALL' || r.treatyStandard === treatyFilter);

  const selectedProof =
    records.find((r) => r.invariantId === selectedProofId) || records[0];

  const passedCount = records.filter((r) => r.status === 'PASSED').length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      data-testid="treaty-audit-verifier"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Scale className="w-4 h-4 text-indigo-400" />
            <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-indigo-300">
              Treaty Audit Verifier — CFE-1.0 &amp; Protocol SGR-028 TLA+ &amp; Smart Contract Proofs
            </h2>
            <StatusBadge
              status={passedCount === records.length ? 'VERIFIED' : 'CRITICAL'}
              text={`${passedCount}/${records.length} PROOFS PASSED`}
              size="sm"
            />
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Interactive TLA+ symbolic/model-checker results viewer linked to on-chain Intervention Proof Verifier and Transcript Registry smart contracts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          {(['ALL', 'CFE-1.0', 'Protocol SGR-028'] as const).map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setTreatyFilter(tf)}
              className={`px-2.5 py-1 rounded border transition-colors ${
                treatyFilter === tf
                  ? 'bg-indigo-950 text-indigo-300 border-indigo-500 font-bold'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {tf}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSimulateCounterexample((prev) => !prev)}
            className={`px-2.5 py-1 rounded border transition-colors ${
              simulateCounterexample
                ? 'bg-rose-950 text-rose-300 border-rose-500 font-bold'
                : 'bg-slate-950 text-amber-300 border-amber-800/70 hover:bg-amber-950/30'
            }`}
          >
            {simulateCounterexample ? 'Reset Proof Baseline' : 'Simulate Failed TLA+ Proof'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 space-y-2 font-mono text-xs">
          {records.map((rec) => {
            const isSelected = selectedProof?.invariantId === rec.invariantId;
            return (
              <button
                key={rec.invariantId}
                type="button"
                onClick={() => setSelectedProofId(rec.invariantId)}
                className={`w-full text-left p-3.5 rounded-xl border transition-all space-y-1.5 ${
                  isSelected
                    ? 'bg-indigo-950/50 border-indigo-400'
                    : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {rec.status === 'PASSED' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    )}
                    <span className="font-bold text-indigo-300">{rec.invariantId}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300">
                      {rec.treatyStandard}
                    </span>
                  </div>
                  <StatusBadge
                    status={rec.status === 'PASSED' ? 'VERIFIED' : 'CRITICAL'}
                    text={rec.status}
                    size="sm"
                  />
                </div>
                <div className="font-semibold text-slate-100">{rec.title}</div>
                <div className="text-[11px] text-slate-400 flex flex-wrap justify-between gap-2">
                  <span>{rec.checker} (k={rec.boundedDepth}, {rec.statesExplored} states)</span>
                  <span className="text-cyan-300">{rec.verifierContractName}</span>
                </div>
              </button>
            );
          })}
        </div>

        {selectedProof && (
          <div className="lg:col-span-6 bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-4 font-mono text-xs flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-indigo-300 font-bold flex items-center gap-1.5">
                  <Terminal className="w-4 h-4" />
                  TLA+ Execution Trace — {selectedProof.invariantId}
                </span>
                <span className="text-[11px] text-slate-400">
                  {selectedProof.checker} • {selectedProof.durationMs} ms
                </span>
              </div>

              <div className="bg-black/60 border border-slate-800 rounded-lg p-3 space-y-1.5 text-[11px]">
                {selectedProof.traceSnippet.map((line, i) => (
                  <div
                    key={i}
                    className={
                      selectedProof.status === 'FAILED' && i > 0
                        ? 'text-rose-300'
                        : 'text-emerald-300'
                    }
                  >
                    {line}
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-slate-900/90 border border-indigo-500/30 rounded-lg p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-cyan-300 uppercase flex items-center gap-1.5">
                  <Code2 className="w-3.5 h-3.5" />
                  Linked Intervention Proof Verifier Contract
                </span>
                <span className="text-[10px] text-emerald-400 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> Groth16 On-Chain Anchored
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-500 block">Contract</span>
                  <span className="text-slate-100 font-bold">{selectedProof.verifierContractName}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Address</span>
                  <span className="text-cyan-300">{selectedProof.verifierContractAddress}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Transcript Registry Root</span>
                  <span className="text-slate-300">{selectedProof.transcriptRegistryRoot}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Latest Proof Tx</span>
                  <span className="text-emerald-400">{selectedProof.txHash}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  showToast(
                    `Verified on-chain proof calldata for ${selectedProof.invariantId} on ${selectedProof.verifierContractName}.`,
                    {
                      title: 'Smart Contract Proof Commitment Verified',
                      variant: selectedProof.status === 'PASSED' ? 'SUCCESS' : 'CRITICAL',
                      detail: `Contract: ${selectedProof.verifierContractAddress} | Tx: ${selectedProof.txHash}`,
                    }
                  )
                }
                className="w-full mt-1 px-3 py-1.5 rounded bg-indigo-950 hover:bg-indigo-900 text-indigo-200 border border-indigo-600 text-[11px] font-bold flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Inspect Intervention Proof Verifier Calldata ({selectedProof.txHash})
              </button>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};
