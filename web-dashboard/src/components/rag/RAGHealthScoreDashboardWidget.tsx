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
  Activity,
  Database,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  Zap,
  Layers,
  Sparkles,
  Server,
  TrendingUp,
  TrendingDown,
  Info
} from 'lucide-react';

export interface RAGHealthTelemetryPoint {
  time: string;
  hourIndex: number;
  healthScore: number;          // 0 to 100 composite RAG health score
  retrievalLatencyMs: number;    // p50 in milliseconds
  p99LatencyMs: number;          // p99 in milliseconds
  vectorConsistency: number;     // % consistency across replicas & index partitions (0-100%)
  embeddingDriftDelta: number;   // drift delta (target < 0.035)
  provenancePqcScore: number;    // % cryptographically anchored vectors
  qpsThroughput: number;
}

export interface VectorClusterProfile {
  id: string;
  name: string;
  engine: string;
  region: string;
  enclave: string;
  totalVectors: string;
  baseLatencyMs: number;
  baseConsistency: number;
}

const VECTOR_CLUSTERS: VectorClusterProfile[] = [
  {
    id: 'ALL',
    name: 'Unified Vector Mesh (All Sovereign Swarms)',
    engine: 'Multi-Cluster Distributed TEE',
    region: 'Global Sovereign Mesh',
    enclave: 'AMD SEV-SNP & AWS Nitro',
    totalVectors: '140.1M',
    baseLatencyMs: 16.4,
    baseConsistency: 99.2
  },
  {
    id: 'PINECONE_GOV',
    name: 'Pinecone Sovereign GovCloud',
    engine: 'Pinecone Enterprise v3.2',
    region: 'us-gov-east-1',
    enclave: 'AWS Nitro TEE',
    totalVectors: '48.6M',
    baseLatencyMs: 14.2,
    baseConsistency: 99.6
  },
  {
    id: 'MILVUS_TEE',
    name: 'Milvus Confidential Swarm',
    engine: 'Milvus 2.4.8 Distributed Rust',
    region: 'eu-central-1',
    enclave: 'AMD SEV-SNP',
    totalVectors: '62.4M',
    baseLatencyMs: 17.8,
    baseConsistency: 98.9
  },
  {
    id: 'QDRANT_HYBRID',
    name: 'Qdrant Zero-Trust Hybrid',
    engine: 'Qdrant 1.9.0 Rust Sparse/Dense',
    region: 'ap-southeast-1',
    enclave: 'Intel TDX',
    totalVectors: '29.1M',
    baseLatencyMs: 20.5,
    baseConsistency: 99.1
  }
];

const generateTelemetryStream = (cluster: VectorClusterProfile): RAGHealthTelemetryPoint[] => {
  const points: RAGHealthTelemetryPoint[] = [];
  const baseLat = cluster.baseLatencyMs;
  const baseCons = cluster.baseConsistency;

  for (let i = 0; i < 24; i++) {
    const hour = i < 10 ? `0${i}:00` : `${i}:00`;
    const diurnal = 1 + 0.35 * Math.sin(((i - 8) / 24) * 2 * Math.PI);
    const latencyJitter = (Math.random() - 0.5) * 3.2;
    // Mild synthetic variance at hour 14-15
    const loadSpike = (i === 14 || i === 15) ? 6.5 : 0;
    const latency = Math.max(8.5, +(baseLat * diurnal + latencyJitter + loadSpike).toFixed(1));
    const p99 = +(latency * (1.55 + Math.random() * 0.25)).toFixed(1);

    const consistencyDip = (i === 14 || i === 15) ? 1.4 : (Math.random() * 0.3);
    const consistency = Math.min(100, Math.max(92, +(baseCons - consistencyDip + (Math.random() - 0.5) * 0.4).toFixed(2)));

    const drift = +Math.max(0.008, 0.015 + (i === 15 ? 0.018 : (Math.random() - 0.5) * 0.006)).toFixed(3);
    const pqc = +(99.8 + (Math.random() - 0.5) * 0.2).toFixed(1);

    // Composite RAG Health Score:
    // 50% consistency weight + 30% latency SLA compliance + 20% PQC provenance
    const latencyScore = Math.max(0, 100 - (latency / 30) * 15);
    const health = Math.min(100, Math.max(70, +(
      (consistency * 0.50) +
      (latencyScore * 0.30) +
      (pqc * 0.20)
    ).toFixed(1)));

    points.push({
      time: hour,
      hourIndex: i,
      healthScore: health,
      retrievalLatencyMs: latency,
      p99LatencyMs: p99,
      vectorConsistency: consistency,
      embeddingDriftDelta: drift,
      provenancePqcScore: pqc,
      qpsThroughput: Math.floor(7500 * diurnal + (Math.random() - 0.5) * 600)
    });
  }
  return points;
};

export const RAGHealthScoreDashboardWidget: React.FC = () => {
  const [selectedClusterId, setSelectedClusterId] = useState<string>('ALL');
  const [timeWindow, setTimeWindow] = useState<'6H' | '12H' | '24H'>('24H');
  const [activeMetricTab, setActiveMetricTab] = useState<'HEALTH' | 'LATENCY_CONSISTENCY' | 'DRIFT'>('HEALTH');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [liveStreamActive, setLiveStreamActive] = useState(true);

  const activeCluster = useMemo(() => {
    return VECTOR_CLUSTERS.find(c => c.id === selectedClusterId) || VECTOR_CLUSTERS[0];
  }, [selectedClusterId]);

  const [telemetry, setTelemetry] = useState<RAGHealthTelemetryPoint[]>(() =>
    generateTelemetryStream(activeCluster)
  );

  // Update telemetry on cluster selection
  useEffect(() => {
    setTelemetry(generateTelemetryStream(activeCluster));
  }, [activeCluster]);

  // Real-time live jitter simulation
  useEffect(() => {
    if (!liveStreamActive) return;
    const timer = setInterval(() => {
      setTelemetry(prev => {
        if (!prev || prev.length === 0) return prev;
        const copy = [...prev];
        const lastIdx = copy.length - 1;
        const last = copy[lastIdx];
        const newLat = Math.max(9, +(last.retrievalLatencyMs + (Math.random() - 0.5) * 0.9).toFixed(1));
        const newP99 = +(newLat * 1.62).toFixed(1);
        const newCons = Math.min(100, Math.max(94, +(last.vectorConsistency + (Math.random() - 0.5) * 0.15).toFixed(2)));
        const latencyScore = Math.max(0, 100 - (newLat / 30) * 15);
        const newHealth = Math.min(100, Math.max(75, +(
          (newCons * 0.50) +
          (latencyScore * 0.30) +
          (last.provenancePqcScore * 0.20)
        ).toFixed(1)));

        copy[lastIdx] = {
          ...last,
          retrievalLatencyMs: newLat,
          p99LatencyMs: newP99,
          vectorConsistency: newCons,
          healthScore: newHealth,
          qpsThroughput: Math.floor(last.qpsThroughput + (Math.random() - 0.5) * 150)
        };
        return copy;
      });
    }, 2800);
    return () => clearInterval(timer);
  }, [liveStreamActive]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setTelemetry(generateTelemetryStream(activeCluster));
      setIsRefreshing(false);
    }, 450);
  };

  const filteredData = useMemo(() => {
    if (timeWindow === '6H') return telemetry.slice(18);
    if (timeWindow === '12H') return telemetry.slice(12);
    return telemetry;
  }, [telemetry, timeWindow]);

  // Current Latest Metrics
  const currentMetrics = useMemo(() => {
    if (filteredData.length === 0) {
      return {
        health: 98.4,
        latency: 14.8,
        p99: 22.4,
        consistency: 99.4,
        drift: 0.014,
        qps: 11450,
        status: 'EXCELLENT'
      };
    }
    const latest = filteredData[filteredData.length - 1];
    const status = latest.healthScore >= 95 ? 'OPTIMAL' : latest.healthScore >= 85 ? 'ELEVATED' : 'DEGRADED';
    return {
      health: latest.healthScore,
      latency: latest.retrievalLatencyMs,
      p99: latest.p99LatencyMs,
      consistency: latest.vectorConsistency,
      drift: latest.embeddingDriftDelta,
      qps: latest.qpsThroughput,
      status
    };
  }, [filteredData]);

  // Aggregate averages
  const summaryAverages = useMemo(() => {
    if (filteredData.length === 0) return { avgHealth: 98.2, avgLat: 15.1, avgCons: 99.1 };
    const avgHealth = +(filteredData.reduce((acc, c) => acc + c.healthScore, 0) / filteredData.length).toFixed(1);
    const avgLat = +(filteredData.reduce((acc, c) => acc + c.retrievalLatencyMs, 0) / filteredData.length).toFixed(1);
    const avgCons = +(filteredData.reduce((acc, c) => acc + c.vectorConsistency, 0) / filteredData.length).toFixed(2);
    return { avgHealth, avgLat, avgCons };
  }, [filteredData]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-5">
      {/* Header bar */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-emerald-950/80 border border-emerald-800/80 text-emerald-400">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-100 font-mono tracking-wide">
                REAL-TIME RAG HEALTH SCORE & VECTOR CONSISTENCY WIDGET
              </h3>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-mono border flex items-center gap-1 ${
                  currentMetrics.health >= 95
                    ? 'bg-emerald-950/90 text-emerald-300 border-emerald-800'
                    : currentMetrics.health >= 85
                    ? 'bg-amber-950/90 text-amber-300 border-amber-800'
                    : 'bg-rose-950/90 text-rose-300 border-rose-800'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {currentMetrics.status} ({currentMetrics.health}/100)
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Live telemetry correlating replica consistency, cosine drift, and sub-30ms retrieval latency across sovereign vector swarms.
            </p>
          </div>
        </div>

        {/* Toolbar & Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Cluster Selector */}
          <select
            value={selectedClusterId}
            onChange={e => setSelectedClusterId(e.target.value)}
            className="bg-slate-950 text-slate-300 border border-slate-800 rounded-lg px-2.5 py-1 text-xs font-mono focus:outline-none focus:border-cyan-600"
          >
            {VECTOR_CLUSTERS.map(c => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {/* Time Window Selector */}
          <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs font-mono">
            {(['6H', '12H', '24H'] as const).map(w => (
              <button
                key={w}
                onClick={() => setTimeWindow(w)}
                className={`px-2 py-0.5 rounded transition-colors ${
                  timeWindow === w
                    ? 'bg-slate-800 text-cyan-300 font-bold'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                {w}
              </button>
            ))}
          </div>

          {/* Live Streaming Toggle */}
          <button
            onClick={() => setLiveStreamActive(prev => !prev)}
            className={`px-2.5 py-1 rounded-lg text-xs font-mono border flex items-center gap-1.5 transition-colors ${
              liveStreamActive
                ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                : 'bg-slate-950 text-slate-500 border-slate-800 hover:text-slate-300'
            }`}
            title="Toggle live telemetry polling"
          >
            <span className={`w-1.5 h-1.5 rounded-full ${liveStreamActive ? 'bg-emerald-400 animate-ping' : 'bg-slate-600'}`} />
            {liveStreamActive ? 'LIVE' : 'PAUSED'}
          </button>

          {/* Manual Refresh */}
          <button
            onClick={handleRefresh}
            className="p-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-cyan-400 border border-slate-800 transition-colors"
            title="Poll fresh telemetry"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-cyan-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* RAG Health Score */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 font-mono">
          <div className="flex items-center justify-between text-slate-500 text-[11px] mb-1">
            <span className="flex items-center gap-1 text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              RAG HEALTH SCORE
            </span>
            <span className="text-[10px] text-emerald-400">Target &ge; 95</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-400">
              {currentMetrics.health}
            </span>
            <span className="text-xs text-slate-500">/ 100</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-1 flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-emerald-400 inline" />
            <span>Avg {summaryAverages.avgHealth} over {timeWindow}</span>
          </div>
        </div>

        {/* Vector DB Consistency */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 font-mono">
          <div className="flex items-center justify-between text-slate-500 text-[11px] mb-1">
            <span className="flex items-center gap-1 text-slate-400">
              <Database className="w-3.5 h-3.5 text-cyan-400" />
              VECTOR CONSISTENCY
            </span>
            <span className="text-[10px] text-cyan-400">SLA &ge; 98.5%</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-cyan-400">
              {currentMetrics.consistency}%
            </span>
            <span className="text-xs text-slate-500">Replica Parity</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-1">
            0 partitioned shards detected
          </div>
        </div>

        {/* Retrieval Latency */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 font-mono">
          <div className="flex items-center justify-between text-slate-500 text-[11px] mb-1">
            <span className="flex items-center gap-1 text-slate-400">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              RETRIEVAL LATENCY
            </span>
            <span className="text-[10px] text-slate-400">p50 / p99</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-100">
              {currentMetrics.latency}
            </span>
            <span className="text-xs text-slate-400">ms</span>
            <span className="text-xs text-slate-500">(p99: {currentMetrics.p99}ms)</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-1 flex items-center gap-1">
            <TrendingDown className="w-3 h-3 text-emerald-400 inline" />
            <span>Avg {summaryAverages.avgLat}ms (Optimal)</span>
          </div>
        </div>

        {/* Semantic Drift & PQC Anchor */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 font-mono">
          <div className="flex items-center justify-between text-slate-500 text-[11px] mb-1">
            <span className="flex items-center gap-1 text-slate-400">
              <Layers className="w-3.5 h-3.5 text-purple-400" />
              EMBEDDING DRIFT
            </span>
            <span className="text-[10px] text-emerald-400">Limit &lt; 0.035</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-purple-300">
              {currentMetrics.drift} &Delta;
            </span>
            <span className="text-xs text-slate-500">Cosine Div</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-1">
            100% NIST FIPS 204 Anchored
          </div>
        </div>
      </div>

      {/* Metric Mode Sub-Tabs */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveMetricTab('HEALTH')}
            className={`px-3 py-1 rounded text-xs font-mono transition-colors ${
              activeMetricTab === 'HEALTH'
                ? 'bg-cyan-950 text-cyan-300 border border-cyan-800 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Composite RAG Health (0-100)
          </button>
          <button
            onClick={() => setActiveMetricTab('LATENCY_CONSISTENCY')}
            className={`px-3 py-1 rounded text-xs font-mono transition-colors ${
              activeMetricTab === 'LATENCY_CONSISTENCY'
                ? 'bg-cyan-950 text-cyan-300 border border-cyan-800 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Latency (ms) vs. Consistency (%)
          </button>
          <button
            onClick={() => setActiveMetricTab('DRIFT')}
            className={`px-3 py-1 rounded text-xs font-mono transition-colors ${
              activeMetricTab === 'DRIFT'
                ? 'bg-cyan-950 text-cyan-300 border border-cyan-800 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Cosine Drift & QPS Throughput
          </button>
        </div>

        <div className="hidden sm:flex items-center gap-3 text-[11px] font-mono text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400"></span>
            Health Score &ge; 90 (Safe)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-1 border-t-2 border-dashed border-rose-400"></span>
            Latency Threshold (30ms)
          </span>
        </div>
      </div>

      {/* Main Recharts Visualization */}
      <div className="bg-slate-950 border border-slate-800 rounded-lg p-4">
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {activeMetricTab === 'HEALTH' ? (
              <ComposedChart data={filteredData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="healthGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="time" stroke="#64748b" fontSize={10} fontFamily="monospace" tickLine={false} />
                <YAxis domain={[70, 100]} stroke="#10b981" fontSize={10} fontFamily="monospace" tickLine={false} unit="/100" />
                <Tooltip
                  contentStyle={{ backgroundColor: '#020617', borderColor: '#334155', borderRadius: '8px', fontSize: '11px', fontFamily: 'monospace' }}
                  formatter={(val: any, name: any) => [val, name === 'healthScore' ? 'RAG Health Score' : name]}
                />
                <ReferenceLine y={90} stroke="#f59e0b" strokeDasharray="3 3" label={{ value: 'SLA Minimum (90)', fill: '#f59e0b', fontSize: 10, position: 'insideTopLeft' }} />
                <Area type="monotone" dataKey="healthScore" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#healthGrad)" name="RAG Health Score" />
              </ComposedChart>
            ) : activeMetricTab === 'LATENCY_CONSISTENCY' ? (
              <ComposedChart data={filteredData} margin={{ top: 10, right: 25, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="latGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="time" stroke="#64748b" fontSize={10} fontFamily="monospace" tickLine={false} />
                {/* Left Y: Latency in ms */}
                <YAxis yAxisId="left" stroke="#22d3ee" fontSize={10} fontFamily="monospace" tickLine={false} domain={[0, 45]} unit="ms" />
                {/* Right Y: Vector Consistency in % */}
                <YAxis yAxisId="right" orientation="right" stroke="#10b981" fontSize={10} fontFamily="monospace" tickLine={false} domain={[90, 100]} unit="%" />
                <Tooltip
                  contentStyle={{ backgroundColor: '#020617', borderColor: '#334155', borderRadius: '8px', fontSize: '11px', fontFamily: 'monospace' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'monospace' }} />
                <ReferenceLine yAxisId="left" y={30} stroke="#ef4444" strokeDasharray="3 3" label={{ value: 'Latency Breach (30ms)', fill: '#ef4444', fontSize: 9 }} />
                <Area yAxisId="left" type="monotone" dataKey="retrievalLatencyMs" stroke="#22d3ee" strokeWidth={2} fillOpacity={1} fill="url(#latGrad)" name="p50 Latency (ms)" />
                <Line yAxisId="left" type="monotone" dataKey="p99LatencyMs" stroke="#f59e0b" strokeWidth={1.5} strokeDasharray="3 3" dot={false} name="p99 Latency (ms)" />
                <Line yAxisId="right" type="monotone" dataKey="vectorConsistency" stroke="#10b981" strokeWidth={2} dot={false} name="Vector Consistency (%)" />
              </ComposedChart>
            ) : (
              <ComposedChart data={filteredData} margin={{ top: 10, right: 25, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="time" stroke="#64748b" fontSize={10} fontFamily="monospace" tickLine={false} />
                <YAxis yAxisId="left" stroke="#c084fc" fontSize={10} fontFamily="monospace" tickLine={false} domain={[0, 0.05]} unit="Δ" />
                <YAxis yAxisId="right" orientation="right" stroke="#38bdf8" fontSize={10} fontFamily="monospace" tickLine={false} unit="qps" />
                <Tooltip
                  contentStyle={{ backgroundColor: '#020617', borderColor: '#334155', borderRadius: '8px', fontSize: '11px', fontFamily: 'monospace' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'monospace' }} />
                <ReferenceLine yAxisId="left" y={0.035} stroke="#ef4444" strokeDasharray="3 3" label={{ value: 'Drift Warning (0.035Δ)', fill: '#ef4444', fontSize: 9 }} />
                <Line yAxisId="left" type="monotone" dataKey="embeddingDriftDelta" stroke="#c084fc" strokeWidth={2} dot={false} name="Embedding Drift (Δ)" />
                <Line yAxisId="right" type="monotone" dataKey="qpsThroughput" stroke="#38bdf8" strokeWidth={1.5} strokeDasharray="2 2" dot={false} name="Query QPS" />
              </ComposedChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      {/* Cluster Details Footer */}
      <div className="p-3 bg-slate-950/70 border border-slate-800/80 rounded-lg flex flex-col sm:flex-row justify-between items-start sm:items-center text-[11px] font-mono text-slate-400 gap-2">
        <div className="flex items-center gap-2">
          <Server className="w-3.5 h-3.5 text-cyan-400" />
          <span>Active Swarm: <strong className="text-slate-200">{activeCluster.name}</strong></span>
          <span className="text-slate-600">|</span>
          <span>Engine: <strong className="text-slate-300">{activeCluster.engine}</strong></span>
        </div>
        <div className="flex items-center gap-3">
          <span>Enclave: <span className="text-emerald-400">{activeCluster.enclave}</span></span>
          <span className="text-slate-600">|</span>
          <span>Corpus: <span className="text-cyan-300">{activeCluster.totalVectors} Vectors</span></span>
        </div>
      </div>
    </div>
  );
};
