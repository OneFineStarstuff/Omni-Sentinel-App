import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  Share2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Download,
  Layers,
  ShieldCheck,
  Info,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

export interface TopologyNode extends d3.SimulationNodeDatum {
  id: string;
  name: string;
  group: 'FRAMEWORK' | 'GIEN_PHASE' | 'STACK' | 'INVARIANT';
  level: number;
  description: string;
  authorityOrStandard: string;
  activeStatus: 'NOMINAL' | 'ENFORCING' | 'CERTIFIED' | 'PROJECTED';
}

export interface TopologyLink extends d3.SimulationLinkDatum<TopologyNode> {
  source: string | TopologyNode;
  target: string | TopologyNode;
  relation: string;
  strength?: number;
}

const TOPOLOGY_NODES: TopologyNode[] = [
  // Institutional Governance Stacks
  { id: 'stack-omni', name: 'Omni-Sentinel Core (v12.4)', group: 'STACK', level: 1, description: 'Primary planetary governance mesh controller handling real-time telemetry and SCRAM triggers.', authorityOrStandard: 'GIEN Central Control Plane', activeStatus: 'NOMINAL' },
  { id: 'stack-moe', name: 'StaR-MoE Router (v3.1)', group: 'STACK', level: 2, description: 'Mixture-of-Experts routing guardrails managing 84B token/sec throughput with alignment bounds.', authorityOrStandard: 'Inference Enclave Gatekeeper', activeStatus: 'NOMINAL' },
  { id: 'stack-containment', name: 'Containment Ring (v9.0)', group: 'STACK', level: 2, description: 'Zero-trust virtual and physical boundaries across multi-cloud confidential enclaves.', authorityOrStandard: 'Hardware TEE Microsegmentation', activeStatus: 'NOMINAL' },
  { id: 'stack-worm', name: 'PQC WORM Vault (v4.2)', group: 'STACK', level: 2, description: 'AWS S3 Object Lock and Merkle-DAG ledger with dual post-quantum digital signatures.', authorityOrStandard: 'SEC Rule 17a-4(f) Vault', activeStatus: 'CERTIFIED' },

  // International AI Safety Frameworks
  { id: 'fw-eu', name: 'EU AI Act (Reg. 2024/1689)', group: 'FRAMEWORK', level: 1, description: 'Binding extraterritorial regulation governing GPAI systemic risks, human oversight, and conformity.', authorityOrStandard: 'European AI Office', activeStatus: 'ENFORCING' },
  { id: 'fw-nist', name: 'NIST AI RMF 1.0 & AI 600-1', group: 'FRAMEWORK', level: 1, description: 'Risk Management Framework for generative AI, adversarial robustness, and drift mapping.', authorityOrStandard: 'US National Institute of Standards & Technology', activeStatus: 'ENFORCING' },
  { id: 'fw-iso', name: 'ISO/IEC 42001:2023', group: 'FRAMEWORK', level: 1, description: 'Standardized Artificial Intelligence Management System (AIMS) for continuous assurance.', authorityOrStandard: 'ISO / IEC Certification Body', activeStatus: 'CERTIFIED' },
  { id: 'fw-dora', name: 'DORA (Reg. 2022/2554)', group: 'FRAMEWORK', level: 1, description: 'Digital Operational Resilience Act mandating 300s alert escalation and ICT redundancy.', authorityOrStandard: 'EBA / ESMA / EIOPA', activeStatus: 'ENFORCING' },
  { id: 'fw-basel', name: 'Basel III/IV Model Risk', group: 'FRAMEWORK', level: 1, description: 'Pillar 1/2 capital adequacy buffers against algorithmic contagion shocks.', authorityOrStandard: 'BCBS / Federal Reserve', activeStatus: 'CERTIFIED' },

  // GIEN Civilizational Phases
  { id: 'phase-vi', name: 'GIEN Phase VI-δ (Active 2026)', group: 'GIEN_PHASE', level: 1, description: 'Decentralized autonomous regulatory node mesh across heterogeneous cloud enclaves.', authorityOrStandard: 'Sovereign Regulatory Colleges', activeStatus: 'NOMINAL' },
  { id: 'phase-vii', name: 'GIEN Phase VII (2028)', group: 'GIEN_PHASE', level: 2, description: 'Planetary hyperscale enclave verification and post-quantum lattice consensus.', authorityOrStandard: 'Planetary Consensus Quorum', activeStatus: 'PROJECTED' },
  { id: 'phase-viii', name: 'GIEN Phase VIII (2030)', group: 'GIEN_PHASE', level: 2, description: 'Sub-microsecond optical pyro-relays enforcing immediate physical disconnection.', authorityOrStandard: 'Physical Containment Coalition', activeStatus: 'PROJECTED' },
  { id: 'phase-omega', name: 'GIEN Ω-GAR (Deep-Time Codex)', group: 'GIEN_PHASE', level: 3, description: 'Terminal civilizational governance anchor codifying GIEN-UNIFIED-CODEX-OMEGA.', authorityOrStandard: 'Eternal Corpus Protocol (ECTP)', activeStatus: 'PROJECTED' },

  // Core Bedrock Invariants
  { id: 'inv-scram', name: 'Autonomous Hardware SCRAM', group: 'INVARIANT', level: 1, description: 'Instantaneous circuit breaker halting inference if S_sys > 0.850 or p(doom) breaches ceiling.', authorityOrStandard: 'Protocol SGR-028 Invariant', activeStatus: 'ENFORCING' },
  { id: 'inv-pcr', name: 'TPM PCR[10] Golden Attestation', group: 'INVARIANT', level: 1, description: 'Hardware-rooted quote measurement matching immutable firmware digest.', authorityOrStandard: 'NIST SP 800-193 Root of Trust', activeStatus: 'ENFORCING' },
  { id: 'inv-worm', name: 'SEC 17a-4 7-Year Legal Hold', group: 'INVARIANT', level: 1, description: 'Unmodifiable WORM retention enforcing non-repudiation across all audit batches.', authorityOrStandard: 'FINRA 4511 & Protocol SGR-028', activeStatus: 'CERTIFIED' },
];

const TOPOLOGY_LINKS: TopologyLink[] = [
  // Omni-Sentinel links to stacks
  { source: 'stack-omni', target: 'stack-moe', relation: 'governs_routing' },
  { source: 'stack-omni', target: 'stack-containment', relation: 'enforces_boundary' },
  { source: 'stack-omni', target: 'stack-worm', relation: 'commits_audit' },

  // Frameworks enforce stacks
  { source: 'fw-eu', target: 'stack-omni', relation: 'mandates_conformity' },
  { source: 'fw-eu', target: 'inv-scram', relation: 'requires_human_override' },
  { source: 'fw-nist', target: 'stack-moe', relation: 'bounds_drift' },
  { source: 'fw-iso', target: 'stack-omni', relation: 'audits_aims' },
  { source: 'fw-dora', target: 'stack-containment', relation: 'mandates_300s_escalation' },
  { source: 'fw-basel', target: 'inv-scram', relation: 'enforces_capital_scram' },

  // GIEN Phases evolve Omni-Sentinel
  { source: 'phase-vi', target: 'stack-omni', relation: 'current_runtime' },
  { source: 'phase-vi', target: 'phase-vii', relation: 'evolution_path' },
  { source: 'phase-vii', target: 'phase-viii', relation: 'evolution_path' },
  { source: 'phase-viii', target: 'phase-omega', relation: 'terminal_anchor' },

  // Invariants anchor stacks
  { source: 'inv-pcr', target: 'stack-containment', relation: 'hardware_root' },
  { source: 'inv-worm', target: 'stack-worm', relation: 'storage_invariant' },
  { source: 'inv-scram', target: 'stack-containment', relation: 'pyro_relay_cutoff' },
  { source: 'phase-omega', target: 'inv-scram', relation: 'eternal_codex_axiom' },
];

export const GovernanceTopology: React.FC = () => {
  const { showToast } = useToast();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [selectedNode, setSelectedNode] = useState<TopologyNode | null>(TOPOLOGY_NODES[0]);

  useEffect(() => {
    if (!svgRef.current || !containerRef.current) return;

    d3.select(svgRef.current).selectAll('*').remove();

    const containerWidth = containerRef.current.clientWidth || 900;
    const height = 480;

    const svg = d3
      .select(svgRef.current)
      .attr('width', containerWidth)
      .attr('height', height)
      .attr('viewBox', [0, 0, containerWidth, height]);

    // Background Glow / Grid Group
    const g = svg.append('g').attr('class', 'main-topology-group');

    // Zoom behavior
    const zoom = d3.zoom<SVGSVGElement, unknown>().scaleExtent([0.5, 3]).on('zoom', (event) => {
      g.attr('transform', event.transform);
    });

    svg.call(zoom);

    // Deep copy data for D3 mutation
    const nodes: TopologyNode[] = TOPOLOGY_NODES.map((d) => ({ ...d }));
    const links: TopologyLink[] = TOPOLOGY_LINKS.map((d) => ({ ...d }));

    // Force Simulation Setup
    const simulation = d3
      .forceSimulation<TopologyNode>(nodes)
      .force(
        'link',
        d3
          .forceLink<TopologyNode, TopologyLink>(links)
          .id((d) => d.id)
          .distance(95)
      )
      .force('charge', d3.forceManyBody().strength(-240))
      .force('center', d3.forceCenter(containerWidth / 2, height / 2))
      .force('collision', d3.forceCollide().radius(32));

    // Arrowhead marker definition
    svg
      .append('defs')
      .append('marker')
      .attr('id', 'arrow')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 22)
      .attr('refY', 0)
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', '#475569');

    // Draw Links
    const link = g
      .append('g')
      .attr('class', 'links')
      .selectAll('line')
      .data(links)
      .enter()
      .append('line')
      .attr('stroke', '#334155')
      .attr('stroke-width', 1.5)
      .attr('stroke-dasharray', (d) =>
        (d.source as any)?.group === 'GIEN_PHASE' ? '4 3' : 'none'
      )
      .attr('marker-end', 'url(#arrow)');

    // Color by group
    const getNodeColor = (group: TopologyNode['group']) => {
      switch (group) {
        case 'STACK':
          return '#06b6d4'; // Cyan
        case 'FRAMEWORK':
          return '#a855f7'; // Purple
        case 'GIEN_PHASE':
          return '#3b82f6'; // Blue
        case 'INVARIANT':
          return '#10b981'; // Emerald
        default:
          return '#94a3b8';
      }
    };

    // Draw Nodes
    const node = g
      .append('g')
      .attr('class', 'nodes')
      .selectAll('g')
      .data(nodes)
      .enter()
      .append('g')
      .attr('class', 'node-item')
      .style('cursor', 'pointer')
      .call(
        d3
          .drag<SVGGElement, TopologyNode>()
          .on('start', (event, d) => {
            if (!event.active) simulation.alphaTarget(0.3).restart();
            d.fx = d.x;
            d.fy = d.y;
          })
          .on('drag', (event, d) => {
            d.fx = event.x;
            d.fy = event.y;
          })
          .on('end', (event, d) => {
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
          })
      )
      .on('click', (_, d) => {
        setSelectedNode(d);
      });

    // Outer Pulsing Glow Circle
    node
      .append('circle')
      .attr('r', 16)
      .attr('fill', (d) => getNodeColor(d.group))
      .attr('fill-opacity', 0.2)
      .attr('stroke', (d) => getNodeColor(d.group))
      .attr('stroke-width', 1.5);

    // Inner Solid Circle
    node
      .append('circle')
      .attr('r', 8)
      .attr('fill', (d) => getNodeColor(d.group));

    // Text Label
    node
      .append('text')
      .text((d) => d.name)
      .attr('x', 14)
      .attr('y', 4)
      .attr('font-family', 'monospace')
      .attr('font-size', '10px')
      .attr('fill', '#e2e8f0')
      .style('pointer-events', 'none');

    // Tick update
    simulation.on('tick', () => {
      link
        .attr('x1', (d) => (d.source as any).x)
        .attr('y1', (d) => (d.source as any).y)
        .attr('x2', (d) => (d.target as any).x)
        .attr('y2', (d) => (d.target as any).y);

      node.attr('transform', (d) => `translate(${d.x},${d.y})`);
    });
  }, []);

  const handleExportJson = () => {
    const payload = {
      exportId: `GOVERNANCE-TOPOLOGY-${Date.now()}`,
      exportedAt: new Date().toISOString(),
      nodes: TOPOLOGY_NODES,
      links: TOPOLOGY_LINKS,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `OmniSentinel-Governance-Topology-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported Governance Topology force-directed graph data to JSON.', {
      title: 'Topology Data Exported',
      variant: 'SUCCESS',
    });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6 shadow-2xl">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-cyan-950/80 border border-cyan-800/80 rounded text-cyan-400">
              <Share2 className="w-5 h-5" />
            </span>
            <h2 className="text-slate-100 font-bold font-mono text-base uppercase tracking-wider">
              D3 Governance Topology (Frameworks, GIEN Phases &amp; Stacks)
            </h2>
          </div>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Force-directed graph visualizing the structural relationships, statutory bounds, and telemetry interconnections across the global AI safety governance mesh.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 px-3 py-1.5 rounded-lg text-xs font-mono transition-colors flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> EXPORT GRAPH JSON
          </button>
        </div>
      </div>

      {/* SVG Container */}
      <div
        ref={containerRef}
        className="w-full bg-slate-950 rounded-xl border border-slate-800/80 overflow-hidden relative shadow-inner"
      >
        <svg ref={svgRef} className="w-full h-[480px]" />

        {/* Legend Overlay */}
        <div className="absolute bottom-3 left-3 bg-slate-900/90 border border-slate-800 p-2.5 rounded-lg font-mono text-[10px] space-y-1.5 backdrop-blur-sm">
          <div className="text-slate-500 font-bold uppercase mb-1">Topology Node Groups:</div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400"></span>
            <span className="text-slate-300">Governance Stacks (CEE Core)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-purple-400"></span>
            <span className="text-slate-300">Regulatory Frameworks (EU/NIST/DORA)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-400"></span>
            <span className="text-slate-300">GIEN Civilizational Phases (VI-δ to Ω)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
            <span className="text-slate-300">Bedrock Invariants (SCRAM/WORM)</span>
          </div>
        </div>
      </div>

      {/* Node Inspector Card */}
      {selectedNode && (
        <div className="bg-slate-950 border border-cyan-800/80 rounded-xl p-5 space-y-3 font-mono text-xs animate-in fade-in duration-300">
          <div className="flex flex-wrap justify-between items-start gap-2 border-b border-slate-800 pb-3">
            <div>
              <div className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <span>{selectedNode.name}</span>
                <span className="text-[10px] text-cyan-400 bg-cyan-950/70 border border-cyan-800 px-2 py-0.5 rounded uppercase">
                  {selectedNode.group}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Authority / Standard: <strong className="text-purple-300">{selectedNode.authorityOrStandard}</strong>
              </div>
            </div>

            <StatusBadge status="GREEN" text={selectedNode.activeStatus} size="sm" />
          </div>

          <p className="text-slate-300 text-xs leading-relaxed bg-slate-900/60 p-3 rounded-lg border border-slate-800">
            {selectedNode.description}
          </p>
        </div>
      )}
    </div>
  );
};
