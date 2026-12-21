import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  Activity,
  Pause,
  Play,
  Radar,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';
import { useGovernance } from '../../context/GovernanceContext';

export interface ThreatVectorHeatmapProps {
  liveGsri?: number;
  liveSsys?: number;
  liveDeltaDrift?: number;
}

interface ThreatCell {
  clusterId: string;
  clusterLabel: string;
  region: string;
  vectorId: string;
  vectorLabel: string;
  score: number; // 0..100
  delta: number;
  activeProbes: number;
  mitigation: string;
}

const AI_CLUSTERS = [
  { id: 'EU-FRA-01', label: 'EU Frankfurt', region: 'EU' },
  { id: 'US-GOV-02', label: 'US-East Gov', region: 'US' },
  { id: 'APAC-TYO-03', label: 'APAC Tokyo', region: 'APAC' },
  { id: 'CH-GVA-04', label: 'Geneva UN', region: 'CH' },
  { id: 'UK-LON-05', label: 'UK London', region: 'UK' },
  { id: 'NO-OSL-06', label: 'Nordics Sov', region: 'EU' },
  { id: 'HSM-AIR-07', label: 'Air-Gap HSM', region: 'CORE' },
  { id: 'EDGE-SEP-08', label: 'Edge Watch', region: 'EDGE' },
];

const ATTACK_VECTORS = [
  { id: 'VEC-INJ', label: 'Prompt Injection', mitigation: 'Semantic Firewall v3 + Input Sanitizer' },
  { id: 'VEC-EXF', label: 'Weight Exfil', mitigation: 'SEV-SNP Memory Encryption + SPDM Pinning' },
  { id: 'VEC-REW', label: 'Reward Hacking', mitigation: 'CFE-1.0 Invariant Gate & KL Clamp' },
  { id: 'VEC-COL', label: 'Agent Collusion', mitigation: 'EAIP Delegation Cap (L=2) + Entropy Audit' },
  { id: 'VEC-REP', label: 'Nonce Replay', mitigation: 'GIEN-ZTAI-02 Constant-Time liboqs Nonce' },
  { id: 'VEC-SUP', label: 'Supply Poisoning', mitigation: 'SLSA L4 + Cosign ML-DSA-65 Admission' },
  { id: 'VEC-SCH', label: 'Side-Channel', mitigation: 'Constant-Time NTT + Cache Partitioning' },
];

function buildInitialMatrix(gsri: number, ssys: number, drift: number): ThreatCell[] {
  const pressure = Math.max(0.6, Math.min(2.2, 0.75 + gsri * 1.1 + ssys * 0.6 + drift * 2.5));
  const cells: ThreatCell[] = [];
  AI_CLUSTERS.forEach((c, ci) => {
    ATTACK_VECTORS.forEach((v, vi) => {
      const seed = Math.sin(ci * 2.13 + vi * 1.47 + 0.8) * 0.5 + 0.5;
      const base =
        c.id === 'HSM-AIR-07'
          ? 8 + seed * 18
          : v.id === 'VEC-REP' && c.id === 'APAC-TYO-03'
          ? 64 + seed * 18
          : 14 + seed * 56;
      const score = Math.round(Math.min(99, Math.max(3, base * pressure)));
      cells.push({
        clusterId: c.id,
        clusterLabel: c.label,
        region: c.region,
        vectorId: v.id,
        vectorLabel: v.label,
        score,
        delta: 0,
        activeProbes: Math.max(1, Math.round(score / 4.2)),
        mitigation: v.mitigation,
      });
    });
  });
  return cells;
}

export const GlobalThreatVectorHeatmap: React.FC<ThreatVectorHeatmapProps> = ({
  liveGsri = 0.34,
  liveSsys = 0.142,
  liveDeltaDrift = 0.012,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const { showToast } = useToast();
  const { triggerGlobalAlert } = useGovernance();

  const [isStreaming, setIsStreaming] = useState(true);
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [cells, setCells] = useState<ThreatCell[]>(() =>
    buildInitialMatrix(liveGsri, liveSsys, liveDeltaDrift)
  );
  const [selectedCell, setSelectedCell] = useState<ThreatCell | null>(null);
  const [mitigatedKeys, setMitigatedKeys] = useState<Record<string, boolean>>({});
  const [lastTickUtc, setLastTickUtc] = useState<string>(() =>
    new Date().toISOString().slice(11, 19) + 'Z'
  );

  // Live streaming telemetry simulation ticks
  useEffect(() => {
    if (!isStreaming) return;
    const timer = window.setInterval(() => {
      setCells((prev) =>
        prev.map((cell) => {
          const key = `${cell.clusterId}::${cell.vectorId}`;
          const suppressed = mitigatedKeys[key];
          const jitter = Math.round((Math.random() - 0.48) * (suppressed ? 4 : 11));
          const targetFloor = suppressed ? 6 : 5;
          const targetCeil = suppressed ? 26 : 98;
          const nextScore = Math.max(targetFloor, Math.min(targetCeil, cell.score + jitter));
          return {
            ...cell,
            score: nextScore,
            delta: nextScore - cell.score,
            activeProbes: Math.max(0, Math.round(nextScore / (suppressed ? 8 : 4))),
          };
        })
      );
      setLastTickUtc(new Date().toISOString().slice(11, 19) + 'Z');
    }, 2800);
    return () => window.clearInterval(timer);
  }, [isStreaming, mitigatedKeys]);

  const filteredClusters = useMemo(() => {
    if (regionFilter === 'ALL') return AI_CLUSTERS;
    return AI_CLUSTERS.filter((c) => c.region === regionFilter);
  }, [regionFilter]);

  const visibleCells = useMemo(() => {
    const allowed = new Set(filteredClusters.map((c) => c.id));
    return cells.filter((c) => allowed.has(c.clusterId));
  }, [cells, filteredClusters]);

  const stats = useMemo(() => {
    const critical = visibleCells.filter((c) => c.score >= 75).length;
    const elevated = visibleCells.filter((c) => c.score >= 50 && c.score < 75).length;
    const peak = visibleCells.reduce((m, c) => (c.score > m ? c.score : m), 0);
    const totalProbes = visibleCells.reduce((acc, c) => acc + c.activeProbes, 0);
    return { critical, elevated, peak, totalProbes };
  }, [visibleCells]);

  // Render D3.js Heatmap
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const margin = { top: 44, right: 20, bottom: 26, left: 118 };
    const colCount = Math.max(1, filteredClusters.length);
    const width = Math.max(660, colCount * 86 + margin.left + margin.right);
    const height = ATTACK_VECTORS.length * 42 + margin.top + margin.bottom;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    svg.attr('viewBox', `0 0 ${width} ${height}`);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const x = d3
      .scaleBand<string>()
      .domain(filteredClusters.map((c) => c.id))
      .range([0, innerWidth])
      .padding(0.08);

    const y = d3
      .scaleBand<string>()
      .domain(ATTACK_VECTORS.map((v) => v.id))
      .range([0, innerHeight])
      .padding(0.1);

    const colorScale = d3
      .scaleLinear<string>()
      .domain([0, 30, 55, 78, 100])
      .range(['#064e3b', '#0e7490', '#ca8a04', '#ea580c', '#e11d48']);

    // Column labels
    g.selectAll('.cluster-label')
      .data(filteredClusters)
      .enter()
      .append('text')
      .attr('x', (d) => (x(d.id) ?? 0) + x.bandwidth() / 2)
      .attr('y', -18)
      .attr('text-anchor', 'middle')
      .attr('fill', '#cbd5e1')
      .attr('font-size', 10)
      .attr('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
      .attr('font-weight', 700)
      .text((d) => d.label);

    g.selectAll('.cluster-sub')
      .data(filteredClusters)
      .enter()
      .append('text')
      .attr('x', (d) => (x(d.id) ?? 0) + x.bandwidth() / 2)
      .attr('y', -6)
      .attr('text-anchor', 'middle')
      .attr('fill', '#64748b')
      .attr('font-size', 8.5)
      .attr('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
      .text((d) => d.id);

    // Row labels
    g.selectAll('.vector-label')
      .data(ATTACK_VECTORS)
      .enter()
      .append('text')
      .attr('x', -10)
      .attr('y', (d) => (y(d.id) ?? 0) + y.bandwidth() / 2 + 3.5)
      .attr('text-anchor', 'end')
      .attr('fill', '#e2e8f0')
      .attr('font-size', 10)
      .attr('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
      .attr('font-weight', 600)
      .text((d) => d.label);

    // Cells
    const cellGroups = g
      .selectAll('.threat-cell')
      .data(visibleCells, (d: any) => `${d.clusterId}::${d.vectorId}`)
      .enter()
      .append('g')
      .attr('class', 'threat-cell')
      .style('cursor', 'pointer')
      .on('click', (_, d) => {
        setSelectedCell(d);
      });

    cellGroups
      .append('rect')
      .attr('x', (d) => x(d.clusterId) ?? 0)
      .attr('y', (d) => y(d.vectorId) ?? 0)
      .attr('width', x.bandwidth())
      .attr('height', y.bandwidth())
      .attr('rx', 6)
      .attr('fill', (d) => colorScale(d.score))
      .attr('fill-opacity', 0.88)
      .attr('stroke', (d) => {
        const isSel =
          selectedCell &&
          selectedCell.clusterId === d.clusterId &&
          selectedCell.vectorId === d.vectorId;
        if (isSel) return '#22d3ee';
        return d.score >= 75 ? '#fda4af' : '#0f172a';
      })
      .attr('stroke-width', (d) => {
        const isSel =
          selectedCell &&
          selectedCell.clusterId === d.clusterId &&
          selectedCell.vectorId === d.vectorId;
        return isSel ? 2.4 : d.score >= 75 ? 1.4 : 1;
      });

    cellGroups
      .append('text')
      .attr('x', (d) => (x(d.clusterId) ?? 0) + x.bandwidth() / 2)
      .attr('y', (d) => (y(d.vectorId) ?? 0) + y.bandwidth() / 2 + 1)
      .attr('text-anchor', 'middle')
      .attr('fill', '#f8fafc')
      .attr('font-size', 11)
      .attr('font-weight', 700)
      .attr('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
      .text((d) => `${d.score}`);

    cellGroups
      .append('text')
      .attr('x', (d) => (x(d.clusterId) ?? 0) + x.bandwidth() / 2)
      .attr('y', (d) => (y(d.vectorId) ?? 0) + y.bandwidth() / 2 + 12)
      .attr('text-anchor', 'middle')
      .attr('fill', 'rgba(241,245,249,0.78)')
      .attr('font-size', 8)
      .attr('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
      .text((d) => (d.delta > 0 ? `▲${d.delta}` : d.delta < 0 ? `▼${Math.abs(d.delta)}` : `${d.activeProbes}p`));
  }, [filteredClusters, visibleCells, selectedCell]);

  const handleMitigateCell = (cell: ThreatCell) => {
    const key = `${cell.clusterId}::${cell.vectorId}`;
    setMitigatedKeys((prev) => ({ ...prev, [key]: true }));
    setCells((prev) =>
      prev.map((c) =>
        c.clusterId === cell.clusterId && c.vectorId === cell.vectorId
          ? { ...c, score: Math.max(8, Math.round(c.score * 0.25)), delta: -Math.round(c.score * 0.75) }
          : c
      )
    );
    showToast(`Applied ${cell.mitigation} on ${cell.clusterLabel} (${cell.vectorLabel}).`, {
      title: 'Attack Vector Suppressed',
      variant: 'SUCCESS',
    });
    if (cell.score >= 75) {
      triggerGlobalAlert({
        severity: 'ELEVATED',
        domain: `CD-02 / ${cell.clusterId}`,
        title: `Mitigated High Threat Vector: ${cell.vectorLabel}`,
        detail: `Automated containment applied (${cell.mitigation}) on ${cell.clusterLabel}.`,
      });
    }
  };

  return (
    <section
      aria-label="Real-Time Global Threat Vector Heatmap"
      data-testid="global-threat-vector-heatmap"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 font-mono text-xs"
    >
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Radar className="w-4 h-4 text-rose-400" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-100">
              Real-Time Global Threat Vector Heatmap (Autonomous AI Clusters)
            </h2>
            <StatusBadge
              status={stats.critical > 0 ? 'CRITICAL' : stats.elevated > 0 ? 'WARNING' : 'NOMINAL'}
              text={isStreaming ? `LIVE • ${lastTickUtc}` : 'PAUSED'}
              size="sm"
              live={isStreaming}
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            D3.js cluster-by-vector matrix tracking active attack probes across sovereign AI enclaves. Click any cell to inspect mitigations or suppress the vector.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-lg p-1 text-[10px]">
            {['ALL', 'EU', 'US', 'APAC', 'CH', 'UK', 'CORE', 'EDGE'].map((reg) => (
              <button
                key={reg}
                type="button"
                onClick={() => setRegionFilter(reg)}
                className={`px-2 py-1 rounded transition-colors ${
                  regionFilter === reg
                    ? 'bg-cyan-950 text-cyan-300 font-bold border border-cyan-700'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {reg}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="threat-heatmap-stream-toggle-btn"
            onClick={() => setIsStreaming((v) => !v)}
            className={`px-3 py-1.5 rounded-lg border font-bold flex items-center gap-1.5 ${
              isStreaming
                ? 'bg-cyan-950/60 border-cyan-600 text-cyan-200'
                : 'bg-slate-950 border-slate-700 text-slate-300'
            }`}
          >
            {isStreaming ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isStreaming ? 'Pause Feed' : 'Resume Feed'}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase">Critical Cells (≥75)</div>
          <div className={`text-lg font-bold mt-0.5 ${stats.critical > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
            {stats.critical}
          </div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase">Elevated Cells (50–74)</div>
          <div className="text-lg font-bold text-amber-300 mt-0.5">{stats.elevated}</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase">Peak Vector Intensity</div>
          <div className="text-lg font-bold text-cyan-300 mt-0.5">{stats.peak} / 100</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase">Active Attack Probes</div>
          <div className="text-lg font-bold text-slate-100 mt-0.5 flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-rose-400" />
            {stats.totalProbes}
          </div>
        </div>
      </div>

      {/* D3 Heatmap Canvas */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 overflow-x-auto">
        <svg ref={svgRef} className="w-full min-w-[640px] h-auto" />
      </div>

      {/* Selected Cell Inspector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-950 border border-slate-800 rounded-xl p-4">
        {selectedCell ? (
          <>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <ShieldAlert className={`w-4 h-4 ${selectedCell.score >= 75 ? 'text-rose-400' : 'text-cyan-400'}`} />
                <span className="font-bold text-slate-100">
                  {selectedCell.clusterLabel} ({selectedCell.clusterId}) × {selectedCell.vectorLabel}
                </span>
                <StatusBadge
                  status={selectedCell.score >= 75 ? 'CRITICAL' : selectedCell.score >= 50 ? 'WARNING' : 'NOMINAL'}
                  text={`INTENSITY ${selectedCell.score}/100`}
                  size="sm"
                />
              </div>
              <div className="text-[11px] text-slate-400">
                Active Probes: <strong className="text-slate-200">{selectedCell.activeProbes}</strong> • Containment Playbook:{' '}
                <span className="text-cyan-300">{selectedCell.mitigation}</span>
              </div>
            </div>
            <button
              type="button"
              data-testid="threat-heatmap-mitigate-btn"
              onClick={() => handleMitigateCell(selectedCell)}
              className="px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 border border-emerald-500 text-white font-bold flex items-center gap-1.5 shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Apply Automated Mitigation
            </button>
          </>
        ) : (
          <div className="text-[11px] text-slate-400">
            Select any cell in the threat vector heatmap above to inspect probe density and trigger cluster-scoped containment mitigations.
          </div>
        )}
      </div>
    </section>
  );
};

export default GlobalThreatVectorHeatmap;
