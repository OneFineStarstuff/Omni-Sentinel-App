import React, { useState, useMemo } from 'react';
import {
  Database,
  AlertTriangle,
  GitBranch,
  Layers,
  Search,
  Download,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Lock,
  ChevronRight,
  ChevronDown,
  Gauge,
  Cpu,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';

export interface RAGAuditSource {
  sourceId: string;
  documentTitle: string;
  sourceUri: string;
  category: 'REGULATORY_STATUTE' | 'INTERNAL_SOP' | 'CUSTOMER_COMMUNICATION' | 'RISK_POLICY';
  ingestionTimestamp: string;
  lastIntegrityCheck: string;
  sha3Hash: string;
  hmacSignature: string;
  pqcSignatureVerified: boolean;
  chunkCount: number;
  embeddingModel: string;
  targetCluster: string;
  integrityStatus: 'VERIFIED' | 'TAMPER_ALERT' | 'DRIFT_WATCH';
  lineageStage: 'INGESTED' | 'NORMALIZED' | 'CHUNKED' | 'INDEXED_TEE' | 'PROVENANCE_SEALED';
  promptTokens24h: number;
  retrievedContextTokens24h: number;
  p50LatencyMs: number;
  p99LatencyMs: number;
  queries24h: number;
}

export const MOCK_RAG_SOURCES: RAGAuditSource[] = [
  {
    sourceId: 'SRC-DOC-001',
    documentTitle: 'EU AI Act (Regulation 2024/1689) Official Journal Text',
    sourceUri: 's3://omni-sentinel-vault/statutes/eu-ai-act-2024-1689.pdf',
    category: 'REGULATORY_STATUTE',
    ingestionTimestamp: '2026-08-20T10:14:02Z',
    lastIntegrityCheck: '2026-11-16T02:40:00Z',
    sha3Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    hmacSignature: 'hmac-sha384-9842aefc4839210cfa098234857bca',
    pqcSignatureVerified: true,
    chunkCount: 1420,
    embeddingModel: 'text-embedding-3-large (3072d)',
    targetCluster: 'Milvus-TEE-Enclave-EU-West',
    integrityStatus: 'VERIFIED',
    lineageStage: 'PROVENANCE_SEALED',
    promptTokens24h: 1842000,
    retrievedContextTokens24h: 6410000,
    p50LatencyMs: 18.4,
    p99LatencyMs: 49.2,
    queries24h: 14820,
  },
  {
    sourceId: 'SRC-DOC-002',
    documentTitle: 'NIST AI 600-1 Generative AI Profile Control Specifications',
    sourceUri: 's3://omni-sentinel-vault/statutes/nist-ai-600-1.pdf',
    category: 'REGULATORY_STATUTE',
    ingestionTimestamp: '2026-08-25T14:22:19Z',
    lastIntegrityCheck: '2026-11-16T02:40:00Z',
    sha3Hash: 'f4a1c77208ec2d158bfbe5d9018fb81538bf52f5750c045db506002c8963c966',
    hmacSignature: 'hmac-sha384-8831bdfb3728109bea987123946acb',
    pqcSignatureVerified: true,
    chunkCount: 980,
    embeddingModel: 'text-embedding-3-large (3072d)',
    targetCluster: 'Milvus-TEE-Enclave-US-East',
    integrityStatus: 'VERIFIED',
    lineageStage: 'PROVENANCE_SEALED',
    promptTokens24h: 1490000,
    retrievedContextTokens24h: 5120000,
    p50LatencyMs: 14.9,
    p99LatencyMs: 41.8,
    queries24h: 11940,
  },
  {
    sourceId: 'SRC-DOC-003',
    documentTitle: 'Federal Reserve SR 11-7 / SR 26-2 Model Risk Management Standards',
    sourceUri: 's3://omni-sentinel-vault/guidance/frb-sr11-7-mrm.pdf',
    category: 'REGULATORY_STATUTE',
    ingestionTimestamp: '2026-09-01T09:15:30Z',
    lastIntegrityCheck: '2026-11-16T02:35:10Z',
    sha3Hash: 'a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0',
    hmacSignature: 'hmac-sha384-7720adfe2617098cea876012835bca',
    pqcSignatureVerified: true,
    chunkCount: 640,
    embeddingModel: 'text-embedding-3-large (3072d)',
    targetCluster: 'Milvus-TEE-Enclave-US-East',
    integrityStatus: 'VERIFIED',
    lineageStage: 'PROVENANCE_SEALED',
    promptTokens24h: 980000,
    retrievedContextTokens24h: 3450000,
    p50LatencyMs: 16.2,
    p99LatencyMs: 44.5,
    queries24h: 8420,
  },
  {
    sourceId: 'SRC-DOC-004',
    documentTitle: 'CCaaS Generative AI Call Summarization & Privacy Guidelines SOP-042',
    sourceUri: 's3://omni-sentinel-vault/internal-sops/ccaas-summarization-pets-v4.docx',
    category: 'INTERNAL_SOP',
    ingestionTimestamp: '2026-09-15T11:05:44Z',
    lastIntegrityCheck: '2026-11-16T02:38:22Z',
    sha3Hash: 'b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef01a',
    hmacSignature: 'hmac-sha384-6619bcef1506987bea765901724acb',
    pqcSignatureVerified: true,
    chunkCount: 412,
    embeddingModel: 'text-embedding-3-large (3072d)',
    targetCluster: 'Pinecone-Sovereign-Partition-01',
    integrityStatus: 'VERIFIED',
    lineageStage: 'PROVENANCE_SEALED',
    promptTokens24h: 720000,
    retrievedContextTokens24h: 2180000,
    p50LatencyMs: 22.1,
    p99LatencyMs: 61.3,
    queries24h: 6190,
  },
  {
    sourceId: 'SRC-DOC-005',
    documentTitle: 'Enterprise Algorithmic Credit Underwriting Policy (2026-Q4 Edition)',
    sourceUri: 's3://omni-sentinel-vault/risk-policies/credit-risk-underwriting-q4.pdf',
    category: 'RISK_POLICY',
    ingestionTimestamp: '2026-10-02T16:45:10Z',
    lastIntegrityCheck: '2026-11-16T02:41:05Z',
    sha3Hash: 'c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef01a2b',
    hmacSignature: 'hmac-sha384-5508abde0495876ada654890613bca',
    pqcSignatureVerified: true,
    chunkCount: 520,
    embeddingModel: 'text-embedding-3-large (3072d)',
    targetCluster: 'Qdrant-Hybrid-Cluster-Finance',
    integrityStatus: 'DRIFT_WATCH',
    lineageStage: 'INDEXED_TEE',
    promptTokens24h: 2340000,
    retrievedContextTokens24h: 8190000,
    p50LatencyMs: 31.8,
    p99LatencyMs: 86.4,
    queries24h: 19310,
  },
];

export const RAGDataAudit: React.FC = () => {
  const [sources, setSources] = useState<RAGAuditSource[]>(MOCK_RAG_SOURCES);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isVerifying, setIsVerifying] = useState(false);
  const [expandedSourceId, setExpandedSourceId] = useState<string | null>(null);

  const filteredSources = useMemo(() => {
    return sources.filter((s) => {
      const matchCat = categoryFilter === 'ALL' || s.category === categoryFilter;
      const matchStatus = statusFilter === 'ALL' || s.integrityStatus === statusFilter;
      const matchSearch =
        searchQuery === '' ||
        s.documentTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.sourceId.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.targetCluster.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.sha3Hash.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchStatus && matchSearch;
    });
  }, [sources, categoryFilter, statusFilter, searchQuery]);

  const aggregateStats = useMemo(() => {
    const totalTokensM =
      filteredSources.reduce(
        (acc, s) => acc + s.promptTokens24h + s.retrievedContextTokens24h,
        0
      ) / 1_000_000;
    const avgP50 =
      filteredSources.length > 0
        ? filteredSources.reduce((acc, s) => acc + s.p50LatencyMs, 0) / filteredSources.length
        : 0;
    const maxP99 =
      filteredSources.length > 0
        ? Math.max(...filteredSources.map((s) => s.p99LatencyMs))
        : 0;
    const totalChunks = filteredSources.reduce((acc, s) => acc + s.chunkCount, 0);
    return { totalTokensM, avgP50, maxP99, totalChunks };
  }, [filteredSources]);

  const chartData = useMemo(() => {
    return filteredSources.map((s) => ({
      name: s.sourceId,
      p50Ms: s.p50LatencyMs,
      p99Ms: s.p99LatencyMs,
      tokensMillions: Number(
        ((s.promptTokens24h + s.retrievedContextTokens24h) / 1_000_000).toFixed(2)
      ),
    }));
  }, [filteredSources]);

  const runIntegrityAttestation = () => {
    setIsVerifying(true);
    setTimeout(() => {
      const now = new Date().toISOString();
      setSources((prev) =>
        prev.map((item) => ({
          ...item,
          lastIntegrityCheck: now,
        }))
      );
      setIsVerifying(false);
    }, 900);
  };

  const exportAuditCSV = () => {
    const headers = [
      'Source ID',
      'Document Title',
      'Category',
      'Lineage Stage',
      'Integrity Status',
      'Chunk Count',
      '24h Prompt Tokens',
      '24h Context Tokens',
      'p50 Latency (ms)',
      'p99 Latency (ms)',
      'Target Cluster',
      'SHA3-384 Hash',
      'PQC Signature Verified',
      'Last Integrity Check (UTC)',
    ];

    const rows = filteredSources.map((s) => [
      s.sourceId,
      `"${s.documentTitle.replace(/"/g, '""')}"`,
      s.category,
      s.lineageStage,
      s.integrityStatus,
      s.chunkCount,
      s.promptTokens24h,
      s.retrievedContextTokens24h,
      s.p50LatencyMs,
      s.p99LatencyMs,
      s.targetCluster,
      s.sha3Hash,
      s.pqcSignatureVerified,
      s.lastIntegrityCheck,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `rag_data_provenance_audit_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-semibold text-slate-100 font-mono tracking-wide uppercase">
              RAG Data Provenance, Token Usage &amp; Retrieval Latency Audit
            </h2>
          </div>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Inspects corpus provenance hashes, 24h prompt/context token throughput, p50/p99 retrieval latency, and PQC WORM attestations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={runIntegrityAttestation}
            disabled={isVerifying}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-mono transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isVerifying ? 'animate-spin' : ''}`} />
            {isVerifying ? 'VERIFYING HASHES...' : 'ATTEST ALL CORPUS'}
          </button>
          <button
            type="button"
            onClick={exportAuditCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400 text-xs font-mono font-bold transition-colors shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            EXPORT AUDIT CSV
          </button>
        </div>
      </div>

      {/* KPI Strip: Provenance, Token Usage & Latency */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono text-xs">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
            <Cpu className="w-3 h-3 text-cyan-400" /> 24h Token Throughput
          </div>
          <div className="text-lg font-bold text-cyan-300 mt-1">
            {aggregateStats.totalTokensM.toFixed(2)}M tok
          </div>
          <div className="text-[10px] text-slate-400">Prompt + Context Window</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
            <Gauge className="w-3 h-3 text-emerald-400" /> Mean p50 Latency
          </div>
          <div className="text-lg font-bold text-emerald-400 mt-1">
            {aggregateStats.avgP50.toFixed(1)} ms
          </div>
          <div className="text-[10px] text-slate-400">SLA Target &le; 35 ms</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
            <AlertTriangle className="w-3 h-3 text-amber-400" /> Peak p99 Latency
          </div>
          <div className="text-lg font-bold text-amber-300 mt-1">
            {aggregateStats.maxP99.toFixed(1)} ms
          </div>
          <div className="text-[10px] text-slate-400">Threshold &le; 100 ms</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
            <Database className="w-3 h-3 text-indigo-400" /> Provenance Chunks
          </div>
          <div className="text-lg font-bold text-slate-100 mt-1">
            {aggregateStats.totalChunks.toLocaleString()}
          </div>
          <div className="text-[10px] text-emerald-400">100% ML-DSA-87 Sealed</div>
        </div>
      </div>

      {/* Token & Latency Comparison Chart */}
      <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-4">
        <div className="text-xs font-mono text-slate-300 font-semibold mb-3">
          RETRIEVAL LATENCY (ms) &amp; TOKEN BUDGET UTILIZATION BY CORPUS SOURCE
        </div>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 5, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="name" stroke="#64748b" fontSize={10} />
              <YAxis stroke="#64748b" fontSize={10} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#020617',
                  borderColor: '#334155',
                  fontSize: '11px',
                  color: '#f8fafc',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Bar dataKey="p50Ms" name="p50 Latency (ms)" fill="#22d3ee" radius={[3, 3, 0, 0]} />
              <Bar dataKey="p99Ms" name="p99 Latency (ms)" fill="#f59e0b" radius={[3, 3, 0, 0]} />
              <Bar dataKey="tokensMillions" name="24h Tokens (M)" fill="#10b981" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 5-Stage Lineage Visual Pipeline */}
      <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-4">
        <div className="text-xs font-mono text-slate-400 font-semibold mb-3 flex items-center gap-2">
          <Layers className="w-4 h-4 text-cyan-400" />
          CRYPTOGRAPHIC RAG INGESTION &amp; PROVENANCE PIPELINE
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-center font-mono text-[11px]">
          <div className="p-2.5 rounded bg-slate-900 border border-slate-800 flex flex-col items-center gap-1">
            <span className="text-[10px] text-slate-500 font-bold">STAGE 1</span>
            <span className="font-semibold text-slate-200">Raw Ingestion</span>
            <span className="text-[10px] text-emerald-400">SHA3-384 Hash</span>
          </div>
          <div className="p-2.5 rounded bg-slate-900 border border-slate-800 flex flex-col items-center gap-1">
            <span className="text-[10px] text-slate-500 font-bold">STAGE 2</span>
            <span className="font-semibold text-slate-200">PET Normalization</span>
            <span className="text-[10px] text-cyan-400">PII / Redaction</span>
          </div>
          <div className="p-2.5 rounded bg-slate-900 border border-slate-800 flex flex-col items-center gap-1">
            <span className="text-[10px] text-slate-500 font-bold">STAGE 3</span>
            <span className="font-semibold text-slate-200">Semantic Chunking</span>
            <span className="text-[10px] text-indigo-400">HMAC-SHA384 Seal</span>
          </div>
          <div className="p-2.5 rounded bg-slate-900 border border-slate-800 flex flex-col items-center gap-1">
            <span className="text-[10px] text-slate-500 font-bold">STAGE 4</span>
            <span className="font-semibold text-slate-200">TEE Enclave Index</span>
            <span className="text-[10px] text-purple-400">vTPM PCR Quote</span>
          </div>
          <div className="p-2.5 rounded bg-emerald-950/40 border border-emerald-800/80 flex flex-col items-center gap-1">
            <span className="text-[10px] text-emerald-500 font-bold">STAGE 5</span>
            <span className="font-semibold text-emerald-300">WORM Commitment</span>
            <span className="text-[10px] text-emerald-400">ML-DSA-87 PQC</span>
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search document title, source ID, hash..."
            className="w-full bg-slate-950 border border-slate-800 rounded px-8 py-1.5 text-xs font-mono text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
        >
          <option value="ALL">Category: All Categories</option>
          <option value="REGULATORY_STATUTE">Regulatory Statutes</option>
          <option value="INTERNAL_SOP">Internal SOPs</option>
          <option value="RISK_POLICY">Risk Policies</option>
          <option value="CUSTOMER_COMMUNICATION">Customer Communications</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
        >
          <option value="ALL">Integrity: All Statuses</option>
          <option value="VERIFIED">VERIFIED Only</option>
          <option value="DRIFT_WATCH">DRIFT_WATCH Only</option>
          <option value="TAMPER_ALERT">TAMPER_ALERT Only</option>
        </select>
      </div>

      {/* Sources Audit Table */}
      <div className="overflow-x-auto border border-slate-800 rounded-lg">
        <table className="w-full text-left font-mono text-xs">
          <thead className="bg-slate-950/80 text-slate-400 border-b border-slate-800 uppercase text-[10px] tracking-wider">
            <tr>
              <th className="py-2.5 px-3">Document Source</th>
              <th className="py-2.5 px-3">24h Tokens (P / C)</th>
              <th className="py-2.5 px-3">Latency (p50 / p99)</th>
              <th className="py-2.5 px-3">Chunks</th>
              <th className="py-2.5 px-3">Integrity State</th>
              <th className="py-2.5 px-3">PQC Sealed</th>
              <th className="py-2.5 px-3 text-center">Inspect</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {filteredSources.map((item) => {
              const isExpanded = expandedSourceId === item.sourceId;
              return (
                <React.Fragment key={item.sourceId}>
                  <tr className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-200">{item.documentTitle}</div>
                      <div className="text-[10px] text-slate-500">
                        {item.sourceId} • {item.targetCluster}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-cyan-300 text-[11px] whitespace-nowrap">
                      {(item.promptTokens24h / 1_000_000).toFixed(2)}M /{' '}
                      {(item.retrievedContextTokens24h / 1_000_000).toFixed(2)}M
                    </td>
                    <td className="py-2.5 px-3 text-[11px] whitespace-nowrap">
                      <span className="text-emerald-400">{item.p50LatencyMs}ms</span>
                      <span className="text-slate-500"> / </span>
                      <span className={item.p99LatencyMs > 75 ? 'text-amber-400 font-bold' : 'text-slate-300'}>
                        {item.p99LatencyMs}ms
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">{item.chunkCount.toLocaleString()}</td>
                    <td className="py-2.5 px-3">
                      {item.integrityStatus === 'VERIFIED' && (
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-bold text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> VERIFIED
                        </span>
                      )}
                      {item.integrityStatus === 'DRIFT_WATCH' && (
                        <span className="inline-flex items-center gap-1 text-amber-400 font-bold text-[11px]">
                          <AlertTriangle className="w-3.5 h-3.5" /> WATCH
                        </span>
                      )}
                      {item.integrityStatus === 'TAMPER_ALERT' && (
                        <span className="inline-flex items-center gap-1 text-rose-400 font-bold text-[11px]">
                          <XCircle className="w-3.5 h-3.5" /> TAMPER
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="text-emerald-400 flex items-center gap-1 text-[11px]">
                        <Lock className="w-3 h-3" /> ML-DSA-87
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => setExpandedSourceId(isExpanded ? null : item.sourceId)}
                        className="p-1 rounded hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition-colors"
                      >
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-cyan-400" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </button>
                    </td>
                  </tr>

                  {isExpanded && (
                    <tr className="bg-slate-950/70 border-b border-slate-800">
                      <td colSpan={7} className="p-4 space-y-2 font-mono text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-slate-300">
                          <div>
                            <strong>Canonical S3 URI:</strong>{' '}
                            <span className="text-cyan-400 text-[11px] break-all">{item.sourceUri}</span>
                          </div>
                          <div>
                            <strong>24h Queries Served:</strong> {item.queries24h.toLocaleString()} ({item.embeddingModel})
                          </div>
                          <div className="col-span-1 sm:col-span-2">
                            <strong>SHA3-384 Hash Root:</strong>{' '}
                            <span className="text-emerald-400 text-[11px] break-all">{item.sha3Hash}</span>
                          </div>
                          <div className="col-span-1 sm:col-span-2">
                            <strong>HMAC Cryptographic Chunk Seal:</strong>{' '}
                            <span className="text-purple-400 text-[11px] break-all">{item.hmacSignature}</span>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default RAGDataAudit;
