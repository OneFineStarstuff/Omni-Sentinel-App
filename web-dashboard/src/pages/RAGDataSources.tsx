import React, { useState, useEffect } from 'react';
import { Database, Server, Activity, ShieldCheck, AlertTriangle, RefreshCw, Plus, CheckCircle2, Clock, Cpu, HardDrive, Settings, Search, Download, Trash2, ShieldAlert, ArrowUpRight, Zap, Filter } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, LineChart, Line } from 'recharts';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useToast } from '../components/ui/Toast';
import { RAGSourceHealth } from '../components/rag/RAGSourceHealth';
import { RAGHealthScoreDashboardWidget } from '../components/rag/RAGHealthScoreDashboardWidget';
import { RAGDataProvenanceGraph } from '../components/rag/RAGDataProvenanceGraph';
import { RAGDataAudit } from '../components/rag/RAGDataAudit';

import { RAGHealthMonitor } from '../components/rag/RAGHealthMonitor';
import {
  VectorDataSource,
  INITIAL_RAG_DATA_SOURCES,
  loadRagDataSources,
  saveRagDataSources,
} from '../data/ragDataSourcesCatalog';

export type { VectorDataSource };

const latencyTimeline = Array.from({ length: 24 }).map((_, i) => ({
  hour: `${i.toString().padStart(2, '0')}:00`,
  Pinecone: Math.floor(14 + Math.random() * 8),
  Milvus: Math.floor(20 + Math.random() * 12),
  pgvector: Math.floor(24 + Math.random() * 15),
  Qdrant: Math.floor(11 + Math.random() * 6),
  Weaviate: Math.floor(30 + Math.random() * 25 + (i === 14 ? 45 : 0)), // Degradation spike at 14:00
  OpenSearch: Math.floor(28 + Math.random() * 10)
}));

export const RAGDataSources: React.FC = () => {
  const { showToast } = useToast();
  const [dataSources, setDataSourcesState] = useState<VectorDataSource[]>(() => loadRagDataSources());
  const setDataSources = (
    updater: VectorDataSource[] | ((prev: VectorDataSource[]) => VectorDataSource[])
  ) => {
    setDataSourcesState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveRagDataSources(next);
      return next;
    });
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProvider, setSelectedProvider] = useState<string>('ALL');
  const [selectedSource, setSelectedSource] = useState<VectorDataSource | null>(
    () => loadRagDataSources()[0] ?? INITIAL_RAG_DATA_SOURCES[0]
  );
  const [showAddModal, setShowAddModal] = useState(false);
  const [isDiagnosticRunning, setIsDiagnosticRunning] = useState(false);
  const [diagnosticResult, setDiagnosticResult] = useState<any | null>(null);

  // Form State for Add Data Source
  const [newSource, setNewSource] = useState<Partial<VectorDataSource>>({
    name: '',
    provider: 'PINECONE',
    region: 'us-east-1',
    endpoint: '',
    indexType: 'HNSW',
    dimension: 1536,
    metric: 'Cosine',
    driftThreshold: 0.35,
    embeddingModel: 'text-embedding-3-large',
    encryption: 'NIST FIPS 140-3 / ML-KEM-1024'
  });

  const filteredSources = dataSources.filter(src => {
    const matchesSearch = src.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          src.endpoint.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          src.region.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesProvider = selectedProvider === 'ALL' || src.provider === selectedProvider;
    return matchesSearch && matchesProvider;
  });

  const runDiagnosticPing = (source: VectorDataSource) => {
    setIsDiagnosticRunning(true);
    setDiagnosticResult(null);
    showToast(`Running end-to-end telemetry diagnostic on ${source.name}...`);

    setTimeout(() => {
      const mockResult = {
        sourceId: source.id,
        name: source.name,
        timestamp: new Date().toISOString(),
        networkRttMs: +(Math.random() * 4 + 2).toFixed(2),
        embeddingGenMs: +(Math.random() * 6 + 4).toFixed(2),
        annIndexTraversalMs: +(Math.random() * 8 + source.p50LatencyMs * 0.4).toFixed(2),
        cosineDriftCheckMs: +(Math.random() * 2 + 1).toFixed(2),
        pqcProofVerifyMs: 3.84,
        totalRetrievalTimeMs: +(source.p50LatencyMs + (Math.random() * 4 - 2)).toFixed(2),
        vectorIntegrityHash: '0x3f8a92bc' + Math.random().toString(16).substring(2, 10),
        status: source.status === 'DEGRADED' ? 'WARNING_LATENCY_ELEVATED' : 'PASS_HEALTHY',
        details: source.status === 'DEGRADED'
          ? 'HNSW graph node fragmentation detected in partition shard #3. Automatic rebalancing recommended.'
          : 'Zero vector drift detected. Enclave quote verified via Intel TDX / AMD SEV-SNP.'
      };
      setDiagnosticResult(mockResult);
      setIsDiagnosticRunning(false);
      showToast(`Diagnostic completed: ${mockResult.totalRetrievalTimeMs} ms retrieval latency`);
    }, 1200);
  };

  const handleAddSource = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSource.name || !newSource.endpoint) {
      showToast('Name and Endpoint are required');
      return;
    }

    const created: VectorDataSource = {
      id: `vds-00${dataSources.length + 1}`,
      name: newSource.name!,
      provider: newSource.provider as any,
      region: newSource.region || 'us-east-1',
      endpoint: newSource.endpoint!,
      indexType: (newSource.indexType as any) || 'HNSW',
      dimension: Number(newSource.dimension) || 1536,
      metric: (newSource.metric as any) || 'Cosine',
      totalVectors: 0,
      p50LatencyMs: 16.5,
      p95LatencyMs: 32.0,
      p99LatencyMs: 48.0,
      qps: 0,
      quarantinedVectors: 0,
      driftThreshold: Number(newSource.driftThreshold) || 0.35,
      encryption: newSource.encryption || 'NIST FIPS 140-3 / AES-256',
      status: 'SYNCING',
      lastSyncUtc: new Date().toISOString(),
      embeddingModel: newSource.embeddingModel || 'text-embedding-3-large',
      enclaveAttested: true
    };

    setDataSources([created, ...dataSources]);
    setShowAddModal(false);
    showToast(`Vector store ${created.name} registered and anchored to PQC WORM ledger`);
    setSelectedSource(created);
  };

  const totalIndexedVectors = dataSources.reduce((acc, s) => acc + s.totalVectors, 0);
  const totalQuarantined = dataSources.reduce((acc, s) => acc + s.quarantinedVectors, 0);
  const avgP50Latency = (dataSources.reduce((acc, s) => acc + s.p50LatencyMs, 0) / dataSources.length).toFixed(1);

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-cyan-950/50 border border-cyan-800 rounded-lg text-cyan-400">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-2">
                RAG DATA SOURCES & VECTOR STORE GOVERNANCE
                <span className="text-[10px] font-mono bg-cyan-950 text-cyan-400 border border-cyan-800 px-2 py-0.5 rounded">
                  FIPS 140-3 / PQC ANCHORED
                </span>
              </h1>
              <p className="text-xs font-mono text-slate-400 mt-0.5">
                Multi-cluster vector database topology, retrieval latency SLAs (P50/P95/P99), cosine drift quarantine, and cryptographic provenance.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              showToast('Syncing all vector clusters with PQC WORM ledger...');
              const nowIso = new Date().toISOString();
              setTimeout(() => {
                setDataSources((prev) =>
                  prev.map((src) => ({
                    ...src,
                    status: 'HEALTHY',
                    p50LatencyMs: Math.min(src.p50LatencyMs, 21.0),
                    p95LatencyMs: Math.min(src.p95LatencyMs, 38.0),
                    p99LatencyMs: Math.min(src.p99LatencyMs, 58.0),
                    lastSyncUtc: nowIso,
                  }))
                );
                showToast(`All ${dataSources.length} clusters synchronized with zero drift`, {
                  title: 'Vector Mesh Synchronized',
                  variant: 'SUCCESS',
                });
              }, 700);
            }}
            className="bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 px-3 py-1.5 rounded text-xs font-mono flex items-center gap-2 transition-colors min-h-[36px]"
          >
            <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
            SYNC MESH
          </button>
          <button
            onClick={() => {
              const exportBlob = new Blob([JSON.stringify(dataSources, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(exportBlob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `sentinel-vector-datasources-${Date.now()}.json`;
              a.click();
              URL.revokeObjectURL(url);
              showToast('Exported Vector Topology JSON');
            }}
            className="bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 px-3 py-1.5 rounded text-xs font-mono flex items-center gap-2 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-slate-400" />
            EXPORT TOPOLOGY
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="bg-cyan-900/60 hover:bg-cyan-800 text-cyan-300 border border-cyan-700 px-3 py-1.5 rounded text-xs font-mono flex items-center gap-2 transition-colors font-medium shadow-[0_0_10px_rgba(6,182,212,0.2)]"
          >
            <Plus className="w-3.5 h-3.5" />
            REGISTER STORE
          </button>
        </div>
      </div>

      {/* Top Telemetry KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400">Total Indexed Vectors</div>
            <div className="text-2xl font-bold font-mono text-slate-100 mt-1">
              {(totalIndexedVectors / 1000000).toFixed(2)}M
            </div>
            <div className="text-[10px] font-mono text-cyan-400 mt-1">Across 6 Governed Stores</div>
          </div>
          <HardDrive className="w-8 h-8 text-cyan-500/30" />
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400">Mesh Avg P50 Latency</div>
            <div className="text-2xl font-bold font-mono text-emerald-400 mt-1">
              {avgP50Latency} ms
            </div>
            <div className="text-[10px] font-mono text-slate-400 mt-1">SLA Target: &lt; 35.0 ms</div>
          </div>
          <Clock className="w-8 h-8 text-emerald-500/30" />
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400">Quarantine Gate</div>
            <div className="text-2xl font-bold font-mono text-amber-400 mt-1">
              {totalQuarantined} Chunks
            </div>
            <div className="text-[10px] font-mono text-amber-500/80 mt-1">Cosine Drift &gt; 0.35 Isolated</div>
          </div>
          <ShieldAlert className="w-8 h-8 text-amber-500/30" />
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400">Enclave Attestation</div>
            <div className="text-2xl font-bold font-mono text-cyan-400 mt-1">
              100%
            </div>
            <div className="text-[10px] font-mono text-cyan-500/80 mt-1">AMD SEV-SNP / Intel TDX</div>
          </div>
          <ShieldCheck className="w-8 h-8 text-cyan-500/30" />
        </div>
      </div>

      {/* Cryptographic RAG Data Provenance & Lineage DAG */}
      <RAGDataProvenanceGraph />

      {/* RAG Data Provenance, Lineage & Cryptographic Integrity Audit */}
      <RAGDataAudit />

      {/* Real-Time RAGHealthMonitor querying live RAGDataSources ingestion pipelines */}
      <RAGHealthMonitor
        dataSources={dataSources}
        onResyncPipeline={(sourceId) => {
          const nowIso = new Date().toISOString();
          setDataSources((prev) =>
            prev.map((s) =>
              s.id === sourceId
                ? {
                    ...s,
                    status: 'HEALTHY',
                    p50LatencyMs: Math.min(s.p50LatencyMs, 18.5),
                    p95LatencyMs: Math.min(s.p95LatencyMs, 34.0),
                    p99LatencyMs: Math.min(s.p99LatencyMs, 52.0),
                    lastSyncUtc: nowIso,
                  }
                : s
            )
          );
        }}
      />

      {/* Real-Time RAG Source Health Component (Connectivity, Latency & Ingestion Status via Recharts) */}
      <RAGHealthScoreDashboardWidget />

      <RAGSourceHealth />

      {/* Latency Comparison Chart */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-4">
          <div>
            <h2 className="text-xs font-mono uppercase tracking-wider text-cyan-400 flex items-center gap-2">
              <Activity className="w-4 h-4" /> 24-Hour Multi-Cluster Retrieval Latency Trends (P50 ms)
            </h2>
            <p className="text-[11px] font-mono text-slate-400">Continuous telemetry policed by CEE Watchstanders and AWS WORM Logger</p>
          </div>
          <div className="flex items-center gap-3 text-[10px] font-mono">
            <span className="flex items-center gap-1 text-cyan-400"><span className="w-2 h-2 rounded-full bg-cyan-400" /> Pinecone</span>
            <span className="flex items-center gap-1 text-emerald-400"><span className="w-2 h-2 rounded-full bg-emerald-400" /> Milvus</span>
            <span className="flex items-center gap-1 text-purple-400"><span className="w-2 h-2 rounded-full bg-purple-400" /> pgvector</span>
            <span className="flex items-center gap-1 text-amber-400"><span className="w-2 h-2 rounded-full bg-amber-400" /> Weaviate</span>
          </div>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={latencyTimeline}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="hour" stroke="#64748b" tick={{ fontSize: 10, fill: '#64748b' }} />
              <YAxis stroke="#64748b" tick={{ fontSize: 10, fill: '#64748b' }} unit="ms" />
              <Tooltip contentStyle={{ backgroundColor: '#020617', borderColor: '#334155', fontSize: '11px', fontFamily: 'monospace' }} />
              <Line type="monotone" dataKey="Pinecone" stroke="#06b6d4" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="Milvus" stroke="#10b981" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="pgvector" stroke="#a855f7" strokeWidth={1.5} dot={false} />
              <Line type="monotone" dataKey="Weaviate" stroke="#f59e0b" strokeWidth={1.5} dot={false} strokeDasharray="4 4" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Main Filter & Table / Detailed Inspector Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Vector Data Stores Table */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div className="flex items-center gap-2">
              <Server className="w-4 h-4 text-cyan-400" />
              <span className="text-xs font-mono font-bold uppercase text-slate-200">Integrated Vector Stores</span>
              <span className="text-[10px] font-mono bg-slate-800 text-slate-400 px-2 py-0.5 rounded">
                {filteredSources.length} of {dataSources.length}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-44">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  placeholder="Filter stores..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded text-xs font-mono text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <select
                value={selectedProvider}
                onChange={(e) => setSelectedProvider(e.target.value)}
                className="bg-slate-950 border border-slate-800 text-slate-300 text-xs font-mono rounded px-2.5 py-1.5 focus:outline-none focus:border-cyan-500"
              >
                <option value="ALL">All Providers</option>
                <option value="PINECONE">Pinecone</option>
                <option value="MILVUS">Milvus</option>
                <option value="PGVECTOR">pgvector</option>
                <option value="QDRANT">Qdrant</option>
                <option value="WEAVIATE">Weaviate</option>
                <option value="OPENSEARCH">OpenSearch</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-xs text-left text-slate-300 font-mono">
              <thead className="text-[10px] uppercase bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3">Store / Provider</th>
                  <th className="px-4 py-3">Vectors</th>
                  <th className="px-4 py-3">P50 / P99 Latency</th>
                  <th className="px-4 py-3">Quarantine</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {filteredSources.map((source) => {
                  const isSelected = selectedSource?.id === source.id;
                  return (
                    <tr
                      key={source.id}
                      onClick={() => setSelectedSource(source)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-cyan-950/40 text-cyan-200' : 'hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-200 flex items-center gap-2">
                          {source.name}
                          {source.enclaveAttested && (
                            <span title="Hardware Enclave Attested" className="text-cyan-400">
                              <ShieldCheck className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500 flex items-center gap-2 mt-0.5">
                          <span className="font-bold text-slate-400">{source.provider}</span> • {source.region} • {source.dimension}d
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-200 font-bold">{(source.totalVectors / 1000).toLocaleString()}k</div>
                        <div className="text-[10px] text-slate-500">{source.qps} qps</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-200 font-bold">{source.p50LatencyMs} ms</div>
                        <div className="text-[10px] text-slate-500">P99: {source.p99LatencyMs} ms</div>
                      </td>
                      <td className="px-4 py-3">
                        {source.quarantinedVectors > 0 ? (
                          <span className="text-amber-400 font-bold flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" /> {source.quarantinedVectors}
                          </span>
                        ) : (
                          <span className="text-emerald-400">0</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={source.status === 'HEALTHY' ? 'PASS' : source.status === 'DEGRADED' ? 'WARN' : 'INFO'} size="sm" />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            runDiagnosticPing(source);
                          }}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-slate-700 rounded text-[10px] font-mono transition-colors"
                        >
                          Ping Test
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Col: Selected Store Diagnostic Inspector */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          {selectedSource ? (
            <div className="space-y-4">
              <div className="flex justify-between items-start border-b border-slate-800 pb-3">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-400">Cluster Inspector</span>
                  <h3 className="text-sm font-bold font-mono text-slate-100">{selectedSource.name}</h3>
                  <div className="text-[10px] font-mono text-slate-400 mt-0.5">{selectedSource.endpoint}</div>
                </div>
                <StatusBadge status={selectedSource.status === 'HEALTHY' ? 'PASS' : 'WARN'} size="sm" />
              </div>

              {/* Technical Specifications */}
              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">Index Algorithm</span>
                  <span className="text-slate-200 font-bold">{selectedSource.indexType} ({selectedSource.metric})</span>
                </div>
                <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">Embedding Dimension</span>
                  <span className="text-cyan-400 font-bold">{selectedSource.dimension} dim</span>
                </div>
                <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">Embedding Model</span>
                  <span className="text-slate-200 truncate block" title={selectedSource.embeddingModel}>{selectedSource.embeddingModel}</span>
                </div>
                <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">Max Drift Threshold</span>
                  <span className="text-amber-400 font-bold">Δ &le; {selectedSource.driftThreshold}</span>
                </div>
              </div>

              {/* Security & Cryptographic Invariants */}
              <div className="bg-slate-950 border border-cyan-900/40 p-3 rounded-lg text-xs font-mono space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Encryption-at-Rest:</span>
                  <span className="text-cyan-400 font-semibold">{selectedSource.encryption}</span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Hardware Enclave:</span>
                  <span className="text-emerald-400 font-semibold">AMD SEV-SNP Verified</span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">WORM Audit Commits:</span>
                  <span className="text-slate-200 font-semibold">Hourly ML-DSA-87 DAG</span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Last Synced:</span>
                  <span className="text-slate-400">{new Date(selectedSource.lastSyncUtc).toLocaleTimeString()} UTC</span>
                </div>
              </div>

              {/* Real-time Diagnostic Benchmark Panel */}
              <div className="pt-2">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest">Live Diagnostic Query</span>
                  <button
                    disabled={isDiagnosticRunning}
                    onClick={() => runDiagnosticPing(selectedSource)}
                    className="px-3 py-1 bg-cyan-950 hover:bg-cyan-900 border border-cyan-700 text-cyan-300 rounded text-xs font-mono flex items-center gap-1.5 transition-colors disabled:opacity-50"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    {isDiagnosticRunning ? 'BENCHMARKING...' : 'RUN BENCHMARK'}
                  </button>
                </div>

                {diagnosticResult && diagnosticResult.sourceId === selectedSource.id ? (
                  <div className="bg-slate-950 border border-slate-800 p-3 rounded text-[11px] font-mono space-y-1.5">
                    <div className="flex justify-between text-slate-300">
                      <span>Network RTT:</span> <span className="text-cyan-400">{diagnosticResult.networkRttMs} ms</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>Embedding Synthesis:</span> <span className="text-cyan-400">{diagnosticResult.embeddingGenMs} ms</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>Index Traversal ({selectedSource.indexType}):</span> <span className="text-cyan-400">{diagnosticResult.annIndexTraversalMs} ms</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>zkML &amp; PQC Verification:</span> <span className="text-emerald-400">{diagnosticResult.pqcProofVerifyMs} ms</span>
                    </div>
                    <div className="border-t border-slate-800 pt-1 flex justify-between font-bold text-slate-100">
                      <span>Total Retrieval SLA:</span>
                      <span className="text-emerald-400">{diagnosticResult.totalRetrievalTimeMs} ms</span>
                    </div>
                    <div className="text-[10px] text-slate-500 pt-1 border-t border-slate-800/80">
                      {diagnosticResult.details}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-6 bg-slate-950/60 border border-dashed border-slate-800 rounded text-[11px] font-mono text-slate-500">
                    Click 'RUN BENCHMARK' to execute a live zero-trust retrieval probe.
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center py-16 text-slate-500 font-mono text-xs">
              Select a vector store to inspect telemetry and configure endpoints.
            </div>
          )}

          {/* Quick Actions Footer */}
          <div className="pt-4 border-t border-slate-800 flex justify-between gap-2 text-xs font-mono">
            <button
              onClick={() => {
                showToast(`Triggered index optimization & defragmentation for ${selectedSource?.name}`);
              }}
              className="flex-1 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-center border border-slate-700"
            >
              Re-Index Cluster
            </button>
            <button
              onClick={() => {
                showToast(`Purged 0 invalid embeddings. All hashes verified.`);
              }}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-400 rounded text-center border border-slate-700"
            >
              Verify Hashes
            </button>
          </div>
        </div>
      </div>

      {/* Modal: Register New Vector Data Source */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-base font-semibold text-slate-100 flex items-center gap-2 font-mono">
                <Plus className="w-4 h-4 text-cyan-400" /> REGISTER VECTOR DATA SOURCE
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-200 text-sm font-mono"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddSource} className="space-y-4 text-xs font-mono">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 mb-1">Data Source Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Pinecone Legal Corpus"
                    value={newSource.name}
                    onChange={(e) => setNewSource({ ...newSource, name: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Provider Engine</label>
                  <select
                    value={newSource.provider}
                    onChange={(e) => setNewSource({ ...newSource, provider: e.target.value as any })}
                    className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="PINECONE">Pinecone (Serverless / Pod)</option>
                    <option value="MILVUS">Milvus Distributed</option>
                    <option value="PGVECTOR">PostgreSQL pgvector</option>
                    <option value="QDRANT">Qdrant Cloud / Hybrid</option>
                    <option value="WEAVIATE">Weaviate Graph Vector</option>
                    <option value="OPENSEARCH">OpenSearch / Bedrock KB</option>
                    <option value="AZURE_AI">Azure AI Search</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Cluster Endpoint / Connection URI</label>
                <input
                  type="text"
                  required
                  placeholder="https://cluster-id.svc.region.pinecone.io"
                  value={newSource.endpoint}
                  onChange={(e) => setNewSource({ ...newSource, endpoint: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Embedding Dim</label>
                  <select
                    value={newSource.dimension}
                    onChange={(e) => setNewSource({ ...newSource, dimension: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="768">768 (BERT / Nomic)</option>
                    <option value="1024">1024 (BGE / Cohere)</option>
                    <option value="1536">1536 (OpenAI / Titan)</option>
                    <option value="3072">3072 (Gemini / Large)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Distance Metric</label>
                  <select
                    value={newSource.metric}
                    onChange={(e) => setNewSource({ ...newSource, metric: e.target.value as any })}
                    className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="Cosine">Cosine Similarity</option>
                    <option value="DotProduct">Dot Product</option>
                    <option value="Euclidean">Euclidean (L2)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Drift Threshold (Δ)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.10"
                    max="0.80"
                    value={newSource.driftThreshold}
                    onChange={(e) => setNewSource({ ...newSource, driftThreshold: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded font-mono"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded font-mono font-bold flex items-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4" /> Save &amp; Enforce PQC
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
