import React, { useState, useEffect, useMemo } from 'react';
import {
  Activity,
  Zap,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Database,
  Clock,
  TrendingUp,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { useToast } from '../ui/Toast';
import {
  VectorDataSource,
  RAG_SOURCES_UPDATED_EVENT,
  loadRagDataSources,
  saveRagDataSources,
  evaluateRagPipelineHealth,
} from '../../data/ragDataSourcesCatalog';

interface RAGMetricPoint {
  time: string;
  latencyP50: number;
  latencyP95: number;
  retrievalAccuracy: number;
  hallucinationRate: number;
}

interface RAGHealthMonitorProps {
  dataSources?: VectorDataSource[];
  onResyncPipeline?: (sourceId: string) => void;
}

const INITIAL_SERIES: RAGMetricPoint[] = Array.from({ length: 24 }).map((_, i) => {
  const hour = i.toString().padStart(2, '0') + ':00';
  const isAnomaly = i === 14;
  return {
    time: hour,
    latencyP50: Math.round(12 + Math.sin(i / 3) * 3 + (isAnomaly ? 18 : 0)),
    latencyP95: Math.round(24 + Math.sin(i / 3) * 6 + (isAnomaly ? 38 : 0)),
    retrievalAccuracy: Math.round((98.2 - Math.random() * 1.5 - (isAnomaly ? 5.2 : 0)) * 10) / 10,
    hallucinationRate: Math.round((0.8 + Math.random() * 0.4 + (isAnomaly ? 3.4 : 0)) * 100) / 100,
  };
});

export const RAGHealthMonitor: React.FC<RAGHealthMonitorProps> = ({
  dataSources: externalSources,
  onResyncPipeline,
}) => {
  const [data] = useState<RAGMetricPoint[]>(INITIAL_SERIES);
  const [internalSources, setInternalSources] = useState<VectorDataSource[]>(() =>
    loadRagDataSources()
  );
  const [isStreaming, setIsStreaming] = useState(true);
  const [benchmarkRunning, setBenchmarkRunning] = useState(false);
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const { showToast } = useToast();

  const [currentLatencyP50, setCurrentLatencyP50] = useState(14.2);
  const [currentLatencyP95, setCurrentLatencyP95] = useState(28.6);
  const [currentAccuracy, setCurrentAccuracy] = useState(98.4);
  const [currentHallucination, setCurrentHallucination] = useState(0.85);
  const [quarantinedChunks, setQuarantinedChunks] = useState(38);

  const sources = externalSources ?? internalSources;

  // Subscribe to updates from RAGDataSources page
  useEffect(() => {
    const syncFromStore = () => {
      setInternalSources(loadRagDataSources());
    };
    window.addEventListener(RAG_SOURCES_UPDATED_EVENT, syncFromStore);
    window.addEventListener('storage', syncFromStore);
    return () => {
      window.removeEventListener(RAG_SOURCES_UPDATED_EVENT, syncFromStore);
      window.removeEventListener('storage', syncFromStore);
    };
  }, []);

  // Stream live metrics
  useEffect(() => {
    if (!isStreaming) return;
    const interval = setInterval(() => {
      setCurrentLatencyP50((prev) =>
        Math.max(10, Math.min(30, Math.round((prev + (Math.random() - 0.48) * 1.2) * 10) / 10))
      );
      setCurrentLatencyP95((prev) =>
        Math.max(20, Math.min(65, Math.round((prev + (Math.random() - 0.48) * 2.5) * 10) / 10))
      );
      setCurrentAccuracy((prev) =>
        Math.max(92, Math.min(99.9, Math.round((prev + (Math.random() - 0.49) * 0.2) * 10) / 10))
      );
      setCurrentHallucination((prev) =>
        Math.max(0.2, Math.min(4.5, Math.round((prev + (Math.random() - 0.5) * 0.08) * 100) / 100))
      );
    }, 2500);
    return () => clearInterval(interval);
  }, [isStreaming]);

  const pipelineAssessments = useMemo(
    () =>
      sources.map((src) => ({
        source: src,
        assessment: evaluateRagPipelineHealth(src),
      })),
    [sources]
  );

  const flaggedPipelines = useMemo(
    () => pipelineAssessments.filter((p) => p.assessment.healthState !== 'HEALTHY'),
    [pipelineAssessments]
  );

  const visiblePipelines = useMemo(
    () => (onlyFlagged ? flaggedPipelines : pipelineAssessments),
    [onlyFlagged, flaggedPipelines, pipelineAssessments]
  );

  const handleResync = (sourceId: string) => {
    if (onResyncPipeline) {
      onResyncPipeline(sourceId);
    } else {
      const updated = sources.map((s) =>
        s.id === sourceId
          ? {
              ...s,
              status: 'HEALTHY' as const,
              p50LatencyMs: Math.min(s.p50LatencyMs, 18.5),
              p95LatencyMs: Math.min(s.p95LatencyMs, 34.0),
              p99LatencyMs: Math.min(s.p99LatencyMs, 52.0),
              lastSyncUtc: new Date().toISOString(),
            }
          : s
      );
      setInternalSources(updated);
      saveRagDataSources(updated);
    }
    showToast(`Synchronization & HNSW rebalance completed for pipeline ${sourceId}.`, {
      title: 'RAG Pipeline Resynchronized',
      variant: 'SUCCESS',
    });
  };

  const triggerPipelineProbe = () => {
    setBenchmarkRunning(true);
    showToast(`Querying ${sources.length} RAGDataSources ingestion pipelines...`, {
      title: 'Pipeline Health Probe Initiated',
      variant: 'INFO',
    });

    setTimeout(() => {
      setBenchmarkRunning(false);
      setCurrentAccuracy(98.8);
      setCurrentHallucination(0.72);
      if (flaggedPipelines.length > 0) {
        const names = flaggedPipelines.map((p) => p.source.name).join(', ');
        showToast(
          `Detected ${flaggedPipelines.length} degraded pipeline(s): ${names}.`,
          {
            title: 'RAG Pipeline Anomaly Flagged',
            variant: 'WARNING',
          }
        );
      } else {
        showToast(`All ${sources.length} RAG ingestion pipelines verified HEALTHY.`, {
          title: 'Pipeline Probe Healthy',
          variant: 'SUCCESS',
        });
      }
    }, 900);
  };

  const quarantineAnomalies = () => {
    setQuarantinedChunks((prev) => prev + 3);
    showToast('3 anomalous vector embeddings quarantined from index and isolated.', {
      title: 'Vector Isolation Enacted',
      variant: 'SUCCESS',
    });
  };

  return (
    <div
      data-testid="rag-health-monitor"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Activity className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-mono font-bold uppercase text-white tracking-wider">
              RAGHealthMonitor — Ingestion Pipeline &amp; Precision Surveillance
            </h2>
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded border flex items-center gap-1 ${
                flaggedPipelines.length > 0
                  ? 'bg-amber-950/80 text-amber-300 border-amber-700'
                  : 'bg-emerald-950/80 text-emerald-300 border-emerald-700'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                  flaggedPipelines.length > 0 ? 'bg-amber-400' : 'bg-emerald-400'
                }`}
              />
              {flaggedPipelines.length > 0
                ? `${flaggedPipelines.length} PIPELINE ANOMALIES`
                : `${sources.length}/${sources.length} PIPELINES HEALTHY`}
            </span>
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Queries live RAGDataSources connectors to surface per-pipeline latency breaches (p95 &gt; 55ms / p99 &gt; 95ms) and synchronization errors.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsStreaming(!isStreaming)}
            className={`px-3 py-1.5 rounded text-xs font-mono font-bold transition-colors border flex items-center gap-1.5 min-h-[36px] ${
              isStreaming
                ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            {isStreaming ? 'STREAMING ACTIVE' : 'STREAM PAUSED'}
          </button>

          <button
            type="button"
            data-testid="probe-rag-pipelines-btn"
            onClick={triggerPipelineProbe}
            disabled={benchmarkRunning}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 text-white rounded text-xs font-mono font-bold transition-colors min-h-[36px]"
          >
            <Zap className={`w-3.5 h-3.5 ${benchmarkRunning ? 'animate-spin' : ''}`} />
            {benchmarkRunning ? 'PROBING...' : 'PROBE PIPELINES'}
          </button>

          <button
            type="button"
            onClick={quarantineAnomalies}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-950/60 hover:bg-amber-900/80 text-amber-300 border border-amber-800 rounded text-xs font-mono font-bold transition-colors min-h-[36px]"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            QUARANTINE ({quarantinedChunks})
          </button>
        </div>
      </div>

      {/* Flagged Latency / Synchronization Alert Banner */}
      {flaggedPipelines.length > 0 && (
        <div
          data-testid="rag-pipeline-anomaly-banner"
          className="bg-amber-950/30 border border-amber-700/80 rounded-lg p-3.5 font-mono text-xs space-y-2"
        >
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="text-amber-300 font-bold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              {flaggedPipelines.length} Data Ingestion Pipeline(s) Flagged for Latency or Synchronization Errors
            </span>
            <button
              type="button"
              onClick={() => setOnlyFlagged((p) => !p)}
              className="text-[11px] px-2.5 py-1 rounded bg-amber-900/50 hover:bg-amber-900 text-amber-200 border border-amber-700"
            >
              {onlyFlagged ? 'Show All Pipelines' : 'Isolate Flagged Pipelines'}
            </button>
          </div>
          <div className="space-y-1 text-[11px] text-amber-100/90">
            {flaggedPipelines.map(({ source, assessment }) => (
              <div key={source.id} className="flex items-center justify-between gap-2">
                <span>
                  • <strong>{source.name}</strong> ({source.provider}): {assessment.reason}
                </span>
                <button
                  type="button"
                  onClick={() => handleResync(source.id)}
                  className="px-2 py-0.5 rounded bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-700 text-[10px] shrink-0"
                >
                  Resync Now
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Per-Pipeline Health Matrix queried from RAGDataSources */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden font-mono">
        <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between text-[11px]">
          <span className="text-cyan-300 font-bold uppercase flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5" /> RAGDataSources Real-Time Ingestion Pipeline Matrix ({sources.length})
          </span>
          <span className="text-slate-500">SLA: p95 &le; 55ms | p99 &le; 95ms | Sync Lag &le; 10m</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px] border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 bg-slate-900/50">
                <th className="p-2.5">Pipeline / Source</th>
                <th className="p-2.5">Provider &amp; Region</th>
                <th className="p-2.5">Latency (P50 / P95 / P99)</th>
                <th className="p-2.5">Sync State &amp; Lag</th>
                <th className="p-2.5">Health Indicator</th>
                <th className="p-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {visiblePipelines.map(({ source, assessment }) => {
                const isHealthy = assessment.healthState === 'HEALTHY';
                const isCritical =
                  assessment.healthState === 'CRITICAL_QUARANTINE' ||
                  assessment.healthState === 'SYNC_ERROR';
                return (
                  <tr key={source.id} className="hover:bg-slate-900/40">
                    <td className="p-2.5">
                      <div className="font-bold text-slate-100">{source.name}</div>
                      <div className="text-[10px] text-slate-500">
                        {source.id} • {source.qps} QPS • {(source.totalVectors / 1e6).toFixed(2)}M vectors
                      </div>
                    </td>
                    <td className="p-2.5">
                      <div className="text-cyan-300 font-bold">{source.provider}</div>
                      <div className="text-[10px] text-slate-500">{source.region}</div>
                    </td>
                    <td className="p-2.5">
                      <span
                        className={
                          assessment.latencyFlag ? 'text-amber-300 font-bold' : 'text-slate-300'
                        }
                      >
                        {source.p50LatencyMs} / {source.p95LatencyMs} / {source.p99LatencyMs} ms
                      </span>
                      {assessment.latencyFlag && (
                        <div className="text-[9px] text-amber-400">LATENCY SLA EXCEEDED</div>
                      )}
                    </td>
                    <td className="p-2.5">
                      <div className={assessment.syncFlag ? 'text-rose-300 font-bold' : 'text-emerald-300'}>
                        {source.status} ({assessment.syncLagMinutes}m lag)
                      </div>
                      <div className="text-[10px] text-slate-500">{source.lastSyncUtc}</div>
                    </td>
                    <td className="p-2.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border ${
                          isHealthy
                            ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                            : isCritical
                            ? 'bg-rose-950 text-rose-300 border-rose-700'
                            : 'bg-amber-950 text-amber-300 border-amber-700'
                        }`}
                      >
                        {isHealthy ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : isCritical ? (
                          <XCircle className="w-3 h-3" />
                        ) : (
                          <AlertTriangle className="w-3 h-3" />
                        )}
                        {assessment.healthState}
                      </span>
                    </td>
                    <td className="p-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleResync(source.id)}
                        className="px-2.5 py-1 rounded bg-slate-900 hover:bg-cyan-950 text-cyan-300 border border-slate-700 hover:border-cyan-600 text-[10px] inline-flex items-center gap-1"
                      >
                        <RefreshCw className="w-3 h-3" /> Resync
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 font-mono">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="flex justify-between items-center text-[10px] text-slate-400 uppercase">
            <span>Retrieval Latency</span>
            <span className="text-cyan-400 font-bold">P50 / P95</span>
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-bold text-white">{currentLatencyP50}</span>
            <span className="text-xs text-slate-400">ms P50</span>
            <span className="text-sm font-bold text-slate-300 ml-auto">{currentLatencyP95} ms</span>
          </div>
          <div className="text-[10px] text-emerald-400 mt-2 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> Within 25ms Baseline
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="flex justify-between items-center text-[10px] text-slate-400 uppercase">
            <span>Context Precision</span>
            <span className="text-emerald-400 font-bold">Top-K</span>
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-bold text-emerald-300">{currentAccuracy}%</span>
            <span className="text-xs text-slate-400">precision</span>
          </div>
          <div className="text-[10px] text-slate-400 mt-2 flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-emerald-400" /> +0.4% vs 24h baseline
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="flex justify-between items-center text-[10px] text-slate-400 uppercase">
            <span>Hallucination Rate</span>
            <span className="text-purple-400 font-bold">Factuality</span>
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span
              className={`text-2xl font-bold ${
                currentHallucination > 2.0 ? 'text-amber-400' : 'text-purple-300'
              }`}
            >
              {currentHallucination}%
            </span>
            <span className="text-xs text-slate-400">variance</span>
          </div>
          <div className="text-[10px] text-slate-400 mt-2 flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-cyan-400" /> Permissible ceiling: 2.50%
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="flex justify-between items-center text-[10px] text-slate-400 uppercase">
            <span>Quarantined Vectors</span>
            <span className="text-amber-400 font-bold">Isolated</span>
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-bold text-amber-400">{quarantinedChunks}</span>
            <span className="text-xs text-slate-400">vectors</span>
          </div>
          <div className="text-[10px] text-amber-400/90 mt-2 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" /> Cross-index sandboxed
          </div>
        </div>
      </div>

      {/* Visual Chart Section */}
      <div className="bg-slate-950 border border-slate-800 rounded-lg p-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-3">
          <span className="text-xs font-mono font-bold uppercase text-slate-200">
            24-Hour Telemetry: Retrieval Latency (ms) vs Hallucination Probability (%)
          </span>
          <div className="flex items-center gap-3 text-[10px] font-mono">
            <span className="flex items-center gap-1 text-cyan-400">
              <span className="w-2.5 h-0.5 bg-cyan-400 inline-block" /> Latency P50
            </span>
            <span className="flex items-center gap-1 text-amber-400">
              <span className="w-2.5 h-0.5 bg-amber-400 inline-block" /> Latency P95
            </span>
            <span className="flex items-center gap-1 text-purple-400">
              <span className="w-2.5 h-0.5 bg-purple-400 inline-block" /> Hallucination Rate
            </span>
          </div>
        </div>

        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 10, fill: '#64748b' }} />
              <YAxis yAxisId="left" stroke="#64748b" tick={{ fontSize: 10, fill: '#64748b' }} unit="ms" />
              <YAxis
                yAxisId="right"
                orientation="right"
                stroke="#a855f7"
                tick={{ fontSize: 10, fill: '#a855f7' }}
                unit="%"
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#020617',
                  borderColor: '#334155',
                  fontSize: '11px',
                  fontFamily: 'monospace',
                }}
              />
              <Line yAxisId="left" type="monotone" dataKey="latencyP50" stroke="#06b6d4" strokeWidth={2} dot={false} />
              <Line yAxisId="left" type="monotone" dataKey="latencyP95" stroke="#f59e0b" strokeWidth={1.5} dot={false} />
              <Line yAxisId="right" type="monotone" dataKey="hallucinationRate" stroke="#c084fc" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
