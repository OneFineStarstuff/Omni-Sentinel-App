import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Activity, AlertTriangle, Pause, Play, RefreshCw, Zap } from 'lucide-react';
import { telemetry } from '../../data/mockData';
import { telemetryService } from '../../services/telemetryService';

export interface GsriTrendPoint {
  timestampMs: number;
  gsri: number;
  ema: number;
  deltaDrift: number;
  source: 'WS_LIVE' | 'SIMULATED' | 'SPIKE_INJECT';
}

export interface GsriRealtimeTrendD3Props {
  warningThreshold?: number;
  criticalThreshold?: number;
  onSample?: (sample: GsriTrendPoint) => void;
}

const MAX_POINTS = 36;

function buildInitialSeries(baseGsri: number, baseDrift: number): GsriTrendPoint[] {
  const now = Date.now();
  const points: GsriTrendPoint[] = [];
  let ema = Math.max(0.08, Math.min(0.38, baseGsri));
  for (let i = 23; i >= 0; i -= 1) {
    const wave = Math.sin(i * 0.45) * 0.035 + Math.cos(i * 0.23) * 0.02;
    const raw = Math.max(0.05, Math.min(0.55, baseGsri + wave + (i === 5 ? 0.14 : 0)));
    ema = ema * 0.72 + raw * 0.28;
    points.push({
      timestampMs: now - i * 2500,
      gsri: Number(raw.toFixed(4)),
      ema: Number(ema.toFixed(4)),
      deltaDrift: Number(Math.max(0.005, baseDrift + Math.sin(i * 0.3) * 0.008).toFixed(4)),
      source: 'SIMULATED',
    });
  }
  return points;
}

export const GsriRealtimeTrendD3: React.FC<GsriRealtimeTrendD3Props> = ({
  warningThreshold = 0.40,
  criticalThreshold = 0.65,
  onSample,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const onSampleRef = useRef(onSample);
  onSampleRef.current = onSample;

  const [series, setSeries] = useState<GsriTrendPoint[]>(() =>
    buildInitialSeries(telemetry.g_sri, telemetry.delta_drift)
  );
  const [paused, setPaused] = useState(false);
  const [dimensions, setDimensions] = useState({ width: 760, height: 270 });
  const [hovered, setHovered] = useState<GsriTrendPoint | null>(null);
  const [wsLive, setWsLive] = useState(false);

  // Measure container width dynamically for responsive D3 rendering
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const w = Math.max(300, Math.floor(el.getBoundingClientRect().width));
      setDimensions({ width: w, height: w < 520 ? 220 : 270 });
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  // Subscribe to WebSocket frames when connected
  useEffect(() => {
    const unsubStatus = telemetryService.subscribeStatus((st) => {
      setWsLive(st === 'CONNECTED');
    });
    const unsubFrame = telemetryService.subscribe((frame) => {
      if (paused || typeof frame.g_sri !== 'number') return;
      const gSriVal = frame.g_sri;
      setSeries((prev) => {
        const lastEma = prev[prev.length - 1]?.ema ?? gSriVal;
        const point: GsriTrendPoint = {
          timestampMs: Date.now(),
          gsri: Number(gSriVal.toFixed(4)),
          ema: Number((lastEma * 0.7 + gSriVal * 0.3).toFixed(4)),
          deltaDrift: Number((frame.delta_drift ?? telemetry.delta_drift).toFixed(4)),
          source: 'WS_LIVE',
        };
        onSampleRef.current?.(point);
        return [...prev.slice(-(MAX_POINTS - 1)), point];
      });
    });
    return () => {
      unsubStatus();
      unsubFrame();
    };
  }, [paused]);

  // Simulated fallback real-time ticker when WS is not connected
  useEffect(() => {
    if (paused || wsLive) return;
    const id = window.setInterval(() => {
      setSeries((prev) => {
        const last = prev[prev.length - 1];
        const drift = (Math.random() - 0.48) * 0.055;
        const nextVal = Math.max(0.05, Math.min(0.72, (last?.gsri ?? telemetry.g_sri) + drift));
        const nextEma = (last?.ema ?? nextVal) * 0.72 + nextVal * 0.28;
        const point: GsriTrendPoint = {
          timestampMs: Date.now(),
          gsri: Number(nextVal.toFixed(4)),
          ema: Number(nextEma.toFixed(4)),
          deltaDrift: Number(
            Math.max(0.008, (last?.deltaDrift ?? telemetry.delta_drift) + (Math.random() - 0.5) * 0.008).toFixed(4)
          ),
          source: 'SIMULATED',
        };
        onSampleRef.current?.(point);
        return [...prev.slice(-(MAX_POINTS - 1)), point];
      });
    }, 2500);
    return () => window.clearInterval(id);
  }, [paused, wsLive]);

  const injectBreachSpike = () => {
    setSeries((prev) => {
      const lastEma = prev[prev.length - 1]?.ema ?? telemetry.g_sri;
      const spike = Number((criticalThreshold + 0.14).toFixed(4));
      const point: GsriTrendPoint = {
        timestampMs: Date.now(),
        gsri: Math.min(0.98, spike),
        ema: Number((lastEma * 0.55 + spike * 0.45).toFixed(4)),
        deltaDrift: 0.068,
        source: 'SPIKE_INJECT',
      };
      onSampleRef.current?.(point);
      return [...prev.slice(-(MAX_POINTS - 1)), point];
    });
  };

  const resetSeries = () => {
    const fresh = buildInitialSeries(telemetry.g_sri, telemetry.delta_drift);
    setSeries(fresh);
    onSampleRef.current?.(fresh[fresh.length - 1]);
  };

  const latest = series[series.length - 1];
  const posture = useMemo(() => {
    const v = latest?.gsri ?? 0;
    if (v >= criticalThreshold) return { label: 'CRITICAL BREACH', cls: 'text-rose-300 border-rose-500/70 bg-rose-950/60' };
    if (v >= warningThreshold) return { label: 'ELEVATED WATCH', cls: 'text-amber-300 border-amber-500/70 bg-amber-950/50' };
    return { label: 'NOMINAL', cls: 'text-emerald-300 border-emerald-500/60 bg-emerald-950/40' };
  }, [latest, warningThreshold, criticalThreshold]);

  // Draw D3.js trend chart
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl || series.length < 2) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const margin = { top: 20, right: 20, bottom: 28, left: 44 };
    const innerW = Math.max(120, dimensions.width - margin.left - margin.right);
    const innerH = Math.max(100, dimensions.height - margin.top - margin.bottom);

    const xExtent = d3.extent(series, (d) => d.timestampMs) as [number, number];
    const yMax = Math.max(0.85, criticalThreshold + 0.15, (d3.max(series, (d) => d.gsri) ?? 0.5) + 0.08);

    const xScale = d3.scaleTime().domain(xExtent).range([0, innerW]);
    const yScale = d3.scaleLinear().domain([0, Math.min(1.0, yMax)]).nice(5).range([innerH, 0]);

    const defs = svg.append('defs');
    const areaGrad = defs
      .append('linearGradient')
      .attr('id', 'gsri-d3-area-gradient')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    areaGrad.append('stop').attr('offset', '0%').attr('stop-color', '#22d3ee').attr('stop-opacity', 0.34);
    areaGrad.append('stop').attr('offset', '100%').attr('stop-color', '#0f172a').attr('stop-opacity', 0.02);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    // Shaded critical breach zone
    if (criticalThreshold < yScale.domain()[1]) {
      g.append('rect')
        .attr('x', 0)
        .attr('y', 0)
        .attr('width', innerW)
        .attr('height', Math.max(0, yScale(criticalThreshold)))
        .attr('fill', '#f43f5e')
        .attr('opacity', 0.08);
    }

    // Horizontal gridlines
    g.append('g')
      .attr('class', 'grid')
      .call(
        d3
          .axisLeft(yScale)
          .ticks(5)
          .tickSize(-innerW)
          .tickFormat(() => '')
      )
      .call((sel) => sel.select('.domain').remove())
      .call((sel) => sel.selectAll('line').attr('stroke', '#1e293b').attr('stroke-dasharray', '3,3'));

    // Threshold lines
    const drawThreshold = (val: number, color: string, label: string) => {
      if (val > yScale.domain()[1]) return;
      const y = yScale(val);
      g.append('line')
        .attr('x1', 0)
        .attr('x2', innerW)
        .attr('y1', y)
        .attr('y2', y)
        .attr('stroke', color)
        .attr('stroke-width', 1.4)
        .attr('stroke-dasharray', '5,4');
      g.append('text')
        .attr('x', innerW - 4)
        .attr('y', y - 4)
        .attr('text-anchor', 'end')
        .attr('fill', color)
        .attr('font-size', '9px')
        .attr('font-family', 'ui-monospace, monospace')
        .text(label);
    };

    drawThreshold(warningThreshold, '#f59e0b', `WARN ${warningThreshold.toFixed(2)}`);
    drawThreshold(criticalThreshold, '#f43f5e', `CRIT ${criticalThreshold.toFixed(2)}`);

    // Area under G-SRI curve
    const areaGen = d3
      .area<GsriTrendPoint>()
      .x((d) => xScale(d.timestampMs))
      .y0(innerH)
      .y1((d) => yScale(d.gsri))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(series)
      .attr('fill', 'url(#gsri-d3-area-gradient)')
      .attr('d', areaGen);

    // EMA trend curve
    const emaLine = d3
      .line<GsriTrendPoint>()
      .x((d) => xScale(d.timestampMs))
      .y((d) => yScale(d.ema))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(series)
      .attr('fill', 'none')
      .attr('stroke', '#a78bfa')
      .attr('stroke-width', 1.5)
      .attr('stroke-dasharray', '4,3')
      .attr('d', emaLine);

    // Primary G-SRI line
    const gsriLine = d3
      .line<GsriTrendPoint>()
      .x((d) => xScale(d.timestampMs))
      .y((d) => yScale(d.gsri))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(series)
      .attr('fill', 'none')
      .attr('stroke', '#22d3ee')
      .attr('stroke-width', 2.2)
      .attr('d', gsriLine);

    // Breach dot markers
    g.selectAll('circle.breach-dot')
      .data(series.filter((d) => d.gsri >= warningThreshold))
      .join('circle')
      .attr('class', 'breach-dot')
      .attr('cx', (d) => xScale(d.timestampMs))
      .attr('cy', (d) => yScale(d.gsri))
      .attr('r', (d) => (d.gsri >= criticalThreshold ? 4.5 : 3))
      .attr('fill', (d) => (d.gsri >= criticalThreshold ? '#f43f5e' : '#f59e0b'))
      .attr('stroke', '#020617')
      .attr('stroke-width', 1.2);

    // Latest pulse marker
    const lastPt = series[series.length - 1];
    g.append('circle')
      .attr('cx', xScale(lastPt.timestampMs))
      .attr('cy', yScale(lastPt.gsri))
      .attr('r', 5)
      .attr('fill', lastPt.gsri >= criticalThreshold ? '#f43f5e' : '#22d3ee')
      .attr('stroke', '#f8fafc')
      .attr('stroke-width', 1.5);

    // Axes
    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(xScale).ticks(5).tickFormat((d) => d3.timeFormat('%H:%M:%S')(d as Date)))
      .call((sel) => sel.select('.domain').attr('stroke', '#334155'))
      .call((sel) =>
        sel.selectAll('text').attr('fill', '#94a3b8').attr('font-size', '9px').attr('font-family', 'ui-monospace, monospace')
      );

    g.append('g')
      .call(d3.axisLeft(yScale).ticks(5).tickFormat((d) => Number(d).toFixed(2)))
      .call((sel) => sel.select('.domain').attr('stroke', '#334155'))
      .call((sel) =>
        sel.selectAll('text').attr('fill', '#94a3b8').attr('font-size', '9px').attr('font-family', 'ui-monospace, monospace')
      );

    // Interactive hover overlay using d3.bisector
    const bisect = d3.bisector<GsriTrendPoint, number>((d) => d.timestampMs).center;
    const focusLine = g
      .append('line')
      .attr('y1', 0)
      .attr('y2', innerH)
      .attr('stroke', '#64748b')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '2,2')
      .style('opacity', 0);

    g.append('rect')
      .attr('width', innerW)
      .attr('height', innerH)
      .attr('fill', 'transparent')
      .on('mousemove', (event) => {
        const [mx] = d3.pointer(event);
        const hoveredTime = xScale.invert(mx).getTime();
        const idx = bisect(series, hoveredTime);
        const pt = series[Math.max(0, Math.min(series.length - 1, idx))];
        focusLine.attr('x1', xScale(pt.timestampMs)).attr('x2', xScale(pt.timestampMs)).style('opacity', 1);
        setHovered(pt);
      })
      .on('mouseleave', () => {
        focusLine.style('opacity', 0);
        setHovered(null);
      });
  }, [series, dimensions, warningThreshold, criticalThreshold]);

  return (
    <section
      data-testid="gsri-realtime-d3-trend"
      className="bg-slate-900 border border-cyan-800/50 rounded-xl p-5 space-y-3 font-mono"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <Activity className="w-4 h-4 text-cyan-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-200">
              Real-Time D3.js Systemic Risk Index (G-SRI) Trend
            </h2>
            <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${posture.cls}`}>
              {posture.label}
            </span>
            <span
              className={`px-2 py-0.5 rounded border text-[10px] ${
                wsLive
                  ? 'border-emerald-600/70 bg-emerald-950/50 text-emerald-300'
                  : 'border-amber-700/70 bg-amber-950/40 text-amber-200'
              }`}
            >
              {wsLive ? 'LIVE WS STREAM' : 'SIMULATED STREAM'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Interactive D3.js area &amp; EMA smoothing curve with live breach markers and warning ({warningThreshold.toFixed(2)}) / critical ({criticalThreshold.toFixed(2)}) containment gates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <button
            type="button"
            data-testid="d3-gsri-pause-btn"
            onClick={() => setPaused((p) => !p)}
            className="min-h-[36px] px-3 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center gap-1.5"
          >
            {paused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-cyan-400" />}
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button
            type="button"
            data-testid="d3-gsri-spike-btn"
            onClick={injectBreachSpike}
            className="min-h-[36px] px-3 py-1 rounded-lg bg-rose-950/60 hover:bg-rose-900 border border-rose-600/80 text-rose-200 font-bold flex items-center gap-1.5"
          >
            <Zap className="w-3.5 h-3.5" /> Simulate Breach Spike
          </button>
          <button
            type="button"
            data-testid="d3-gsri-reset-btn"
            onClick={resetSeries}
            className="min-h-[36px] px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 flex items-center gap-1"
            aria-label="Reset G-SRI D3 trend"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Live readout strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-slate-950/70 border border-slate-800 rounded-lg px-3 py-2">
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-slate-400">
            Current G-SRI:{' '}
            <strong
              data-testid="d3-gsri-current-value"
              className={
                (latest?.gsri ?? 0) >= criticalThreshold
                  ? 'text-rose-300'
                  : (latest?.gsri ?? 0) >= warningThreshold
                  ? 'text-amber-300'
                  : 'text-cyan-300'
              }
            >
              {(latest?.gsri ?? 0).toFixed(4)}
            </strong>
          </span>
          <span className="text-slate-400">
            EMA Smooth: <strong className="text-violet-300">{(latest?.ema ?? 0).toFixed(4)}</strong>
          </span>
          <span className="text-slate-400">
            Δ_drift: <strong className="text-emerald-300">{(latest?.deltaDrift ?? 0).toFixed(4)}</strong>
          </span>
        </div>
        {hovered ? (
          <div className="text-[10px] text-cyan-200 flex items-center gap-2">
            {hovered.gsri >= criticalThreshold && <AlertTriangle className="w-3 h-3 text-rose-400" />}
            <span>
              {new Date(hovered.timestampMs).toISOString().slice(11, 19)} UTC • G-SRI {hovered.gsri.toFixed(4)} • EMA {hovered.ema.toFixed(4)} ({hovered.source})
            </span>
          </div>
        ) : (
          <div className="text-[10px] text-slate-500">Hover chart to inspect samples • {series.length} pts</div>
        )}
      </div>

      <div ref={containerRef} className="w-full overflow-hidden">
        <svg
          ref={svgRef}
          width={dimensions.width}
          height={dimensions.height}
          role="img"
          aria-label="Real-time D3.js Global Systemic Risk Index trend chart"
          className="block w-full"
        />
      </div>
    </section>
  );
};
