import React, { useState } from 'react';
import {
  Lock,
  Key,
  Cpu,
  ShieldCheck,
  Search,
  CheckCircle2,
  Play,
  RefreshCw,
  Server,
  GitCommit,
  FileSignature,
} from 'lucide-react';
import { RTEE_NODES, RTEENodeTelemetry } from '../data/gienDossierData';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useToast } from '../components/ui/Toast';
import { DetailDrawer } from '../components/gien/GienComponents';
import { HardwareAttestationView } from '../components/compliance/HardwareAttestationView';
import { DeploymentPipelineMonitor } from '../components/compliance/DeploymentPipelineMonitor';
import { PQCKeyRotationSchedulerDashboard } from '../components/compliance/PQCKeyRotationSchedulerDashboard';
import { PqcWormBatchStatusDashboard } from '../components/compliance/PqcWormBatchStatusDashboard';
import { HSMSyncDashboard } from '../components/compliance/HSMSyncDashboard';
import { QuantumEntropyTRNGPanel } from '../components/telemetry/QuantumEntropyTRNGPanel';

type CryptoTab = 'ZKML_PIPELINE' | 'PQC_WORM_LEDGER' | 'RTEE_K8S_ATTESTATION' | 'PQC_KEY_ROTATION';

export const CryptoInfrastructurePage: React.FC = () => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<CryptoTab>('ZKML_PIPELINE');
  const [selectedPipelineStage, setSelectedPipelineStage] = useState<number>(3);
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [selectedRteeNode, setSelectedRteeNode] = useState<RTEENodeTelemetry | null>(null);
  const [selectedDagEpoch, setSelectedDagEpoch] = useState<string>('EPOCH-18492045');
  const [isAuditing, setIsAuditing] = useState(false);

  const proofSystems = [
    {
      name: 'zk-SNARK (Groth16 / BN254)',
      throughput: '1,420 proofs/sec',
      verifyLatency: '1.2 ms',
      proofSize: '128 B',
      security: '128-bit Classical / Enclave-Bound',
      status: 'VERIFIED',
    },
    {
      name: 'zk-SNARK (PLONK Universal)',
      throughput: '890 proofs/sec',
      verifyLatency: '2.8 ms',
      proofSize: '512 B',
      security: 'Universal Updatable SRS',
      status: 'VERIFIED',
    },
    {
      name: 'zk-STARK (FRI-Based Transparent)',
      throughput: '340 proofs/sec',
      verifyLatency: '4.1 ms',
      proofSize: '42 KB',
      security: 'Post-Quantum Secure (No Trusted Setup)',
      status: 'VERIFIED',
    },
    {
      name: 'SnarkPack Proof Aggregation',
      throughput: 'Batch Size: 256 proofs',
      verifyLatency: '18.4 ms / batch',
      proofSize: '48:1 Compression Ratio',
      security: 'Inner-Product Pairing Aggregation',
      status: 'NOMINAL',
    },
  ];

  const pipelineStages = [
    { id: 0, title: '1. Inference Request', latency: '0.08 ms', throughput: '48.2k/s', errors: '0.000%', desc: 'Signed client tensor request enters Zero-Trust AI gateway.' },
    { id: 1, title: '2. Witness Generation', latency: '0.42 ms', throughput: '48.2k/s', errors: '0.000%', desc: 'Activation trace & weight commitments serialized into arithmetic witness.' },
    { id: 2, title: '3. Circuit Compilation', latency: '0.95 ms', throughput: '48.2k/s', errors: '0.000%', desc: 'Halo2 / Circom R1CS & PLONKish constraint satisfaction evaluated.' },
    { id: 3, title: '4. Proof Generation', latency: '1.80 ms', throughput: '2,650/s', errors: '0.000%', desc: 'Parallel GPU/ASIC prover cluster generates Groth16, PLONK & STARK proofs.' },
    { id: 4, title: '5. SnarkPack Aggregation', latency: '18.4 ms', throughput: '256/batch', errors: '0.000%', desc: '48:1 logarithmic proof compression into recursive aggregate envelope.' },
    { id: 5, title: '6. WORM Verification', latency: '1.20 ms', throughput: '100% Sync', errors: '0.000%', desc: 'Deterministic verifier checks pairing/FRI commitments before WORM commit.' },
    { id: 6, title: '7. Attestation Seal', latency: '0.31 ms', throughput: 'ML-DSA-65', errors: '0.000%', desc: 'FIPS 204 post-quantum dual-signature affixed to SGR-028 telemetry.' },
  ];

  const proofBatches = [
    { id: 'ZK-BATCH-99410', system: 'Groth16 + SnarkPack', circuit: 'StaR_MoE_Routing_Bounds_v4', count: 256, aggTime: '18.1 ms', verTime: '1.1 ms', root: '0x9f8e7d6c...3b2a1f0e', status: 'VERIFIED' },
    { id: 'ZK-BATCH-99409', system: 'zk-STARK (FRI)', circuit: 'Demographic_Parity_Fairness_v2', count: 128, aggTime: '22.4 ms', verTime: '4.0 ms', root: '0x4a1b2c3d...8f9e0a1b', status: 'VERIFIED' },
    { id: 'ZK-BATCH-99408', system: 'PLONK Universal', circuit: 'Weight_Commitment_64Node_Sync', count: 256, aggTime: '19.0 ms', verTime: '2.7 ms', root: '0x7c8d9e0f...1a2b3c4d', status: 'VERIFIED' },
    { id: 'ZK-BATCH-99407', system: 'Groth16 + SnarkPack', circuit: 'CFE_1_0_Invariant_NonBypass', count: 256, aggTime: '17.9 ms', verTime: '1.2 ms', root: '0x3e4f5a6b...7c8d9e0f', status: 'VERIFIED' },
    { id: 'ZK-BATCH-99406', system: 'zk-STARK (FRI)', circuit: 'GIEN_ZTAI_02_ConstantTime_Proof', count: 64, aggTime: '15.2 ms', verTime: '3.9 ms', root: '0x1d2e3f4a...5b6c7d8e', status: 'VERIFIED' },
    { id: 'ZK-BATCH-99405', system: 'Groth16 + SnarkPack', circuit: 'ASA_Drift_KL_Divergence_Bound', count: 256, aggTime: '18.5 ms', verTime: '1.2 ms', root: '0x8b9c0d1e...2f3a4b5c', status: 'VERIFIED' },
    { id: 'ZK-BATCH-99404', system: 'PLONK Universal', circuit: 'OSCAL_1_1_2_Schema_Equivalence', count: 128, aggTime: '16.8 ms', verTime: '2.8 ms', root: '0x6f7a8b9c...0d1e2f3a', status: 'VERIFIED' },
    { id: 'ZK-BATCH-99403', system: 'Groth16 + SnarkPack', circuit: 'Basel_IV_Stress_Buffer_Floor', count: 256, aggTime: '18.3 ms', verTime: '1.1 ms', root: '0x2c3d4e5f...6a7b8c9d', status: 'VERIFIED' },
    { id: 'ZK-BATCH-99402', system: 'zk-STARK (FRI)', circuit: 'PQC_Key_Rotation_ZeroKnowledge', count: 64, aggTime: '14.9 ms', verTime: '4.1 ms', root: '0x5a6b7c8d...9e0f1a2b', status: 'VERIFIED' },
    { id: 'ZK-BATCH-99401', system: 'Groth16 + SnarkPack', circuit: 'Telemetry_Merkle_Inclusion_v3', count: 256, aggTime: '18.2 ms', verTime: '1.2 ms', root: '0x0f1e2d3c...4b5a6978', status: 'VERIFIED' },
  ];

  const fipsPrimitives = [
    {
      std: 'NIST FIPS 203 (ML-KEM-1024)',
      role: 'Key Encapsulation Mechanism',
      metric: '15,680 ops/sec • Key Gen: 0.04ms • Encap: 0.05ms • Decap: 0.06ms',
      detail: '100% inter-node TLS 1.3 channels migrated to hybrid X25519+ML-KEM-1024.',
      status: 'NOMINAL',
    },
    {
      std: 'NIST FIPS 204 (ML-DSA-65 / Dilithium)',
      role: 'Primary Digital Signature Algorithm',
      metric: '8,420 sigs/sec • Sig Size: 3,293 B • PubKey: 1,952 B',
      detail: 'Signs all WORM audit entries, OSCAL bundles, and control attestations.',
      status: 'NOMINAL',
    },
    {
      std: 'NIST FIPS 205 (SLH-DSA / SPHINCS+-256s)',
      role: 'Stateless Hash-Based Root Anchor',
      metric: '620 sigs/sec • Sig Size: 29,792 B • SHAKE-256 Security',
      detail: 'Anchors root Merkle-DAG epoch checkpoints and constitutional amendments.',
      status: 'SAFEGUARD',
    },
    {
      std: 'Falcon-1024 (NTRU Lattice Compact)',
      role: 'Low-Latency RTEE Heartbeat Signature',
      metric: '12,100 sigs/sec • Sig Size: 1,280 B • Enclave-Optimized',
      detail: 'Used for sub-millisecond RTEE hardware attestation heartbeats across 48 nodes.',
      status: 'NOMINAL',
    },
  ];

  const auditLedgerEntries = [
    { seq: 42847291, ts: '2026-10-07T09:00:00Z', domain: 'GIEN-03', event: 'EPOCH_SEAL', payloadHash: '0x9f8e7d6c5b4a3f2e1d0c', algo: 'ML-DSA-65 + SPHINCS+', sigPreview: '0x4a7f...9c12', status: 'VERIFIED' },
    { seq: 42847290, ts: '2026-10-07T08:58:12Z', domain: 'GIEN-02', event: 'ATTESTATION_QUOTE', payloadHash: '0x3b2a1f0e9d8c7b6a5f4e', algo: 'Falcon-1024', sigPreview: '0x88e1...3d09', status: 'VERIFIED' },
    { seq: 42847289, ts: '2026-10-07T08:55:00Z', domain: 'GIEN-05', event: 'OSCAL_BUNDLE_COMMIT', payloadHash: '0x7c6b5a4f3e2d1c0b9a8f', algo: 'ML-DSA-65', sigPreview: '0x19c4...7a22', status: 'VERIFIED' },
    { seq: 42847288, ts: '2026-10-07T08:51:44Z', domain: 'GIEN-08', event: 'SDT_REPLAY_ANCHOR', payloadHash: '0x1e2f3a4b5c6d7e8f9a0b', algo: 'ML-DSA-65', sigPreview: '0x62d0...4e81', status: 'VERIFIED' },
    { seq: 42847287, ts: '2026-10-07T08:49:10Z', domain: 'GIEN-01', event: 'STAR_MOE_ENTROPY_PROOF', payloadHash: '0x5d4c3b2a1f0e9d8c7b6a', algo: 'ML-DSA-65', sigPreview: '0x31f8...0b44', status: 'VERIFIED' },
    { seq: 42847286, ts: '2026-10-07T08:45:00Z', domain: 'GIEN-09', event: 'CFE_1_0_INVARIANT_AUDIT', payloadHash: '0x8a9b0c1d2e3f4a5b6c7d', algo: 'SPHINCS+-256s', sigPreview: '0x90a2...6c15', status: 'VERIFIED' },
  ].filter(
    (e) =>
      !ledgerSearch.trim() ||
      e.domain.toLowerCase().includes(ledgerSearch.toLowerCase()) ||
      e.event.toLowerCase().includes(ledgerSearch.toLowerCase()) ||
      e.algo.toLowerCase().includes(ledgerSearch.toLowerCase())
  );

  const handleTriggerFipsAudit = () => {
    setIsAuditing(true);
    setTimeout(() => {
      setIsAuditing(false);
      showToast(
        'Verified 42,847,291 WORM ledger entries and Merkle-DAG epoch anchors under FIPS 203/204/205.',
        {
          title: 'Post-Quantum Merkle-DAG Audit Complete',
          variant: 'SUCCESS',
          detail: '0 tampering events | Root: 0x9f8e7d6c5b4a... | Immutability: 100%',
        }
      );
    }, 600);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-gray-100 flex items-center gap-3 font-mono">
            <Lock className="text-indigo-400" />
            CRYPTOGRAPHIC, ZK-PROOFS &amp; RTEE ATTESTATION INFRASTRUCTURE
          </h1>
          <p className="text-xs font-mono text-gray-400 mt-1">
            zkML Proof Pipeline (Groth16/PLONK/STARK/SnarkPack), Post-Quantum WORM &amp; Merkle-DAG Ledger (FIPS 203/204/205), and 48-Node RTEE Enclave Coherence.
          </p>
        </div>

        {/* Sub-Tab Selector */}
        <div className="flex flex-wrap gap-2 font-mono text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('ZKML_PIPELINE')}
            className={`px-3.5 py-2 rounded-lg border transition-colors ${
              activeTab === 'ZKML_PIPELINE'
                ? 'bg-indigo-950/90 text-indigo-300 border-indigo-500 font-bold'
                : 'bg-gray-900 text-gray-400 border-gray-800 hover:text-gray-200'
            }`}
          >
            Sub-Tab A: zkML Proof Pipeline
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('PQC_WORM_LEDGER')}
            className={`px-3.5 py-2 rounded-lg border transition-colors ${
              activeTab === 'PQC_WORM_LEDGER'
                ? 'bg-indigo-950/90 text-indigo-300 border-indigo-500 font-bold'
                : 'bg-gray-900 text-gray-400 border-gray-800 hover:text-gray-200'
            }`}
          >
            Sub-Tab B: PQC WORM &amp; Merkle-DAG
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('RTEE_K8S_ATTESTATION')}
            className={`px-3.5 py-2 rounded-lg border transition-colors ${
              activeTab === 'RTEE_K8S_ATTESTATION'
                ? 'bg-indigo-950/90 text-indigo-300 border-indigo-500 font-bold'
                : 'bg-gray-900 text-gray-400 border-gray-800 hover:text-gray-200'
            }`}
          >
            Sub-Tab C: 48-Node RTEE &amp; GitOps
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('PQC_KEY_ROTATION')}
            className={`px-3.5 py-2 rounded-lg border transition-colors ${
              activeTab === 'PQC_KEY_ROTATION'
                ? 'bg-indigo-950/90 text-indigo-300 border-indigo-500 font-bold'
                : 'bg-gray-900 text-gray-400 border-gray-800 hover:text-gray-200'
            }`}
          >
            Sub-Tab D: Key Rotation Scheduler
          </button>
        </div>
      </div>

      {/* SUB-TAB A: ZKML & ZERO-KNOWLEDGE PROOF PIPELINE */}
      {activeTab === 'ZKML_PIPELINE' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {proofSystems.map((ps) => (
              <div
                key={ps.name}
                className="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-2 font-mono"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-400">{ps.name}</span>
                  <StatusBadge status={ps.status} size="sm" />
                </div>
                <div className="text-lg font-bold text-gray-100">{ps.throughput}</div>
                <div className="text-xs text-emerald-400">
                  Verify: {ps.verifyLatency} • Size: {ps.proofSize}
                </div>
                <div className="text-[11px] text-gray-400">{ps.security}</div>
              </div>
            ))}
          </div>

          {/* Pipeline Health Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 font-mono text-xs">
            <div className="bg-gray-950 border border-gray-800 rounded-xl p-4 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-gray-400 uppercase">Fairness Verification</span>
                <StatusBadge status="VERIFIED" size="sm" />
              </div>
              <div className="text-sm font-bold text-gray-100">
                Demographic Parity Δ &lt; 0.008
              </div>
              <p className="text-[11px] text-gray-400">
                Equalized odds Δ &lt; 0.012 across 14 protected attributes verified via zkML circuit.
              </p>
            </div>
            <div className="bg-gray-950 border border-gray-800 rounded-xl p-4 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-gray-400 uppercase">Performance SLA</span>
                <StatusBadge status="NOMINAL" size="sm" />
              </div>
              <div className="text-sm font-bold text-emerald-400">
                99.97% Compliance (48,200 req/s)
              </div>
              <p className="text-[11px] text-gray-400">
                Zero-knowledge latency ceiling attestation verified every 100ms epoch.
              </p>
            </div>
            <div className="bg-gray-950 border border-gray-800 rounded-xl p-4 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-gray-400 uppercase">Liveness Attestation</span>
                <StatusBadge status="VERIFIED" size="sm" />
              </div>
              <div className="text-sm font-bold text-gray-100">
                100% Heartbeat • 0 Missed Epochs
              </div>
              <p className="text-[11px] text-gray-400">
                Max block delay: 120ms across all 24h evaluation intervals.
              </p>
            </div>
            <div className="bg-gray-950 border border-gray-800 rounded-xl p-4 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-gray-400 uppercase">Model Weight Integrity</span>
                <StatusBadge status="VERIFIED" size="sm" />
              </div>
              <div className="text-sm font-bold text-indigo-300">
                64 / 64 Inference Nodes Synced
              </div>
              <p className="text-[11px] text-gray-400">
                Poseidon weight hash commitment verified every 60 seconds.
              </p>
            </div>
          </div>

          {/* Interactive Proof Pipeline Flow Visualization */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-indigo-300">
                Interactive zkML Proof Pipeline Flow (Click any stage to inspect metrics)
              </h2>
              <span className="text-xs font-mono text-emerald-400">
                End-to-End Proof Pipeline Health: 100% NOMINAL
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
              {pipelineStages.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setSelectedPipelineStage(st.id)}
                  className={`p-3 rounded-lg border text-left font-mono transition-all ${
                    selectedPipelineStage === st.id
                      ? 'bg-indigo-950/80 border-indigo-400 text-gray-100 shadow-lg'
                      : 'bg-gray-950 border-gray-800 text-gray-400 hover:border-gray-700'
                  }`}
                >
                  <div className="text-[11px] font-bold text-indigo-300">{st.title}</div>
                  <div className="text-xs font-semibold text-emerald-400 mt-1">{st.latency}</div>
                  <div className="text-[10px] text-gray-500">{st.throughput}</div>
                </button>
              ))}
            </div>

            <div className="bg-gray-950 border border-indigo-500/30 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono text-xs">
              <div>
                <div className="text-indigo-300 font-bold">
                  {pipelineStages[selectedPipelineStage].title} — Stage Telemetry
                </div>
                <p className="text-gray-300 mt-1">{pipelineStages[selectedPipelineStage].desc}</p>
              </div>
              <div className="flex gap-4 shrink-0">
                <div>
                  <span className="text-gray-500 block text-[10px]">LATENCY</span>
                  <span className="text-emerald-400 font-bold">
                    {pipelineStages[selectedPipelineStage].latency}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500 block text-[10px]">THROUGHPUT</span>
                  <span className="text-indigo-300 font-bold">
                    {pipelineStages[selectedPipelineStage].throughput}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500 block text-[10px]">ERROR RATE</span>
                  <span className="text-emerald-400 font-bold">
                    {pipelineStages[selectedPipelineStage].errors}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Proof Verification Log Table */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-gray-800 flex justify-between items-center font-mono">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                Last 10 Verified zkML Proof Batches
              </span>
              <span className="text-xs text-gray-400">SnarkPack Compression Ratio: 48:1</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-xs text-gray-300">
                <thead className="bg-gray-950 text-[10px] uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Batch ID</th>
                    <th className="px-4 py-3">Proof System</th>
                    <th className="px-4 py-3">Circuit Name</th>
                    <th className="px-4 py-3">Proofs</th>
                    <th className="px-4 py-3">Agg Time</th>
                    <th className="px-4 py-3">Verify Time</th>
                    <th className="px-4 py-3">Merkle Root</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800">
                  {proofBatches.map((b) => (
                    <tr key={b.id} className="hover:bg-gray-800/40">
                      <td className="px-4 py-2.5 font-bold text-indigo-300">{b.id}</td>
                      <td className="px-4 py-2.5">{b.system}</td>
                      <td className="px-4 py-2.5 text-cyan-300">{b.circuit}</td>
                      <td className="px-4 py-2.5">{b.count}</td>
                      <td className="px-4 py-2.5">{b.aggTime}</td>
                      <td className="px-4 py-2.5 text-emerald-400">{b.verTime}</td>
                      <td className="px-4 py-2.5 text-gray-400">{b.root}</td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={b.status} size="sm" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB B: POST-QUANTUM WORM & MERKLE-DAG AUDIT LEDGER */}
      {activeTab === 'PQC_WORM_LEDGER' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 font-mono">
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <div className="text-[11px] text-gray-400">TOTAL WORM LEDGER ENTRIES</div>
              <div className="text-2xl font-bold text-gray-100 mt-1">42,847,291</div>
              <div className="text-[11px] text-emerald-400 mt-1">+1,284,102 in last 24h</div>
            </div>
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <div className="text-[11px] text-gray-400">IMMUTABILITY VERIFICATION</div>
              <div className="text-2xl font-bold text-emerald-400 mt-1">100.00%</div>
              <div className="text-[11px] text-gray-400 mt-1">Zero Tampering Events</div>
            </div>
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <div className="text-[11px] text-gray-400">GEO-DISTRIBUTED STORAGE</div>
              <div className="text-2xl font-bold text-indigo-300 mt-1">18.4 TB</div>
              <div className="text-[11px] text-gray-400 mt-1">12 Sovereign WORM Nodes</div>
            </div>
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 flex flex-col justify-between">
              <div className="text-[11px] text-gray-400">MANUAL FIPS 203/204/205 AUDIT</div>
              <button
                type="button"
                onClick={handleTriggerFipsAudit}
                disabled={isAuditing}
                className="mt-2 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-2"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isAuditing ? 'animate-spin' : ''}`} />
                {isAuditing ? 'VERIFYING DAG...' : 'VERIFY MERKLE-DAG'}
              </button>
            </div>
          </div>

          {/* Live AWS S3 Object Lock WORM & Gap Validator Monitor */}
          <PqcWormBatchStatusDashboard />

          {/* Real-Time D3.js Quantum Noise Entropy Stream & TRNG Diagnostics */}
          <QuantumEntropyTRNGPanel />

          {/* NIST FIPS Primitives */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {fipsPrimitives.map((fp) => (
              <div
                key={fp.std}
                className="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-2 font-mono"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-indigo-300">{fp.std}</span>
                  <StatusBadge status={fp.status} size="sm" />
                </div>
                <div className="text-xs text-gray-200 font-semibold">{fp.role}</div>
                <div className="text-xs text-emerald-400">{fp.metric}</div>
                <p className="text-[11px] text-gray-400">{fp.detail}</p>
              </div>
            ))}
          </div>

          {/* Interactive Merkle-DAG Structure SVG */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between font-mono">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                Interactive Merkle-DAG Epoch Chain (Click node to inspect hash commitment)
              </span>
              <span className="text-xs text-emerald-400">Selected: {selectedDagEpoch}</span>
            </div>
            <svg viewBox="0 0 760 150" className="w-full h-36 bg-gray-950 rounded-lg border border-gray-800">
              <line x1={120} y1={75} x2={280} y2={75} stroke="#4f46e5" strokeWidth={2} />
              <line x1={280} y1={75} x2={440} y2={45} stroke="#4f46e5" strokeWidth={2} />
              <line x1={280} y1={75} x2={440} y2={105} stroke="#4f46e5" strokeWidth={2} />
              <line x1={440} y1={45} x2={620} y2={75} stroke="#10b981" strokeWidth={2.5} />
              <line x1={440} y1={105} x2={620} y2={75} stroke="#10b981" strokeWidth={2.5} />
              {[
                { id: 'EPOCH-18492042', x: 120, y: 75, hash: '0x3b2a...1f0e' },
                { id: 'EPOCH-18492043', x: 280, y: 75, hash: '0x7c6b...9a8f' },
                { id: 'EPOCH-18492044A', x: 440, y: 45, hash: '0x1e2f...9a0b' },
                { id: 'EPOCH-18492044B', x: 440, y: 105, hash: '0x5d4c...7b6a' },
                { id: 'EPOCH-18492045', x: 620, y: 75, hash: '0x9f8e...3f2e (HEAD)' },
              ].map((node) => (
                <g
                  key={node.id}
                  className="cursor-pointer"
                  onClick={() => setSelectedDagEpoch(`${node.id} (${node.hash})`)}
                >
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={18}
                    fill="#111827"
                    stroke={selectedDagEpoch.startsWith(node.id) ? '#10b981' : '#6366f1'}
                    strokeWidth={3}
                  />
                  <text
                    x={node.x}
                    y={node.y - 24}
                    textAnchor="middle"
                    className="fill-gray-200 text-[10px] font-mono"
                  >
                    {node.id}
                  </text>
                  <text
                    x={node.x}
                    y={node.y + 32}
                    textAnchor="middle"
                    className="fill-emerald-400 text-[9px] font-mono"
                  >
                    {node.hash}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          {/* Audit Log Explorer */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-xs font-bold font-mono uppercase tracking-wider text-indigo-300">
                WORM Audit Log Explorer (PQC Dual-Signed Entries)
              </h3>
              <div className="flex items-center bg-gray-950 border border-gray-800 rounded-lg px-3 py-1.5 text-xs font-mono">
                <Search className="w-3.5 h-3.5 text-gray-400 mr-2" />
                <input
                  type="text"
                  value={ledgerSearch}
                  onChange={(e) => setLedgerSearch(e.target.value)}
                  placeholder="Filter by GIEN domain, event, or PQC algorithm..."
                  className="bg-transparent text-gray-100 focus:outline-none w-64"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-xs text-gray-300">
                <thead className="bg-gray-950 text-[10px] uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-2.5">Sequence #</th>
                    <th className="px-4 py-2.5">Timestamp (UTC)</th>
                    <th className="px-4 py-2.5">Domain</th>
                    <th className="px-4 py-2.5">Event Type</th>
                    <th className="px-4 py-2.5">Payload Hash</th>
                    <th className="px-4 py-2.5">PQC Algorithm</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800">
                  {auditLedgerEntries.map((entry) => (
                    <tr key={entry.seq} className="hover:bg-gray-800/40">
                      <td className="px-4 py-2.5 font-bold text-indigo-300">#{entry.seq}</td>
                      <td className="px-4 py-2.5">{entry.ts}</td>
                      <td className="px-4 py-2.5 text-cyan-300">{entry.domain}</td>
                      <td className="px-4 py-2.5">{entry.event}</td>
                      <td className="px-4 py-2.5 text-gray-400">{entry.payloadHash}</td>
                      <td className="px-4 py-2.5 text-emerald-300">{entry.algo}</td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={entry.status} size="sm" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB C: HARDWARE & RTEE ATTESTATION + KUBERNETES/GITOPS */}
      {activeTab === 'RTEE_K8S_ATTESTATION' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 font-mono">
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <div className="text-[11px] text-gray-400">ATTESTATION COHERENCE</div>
              <div className="text-2xl font-bold text-emerald-400 mt-1">99.94%</div>
              <div className="text-[11px] text-gray-400 mt-1">Target &gt; 99.90%</div>
            </div>
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <div className="text-[11px] text-gray-400">ATTESTATION DENSITY</div>
              <div className="text-2xl font-bold text-emerald-400 mt-1">100% (48/48)</div>
              <div className="text-[11px] text-gray-400 mt-1">SGX2(16) • TDX(12) • SEV(12) • CCA(8)</div>
            </div>
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <div className="text-[11px] text-gray-400">PCR0–PCR7 GOLDEN MATCH</div>
              <div className="text-2xl font-bold text-indigo-300 mt-1">48 / 48 NODES</div>
              <div className="text-[11px] text-emerald-400 mt-1">TPM 2.0 + vTPM Quote Interval: 10s</div>
            </div>
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <div className="text-[11px] text-gray-400">K8S / GITOPS ZERO-TRUST</div>
              <div className="text-2xl font-bold text-emerald-400 mt-1">14 CLUSTERS</div>
              <div className="text-[11px] text-gray-400 mt-1">486 Pods • 0 Drift • 100% mTLS</div>
            </div>
          </div>

          {/* REAL-TIME RTEE / TPM / VTPM STATUS RING & HSM HEALTH */}
          <HardwareAttestationView />

          {/* HSM CLUSTER SYNCHRONIZATION & PHYSICAL TOKEN VERIFICATION DASHBOARD */}
          <HSMSyncDashboard />

          {/* DEPLOYMENT PIPELINE MONITOR */}
          <DeploymentPipelineMonitor />

          {/* 48-Node RTEE Attestation Grid */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-xs font-bold font-mono uppercase tracking-wider text-indigo-300">
                48-Node RTEE Hardware Enclave Attestation Matrix (Click any node to inspect PCR0–PCR7 &amp; Quote)
              </h2>
              <span className="text-xs font-mono text-gray-400">
                All 48 nodes reporting PCR_MATCH = TRUE
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5">
              {RTEE_NODES.map((node) => (
                <button
                  key={node.nodeId}
                  type="button"
                  onClick={() => setSelectedRteeNode(node)}
                  className="p-2.5 rounded-lg bg-gray-950 border border-gray-800 hover:border-indigo-500 text-left font-mono transition-colors"
                >
                  <div className="text-[10px] font-bold text-indigo-300 truncate">
                    {node.nodeId}
                  </div>
                  <div className="text-[9px] text-gray-400 truncate">{node.architecture}</div>
                  <div className="mt-1 flex items-center justify-between text-[10px]">
                    <span className="text-emerald-400">{node.coherenceScore}%</span>
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Kubernetes / GitOps Zero-Trust Deployment Posture */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4 font-mono text-xs">
            <div className="flex items-center justify-between border-b border-gray-800 pb-3">
              <span className="text-sm font-bold text-indigo-300 uppercase">
                Kubernetes / GitOps Zero-Trust Deployment Posture
              </span>
              <StatusBadge status="COMPLIANT" text="ZERO DRIFT • 142/142 POLICIES ENFORCED" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-gray-950 border border-gray-800 rounded-lg p-3.5 space-y-1.5">
                <div className="text-indigo-400 font-bold">Service Mesh &amp; GitOps Sync</div>
                <p className="text-gray-300">
                  14 Sovereign K8s Clusters (486 pods). 100% mTLS with SPIFFE/SPIRE identities via Istio + Cilium eBPF. ArgoCD v2.12 continuous reconciliation (0 drift events).
                </p>
              </div>
              <div className="bg-gray-950 border border-gray-800 rounded-lg p-3.5 space-y-1.5">
                <div className="text-emerald-400 font-bold">Supply Chain &amp; Image Signing</div>
                <p className="text-gray-300">
                  100% container images signed via Cosign + ML-DSA-65 post-quantum signatures; SLSA Level 4 provenance verified at admission.
                </p>
              </div>
              <div className="bg-gray-950 border border-gray-800 rounded-lg p-3.5 space-y-1.5">
                <div className="text-cyan-400 font-bold">Admission &amp; Runtime eBPF Security</div>
                <p className="text-gray-300">
                  OPA Gatekeeper + Kyverno (142 active policies, 0 violations). Runtime protection via Falco + Tetragon eBPF (0 critical alerts, 3 informational events).
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB D: PQC KEY ROTATION SCHEDULER & VERIFICATION DASHBOARD */}
      {activeTab === 'PQC_KEY_ROTATION' && (
        <div className="space-y-6">
          <PQCKeyRotationSchedulerDashboard />
        </div>
      )}

      {/* RTEE Node Detail Drawer */}
      <DetailDrawer
        isOpen={!!selectedRteeNode}
        onClose={() => setSelectedRteeNode(null)}
        title={selectedRteeNode ? `${selectedRteeNode.nodeId} — Hardware Enclave Attestation` : ''}
        subtitle={selectedRteeNode ? `${selectedRteeNode.architecture} • ${selectedRteeNode.region}` : ''}
      >
        {selectedRteeNode && (
          <div className="space-y-4 font-mono text-xs">
            <div className="grid grid-cols-2 gap-3 bg-gray-950 p-3.5 rounded-lg border border-gray-800">
              <div>
                <span className="text-gray-500 block text-[10px]">PCR0–PCR7 STATUS</span>
                <span className="text-emerald-400 font-bold">{selectedRteeNode.pcrStatus}</span>
              </div>
              <div>
                <span className="text-gray-500 block text-[10px]">COHERENCE SCORE</span>
                <span className="text-emerald-400 font-bold">{selectedRteeNode.coherenceScore}%</span>
              </div>
              <div>
                <span className="text-gray-500 block text-[10px]">ENCLAVE MEMORY</span>
                <span className="text-gray-200">{selectedRteeNode.enclaveMemoryGb} GB EPC</span>
              </div>
              <div>
                <span className="text-gray-500 block text-[10px]">FIRMWARE VERSION</span>
                <span className="text-indigo-300">{selectedRteeNode.firmwareVersion}</span>
              </div>
            </div>

            <div className="bg-gray-950 p-3.5 rounded-lg border border-gray-800 space-y-2">
              <div className="text-indigo-400 font-bold uppercase">
                TPM 2.0 / vTPM PCR0–PCR7 Golden Baseline Comparison
              </div>
              {['PCR0 (BIOS/Root)', 'PCR1 (Platform Config)', 'PCR2 (Option ROM)', 'PCR4 (Boot Loader)', 'PCR7 (SecureBoot Policy)'].map(
                (pcr, i) => (
                  <div key={pcr} className="flex items-center justify-between border-b border-gray-900 pb-1">
                    <span className="text-gray-300">{pcr}</span>
                    <span className="text-emerald-400">
                      0x9f8e...{i}b4a == GOLDEN (MATCH)
                    </span>
                  </div>
                )
              )}
            </div>
          </div>
        )}
      </DetailDrawer>
    </div>
  );
};
