import React, { useState } from 'react';
import {
  Scale,
  ShieldCheck,
  Search,
  Globe,
  CheckCircle2,
  Download,
  FileCode2,
  Clock,
} from 'lucide-react';
import {
  CONSTITUTIONAL_INVARIANTS,
  ConstitutionalInvariantSpec,
} from '../data/gienDossierData';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useToast } from '../components/ui/Toast';
import {
  CodeBlock,
  DetailDrawer,
  TimelineVisualization,
  ProgressBar,
} from '../components/gien/GienComponents';
import { TreatyAuditVerifier } from '../components/compliance/TreatyAuditVerifier';
import { ConstitutionalProofViewer } from '../components/governance/ConstitutionalProofViewer';

export const ConstitutionalInvariantsPage: React.FC = () => {
  const { showToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedInvariant, setSelectedInvariant] =
    useState<ConstitutionalInvariantSpec | null>(null);
  const [selectedPipelineStage, setSelectedPipelineStage] = useState<number>(4);

  const filteredInvariants = CONSTITUTIONAL_INVARIANTS.filter(
    (inv) =>
      !searchQuery.trim() ||
      inv.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inv.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inv.statement.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sgrPipeline = [
    { id: 0, step: '1. Telemetry Collection', duration: '120 ms', status: 'VERIFIED', desc: 'Aggregates 48-node RTEE quotes, 128 StaR-MoE routing metrics, and 12 systemic risk indices.' },
    { id: 1, step: '2. Invariant Verification', duration: '410 ms', status: 'VERIFIED', desc: 'Executes TLA+ model checker & zk-SNARK circuits across all 28 CFE-1.0 constitutional invariants.' },
    { id: 2, step: '3. Risk Index Computation', duration: '85 ms', status: 'VERIFIED', desc: 'Computes S_sys, G-SRI, C-SRI, CGR-I, CCR-I, G-SRI-VII, A-SRI, P-SRI, p(doom), p(doom)_kernel, Δ_drift, Δ_OSCAL.' },
    { id: 3, step: '4. OSCAL 1.1.2 Compilation', duration: '240 ms', status: 'VERIFIED', desc: 'Generates machine-readable SSP, Assessment-Results, and POA&M JSON bundles.' },
    { id: 4, step: '5. PQC Dual-Signing', duration: '18 ms', status: 'SEALED', desc: 'Signs dossier with NIST FIPS 204 (ML-DSA-65) primary + FIPS 205 (SPHINCS+-256s) root signature.' },
    { id: 5, step: '6. WORM Anchor & Broadcast', duration: '95 ms', status: 'COMPLIANT', desc: 'Commits Block #18,492,045 to 12 geo-distributed WORM nodes and dispatches to 14 supervisory authorities.' },
  ];

  const recentFilings = [
    { id: 'GIEN-SGR028-2026-1007-0900', ts: '2026-10-07 09:00 UTC', sSys: '0.142', invariants: '28/28 HELD', hash: '0x9f8e7d6c...3b2a1f0e', status: 'SEALED' },
    { id: 'GIEN-SGR028-2026-1006-0900', ts: '2026-10-06 09:00 UTC', sSys: '0.146', invariants: '28/28 HELD', hash: '0x4a3b2c1d...8e7f6a5b', status: 'VERIFIED' },
    { id: 'GIEN-SGR028-2026-1005-0900', ts: '2026-10-05 09:00 UTC', sSys: '0.139', invariants: '28/28 HELD', hash: '0x7c8d9e0f...1a2b3c4d', status: 'VERIFIED' },
    { id: 'GIEN-SGR028-2026-1004-0900', ts: '2026-10-04 09:00 UTC', sSys: '0.141', invariants: '28/28 HELD', hash: '0x2e3f4a5b...6c7d8e9f', status: 'VERIFIED' },
    { id: 'GIEN-SGR028-2026-1003-0900', ts: '2026-10-03 09:00 UTC', sSys: '0.144', invariants: '28/28 HELD', hash: '0x8b9c0d1e...2f3a4b5c', status: 'VERIFIED' },
    { id: 'GIEN-SGR028-2026-1002-0900', ts: '2026-10-02 09:00 UTC', sSys: '0.138', invariants: '28/28 HELD', hash: '0x1d2e3f4a...5b6c7d8e', status: 'VERIFIED' },
    { id: 'GIEN-SGR028-2026-1001-0900', ts: '2026-10-01 09:00 UTC', sSys: '0.140', invariants: '28/28 HELD', hash: '0x6f7a8b9c...0d1e2f3a', status: 'VERIFIED' },
  ];

  const epochMilestones = [
    { id: 'M1', phase: 'Phase VI-δ', year: '2026 (ACTIVE)', title: 'Planetary Governance Mesh Operational', detail: '48 RTEE nodes, 128 StaR-MoE experts, OSCAL 1.1.2 + FIPS 203/204/205 full enforcement across 14 G-SIFI jurisdictions.', active: true },
    { id: 'M2', phase: 'Phase VII', year: '2027–2028', title: 'Autonomous Supervisory College Integration', detail: 'Real-time cross-border supervisory nodes linking EU AI Office, Fed/OCC, MAS, HKMA, FCA, and BIS.', active: false },
    { id: 'M3', phase: 'Phase VIII–IX', year: '2029–2032', title: 'Quantum-Safe Universal Financial & AI Mesh', detail: '100% post-quantum cryptographic transition & zero-knowledge proof attestation for all Tier-1 foundation models.', active: false },
    { id: 'M4', phase: 'Phase X', year: '2033–2035', title: 'Planetary Consolidation & CFE-1.0 Completion', detail: 'Full planetary treaty ratification under ICGC/GASO with zero uncontained AGI/ASI drift events.', active: false },
    { id: 'M5', phase: 'Phase XI–XIII', year: '2035–2060', title: 'Cis-Lunar & Martian Light-Cone Governance', detail: 'Delay-tolerant Merkle-DAG synchronization across Earth-Moon-Mars nodes (3–22 min relativistic light-cone latency).', active: false },
    { id: 'M6', phase: 'Phase XIV–XV (Ω-GAR)', year: '2060–2100+', title: 'Interstellar & Multiversal Ω-GAR Equilibrium', detail: 'Autonomous constitutional self-enforcement under Galactic Treaty Framework & Eternal Corpus Transmission Protocol.', active: false },
  ];

  const treaties = [
    {
      name: 'ICGC / GASO (International Computational Governance Council)',
      jurisdiction: 'Planetary Multilateral (193 Signatories)',
      mechanism: 'Automated Protocol SGR-028 daily telemetry + compute cap registry (> 10²⁶ FLOPs)',
      readiness: 100,
      status: 'COMPLIANT',
    },
    {
      name: 'Interstellar AI Governance Accord',
      jurisdiction: 'Cis-Lunar, Martian & Deep-Space Relativistic Mesh',
      mechanism: 'Light-cone delay-tolerant quorum consensus & autonomous local CFE-1.0 invariant locks',
      readiness: 96.8,
      status: 'COMPLIANT',
    },
    {
      name: 'Galactic Treaty Framework',
      jurisdiction: 'Multi-Civilizational / Non-Anthropocentric Intelligence',
      mechanism: 'Universal substrate-independent value-alignment verification & thermodynamic compute bounds',
      readiness: 95.4,
      status: 'COMPLIANT',
    },
    {
      name: 'Ω-GAR (Omega Governance Architecture Readiness)',
      jurisdiction: 'Terminal Epoch XV Constitutional Readiness',
      mechanism: 'Composite readiness across all 28 CFE-1.0 invariants, ECTP archival, and PQC resilience',
      readiness: 94.2,
      status: 'SAFEGUARD',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-100 flex items-center gap-3 font-mono">
          <Scale className="text-indigo-400" />
          CONSTITUTIONAL INVARIANTS (CFE-1.0), PROTOCOL SGR-028 &amp; TREATY ARCHITECTURE
        </h1>
        <p className="text-xs font-mono text-gray-400 mt-1">
          Formal verification of all 28 CFE-1.0 constitutional invariants, Protocol SGR-028 supervisory filing pipeline, Governance Epochs I &amp; II (2026–2100+), and Ω-GAR treaty readiness.
        </p>
      </div>

      {/* SECTION A: CONSTITUTIONAL FRAMEWORK ENGINE (CFE-1.0) */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-800 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-indigo-300">
                Section A: Constitutional Framework Engine (CFE-1.0) — 28/28 Invariants Verified
              </h2>
              <StatusBadge status="VERIFIED" text="100% FORMALLY PROVEN" size="sm" />
            </div>
            <p className="text-xs font-mono text-gray-400 mt-0.5">
              Click any invariant card to inspect its TLA+ formal specification and zk-SNARK proof commitment.
            </p>
          </div>
          <div className="flex items-center bg-gray-950 border border-gray-800 rounded-lg px-3 py-1.5 text-xs font-mono">
            <Search className="w-3.5 h-3.5 text-gray-400 mr-2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter 28 CFE-1.0 invariants..."
              className="bg-transparent text-gray-100 focus:outline-none w-52"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {filteredInvariants.map((inv) => (
            <button
              key={inv.id}
              type="button"
              onClick={() => setSelectedInvariant(inv)}
              className="p-3.5 rounded-xl bg-gray-950 border border-gray-800 hover:border-indigo-500 text-left font-mono transition-all space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-400">{inv.id}</span>
                <StatusBadge status={inv.status} size="sm" />
              </div>
              <div className="text-xs font-bold text-gray-100 line-clamp-1">{inv.name}</div>
              <div className="text-[11px] text-cyan-300 line-clamp-2">{inv.statement}</div>
              <div className="text-[10px] text-gray-500 pt-1 border-t border-gray-900 flex justify-between">
                <span>{inv.proofAssistant}</span>
                <span className="text-indigo-400">TLA+ →</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* INTERACTIVE CONSTITUTIONAL PROOF VIEWER (TLA+ DECISION TREES) */}
      <ConstitutionalProofViewer />

      {/* TREATY AUDIT VERIFIER (TLA+ RESULTS & SMART CONTRACT PROOFS) */}
      <TreatyAuditVerifier />

      {/* SECTION B: PROTOCOL SGR-028 — SUPERVISORY GOVERNANCE REPORTING */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-800 pb-3 font-mono">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-indigo-300">
              Section B: Protocol SGR-028 — Automated Supervisory Governance Reporting Pipeline
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              24-Hour Automated Filing Cycle (09:00 UTC) • Dual PQC Signature (ML-DSA-65 + SPHINCS+) • WORM Block #18,492,045
            </p>
          </div>
          <StatusBadge status="SEALED" text="FILING GIEN-SGR028-2026-1007-0900 ACTIVE" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
          {sgrPipeline.map((stage) => (
            <button
              key={stage.id}
              type="button"
              onClick={() => setSelectedPipelineStage(stage.id)}
              className={`p-3 rounded-lg border text-left font-mono transition-all ${
                selectedPipelineStage === stage.id
                  ? 'bg-indigo-950/80 border-indigo-400 text-gray-100'
                  : 'bg-gray-950 border-gray-800 text-gray-400 hover:border-gray-700'
              }`}
            >
              <div className="text-[11px] font-bold text-indigo-300">{stage.step}</div>
              <div className="text-xs font-semibold text-emerald-400 mt-1">{stage.duration}</div>
              <div className="mt-1">
                <StatusBadge status={stage.status} size="sm" />
              </div>
            </button>
          ))}
        </div>

        <div className="bg-gray-950 border border-indigo-500/30 rounded-lg p-3.5 font-mono text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="text-indigo-300 font-bold">
              {sgrPipeline[selectedPipelineStage].step}:
            </span>{' '}
            <span className="text-gray-300">{sgrPipeline[selectedPipelineStage].desc}</span>
          </div>
          <span className="text-emerald-400 font-bold shrink-0">
            Execution Latency: {sgrPipeline[selectedPipelineStage].duration}
          </span>
        </div>

        {/* Last 7 Days SGR-028 Filings Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs text-gray-300">
            <thead className="bg-gray-950 text-[10px] uppercase text-gray-500">
              <tr>
                <th className="px-4 py-2.5">Filing Reference ID</th>
                <th className="px-4 py-2.5">Evaluation Window (UTC)</th>
                <th className="px-4 py-2.5">S_sys</th>
                <th className="px-4 py-2.5">CFE-1.0 Invariants</th>
                <th className="px-4 py-2.5">Verification Hash</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Dossier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {recentFilings.map((f) => (
                <tr key={f.id} className="hover:bg-gray-800/40">
                  <td className="px-4 py-2.5 font-bold text-indigo-300">{f.id}</td>
                  <td className="px-4 py-2.5">{f.ts}</td>
                  <td className="px-4 py-2.5 text-emerald-400">{f.sSys}</td>
                  <td className="px-4 py-2.5">{f.invariants}</td>
                  <td className="px-4 py-2.5 text-gray-400">{f.hash}</td>
                  <td className="px-4 py-2.5">
                    <StatusBadge status={f.status} size="sm" />
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        showToast(`Exported signed SGR-028 filing ${f.id}.`, {
                          title: 'SGR-028 Filing Downloaded',
                          variant: 'SUCCESS',
                          detail: `Hash: ${f.hash} | Dual PQC Signature Verified`,
                        })
                      }
                      className="px-2.5 py-1 rounded bg-gray-950 hover:bg-gray-800 text-indigo-300 border border-gray-700 text-[10px] inline-flex items-center gap-1"
                    >
                      <Download className="w-3 h-3" /> EXPORT
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION C: GOVERNANCE EPOCH TIMELINE (2026-2035 & 2035-2100+) */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-indigo-300">
              Section C: Governance Epoch Timeline (Epoch I: 2026–2035 → Epoch II: 2035–2100+)
            </h2>
            <p className="text-xs font-mono text-gray-400 mt-0.5">
              Click any phase milestone on the SVG timeline below to inspect constitutional &amp; relativistic governance transition criteria.
            </p>
          </div>
          <span className="text-xs font-mono text-emerald-400 font-bold">
            CURRENT POSITION: PHASE VI-δ (2026)
          </span>
        </div>

        <TimelineVisualization
          steps={epochMilestones.map((m) => ({
            id: m.id,
            time: m.year,
            title: `${m.phase}: ${m.title}`,
            subtitle: m.detail,
            status: m.active ? 'ACTIVE' : 'PENDING',
          }))}
        />
      </div>

      {/* SECTION D: TREATY FRAMEWORK ARCHITECTURE & Ω-GAR READINESS */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-gray-800 pb-3">
          <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-indigo-300">
            Section D: Treaty Framework Architecture &amp; Ω-GAR (94.2%) Readiness
          </h2>
          <StatusBadge status="COMPLIANT" text="TREATY-GRADE VERIFIED" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono">
          {treaties.map((t) => (
            <div
              key={t.name}
              className="bg-gray-950 border border-gray-800 rounded-xl p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-gray-100">{t.name}</h3>
                  <div className="text-[11px] text-indigo-400">{t.jurisdiction}</div>
                </div>
                <StatusBadge status={t.status} size="sm" />
              </div>
              <p className="text-xs text-gray-300 leading-relaxed">{t.mechanism}</p>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-gray-400">Readiness Score</span>
                  <span className="text-emerald-400 font-bold">{t.readiness}%</span>
                </div>
                <ProgressBar label={t.name} value={t.readiness} colorClass="bg-indigo-500" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Invariant TLA+ Specification Drawer */}
      <DetailDrawer
        isOpen={!!selectedInvariant}
        onClose={() => setSelectedInvariant(null)}
        title={selectedInvariant ? `${selectedInvariant.id}: ${selectedInvariant.name}` : ''}
        subtitle={
          selectedInvariant
            ? `${selectedInvariant.epochs.join(' • ')} • Verification: ${selectedInvariant.proofAssistant}`
            : ''
        }
      >
        {selectedInvariant && (
          <div className="space-y-4 font-mono text-xs">
            <div className="bg-gray-950 border border-gray-800 rounded-lg p-3.5 space-y-1.5">
              <div className="text-indigo-400 font-bold uppercase">Formal Mathematical Statement</div>
              <div className="text-sm text-cyan-300 font-bold">
                {selectedInvariant.statement}
              </div>
              <div className="text-[11px] text-gray-400 pt-1">
                zk-SNARK / TLA+ Proof Commitment: <span className="text-emerald-400">{selectedInvariant.proofHash}</span>
              </div>
            </div>

            <CodeBlock
              title={`${selectedInvariant.id}_FormalSpec.tla`}
              language="TLA+"
              code={selectedInvariant.tlaSnippet}
            />
          </div>
        )}
      </DetailDrawer>
    </div>
  );
};
