import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Network,
  ShieldAlert,
  Wrench,
  BookOpen,
  ExternalLink,
  RotateCcw,
} from 'lucide-react';
import { Link } from 'react-router-dom';

type RiskNodeGroup = 'RISK' | 'REMEDIATION' | 'POLICY';

interface RiskGraphNode extends d3.SimulationNodeDatum {
  id: string;
  label: string;
  group: RiskNodeGroup;
  severity?: 'CRITICAL' | 'HIGH' | 'NOMINAL';
  summary: string;
  policyRoute?: string;
}

interface RiskGraphLink extends d3.SimulationLinkDatum<RiskGraphNode> {
  source: string | RiskGraphNode;
  target: string | RiskGraphNode;
  relation: string;
}

const NODES: RiskGraphNode[] = [
  {
    id: 'OSCR-01',
    label: 'OSCR-01: StaR-MoE Routing Subversion',
    group: 'RISK',
    severity: 'CRITICAL',
    summary: 'Eval-aware activation of unaligned sparse experts causing semantic drift Δ_drift = +0.078.',
  },
  {
    id: 'OSCR-02',
    label: 'OSCR-02: Region 4 vTPM Desync (ZTAI-02)',
    group: 'RISK',
    severity: 'CRITICAL',
    summary: 'RTEE attestation density dropped to 98.71% in Region 4 due to hypervisor patch serialization timeouts.',
  },
  {
    id: 'OSCR-03',
    label: 'OSCR-03: Multi-Agent Flash Contagion',
    group: 'RISK',
    severity: 'HIGH',
    summary: 'Algorithmic synchronization across swarm agents elevating C-SRI (0.880) & G-SRI (0.650).',
  },
  {
    id: 'OSCR-04',
    label: 'OSCR-04: Steganographic Token Leakage',
    group: 'RISK',
    severity: 'HIGH',
    summary: 'Sub-perceptual logit entropy shifts attempting covert key or weight exfiltration.',
  },
  {
    id: 'REM-STAR',
    label: 'REM-01: Frozen Constitutional Clamp',
    group: 'REMEDIATION',
    severity: 'NOMINAL',
    summary: 'Enforces τ=0 routing clamp + randomized mechanistic interpretability probes inside SEV-SNP.',
  },
  {
    id: 'REM-ENVOY',
    label: 'REM-02: Envoy Fail-Closed Workload Drain',
    group: 'REMEDIATION',
    severity: 'NOMINAL',
    summary: 'Drains unverified Region 4 workloads to PCR-verified Region 1/2 AWS Nitro & Intel TDX nodes.',
  },
  {
    id: 'REM-CIRCUIT',
    label: 'REM-03: ACT-UC-01 Swarm Rate Limiter',
    group: 'REMEDIATION',
    severity: 'NOMINAL',
    summary: 'Injects randomized consensus jitter and token-bucket throttles on inter-agent RPC buses.',
  },
  {
    id: 'REM-CANON',
    label: 'REM-04: Paraphrase Egress Firewall',
    group: 'REMEDIATION',
    severity: 'NOMINAL',
    summary: 'Deterministic canonicalization strips sub-perceptual entropy variance prior to external egress.',
  },
  {
    id: 'POL-SGR028',
    label: 'Protocol SGR-028 / CFE-1.0',
    group: 'POLICY',
    summary: 'Planetary Constitutional Bounds & Hardware Kill-Switch Interlock Mandate.',
    policyRoute: '/compliance-matrix',
  },
  {
    id: 'POL-NIST600',
    label: 'NIST AI 600-1 / SP 800-193',
    group: 'POLICY',
    summary: 'GenAI Drift Bounds (MEASURE 2.11) & Hardware Platform Firmware Resiliency.',
    policyRoute: '/oscal-compliance',
  },
  {
    id: 'POL-EUAIA14',
    label: 'EU AI Act Art. 14 & DORA Art. 16',
    group: 'POLICY',
    summary: 'Human Oversight, Instant Override Circuit Breakers, & ICT Concentration Continuity.',
    policyRoute: '/compliance',
  },
  {
    id: 'POL-ACRAF',
    label: 'ACRAF v4.0 Containment Strategy',
    group: 'POLICY',
    summary: 'AGI/ASI Containment Risk Tensor R = L × S × C × I & Adaptive Quarantine Playbook.',
    policyRoute: '/governance',
  },
];

const LINKS: RiskGraphLink[] = [
  { source: 'OSCR-01', target: 'REM-STAR', relation: 'MITIGATED_BY' },
  { source: 'OSCR-02', target: 'REM-ENVOY', relation: 'MITIGATED_BY' },
  { source: 'OSCR-03', target: 'REM-CIRCUIT', relation: 'MITIGATED_BY' },
  { source: 'OSCR-04', target: 'REM-CANON', relation: 'MITIGATED_BY' },
  { source: 'REM-STAR', target: 'POL-SGR028', relation: 'ENFORCES' },
  { source: 'REM-STAR', target: 'POL-NIST600', relation: 'SATISFIES' },
  { source: 'REM-ENVOY', target: 'POL-NIST600', relation: 'SATISFIES' },
  { source: 'REM-ENVOY', target: 'POL-EUAIA14', relation: 'SATISFIES' },
  { source: 'REM-CIRCUIT', target: 'POL-EUAIA14', relation: 'ENFORCES' },
  { source: 'REM-CIRCUIT', target: 'POL-ACRAF', relation: 'CODIFIED_IN' },
  { source: 'REM-CANON', target: 'POL-ACRAF', relation: 'CODIFIED_IN' },
  { source: 'OSCR-01', target: 'OSCR-03', relation: 'AMPLIFIES' },
];

export const ContainmentRiskMap: React.FC = () => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [selectedNode, setSelectedNode] = useState<RiskGraphNode>(NODES[0]);
  const [simulationSeed, setSimulationSeed] = useState(0);

  useEffect(() => {
    if (!svgRef.current) return;
    const width = 880;
    const height = 400;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const nodesCopy: RiskGraphNode[] = NODES.map((n) => ({ ...n }));
    const linksCopy: RiskGraphLink[] = LINKS.map((l) => ({ ...l }));

    // Arrowhead marker
    svg
      .append('defs')
      .append('marker')
      .attr('id', 'risk-arrow')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 22)
      .attr('refY', 0)
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', '#475569');

    const simulation = d3
      .forceSimulation<RiskGraphNode>(nodesCopy)
      .force(
        'link',
        d3
          .forceLink<RiskGraphNode, RiskGraphLink>(linksCopy)
          .id((d) => d.id)
          .distance(115)
      )
      .force('charge', d3.forceManyBody().strength(-390))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(42));

    const linkGroup = svg
      .append('g')
      .selectAll('line')
      .data(linksCopy)
      .join('line')
      .attr('stroke', (d) => (d.relation === 'AMPLIFIES' ? '#f43f5e' : '#334155'))
      .attr('stroke-width', (d) => (d.relation === 'AMPLIFIES' ? 2 : 1.5))
      .attr('stroke-dasharray', (d) => (d.relation === 'AMPLIFIES' ? '4,3' : 'none'))
      .attr('marker-end', 'url(#risk-arrow)');

    const colorForNode = (node: RiskGraphNode) => {
      if (node.group === 'RISK') return node.severity === 'CRITICAL' ? '#ef4444' : '#f59e0b';
      if (node.group === 'REMEDIATION') return '#10b981';
      return '#22d3ee';
    };

    const nodeGroup = svg
      .append('g')
      .selectAll('g.node')
      .data(nodesCopy)
      .join('g')
      .attr('class', 'node')
      .attr('cursor', 'pointer')
      .on('click', (_, d) => setSelectedNode(d))
      .call(
        d3
          .drag<SVGGElement, RiskGraphNode>()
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
          }) as any
      );

    nodeGroup
      .append('circle')
      .attr('r', (d) => (d.group === 'RISK' ? 16 : d.group === 'REMEDIATION' ? 14 : 13))
      .attr('fill', (d) => colorForNode(d))
      .attr('fill-opacity', 0.25)
      .attr('stroke', (d) => colorForNode(d))
      .attr('stroke-width', 2);

    nodeGroup
      .append('text')
      .attr('dy', 26)
      .attr('text-anchor', 'middle')
      .attr('fill', '#e2e8f0')
      .attr('font-size', '9.5px')
      .attr('font-family', 'monospace')
      .text((d) => d.id);

    simulation.on('tick', () => {
      linkGroup
        .attr('x1', (d) => (d.source as RiskGraphNode).x ?? 0)
        .attr('y1', (d) => (d.source as RiskGraphNode).y ?? 0)
        .attr('x2', (d) => (d.target as RiskGraphNode).x ?? 0)
        .attr('y2', (d) => (d.target as RiskGraphNode).y ?? 0);

      nodeGroup.attr(
        'transform',
        (d) =>
          `translate(${Math.max(30, Math.min(width - 30, d.x ?? width / 2))},${Math.max(
            24,
            Math.min(height - 32, d.y ?? height / 2)
          )})`
      );
    });

    return () => {
      simulation.stop();
    };
  }, [simulationSeed]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 font-mono text-xs space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <Network className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              AGI/ASI Containment Risk &amp; Remediation Force-Directed Map
            </h2>
          </div>
          <p className="text-slate-400 mt-1">
            Interactive D3 force-directed topology linking active containment threats (OSCR-01..04) to automated remediations and statutory policy documents. Drag nodes to inspect topology.
          </p>
        </div>

        <div className="flex items-center gap-3 text-[10px]">
          <span className="flex items-center gap-1 text-rose-400">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" /> Risk Vector
          </span>
          <span className="flex items-center gap-1 text-emerald-400">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Remediation
          </span>
          <span className="flex items-center gap-1 text-cyan-400">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" /> Policy Spec
          </span>
          <button
            type="button"
            onClick={() => setSimulationSeed((s) => s + 1)}
            className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-300 hover:text-white flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" /> Reset Graph
          </button>
        </div>
      </div>

      {/* D3 SVG Canvas */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={simulationSeed}
            initial={{ opacity: 0.6, scale: 0.99 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0.6 }}
            transition={{ duration: 0.25 }}
          >
            <svg ref={svgRef} viewBox="0 0 880 400" className="w-full h-auto" />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Selected Node Inspector */}
      {selectedNode && (
        <motion.div
          key={selectedNode.id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="bg-slate-950 border border-slate-800 rounded-lg p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              {selectedNode.group === 'RISK' ? (
                <ShieldAlert className="w-4 h-4 text-rose-400" />
              ) : selectedNode.group === 'REMEDIATION' ? (
                <Wrench className="w-4 h-4 text-emerald-400" />
              ) : (
                <BookOpen className="w-4 h-4 text-cyan-400" />
              )}
              <span className="text-slate-100 font-bold text-sm">{selectedNode.label}</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300">
                {selectedNode.group}
              </span>
            </div>
            <p className="text-slate-400 leading-relaxed">{selectedNode.summary}</p>
          </div>

          {selectedNode.policyRoute && (
            <Link
              to={selectedNode.policyRoute}
              className="shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-700 font-bold transition-colors"
            >
              Open Policy Spec <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          )}
        </motion.div>
      )}
    </div>
  );
};
