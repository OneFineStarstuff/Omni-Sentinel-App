import React, { useMemo, useState } from 'react';
import {
  Activity,
  Flame,
  Layers,
  ShieldAlert,
  Sparkles,
  X,
  SlidersHorizontal,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';

export interface AnomalyCell {
  segmentId: string;
  segmentName: string;
  windowLabel: string;
  gsriDrift: number;
  correlationR: number;
  clusterId: 'CLUSTER-ALPHA' | 'CLUSTER-BETA' | 'CLUSTER-GAMMA';
  anomalySummary: string;
}

interface RiskAnomalyOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  currentGsri: number;
  driftScore: number;
}

const SEGMENTS: {
  id: string;
  name: string;
  clusterId: 'CLUSTER-ALPHA' | 'CLUSTER-BETA' | 'CLUSTER-GAMMA';
  baseDrift: number;
  baseCorr: number;
}[] = [
  {
    id: 'SEG-ENCLAVE',
    name: 'Compute Enclaves (SEV-SNP/TDX)',
    clusterId: 'CLUSTER-ALPHA',
    baseDrift: 0.042,
    baseCorr: 0.78,
  },
  {
    id: 'SEG-MOE',
    name: 'StaR-MoE Router Mesh',
    clusterId: 'CLUSTER-BETA',
    baseDrift: 0.089,
    baseCorr: 0.91,
  },
  {
    id: 'SEG-EAIP',
    name: 'EAIP Sub-Agent Gateway',
    clusterId: 'CLUSTER-BETA',
    baseDrift: 0.076,
    baseCorr: 0.87,
  },
  {
    id: 'SEG-RAG',
    name: 'RAG Vector Stores (Corpus)',
    clusterId: 'CLUSTER-GAMMA',
    baseDrift: 0.054,
    baseCorr: 0.69,
  },
  {
    id: 'SEG-WORM',
    name: 'PQC S3 Object Lock Vault',
    clusterId: 'CLUSTER-GAMMA',
    baseDrift: 0.068,
    baseCorr: 0.82,
  },
  {
    id: 'SEG-GPU',
    name: 'Confidential GPUs (H100/B200)',
    clusterId: 'CLUSTER-ALPHA',
    baseDrift: 0.095,
    baseCorr: 0.93,
  },
];

const WINDOWS = ['T-5h', 'T-4h', 'T-3h', 'T-2h', 'T-1h', 'LIVE'];

export const RiskAnomalyOverlay: React.FC<RiskAnomalyOverlayProps> = ({
  isOpen,
  onClose,
  currentGsri,
  driftScore,
}) => {
  const [clusterFilter, setClusterFilter] = useState<
    'ALL' | 'CLUSTER-ALPHA' | 'CLUSTER-BETA' | 'CLUSTER-GAMMA'
  >('ALL');
  const [correlationFloor, setCorrelationFloor] = useState<number>(0.55);
  const [selectedCell, setSelectedCell] = useState<AnomalyCell | null>(null);

  const matrix = useMemo<AnomalyCell[]>(() => {
    const cells: AnomalyCell[] = [];
    SEGMENTS.forEach((seg, sIdx) => {
      WINDOWS.forEach((win, wIdx) => {
        const wave = Math.sin((sIdx + 1) * 0.9 + wIdx * 0.65) * 0.018;
        const escalation = wIdx >= 4 ? (wIdx - 3) * 0.014 : 0;
        const gsriDrift = Number(
          Math.max(
            0.012,
            Math.min(0.16, seg.baseDrift * (currentGsri / 0.65) + driftScore * 0.15 + wave + escalation)
          ).toFixed(3)
        );
        const correlationR = Number(
          Math.max(0.35, Math.min(0.99, seg.baseCorr + Math.cos(sIdx + wIdx) * 0.06)).toFixed(2)
        );

        cells.push({
          segmentId: seg.id,
          segmentName: seg.name,
          windowLabel: win,
          gsriDrift,
          correlationR,
          clusterId: seg.clusterId,
          anomalySummary:
            gsriDrift >= 0.085
              ? `Synchronized G-SRI velocity spike (+${gsriDrift.toFixed(3)}) coupled with ${seg.clusterId} cross-shard correlation (r=${correlationR.toFixed(2)}).`
              : `Within nominal envelope (+${gsriDrift.toFixed(3)} delta); monitored under ${seg.clusterId}.`,
        });
      });
    });
    return cells;
  }, [currentGsri, driftScore]);

  if (!isOpen) return null;

  const visibleSegments = SEGMENTS.filter(
    (s) => clusterFilter === 'ALL' || s.clusterId === clusterFilter
  );

  const activeHighRiskCount = matrix.filter(
    (c) => c.gsriDrift >= 0.08 && c.correlationR >= correlationFloor
  ).length;

  const getCellStyle = (cell: AnomalyCell) => {
    if (cell.correlationR < correlationFloor) {
      return 'bg-slate-950/70 border-slate-800/70 text-slate-500 opacity-55';
    }
    if (cell.gsriDrift >= 0.095) {
      return 'bg-rose-950/90 border-rose-500/80 text-rose-200 shadow-[0_0_12px_rgba(244,63,94,0.28)]';
    }
    if (cell.gsriDrift >= 0.075) {
      return 'bg-amber-950/85 border-amber-500/70 text-amber-200';
    }
    if (cell.gsriDrift >= 0.05) {
      return 'bg-cyan-950/75 border-cyan-700/70 text-cyan-200';
    }
    return 'bg-emerald-950/60 border-emerald-800/60 text-emerald-300';
  };

  const inspectedCell = selectedCell ?? matrix[matrix.length - 1];

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Real-Time G-SRI Risk Anomaly Heatmap Overlay"
      data-testid="risk-anomaly-overlay"
      className="fixed inset-x-4 top-20 z-40 max-w-6xl mx-auto bg-slate-950/95 backdrop-blur-xl border-2 border-cyan-500/70 rounded-2xl shadow-2xl p-5 font-mono space-y-4 max-h-[82vh] overflow-y-auto"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Flame className="w-5 h-5 text-rose-400" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-300">
              Risk Anomaly Overlay — Real-Time G-SRI Drift &amp; Correlation Heatmap
            </h2>
            <StatusBadge
              status={activeHighRiskCount >= 4 ? 'CRITICAL' : 'WARNING'}
              text={`${activeHighRiskCount} HOTSPOT CELLS (r ≥ ${correlationFloor.toFixed(2)})`}
              size="sm"
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Visualizes real-time G-SRI drift intensity (ΔG-SRI) and Pearson correlation clusters across sovereign compute, StaR-MoE routing, EAIP delegation, RAG corpus, and PQC WORM storage.
          </p>
        </div>

        <button
          type="button"
          data-testid="close-risk-anomaly-overlay"
          onClick={onClose}
          className="self-end lg:self-auto px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs flex items-center gap-1.5 min-h-[38px]"
        >
          <X className="w-4 h-4 text-rose-400" />
          Hide Overlay
        </button>
      </div>

      {/* Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 rounded-xl p-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] text-slate-400 uppercase flex items-center gap-1 mr-1">
            <Layers className="w-3.5 h-3.5 text-cyan-400" /> Correlation Cluster:
          </span>
          {(
            [
              { id: 'ALL', label: 'All Segments (6)' },
              { id: 'CLUSTER-ALPHA', label: 'Alpha: Hardware/GPU TEE' },
              { id: 'CLUSTER-BETA', label: 'Beta: MoE & EAIP Routing' },
              { id: 'CLUSTER-GAMMA', label: 'Gamma: RAG & PQC WORM' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setClusterFilter(opt.id)}
              className={`px-2.5 py-1 rounded border text-[11px] transition-colors min-h-[32px] ${
                clusterFilter === opt.id
                  ? 'bg-cyan-950 text-cyan-300 border-cyan-500 font-bold'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <span className="text-[10px] text-slate-400 uppercase flex items-center gap-1">
            <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" /> Min Correlation r:
          </span>
          <input
            type="range"
            min="0.40"
            max="0.90"
            step="0.05"
            value={correlationFloor}
            onChange={(e) => setCorrelationFloor(parseFloat(e.target.value))}
            aria-label="Minimum Correlation Coefficient Filter"
            className="w-28 accent-cyan-400 cursor-pointer"
          />
          <span className="text-cyan-300 font-bold w-10 text-right">
            {correlationFloor.toFixed(2)}
          </span>
        </div>
      </div>

      {/* Heatmap Matrix + Cell Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-xl p-4 overflow-x-auto">
          <div className="min-w-[540px] space-y-2">
            {/* Column Headers */}
            <div className="grid grid-cols-7 gap-2 text-[10px] text-slate-400 uppercase pb-1 border-b border-slate-800">
              <div className="col-span-1 font-bold text-slate-300">Infrastructure Segment</div>
              {WINDOWS.map((w) => (
                <div key={w} className="text-center font-bold">
                  {w}
                </div>
              ))}
            </div>

            {visibleSegments.map((seg) => {
              const rowCells = matrix.filter((c) => c.segmentId === seg.id);
              return (
                <div key={seg.id} className="grid grid-cols-7 gap-2 items-center">
                  <div className="text-[11px] text-slate-200 font-semibold pr-2 truncate" title={seg.name}>
                    {seg.name}
                    <span className="block text-[9px] text-indigo-400">{seg.clusterId}</span>
                  </div>
                  {rowCells.map((cell) => {
                    const isSelected =
                      inspectedCell.segmentId === cell.segmentId &&
                      inspectedCell.windowLabel === cell.windowLabel;
                    return (
                      <button
                        key={`${cell.segmentId}-${cell.windowLabel}`}
                        type="button"
                        onClick={() => setSelectedCell(cell)}
                        className={`rounded-lg border p-2 text-center transition-all min-h-[54px] flex flex-col items-center justify-center ${getCellStyle(
                          cell
                        )} ${isSelected ? 'ring-2 ring-cyan-400 scale-[1.03]' : ''}`}
                      >
                        <span className="text-xs font-bold">+{cell.gsriDrift.toFixed(3)}</span>
                        <span className="text-[9px] opacity-85">r={cell.correlationR.toFixed(2)}</span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        {/* Cell Inspector & Legend */}
        <div className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-4 text-xs">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-cyan-300 font-bold flex items-center gap-1.5">
                <Activity className="w-4 h-4" /> Anomaly Cluster Inspector
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-700">
                {inspectedCell.clusterId}
              </span>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1.5">
              <div className="text-[10px] text-slate-500 uppercase">Segment &amp; Window</div>
              <div className="text-slate-100 font-bold">{inspectedCell.segmentName}</div>
              <div className="text-[11px] text-cyan-400">
                Evaluation Window: <strong>{inspectedCell.windowLabel}</strong>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                <div className="text-[10px] text-slate-500">ΔG-SRI DRIFT</div>
                <div
                  className={`text-lg font-bold ${
                    inspectedCell.gsriDrift >= 0.085 ? 'text-rose-400' : 'text-amber-300'
                  }`}
                >
                  +{inspectedCell.gsriDrift.toFixed(3)}
                </div>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                <div className="text-[10px] text-slate-500">CLUSTER CORR (r)</div>
                <div className="text-lg font-bold text-cyan-300">
                  {inspectedCell.correlationR.toFixed(2)}
                </div>
              </div>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1">
              <div className="text-[10px] text-amber-400 uppercase flex items-center gap-1 font-bold">
                <ShieldAlert className="w-3.5 h-3.5" /> Forensic Observation
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                {inspectedCell.anomalySummary}
              </p>
            </div>
          </div>

          <div className="border-t border-slate-800 pt-3 space-y-1.5 text-[10px] text-slate-400">
            <div className="flex items-center gap-1 text-slate-300 font-bold">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> Heatmap Intensity Scale
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-800 text-emerald-300">
                &lt; 0.050 Nominal
              </span>
              <span className="px-2 py-0.5 rounded bg-cyan-950 border border-cyan-700 text-cyan-200">
                0.050–0.074 Watch
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-950 border border-amber-500 text-amber-200">
                0.075–0.094 Drift
              </span>
              <span className="px-2 py-0.5 rounded bg-rose-950 border border-rose-500 text-rose-200">
                ≥ 0.095 Cluster Spike
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
