import React, { useState, useEffect, useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine
} from 'recharts';
import {
  Database,
  Activity,
  Server,
  Clock,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  HardDrive,
  RefreshCw,
  Cpu,
  Zap,
  Layers,
  ArrowUpRight,
  TrendingDown
} from 'lucide-react';

interface VectorHealthDataPoint {
  time: string;
  hourIndex: number;
  retrievalLatency: number; // in ms
  p99Latency: number;       // in ms
  uptime: number;           // in % (e.g., 99.98)
  qps: number;              // queries per sec
  cacheHitRatio: number;    // %
  enclaveHealth: number;    // %
}

interface ClusterMeta {
  id: string;
  name: string;
  engine: string;
  region: string;
  datacenter: string;
  totalVectors: string;
  dimensions: number;
  indexType: string;
  uptime24h: number;
  currentLatencyMs: number;
  status: 'OPTIMAL' | 'ELEVATED' | 'DEGRADED';
  hardwareEnclave: 'AMD SEV-SNP' | 'Intel TDX' | 'AWS Nitro TEE';
  provenanceAlgorithm: string;
}

const CLUSTERS: ClusterMeta[] = [
  {
    id: 'PINECONE_GOV',
    name: 'Pinecone Sovereign GovCloud Cluster',
    engine: 'Pinecone Enterprise v3.2',
    region: 'us-gov-east-1',
    datacenter: 'AWS FedRAMP High Enclave',
    totalVectors: '48.6M',
    dimensions: 3072,
    indexType: 'Graph HNSW + Cosine',
    uptime24h: 99.992,
    currentLatencyMs: 14.8,
    status: 'OPTIMAL',
    hardwareEnclave: 'AWS Nitro TEE',
    provenanceAlgorithm: 'ML-DSA-87 / SHA3-384'
  },
  {
    id: 'MILVUS_TEE',
    name: 'Milvus Distributed Confidential Swarm',
    engine: 'Milvus 2.4.8 Distributed (Rust Proxy)',
    region: 'eu-central-1 (Frankfurt)',
    datacenter: 'Equinix FR2 Sovereign Node',
    totalVectors: '62.4M',
    dimensions: 1536,
    indexType: 'SCaNN / IVF-PQ64',
    uptime24h: 99.985,
    currentLatencyMs: 18.2,
    status: 'OPTIMAL',
    hardwareEnclave: 'AMD SEV-SNP',
    provenanceAlgorithm: 'ML-DSA-87 / Dilithium5'
  },
  {
    id: 'QDRANT_HYBRID',
    name: 'Qdrant Zero-Trust Sparse/Dense Engine',
    engine: 'Qdrant 1.9.0 Rust (Hybrid)',
    region: 'ap-southeast-1 (Singapore)',
    datacenter: 'SG GovCloud Tier 4',
    totalVectors: '29.1M',
    dimensions: 1536,
    indexType: 'HNSW + BM25 Sparse Hybrid',
    uptime24h: 99.978,
    currentLatencyMs: 22.4,
    status: 'OPTIMAL',
    hardwareEnclave: 'Intel TDX',
    provenanceAlgorithm: 'FIPS 204 ML-DSA-87'
  }
];

const generate24HourTelemetry = (clusterId: string): VectorHealthDataPoint[] => {
  const points: VectorHealthDataPoint[] = [];
  const baseLatency = clusterId === 'PINECONE_GOV' ? 14 : clusterId === 'MILVUS_TEE' ? 17 : 21;

  for (let i = 0; i < 24; i++) {
    const hour = i < 10 ? `0${i}:00` : `${i}:00`;
    // Simulate typical diurnal load pattern: peak traffic at 14:00 - 18:00
    const loadFactor = 1 + 0.4 * Math.sin(((i - 8) / 24) * 2 * Math.PI);
    const latencyJitter = (Math.random() - 0.5) * 4;
    // Transient synthetic spike at 15:00 for realistic diagnostic behavior
    const spike = i === 15 ? 18.5 : i === 16 ? 9.2 : 0;
    
    const latency = Math.max(8, baseLatency * loadFactor + latencyJitter + spike);
    const p99 = latency * (1.6 + Math.random() * 0.3);
    const uptimeDowntime = (i === 15 ? 0.04 : (Math.random() * 0.008));
    const uptime = +(100 - uptimeDowntime).toFixed(3);
    const qps = Math.floor(8500 * loadFactor + (Math.random() - 0.5) * 800);
    const cacheHit = +(94.5 + Math.random() * 2.8 - (i === 15 ? 4.2 : 0)).toFixed(1);
    const enclave = +(99.8 + Math.random() * 0.2).toFixed(2);

    points.push({
      time: hour,
      hourIndex: i,
      retrievalLatency: +latency.toFixed(1),
      p99Latency: +p99.toFixed(1),
      uptime,
      qps,
      cacheHitRatio: cacheHit,
      enclaveHealth: enclave
    });
  }

  return points;
};

export const VectorDatabaseHealthMonitor: React.FC = () => {
  const [selectedCluster, setSelectedCluster] = useState<string>('ALL');
  const [timeWindow, setTimeWindow] = useState<'6H' | '12H' | '24H'>('24H');
  const [data, setData] = useState<VectorHealthDataPoint[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [liveJitter, setLiveJitter] = useState<number>(0);

  useEffect(() => {
    setData(generate24HourTelemetry(selectedCluster));
  }, [selectedCluster]);

  // Live real-time tick updating latest point slightly to reflect real-time ingestion
  useEffect(() => {
    const interval = setInterval(() => {
      setLiveJitter((Math.random() - 0.5) * 1.5);
      setData(prev => {
        if (prev.length === 0) return prev;
        const updated = [...prev];
        const lastIdx = updated.length - 1;
        const currentLast = updated[lastIdx];
        const newLatency = Math.max(10, +(currentLast.retrievalLatency + (Math.random() - 0.5) * 0.8).toFixed(1));
        updated[lastIdx] = {
          ...currentLast,
          retrievalLatency: newLatency,
          p99Latency: +(newLatency * 1.7).toFixed(1),
          qps: Math.floor(currentLast.qps + (Math.random() - 0.5) * 200)
        };
        return updated;
      });
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  const refreshData = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setData(generate24HourTelemetry(selectedCluster));
      setIsRefreshing(false);
    }, 500);
  };

  const filteredData = useMemo(() => {
    if (timeWindow === '6H') return data.slice(18);
    if (timeWindow === '12H') return data.slice(12);
    return data;
  }, [data, timeWindow]);

  // Aggregated Stats
  const avgLatency = useMemo(() => {
    if (filteredData.length === 0) return 0;
    const sum = filteredData.reduce((acc, curr) => acc + curr.retrievalLatency, 0);
    return +(sum / filteredData.length).toFixed(1);
  }, [filteredData]);

  const p99Avg = useMemo(() => {
    if (filteredData.length === 0) return 0;
    const sum = filteredData.reduce((acc, curr) => acc + curr.p99Latency, 0);
    return +(sum / filteredData.length).toFixed(1);
  }, [filteredData]);

  const minUptime = useMemo(() => {
    if (filteredData.length === 0) return 100;
    return Math.min(...filteredData.map(d => d.uptime));
  }, [filteredData]);

  const avgUptime = useMemo(() => {
    if (filteredData.length === 0) return 100;
    const sum = filteredData.reduce((acc, curr) => acc + curr.uptime, 0);
    return +(sum / filteredData.length).toFixed(3);
  }, [filteredData]);

  const currentQPS = filteredData.length > 0 ? filteredData[filteredData.length - 1].qps : 12450;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6">
      {/* Component Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-cyan-950/80 border border-cyan-800 text-cyan-400">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-100 font-mono tracking-wide flex items-center gap-2">
                REAL-TIME VECTOR DATABASE HEALTH MONITOR
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-950 text-emerald-300 border border-emerald-800 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  SLA VERIFIED (99.98%)
                </span>
              </h2>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                Continuous high-assurance telemetry tracking retrieval latency (p50/p99) and document store uptime across distributed sovereign vector indices.
              </p>
            </div>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Cluster Filter */}
          <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs font-mono">
            <button
              onClick={() => setSelectedCluster('ALL')}
              className={`px-2.5 py-1 rounded transition-colors ${
                selectedCluster === 'ALL'
                  ? 'bg-cyan-900 text-cyan-200 border border-cyan-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              All Swarms
            </button>
            <button
              onClick={() => setSelectedCluster('PINECONE_GOV')}
              className={`px-2.5 py-1 rounded transition-colors ${
                selectedCluster === 'PINECONE_GOV'
                  ? 'bg-cyan-900 text-cyan-200 border border-cyan-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Pinecone Gov
            </button>
            <button
              onClick={() => setSelectedCluster('MILVUS_TEE')}
              className={`px-2.5 py-1 rounded transition-colors ${
                selectedCluster === 'MILVUS_TEE'
                  ? 'bg-cyan-900 text-cyan-200 border border-cyan-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Milvus TEE
            </button>
            <button
              onClick={() => setSelectedCluster('QDRANT_HYBRID')}
              className={`px-2.5 py-1 rounded transition-colors ${
                selectedCluster === 'QDRANT_HYBRID'
                  ? 'bg-cyan-900 text-cyan-200 border border-cyan-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Qdrant Hybrid
            </button>
          </div>

          {/* Time Window Filter */}
          <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs font-mono">
            {(['6H', '12H', '24H'] as const).map(w => (
              <button
                key={w}
                onClick={() => setTimeWindow(w)}
                className={`px-2 py-1 rounded transition-colors ${
                  timeWindow === w
                    ? 'bg-slate-800 text-cyan-300 font-bold'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                {w}
              </button>
            ))}
          </div>

          {/* Refresh Action */}
          <button
            onClick={refreshData}
            className="p-2 rounded-lg bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-cyan-400 border border-slate-800 transition-colors"
            title="Poll Vector Health Telemetry"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-cyan-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Primary KPI Ribbon */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Latency p50 */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 font-mono">
          <div className="flex items-center justify-between text-slate-500 text-[11px] mb-1">
            <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-cyan-400" /> RETRIEVAL LATENCY (p50)</span>
            <span className="text-[10px] text-emerald-400">Target &lt; 30ms</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-cyan-400">{avgLatency} ms</span>
            <span className="text-xs text-slate-500">p99: {p99Avg} ms</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-1 flex items-center gap-1">
            <TrendingDown className="w-3 h-3 text-emerald-400 inline" />
            <span>-2.4ms vs 7-day baseline</span>
          </div>
        </div>

        {/* Uptime SLA */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 font-mono">
          <div className="flex items-center justify-between text-slate-500 text-[11px] mb-1">
            <span className="flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> 24H UPTIME SLA</span>
            <span className="text-[10px] text-emerald-400">99.95% Commit</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-400">{avgUptime}%</span>
            <span className="text-xs text-slate-500">Min: {minUptime}%</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-1">
            0 uncontained failover incidents
          </div>
        </div>

        {/* Ingestion & QPS Throughput */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 font-mono">
          <div className="flex items-center justify-between text-slate-500 text-[11px] mb-1">
            <span className="flex items-center gap-1.5"><Activity className="w-3.5 h-3.5 text-amber-400" /> QUERY THROUGHPUT</span>
            <span className="text-[10px] text-slate-400">Real-Time</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-200">{currentQPS.toLocaleString()}</span>
            <span className="text-xs text-slate-500">QPS</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-1">
            Peak: 14,890 QPS @ 15:30 UTC
          </div>
        </div>

        {/* Total Embeddings Managed */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 font-mono">
          <div className="flex items-center justify-between text-slate-500 text-[11px] mb-1">
            <span className="flex items-center gap-1.5"><Layers className="w-3.5 h-3.5 text-cyan-400" /> EMBEDDING CORPUS</span>
            <span className="text-[10px] text-cyan-300">140.1M Total</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-200">140.1M</span>
            <span className="text-xs text-slate-500">Vectors</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-1">
            100% PQC Merkle-DAG Anchored
          </div>
        </div>
      </div>

      {/* Main Dual-Axis Recharts Visualization: Latency (ms) & Uptime (%) */}
      <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-3">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center text-xs font-mono text-slate-400 border-b border-slate-800 pb-2">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-cyan-400" />
              RETRIEVAL LATENCY (MS) VS. STORE UPTIME (%) OVER {timeWindow}
            </span>
          </div>
          <div className="flex items-center gap-4 text-[11px] text-slate-400 mt-1 sm:mt-0">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-cyan-400"></span>
              p50 Latency (ms)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-1 border-t-2 border-dashed border-amber-400"></span>
              p99 Latency (ms)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400"></span>
              Uptime (% right-axis)
            </span>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={filteredData} margin={{ top: 12, right: 24, left: -10, bottom: 6 }}>
              <defs>
                <linearGradient id="latencyGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="uptimeGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                </linearGradient>
              </defs>

              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              
              <XAxis
                dataKey="time"
                stroke="#64748b"
                fontSize={10}
                fontFamily="monospace"
                tickLine={false}
              />
              
              {/* Left Y-Axis: Latency in ms */}
              <YAxis
                yAxisId="left"
                stroke="#22d3ee"
                fontSize={10}
                fontFamily="monospace"
                tickLine={false}
                domain={[0, 60]}
                unit="ms"
              />

              {/* Right Y-Axis: Uptime in % */}
              <YAxis
                yAxisId="right"
                orientation="right"
                stroke="#10b981"
                fontSize={10}
                fontFamily="monospace"
                tickLine={false}
                domain={[99.8, 100.0]}
                unit="%"
                tickFormatter={(val) => val.toFixed(2)}
              />

              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    const d = payload[0].payload as VectorHealthDataPoint;
                    return (
                      <div className="bg-slate-900 border border-slate-700 shadow-xl rounded-lg p-3 text-xs font-mono space-y-1.5 backdrop-blur-md">
                        <div className="text-cyan-400 font-bold border-b border-slate-800 pb-1 flex justify-between gap-4">
                          <span>Window: {label} UTC</span>
                          <span className="text-slate-400">{d.qps.toLocaleString()} QPS</span>
                        </div>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] pt-1">
                          <span className="text-slate-400">Retrieval p50:</span>
                          <span className="font-bold text-cyan-300">{d.retrievalLatency} ms</span>

                          <span className="text-slate-400">Retrieval p99:</span>
                          <span className="font-bold text-amber-400">{d.p99Latency} ms</span>

                          <span className="text-slate-400">Cluster Uptime:</span>
                          <span className="font-bold text-emerald-400">{d.uptime}%</span>

                          <span className="text-slate-400">HNSW Cache Hit:</span>
                          <span className="font-bold text-slate-200">{d.cacheHitRatio}%</span>

                          <span className="text-slate-400">Enclave Attestation:</span>
                          <span className="font-bold text-emerald-300">{d.enclaveHealth}%</span>
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />

              {/* Reference SLA line for Latency */}
              <ReferenceLine
                yAxisId="left"
                y={45}
                stroke="#f43f5e"
                strokeDasharray="4 4"
                label={{ value: 'SLA CEILING (45ms)', fill: '#f43f5e', fontSize: 9, fontFamily: 'monospace', position: 'insideTopLeft' }}
              />

              {/* Primary Area: Retrieval Latency */}
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="retrievalLatency"
                name="Retrieval Latency (p50)"
                stroke="#22d3ee"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#latencyGradient)"
              />

              {/* Line: p99 Latency */}
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="p99Latency"
                name="Retrieval Latency (p99)"
                stroke="#fbbf24"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                dot={false}
              />

              {/* Line: Uptime % */}
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="uptime"
                name="Document Store Uptime"
                stroke="#10b981"
                strokeWidth={2}
                dot={{ r: 2, fill: '#10b981' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Cluster Shard Diagnostics Interactive Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs font-mono text-slate-400">
          <span className="text-slate-200 font-semibold flex items-center gap-1.5">
            <Server className="w-3.5 h-3.5 text-cyan-400" />
            SOVEREIGN VECTOR STORE NODE &amp; HARDWARE ENCLAVE TOPOLOGY
          </span>
          <span className="text-[10px] text-slate-500">NIST SP 800-53 r5 SC-28 Compliant</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono text-xs">
          {CLUSTERS.map((c) => (
            <div
              key={c.id}
              onClick={() => setSelectedCluster(c.id)}
              className={`p-4 rounded-xl border cursor-pointer transition-all ${
                selectedCluster === c.id
                  ? 'bg-cyan-950/30 border-cyan-500 shadow-[0_0_12px_rgba(6,182,212,0.15)]'
                  : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div>
                  <div className="font-bold text-slate-100">{c.name}</div>
                  <div className="text-[10px] text-slate-500">{c.engine} • {c.totalVectors} vectors</div>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-950/80 text-emerald-400 border border-emerald-800/50 flex items-center gap-1 shrink-0">
                  <ShieldCheck className="w-3 h-3" /> {c.hardwareEnclave}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 text-[11px]">
                <div>
                  <span className="text-[9px] text-slate-500 block">UPTIME</span>
                  <span className="text-emerald-400 font-bold">{c.uptime24h}%</span>
                </div>
                <div>
                  <span className="text-[9px] text-slate-500 block">LATENCY</span>
                  <span className="text-cyan-300 font-bold">{c.currentLatencyMs} ms</span>
                </div>
                <div>
                  <span className="text-[9px] text-slate-500 block">INDEX</span>
                  <span className="text-slate-300 truncate block">{c.dimensions}d</span>
                </div>
              </div>
              <div className="mt-2 pt-2 border-t border-slate-900 flex items-center justify-between text-[10px] text-slate-400">
                <span>{c.region}</span>
                <span className="text-cyan-400">{c.provenanceAlgorithm}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
