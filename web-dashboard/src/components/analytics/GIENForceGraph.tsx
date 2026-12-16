import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Network, Maximize2, RotateCcw, ShieldCheck, Layers, Info } from 'lucide-react';

interface GraphNode extends d3.SimulationNodeDatum {
  id: string;
  name: string;
  type: 'GIEN_DOMAIN' | 'JURISDICTION_NODE' | 'TREATY_ROOT' | 'CRYPTO_ANCHOR';
  status: 'NOMINAL' | 'ELEVATED' | 'CRITICAL' | 'COMPLIANT';
  jurisdiction?: string;
  weight?: number;
  description: string;
}

interface GraphLink extends d3.SimulationLinkDatum<GraphNode> {
  source: string | GraphNode;
  target: string | GraphNode;
  protocol: string;
  strength?: number;
}

const INITIAL_NODES: GraphNode[] = [
  // GIEN Control Domains
  { id: 'GIEN-D01', name: 'D01: Constitutional Invariants', type: 'GIEN_DOMAIN', status: 'COMPLIANT', weight: 16, description: 'TLA+ machine-verified mathematical constraints on agent intent space.' },
  { id: 'GIEN-D02', name: 'D02: Zero-Trust Hardware Attestation', type: 'GIEN_DOMAIN', status: 'ELEVATED', weight: 15, description: 'AMD SEV-SNP & Intel TDX hardware enclave continuous quotes.' },
  { id: 'GIEN-D03', name: 'D03: zkML Proof Pipeline', type: 'GIEN_DOMAIN', status: 'COMPLIANT', weight: 14, description: 'Halo2 / Groth16 zero-knowledge verification of model inferences.' },
  { id: 'GIEN-D04', name: 'D04: PQC Immutable WORM Ledger', type: 'GIEN_DOMAIN', status: 'COMPLIANT', weight: 15, description: 'NIST FIPS 204 ML-DSA-87 quantum-resistant tamper-evident chain.' },
  { id: 'GIEN-D05', name: 'D05: OSCAL Policy Engine', type: 'GIEN_DOMAIN', status: 'COMPLIANT', weight: 13, description: 'Continuous compliance mapping across NIST SP 800-53 and ISO 42001.' },
  { id: 'GIEN-D06', name: 'D06: Supervisory Digital Twin', type: 'GIEN_DOMAIN', status: 'COMPLIANT', weight: 14, description: 'Counterfactual stress testing and synthetic drill replay runtime.' },
  { id: 'GIEN-D07', name: 'D07: Compute Governance Quotas', type: 'GIEN_DOMAIN', status: 'COMPLIANT', weight: 15, description: 'Multi-cluster FLOP allocation ceilings and dynamic thermal throttling.' },
  { id: 'GIEN-D08', name: 'D08: Autonomous Sub-Agent Containment', type: 'GIEN_DOMAIN', status: 'COMPLIANT', weight: 15, description: 'Sub-500ms mechanical isolation relays for rogue execution.' },

  // Cross-Jurisdictional Regulatory Nodes
  { id: 'JUR-US-NIST', name: 'US: NIST AI Safety Institute', type: 'JURISDICTION_NODE', jurisdiction: 'United States', status: 'COMPLIANT', weight: 14, description: 'NIST AI RMF 1.0 & AI 600-1 Frontier Model Safety Consortium node.' },
  { id: 'JUR-EU-AIO', name: 'EU: European AI Office', type: 'JURISDICTION_NODE', jurisdiction: 'European Union', status: 'COMPLIANT', weight: 14, description: 'EU AI Act GPAI Articles 51–55 systemic risk auditing node (Brussels).' },
  { id: 'JUR-UK-AISI', name: 'UK: AI Security Institute', type: 'JURISDICTION_NODE', jurisdiction: 'United Kingdom', status: 'COMPLIANT', weight: 12, description: 'UK AISI independent pre-deployment model red-teaming hub.' },
  { id: 'JUR-JP-METI', name: 'JP: Hiroshima AI Process Node', type: 'JURISDICTION_NODE', jurisdiction: 'Japan', status: 'COMPLIANT', weight: 12, description: 'G7 Digital Ministers Hiroshima Accord synthetic watermarking anchor.' },
  { id: 'JUR-CH-UN', name: 'CH: UN HLAB-AI Registry', type: 'JURISDICTION_NODE', jurisdiction: 'United Nations / Geneva', status: 'COMPLIANT', weight: 15, description: 'Global registry for frontier cognitive training runs exceeding 10²⁶ FLOPs.' },
  { id: 'JUR-SG-MAS', name: 'SG: Veritas FEAT Consortium', type: 'JURISDICTION_NODE', jurisdiction: 'Singapore', status: 'COMPLIANT', weight: 11, description: 'Monetary Authority of Singapore fairness, ethics, and accountability bridge.' },

  // Crypto / Supervisory Anchor
  { id: 'ANCHOR-WORM-01', name: 'Post-Quantum Merkle Root Anchor', type: 'CRYPTO_ANCHOR', status: 'COMPLIANT', weight: 18, description: 'Global root hash verifying state transitions across all sovereign clusters.' }
];

const INITIAL_LINKS: GraphLink[] = [
  { source: 'GIEN-D01', target: 'JUR-US-NIST', protocol: 'OSCAL-1.1.2' },
  { source: 'GIEN-D01', target: 'JUR-EU-AIO', protocol: 'EU-AI-ACT-ART51' },
  { source: 'GIEN-D02', target: 'JUR-US-NIST', protocol: 'SP-800-53-R5' },
  { source: 'GIEN-D02', target: 'ANCHOR-WORM-01', protocol: 'FIPS-204-PQC' },
  { source: 'GIEN-D03', target: 'ANCHOR-WORM-01', protocol: 'ZK-SNARK-HALO2' },
  { source: 'GIEN-D04', target: 'ANCHOR-WORM-01', protocol: 'WORM-LEDGER-HASH' },
  { source: 'GIEN-D04', target: 'JUR-CH-UN', protocol: 'UN-HLAB-ACCORD' },
  { source: 'GIEN-D05', target: 'JUR-EU-AIO', protocol: 'ISO-42001-AIMS' },
  { source: 'GIEN-D05', target: 'JUR-UK-AISI', protocol: 'RED-TEAM-FEED' },
  { source: 'GIEN-D07', target: 'JUR-CH-UN', protocol: '10^26-FLOP-QUOTA' },
  { source: 'GIEN-D07', target: 'JUR-US-NIST', protocol: 'CRITICAL-INFRA-SLA' },
  { source: 'GIEN-D08', target: 'GIEN-D01', protocol: 'EAIP-CONTAINMENT' },
  { source: 'GIEN-D08', target: 'GIEN-D06', protocol: 'DRILL-047-REPLAY' },
  { source: 'JUR-EU-AIO', target: 'JUR-CH-UN', protocol: 'MULTILATERAL-TREATY' },
  { source: 'JUR-JP-METI', target: 'JUR-UK-AISI', protocol: 'G7-HIROSHIMA-CONSENSUS' },
  { source: 'JUR-SG-MAS', target: 'GIEN-D05', protocol: 'FEAT-AUDIT' }
];

export const GIENForceGraph: React.FC = () => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(INITIAL_NODES[0]);
  const [filterType, setFilterType] = useState<string>('ALL');

  useEffect(() => {
    if (!svgRef.current || !containerRef.current) return;

    const width = containerRef.current.clientWidth || 800;
    const height = 480;

    // Filter nodes and links if selected
    const nodes: GraphNode[] = JSON.parse(JSON.stringify(
      filterType === 'ALL' ? INITIAL_NODES : INITIAL_NODES.filter(n => n.type === filterType || n.type === 'CRYPTO_ANCHOR')
    ));

    const nodeIds = new Set(nodes.map(n => n.id));
    const links: GraphLink[] = JSON.parse(JSON.stringify(
      INITIAL_LINKS.filter(l => nodeIds.has(l.source as string) && nodeIds.has(l.target as string))
    ));

    // Clear previous SVG contents
    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('width', '100%')
      .attr('height', height);

    // Zoom container
    const g = svg.append('g').attr('class', 'graph-container');

    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.5, 3])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });

    svg.call(zoom);

    // Force simulation
    const simulation = d3.forceSimulation<GraphNode>(nodes)
      .force('link', d3.forceLink<GraphNode, GraphLink>(links).id(d => d.id).distance(100))
      .force('charge', d3.forceManyBody().strength(-240))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(28));

    // Draw links
    const link = g.append('g')
      .attr('class', 'links')
      .selectAll('line')
      .data(links)
      .enter()
      .append('line')
      .attr('stroke', '#334155')
      .attr('stroke-width', 1.5)
      .attr('stroke-dasharray', (d: any) => d.protocol.includes('PQC') || d.protocol.includes('ZK') ? '4 2' : 'none')
      .attr('stroke-opacity', 0.6);

    // Link labels for protocol
    const linkLabels = g.append('g')
      .attr('class', 'link-labels')
      .selectAll('text')
      .data(links)
      .enter()
      .append('text')
      .attr('font-size', '8px')
      .attr('font-family', 'monospace')
      .attr('fill', '#64748b')
      .attr('text-anchor', 'middle')
      .text((d: any) => d.protocol);

    // Draw nodes
    const node = g.append('g')
      .attr('class', 'nodes')
      .selectAll('g')
      .data(nodes)
      .enter()
      .append('g')
      .attr('cursor', 'pointer')
      .call(
        d3.drag<SVGGElement, GraphNode>()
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
      );

    // Node circles with pulsing halo for selected/crypto anchor
    node.append('circle')
      .attr('r', d => (d.weight || 12) + 2)
      .attr('fill', d => {
        if (d.type === 'CRYPTO_ANCHOR') return '#06b6d4';
        if (d.type === 'GIEN_DOMAIN') return d.status === 'ELEVATED' ? '#f59e0b' : '#38bdf8';
        return '#10b981';
      })
      .attr('fill-opacity', 0.2)
      .attr('stroke', d => {
        if (d.type === 'CRYPTO_ANCHOR') return '#22d3ee';
        if (d.type === 'GIEN_DOMAIN') return d.status === 'ELEVATED' ? '#fbbf24' : '#0ea5e9';
        return '#34d399';
      })
      .attr('stroke-width', 1.5);

    node.append('circle')
      .attr('r', d => d.weight || 12)
      .attr('fill', d => {
        if (d.type === 'CRYPTO_ANCHOR') return '#0891b2';
        if (d.type === 'GIEN_DOMAIN') return d.status === 'ELEVATED' ? '#b45309' : '#0284c7';
        return '#047857';
      })
      .attr('stroke', '#0f172a')
      .attr('stroke-width', 2);

    // Node icon/code labels
    node.append('text')
      .attr('font-size', '9px')
      .attr('font-family', 'monospace')
      .attr('font-weight', 'bold')
      .attr('fill', '#f8fafc')
      .attr('text-anchor', 'middle')
      .attr('dy', '3px')
      .text(d => d.id.replace('GIEN-', '').replace('JUR-', ''));

    // Node titles below
    node.append('text')
      .attr('font-size', '9px')
      .attr('font-family', 'sans-serif')
      .attr('fill', '#94a3b8')
      .attr('text-anchor', 'middle')
      .attr('dy', d => (d.weight || 12) + 14)
      .text(d => d.name.length > 20 ? d.name.substring(0, 19) + '…' : d.name);

    // Click handler
    node.on('click', (_, d) => {
      setSelectedNode(d);
      node.selectAll('circle').attr('stroke-width', 2);
    });

    simulation.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);

      linkLabels
        .attr('x', (d: any) => (d.source.x + d.target.x) / 2)
        .attr('y', (d: any) => (d.source.y + d.target.y) / 2 - 4);

      node.attr('transform', d => `translate(${d.x},${d.y})`);
    });

    return () => {
      simulation.stop();
    };
  }, [filterType]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Network className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-semibold text-slate-100 font-mono tracking-wide">
              GIEN CONTROL DOMAIN & CROSS-JURISDICTIONAL INTERDEPENDENCY GRAPH (D3.JS)
            </h2>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
              FORCE-DIRECTED TOPOLOGY
            </span>
          </div>
          <p className="text-xs text-slate-400 font-mono mt-0.5">
            Interactive real-time graph mapping dependencies between the 8 GIEN operational control domains, 6 transnational regulatory institutes, and the PQC Merkle ledger.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {['ALL', 'GIEN_DOMAIN', 'JURISDICTION_NODE'].map(filter => (
            <button
              key={filter}
              onClick={() => setFilterType(filter)}
              className={`px-2.5 py-1 rounded text-[11px] font-mono transition-colors ${
                filterType === filter
                  ? 'bg-cyan-900 text-cyan-200 border border-cyan-700'
                  : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              {filter.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Main visualization grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Force Directed Graph Canvas */}
        <div ref={containerRef} className="lg:col-span-3 bg-slate-950 border border-slate-800 rounded-lg relative overflow-hidden">
          <div className="absolute top-3 left-3 z-10 flex items-center gap-3 bg-slate-900/90 border border-slate-800 px-3 py-1.5 rounded text-[11px] font-mono text-slate-300">
            <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-cyan-400"></span> GIEN Domains</span>
            <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-400"></span> Sovereign Jurisdictions</span>
            <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-cyan-600"></span> PQC Anchor</span>
          </div>

          <div className="absolute bottom-3 right-3 z-10 text-[10px] font-mono text-slate-500 bg-slate-900/80 px-2 py-1 rounded border border-slate-800">
            Drag nodes to explore forces • Scroll to zoom
          </div>

          <svg ref={svgRef} className="w-full h-[480px] block"></svg>
        </div>

        {/* Node Inspector Sidebar */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 font-mono text-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-cyan-400 border-b border-slate-800 pb-2 mb-3">
              <Info className="w-4 h-4" />
              <span className="font-bold uppercase tracking-wider">Node Inspector</span>
            </div>

            {selectedNode ? (
              <div className="space-y-3">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase tracking-widest block">Node Identifier</span>
                  <div className="text-cyan-300 font-bold">{selectedNode.id}</div>
                </div>

                <div>
                  <span className="text-[10px] text-slate-500 uppercase tracking-widest block">Entity Name</span>
                  <div className="text-slate-200">{selectedNode.name}</div>
                </div>

                <div>
                  <span className="text-[10px] text-slate-500 uppercase tracking-widest block">Classification</span>
                  <div className="text-slate-300">
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-cyan-400 border border-slate-700">
                      {selectedNode.type}
                    </span>
                  </div>
                </div>

                {selectedNode.jurisdiction && (
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase tracking-widest block">Jurisdiction</span>
                    <div className="text-slate-200">{selectedNode.jurisdiction}</div>
                  </div>
                )}

                <div>
                  <span className="text-[10px] text-slate-500 uppercase tracking-widest block">Supervisory Status</span>
                  <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                    selectedNode.status === 'COMPLIANT' || selectedNode.status === 'NOMINAL'
                      ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                      : 'bg-amber-950 text-amber-400 border border-amber-800'
                  }`}>
                    {selectedNode.status}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] text-slate-500 uppercase tracking-widest block">Functional Mandate</span>
                  <p className="text-slate-400 text-[11px] leading-relaxed mt-1 font-sans">
                    {selectedNode.description}
                  </p>
                </div>
              </div>
            ) : (
              <div className="text-slate-500 text-center py-10">Click any node in the graph to inspect governance telemetry.</div>
            )}
          </div>

          <div className="border-t border-slate-800 pt-3 text-[10px] text-slate-500">
            D3 Force Simulation: Alpha target 0.00 • Collision Radius 28px
          </div>
        </div>
      </div>
    </div>
  );
};
