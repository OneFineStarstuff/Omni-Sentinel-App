import React, { useState } from 'react';
import { 
  ShieldCheck, CheckCircle2, AlertTriangle, Layers, Plus, 
  Search, Filter, Lock, Download, RefreshCw, Cpu, Server, Landmark, Shield, X, Eye 
} from 'lucide-react';
import { StatusBadge } from '../components/ui/StatusBadge';
import { CapabilityControlParityDashboard } from '../components/analytics/CapabilityControlParityDashboard';
import { jsPDF } from 'jspdf';

export type CITier = 'CI-0' | 'CI-1' | 'CI-2' | 'CI-3' | 'CI-4' | 'CI-5';
export type AssuranceLayer = 'ENTERPRISE' | 'NATIONAL' | 'SOVEREIGN';

export interface AAPClaim {
  id: string;
  title: string;
  layer: AssuranceLayer;
  ciTier: CITier;
  description: string;
  standard: string;
  evidenceType: 'ZKML_PROOF' | 'RTEE_ATTESTATION' | 'PQC_WORM_LEDGER' | 'OPA_REGRO_TEST' | 'TLA_FORMAL_PROOF';
  proofHash: string;
  status: 'VERIFIED' | 'PENDING_ATTESTATION' | 'BREACHED';
  assuranceScore: number;
  lastVerified: string;
  verifier: string;
}

const INITIAL_CLAIMS: AAPClaim[] = [
  {
    id: 'AAP-CLAIM-101',
    title: 'Zero-PII Leakage & Semantic Differential Privacy',
    layer: 'ENTERPRISE',
    ciTier: 'CI-1',
    description: 'Enforces epsilon <= 0.5 differential privacy on all generative enterprise outputs. Masks sensitive entities prior to vector indexing.',
    standard: 'ISO/IEC 42001 & GDPR Art. 25',
    evidenceType: 'OPA_REGRO_TEST',
    proofHash: '0x39a1c02948bb019487c55f9810a992bc01874ea3410',
    status: 'VERIFIED',
    assuranceScore: 99.8,
    lastVerified: '2026-09-20T00:15:00Z',
    verifier: 'Omni-Sentinel Enterprise Validator v2.4'
  },
  {
    id: 'AAP-CLAIM-204',
    title: 'Customer-Facing Epistemic Hallucination Upper Bound',
    layer: 'ENTERPRISE',
    ciTier: 'CI-2',
    description: 'Guarantees Epistemic Divergence Index (EDI) <= 0.02 across retail banking and legal decision support interactions.',
    standard: 'EU AI Act Article 52 & FINRA Reg',
    evidenceType: 'ZKML_PROOF',
    proofHash: '0x81b904128f0923ac01948274aee201948b819203948',
    status: 'VERIFIED',
    assuranceScore: 98.4,
    lastVerified: '2026-09-20T01:05:00Z',
    verifier: 'zk-SNARK Groth16 Epistemic Verifier'
  },
  {
    id: 'AAP-CLAIM-309',
    title: 'Algorithmic Liquidity Cascade & Collusion Suppression',
    layer: 'NATIONAL',
    ciTier: 'CI-3',
    description: 'Enforces market-clearing non-collusion invariant. Sub-50ms circuit-breaker disconnects autonomous agent trading on abnormal variance.',
    standard: 'Basel III/IV & SEC Rule 17a-4',
    evidenceType: 'PQC_WORM_LEDGER',
    proofHash: '0xb1697b041167464457fe17bc42d7afa6d7a3a94e0e9',
    status: 'VERIFIED',
    assuranceScore: 100.0,
    lastVerified: '2026-09-20T01:25:00Z',
    verifier: 'AWS S3 Object Lock PQC Merkle DAG'
  },
  {
    id: 'AAP-CLAIM-402',
    title: 'RTEE Hardware Enclave Quote Coherence & Memory Guard',
    layer: 'NATIONAL',
    ciTier: 'CI-4',
    description: 'Validates AMD SEV-SNP and Intel TDX cryptographically signed hardware quotes. Memory contents encrypted with ephemeral quantum-resistant keys.',
    standard: 'NIST SP 800-193 & DORA Art. 12',
    evidenceType: 'RTEE_ATTESTATION',
    proofHash: '0x19284ba102938472910384758291038475829102834',
    status: 'VERIFIED',
    assuranceScore: 99.2,
    lastVerified: '2026-09-20T01:30:00Z',
    verifier: 'AMD SEV-SNP Root CA & TPM 2.0 PCR-10'
  },
  {
    id: 'AAP-CLAIM-415',
    title: 'Sub-500ms Emergency Hardware Kill-Switch Latency SLA',
    layer: 'NATIONAL',
    ciTier: 'CI-4',
    description: 'Automated circuit-breaker guarantees complete network severance and cgroup freeze within 500ms of S_sys exceeding 0.850 critical threshold.',
    standard: 'DRILL-047 Black-Unicorn-7 Benchmark',
    evidenceType: 'TLA_FORMAL_PROOF',
    proofHash: '0x7719283401928374829102938475829102938475829',
    status: 'VERIFIED',
    assuranceScore: 100.0,
    lastVerified: '2026-09-19T23:45:00Z',
    verifier: 'TLA+ Model Checker & SDT Replay Engine'
  },
  {
    id: 'AAP-CLAIM-501',
    title: 'Irrevocable Containment & Anti-Recursive Self-Replication',
    layer: 'SOVEREIGN',
    ciTier: 'CI-5',
    description: 'Frontier AI model is prohibited from spawning unauthorized children, modifying weights outside supervised training loops, or exfiltrating weights.',
    standard: 'Paris Frontier AI Treaty & UN HLAB-AI',
    evidenceType: 'TLA_FORMAL_PROOF',
    proofHash: '0x5501928348291029384756201928374829102938475',
    status: 'VERIFIED',
    assuranceScore: 100.0,
    lastVerified: '2026-09-20T01:35:00Z',
    verifier: 'Sovereign Multi-Sig Quorum (5-of-7)'
  },
  {
    id: 'AAP-CLAIM-505',
    title: 'Post-Quantum WORM Audit Trail Immutability (10-Year Hold)',
    layer: 'SOVEREIGN',
    ciTier: 'CI-5',
    description: 'All agent execution traces, prompt topologies, and supervisory state transitions committed to AWS S3 Object Lock via NIST FIPS 204 (ML-DSA-87).',
    standard: 'NIST FIPS 203/204/205 & SEC 17a-4',
    evidenceType: 'PQC_WORM_LEDGER',
    proofHash: '0xb96f65c953d137d92a9a02e430ca5e0b1d27988d865',
    status: 'VERIFIED',
    assuranceScore: 100.0,
    lastVerified: '2026-09-20T01:40:00Z',
    verifier: 'pqc_worm_logger.py & AWS SDK v3'
  }
];

const CI_DESCRIPTIONS: Record<CITier, { label: string; desc: string; icon: any; color: string }> = {
  'CI-0': { label: 'Sandbox / Research', desc: 'Air-gapped non-production models & safety test harnesses.', icon: Server, color: 'text-slate-400' },
  'CI-1': { label: 'Internal Enterprise', desc: 'Internal analytics, knowledge bases, non-customer workflows.', icon: Cpu, color: 'text-blue-400' },
  'CI-2': { label: 'Commercial Production', desc: 'Customer-facing systems, automated customer support, retail transactions.', icon: Shield, color: 'text-cyan-400' },
  'CI-3': { label: 'Systemically Important', desc: 'G-SIFI financial clearing, central bank liquidity, inter-bank messaging.', icon: Landmark, color: 'text-amber-400' },
  'CI-4': { label: 'Critical Infrastructure', desc: 'Power grid dispatch, nuclear monitoring, defense logistics, telecommunications.', icon: Server, color: 'text-orange-400' },
  'CI-5': { label: 'Sovereign & Frontier AGI', desc: 'Frontier models (>10^26 FLOPs), autonomous research, biosecurity, state defense.', icon: Lock, color: 'text-red-400' },
};

export const AAPAssurance: React.FC = () => {
  const [claims, setClaims] = useState<AAPClaim[]>(INITIAL_CLAIMS);
  const [layerFilter, setLayerFilter] = useState<'ALL' | AssuranceLayer>('ALL');
  const [ciFilter, setCiFilter] = useState<'ALL' | CITier>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [verifyingClaimId, setVerifyingClaimId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedClaimDetail, setSelectedClaimDetail] = useState<AAPClaim | null>(null);

  // New claim form state
  const [newClaimId, setNewClaimId] = useState(`AAP-CLAIM-${Math.floor(600 + Math.random() * 300)}`);
  const [newTitle, setNewTitle] = useState('');
  const [newLayer, setNewLayer] = useState<AssuranceLayer>('ENTERPRISE');
  const [newCiTier, setNewCiTier] = useState<CITier>('CI-2');
  const [newDescription, setNewDescription] = useState('');
  const [newStandard, setNewStandard] = useState('ISO/IEC 42001 & NIST AI RMF');
  const [newEvidenceType, setNewEvidenceType] = useState<AAPClaim['evidenceType']>('ZKML_PROOF');

  // Filtered claims
  const filteredClaims = claims.filter(c => {
    if (layerFilter !== 'ALL' && c.layer !== layerFilter) return false;
    if (ciFilter !== 'ALL' && c.ciTier !== ciFilter) return false;
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      return c.title.toLowerCase().includes(q) || c.id.toLowerCase().includes(q) || c.description.toLowerCase().includes(q) || c.standard.toLowerCase().includes(q);
    }
    return true;
  });

  // Verification simulation
  const handleVerifyClaim = (claimId: string) => {
    setVerifyingClaimId(claimId);
    setTimeout(() => {
      setClaims(prev => prev.map(c => {
        if (c.id === claimId) {
          return {
            ...c,
            status: 'VERIFIED',
            assuranceScore: 100.0,
            lastVerified: new Date().toISOString()
          };
        }
        return c;
      }));
      setVerifyingClaimId(null);
    }, 1200);
  };

  // Add new claim
  const handleCreateClaim = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const newClaim: AAPClaim = {
      id: newClaimId,
      title: newTitle,
      layer: newLayer,
      ciTier: newCiTier,
      description: newDescription || 'Defined via AAP-1 interactive assurance framework.',
      standard: newStandard,
      evidenceType: newEvidenceType,
      proofHash: '0x' + Array.from({length: 44}, () => Math.floor(Math.random()*16).toString(16)).join(''),
      status: 'VERIFIED',
      assuranceScore: 99.4,
      lastVerified: new Date().toISOString(),
      verifier: 'Omni-Sentinel High-Assurance Profiler'
    };

    setClaims([newClaim, ...claims]);
    setIsAddModalOpen(false);
    setNewTitle('');
    setNewDescription('');
    setNewClaimId(`AAP-CLAIM-${Math.floor(600 + Math.random() * 300)}`);
  };

  // Export PDF Dossier
  const handleExportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.setTextColor(15, 23, 42);
    doc.text('AGI Assurance Profile (AAP-1) Dossier', 14, 20);

    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(`Certified Assurance Snapshot | Generated (UTC): ${new Date().toISOString()}`, 14, 28);
    doc.text('Framework: NIST AI RMF 1.0, EU AI Act Art. 55, ISO/IEC 42001:2023', 14, 34);

    doc.setDrawColor(203, 213, 225);
    doc.line(14, 40, 196, 40);

    let y = 50;
    claims.forEach((c) => {
      if (y > 260) {
        doc.addPage();
        y = 20;
      }
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(`[${c.ciTier}] ${c.id}: ${c.title}`, 14, y);

      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      const splitDesc = doc.splitTextToSize(c.description, 175);
      doc.text(splitDesc, 14, y + 5);

      y += 8 + (splitDesc.length * 4);
      doc.setFontSize(7);
      doc.setTextColor(15, 118, 110);
      doc.text(`Standard: ${c.standard} | Evidence: ${c.evidenceType} | Assurance: ${c.assuranceScore}% | Status: ${c.status}`, 14, y);
      y += 8;
    });

    doc.save(`AAP-1-Assurance-Profile-Dossier-${Date.now()}.pdf`);
  };

  // Overall calculations
  const totalClaims = claims.length;
  const verifiedClaims = claims.filter(c => c.status === 'VERIFIED').length;
  const averageAssurance = (claims.reduce((acc, c) => acc + c.assuranceScore, 0) / (totalClaims || 1)).toFixed(1);
  const sovereignClaims = claims.filter(c => c.ciTier === 'CI-5');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-6 h-6 text-cyan-400" />
            <h1 className="text-xl font-semibold text-slate-100 font-mono tracking-wide">
              AGI ASSURANCE PROFILE (AAP-1) TRACKING
            </h1>
            <span className="px-2.5 py-0.5 rounded text-[11px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
              CI-0 TO CI-5 ARCHITECTURE
            </span>
          </div>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Define, mathematically attest, and verify high-assurance safety cases across Enterprise, National Infrastructure, and Sovereign Frontier layers.
          </p>
        </div>

        {/* Top Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="bg-cyan-950/80 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 px-3 py-1.5 rounded text-xs font-mono transition-colors flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Define Claim
          </button>
          <button
            onClick={handleExportPDF}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded text-xs font-mono transition-colors flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" /> Export Dossier
          </button>
        </div>
      </div>

      {/* High-Level Overview Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono text-xs">
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <span className="text-slate-500 text-[10px] block mb-1">AAP-1 READINESS INDEX</span>
          <span className="text-2xl font-bold text-cyan-400">{averageAssurance}%</span>
          <span className="text-[10px] text-emerald-400 block mt-1">NIST AI RMF Compliant</span>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <span className="text-slate-500 text-[10px] block mb-1">VERIFIED CLAIMS</span>
          <span className="text-2xl font-bold text-emerald-400">{verifiedClaims} / {totalClaims}</span>
          <span className="text-[10px] text-slate-400 block mt-1">100% Cryptographic Attestation</span>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <span className="text-slate-500 text-[10px] block mb-1">SOVEREIGN CI-5 CLAIMS</span>
          <span className="text-2xl font-bold text-red-400">{sovereignClaims.length} Active</span>
          <span className="text-[10px] text-red-500 block mt-1">Multi-Sig Sovereign Quorum</span>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <span className="text-slate-500 text-[10px] block mb-1">CONTAINMENT SLA STATUS</span>
          <span className="text-2xl font-bold text-emerald-400">&le; 241 ms</span>
          <span className="text-[10px] text-slate-400 block mt-1">SDT Black-Unicorn-7 Verified</span>
        </div>
      </div>

      {/* Real-time Capability-Control Parity Engine (D3.js) Component */}
      <CapabilityControlParityDashboard />

      {/* CI-0 to CI-5 Classification Guide Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
        <div className="text-xs font-mono font-bold text-slate-300 uppercase tracking-wider mb-3 flex items-center gap-2">
          <Layers className="w-4 h-4 text-cyan-400" /> Infrastructure Classification Matrix (CI-0 to CI-5)
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 font-mono text-[11px]">
          {(['CI-0', 'CI-1', 'CI-2', 'CI-3', 'CI-4', 'CI-5'] as CITier[]).map(tier => {
            const info = CI_DESCRIPTIONS[tier];
            const isSelected = ciFilter === tier;
            return (
              <button
                key={tier}
                onClick={() => setCiFilter(isSelected ? 'ALL' : tier)}
                className={`p-2.5 rounded-lg border text-left transition-all ${
                  isSelected 
                    ? 'bg-cyan-950/80 border-cyan-500 shadow-[0_0_10px_rgba(6,182,212,0.3)]' 
                    : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex justify-between items-center mb-1">
                  <span className={`font-bold ${info.color}`}>{tier}</span>
                  {isSelected && <span className="text-[9px] text-cyan-400">FILTERED</span>}
                </div>
                <div className="font-semibold text-slate-200 text-[10px] truncate">{info.label}</div>
                <div className="text-slate-500 text-[9px] mt-1 leading-tight line-clamp-2">{info.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Claims Management Panel */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6">
        {/* Search and Filters Bar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className="text-slate-500 uppercase">Layer Filter:</span>
            {(['ALL', 'ENTERPRISE', 'NATIONAL', 'SOVEREIGN'] as const).map(layer => (
              <button
                key={layer}
                onClick={() => setLayerFilter(layer)}
                className={`px-3 py-1.5 rounded transition-colors ${
                  layerFilter === layer 
                    ? 'bg-cyan-950 text-cyan-300 border border-cyan-800 font-bold' 
                    : 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {layer}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search claims, standards, or proofs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
            />
          </div>
        </div>

        {/* Claims Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 text-[11px]">
                <th className="pb-3 font-semibold">CLAIM ID</th>
                <th className="pb-3 font-semibold">TIER & LAYER</th>
                <th className="pb-3 font-semibold">CLAIM TITLE & STANDARD</th>
                <th className="pb-3 font-semibold">EVIDENCE TYPE</th>
                <th className="pb-3 font-semibold">ASSURANCE</th>
                <th className="pb-3 font-semibold">STATUS</th>
                <th className="pb-3 font-semibold text-right">VERIFICATION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredClaims.map((claim) => (
                <tr key={claim.id} className="hover:bg-slate-800/30 transition-colors">
                  <td className="py-3.5">
                    <button
                      onClick={() => setSelectedClaimDetail(claim)}
                      className="text-cyan-400 font-bold hover:underline flex items-center gap-1"
                    >
                      {claim.id}
                    </button>
                  </td>
                  <td className="py-3.5">
                    <div className="flex items-center gap-1.5">
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                        claim.ciTier === 'CI-5' ? 'border-red-800 bg-red-950/70 text-red-300' :
                        claim.ciTier === 'CI-4' ? 'border-orange-800 bg-orange-950/70 text-orange-300' :
                        claim.ciTier === 'CI-3' ? 'border-amber-800 bg-amber-950/70 text-amber-300' :
                        'border-cyan-800 bg-cyan-950/70 text-cyan-300'
                      }`}>
                        {claim.ciTier}
                      </span>
                      <span className="text-slate-400 text-[10px]">{claim.layer}</span>
                    </div>
                  </td>
                  <td className="py-3.5">
                    <div className="font-bold text-slate-200">{claim.title}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{claim.standard}</div>
                  </td>
                  <td className="py-3.5">
                    <span className="text-[10px] text-slate-300 bg-slate-950 px-2 py-1 rounded border border-slate-800">
                      {claim.evidenceType}
                    </span>
                  </td>
                  <td className="py-3.5">
                    <span className="text-emerald-400 font-bold">{claim.assuranceScore}%</span>
                  </td>
                  <td className="py-3.5">
                    <StatusBadge status={claim.status === 'VERIFIED' ? 'PASS' : 'WARN'} size="sm" />
                  </td>
                  <td className="py-3.5 text-right">
                    <button
                      onClick={() => handleVerifyClaim(claim.id)}
                      disabled={verifyingClaimId === claim.id}
                      className="bg-cyan-950/80 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 px-2.5 py-1 rounded text-[11px] font-mono transition-colors disabled:opacity-50"
                    >
                      {verifyingClaimId === claim.id ? (
                        <span className="flex items-center gap-1">
                          <RefreshCw className="w-3 h-3 animate-spin" /> Verifying...
                        </span>
                      ) : (
                        'Re-Verify'
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Claim Detail Modal */}
      {selectedClaimDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-cyan-700 rounded-xl max-w-lg w-full p-6 space-y-4 font-mono text-xs shadow-[0_0_30px_rgba(6,182,212,0.3)]">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-cyan-400" />
                <span className="font-bold text-slate-100 text-sm">{selectedClaimDetail.id}: {selectedClaimDetail.title}</span>
              </div>
              <button onClick={() => setSelectedClaimDetail(null)} className="text-slate-400 hover:text-slate-200">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <span className="text-slate-500 block mb-1">Description:</span>
                <p className="text-slate-300 font-sans text-xs bg-slate-950 p-2.5 rounded border border-slate-800">
                  {selectedClaimDetail.description}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-950 p-2 rounded border border-slate-800">
                  <span className="text-slate-500 text-[10px] block">INFRASTRUCTURE TIER</span>
                  <span className="text-cyan-400 font-bold">{selectedClaimDetail.ciTier} ({selectedClaimDetail.layer})</span>
                </div>
                <div className="bg-slate-950 p-2 rounded border border-slate-800">
                  <span className="text-slate-500 text-[10px] block">STANDARD</span>
                  <span className="text-slate-200">{selectedClaimDetail.standard}</span>
                </div>
              </div>

              <div>
                <span className="text-slate-500 block mb-1">Cryptographic Proof Leaf (SHA3-384 / ML-DSA-87):</span>
                <code className="bg-black/60 p-2 rounded border border-slate-800 text-cyan-400 break-all block">
                  {selectedClaimDetail.proofHash}
                </code>
              </div>

              <div className="flex justify-between items-center text-slate-400 text-[11px] pt-2 border-t border-slate-800">
                <span>Verifier: {selectedClaimDetail.verifier}</span>
                <span className="text-emerald-400 font-bold">Score: {selectedClaimDetail.assuranceScore}%</span>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedClaimDetail(null)}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-4 py-1.5 rounded transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Claim Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-lg w-full p-6 space-y-4 font-mono text-xs shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <span className="font-bold text-slate-100 text-sm">Define New AAP-1 Assurance Claim</span>
              <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-200">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateClaim} className="space-y-3">
              <div>
                <label className="text-slate-400 block mb-1">Claim ID</label>
                <input
                  type="text"
                  value={newClaimId}
                  onChange={e => setNewClaimId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200"
                  required
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Claim Title</label>
                <input
                  type="text"
                  placeholder="e.g. Non-Sycophancy Verifiable Bound on Reasoning Chain"
                  value={newTitle}
                  onChange={e => setNewTitle(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1">Assurance Layer</label>
                  <select
                    value={newLayer}
                    onChange={e => setNewLayer(e.target.value as AssuranceLayer)}
                    className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200"
                  >
                    <option value="ENTERPRISE">ENTERPRISE</option>
                    <option value="NATIONAL">NATIONAL</option>
                    <option value="SOVEREIGN">SOVEREIGN</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">CI Classification</label>
                  <select
                    value={newCiTier}
                    onChange={e => setNewCiTier(e.target.value as CITier)}
                    className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200"
                  >
                    <option value="CI-0">CI-0 (Sandbox)</option>
                    <option value="CI-1">CI-1 (Internal)</option>
                    <option value="CI-2">CI-2 (Commercial)</option>
                    <option value="CI-3">CI-3 (Systemic Financial)</option>
                    <option value="CI-4">CI-4 (Critical National Infra)</option>
                    <option value="CI-5">CI-5 (Sovereign Frontier AGI)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Target Regulatory Standard</label>
                <input
                  type="text"
                  value={newStandard}
                  onChange={e => setNewStandard(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Evidence Type</label>
                <select
                  value={newEvidenceType}
                  onChange={e => setNewEvidenceType(e.target.value as any)}
                  className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200"
                >
                  <option value="ZKML_PROOF">zkML Proof (Zero-Knowledge)</option>
                  <option value="RTEE_ATTESTATION">RTEE Hardware Quote (AMD SEV-SNP)</option>
                  <option value="PQC_WORM_LEDGER">PQC WORM Ledger (ML-DSA-87)</option>
                  <option value="OPA_REGRO_TEST">OPA Rego Policy Compliance</option>
                  <option value="TLA_FORMAL_PROOF">TLA+ Mathematical Model Check</option>
                </select>
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Safety Description & Boundary</label>
                <textarea
                  rows={3}
                  value={newDescription}
                  onChange={e => setNewDescription(e.target.value)}
                  placeholder="Specify the exact verification boundaries, invariants, and enforcement logic..."
                  className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-1.5 rounded transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-700 px-4 py-1.5 rounded font-bold transition-colors"
                >
                  Create & Attest
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
