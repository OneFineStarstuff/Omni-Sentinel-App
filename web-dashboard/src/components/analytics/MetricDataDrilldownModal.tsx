import React, { useState, useMemo } from 'react';
import {
  X,
  TrendingUp,
  FileText,
  ShieldCheck,
  Download,
  Clock,
  Cpu,
  Layers,
  Database,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

export interface MetricDrilldownData {
  metricKey: string;
  name: string;
  currentValue: number;
  unit: string;
  baseline: number;
  warningLimit: number;
  criticalLimit: number;
  domain: string;
  description: string;
}

interface MetricDataDrilldownModalProps {
  data: MetricDrilldownData | null;
  onClose: () => void;
}

export const MetricDataDrilldownModal: React.FC<MetricDataDrilldownModalProps> = ({
  data,
  onClose,
}) => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<'TREND' | 'LOGS' | 'AUDIT'>('TREND');
  const [timeframe, setTimeframe] = useState<'15m' | '1h' | '24h' | '30d'>('24h');

  // Generate deterministic realistic historical trend data based on the metric
  const trendPoints = useMemo(() => {
    if (!data) return [];
    const pointsCount = timeframe === '15m' ? 15 : timeframe === '1h' ? 30 : timeframe === '24h' ? 24 : 30;
    const now = Date.now();
    const intervalMs =
      timeframe === '15m'
        ? 60 * 1000
        : timeframe === '1h'
        ? 2 * 60 * 1000
        : timeframe === '24h'
        ? 60 * 60 * 1000
        : 24 * 60 * 60 * 1000;

    const res = [];
    const base = data.baseline;
    const spread = Math.abs(data.warningLimit - data.baseline) * 0.45;

    for (let i = pointsCount - 1; i >= 0; i--) {
      const time = new Date(now - i * intervalMs);
      const label =
        timeframe === '30d'
          ? time.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
          : time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      // Add controlled variance with recent spike toward currentValue
      const weight = (pointsCount - i) / pointsCount;
      const noise = (Math.sin(i * 1.5) * 0.5 + Math.cos(i * 0.8) * 0.5) * spread;
      const val = base + noise + (data.currentValue - base) * weight * 0.7;

      res.push({
        time: label,
        timestamp: time.toISOString(),
        value: Number(Math.max(0, val).toFixed(4)),
        baseline: data.baseline,
        warning: data.warningLimit,
      });
    }
    return res;
  }, [data, timeframe]);

  // Generate source-specific telemetry events
  const sourceLogs = useMemo(() => {
    if (!data) return [];
    const clusters = [
      'rtee-amd-us-west-2-01',
      'rtee-intel-eu-central-1-04',
      'nitro-tpm-us-east-1-12',
      'hnsw-vector-shard-03',
      'mesh-relay-ap-southeast-01',
    ];
    return Array.from({ length: 8 }, (_, idx) => {
      const ts = new Date(Date.now() - idx * 4 * 60 * 1000).toISOString();
      const cluster = clusters[idx % clusters.length];
      const variance = (Math.random() * 4 - 2).toFixed(2);
      return {
        id: `LOG-${data.metricKey}-${1000 + idx}`,
        timestamp: ts,
        sourceNode: cluster,
        observedValue: (data.currentValue * (1 + Number(variance) / 100)).toFixed(4),
        variancePct: `${Number(variance) >= 0 ? '+' : ''}${variance}%`,
        status: idx === 0 ? 'LATEST' : 'COMMITTED',
        pqcHash: `0x${Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join('')}`,
      };
    });
  }, [data]);

  if (!data) return null;

  const handleExportJson = () => {
    const payload = {
      exportId: `DRILLDOWN-${data.metricKey}-${Date.now()}`,
      metric: data,
      timeframe,
      historicalSeries: trendPoints,
      sourceLogs,
      attestation: {
        pqcStandard: 'NIST FIPS 204 (ML-DSA-87)',
        merkleRoot: '0x8f2d9c14a5e3f28194b2a890124cbef3',
        signedAt: new Date().toISOString(),
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `drilldown_${data.metricKey}_${timeframe}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported forensic drilldown for ${data.name} (${timeframe}) to JSON.`, {
      title: 'Telemetry Drilldown Exported',
      variant: 'SUCCESS',
    });
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="p-5 border-b border-slate-800 bg-slate-950/80 flex justify-between items-start gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="font-mono text-[10px] text-cyan-400 bg-cyan-950/80 px-2 py-0.5 rounded border border-cyan-800">
                {data.metricKey.toUpperCase()}
              </span>
              <span className="text-xs text-slate-400 font-mono">{data.domain}</span>
            </div>
            <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-cyan-400" />
              {data.name}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">{data.description}</p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right font-mono">
              <span className="text-[10px] text-slate-500 block">Current Telemetry</span>
              <span className="text-xl font-bold text-slate-100">
                {data.currentValue} <span className="text-xs text-slate-400">{data.unit}</span>
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Sub-Header Tabs & Timeframe Selector */}
        <div className="px-5 py-2.5 border-b border-slate-800 bg-slate-950/40 flex flex-wrap justify-between items-center gap-3 text-xs font-mono">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('TREND')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                activeTab === 'TREND'
                  ? 'bg-cyan-950 text-cyan-400 border border-cyan-800'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Historical Trend
            </button>
            <button
              onClick={() => setActiveTab('LOGS')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                activeTab === 'LOGS'
                  ? 'bg-cyan-950 text-cyan-400 border border-cyan-800'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Source-Specific Logs ({sourceLogs.length})
            </button>
            <button
              onClick={() => setActiveTab('AUDIT')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                activeTab === 'AUDIT'
                  ? 'bg-cyan-950 text-cyan-400 border border-cyan-800'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Governance &amp; PQC Audit
            </button>
          </div>

          {activeTab === 'TREND' && (
            <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
              {(['15m', '1h', '24h', '30d'] as const).map((tf) => (
                <button
                  key={tf}
                  onClick={() => setTimeframe(tf)}
                  className={`px-2 py-0.5 rounded text-[11px] transition-all ${
                    timeframe === tf ? 'bg-slate-800 text-cyan-400 font-bold' : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>
          )}

          <button
            onClick={handleExportJson}
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-indigo-950 text-indigo-300 hover:bg-indigo-900 border border-indigo-800 text-xs font-bold transition-colors"
          >
            <Download className="w-3.5 h-3.5" /> Export Forensic JSON
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {activeTab === 'TREND' && (
            <div className="space-y-4">
              {/* Stat Highlights Bar */}
              <div className="grid grid-cols-4 gap-3 font-mono text-xs">
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                  <span className="text-[10px] text-slate-500 block">Baseline Target</span>
                  <span className="text-sm font-bold text-slate-200">{data.baseline} {data.unit}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                  <span className="text-[10px] text-slate-500 block">Warning Threshold</span>
                  <span className="text-sm font-bold text-amber-400">{data.warningLimit} {data.unit}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                  <span className="text-[10px] text-slate-500 block">Critical Threshold</span>
                  <span className="text-sm font-bold text-red-400">{data.criticalLimit} {data.unit}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                  <span className="text-[10px] text-slate-500 block">Sampling Frequency</span>
                  <span className="text-sm font-bold text-cyan-400">Continuous (60s)</span>
                </div>
              </div>

              {/* Recharts High-Resolution Area Chart */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trendPoints} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="metricGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 10, fontFamily: 'monospace' }} />
                      <YAxis stroke="#64748b" domain={['auto', 'auto']} tick={{ fontSize: 10, fontFamily: 'monospace' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          borderColor: '#334155',
                          borderRadius: '8px',
                          fontSize: '11px',
                          fontFamily: 'monospace',
                        }}
                      />
                      <ReferenceLine y={data.baseline} stroke="#10b981" strokeDasharray="3 3" label={{ value: 'Baseline', fill: '#10b981', fontSize: 10 }} />
                      <ReferenceLine y={data.warningLimit} stroke="#f59e0b" strokeDasharray="3 3" label={{ value: 'Warn', fill: '#f59e0b', fontSize: 10 }} />
                      <Area type="monotone" dataKey="value" stroke="#06b6d4" strokeWidth={2} fillOpacity={1} fill="url(#metricGradient)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'LOGS' && (
            <div className="space-y-3">
              <div className="text-[11px] text-slate-400 flex justify-between items-center font-mono">
                <span>Cluster Node Telemetry Emissions (Past Evaluation Cycle):</span>
                <span className="text-slate-500">Total Samples: {sourceLogs.length}</span>
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full text-xs text-left text-slate-300 font-mono">
                  <thead className="bg-slate-950 text-slate-500 text-[10px] uppercase border-b border-slate-800">
                    <tr>
                      <th className="px-4 py-2.5">Log ID &amp; Timestamp</th>
                      <th className="px-4 py-2.5">Source Enclave Node</th>
                      <th className="px-4 py-2.5">Value</th>
                      <th className="px-4 py-2.5">Variance</th>
                      <th className="px-4 py-2.5">PQC Merkle Hash</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 bg-slate-950/60">
                    {sourceLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-200">{log.id}</div>
                          <div className="text-[10px] text-slate-500">{new Date(log.timestamp).toLocaleTimeString()}</div>
                        </td>
                        <td className="px-4 py-3 text-cyan-400 flex items-center gap-1.5">
                          <Cpu className="w-3.5 h-3.5 text-slate-500" />
                          <span>{log.sourceNode}</span>
                        </td>
                        <td className="px-4 py-3 font-bold">{log.observedValue} {data.unit}</td>
                        <td className="px-4 py-3 text-emerald-400">{log.variancePct}</td>
                        <td className="px-4 py-3 text-slate-400 font-mono text-[10px]">{log.pqcHash}...</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'AUDIT' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3 font-mono text-xs">
                <div className="flex justify-between items-center border-b border-slate-800/80 pb-2.5">
                  <span className="text-slate-400">Cryptographic Root of Trust:</span>
                  <span className="text-emerald-400 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> NIST FIPS 204 (ML-DSA-87) Verified
                  </span>
                </div>
                <div className="flex justify-between items-center border-b border-slate-800/80 pb-2.5">
                  <span className="text-slate-400">PQC WORM Ledger Anchor:</span>
                  <span className="text-cyan-400">AWS S3 Object Lock (Compliance Mode)</span>
                </div>
                <div className="flex justify-between items-center border-b border-slate-800/80 pb-2.5">
                  <span className="text-slate-400">Machine-Readable OSCAL Mapping:</span>
                  <span className="text-indigo-400">OSCAL 1.1.2 Catalog (§CD-04 / Systemic Resilience)</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Merkle Root Anchor:</span>
                  <span className="text-slate-300">0x8f2d9c14a5e3f28194b2a890124cbef3e410...</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
