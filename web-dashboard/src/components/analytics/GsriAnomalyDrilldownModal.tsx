import React, { useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TelemetryAnomalyRecord } from '../../utils/complianceTelemetryCsvExporter';
import { StatusBadge } from '../ui/StatusBadge';

export interface GsriAnomalyDrilldownModalProps {
  anomaly: TelemetryAnomalyRecord | null;
  onClose: () => void;
  onAcknowledge?: (id: string) => void;
  onIsolateCluster?: (cluster: string) => void;
}

export const GsriAnomalyDrilldownModal: React.FC<GsriAnomalyDrilldownModalProps> = ({
  anomaly,
  onClose,
  onAcknowledge,
  onIsolateCluster,
}) => {
  useEffect(() => {
    if (!anomaly) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [anomaly, onClose]);

  const vectorBreakdown = useMemo(() => {
    if (!anomaly) return [];
    const severityBoost =
      anomaly.severity === 'CRITICAL'
        ? 0.28
        : anomaly.severity === 'HIGH'
        ? 0.16
        : anomaly.severity === 'WARNING'
        ? 0.08
        : 0;
    const hashSeed = anomaly.id.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
    const j = (n: number) => ((Math.sin(hashSeed + n) + 1) * 0.5) * 0.24;

    return [
      { vector: 'Drift Velocity', score: Number(Math.min(0.99, 0.34 + severityBoost + j(1)).toFixed(2)) },
      { vector: 'Delegation Burst', score: Number(Math.min(0.99, 0.28 + severityBoost + j(2)).toFixed(2)) },
      { vector: 'Prompt Entropy', score: Number(Math.min(0.99, 0.42 + severityBoost * 0.8 + j(3)).toFixed(2)) },
      { vector: 'Contagion C-SRI', score: Number(Math.min(0.99, 0.25 + severityBoost + j(4)).toFixed(2)) },
      { vector: 'Nonce Replay', score: Number(Math.min(0.99, 0.18 + severityBoost * 0.9 + j(5)).toFixed(2)) },
      { vector: 'TEE Quote Lag', score: Number(Math.min(0.99, 0.14 + severityBoost * 0.7 + j(6)).toFixed(2)) },
    ];
  }, [anomaly]);

  if (!anomaly) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="G-SRI Anomaly Drilldown"
      data-testid="gsri-anomaly-drilldown-modal"
    >
      <div
        className="bg-slate-900 border border-slate-700 rounded-2xl max-w-2xl w-full p-6 shadow-2xl font-mono text-xs space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {anomaly.severity === 'CRITICAL' ? (
                <AlertTriangle className="w-5 h-5 text-rose-400" />
              ) : (
                <ShieldAlert className="w-5 h-5 text-amber-400" />
              )}
              <h2 className="text-base font-bold text-slate-100 uppercase">
                G-SRI Vector Spike Drilldown — {anomaly.id}
              </h2>
              <StatusBadge
                status={
                  anomaly.severity === 'CRITICAL'
                    ? 'CRITICAL'
                    : anomaly.severity === 'HIGH' || anomaly.severity === 'WARNING'
                    ? 'WARNING'
                    : 'NOMINAL'
                }
                text={anomaly.severity}
                size="sm"
              />
            </div>
            <p className="text-[11px] text-slate-400">
              {anomaly.clusterOrEnclave} • Source: {anomaly.source} • {anomaly.timestampUtc.slice(0, 19)}Z
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drilldown modal"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
            <div className="text-[10px] text-slate-500 uppercase">Observed Value</div>
            <div className="text-lg font-bold text-rose-300 mt-0.5">{anomaly.observedValue}</div>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
            <div className="text-[10px] text-slate-500 uppercase">Safety Gate</div>
            <div className="text-lg font-bold text-cyan-300 mt-0.5">{anomaly.thresholdValue}</div>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
            <div className="text-[10px] text-slate-500 uppercase">Enclave PCR State</div>
            <div className="text-lg font-bold text-emerald-400 mt-0.5 flex items-center gap-1.5">
              <Cpu className="w-4 h-4" />
              {anomaly.source === 'TEE_TPM' ? 'VERIFYING' : 'PCR=TRUE'}
            </div>
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 text-[11px] text-slate-200">
          {anomaly.message}
        </div>

        <div className="space-y-2">
          <div className="text-[10px] uppercase font-bold text-cyan-400">
            Contributing Vector Spike Decomposition ([SIMULATED])
          </div>
          <div className="h-52 w-full bg-slate-950 border border-slate-800 rounded-xl p-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={vectorBreakdown} layout="vertical" margin={{ left: 20, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis type="number" domain={[0, 1]} stroke="#64748b" fontSize={10} />
                <YAxis type="category" dataKey="vector" stroke="#94a3b8" fontSize={10} width={110} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: 11 }} />
                <Bar dataKey="score" radius={[0, 4, 4, 0]}>
                  {vectorBreakdown.map((item) => (
                    <Cell
                      key={item.vector}
                      fill={item.score >= 0.7 ? '#f43f5e' : item.score >= 0.45 ? '#f59e0b' : '#22d3ee'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-800">
          {onIsolateCluster && (
            <button
              type="button"
              data-testid="drilldown-isolate-cluster-btn"
              onClick={() => {
                onIsolateCluster(anomaly.clusterOrEnclave);
                onClose();
              }}
              className="px-3.5 py-2 rounded-lg bg-rose-700 hover:bg-rose-600 text-white font-bold flex items-center gap-1.5"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Isolate Cluster ({anomaly.clusterOrEnclave})
            </button>
          )}
          {onAcknowledge && !anomaly.acknowledged && (
            <button
              type="button"
              data-testid="drilldown-ack-btn"
              onClick={() => {
                onAcknowledge(anomaly.id);
                onClose();
              }}
              className="px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Acknowledge Spike
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default GsriAnomalyDrilldownModal;
