import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  Activity,
  CheckCircle2,
  Filter,
  Pause,
  Play,
  Radar,
  ShieldAlert,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';

export type AttackVectorType =
  | 'Prompt Injection'
  | 'Weight Exfiltration'
  | 'Agent Collusion'
  | 'Nonce Replay'
  | 'Supply Chain'
  | 'Side-Channel'
  | 'Reward Hacking';

export type AnomalySeverity = 'INFO' | 'WARN' | 'HIGH' | 'CRITICAL';

export interface TimelineBucket {
  ts: Date;
  label: string;
  totalAttacks: number;
  blockedAttacks: number;
  anomalyScore: number; // 0..1
  byVector: Record<AttackVectorType, number>;
}

export interface AnomalyDetectionEvent {
  id: string;
  ts: Date;
  vector: AttackVectorType;
  severity: AnomalySeverity;
  cluster: string;
  score: number; // 0..1
  confidence: number; // 0..100
  summary: string;
  mitigated: boolean;
}

const ALL_VECTORS: AttackVectorType[] = [
  'Prompt Injection',
  'Weight Exfiltration',
  'Agent Collusion',
  'Nonce Replay',
  'Supply Chain',
  'Side-Channel',
  'Reward Hacking',
];

const CLUSTERS = ['EU-FRA-01', 'US-GOV-02', 'APAC-TYO-03', 'CH-GVA-04', 'UK-LON-05', 'NO-OSL-06'];

const SEVERITY_COLORS: Record<AnomalySeverity, string> = {
  INFO: '#38bdf8',
  WARN: '#facc15',
  HIGH: '#fb923c',
  CRITICAL: '#f43f5e',
};

function makeEmptyVectorMap(): Record<AttackVectorType, number> {
  return {
    'Prompt Injection': 0,
    'Weight Exfiltration': 0,
    'Agent Collusion': 0,
    'Nonce Replay': 0,
    'Supply Chain': 0,
    'Side-Channel': 0,
    'Reward Hacking': 0,
  };
}

function generateInitialData(points = 48): {
  buckets: TimelineBucket[];
  events: AnomalyDetectionEvent[];
} {
  const now = Date.now();
  const buckets: TimelineBucket[] = [];
  const events: AnomalyDetectionEvent[] = [];

  for (let i = points - 1; i >= 0; i--) {
    const ts = new Date(now - i * 30_000);
    const byVector = makeEmptyVectorMap();
    let total = 0;
    ALL_VECTORS.forEach((v, vi) => {
      const wave = Math.sin((i + vi * 2.1) * 0.35) * 0.5 + 0.5;
      const base = v === 'Prompt Injection' ? 9 : v === 'Nonce Replay' ? 6 : 4;
      const val = Math.max(0, Math.round(base * wave + (Math.random() * 4)));
      byVector[v] = val;
      total += val;
    });
    const blocked = Math.max(0, total - Math.floor(Math.random() * 3));
    const anomalyScore = Number(
      Math.min(0.99, Math.max(0.08, 0.18 + (total / 60) * 0.48 + (Math.random() - 0.5) * 0.18)).toFixed(3)
    );
    buckets.push({
      ts,
      label: ts.toISOString().slice(11, 19),
      totalAttacks: total,
      blockedAttacks: blocked,
      anomalyScore,
      byVector,
    });

    if (anomalyScore >= 0.56 || i % 11 === 4) {
      const severity: AnomalySeverity =
        anomalyScore >= 0.78
          ? 'CRITICAL'
          : anomalyScore >= 0.62
          ? 'HIGH'
          : anomalyScore >= 0.45
          ? 'WARN'
          : 'INFO';
      const vector = ALL_VECTORS[(i * 3 + Math.floor(Math.random() * 3)) % ALL_VECTORS.length];
      events.push({
        id: `ANM-${String(points - i).padStart(3, '0')}`,
        ts,
        vector,
        severity,
        cluster: CLUSTERS[(i * 2) % CLUSTERS.length],
        score: anomalyScore,
        confidence: Math.round(78 + Math.random() * 20),
        summary: `${vector} spike detected via semantic & entropy telemetry (${(anomalyScore * 100).toFixed(0)}% anomaly index).`,
        mitigated: severity === 'INFO' || Math.random() > 0.55,
      });
    }
  }

  return { buckets, events: events.reverse().slice(0, 24) };
}

export interface AttackVectorAnomalyTimelineD3Props {
  height?: number;
  title?: string;
}

export const AttackVectorAnomalyTimelineD3: React.FC<AttackVectorAnomalyTimelineD3Props> = ({
  height = 290,
  title = 'Real-Time Attack Vector & Anomaly Detection Timeline (D3.js)',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [width, setWidth] = useState<number>(860);
  const [isStreaming, setIsStreaming] = useState<boolean>(true);
  const [timeframe, setTimeframe] = useState<'15m' | '1h' | '6h' | '24h'>('1h');
  const [selectedVector, setSelectedVector] = useState<AttackVectorType | 'ALL'>('ALL');
  const [selectedEvent, setSelectedEvent] = useState<AnomalyDetectionEvent | null>(null);
  const [hovered, setHovered] = useState<{
    bucket: TimelineBucket;
    x: number;
    y: number;
  } | null>(null);

  const initial = useMemo(() => generateInitialData(48), []);
  const [buckets, setBuckets] = useState<TimelineBucket[]>(initial.buckets);
  const [events, setEvents] = useState<AnomalyDetectionEvent[]>(initial.events);
  const seqRef = useRef<number>(initial.events.length + 100);

  // Responsive container width observer
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 120) {
          setWidth(Math.floor(entry.contentRect.width));
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Live streaming tick
  useEffect(() => {
    if (!isStreaming) return;
    const id = window.setInterval(() => {
      const ts = new Date();
      const byVector = makeEmptyVectorMap();
      let total = 0;
      ALL_VECTORS.forEach((v, vi) => {
        const wave = Math.sin(Date.now() / 5500 + vi) * 0.5 + 0.5;
        const burst = Math.random() < 0.08 ? 10 : 0;
        const val = Math.max(0, Math.round(3 + wave * 6 + Math.random() * 3 + burst));
        byVector[v] = val;
        total += val;
      });
      const blocked = Math.max(0, total - Math.floor(Math.random() * 2));
      const anomalyScore = Number(
        Math.min(0.99, Math.max(0.08, 0.16 + (total / 65) * 0.65 + (Math.random() - 0.5) * 0.12)).toFixed(3)
      );

      const newBucket: TimelineBucket = {
        ts,
        label: ts.toISOString().slice(11, 19),
        totalAttacks: total,
        blockedAttacks: blocked,
        anomalyScore,
        byVector,
      };

      setBuckets((prev) => [...prev.slice(-71), newBucket]);

      if (anomalyScore >= 0.52 || Math.random() < 0.25) {
        seqRef.current += 1;
        const severity: AnomalySeverity =
          anomalyScore >= 0.78
            ? 'CRITICAL'
            : anomalyScore >= 0.62
            ? 'HIGH'
            : anomalyScore >= 0.42
            ? 'WARN'
            : 'INFO';
        const peakVector = ALL_VECTORS.reduce((best, cur) =>
          byVector[cur] > byVector[best] ? cur : best
        );
        const ev: AnomalyDetectionEvent = {
          id: `ANM-${seqRef.current}`,
          ts,
          vector: peakVector,
          severity,
          cluster: CLUSTERS[Math.floor(Math.random() * CLUSTERS.length)],
          score: anomalyScore,
          confidence: Math.round(80 + Math.random() * 18),
          summary: `${peakVector} burst observed (${byVector[peakVector]} probes). Automated firewall response active.`,
          mitigated: false,
        };
        setEvents((prev) => [ev, ...prev].slice(0, 28));
      }
    }, 2500);

    return () => window.clearInterval(id);
  }, [isStreaming]);

  const visibleBuckets = useMemo(() => {
    const sliceLen =
      timeframe === '15m' ? 18 : timeframe === '1h' ? 36 : timeframe === '6h' ? 54 : 72;
    return buckets.slice(-sliceLen);
  }, [buckets, timeframe]);

  const visibleEvents = useMemo(() => {
    if (visibleBuckets.length === 0) return [];
    const minTs = visibleBuckets[0].ts.getTime();
    return events.filter(
      (ev) =>
        ev.ts.getTime() >= minTs &&
        (selectedVector === 'ALL' || ev.vector === selectedVector)
    );
  }, [events, visibleBuckets, selectedVector]);

  const toggleMitigate = (eventId: string) => {
    setEvents((prev) =>
      prev.map((ev) => (ev.id === eventId ? { ...ev, mitigated: !ev.mitigated } : ev))
    );
    setSelectedEvent((prev) =>
      prev && prev.id === eventId ? { ...prev, mitigated: !prev.mitigated } : prev
    );
  };

  // D3 rendering pipeline
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl || visibleBuckets.length === 0) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const margin = { top: 20, right: 48, bottom: 30, left: 44 };
    const innerW = Math.max(180, width - margin.left - margin.right);
    const innerH = Math.max(120, height - margin.top - margin.bottom);

    const defs = svg.append('defs');
    const areaGrad = defs
      .append('linearGradient')
      .attr('id', 'av-timeline-area-grad')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    areaGrad.append('stop').attr('offset', '0%').attr('stop-color', '#06b6d4').attr('stop-opacity', 0.42);
    areaGrad.append('stop').attr('offset', '100%').attr('stop-color', '#06b6d4').attr('stop-opacity', 0.03);

    const anomalyGrad = defs
      .append('linearGradient')
      .attr('id', 'av-anomaly-line-grad')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '100%')
      .attr('y2', '0%');
    anomalyGrad.append('stop').attr('offset', '0%').attr('stop-color', '#f59e0b');
    anomalyGrad.append('stop').attr('offset', '100%').attr('stop-color', '#f43f5e');

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const getVal = (b: TimelineBucket) =>
      selectedVector === 'ALL' ? b.totalAttacks : b.byVector[selectedVector];

    const xExtent = d3.extent(visibleBuckets, (d) => d.ts) as [Date, Date];
    const xScale = d3.scaleTime().domain(xExtent).range([0, innerW]);

    const yMax = Math.max(10, (d3.max(visibleBuckets, getVal) ?? 20) * 1.25);
    const yAttack = d3.scaleLinear().domain([0, yMax]).nice().range([innerH, 0]);
    const yAnomaly = d3.scaleLinear().domain([0, 1]).range([innerH, 0]);

    // Horizontal grid lines
    g.append('g')
      .attr('class', 'grid')
      .call(d3.axisLeft(yAttack).ticks(5).tickSize(-innerW).tickFormat(() => ''))
      .call((sel) => sel.select('.domain').remove())
      .call((sel) => sel.selectAll('line').attr('stroke', '#1e293b').attr('stroke-dasharray', '3,3'));

    // X Axis
    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(xScale).ticks(6).tickFormat((d) => d3.timeFormat('%H:%M:%S')(d as Date)))
      .call((sel) => sel.select('.domain').attr('stroke', '#334155'))
      .call((sel) => sel.selectAll('text').attr('fill', '#94a3b8').attr('font-size', '10px').attr('font-family', 'monospace'));

    // Left Y Axis (Attack Volume)
    g.append('g')
      .call(d3.axisLeft(yAttack).ticks(5))
      .call((sel) => sel.select('.domain').attr('stroke', '#334155'))
      .call((sel) => sel.selectAll('text').attr('fill', '#67e8f9').attr('font-size', '10px').attr('font-family', 'monospace'));

    // Right Y Axis (Anomaly Score)
    g.append('g')
      .attr('transform', `translate(${innerW},0)`)
      .call(d3.axisRight(yAnomaly).ticks(4).tickFormat((d) => `${Math.round(Number(d) * 100)}%`))
      .call((sel) => sel.select('.domain').attr('stroke', '#334155'))
      .call((sel) => sel.selectAll('text').attr('fill', '#fda4af').attr('font-size', '10px').attr('font-family', 'monospace'));

    // Anomaly threshold dashed rule at 0.65
    g.append('line')
      .attr('x1', 0)
      .attr('x2', innerW)
      .attr('y1', yAnomaly(0.65))
      .attr('y2', yAnomaly(0.65))
      .attr('stroke', '#f43f5e')
      .attr('stroke-opacity', 0.45)
      .attr('stroke-dasharray', '5,4');

    // Attack Volume Area
    const areaGen = d3
      .area<TimelineBucket>()
      .x((d) => xScale(d.ts))
      .y0(innerH)
      .y1((d) => yAttack(getVal(d)))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(visibleBuckets)
      .attr('fill', 'url(#av-timeline-area-grad)')
      .attr('d', areaGen);

    // Attack Volume Line
    const attackLine = d3
      .line<TimelineBucket>()
      .x((d) => xScale(d.ts))
      .y((d) => yAttack(getVal(d)))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(visibleBuckets)
      .attr('fill', 'none')
      .attr('stroke', '#22d3ee')
      .attr('stroke-width', 2)
      .attr('d', attackLine);

    // Anomaly Score Line
    const anomalyLine = d3
      .line<TimelineBucket>()
      .x((d) => xScale(d.ts))
      .y((d) => yAnomaly(d.anomalyScore))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(visibleBuckets)
      .attr('fill', 'none')
      .attr('stroke', 'url(#av-anomaly-line-grad)')
      .attr('stroke-width', 1.8)
      .attr('stroke-dasharray', '4,2')
      .attr('d', anomalyLine);

    // Discrete Anomaly Detection Event Markers
    g.selectAll('circle.anomaly-marker')
      .data(visibleEvents)
      .enter()
      .append('circle')
      .attr('class', 'anomaly-marker')
      .attr('cx', (d) => xScale(d.ts))
      .attr('cy', (d) => yAnomaly(d.score))
      .attr('r', (d) => (d.severity === 'CRITICAL' ? 6.5 : d.severity === 'HIGH' ? 5.2 : 4))
      .attr('fill', (d) => (d.mitigated ? '#10b981' : SEVERITY_COLORS[d.severity]))
      .attr('stroke', '#0f172a')
      .attr('stroke-width', 1.5)
      .style('cursor', 'pointer')
      .on('click', (_event, d) => {
        setSelectedEvent(d);
      });

    // Hover overlay for tooltip
    const bisect = d3.bisector<TimelineBucket, Date>((d) => d.ts).left;
    g.append('rect')
      .attr('width', innerW)
      .attr('height', innerH)
      .attr('fill', 'transparent')
      .on('mousemove', function (event) {
        const [mx] = d3.pointer(event);
        const dt = xScale.invert(mx);
        const idx = bisect(visibleBuckets, dt, 1);
        const left = visibleBuckets[idx - 1];
        const right = visibleBuckets[idx];
        const nearest =
          !right || (left && dt.getTime() - left.ts.getTime() < right.ts.getTime() - dt.getTime())
            ? left
            : right;
        if (nearest) {
          setHovered({
            bucket: nearest,
            x: xScale(nearest.ts) + margin.left,
            y: yAttack(getVal(nearest)) + margin.top,
          });
        }
      })
      .on('mouseleave', () => setHovered(null));
  }, [visibleBuckets, visibleEvents, width, height, selectedVector]);

  const unmitigatedCount = visibleEvents.filter((e) => !e.mitigated).length;
  const criticalCount = visibleEvents.filter((e) => e.severity === 'CRITICAL' && !e.mitigated).length;

  return (
    <section
      data-testid="attack-vector-anomaly-timeline"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 font-mono text-xs space-y-4"
    >
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Radar className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-bold text-slate-100 uppercase tracking-wide">{title}</h2>
            <StatusBadge
              status={criticalCount > 0 ? 'CRITICAL' : unmitigatedCount > 0 ? 'WARNING' : 'VERIFIED'}
              text={criticalCount > 0 ? `${criticalCount} CRIT OPEN` : `${unmitigatedCount} ACTIVE`}
              size="sm"
              live={isStreaming}
            />
          </div>
          <p className="text-[11px] text-slate-400">
            Dual-axis D3.js timeline plotting attack vector probe volume (cyan area) vs. anomaly index (amber–rose curve) &amp; clickable event markers — [SIMULATED].
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
            {(['15m', '1h', '6h', '24h'] as const).map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setTimeframe(tf)}
                className={`px-2 py-1 rounded text-[10px] transition-colors ${
                  timeframe === tf
                    ? 'bg-cyan-900/70 text-cyan-200 border border-cyan-600/70 font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="av-timeline-stream-toggle"
            onClick={() => setIsStreaming((prev) => !prev)}
            className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 font-bold ${
              isStreaming
                ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                : 'bg-slate-950 border-slate-700 text-slate-300'
            }`}
          >
            {isStreaming ? (
              <>
                <Pause className="w-3 h-3" /> Pause Stream
              </>
            ) : (
              <>
                <Play className="w-3 h-3" /> Resume Stream
              </>
            )}
          </button>
        </div>
      </div>

      {/* Attack Vector Filter Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] text-slate-500 flex items-center gap-1 mr-1">
          <Filter className="w-3 h-3" /> Vector:
        </span>
        <button
          type="button"
          onClick={() => setSelectedVector('ALL')}
          className={`px-2 py-1 rounded border text-[10px] ${
            selectedVector === 'ALL'
              ? 'bg-cyan-950 border-cyan-500 text-cyan-200 font-bold'
              : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
          }`}
        >
          All Vectors
        </button>
        {ALL_VECTORS.map((vec) => (
          <button
            key={vec}
            type="button"
            onClick={() => setSelectedVector(vec)}
            className={`px-2 py-1 rounded border text-[10px] ${
              selectedVector === vec
                ? 'bg-cyan-950 border-cyan-500 text-cyan-200 font-bold'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            {vec}
          </button>
        ))}
      </div>

      {/* D3 Chart Container */}
      <div ref={containerRef} className="relative w-full bg-slate-950/70 border border-slate-800 rounded-xl p-2 overflow-hidden">
        <svg ref={svgRef} width={width} height={height} className="block w-full" role="img" aria-label="D3.js attack vector and anomaly detection timeline" />

        {hovered && (
          <div
            className="pointer-events-none absolute z-20 bg-slate-950/95 border border-cyan-700/80 rounded-lg px-3 py-2 text-[10px] shadow-xl space-y-0.5"
            style={{
              left: Math.min(width - 190, Math.max(12, hovered.x + 10)),
              top: Math.max(10, hovered.y - 68),
            }}
          >
            <div className="text-cyan-300 font-bold">{hovered.bucket.label} UTC</div>
            <div className="text-slate-200">
              Probes ({selectedVector === 'ALL' ? 'All' : selectedVector}):{' '}
              <strong>
                {selectedVector === 'ALL'
                  ? hovered.bucket.totalAttacks
                  : hovered.bucket.byVector[selectedVector]}
              </strong>
            </div>
            <div className="text-emerald-300">Blocked: {hovered.bucket.blockedAttacks}</div>
            <div className="text-rose-300">
              Anomaly Index: {(hovered.bucket.anomalyScore * 100).toFixed(1)}%
            </div>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-cyan-400/70 inline-block" /> Attack Probes
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-0.5 bg-rose-400 inline-block" /> Anomaly Score (%)
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" /> Critical
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-orange-400 inline-block" /> High
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" /> Mitigated
          </span>
        </div>
        <span>Click any event dot to inspect or mitigate</span>
      </div>

      {/* Drilldown Event Strip */}
      {selectedEvent ? (
        <div className="bg-slate-950 border border-cyan-800/70 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <span className="font-bold text-slate-100">{selectedEvent.id}</span>
              <StatusBadge status={selectedEvent.mitigated ? 'VERIFIED' : selectedEvent.severity === 'CRITICAL' ? 'CRITICAL' : 'WARNING'} text={selectedEvent.mitigated ? 'MITIGATED' : selectedEvent.severity} size="sm" />
              <span className="text-cyan-300">{selectedEvent.vector}</span>
              <span className="text-slate-500">{selectedEvent.cluster} • {selectedEvent.ts.toISOString().slice(11, 19)}Z</span>
            </div>
            <p className="text-[11px] text-slate-300">{selectedEvent.summary} Confidence: {selectedEvent.confidence}%.</p>
          </div>
          <button
            type="button"
            onClick={() => toggleMitigate(selectedEvent.id)}
            className={`px-3 py-1.5 rounded-lg border font-bold shrink-0 flex items-center gap-1.5 ${
              selectedEvent.mitigated
                ? 'bg-slate-900 border-slate-700 text-slate-300'
                : 'bg-emerald-700 hover:bg-emerald-600 border-emerald-500 text-white'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {selectedEvent.mitigated ? 'Reopen Event' : 'Mark Mitigated'}
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2 text-[11px] text-slate-500 bg-slate-950/60 border border-slate-800/70 rounded-lg px-3 py-2">
          <Activity className="w-3.5 h-3.5 text-cyan-400" />
          Showing {visibleEvents.length} anomaly detection events in the active {timeframe} window.
        </div>
      )}
    </section>
  );
};

export default AttackVectorAnomalyTimelineD3;
