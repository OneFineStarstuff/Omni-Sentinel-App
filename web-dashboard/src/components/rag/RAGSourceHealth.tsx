import React, { useState, useEffect, useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  AreaChart,
  BarChart,
  Area,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell,
} from 'recharts';
import {
  Activity,
  Wifi,
  Clock,
  UploadCloud,
  ShieldCheck,
  RefreshCw,
  AlertTriangle,
  Database,
  CheckCircle2,
  Zap,
  Play,
  Pause,
} from 'lucide-react';

export interface RAGSourceHealthNode {
  sourceId: string;
  sourceName: string;
  provider: string;
  region: string;
  connectivityPct: number; // e.g., 99.98%
  connectionState: 'CONNECTED' | 'DEGRADED' | 'RECONNECTING';
  tlsPqcTunnel: string;
  p50LatencyMs: number;
  p95LatencyMs: number;
  p99LatencyMs: number;
  ingestionRateDocsPerSec: number;
  ingestionBacklogChunks: number;
  ingestionStatus: 'STREAMING' | 'BACKPRESSURE' | 'SYNCED';
  quarantineFilteredPct: number;
}

export interface RAGSourceTimePoint {
  timestamp: string;
  connectivityAvg: number;
  p50Latency: number;
  p95Latency: number;
  ingestionDocsPerSec: number;
  backlogChunks: number;
  verifiedChunksPerSec: number;
}

const INITIAL_SOURCES: RAGSourceHealthNode[] = [
  {
    sourceId: 'SRC-PINECONE-01',
    sourceName: 'Pinecone Sovereign Index',
    provider: 'Pinecone',
    region: 'us-east-1 (FedRAMP)',
    connectivityPct: 99.99,
    connectionState: 'CONNECTED',
    tlsPqcTunnel: 'TLS 1.3 + ML-KEM-1024',
    p50LatencyMs: 13.8,
    p95LatencyMs: 26.4,
    p99LatencyMs: 39.2,
    ingestionRateDocsPerSec: 1840,
    ingestionBacklogChunks: 42,
    ingestionStatus: 'STREAMING',
    quarantineFilteredPct: 0.12,
  },
  {
    sourceId: 'SRC-MILVUS-02',
    sourceName: 'Milvus Confidential Swarm',
    provider: 'Milvus',
    region: 'eu-central-1 (SEV-SNP)',
    connectivityPct: 99.97,
    connectionState: 'CONNECTED',
    tlsPqcTunnel: 'mTLS + ML-DSA-87',
    p50LatencyMs: 18.4,
    p95LatencyMs: 36.1,
    p99LatencyMs: 54.0,
    ingestionRateDocsPerSec: 2690,
    ingestionBacklogChunks: 118,
    ingestionStatus: 'STREAMING',
    quarantineFilteredPct: 0.08,
  },
  {
    sourceId: 'SRC-PGVECTOR-03',
    sourceName: 'Aurora pgvector Ledger',
    provider: 'pgvector',
    region: 'us-gov-west-1',
    connectivityPct: 99.95,
    connectionState: 'CONNECTED',
    tlsPqcTunnel: 'AWS KMS FIPS 140-3',
    p50LatencyMs: 23.2,
    p95LatencyMs: 49.5,
    p99LatencyMs: 74.8,
    ingestionRateDocsPerSec: 920,
    ingestionBacklogChunks: 15,
    ingestionStatus: 'SYNCED',
    quarantineFilteredPct: 0.04,
  },
  {
    sourceId: 'SRC-QDRANT-04',
    sourceName: 'Qdrant Hybrid Sparse/Dense',
    provider: 'Qdrant',
    region: 'ap-southeast-1 (TDX)',
    connectivityPct: 99.98,
    connectionState: 'CONNECTED',
    tlsPqcTunnel: 'Intel TDX + FIPS 203',
    p50LatencyMs: 11.2,
    p95LatencyMs: 21.8,
    p99LatencyMs: 34.5,
    ingestionRateDocsPerSec: 2310,
    ingestionBacklogChunks: 64,
    ingestionStatus: 'STREAMING',
    quarantineFilteredPct: 0.15,
  },
  {
    sourceId: 'SRC-WEAVIATE-05',
    sourceName: 'Weaviate Financial Graph',
    provider: 'Weaviate',
    region: 'ch-zurich-airgap',
    connectivityPct: 98.74,
    connectionState: 'DEGRADED',
    tlsPqcTunnel: 'HSM Air-Gap + SLH-DSA',
    p50LatencyMs: 34.6,
    p95LatencyMs: 68.2,
    p99LatencyMs: 96.4,
    ingestionRateDocsPerSec: 640,
    ingestionBacklogChunks: 490,
    ingestionStatus: 'BACKPRESSURE',
    quarantineFilteredPct: 0.48,
  },
  {
    sourceId: 'SRC-OPENSEARCH-06',
    sourceName: 'Bedrock OpenSearch Serverless',
    provider: 'OpenSearch',
    region: 'us-west-2',
    connectivityPct: 99.94,
    connectionState: 'CONNECTED',
    tlsPqcTunnel: 'TLS 1.3 + ML-KEM-768',
    p50LatencyMs: 26.5,
    p95LatencyMs: 47.9,
    p99LatencyMs: 71.2,
    ingestionRateDocsPerSec: 1490,
    ingestionBacklogChunks: 88,
    ingestionStatus: 'STREAMING',
    quarantineFilteredPct: 0.19,
  },
];

const createInitialStreamSeries = (): RAGSourceTimePoint[] => {
  const now = Date.now();
  return Array.from({ length: 16 }).map((_, idx) => {
    const t = new Date(now - (15 - idx) * 5000);
    const label = t.toISOString().substring(11, 19);
    const docsPerSec = Math.round(9600 + Math.sin(idx * 0.6) * 850 + (Math.random() - 0.5) * 300);
    return {
      timestamp: label,
      connectivityAvg: +(99.72 + Math.random() * 0.24).toFixed(2),
      p50Latency: +(20.4 + Math.cos(idx * 0.5) * 3.2 + (Math.random() - 0.5) * 2).toFixed(1),
      p95Latency: +(41.8 + Math.sin(idx * 0.5) * 5.5 + (Math.random() - 0.5) * 3).toFixed(1),
      ingestionDocsPerSec: docsPerSec,
      verifiedChunksPerSec: Math.round(docsPerSec * 0.985),
      backlogChunks: Math.round(720 + Math.sin(idx * 0.4) * 180),
    };
  });
};

export const RAGSourceHealth: React.FC = () => {
  const [sources, setSources] = useState<RAGSourceHealthNode[]>(INITIAL_SOURCES);
  const [streamData, setStreamData] = useState<RAGSourceTimePoint[]>(createInitialStreamSeries);
  const [isLiveStreaming, setIsLiveStreaming] = useState<boolean>(true);
  const [selectedSourceId, setSelectedSourceId] = useState<string>('ALL');

  // Real-time telemetry ticker
  useEffect(() => {
    if (!isLiveStreaming) return;

    const timer = setInterval(() => {
      const nowLabel = new Date().toISOString().substring(11, 19);

      setSources((prev) =>
        prev.map((src) => {
          const isDegraded = src.sourceId === 'SRC-WEAVIATE-05';
          const nextP50 = Math.max(
            8,
            +(src.p50LatencyMs + (Math.random() - 0.48) * (isDegraded ? 3.2 : 1.4)).toFixed(1)
          );
          const nextP95 = +(nextP50 * 1.92 + (Math.random() - 0.5) * 2.5).toFixed(1);
          const nextP99 = +(nextP95 * 1.42 + (Math.random() - 0.5) * 3.5).toFixed(1);
          const nextIngestion = Math.max(
            250,
            Math.round(src.ingestionRateDocsPerSec + (Math.random() - 0.48) * 110)
          );
          const nextBacklog = Math.max(
            0,
            Math.round(src.ingestionBacklogChunks + (Math.random() - 0.5) * 24)
          );
          const nextConn = Math.min(
            100,
            Math.max(
              97.5,
              +(src.connectivityPct + (Math.random() - 0.49) * (isDegraded ? 0.12 : 0.02)).toFixed(2)
            )
          );

          return {
            ...src,
            p50LatencyMs: nextP50,
            p95LatencyMs: nextP95,
            p99LatencyMs: nextP99,
            ingestionRateDocsPerSec: nextIngestion,
            ingestionBacklogChunks: nextBacklog,
            connectivityPct: nextConn,
            connectionState: nextConn < 99.2 ? 'DEGRADED' : 'CONNECTED',
            ingestionStatus:
              nextBacklog > 350 ? 'BACKPRESSURE' : nextBacklog < 25 ? 'SYNCED' : 'STREAMING',
          };
        })
      );

      setStreamData((prev) => {
        const last = prev[prev.length - 1] || {
          p50Latency: 21,
          p95Latency: 42,
          ingestionDocsPerSec: 9800,
          backlogChunks: 750,
        };
        const nextDocs = Math.max(
          6500,
          Math.round(last.ingestionDocsPerSec + (Math.random() - 0.48) * 420)
        );
        const nextPoint: RAGSourceTimePoint = {
          timestamp: nowLabel,
          connectivityAvg: +(99.7 + Math.random() * 0.25).toFixed(2),
          p50Latency: Math.max(10, +(last.p50Latency + (Math.random() - 0.5) * 2.2).toFixed(1)),
          p95Latency: Math.max(22, +(last.p95Latency + (Math.random() - 0.5) * 3.6).toFixed(1)),
          ingestionDocsPerSec: nextDocs,
          verifiedChunksPerSec: Math.round(nextDocs * 0.988),
          backlogChunks: Math.max(120, Math.round(last.backlogChunks + (Math.random() - 0.5) * 65)),
        };
        return [...prev.slice(1), nextPoint];
      });
    }, 2500);

    return () => clearInterval(timer);
  }, [isLiveStreaming]);

  const filteredSources = useMemo(() => {
    if (selectedSourceId === 'ALL') return sources;
    return sources.filter((s) => s.sourceId === selectedSourceId);
  }, [sources, selectedSourceId]);

  const kpis = useMemo(() => {
    const avgConn = +(
      filteredSources.reduce((acc, s) => acc + s.connectivityPct, 0) /
      Math.max(1, filteredSources.length)
    ).toFixed(2);
    const avgP50 = +(
      filteredSources.reduce((acc, s) => acc + s.p50LatencyMs, 0) /
      Math.max(1, filteredSources.length)
    ).toFixed(1);
    const totalIngestion = filteredSources.reduce(
      (acc, s) => acc + s.ingestionRateDocsPerSec,
      0
    );
    const totalBacklog = filteredSources.reduce(
      (acc, s) => acc + s.ingestionBacklogChunks,
      0
    );
    return { avgConn, avgP50, totalIngestion, totalBacklog };
  }, [filteredSources]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-lg bg-cyan-950/80 border border-cyan-800 text-cyan-400">
            <Wifi className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-semibold text-slate-100 font-mono tracking-wide uppercase">
                RAG SOURCE HEALTH: REAL-TIME CONNECTIVITY, LATENCY &amp; INGESTION PIPELINE
              </h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-950 text-emerald-300 border border-emerald-800 flex items-center gap-1">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isLiveStreaming ? 'bg-emerald-400 animate-ping' : 'bg-slate-500'
                  }`}
                />
                {isLiveStreaming ? 'REAL-TIME TELEMETRY ACTIVE' : 'STREAM PAUSED'}
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Recharts multi-stream visualization of PQC-anchored RAG data source connectivity, P50/P95/P99 retrieval latency, and live chunk ingestion velocity.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <select
            value={selectedSourceId}
            onChange={(e) => setSelectedSourceId(e.target.value)}
            className="bg-slate-950 border border-slate-800 text-slate-200 px-3 py-1.5 rounded-lg text-xs focus:outline-none focus:border-cyan-500"
            aria-label="Select RAG Data Source"
          >
            <option value="ALL">All RAG Data Sources (6 Clusters)</option>
            {sources.map((s) => (
              <option key={s.sourceId} value={s.sourceId}>
                {s.sourceName} ({s.provider})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setIsLiveStreaming((prev) => !prev)}
            className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition-colors ${
              isLiveStreaming
                ? 'bg-cyan-950/70 border-cyan-700 text-cyan-300'
                : 'bg-slate-950 border-slate-800 text-slate-400'
            }`}
          >
            {isLiveStreaming ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>LIVE</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>RESUME</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Real-Time KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-mono">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5">
          <div className="text-[10px] text-slate-400 uppercase flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Wifi className="w-3.5 h-3.5 text-emerald-400" /> MESH CONNECTIVITY
            </span>
            <span className="text-emerald-400">TLS 1.3 + PQC</span>
          </div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">{kpis.avgConn}%</div>
          <div className="text-[10px] text-slate-500 mt-1">
            {filteredSources.filter((s) => s.connectionState === 'CONNECTED').length}/
            {filteredSources.length} Enclaves Online
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5">
          <div className="text-[10px] text-slate-400 uppercase flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-cyan-400" /> MEAN SOURCE LATENCY
            </span>
            <span className="text-cyan-400">SLA &lt; 35ms</span>
          </div>
          <div className="text-2xl font-bold text-cyan-300 mt-1">{kpis.avgP50} ms</div>
          <div className="text-[10px] text-slate-500 mt-1">
            Sub-millisecond HNSW/SCaNN routing
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5">
          <div className="text-[10px] text-slate-400 uppercase flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <UploadCloud className="w-3.5 h-3.5 text-fuchsia-400" /> INGESTION THROUGHPUT
            </span>
            <span className="text-fuchsia-400">STREAMING</span>
          </div>
          <div className="text-2xl font-bold text-slate-100 mt-1">
            {kpis.totalIngestion.toLocaleString()}{' '}
            <span className="text-xs text-slate-400 font-normal">docs/s</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-1">
            SHA3-384 + ML-DSA-87 chunk sealing
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5">
          <div className="text-[10px] text-slate-400 uppercase flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-amber-400" /> INGESTION QUEUE DEPTH
            </span>
            <span className={kpis.totalBacklog > 600 ? 'text-amber-400' : 'text-emerald-400'}>
              {kpis.totalBacklog > 600 ? 'BACKPRESSURE' : 'NOMINAL'}
            </span>
          </div>
          <div className="text-2xl font-bold text-amber-300 mt-1">
            {kpis.totalBacklog.toLocaleString()}{' '}
            <span className="text-xs text-slate-400 font-normal">chunks</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-1">
            Zero-drift cosine gate enforced
          </div>
        </div>
      </div>

      {/* Recharts Grid: 1) Ingestion Velocity & Connectivity Stream, 2) Source Latency & Ingestion Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Real-Time Ingestion Velocity & Connectivity (%) */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-mono border-b border-slate-800 pb-2">
            <span className="text-cyan-400 font-bold flex items-center gap-1.5">
              <UploadCloud className="w-3.5 h-3.5" />
              REAL-TIME INGESTION THROUGHPUT (DOCS/S) &amp; CONNECTIVITY (%)
            </span>
            <span className="text-[10px] text-slate-400">5s Telemetry Window</span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={streamData} margin={{ top: 10, right: 16, left: -10, bottom: 5 }}>
                <defs>
                  <linearGradient id="ragIngestionGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="timestamp"
                  stroke="#64748b"
                  fontSize={10}
                  fontFamily="monospace"
                />
                <YAxis
                  yAxisId="left"
                  stroke="#22d3ee"
                  fontSize={10}
                  fontFamily="monospace"
                  domain={[5000, 12500]}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  stroke="#10b981"
                  fontSize={10}
                  fontFamily="monospace"
                  domain={[98.5, 100]}
                  unit="%"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#020617',
                    borderColor: '#334155',
                    fontFamily: 'monospace',
                    fontSize: '11px',
                  }}
                />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="ingestionDocsPerSec"
                  name="Raw Ingestion (docs/s)"
                  stroke="#22d3ee"
                  strokeWidth={2}
                  fill="url(#ragIngestionGrad)"
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="verifiedChunksPerSec"
                  name="PQC-Verified Chunks/s"
                  stroke="#a855f7"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  dot={false}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="connectivityAvg"
                  name="Mesh Connectivity (%)"
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={{ r: 2, fill: '#10b981' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Per-Source Multi-Percentile Latency (P50 / P95 / P99) & Ingestion Rate */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-mono border-b border-slate-800 pb-2">
            <span className="text-emerald-400 font-bold flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" />
              SOURCE LATENCY DISTRIBUTION (P50 / P95 / P99 MS) BY PROVIDER
            </span>
            <span className="text-[10px] text-slate-400">SLA Ceiling: 65ms</span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={filteredSources}
                margin={{ top: 10, right: 16, left: -10, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="provider"
                  stroke="#64748b"
                  fontSize={10}
                  fontFamily="monospace"
                />
                <YAxis
                  stroke="#94a3b8"
                  fontSize={10}
                  fontFamily="monospace"
                  unit="ms"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#020617',
                    borderColor: '#334155',
                    fontFamily: 'monospace',
                    fontSize: '11px',
                  }}
                />
                <ReferenceLine
                  y={65}
                  stroke="#f43f5e"
                  strokeDasharray="4 4"
                  label={{
                    value: 'SLA Limit (65ms)',
                    fill: '#f43f5e',
                    fontSize: 9,
                    fontFamily: 'monospace',
                  }}
                />
                <Bar dataKey="p50LatencyMs" name="P50 Latency (ms)" fill="#06b6d4" radius={[3, 3, 0, 0]} />
                <Bar dataKey="p95LatencyMs" name="P95 Latency (ms)" fill="#f59e0b" radius={[3, 3, 0, 0]} />
                <Bar dataKey="p99LatencyMs" name="P99 Latency (ms)" radius={[3, 3, 0, 0]}>
                  {filteredSources.map((entry) => (
                    <Cell
                      key={entry.sourceId}
                      fill={entry.p99LatencyMs > 85 ? '#ef4444' : '#8b5cf6'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Live Source Connectivity & Ingestion Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 font-mono text-xs">
        {filteredSources.map((src) => (
          <div
            key={src.sourceId}
            className={`p-3.5 rounded-xl border transition-all ${
              src.connectionState === 'DEGRADED'
                ? 'bg-amber-950/15 border-amber-700/60'
                : 'bg-slate-950/80 border-slate-800 hover:border-cyan-800'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    src.connectionState === 'CONNECTED'
                      ? 'bg-emerald-400 animate-pulse'
                      : 'bg-amber-400 animate-bounce'
                  }`}
                />
                <span className="font-bold text-slate-100 truncate">{src.sourceName}</span>
              </div>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded border ${
                  src.ingestionStatus === 'STREAMING'
                    ? 'bg-cyan-950/80 border-cyan-700 text-cyan-300'
                    : src.ingestionStatus === 'SYNCED'
                    ? 'bg-emerald-950/80 border-emerald-700 text-emerald-300'
                    : 'bg-amber-950/80 border-amber-700 text-amber-300'
                }`}
              >
                {src.ingestionStatus}
              </span>
            </div>

            <div className="text-[10px] text-slate-400 mb-2 flex items-center justify-between">
              <span>{src.region}</span>
              <span className="text-cyan-400">{src.tlsPqcTunnel}</span>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 text-[11px]">
              <div>
                <span className="text-[9px] text-slate-500 block">CONNECTIVITY</span>
                <span
                  className={`font-bold ${
                    src.connectivityPct >= 99.5 ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {src.connectivityPct}%
                </span>
              </div>
              <div>
                <span className="text-[9px] text-slate-500 block">P50 / P95</span>
                <span className="font-bold text-cyan-300">
                  {src.p50LatencyMs}/{src.p95LatencyMs}ms
                </span>
              </div>
              <div>
                <span className="text-[9px] text-slate-500 block">INGESTION</span>
                <span className="font-bold text-slate-200">
                  {src.ingestionRateDocsPerSec}/s
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
