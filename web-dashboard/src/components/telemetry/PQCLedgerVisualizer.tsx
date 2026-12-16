import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as d3 from 'd3';
import {
  KeyRound,
  ShieldCheck,
  GitCommit,
  Lock,
  Sparkles,
  Filter,
  PlusCircle,
  ZoomIn,
  RotateCcw,
} from 'lucide-react';

export type FipsPrimitiveFilter = 'ALL' | 'FIPS_203' | 'FIPS_204' | 'FIPS_205';

export interface MerkleDagNode {
  id: string;
  label: string;
  tier: 'ROOT' | 'BATCH' | 'LEAF_OP';
  fipsPrimitive: 'FIPS_203' | 'FIPS_204' | 'FIPS_205';
  algorithmName: string;
  operationType: string;
  timestampUtc: string;
  digest: string;
  latencyMs: number;
  recentHighlight: boolean;
  description: string;
  x?: number;
  y?: number;
}

export interface MerkleDagEdge {
  source: string;
  target: string;
  relation: 'MERKLE_COMMIT' | 'PREV_HASH_LINK' | 'ATTEST_LEAF';
}

const INITIAL_DAG_NODES: MerkleDagNode[] = [
  {
    id: 'DAG-ROOT-941824',
    label: 'Merkle Root #941824',
    tier: 'ROOT',
    fipsPrimitive: 'FIPS_204',
    algorithmName: 'ML-DSA-87 (Dilithium-5)',
    operationType: 'ROOT_SEAL',
    timestampUtc: '2026-11-19T09:00:00Z',
    digest: '0x94bfa28e10dcae9081e285a73e512cb849120e6f9919f8e0d9b4c09d81648a07',
    latencyMs: 1.84,
    recentHighlight: true,
    description:
      'Master AWS S3 Object Lock COMPLIANCE batch root sealing the active 24h GIEN audit epoch.',
  },
  {
    id: 'BATCH-PQC-0010',
    label: 'WORM Batch #10',
    tier: 'BATCH',
    fipsPrimitive: 'FIPS_204',
    algorithmName: 'ML-DSA-87 (FIPS 204)',
    operationType: 'BATCH_SIGN',
    timestampUtc: '2026-11-19T08:45:00Z',
    digest: '0xde1a3f376a240e3d9081bca44019e2a98810cf23',
    latencyMs: 1.62,
    recentHighlight: true,
    description:
      'Signed telemetry & G-SRI alert batch committed to s3://omni-sentinel-pqc-worm-audit.',
  },
  {
    id: 'BATCH-PQC-0009',
    label: 'WORM Batch #09',
    tier: 'BATCH',
    fipsPrimitive: 'FIPS_205',
    algorithmName: 'SLH-DSA-SHAKE-256s (FIPS 205)',
    operationType: 'STATELESS_ANCHOR',
    timestampUtc: '2026-11-19T08:15:00Z',
    digest: '0x5d41402abc4b2a76b9719d911017c5924408da11',
    latencyMs: 3.15,
    recentHighlight: true,
    description:
      'Stateless hash-based SPHINCS+ anchor providing algorithmic diversity for 50-year WORM records.',
  },
  {
    id: 'KEM-ENCLAVE-R4',
    label: 'R4 Key Rotation',
    tier: 'LEAF_OP',
    fipsPrimitive: 'FIPS_203',
    algorithmName: 'ML-KEM-1024 (Kyber-1024)',
    operationType: 'KEM_ENCAPS',
    timestampUtc: '2026-11-19T08:52:10Z',
    digest: '0x8f434346648f6b96df89dda901c5176b9031ea84',
    latencyMs: 0.74,
    recentHighlight: true,
    description:
      'Post-quantum key encapsulation ceremony establishing forward secrecy across 14,291 RTEE enclaves.',
  },
  {
    id: 'DSA-GSRI-ALT',
    label: 'G-SRI Alert Seal',
    tier: 'LEAF_OP',
    fipsPrimitive: 'FIPS_204',
    algorithmName: 'ML-DSA-87 (FIPS 204)',
    operationType: 'ALERT_SIGN',
    timestampUtc: '2026-11-19T08:58:40Z',
    digest: '0x3864fbaa330606a50086213d70af8861c720ef41',
    latencyMs: 1.29,
    recentHighlight: true,
    description:
      'Non-repudiation lattice signature on G-SRI threshold alert ALT-GSRI-0650 & Slack/Email dispatches.',
  },
  {
    id: 'SLH-ZKP-ECOA',
    label: 'ZKP Fairness Leaf',
    tier: 'LEAF_OP',
    fipsPrimitive: 'FIPS_205',
    algorithmName: 'SLH-DSA (FIPS 205)',
    operationType: 'ZKP_ANCHOR',
    timestampUtc: '2026-11-19T08:30:00Z',
    digest: '0x77e201bc88a41902deff44109822bb108412cd90',
    latencyMs: 2.91,
    recentHighlight: false,
    description:
      'Merkle inclusion leaf sealing Groth16-BN254 ECOA fairness parity attestation (0.962).',
  },
  {
    id: 'KEM-STAR-MOE',
    label: 'StaR-MoE mTLS',
    tier: 'LEAF_OP',
    fipsPrimitive: 'FIPS_203',
    algorithmName: 'ML-KEM-1024 (FIPS 203)',
    operationType: 'SESSION_KEM',
    timestampUtc: '2026-11-19T08:10:00Z',
    digest: '0x1a79a4d60de6718e8e5b326e338ae53377ab190e',
    latencyMs: 0.68,
    recentHighlight: false,
    description:
      'Quantum-safe ephemeral key exchange protecting StaR-MoE expert weight routing planes.',
  },
];

const INITIAL_DAG_EDGES: MerkleDagEdge[] = [
  { source: 'BATCH-PQC-0010', target: 'DAG-ROOT-941824', relation: 'MERKLE_COMMIT' },
  { source: 'BATCH-PQC-0009', target: 'DAG-ROOT-941824', relation: 'MERKLE_COMMIT' },
  { source: 'BATCH-PQC-0009', target: 'BATCH-PQC-0010', relation: 'PREV_HASH_LINK' },
  { source: 'KEM-ENCLAVE-R4', target: 'BATCH-PQC-0010', relation: 'ATTEST_LEAF' },
  { source: 'DSA-GSRI-ALT', target: 'BATCH-PQC-0010', relation: 'ATTEST_LEAF' },
  { source: 'SLH-ZKP-ECOA', target: 'BATCH-PQC-0009', relation: 'ATTEST_LEAF' },
  { source: 'KEM-STAR-MOE', target: 'BATCH-PQC-0009', relation: 'ATTEST_LEAF' },
];

export const PQCLedgerVisualizer: React.FC = () => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);

  const [nodes, setNodes] = useState<MerkleDagNode[]>(INITIAL_DAG_NODES);
  const [edges, setEdges] = useState<MerkleDagEdge[]>(INITIAL_DAG_EDGES);
  const [fipsFilter, setFipsFilter] = useState<FipsPrimitiveFilter>('ALL');
  const [selectedNode, setSelectedNode] = useState<MerkleDagNode>(INITIAL_DAG_NODES[0]);
  const [liveCounter, setLiveCounter] = useState(11);

  const fipsCounts = useMemo(
    () => ({
      fips203: nodes.filter((n) => n.fipsPrimitive === 'FIPS_203').length,
      fips204: nodes.filter((n) => n.fipsPrimitive === 'FIPS_204').length,
      fips205: nodes.filter((n) => n.fipsPrimitive === 'FIPS_205').length,
    }),
    [nodes]
  );

  const recentOperations = useMemo(
    () => nodes.filter((n) => n.recentHighlight).slice(0, 6),
    [nodes]
  );

  const appendLivePqcOperation = () => {
    const cycle: Array<{
      fips: MerkleDagNode['fipsPrimitive'];
      algo: string;
      op: string;
      latency: number;
      label: string;
      desc: string;
    }> = [
      {
        fips: 'FIPS_204',
        algo: 'ML-DSA-87 (FIPS 204)',
        op: 'TELEMETRY_SIGN',
        latency: 1.38,
        label: `Telemetry Leaf #${liveCounter}`,
        desc: 'Real-time ML-DSA-87 attestation committing S_sys & G-SRI snapshot to WORM batch #10.',
      },
      {
        fips: 'FIPS_203',
        algo: 'ML-KEM-1024 (FIPS 203)',
        op: 'ENCLAVE_REKEY',
        latency: 0.71,
        label: `TDX Session KEM #${liveCounter}`,
        desc: 'Fresh ML-KEM-1024 shared secret rotation across Intel TDX & Confidential GPU workers.',
      },
      {
        fips: 'FIPS_205',
        algo: 'SLH-DSA-SHAKE-256s (FIPS 205)',
        op: 'RAG_MERKLE_SEAL',
        latency: 2.84,
        label: `SPHINCS+ RAG Seal #${liveCounter}`,
        desc: 'Stateless hash-based archival commitment anchoring RAG vector chunk provenance hashes.',
      },
    ];

    const spec = cycle[liveCounter % cycle.length];
    const hex = Array.from({ length: 24 }, (_, idx) =>
      ((liveCounter * 13 + idx * 7) % 16).toString(16)
    ).join('');
    const newId = `OP-LIVE-${liveCounter}`;

    const newNode: MerkleDagNode = {
      id: newId,
      label: spec.label,
      tier: 'LEAF_OP',
      fipsPrimitive: spec.fips,
      algorithmName: spec.algo,
      operationType: spec.op,
      timestampUtc: new Date().toISOString().slice(0, 19) + 'Z',
      digest: `0x${hex}`,
      latencyMs: spec.latency,
      recentHighlight: true,
      description: spec.desc,
    };

    const newEdge: MerkleDagEdge = {
      source: newId,
      target: 'BATCH-PQC-0010',
      relation: 'ATTEST_LEAF',
    };

    setNodes((prev) => [...prev, newNode]);
    setEdges((prev) => [...prev, newEdge]);
    setSelectedNode(newNode);
    setLiveCounter((c) => c + 1);
  };

  const resetZoom = () => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    d3.select(svgRef.current)
      .transition()
      .duration(300)
      .call(zoomBehaviorRef.current.transform, d3.zoomIdentity);
  };

  useEffect(() => {
    if (!svgRef.current) return;
    const width = 900;
    const height = 370;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    // Compute layered layout positions so any dynamically added leaf fits cleanly
    const rootNodes = nodes.filter((n) => n.tier === 'ROOT');
    const batchNodes = nodes.filter((n) => n.tier === 'BATCH');
    const leafNodes = nodes.filter((n) => n.tier === 'LEAF_OP');

    const positioned = new Map<string, MerkleDagNode & { px: number; py: number }>();

    rootNodes.forEach((n, idx) => {
      const px = ((idx + 1) / (rootNodes.length + 1)) * width;
      positioned.set(n.id, { ...n, px, py: 62 });
    });

    batchNodes.forEach((n, idx) => {
      const px = ((idx + 1) / (batchNodes.length + 1)) * width;
      positioned.set(n.id, { ...n, px, py: 175 });
    });

    leafNodes.forEach((n, idx) => {
      const marginX = 72;
      const usableW = width - marginX * 2;
      const px =
        leafNodes.length === 1
          ? width / 2
          : marginX + (idx / (leafNodes.length - 1)) * usableW;
      positioned.set(n.id, { ...n, px, py: 298 });
    });

    const positionedList = Array.from(positioned.values());

    const defs = svg.append('defs');
    defs
      .append('marker')
      .attr('id', 'pqc-merkle-arrow')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 24)
      .attr('refY', 0)
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', '#38bdf8');

    const canvasGroup = svg.append('g').attr('class', 'dag-viewport');

    const zoomBehavior = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.65, 2.2])
      .on('zoom', (event) => {
        canvasGroup.attr('transform', event.transform.toString());
      });

    zoomBehaviorRef.current = zoomBehavior;
    svg.call(zoomBehavior);

    // Draw tier guide labels
    const tierLabels = [
      { y: 62, text: 'MERKLE ROOT' },
      { y: 175, text: 'S3 WORM BATCHES' },
      { y: 298, text: 'FIPS SIGNATURE LEAVES' },
    ];

    canvasGroup
      .selectAll('text.tier-label')
      .data(tierLabels)
      .join('text')
      .attr('class', 'tier-label')
      .attr('x', 12)
      .attr('y', (d) => d.y + 4)
      .attr('fill', '#475569')
      .attr('font-size', '9px')
      .attr('font-family', 'monospace')
      .text((d) => d.text);

    // Draw Merkle-DAG edges
    canvasGroup
      .append('g')
      .selectAll('line')
      .data(edges)
      .join('line')
      .attr('x1', (d) => positioned.get(d.source)?.px ?? 0)
      .attr('y1', (d) => positioned.get(d.source)?.py ?? 0)
      .attr('x2', (d) => positioned.get(d.target)?.px ?? 0)
      .attr('y2', (d) => positioned.get(d.target)?.py ?? 0)
      .attr('stroke', (d) => (d.relation === 'PREV_HASH_LINK' ? '#a855f7' : '#0284c7'))
      .attr('stroke-width', 1.8)
      .attr('stroke-dasharray', (d) => (d.relation === 'PREV_HASH_LINK' ? '5,3' : 'none'))
      .attr('opacity', 0.78)
      .attr('marker-end', 'url(#pqc-merkle-arrow)');

    const colorForFips = (fips: MerkleDagNode['fipsPrimitive']) => {
      if (fips === 'FIPS_203') return '#22d3ee'; // cyan
      if (fips === 'FIPS_204') return '#10b981'; // emerald
      return '#c084fc'; // purple
    };

    const nodeGroups = canvasGroup
      .append('g')
      .selectAll('g.dag-node')
      .data(positionedList)
      .join('g')
      .attr('class', 'dag-node')
      .attr('cursor', 'pointer')
      .attr('transform', (d) => `translate(${d.px},${d.py})`)
      .attr('opacity', (d) =>
        fipsFilter === 'ALL' || d.fipsPrimitive === fipsFilter ? 1.0 : 0.22
      )
      .on('click', (_, d) => setSelectedNode(d));

    // Recent operation outer dashed highlight ring
    nodeGroups
      .filter((d) => d.recentHighlight)
      .append('circle')
      .attr('r', (d) => (d.tier === 'ROOT' ? 28 : 23))
      .attr('fill', 'none')
      .attr('stroke', (d) => colorForFips(d.fipsPrimitive))
      .attr('stroke-width', 1.3)
      .attr('stroke-dasharray', '3,3')
      .attr('opacity', 0.85);

    nodeGroups
      .append('circle')
      .attr('r', (d) => (d.tier === 'ROOT' ? 21 : d.tier === 'BATCH' ? 17 : 15))
      .attr('fill', (d) => colorForFips(d.fipsPrimitive))
      .attr('fill-opacity', 0.22)
      .attr('stroke', (d) =>
        selectedNode?.id === d.id ? '#ffffff' : colorForFips(d.fipsPrimitive)
      )
      .attr('stroke-width', (d) => (selectedNode?.id === d.id ? 2.8 : 2));

    nodeGroups
      .append('text')
      .attr('dy', 4)
      .attr('text-anchor', 'middle')
      .attr('fill', '#f8fafc')
      .attr('font-size', '9px')
      .attr('font-weight', 'bold')
      .attr('font-family', 'monospace')
      .text((d) => d.fipsPrimitive.replace('FIPS_', 'F'));

    nodeGroups
      .append('text')
      .attr('dy', 34)
      .attr('text-anchor', 'middle')
      .attr('fill', '#e2e8f0')
      .attr('font-size', '10px')
      .attr('font-family', 'monospace')
      .text((d) => d.label);
  }, [nodes, edges, fipsFilter, selectedNode]);

  return (
    <div
      className="bg-slate-900 border border-slate-800 rounded-xl p-6 font-mono text-xs space-y-5"
      data-testid="pqc-ledger-visualizer"
    >
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <KeyRound className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              D3.js PQC Merkle-DAG Ledger &amp; FIPS 203/204/205 Signature Visualizer
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Dashed Ring = Recent PQC Op
            </span>
          </div>
          <p className="text-slate-400 mt-1">
            Interactive Merkle-DAG audit ledger rendering parent-child WORM batch roots and leaf operations signed under NIST FIPS 203 (ML-KEM), FIPS 204 (ML-DSA), and FIPS 205 (SLH-DSA).
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <Filter className="w-3.5 h-3.5 text-slate-500 mr-1" />
          {[
            { id: 'ALL', label: `ALL (${nodes.length})` },
            { id: 'FIPS_203', label: `FIPS 203 ML-KEM (${fipsCounts.fips203})` },
            { id: 'FIPS_204', label: `FIPS 204 ML-DSA (${fipsCounts.fips204})` },
            { id: 'FIPS_205', label: `FIPS 205 SLH-DSA (${fipsCounts.fips205})` },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFipsFilter(btn.id as FipsPrimitiveFilter)}
              className={`px-2.5 py-1 rounded text-[10px] border transition-colors ${
                fipsFilter === btn.id
                  ? 'bg-cyan-950 text-cyan-300 border-cyan-600 font-bold'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {btn.label}
            </button>
          ))}
          <button
            type="button"
            onClick={appendLivePqcOperation}
            className="px-2.5 py-1 rounded text-[10px] bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-700 font-bold flex items-center gap-1 transition-colors"
            title="Append a simulated NIST FIPS 203/204/205 signed operation to the Merkle-DAG"
          >
            <PlusCircle className="w-3 h-3" />
            Append PQC Op
          </button>
          <button
            type="button"
            onClick={resetZoom}
            className="px-2 py-1 rounded text-[10px] bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-700 flex items-center gap-1"
            title="Reset D3 Pan/Zoom"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Recent NIST FIPS 203/204/205 Signature Operations Highlight Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {recentOperations.slice(0, 3).map((op) => (
          <button
            key={op.id}
            type="button"
            onClick={() => setSelectedNode(op)}
            className={`text-left p-2.5 rounded-lg border transition-colors ${
              selectedNode?.id === op.id
                ? 'bg-cyan-950/50 border-cyan-500'
                : 'bg-slate-950 border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-cyan-300 font-bold">{op.algorithmName}</span>
              <span className="text-emerald-400">{op.latencyMs} ms</span>
            </div>
            <div className="text-slate-100 font-semibold mt-0.5 truncate">{op.label}</div>
            <div className="text-[10px] text-slate-500 truncate">{op.digest}</div>
          </button>
        ))}
      </div>

      {/* D3 DAG SVG Canvas */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 overflow-x-auto relative">
        <div className="absolute top-2 right-3 text-[10px] text-slate-500 flex items-center gap-1 pointer-events-none">
          <ZoomIn className="w-3 h-3" /> Scroll/Drag to Zoom &amp; Pan
        </div>
        <svg ref={svgRef} viewBox="0 0 900 370" className="w-full min-w-[660px] h-auto" />
      </div>

      {/* Selected DAG Node Inspector */}
      {selectedNode && (
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 flex flex-col md:flex-row justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <GitCommit className="w-4 h-4 text-cyan-400" />
              <span className="text-slate-100 font-bold text-sm">
                {selectedNode.label} ({selectedNode.id})
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 border border-emerald-800 text-emerald-300">
                {selectedNode.algorithmName}
              </span>
              {selectedNode.recentHighlight && (
                <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950 border border-cyan-700 text-cyan-300">
                  RECENT SIGNATURE OP
                </span>
              )}
            </div>
            <p className="text-slate-400 leading-relaxed">{selectedNode.description}</p>
            <div className="text-[11px] text-slate-400 break-all">
              Digest: <code className="text-emerald-300">{selectedNode.digest}</code>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 shrink-0 text-[11px]">
            <div className="bg-slate-900 border border-slate-800 rounded p-2.5">
              <div className="text-slate-500 text-[9px] uppercase">Signature Latency</div>
              <div className="text-cyan-300 font-bold">{selectedNode.latencyMs} ms</div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded p-2.5">
              <div className="text-slate-500 text-[9px] uppercase flex items-center gap-1">
                <Lock className="w-3 h-3 text-emerald-400" /> Status
              </div>
              <div className="text-emerald-400 font-bold flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> VERIFIED
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded p-2.5 col-span-2">
              <div className="text-slate-500 text-[9px] uppercase">Timestamp (UTC)</div>
              <div className="text-slate-200">{selectedNode.timestampUtc}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
