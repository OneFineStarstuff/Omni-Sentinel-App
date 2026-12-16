import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { motion, AnimatePresence } from 'framer-motion';

interface RiskPoint {
  time: string;
  value: number;
}

export const D3RiskHeatmap = ({
  data,
  width = 600,
  height = 200,
}: {
  data: RiskPoint[];
  width?: number;
  height?: number;
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [measuredWidth, setMeasuredWidth] = useState<number>(width);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateWidth = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) setMeasuredWidth(Math.round(rect.width));
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);

  const margin = { top: 20, right: 20, bottom: 30, left: 46 };
  const w = Math.max(320, measuredWidth || width);
  const h = height;
  const innerWidth = Math.max(120, w - margin.left - margin.right);
  const innerHeight = Math.max(80, h - margin.top - margin.bottom);

  const chart = useMemo(() => {
    if (!data || data.length === 0) return null;

    const times = data.map((d) => new Date(d.time));
    const extent = d3.extent(times) as [Date, Date];
    const maxVal = Math.max(0.2, (d3.max(data, (d) => d.value) ?? 0.2) * 1.2);

    const x = d3.scaleTime().domain(extent).range([0, innerWidth]);
    const y = d3.scaleLinear().domain([0, maxVal]).range([innerHeight, 0]);

    const lineGen = d3
      .line<RiskPoint>()
      .x((d) => x(new Date(d.time)))
      .y((d) => y(d.value))
      .curve(d3.curveMonotoneX);

    const areaGen = d3
      .area<RiskPoint>()
      .x((d) => x(new Date(d.time)))
      .y0(innerHeight)
      .y1((d) => y(d.value))
      .curve(d3.curveMonotoneX);

    const dangerY = y(0.15);
    const dangerHeight = Math.max(0, dangerY);

    const xTicks = x.ticks(5).map((d) => ({
      pos: x(d),
      label: d3.timeFormat('%H:%M')(d),
    }));

    const yTicks = y.ticks(5).map((v) => ({
      pos: y(v),
      label: d3.format('.2f')(v),
    }));

    const spikePoints = data
      .filter((d) => d.value > 0.15)
      .map((d) => ({
        key: d.time,
        cx: x(new Date(d.time)),
        cy: y(d.value),
        value: d.value,
      }));

    return {
      linePath: lineGen(data) || '',
      areaPath: areaGen(data) || '',
      dangerHeight,
      xTicks,
      yTicks,
      spikePoints,
      rangeKey: `${data.length}-${data[0]?.time ?? ''}-${data[data.length - 1]?.time ?? ''}`,
    };
  }, [data, innerHeight, innerWidth]);

  if (!chart) {
    return (
      <div ref={containerRef} className="w-full h-full min-h-[200px] flex items-center justify-center text-xs font-mono text-slate-500">
        Awaiting telemetry window...
      </div>
    );
  }

  return (
    <div ref={containerRef} className="w-full h-full min-h-[200px]">
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="w-full h-auto overflow-visible">
        <defs>
          <linearGradient id="d3RiskAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.28} />
            <stop offset="100%" stopColor="#06b6d4" stopOpacity={0.0} />
          </linearGradient>
        </defs>

        <g transform={`translate(${margin.left},${margin.top})`}>
          {/* Horizontal grid lines */}
          <g stroke="#334155" strokeDasharray="3,3" strokeOpacity={0.35}>
            {chart.yTicks.map((t, idx) => (
              <motion.line
                key={`grid-${idx}`}
                x1={0}
                x2={innerWidth}
                animate={{ y1: t.pos, y2: t.pos }}
                transition={{ duration: 0.35 }}
              />
            ))}
          </g>

          {/* Danger Zone (> 0.15 p(doom)) */}
          {chart.dangerHeight > 0 && (
            <motion.rect
              x={0}
              y={0}
              width={innerWidth}
              animate={{ height: chart.dangerHeight }}
              transition={{ duration: 0.35 }}
              fill="#ef4444"
              opacity={0.12}
            />
          )}

          {/* Area under trend line */}
          <motion.path
            animate={{ d: chart.areaPath }}
            transition={{ duration: 0.45, ease: 'easeInOut' }}
            fill="url(#d3RiskAreaGrad)"
          />

          {/* Trend line with Framer Motion path transition */}
          <motion.path
            key={chart.rangeKey}
            d={chart.linePath}
            fill="none"
            stroke="#06b6d4"
            strokeWidth={2.2}
            initial={{ pathLength: 0.15, opacity: 0.6 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
          />

          {/* Spike points */}
          <AnimatePresence>
            {chart.spikePoints.map((pt) => (
              <motion.circle
                key={pt.key}
                initial={{ r: 0, opacity: 0 }}
                animate={{ cx: pt.cx, cy: pt.cy, r: 4.5, opacity: 1 }}
                exit={{ r: 0, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                fill="#ef4444"
                stroke="#fee2e2"
                strokeWidth={1.2}
              />
            ))}
          </AnimatePresence>

          {/* X Axis */}
          <g transform={`translate(0,${innerHeight})`}>
            <line x1={0} x2={innerWidth} y1={0} y2={0} stroke="#64748b" />
            {chart.xTicks.map((t, idx) => (
              <g key={`xt-${idx}`} transform={`translate(${t.pos},0)`}>
                <line y2={5} stroke="#64748b" />
                <text y={17} textAnchor="middle" fill="#64748b" fontSize="10px" fontFamily="monospace">
                  {t.label}
                </text>
              </g>
            ))}
          </g>

          {/* Y Axis */}
          <g>
            <line x1={0} x2={0} y1={0} y2={innerHeight} stroke="#64748b" />
            {chart.yTicks.map((t, idx) => (
              <g key={`yt-${idx}`} transform={`translate(0,${t.pos})`}>
                <line x2={-5} stroke="#64748b" />
                <text x={-8} dy="0.32em" textAnchor="end" fill="#64748b" fontSize="10px" fontFamily="monospace">
                  {t.label}
                </text>
              </g>
            ))}
          </g>
        </g>
      </svg>
    </div>
  );
};
