import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  Calendar,
  Clock,
  Flame,
  Info,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { GIEN_CONTROL_DOMAINS } from '../../data/gienDossierData';
import { StatusBadge } from '../ui/StatusBadge';

type TimeHorizon = '14D' | '30D' | '90D';
type MetricView = 'BREACH_DENSITY' | 'BREACH_COUNT';

interface JurisdictionCol {
  id: string;
  label: string;
  authority: string;
  tier: 'EU_CORE' | 'GLOBAL_STATUTORY' | 'TREATY';
}

const JURISDICTIONS: JurisdictionCol[] = [
  { id: 'EU_AIA', label: 'EU AI Act', authority: 'EU AI Office', tier: 'EU_CORE' },
  { id: 'EU_DORA', label: 'EU DORA', authority: 'EBA / ESMA / EIOPA', tier: 'EU_CORE' },
  { id: 'EU_GDPR', label: 'GDPR', authority: 'EDPB / National DPAs', tier: 'EU_CORE' },
  { id: 'EU_NIS2', label: 'NIS2', authority: 'ENISA / CSIRTs', tier: 'EU_CORE' },
  { id: 'US_NIST', label: 'NIST 600-1', authority: 'US NIST', tier: 'GLOBAL_STATUTORY' },
  { id: 'US_FED', label: 'SR 11-7/26-2', authority: 'Federal Reserve / SEC', tier: 'GLOBAL_STATUTORY' },
  { id: 'SG_MAS', label: 'MAS FEAT', authority: 'MAS Singapore', tier: 'GLOBAL_STATUTORY' },
  { id: 'GIEN_CFE', label: 'CFE / SGR-028', authority: 'ICGC Quorum', tier: 'TREATY' },
];

export interface BreachDensityCell {
  domainCode: string;
  domainName: string;
  jurisdictionId: string;
  jurisdictionLabel: string;
  authority: string;
  tier: JurisdictionCol['tier'];
  breachDensity: number; // 0.00 to 1.00 normalized breach density
  breachCount: number;
  deltaVsPrev: number;
  rootCause: string;
  status: 'NOMINAL' | 'ELEVATED' | 'BREACH_HOTSPOT';
}

interface TimeSlice {
  sliceIdx: number;
  label: string;
  timestampUtc: string;
  cells: BreachDensityCell[];
}

function buildTemporalSlices(horizon: TimeHorizon): TimeSlice[] {
  const sliceCount = horizon === '14D' ? 7 : horizon === '30D' ? 10 : 12;
  const anchorMs = new Date('2026-11-21T09:00:00Z').getTime();
  const stepDays = horizon === '14D' ? 2 : horizon === '30D' ? 3 : 7.5;

  return Array.from({ length: sliceCount }, (_, sIdx) => {
    const progress = sIdx / Math.max(1, sliceCount - 1); // 0 (oldest) -> 1 (latest)
    const sliceTime = new Date(
      anchorMs - (sliceCount - 1 - sIdx) * stepDays * 86400000
    );

    const cells: BreachDensityCell[] = [];
    GIEN_CONTROL_DOMAINS.forEach((dom, dIdx) => {
      JURISDICTIONS.forEach((jur, jIdx) => {
        // Deterministic temporal signature: early spike in CD-04/CD-09 (ZTAI-02) & CD-06 (DORA CTPP) decaying as remediation rolls out
        const midSpike = Math.exp(-((progress - 0.55) ** 2) / 0.06);
        const lateDecay = 1 - progress * 0.42;
        let base = 0.04 + ((dIdx * 3 + jIdx * 5) % 7) * 0.015;

        if ((dom.code === 'CD-04' || dom.code === 'CD-09') && jur.tier === 'EU_CORE') {
          base += 0.36 * midSpike * lateDecay + 0.14 * (1 - progress * 0.65);
        } else if (dom.code === 'CD-06' && (jur.id === 'EU_DORA' || jur.id === 'US_FED')) {
          base += 0.28 * midSpike + 0.09;
        } else if (dom.code === 'CD-07' && (jur.id === 'EU_AIA' || jur.id === 'US_NIST')) {
          base += 0.22 * (0.6 + 0.4 * Math.sin(sIdx * 0.8 + dIdx));
        } else {
          base += 0.07 * (0.5 + 0.5 * Math.cos(sIdx * 0.65 + dIdx + jIdx));
        }

        const breachDensity = Number(Math.min(0.95, Math.max(0.01, base)).toFixed(3));
        const breachCount = Math.max(0, Math.round(breachDensity * 14));
        const deltaVsPrev = Number(
          ((Math.sin(sIdx * 1.1 + dIdx - jIdx) * 0.04) - progress * 0.025).toFixed(3)
        );

        let status: BreachDensityCell['status'] = 'NOMINAL';
        if (breachDensity >= 0.42) status = 'BREACH_HOTSPOT';
        else if (breachDensity >= 0.20) status = 'ELEVATED';

        let rootCause = 'All mapped OPA-Rego invariants within nominal tolerance.';
        if (dom.code === 'CD-09' || dom.code === 'CD-04') {
          rootCause =
            'GIEN-ZTAI-02 ephemeral nonce telemetry drift & edge enclave re-attestation rollout.';
        } else if (dom.code === 'CD-06' && jur.id === 'EU_DORA') {
          rootCause = 'DORA Art. 28 CTPP concentration & multi-cloud exit drill latency variance.';
        } else if (dom.code === 'CD-07') {
          rootCause = 'Sub-agent delegation burst near L=3 EAIP boundary during derivatives stress drill.';
        }

        cells.push({
          domainCode: dom.code,
          domainName: dom.name,
          jurisdictionId: jur.id,
          jurisdictionLabel: jur.label,
          authority: jur.authority,
          tier: jur.tier,
          breachDensity,
          breachCount,
          deltaVsPrev,
          rootCause,
          status,
        });
      });
    });

    return {
      sliceIdx: sIdx,
      label: sliceTime.toISOString().slice(5, 10),
      timestampUtc: sliceTime.toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
      cells,
    };
  });
}

export const ComplianceBreachDensityHeatmap: React.FC = () => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [horizon, setHorizon] = useState<TimeHorizon>('30D');
  const [metricView, setMetricView] = useState<MetricView>('BREACH_DENSITY');
  const slices = useMemo(() => buildTemporalSlices(horizon), [horizon]);
  const [sliceIndex, setSliceIndex] = useState<number>(slices.length - 1);
  const [selectedCell, setSelectedCell] = useState<BreachDensityCell | null>(null);

  const clampedIndex = Math.min(sliceIndex, slices.length - 1);
  const currentSlice = slices[clampedIndex];

  const sliceStats = useMemo(() => {
    const totalBreaches = d3.sum(currentSlice.cells, (c) => c.breachCount);
    const maxDensity = d3.max(currentSlice.cells, (c) => c.breachDensity) ?? 0;
    const hotspots = currentSlice.cells.filter((c) => c.status === 'BREACH_HOTSPOT').length;
    const euSharePct =
      totalBreaches === 0
        ? 0
        : Math.round(
            (d3.sum(
              currentSlice.cells.filter((c) => c.tier === 'EU_CORE'),
              (c) => c.breachCount
            ) /
              totalBreaches) *
              100
          );
    return {
      totalBreaches,
      maxDensity: maxDensity.toFixed(3),
      hotspots,
      euSharePct,
    };
  }, [currentSlice]);

  useEffect(() => {
    if (!svgRef.current) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const width = 880;
    const height = 410;
    const margin = { top: 64, right: 24, bottom: 26, left: 105 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('preserveAspectRatio', 'xMidYMid meet');

    svg
      .append('title')
      .text(
        `Temporal Compliance Breach Density Heatmap (${horizon} — Slice ${currentSlice.timestampUtc})`
      );
    svg
      .append('desc')
      .text(
        `D3 heatmap visualizing ${sliceStats.totalBreaches} compliance breach events across 8 regulatory jurisdictions and GIEN Control Domains CD-01 through CD-10.`
      );

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const xDomains = JURISDICTIONS.map((j) => j.label);
    const yDomains = GIEN_CONTROL_DOMAINS.map((d) => d.code);

    const xScale = d3.scaleBand().domain(xDomains).range([0, innerWidth]).padding(0.08);
    const yScale = d3.scaleBand().domain(yDomains).range([0, innerHeight]).padding(0.08);

    const colorScale =
      metricView === 'BREACH_DENSITY'
        ? d3.scaleSequential(d3.interpolateYlOrRd).domain([0.02, 0.58]).clamp(true)
        : d3.scaleSequential(d3.interpolateInferno).domain([0, 9]).clamp(true);

    const xAxis = g.append('g').call(d3.axisTop(xScale).tickSize(0));
    xAxis.select('.domain').remove();
    xAxis
      .selectAll('text')
      .attr('fill', (label) => {
        const jur = JURISDICTIONS.find((j) => j.label === label);
        return jur?.tier === 'EU_CORE' ? '#38bdf8' : '#94a3b8';
      })
      .attr('font-size', '10.5px')
      .attr('font-family', 'monospace')
      .attr('font-weight', '700')
      .attr('dy', '-10px');

    const yAxis = g.append('g').call(d3.axisLeft(yScale).tickSize(0));
    yAxis.select('.domain').remove();
    yAxis
      .selectAll('text')
      .attr('fill', '#cbd5e1')
      .attr('font-size', '10.5px')
      .attr('font-family', 'monospace')
      .attr('font-weight', '600')
      .attr('dx', '-8px');

    const cellGroups = g
      .selectAll('.breach-cell')
      .data(currentSlice.cells)
      .enter()
      .append('g')
      .attr('class', 'breach-cell')
      .attr('cursor', 'pointer')
      .on('mouseenter', (_, d) => setSelectedCell(d))
      .on('click', (_, d) => setSelectedCell(d));

    cellGroups
      .append('rect')
      .attr('x', (d) => xScale(d.jurisdictionLabel) ?? 0)
      .attr('y', (d) => yScale(d.domainCode) ?? 0)
      .attr('width', xScale.bandwidth())
      .attr('height', yScale.bandwidth())
      .attr('rx', 4)
      .attr('stroke', (d) => (d.status === 'BREACH_HOTSPOT' ? '#fb7185' : '#1e293b'))
      .attr('stroke-width', (d) => (d.status === 'BREACH_HOTSPOT' ? 1.6 : 1))
      .attr('fill', (d) =>
        metricView === 'BREACH_DENSITY'
          ? colorScale(d.breachDensity)
          : colorScale(d.breachCount)
      )
      .attr('fill-opacity', 0.88);

    cellGroups
      .append('text')
      .attr('x', (d) => (xScale(d.jurisdictionLabel) ?? 0) + xScale.bandwidth() / 2)
      .attr('y', (d) => (yScale(d.domainCode) ?? 0) + yScale.bandwidth() / 2 + 3.5)
      .attr('text-anchor', 'middle')
      .attr('font-size', '9.5px')
      .attr('font-family', 'monospace')
      .attr('font-weight', '700')
      .attr('pointer-events', 'none')
      .attr('fill', (d) => (d.breachDensity > 0.24 ? '#020617' : '#e2e8f0'))
      .text((d) =>
        metricView === 'BREACH_DENSITY'
          ? d.breachDensity.toFixed(2)
          : `${d.breachCount}`
      );
  }, [currentSlice, horizon, metricView, sliceStats.totalBreaches]);

  const activeInspector =
    selectedCell ||
    currentSlice.cells.find((c) => c.domainCode === 'CD-09' && c.jurisdictionId === 'EU_DORA') ||
    currentSlice.cells[0];

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      aria-label="Compliance Breach Density Across Jurisdictions and Control Domains Over Time"
      data-testid="compliance-breach-density-heatmap"
      className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5 font-mono text-xs"
    >
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Flame className="w-5 h-5 text-amber-400" />
            <h2 className="text-base font-semibold text-slate-100 tracking-wide uppercase">
              Temporal Compliance Breach Density Heatmap (Jurisdictions &times; CD-01–10)
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-800">
              EU Core Prioritized • D3.js + Framer Motion
            </span>
          </div>
          <p className="text-slate-400 mt-1">
            Scrub across historical evaluation epochs to inspect compliance breach density concentration across EU core frameworks (EU AI Act, DORA, GDPR, NIS2) and GIEN control domains.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-1">
            {(['14D', '30D', '90D'] as TimeHorizon[]).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => {
                  setHorizon(h);
                  setSliceIndex(99);
                }}
                className={`px-2.5 py-1 rounded transition-colors ${
                  horizon === h
                    ? 'bg-cyan-900/70 text-cyan-300 font-bold border border-cyan-700/70'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {h}
              </button>
            ))}
          </div>

          <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-1">
            <button
              type="button"
              onClick={() => setMetricView('BREACH_DENSITY')}
              className={`px-2.5 py-1 rounded transition-colors ${
                metricView === 'BREACH_DENSITY'
                  ? 'bg-amber-950/70 text-amber-300 font-bold border border-amber-700/70'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Density [0–1]
            </button>
            <button
              type="button"
              onClick={() => setMetricView('BREACH_COUNT')}
              className={`px-2.5 py-1 rounded transition-colors ${
                metricView === 'BREACH_COUNT'
                  ? 'bg-rose-950/70 text-rose-300 font-bold border border-rose-700/70'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Event Count
            </button>
          </div>
        </div>
      </div>

      {/* Time Epoch Scrubber */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-cyan-300 font-bold uppercase flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            Selected Epoch Slice: <span className="text-slate-100">{currentSlice.timestampUtc}</span>
          </span>
          <div className="flex items-center gap-4 text-[11px] text-slate-400">
            <span>Total Breaches: <strong className="text-amber-300">{sliceStats.totalBreaches}</strong></span>
            <span>Peak Density: <strong className="text-rose-400">{sliceStats.maxDensity}</strong></span>
            <span>EU Core Share: <strong className="text-sky-300">{sliceStats.euSharePct}%</strong></span>
          </div>
        </div>

        <input
          type="range"
          min={0}
          max={slices.length - 1}
          value={clampedIndex}
          onChange={(e) => setSliceIndex(Number(e.target.value))}
          aria-label="Scrub temporal compliance breach density epoch"
          className="w-full accent-cyan-400 cursor-pointer"
        />

        <div className="flex justify-between text-[10px] text-slate-500">
          {slices.map((s) => (
            <button
              key={s.sliceIdx}
              type="button"
              onClick={() => setSliceIndex(s.sliceIdx)}
              className={`px-1 rounded transition-colors ${
                s.sliceIdx === clampedIndex ? 'text-cyan-300 font-bold' : 'hover:text-slate-300'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* D3 Heatmap + Animated Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5 items-start">
        <div className="lg:col-span-3 bg-slate-950 border border-slate-800 rounded-xl p-3 overflow-x-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${horizon}-${clampedIndex}-${metricView}`}
              initial={{ opacity: 0.72 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0.72 }}
              transition={{ duration: 0.22 }}
            >
              <svg
                ref={svgRef}
                role="img"
                aria-label={`D3 compliance breach density heatmap for ${horizon} window at ${currentSlice.timestampUtc}`}
                className="w-full h-auto min-w-[700px]"
              />
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="text-cyan-400 font-bold uppercase flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5" /> Breach Cell Inspector
            </span>
            <StatusBadge
              status={
                activeInspector.status === 'BREACH_HOTSPOT'
                  ? 'CRITICAL'
                  : activeInspector.status === 'ELEVATED'
                    ? 'WARN'
                    : 'NOMINAL'
              }
              size="sm"
            />
          </div>

          <div className="space-y-2.5">
            <div>
              <div className="text-[10px] text-slate-500 uppercase">Control Domain</div>
              <div className="text-slate-100 font-bold">
                {activeInspector.domainCode}: {activeInspector.domainName}
              </div>
            </div>

            <div>
              <div className="text-[10px] text-slate-500 uppercase">Jurisdiction &amp; Authority</div>
              <div className="text-sky-300 font-bold">{activeInspector.jurisdictionLabel}</div>
              <div className="text-[10px] text-slate-400">{activeInspector.authority}</div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="bg-slate-900 border border-slate-800 rounded p-2">
                <div className="text-[9px] text-slate-500 uppercase">Breach Density</div>
                <div className="text-base font-bold text-amber-300">
                  {activeInspector.breachDensity.toFixed(3)}
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded p-2">
                <div className="text-[9px] text-slate-500 uppercase">24h Breach Events</div>
                <div className="text-base font-bold text-rose-400">
                  {activeInspector.breachCount}
                </div>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded p-2.5 text-[11px] text-slate-300 leading-relaxed">
              <div className="text-[9px] text-slate-500 uppercase mb-1">Primary Driver &amp; Remediation</div>
              {activeInspector.rootCause}
            </div>
          </div>
        </div>
      </div>
    </motion.section>
  );
};
