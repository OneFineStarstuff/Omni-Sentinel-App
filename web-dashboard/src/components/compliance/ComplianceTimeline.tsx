import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as d3 from 'd3';
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Filter,
  GitCommit,
  FileCheck2,
} from 'lucide-react';

export interface ComplianceTimelineEvent {
  id: string;
  date: string; // ISO date string within last 90 days
  title: string;
  framework: string;
  category: 'AUDIT_MILESTONE' | 'STATUS_DRIFT' | 'REMEDIATION' | 'ATTESTATION';
  severity: 'NOMINAL' | 'WARNING' | 'CRITICAL';
  deltaDrift: number;
  deltaOscal: number;
  pqcSeal: string;
  detail: string;
}

function generate90DayTimelineEvents(): ComplianceTimelineEvent[] {
  const now = new Date('2026-11-14T09:00:00Z').getTime();
  const dayMs = 86400000;

  const raw: (Omit<ComplianceTimelineEvent, 'date'> & { daysAgo: number })[] = [
    {
      id: 'EVT-01',
      daysAgo: 86,
      title: 'OSCAL 1.1.2 Baseline v4.0 Certified',
      framework: 'NIST AI RMF 1.0 / ISO 42001',
      category: 'AUDIT_MILESTONE',
      severity: 'NOMINAL',
      deltaDrift: 0.018,
      deltaOscal: 0.000,
      pqcSeal: 'ML-DSA-87: 0x91aa...21f0',
      detail: 'Quarterly external assessment confirmed 100% control parity across all 10 GIEN domains.',
    },
    {
      id: 'EVT-02',
      daysAgo: 74,
      title: 'EU AI Act GPAI Code Alignment Audit',
      framework: 'EU AI Act (Reg. 2024/1689)',
      category: 'ATTESTATION',
      severity: 'NOMINAL',
      deltaDrift: 0.021,
      deltaOscal: -0.002,
      pqcSeal: 'ML-DSA-87: 0x33bb...88c2',
      detail: 'Articles 51–55 transparency dossier anchored to S3 Object Lock COMPLIANCE vault.',
    },
    {
      id: 'EVT-03',
      daysAgo: 62,
      title: 'Minor Semantic Drift Excursion (Δ_drift)',
      framework: 'NIST AI 600-1 / CFE-1.0',
      category: 'STATUS_DRIFT',
      severity: 'WARNING',
      deltaDrift: 0.047,
      deltaOscal: -0.009,
      pqcSeal: 'ML-DSA-87: 0x77cd...41a9',
      detail: 'StaR-MoE sparse gating router exhibited transient semantic variance under multi-lingual bursts.',
    },
    {
      id: 'EVT-04',
      daysAgo: 58,
      title: 'StaR-MoE Constitutional Clamp Deployed',
      framework: 'Protocol SGR-028',
      category: 'REMEDIATION',
      severity: 'NOMINAL',
      deltaDrift: 0.024,
      deltaOscal: 0.000,
      pqcSeal: 'ML-DSA-87: 0x55ef...091b',
      detail: 'Automated router temperature re-weighting restored semantic drift below 0.025 rad/hr.',
    },
    {
      id: 'EVT-05',
      daysAgo: 45,
      title: 'Basel IV & SR 26-2 Stress Drill Passed',
      framework: 'Basel III/IV & Fed SR 26-2',
      category: 'AUDIT_MILESTONE',
      severity: 'NOMINAL',
      deltaDrift: 0.022,
      deltaOscal: 0.000,
      pqcSeal: 'SLH-DSA: 0x82f1...e402',
      detail: 'SDT Panels 13–15 confirmed zero contagion cascades under 10x synthetic liquidity shock.',
    },
    {
      id: 'EVT-06',
      daysAgo: 31,
      title: 'HKMA AI² & MAS FEAT Fairness ZKP Batch',
      framework: 'HKMA AI² / MAS FEAT',
      category: 'ATTESTATION',
      severity: 'NOMINAL',
      deltaDrift: 0.026,
      deltaOscal: -0.003,
      pqcSeal: 'ML-DSA-87: 0x61ab...77de',
      detail: 'SnarkPack batch #412 verified demographic parity ratio 0.964 with zero PII exposure.',
    },
    {
      id: 'EVT-07',
      daysAgo: 18,
      title: 'DORA Art. 16 Multi-Cloud Failover Variance',
      framework: 'DORA / NIS2',
      category: 'STATUS_DRIFT',
      severity: 'WARNING',
      deltaDrift: 0.052,
      deltaOscal: -0.012,
      pqcSeal: 'ML-DSA-87: 0x44da...911c',
      detail: 'EU-Central compute concentration index temporarily spiked to 0.365 during region maintenance.',
    },
    {
      id: 'EVT-08',
      daysAgo: 14,
      title: 'PQC Key Rotation (ML-KEM-1024 / ML-DSA-87)',
      framework: 'NIST FIPS 203/204/205',
      category: 'AUDIT_MILESTONE',
      severity: 'NOMINAL',
      deltaDrift: 0.029,
      deltaOscal: -0.004,
      pqcSeal: 'ML-DSA-87: 0x19bc...c208',
      detail: 'Zero-downtime cryptographic key ceremony completed across 14,291 enclave nodes.',
    },
    {
      id: 'EVT-09',
      daysAgo: 5,
      title: 'GIEN-ZTAI-02 Region 4 vTPM Density Breach',
      framework: 'NIST SP 800-193 / SEC 17a-4',
      category: 'STATUS_DRIFT',
      severity: 'CRITICAL',
      deltaDrift: 0.078,
      deltaOscal: -0.015,
      pqcSeal: 'ML-DSA-87: 0xe840...55a1',
      detail: 'RTEE attestation density fell to 98.71% in Region 4; Envoy circuit breaker rerouted 42% traffic.',
    },
    {
      id: 'EVT-10',
      daysAgo: 0,
      title: '24h Supervisory Briefing & S3 WORM Batch #10',
      framework: 'CFE-1.0 / Protocol SGR-028',
      category: 'REMEDIATION',
      severity: 'WARNING',
      deltaDrift: 0.054,
      deltaOscal: -0.015,
      pqcSeal: 'ML-DSA-87: 0xde1a...0010',
      detail: 'Hot-patch remediation at 78% completion; WORM Object Lock COMPLIANCE batch #10 verified nominal.',
    },
  ];

  return raw.map((r) => ({
    ...r,
    date: new Date(now - r.daysAgo * dayMs).toISOString(),
  }));
}

export const ComplianceTimeline: React.FC = () => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const events = useMemo(() => generate90DayTimelineEvents(), []);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedEvent, setSelectedEvent] = useState<ComplianceTimelineEvent>(
    events[events.length - 2]
  );

  const filteredEvents = useMemo(() => {
    if (selectedCategory === 'ALL') return events;
    return events.filter((e) => e.category === selectedCategory);
  }, [events, selectedCategory]);

  useEffect(() => {
    if (!svgRef.current) return;
    const width = 880;
    const height = 220;
    const margin = { top: 28, right: 32, bottom: 42, left: 48 };

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const parsedDates = events.map((e) => new Date(e.date));
    const minDate = d3.min(parsedDates) || new Date(Date.now() - 90 * 86400000);
    const maxDate = d3.max(parsedDates) || new Date();

    const xScale = d3
      .scaleTime()
      .domain([d3.timeDay.offset(minDate, -2), d3.timeDay.offset(maxDate, 2)])
      .range([margin.left, width - margin.right]);

    const yScale = d3
      .scaleLinear()
      .domain([0, 0.1])
      .range([height - margin.bottom, margin.top]);

    // Grid lines
    svg
      .append('g')
      .attr('stroke', '#1e293b')
      .attr('stroke-dasharray', '3,3')
      .selectAll('line')
      .data(yScale.ticks(4))
      .join('line')
      .attr('x1', margin.left)
      .attr('x2', width - margin.right)
      .attr('y1', (d) => yScale(d))
      .attr('y2', (d) => yScale(d));

    // Statutory warning threshold line (0.050 Δ_drift)
    svg
      .append('line')
      .attr('x1', margin.left)
      .attr('x2', width - margin.right)
      .attr('y1', yScale(0.05))
      .attr('y2', yScale(0.05))
      .attr('stroke', '#f59e0b')
      .attr('stroke-width', 1.2)
      .attr('stroke-dasharray', '5,4');

    svg
      .append('text')
      .attr('x', width - margin.right - 4)
      .attr('y', yScale(0.05) - 5)
      .attr('text-anchor', 'end')
      .attr('fill', '#fbbf24')
      .attr('font-size', '9px')
      .attr('font-family', 'monospace')
      .text('Statutory Δ_drift Limit (0.050)');

    // Drift curve path across all events
    const lineGen = d3
      .line<ComplianceTimelineEvent>()
      .x((d) => xScale(new Date(d.date)))
      .y((d) => yScale(d.deltaDrift))
      .curve(d3.curveMonotoneX);

    svg
      .append('path')
      .datum(events)
      .attr('fill', 'none')
      .attr('stroke', '#22d3ee')
      .attr('stroke-width', 2)
      .attr('opacity', 0.75)
      .attr('d', lineGen);

    // Axes
    const xAxis = d3
      .axisBottom<Date>(xScale)
      .ticks(6)
      .tickFormat(d3.timeFormat('%b %d'));
    const yAxis = d3.axisLeft<number>(yScale).ticks(4).tickFormat(d3.format('.3f'));

    svg
      .append('g')
      .attr('transform', `translate(0,${height - margin.bottom})`)
      .call(xAxis)
      .attr('color', '#64748b')
      .selectAll('text')
      .attr('font-size', '10px')
      .attr('font-family', 'monospace');

    svg
      .append('g')
      .attr('transform', `translate(${margin.left},0)`)
      .call(yAxis)
      .attr('color', '#64748b')
      .selectAll('text')
      .attr('font-size', '10px')
      .attr('font-family', 'monospace');

    // Interactive milestone nodes
    const colorMap: Record<ComplianceTimelineEvent['severity'], string> = {
      NOMINAL: '#10b981',
      WARNING: '#f59e0b',
      CRITICAL: '#ef4444',
    };

    const nodes = svg
      .selectAll('g.timeline-node')
      .data(filteredEvents)
      .join('g')
      .attr('class', 'timeline-node')
      .attr('cursor', 'pointer')
      .attr('transform', (d) => `translate(${xScale(new Date(d.date))},${yScale(d.deltaDrift)})`)
      .on('click', (_, d) => {
        setSelectedEvent(d);
      });

    nodes
      .append('circle')
      .attr('r', (d) => (d.id === selectedEvent?.id ? 9 : 6))
      .attr('fill', (d) => colorMap[d.severity])
      .attr('stroke', (d) => (d.id === selectedEvent?.id ? '#ffffff' : '#0f172a'))
      .attr('stroke-width', (d) => (d.id === selectedEvent?.id ? 2.5 : 1.5));

    nodes
      .append('text')
      .attr('y', -11)
      .attr('text-anchor', 'middle')
      .attr('fill', '#cbd5e1')
      .attr('font-size', '9px')
      .attr('font-family', 'monospace')
      .text((d) => d.id);
  }, [events, filteredEvents, selectedEvent]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 font-mono text-xs space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              90-Day D3 Compliance Audit &amp; Drift Timeline
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
              D3.js Interactive
            </span>
          </div>
          <p className="text-slate-400 mt-1">
            Visualizes historical compliance milestones, semantic drift excursions (Δ_drift), OSCAL diffs, and cryptographic remediations over the trailing 90 days.
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <Filter className="w-3.5 h-3.5 text-slate-500 mr-1" />
          {['ALL', 'AUDIT_MILESTONE', 'STATUS_DRIFT', 'REMEDIATION', 'ATTESTATION'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-2 py-1 rounded text-[10px] border transition-colors ${
                selectedCategory === cat
                  ? 'bg-cyan-950 text-cyan-300 border-cyan-600 font-bold'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {cat.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Responsive D3 Timeline SVG */}
      <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 overflow-x-auto">
        <svg ref={svgRef} viewBox="0 0 880 220" className="w-full min-w-[680px] h-auto" />
      </div>

      {/* Selected Event Drilldown Card */}
      {selectedEvent && (
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 flex flex-col md:flex-row justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              {selectedEvent.severity === 'NOMINAL' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : selectedEvent.severity === 'WARNING' ? (
                <AlertTriangle className="w-4 h-4 text-amber-400" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-rose-400" />
              )}
              <span className="text-slate-100 font-bold text-sm">{selectedEvent.title}</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300">
                {selectedEvent.framework}
              </span>
            </div>
            <p className="text-slate-400 leading-relaxed">{selectedEvent.detail}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-2 gap-3 shrink-0 text-[11px]">
            <div className="bg-slate-900 border border-slate-800 rounded p-2">
              <div className="text-slate-500 text-[9px] uppercase">Date (UTC)</div>
              <div className="text-slate-200 font-bold">
                {selectedEvent.date.slice(0, 10)}
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded p-2">
              <div className="text-slate-500 text-[9px] uppercase">Δ_drift / Δ_OSCAL</div>
              <div className="text-amber-300 font-bold">
                {selectedEvent.deltaDrift.toFixed(3)} / {selectedEvent.deltaOscal.toFixed(3)}
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded p-2 col-span-2">
              <div className="text-slate-500 text-[9px] uppercase flex items-center gap-1">
                <GitCommit className="w-3 h-3 text-emerald-400" /> PQC Seal
              </div>
              <div className="text-emerald-300 truncate">{selectedEvent.pqcSeal}</div>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1">
        <span className="flex items-center gap-1">
          <FileCheck2 className="w-3.5 h-3.5 text-cyan-400" />
          Click any milestone circle in the timeline above to inspect PQC seal &amp; OSCAL drift diff.
        </span>
        <span>Showing {filteredEvents.length} of {events.length} 90-day governance checkpoints</span>
      </div>
    </div>
  );
};
