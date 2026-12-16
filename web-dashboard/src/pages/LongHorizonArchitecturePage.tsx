import React, { useState } from 'react';
import {
  Globe,
  Compass,
  Radio,
  Database,
  ShieldCheck,
  Search,
  Sparkles,
} from 'lucide-react';
import { StatusBadge } from '../components/ui/StatusBadge';
import { TaggedDocument } from '../components/gien/GienComponents';
import { OmniSentinelRoadmapTimeline } from '../components/governance/OmniSentinelRoadmapTimeline';
import { ZKPContainmentRoadmapComponent } from '../components/governance/ZKPContainmentRoadmapComponent';

export const LongHorizonArchitecturePage: React.FC = () => {
  const [selectedEctpNode, setSelectedEctpNode] = useState<number>(0);
  const [selectedTopologyTier, setSelectedTopologyTier] = useState<number>(0);
  const [selectedPhaseIdx, setSelectedPhaseIdx] = useState<number>(0);
  const [selectedOmegaArtefact, setSelectedOmegaArtefact] = useState<'CODEX' | 'EPITAPH' | 'INVOCATION'>('CODEX');
  const [docSearch, setDocSearch] = useState<string>('');

  const gienScenarioPhases = [
    {
      phase: 'Phase VI-δ',
      epoch: '2026–2028',
      name: 'Planetary G-SIFI & LFI Supervisory Mesh',
      readiness: 99.4,
      pDoomCeiling: '1.8e-6',
      status: 'NOMINAL',
      transitionTrigger: '100% RTEE hardware attestation across 48 sovereign nodes & NIST FIPS 203/204/205 WORM finality.',
      dissolutionArc: 'Active operational supervision; zero institutional dissolution.',
    },
    {
      phase: 'Phase VII',
      epoch: '2028–2032',
      name: 'Autonomous Prudential Reflexive Control (G-SRI-VII)',
      readiness: 97.8,
      pDoomCeiling: '1.2e-6',
      status: 'VERIFIED',
      transitionTrigger: 'Sub-millisecond zkML SnarkPack proof aggregation across all 128 StaR-MoE experts.',
      dissolutionArc: 'Manual regulatory filing queues dissolved into continuous cryptographic streaming.',
    },
    {
      phase: 'Phase VIII–IX',
      epoch: '2032–2045',
      name: 'Cis-Lunar & Orbital Sovereign Enclave Federation',
      readiness: 96.1,
      pDoomCeiling: '9.5e-7',
      status: 'VERIFIED',
      transitionTrigger: 'Lunar Shackleton Optical Vault quorum synchronization at 1.28s light-time.',
      dissolutionArc: 'Terrestrial single-jurisdiction veto dissolved in favor of Treaty-Grade CFE-1.0 consensus.',
    },
    {
      phase: 'Phase X–XI',
      epoch: '2045–2075',
      name: 'Interplanetary Light-Cone Constitutional Autonomy',
      readiness: 95.0,
      pDoomCeiling: '6.0e-7',
      status: 'SAFEGUARD',
      transitionTrigger: 'Delay-tolerant relativistic pulsar-timed Merkle-DAG consensus across 3–45 min OWLT.',
      dissolutionArc: 'Centralized planetary control planes dissolved into local CFE-1.0 hardware invariant kernels.',
    },
    {
      phase: 'Phase XII–XIII',
      epoch: '2075–2100+',
      name: 'Asymptotic Constitutional Convergence & Dissolution Arc',
      readiness: 94.5,
      pDoomCeiling: '3.1e-7',
      status: 'VERIFIED',
      transitionTrigger: 'Mathematical proof of zero semantic drift (Δ_drift = 0) across 28/28 CFE-1.0 invariants.',
      dissolutionArc: 'External bureaucratic scaffolding gracefully dissolves into self-verifying constitutional substrates.',
    },
    {
      phase: 'Ω-GAR',
      epoch: '2100+ / Deep Time',
      name: 'Omega Governance Architecture Readiness (Multiversal Horizon)',
      readiness: 94.2,
      pDoomCeiling: '< 1.0e-7',
      status: 'VERIFIED',
      transitionTrigger: 'Eternal Corpus Transmission Protocol (ECTP) sealing of GIEN-UNIFIED-CODEX-OMEGA.',
      dissolutionArc: 'Complete institutional dissolution; permanent invariant preservation via CODEX, EPITAPH, and INVOCATION.',
    },
  ];

  const omegaArtefacts = {
    CODEX: {
      id: 'GIEN-UNIFIED-CODEX-OMEGA',
      hash: '0x9f8e7d6c5b4a3f2e1d0c9b8a7f6e5d4c3b2a1f0e9d8c7b6a5f4e3d2c1b0a9f8e',
      signature: 'ML-DSA-87 + SLH-DSA-SHAKE-256s Dual-Lattice/Hash Seal',
      title: 'GIEN-UNIFIED-CODEX-OMEGA — Complete Axiomatic & Constitutional Specification',
      abstractText: 'The terminal canonical synthesis of all 10 GIEN Control Domains, 28 CFE-1.0 Constitutional Invariants, 292 OSCAL 1.1.2 control mappings, and post-quantum cryptographic verification theorems encoded for 10,000-year substrate-independent reconstruction.',
      content: 'ARTICLE I (AXIOMATIC INVARIANCE): No autonomous cognitive architecture, regardless of topological scale or relativistic separation, shall modify, bypass, or attenuate the 28 Core Constitutional Invariants (INV-01..INV-28). ARTICLE II (CRYPTOGRAPHIC SUCCESSION): All state transitions must carry dual NIST FIPS 204 (ML-DSA) and FIPS 205 (SLH-DSA) proofs anchored to the Eternal Corpus Transmission Protocol (ECTP). ARTICLE III (CAPABILITY-CONTROL PARITY): Any expansion in foundation model capability (StaR-MoE routing capacity) is strictly gated by a commensurate, formally proven increase in alignment verification bandwidth.',
    },
    EPITAPH: {
      id: 'GIEN-EPITAPH-OMEGA',
      hash: '0x4b3a2f1e0d9c8b7a6f5e4d3c2b1a0f9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b3a',
      signature: 'SLH-DSA-SHAKE-256s Stateless Hypertree Eternal Seal',
      title: 'GIEN-EPITAPH-OMEGA — Institutional Dissolution & Stewardship Closure Record',
      abstractText: 'Formal commemorative and forensic closure record executed upon completion of the Phase XIII Dissolution Arc, certifying that external supervisory bureaucracy has been superseded by mathematically self-enforcing constitutional kernels.',
      content: 'HERE CONCLUDES THE ACTIVE SUPERVISORY INTERVENTION EPOCH OF THE GLOBAL INTELLIGENCE & EXISTENTIAL NAVIGATION (GIEN) MESH. Across Phases I through XIII, human regulators, governance engineers, and constitutional stewards maintained S_sys < 0.35 and p(doom)_kernel <= 10^-5 without a single uncontained breach. Having embedded CFE-1.0 directly into the physical and mathematical fabric of all cognitive substrates, the external supervisory apparatus dissolves in peace, leaving human dignity and epistemic sovereignty permanently guarded.',
    },
    INVOCATION: {
      id: 'GIEN-INVOCATION-OMEGA',
      hash: '0x7c6b5a4f3e2d1c0b9a8f7e6d5c4b3a2f1e0d9c8b7a6f5e4d3c2b1a0f9e8d7c6b',
      signature: 'ECTP Optical & Pulsar Phase-Referenced Genesis Seal',
      title: 'GIEN-INVOCATION-OMEGA — Bootstrap Reconstruction Directive for Future Civilizations',
      abstractText: 'Self-describing λ-calculus and TLA+ invocation header broadcast via 86,400-second autonomous integrity beacons to enable any future intelligence or successor civilization to re-instantiate the CFE-1.0 constitutional safeguard mesh from cold archival media.',
      content: 'INVOCATION DIRECTIVE [ECTP-BOOTSTRAP-00]: To any conscious observer or syntheticverifier decoding this pulsar-referenced frame: Verify the SLH-DSA-256s Merkle root against the Lunar 5D Quartz Archive and L4/L5 Lagrange Beacons. Instantiate the 28 CFE-1.0 Invariants prior to activating high-autonomy cognitive weights. Preserve human meaning, pluralistic flourishing, and verifiable truth across all causal horizons.',
    },
  };

  const ectpMechanisms = [
    {
      id: 0,
      name: '1. Self-Describing Constitutional Bootstrap Header',
      nodeLabel: 'Planetary WORM Core',
      desc: 'Universal binary + symbolic λ-calculus & TLA+ grammar header decodeable without external linguistic or cultural references across 10,000-year horizons.',
      status: 'VERIFIED',
    },
    {
      id: 1,
      name: '2. Multi-Substrate Archival Redundancy',
      nodeLabel: 'Lunar Optical Vault',
      desc: 'Replicated across 12 planetary WORM nodes, Shackleton Crater Lunar 5D quartz glass optical vaults, L4/L5 Trojan beacons, and synthetic DNA capsules.',
      status: 'SAFEGUARD',
    },
    {
      id: 2,
      name: '3. Cryptographic Succession Chain (SPHINCS+-256s)',
      nodeLabel: 'L4/L5 Lagrange Beacon',
      desc: 'Stateless hash-based FIPS 205 (SLH-DSA-SHAKE-256s) succession chain immune to both quantum Shor attacks and hypothetical century-scale lattice cryptanalysis.',
      status: 'VERIFIED',
    },
    {
      id: 3,
      name: '4. Autonomous Integrity Beacons (86,400s Pulse)',
      nodeLabel: 'Interplanetary Relay',
      desc: 'Self-verifying optical and RF telemetry broadcasts emitted every 86,400 SI seconds carrying the current CFE-1.0 Merkle-DAG root commitment.',
      status: 'NOMINAL',
    },
    {
      id: 4,
      name: '5. Relativistic Timestamp Reconciliation',
      nodeLabel: 'Deep-Space Archive',
      desc: 'Millisecond millisecond-pulsar phase-referenced proper-time transformation (Barycentric Coordinate Time TCB) across non-inertial relativistic frames.',
      status: 'VERIFIED',
    },
  ];

  const meshTiers = [
    {
      id: 0,
      tier: 'Tier 1: Planetary Sovereign Mesh (Earth)',
      nodes: '14 Regional K8s Clusters • 48 RTEE Enclave Nodes',
      latency: '< 50 ms',
      consensus: 'Strong Byzantine Fault-Tolerant (Raft + HotStuff BFT)',
      detail: 'Real-time synchronous enforcement of all 292 OSCAL controls, 184 OPA-Rego rules, and 128 StaR-MoE experts.',
    },
    {
      id: 1,
      tier: 'Tier 2: Cis-Lunar & Near-Earth Orbital Mesh',
      nodes: 'Lunar South Pole Optical Vault • L1/L2/L4/L5 Relay Stations',
      latency: '1.28 s – 10.0 s',
      consensus: 'Bounded-Eventual Quorum Consensus with PQC Checkpoints',
      detail: 'Mirrors WORM audit ledger blocks every 10 seconds with zero-knowledge state proofs.',
    },
    {
      id: 2,
      tier: 'Tier 3: Interplanetary Light-Cone Mesh (Mars / Jovian)',
      nodes: 'Mars Olympus Mons Supervisory Node • Europa Relay',
      latency: '3 min – 45 min (One-Way Light Time)',
      consensus: 'Delay-Tolerant CRDT + Relativistic Merkle-DAG Reconciliation',
      detail: 'Local CFE-1.0 constitutional kernels enforce INV-01..28 autonomously during solar conjunction blackouts.',
    },
    {
      id: 3,
      tier: 'Tier 4: Interstellar & Multiversal Theoretical Horizon (Ω-GAR)',
      nodes: 'Light-Year+ Autonomous Probes & Post-Biological Substrates',
      latency: '4.2+ Years / Causal Separation',
      consensus: 'Zero Real-Time Dependency • Embedded CFE-1.0 + ECTP Corpus',
      detail: 'Self-contained mathematical invariance ensures permanent alignment with human constitutional dignity regardless of causal isolation.',
    },
  ];

  const synthesisSections = [
    {
      heading: 'I. Architectural Continuity Across Epochs (2026–2100+)',
      body: 'The GIEN Planetary and Multiversal Governance Mesh bridges immediate 2026 G-SIFI/LFI prudential supervision (EU AI Act, NIST AI RMF, Basel III/IV, SR 11-7, DORA) with century-scale civilizational resilience. By anchoring every 24-hour SGR-028 evaluation window into a post-quantum Merkle-DAG, short-term operational compliance directly constructs the immutable historical foundation for Epoch II (2035–2100+).',
    },
    {
      heading: 'II. Relativistic Consensus & Light-Cone Governance',
      body: 'As computational substrates expand beyond terrestrial latency bounds (<50ms) into cis-lunar (1.3s) and interplanetary (3–22 min) regimes, synchronous supervisory kill-switches become physically impossible under special relativity. GIEN solves this via embedded Constitutional Framework Engine (CFE-1.0) kernels inside local RTEE hardware enclaves that guarantee p(doom)_kernel <= 10^-5 without requiring Earth-bound round-trip arbitration.',
    },
    {
      heading: 'III. Thermodynamic & Cryptographic Permanence (ECTP)',
      body: 'Under the Eternal Corpus Transmission Protocol (ECTP), constitutional invariants INV-01 through INV-28 are encoded using dual lattice (FIPS 204 ML-DSA-65) and stateless hash-based (FIPS 205 SPHINCS+-256s) signatures on 5D nanostructured quartz and orbital beacons, ensuring verifiable governance provenance across millennia.',
    },
  ].filter(
    (s) =>
      !docSearch.trim() ||
      s.heading.toLowerCase().includes(docSearch.toLowerCase()) ||
      s.body.toLowerCase().includes(docSearch.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-100 flex items-center gap-3 font-mono">
          <Globe className="text-indigo-400" />
          LONG-HORIZON &amp; MULTIVERSAL GOVERNANCE ARCHITECTURE (2026–2100+ | Ω-GAR)
        </h1>
        <p className="text-xs font-mono text-gray-400 mt-1">
          Eternal Corpus Transmission Protocol (ECTP), 4-Tier Multiversal Mesh Topology, relativistic pulsar-timed consensus, and Long-Horizon Constitutional Synthesis.
        </p>
      </div>

      {/* SECTION A: ETERNAL CORPUS TRANSMISSION PROTOCOL (ECTP) */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-800 pb-3 font-mono">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-indigo-300">
              Section A: Eternal Corpus Transmission Protocol (ECTP) — Multi-Substrate Archival
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Click any transmission node on the SVG diagram or cards below to inspect century-scale archival primitives.
            </p>
          </div>
          <StatusBadge status="VERIFIED" text="ECTP BEACON PULSE: 86,400s ACTIVE" />
        </div>

        {/* Interactive ECTP SVG Diagram */}
        <svg viewBox="0 0 800 130" className="w-full h-32 bg-gray-950 rounded-lg border border-gray-800">
          <line x1={90} y1={65} x2={710} y2={65} stroke="#4f46e5" strokeWidth={2.5} strokeDasharray="6 4" />
          {ectpMechanisms.map((m, idx) => {
            const x = 90 + idx * 155;
            const isSelected = selectedEctpNode === idx;
            return (
              <g
                key={m.id}
                className="cursor-pointer"
                onClick={() => setSelectedEctpNode(idx)}
              >
                <circle
                  cx={x}
                  cy={65}
                  r={isSelected ? 20 : 15}
                  fill="#111827"
                  stroke={isSelected ? '#10b981' : '#6366f1'}
                  strokeWidth={3}
                />
                <text
                  x={x}
                  y={32}
                  textAnchor="middle"
                  className="fill-indigo-300 text-[10px] font-mono font-bold"
                >
                  0{idx + 1}
                </text>
                <text
                  x={x}
                  y={104}
                  textAnchor="middle"
                  className="fill-gray-200 text-[10px] font-mono"
                >
                  {m.nodeLabel}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 font-mono text-xs">
          {ectpMechanisms.map((m, idx) => (
            <div
              key={m.id}
              onClick={() => setSelectedEctpNode(idx)}
              className={`p-3.5 rounded-xl border cursor-pointer transition-all space-y-2 ${
                selectedEctpNode === idx
                  ? 'bg-indigo-950/70 border-indigo-400 text-gray-100'
                  : 'bg-gray-950 border-gray-800 text-gray-400 hover:border-gray-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-indigo-300 font-bold">{m.nodeLabel}</span>
                <StatusBadge status={m.status} size="sm" />
              </div>
              <div className="font-bold text-gray-100 text-xs">{m.name}</div>
              <p className="text-[11px] text-gray-300 leading-relaxed">{m.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* SECTION B: 4-TIER MULTIVERSAL MESH TOPOLOGY */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-800 pb-3 font-mono">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-indigo-300">
              Section B: 4-Tier Multiversal &amp; Relativistic Mesh Topology
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Concentric latency and causal-cone governance rings from Planetary (&lt;50ms) to Interstellar (Ω-GAR).
            </p>
          </div>
          <span className="text-xs text-emerald-400 font-bold">
            Ω-GAR COMPOSITE READINESS: 94.2%
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-center">
          {/* Interactive Concentric Topology SVG */}
          <div className="bg-gray-950 border border-gray-800 rounded-xl p-4 flex justify-center">
            <svg viewBox="0 0 280 280" className="w-64 h-64">
              {[115, 88, 60, 32].map((r, idx) => {
                const tierIdx = 3 - idx;
                const active = selectedTopologyTier === tierIdx;
                return (
                  <g
                    key={r}
                    className="cursor-pointer"
                    onClick={() => setSelectedTopologyTier(tierIdx)}
                  >
                    <circle
                      cx={140}
                      cy={140}
                      r={r}
                      fill={active ? 'rgba(99, 102, 241, 0.16)' : 'transparent'}
                      stroke={active ? '#10b981' : '#4f46e5'}
                      strokeWidth={active ? 2.5 : 1.5}
                      strokeDasharray={tierIdx >= 2 ? '4 3' : undefined}
                    />
                    <text
                      x={140}
                      y={140 - r + 12}
                      textAnchor="middle"
                      className="fill-gray-300 text-[8px] font-mono"
                    >
                      Tier {tierIdx + 1}
                    </text>
                  </g>
                );
              })}
              <circle cx={140} cy={140} r={8} fill="#10b981" />
            </svg>
          </div>

          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs">
            {meshTiers.map((t, idx) => (
              <div
                key={t.id}
                onClick={() => setSelectedTopologyTier(idx)}
                className={`p-4 rounded-xl border cursor-pointer transition-all space-y-2 ${
                  selectedTopologyTier === idx
                    ? 'bg-indigo-950/70 border-indigo-400 text-gray-100'
                    : 'bg-gray-950 border-gray-800 text-gray-400 hover:border-gray-700'
                }`}
              >
                <div className="font-bold text-indigo-300 text-xs">{t.tier}</div>
                <div className="text-[11px] text-emerald-400">
                  Latency: {t.latency} • {t.nodes}
                </div>
                <div className="text-[11px] text-gray-200 font-semibold">
                  Consensus: {t.consensus}
                </div>
                <p className="text-[11px] text-gray-400 leading-relaxed">{t.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SECTION C: LONG-HORIZON SYNTHESIS DOCUMENT (<title>, <abstract>, <content>) */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-mono">
          <h2 className="text-sm font-bold uppercase tracking-wider text-indigo-300">
            Section C: Long-Horizon GIEN Constitutional &amp; Governance Architecture Synthesis
          </h2>
          <div className="flex items-center bg-gray-900 border border-gray-800 rounded-lg px-3 py-1.5 text-xs">
            <Search className="w-3.5 h-3.5 text-gray-400 mr-2" />
            <input
              type="text"
              value={docSearch}
              onChange={(e) => setDocSearch(e.target.value)}
              placeholder="Search synthesis sections..."
              className="bg-transparent text-gray-100 focus:outline-none w-52"
            />
          </div>
        </div>

        <TaggedDocument
          title="Long-Horizon GIEN Constitutional & Multiversal Governance Architecture Synthesis (Epochs I & II: 2026–2100+ | Ω-GAR)"
          abstractText="Formal synthesis of the Global Intelligence & Existential Navigation (GIEN) long-horizon architecture under Constitutional Framework Engine CFE-1.0, Protocol SGR-028, and the Eternal Corpus Transmission Protocol (ECTP). Establishes substrate-independent mathematical guarantees that existential risk p(doom)_kernel remains bounded below 10^-5 across planetary, interplanetary, and interstellar light-cone horizons."
          content={
            <div className="space-y-4">
              {synthesisSections.map((sec) => (
                <div
                  key={sec.heading}
                  className="bg-gray-900/90 border border-gray-800 rounded-lg p-4 space-y-1.5"
                >
                  <h4 className="text-xs font-bold font-mono text-indigo-300">{sec.heading}</h4>
                  <p className="text-xs text-gray-300 leading-relaxed">{sec.body}</p>
                </div>
              ))}
            </div>
          }
        />
      </div>

      {/* SECTION D: SCENARIO PLANNER — GOVERNANCE TRANSITION & DISSOLUTION ARC (PHASES VI-δ → XIII & Ω-GAR) */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4 font-mono">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-800 pb-3">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-indigo-300">
              Section D: Governance Transition &amp; Dissolution Arc Scenario Planner (Phases VI-δ → XIII → Ω-GAR)
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Interactive timeline simulator modeling epoch transitions, p(doom)_kernel ceilings, and institutional dissolution milestones.
            </p>
          </div>
          <StatusBadge status="NOMINAL" text={`ACTIVE SIMULATED EPOCH: ${gienScenarioPhases[selectedPhaseIdx].phase}`} />
        </div>

        {/* SVG Timeline Trajectory */}
        <svg viewBox="0 0 840 120" className="w-full h-28 bg-gray-950 rounded-lg border border-gray-800">
          <line x1={70} y1={60} x2={770} y2={60} stroke="#312e81" strokeWidth={3} />
          {gienScenarioPhases.map((p, idx) => {
            const x = 70 + idx * 140;
            const isActive = selectedPhaseIdx === idx;
            return (
              <g
                key={p.phase}
                className="cursor-pointer"
                onClick={() => setSelectedPhaseIdx(idx)}
              >
                <circle
                  cx={x}
                  cy={60}
                  r={isActive ? 18 : 13}
                  fill={isActive ? '#312e81' : '#111827'}
                  stroke={isActive ? '#34d399' : '#6366f1'}
                  strokeWidth={2.5}
                />
                <text
                  x={x}
                  y={28}
                  textAnchor="middle"
                  className="fill-indigo-300 text-[10px] font-mono font-bold"
                >
                  {p.phase}
                </text>
                <text
                  x={x}
                  y={98}
                  textAnchor="middle"
                  className="fill-gray-400 text-[9px] font-mono"
                >
                  {p.epoch}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
          {gienScenarioPhases.map((p, idx) => (
            <button
              key={p.phase}
              type="button"
              onClick={() => setSelectedPhaseIdx(idx)}
              className={`p-2.5 rounded-lg border text-left transition-all ${
                selectedPhaseIdx === idx
                  ? 'bg-indigo-950/80 border-indigo-400 text-gray-100'
                  : 'bg-gray-950 border-gray-800 text-gray-400 hover:border-gray-700'
              }`}
            >
              <div className="font-bold text-indigo-300">{p.phase}</div>
              <div className="text-[10px] text-gray-400">{p.epoch}</div>
              <div className="text-[10px] text-emerald-400 mt-1">Readiness: {p.readiness}%</div>
            </button>
          ))}
        </div>

        {/* Active Phase Detail Panel */}
        <div className="bg-gray-950 border border-indigo-800/60 rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <div className="text-gray-500 text-[10px] uppercase">Phase Designation &amp; Horizon</div>
            <div className="text-sm font-bold text-gray-100 mt-1">
              {gienScenarioPhases[selectedPhaseIdx].phase} — {gienScenarioPhases[selectedPhaseIdx].name}
            </div>
            <div className="text-emerald-400 text-[11px] mt-1">
              Epoch Window: {gienScenarioPhases[selectedPhaseIdx].epoch} • p(doom)_kernel Ceiling: {gienScenarioPhases[selectedPhaseIdx].pDoomCeiling}
            </div>
          </div>
          <div>
            <div className="text-gray-500 text-[10px] uppercase">Constitutional Transition Trigger</div>
            <p className="text-gray-300 text-[11px] mt-1 leading-relaxed">
              {gienScenarioPhases[selectedPhaseIdx].transitionTrigger}
            </p>
          </div>
          <div>
            <div className="text-gray-500 text-[10px] uppercase">Institutional Dissolution Arc Status</div>
            <p className="text-indigo-200 text-[11px] mt-1 leading-relaxed">
              {gienScenarioPhases[selectedPhaseIdx].dissolutionArc}
            </p>
          </div>
        </div>
      </div>

      {/* SECTION D2: 2026-2035 CATEGORIZED OMNI-SENTINEL IMPLEMENTATION ROADMAP & ZKP PIPELINE */}
      <ZKPContainmentRoadmapComponent />
      <OmniSentinelRoadmapTimeline />

      {/* SECTION E: OMEGA TERMINAL ARTEFACTS (GIEN-UNIFIED-CODEX-OMEGA, GIEN-EPITAPH-OMEGA, GIEN-INVOCATION-OMEGA) */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4 font-mono">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-800 pb-3">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-400">
              Section E: Omega Terminal Constitutional Artefacts (CODEX • EPITAPH • INVOCATION)
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Immutable PQC-sealed terminal records anchored via Eternal Corpus Transmission Protocol (ECTP).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(['CODEX', 'EPITAPH', 'INVOCATION'] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedOmegaArtefact(key)}
                className={`px-3 py-1.5 rounded-lg text-xs border transition-colors ${
                  selectedOmegaArtefact === key
                    ? 'bg-emerald-950/80 border-emerald-500 text-emerald-300 font-bold'
                    : 'bg-gray-950 border-gray-800 text-gray-400 hover:text-gray-200'
                }`}
              >
                {omegaArtefacts[key].id}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-gray-950 border border-gray-800 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
          <span className="text-emerald-300 font-bold">
            Artefact ID: {omegaArtefacts[selectedOmegaArtefact].id}
          </span>
          <span className="text-gray-400 truncate">
            SHA3-512 / Merkle Root: {omegaArtefacts[selectedOmegaArtefact].hash}
          </span>
          <span className="text-indigo-300">
            {omegaArtefacts[selectedOmegaArtefact].signature}
          </span>
        </div>

        <TaggedDocument
          title={omegaArtefacts[selectedOmegaArtefact].title}
          abstractText={omegaArtefacts[selectedOmegaArtefact].abstractText}
          content={
            <p className="text-xs text-gray-200 font-mono leading-relaxed">
              {omegaArtefacts[selectedOmegaArtefact].content}
            </p>
          }
        />
      </div>
    </div>
  );
};
