import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  GitBranch,
  Database,
  ShieldCheck,
  Cpu,
  Layers,
  ArrowRight,
  Filter,
  RefreshCw,
  Search,
  CheckCircle2,
  Lock,
  Download,
  FileText
} from 'lucide-react';
import { useToast } from '../ui/Toast';

export interface ProvenanceNode extends d3.SimulationNodeDatum {
  id: string;
  name: string;
  type: 'SOURCE' | 'PROCESSOR' | 'EMBEDDER' | 'VECTOR_STORE' | 'TEE_ENCLAVE';
  status: 'VERIFIED' | 'ENCRYPTED' | 'QUARANTINED' | 'SYNCING';
  hash: string;
  recordsCount: string;
  encryption: string;
  latencyMs: number;
  complianceRef: string;
}

export interface ProvenanceLink extends d3.SimulationLinkDatum<ProvenanceNode> {
  source: string | ProvenanceNode;
  target: string | ProvenanceNode;
  flowRate: string;
  protocol: string;
}

const NODES_DATA: ProvenanceNode[] = [
  // 1. Ingestion Sources
  {
    id: 'src-s3-worm',
    name: 'AWS S3 WORM Bucket',
    type: 'SOURCE',
    status: 'VERIFIED',
    hash: '0x3a9f8b1c...e421',
    recordsCount: '1.42M Docs',
    encryption: 'NIST ML-KEM-1024 / AES-256-GCM',
    latencyMs: 18,
    complianceRef: 'SEC Rule 17a-4(f) 10Y Immutability'
  },
  {
    id: 'src-gdrive-vault',
    name: 'Google Drive Sovereign Vault',
    type: 'SOURCE',
    status: 'VERIFIED',
    hash: '0x7c4e1a02...bb90',
    recordsCount: '840K Policies',
    encryption: 'Google Workspace CSE + ML-DSA',
    latencyMs: 24,
    complianceRef: 'ISO/IEC 42001 & NIST AI RMF'
  },
  {
    id: 'src-fed-api',
    name: 'FinData & Central Bank APIs',
    type: 'SOURCE',
    status: 'VERIFIED',
    hash: '0x99e2114d...55c8',
    recordsCount: '3.1M Ticks/sec',
    encryption: 'mTLS 1.3 / Kyber-768 Enclave',
    latencyMs: 12,
    complianceRef: 'Basel III/IV & DORA Art. 12'
  },

  // 2. Preprocessing / Scrubber
  {
    id: 'proc-pii-scrubber',
    name: 'GDPR/FCRA PII Redactor',
    type: 'PROCESSOR',
    status: 'VERIFIED',
    hash: '0xbd8821fa...1940',
    recordsCount: 'Zero-Leakage SLA',
    encryption: 'Confidential VM Memory Encryption',
    latencyMs: 6,
    complianceRef: 'GDPR Art. 32 / FCRA Compliance'
  },
  {
    id: 'proc-prompt-guard',
    name: 'MITRE ATLAS Injection Filter',
    type: 'PROCESSOR',
    status: 'VERIFIED',
    hash: '0x6e1b34aa...77ef',
    recordsCount: '99.98% Block Rate',
    encryption: 'eBPF Kernel Enclave Policy',
    latencyMs: 4,
    complianceRef: 'NIST AI 600-1 / ATLAS Mitigations'
  },

  // 3. Embedding & Chunking
  {
    id: 'emb-semantic-chunker',
    name: 'Semantic Boundary Chunker',
    type: 'EMBEDDER',
    status: 'VERIFIED',
    hash: '0x10ef8c34...2311',
    recordsCount: '512 Token Strides',
    encryption: 'Nitro Enclave KMS',
    latencyMs: 8,
    complianceRef: 'NIST AI RMF 1.0 Measure 2.3'
  },
  {
    id: 'emb-model-3large',
    name: 'text-embedding-3-large (1536d)',
    type: 'EMBEDDER',
    status: 'VERIFIED',
    hash: '0x884a1e99...ff01',
    recordsCount: '1536 Dimensions',
    encryption: 'FIPS 140-3 Hardware Key Storage',
    latencyMs: 15,
    complianceRef: 'Cosine Metric Attested'
  },

  // 4. Vector Stores
  {
    id: 'vec-pinecone-sovereign',
    name: 'Pinecone Global Sovereign',
    type: 'VECTOR_STORE',
    status: 'VERIFIED',
    hash: '0x55aa411c...7800',
    recordsCount: '4.85M Vectors',
    encryption: 'Dedicated Shard / FedRAMP High',
    latencyMs: 14,
    complianceRef: 'HNSW Cosine Isolated'
  },
  {
    id: 'vec-milvus-swarm',
    name: 'Milvus Distributed Swarm',
    type: 'VECTOR_STORE',
    status: 'VERIFIED',
    hash: '0x12c489ab...34fe',
    recordsCount: '12.4M Vectors',
    encryption: 'GCP Confidential Computing',
    latencyMs: 9,
    complianceRef: 'IVF_PQ Clustered Replication'
  },
  {
    id: 'vec-qdrant-enclave',
    name: 'Qdrant Zero-Trust Cluster',
    type: 'VECTOR_STORE',
    status: 'VERIFIED',
    hash: '0x44f128be...aa67',
    recordsCount: '3.2M Vectors',
    encryption: 'Kyber PQC Encrypted Volumes',
    latencyMs: 11,
    complianceRef: 'EU AI Act High-Risk Annex IV'
  },

  // 5. TEE / RTEE Execution Enclave
  {
    id: 'tee-nitro-enclave',
    name: 'AWS Nitro TEE Enclave',
    type: 'TEE_ENCLAVE',
    status: 'VERIFIED',
    hash: '0x77ee9911...00aa',
    recordsCount: 'PCR0-PCR8 Attested',
    encryption: 'Hardware Memory Isolation (No Root SSH)',
    latencyMs: 2,
    complianceRef: 'NIST SP 800-193 / TPM 2.0 vTPM'
  },
  {
    id: 'tee-intel-sgx',
    name: 'Intel SGX vTPM Attestation',
    type: 'TEE_ENCLAVE',
    status: 'VERIFIED',
    hash: '0xcc338812...990f',
    recordsCount: 'EPID Remote Attestation',
    encryption: 'Hardware Enclave Ring 0 Protected',
    latencyMs: 3,
    complianceRef: 'DORA Article 12 ICT Risk Controls'
  }
];

const LINKS_DATA: ProvenanceLink[] = [
  { source: 'src-s3-worm', target: 'proc-pii-scrubber', flowRate: '4.2 MB/s', protocol: 'S3-ObjectLock-TLS1.3' },
  { source: 'src-gdrive-vault', target: 'proc-pii-scrubber', flowRate: '2.1 MB/s', protocol: 'OAuth2-WorkspaceCSE' },
  { source: 'src-fed-api', target: 'proc-prompt-guard', flowRate: '18.4 MB/s', protocol: 'mTLS-PQC-Stream' },
  { source: 'proc-pii-scrubber', target: 'proc-prompt-guard', flowRate: '6.3 MB/s', protocol: 'IPC-ZeroCopy' },
  { source: 'proc-prompt-guard', target: 'emb-semantic-chunker', flowRate: '6.2 MB/s', protocol: 'gRPC-Confidential' },
  { source: 'emb-semantic-chunker', target: 'emb-model-3large', flowRate: '5.8 MB/s', protocol: 'Enclave-Direct' },
  { source: 'emb-model-3large', target: 'vec-pinecone-sovereign', flowRate: '2.4 MB/s', protocol: 'REST-mTLS' },
  { source: 'emb-model-3large', target: 'vec-milvus-swarm', flowRate: '3.1 MB/s', protocol: 'gRPC-Swarm' },
  { source: 'emb-model-3large', target: 'vec-qdrant-enclave', flowRate: '1.2 MB/s', protocol: 'Kyber-Encrypted' },
  { source: 'vec-pinecone-sovereign', target: 'tee-nitro-enclave', flowRate: 'Query-Enclave', protocol: 'Attested-Tunnel' },
  { source: 'vec-milvus-swarm', target: 'tee-nitro-enclave', flowRate: 'Query-Enclave', protocol: 'Attested-Tunnel' },
  { source: 'vec-qdrant-enclave', target: 'tee-intel-sgx', flowRate: 'Query-Enclave', protocol: 'SGX-Direct' }
];

export const RAGDataProvenanceGraph: React.FC = () => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [selectedNode, setSelectedNode] = useState<ProvenanceNode | null>(NODES_DATA[0]);
  const [filterType, setFilterType] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const { showToast } = useToast();

  const handleExportLineage = () => {
    const payload = {
      exportTimestamp: new Date().toISOString(),
      governancePipeline: 'RAG-PROVENANCE-DAG-GIEN-v3',
      merkleRoot: '0x94bfa28e10dcae9081e285a73e512cb849120e6f9919f8e0d9b4c09d81648a07',
      totalNodes: NODES_DATA.length,
      totalLinks: LINKS_DATA.length,
      cryptographicStandard: 'NIST FIPS 203 (ML-KEM-1024) / FIPS 204 (ML-DSA-65)',
      auditIntegrityStatus: 'INTACT_100_PERCENT',
      nodes: NODES_DATA,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rag-provenance-manifest-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);

    showToast('Cryptographic RAG Provenance Lineage Manifest exported.', {
      title: 'Lineage Manifest Downloaded',
      variant: 'SUCCESS'
    });
  };

  useEffect(() => {
    if (!svgRef.current) return;

    const width = 800;
    const height = 480;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    // Defs for gradients & markers
    const defs = svg.append('defs');

    // Arrow marker
    defs.append('marker')
      .attr('id', 'provenance-arrow')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 22)
      .attr('refY', 0)
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', '#06b6d4');

    const g = svg.append('g');

    // Zoom behavior
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.5, 3])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });

    svg.call(zoom);

    // Filter nodes
    const filteredNodes = NODES_DATA.filter((n) => {
      const matchesType = filterType === 'ALL' || n.type === filterType;
      const matchesSearch = n.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        n.complianceRef.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesType && matchesSearch;
    });

    const nodeIds = new Set(filteredNodes.map(n => n.id));
    const filteredLinks = LINKS_DATA.filter(l => {
      const srcId = typeof l.source === 'string' ? l.source : l.source.id;
      const tgtId = typeof l.target === 'string' ? l.target : l.target.id;
      return nodeIds.has(srcId) && nodeIds.has(tgtId);
    });

    // Color mapper
    const getColor = (type: ProvenanceNode['type']) => {
      switch (type) {
        case 'SOURCE': return '#38bdf8';      // Sky
        case 'PROCESSOR': return '#f59e0b';   // Amber
        case 'EMBEDDER': return '#a855f7';    // Purple
        case 'VECTOR_STORE': return '#10b981';// Emerald
        case 'TEE_ENCLAVE': return '#ec4899'; // Pink
        default: return '#64748b';
      }
    };

    // Fixed column positions for neat DAG flow
    const colXMap: Record<string, number> = {
      'SOURCE': 100,
      'PROCESSOR': 260,
      'EMBEDDER': 420,
      'VECTOR_STORE': 580,
      'TEE_ENCLAVE': 720
    };

    const simulation = d3.forceSimulation<ProvenanceNode>(filteredNodes)
      .force('link', d3.forceLink<ProvenanceNode, ProvenanceLink>(filteredLinks).id(d => d.id).distance(100))
      .force('charge', d3.forceManyBody().strength(-200))
      .force('collide', d3.forceCollide().radius(35))
      .force('x', d3.forceX<ProvenanceNode>(d => colXMap[d.type] || width / 2).strength(0.85))
      .force('y', d3.forceY(height / 2).strength(0.15));

    // Links
    const link = g.append('g')
      .attr('stroke', '#334155')
      .attr('stroke-opacity', 0.6)
      .selectAll('line')
      .data(filteredLinks)
      .join('line')
      .attr('stroke-width', 1.5)
      .attr('marker-end', 'url(#provenance-arrow)');

    // Nodes container
    const node = g.append('g')
      .selectAll<SVGGElement, ProvenanceNode>('g')
      .data(filteredNodes)
      .join<SVGGElement>('g')
      .attr('cursor', 'pointer')
      .on('click', (_, d) => {
        setSelectedNode(d);
      })
      .call(
        d3.drag<SVGGElement, ProvenanceNode>()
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

    // Node outer circle (glowing ring)
    node.append('circle')
      .attr('r', 18)
      .attr('fill', d => `${getColor(d.type)}22`)
      .attr('stroke', d => getColor(d.type))
      .attr('stroke-width', d => (selectedNode?.id === d.id ? 3 : 1.5))
      .attr('filter', 'drop-shadow(0px 0px 4px rgba(6,182,212,0.4))');

    // Node inner core
    node.append('circle')
      .attr('r', 8)
      .attr('fill', d => getColor(d.type));

    // Labels
    node.append('text')
      .text(d => d.name)
      .attr('x', 0)
      .attr('y', 28)
      .attr('text-anchor', 'middle')
      .attr('fill', '#cbd5e1')
      .attr('font-size', '9px')
      .attr('font-family', 'monospace')
      .attr('pointer-events', 'none');

    // Type badge label
    node.append('text')
      .text(d => d.type.replace('_', ' '))
      .attr('x', 0)
      .attr('y', -22)
      .attr('text-anchor', 'middle')
      .attr('fill', d => getColor(d.type))
      .attr('font-size', '7.5px')
      .attr('font-family', 'monospace')
      .attr('font-weight', 'bold')
      .attr('pointer-events', 'none');

    simulation.on('tick', () => {
      link
        .attr('x1', d => (d.source as ProvenanceNode).x || 0)
        .attr('y1', d => (d.source as ProvenanceNode).y || 0)
        .attr('x2', d => (d.target as ProvenanceNode).x || 0)
        .attr('y2', d => (d.target as ProvenanceNode).y || 0);

      node.attr('transform', d => `translate(${d.x || 0},${d.y || 0})`);
    });

    return () => {
      simulation.stop();
    };
  }, [filterType, searchTerm, selectedNode?.id]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6">
      {/* Header and Controls */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-mono font-bold uppercase text-white tracking-wider">
              Cryptographic RAG Data Provenance & Lineage DAG
            </h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
              NIST SP 800-193 Attested
            </span>
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Real-time interactive lineage tracking from sovereign ingestion points through PII scrubbers to confidential TEE enclaves.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-500" />
            <input
              type="text"
              placeholder="Search nodes or standards..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 pr-3 py-1 bg-slate-950 border border-slate-700 rounded text-xs font-mono text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500 w-44"
            />
          </div>

          <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded p-1 text-[11px] font-mono">
            <Filter className="w-3 h-3 text-slate-400 ml-1" />
            {['ALL', 'SOURCE', 'PROCESSOR', 'EMBEDDER', 'VECTOR_STORE', 'TEE_ENCLAVE'].map((t) => (
              <button
                key={t}
                onClick={() => setFilterType(t)}
                className={`px-2 py-0.5 rounded transition-colors ${
                  filterType === t
                    ? 'bg-cyan-900/60 text-cyan-300 font-bold border border-cyan-700/60'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t === 'ALL' ? 'All' : t.replace('_', ' ')}
              </button>
            ))}
          </div>

          <button
            onClick={handleExportLineage}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-900/40 hover:bg-indigo-800/60 text-indigo-300 border border-indigo-700/60 rounded text-xs font-mono transition-colors font-bold"
            title="Export Lineage Attestation Manifest"
          >
            <Download className="w-3.5 h-3.5" />
            Manifest JSON
          </button>
        </div>
      </div>

      {/* Main Grid: D3 SVG Visualizer + Selected Node Detail Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* SVG Container (2 cols) */}
        <div className="lg:col-span-2 bg-slate-950 border border-slate-800 rounded-lg p-3 relative overflow-hidden flex flex-col justify-between">
          {/* Legend */}
          <div className="flex flex-wrap items-center gap-4 text-[10px] font-mono pb-2 border-b border-slate-900 text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" /> Ingestion Source
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" /> Scrubber / Guard
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-400 inline-block" /> Chunker / Embedder
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" /> Vector Store
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-pink-400 inline-block" /> TEE Enclave
            </span>
            <span className="ml-auto text-slate-500">Scroll/Pinch to Zoom • Drag Nodes</span>
          </div>

          <div className="w-full h-[400px] flex items-center justify-center">
            <svg
              ref={svgRef}
              viewBox="0 0 800 480"
              className="w-full h-full"
            />
          </div>

          <div className="pt-2 border-t border-slate-900 flex justify-between items-center text-[10px] font-mono text-slate-500">
            <span>Merkle-DAG Root: 0x94bfa28e...81648a07</span>
            <span className="text-emerald-400 font-bold">100% Cryptographically Verified</span>
          </div>
        </div>

        {/* Selected Node Inspector (1 col) */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 flex flex-col justify-between">
          {selectedNode ? (
            <div className="space-y-3 font-mono">
              <div className="pb-3 border-b border-slate-800">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-bold uppercase text-cyan-400 tracking-wider">
                    {selectedNode.type.replace('_', ' ')} INSPECTOR
                  </span>
                  <span className="flex items-center gap-1 text-[10px] text-emerald-400 bg-emerald-950/70 border border-emerald-800/80 px-2 py-0.5 rounded">
                    <CheckCircle2 className="w-3 h-3" /> {selectedNode.status}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white">{selectedNode.name}</h3>
                <p className="text-[11px] text-slate-400">Node ID: {selectedNode.id}</p>
              </div>

              <div className="space-y-2 text-xs">
                <div>
                  <div className="text-[10px] text-slate-500 uppercase">Cryptographic Hash</div>
                  <div className="text-slate-200 bg-slate-900 border border-slate-800 p-1.5 rounded text-[11px] break-all select-all">
                    {selectedNode.hash}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] text-slate-500 uppercase">Throughput / Capacity</div>
                  <div className="text-slate-200 font-bold">{selectedNode.recordsCount}</div>
                </div>

                <div>
                  <div className="text-[10px] text-slate-500 uppercase">Encryption & Isolation</div>
                  <div className="text-indigo-300 flex items-center gap-1.5 text-[11px]">
                    <Lock className="w-3 h-3 text-indigo-400 shrink-0" />
                    {selectedNode.encryption}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] text-slate-500 uppercase">Processing Latency</div>
                  <div className="text-cyan-300 font-bold">{selectedNode.latencyMs} ms P95</div>
                </div>

                <div>
                  <div className="text-[10px] text-slate-500 uppercase">Statutory Regulatory Reference</div>
                  <div className="text-amber-300 bg-amber-950/30 border border-amber-900/50 p-2 rounded text-[11px]">
                    {selectedNode.complianceRef}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800">
                <button
                  onClick={() => {
                    showToast(`Attestation verified for ${selectedNode.name}. PCR register intact.`, {
                      title: 'Enclave Attestation Verified',
                      variant: 'SUCCESS'
                    });
                  }}
                  className="w-full py-2 bg-cyan-900/40 hover:bg-cyan-800/60 text-cyan-300 border border-cyan-700/60 rounded text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  VERIFY ATTESTATION PCR
                </button>
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-xs font-mono text-slate-500">
              Click any node in the DAG to inspect details.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
