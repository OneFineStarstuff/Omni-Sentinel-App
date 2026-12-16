import React, { useMemo, useState } from 'react';
import * as d3 from 'd3';
import { motion, AnimatePresence } from 'framer-motion';
import { TrendingUp, AlertTriangle, CheckCircle2, Activity, RefreshCw } from 'lucide-react';

export interface SsysDailyPoint {
  dayOffset: number; // -(lookbackDays-1) .. 0 for historical, +1 .. +7 for forecast
  date: Date;
  dateLabel: string;
  observed: number | null;
  regression: number;
  upperCi: number;
  lowerCi: number;
  residual: number | null;
}

interface SsysDriftRegressionChartProps {
  currentSsys?: number;
}

type TrajectoryMode = 'BASELINE' | 'CONTAGION_DRIFT';
type LookbackDays = 7 | 14 | 30 | 90;

function computeOrdinaryLeastSquares(points: { x: number; y: number }[]) {
  const n = points.length;
  if (n < 2) {
    return { slope: 0, intercept: points[0]?.y ?? 0.284, r2: 0, stdErr: 0.01 };
  }
  const sumX = points.reduce((acc, p) => acc + p.x, 0);
  const sumY = points.reduce((acc, p) => acc + p.y, 0);
  const meanX = sumX / n;
  const meanY = sumY / n;

  let num = 0;
  let den = 0;
  for (const p of points) {
    const dx = p.x - meanX;
    num += dx * (p.y - meanY);
    den += dx * dx;
  }

  const slope = den === 0 ? 0 : num / den;
  const intercept = meanY - slope * meanX;

  let ssTot = 0;
  let ssRes = 0;
  for (const p of points) {
    const pred = slope * p.x + intercept;
    ssTot += (p.y - meanY) ** 2;
    ssRes += (p.y - pred) ** 2;
  }

  const r2 = ssTot === 0 ? 1 : Math.max(0, 1 - ssRes / ssTot);
  const stdErr = n > 2 ? Math.sqrt(ssRes / (n - 2)) : 0.01;

  return { slope, intercept, r2, stdErr };
}

export const SsysDriftRegressionChart: React.FC<SsysDriftRegressionChartProps> = ({
  currentSsys = 0.284,
}) => {
  const [mode, setMode] = useState<TrajectoryMode>('BASELINE');
  const [lookbackDays, setLookbackDays] = useState<LookbackDays>(30);
  const [hoveredPoint, setHoveredPoint] = useState<SsysDailyPoint | null>(null);

  const WARNING_CEILING = 0.35;
  const CRITICAL_FLOOR = 0.5;

  const { allPoints, historicalPoints, ols } = useMemo(() => {
    const anchorDate = new Date('2026-11-18T09:00:00Z').getTime();
    const dayMs = 86400000;

    const minOffset = -(lookbackDays - 1);
    const rawObs: { x: number; y: number }[] = [];
    for (let i = minOffset; i <= 0; i++) {
      const t = i - minOffset;
      const span = Math.max(1, lookbackDays - 1);
      const deterministicWave =
        Math.sin(t * 0.45) * 0.008 + Math.cos(t * 0.23) * 0.005;

      let value: number;
      if (mode === 'BASELINE') {
        const start = Math.max(0.16, currentSsys - 0.028 * (lookbackDays / 30));
        const trend = (currentSsys - start) * (t / span);
        value = start + trend + (i === 0 ? 0 : deterministicWave);
      } else {
        const start = Math.max(0.18, currentSsys - 0.045 * (lookbackDays / 30));
        const escalatedCurrent = Math.max(currentSsys, 0.326);
        const exponentialLift = ((t / span) ** 1.35) * (escalatedCurrent - start);
        value = start + exponentialLift + (i === 0 ? 0 : deterministicWave * 1.15);
      }
      rawObs.push({ x: i, y: Number(Math.max(0.05, Math.min(0.84, value)).toFixed(4)) });
    }

    const regressionStats = computeOrdinaryLeastSquares(rawObs);

    const series: SsysDailyPoint[] = [];
    for (let dayOffset = minOffset; dayOffset <= 7; dayOffset++) {
      const date = new Date(anchorDate + dayOffset * dayMs);
      const dateLabel = date.toISOString().slice(0, 10);
      const regVal = regressionStats.slope * dayOffset + regressionStats.intercept;
      const horizonFactor = dayOffset > 0 ? 1 + dayOffset * 0.14 : 1;
      const band = Math.max(0.009, regressionStats.stdErr * 1.96 * horizonFactor);

      const obsMatch = rawObs.find((o) => o.x === dayOffset);
      const observed = obsMatch ? obsMatch.y : null;

      series.push({
        dayOffset,
        date,
        dateLabel,
        observed,
        regression: Number(Math.max(0, regVal).toFixed(4)),
        upperCi: Number(Math.min(0.85, regVal + band).toFixed(4)),
        lowerCi: Number(Math.max(0, regVal - band).toFixed(4)),
        residual: observed !== null ? Number((observed - regVal).toFixed(4)) : null,
      });
    }

    return {
      allPoints: series,
      historicalPoints: series.filter((p) => p.observed !== null),
      ols: regressionStats,
    };
  }, [currentSsys, lookbackDays, mode]);

  const predictedBreachDays = useMemo(() => {
    if (ols.slope <= 0.0001) return null;
    const currentPred = ols.intercept;
    if (currentPred >= WARNING_CEILING) return 0;
    const days = (WARNING_CEILING - currentPred) / ols.slope;
    return Number(days.toFixed(1));
  }, [ols]);

  const width = 920;
  const height = 310;
  const margin = { top: 26, right: 36, bottom: 42, left: 56 };

  const chartGeometry = useMemo(() => {
    const xScale = d3
      .scaleTime()
      .domain([allPoints[0].date, allPoints[allPoints.length - 1].date])
      .range([margin.left, width - margin.right]);

    const yMax = Math.max(
      0.42,
      d3.max(allPoints, (d) => Math.max(d.observed ?? 0, d.upperCi)) ?? 0.42
    );
    const yMin = Math.max(
      0.08,
      (d3.min(allPoints, (d) => Math.min(d.observed ?? d.lowerCi, d.lowerCi)) ?? 0.2) - 0.025
    );

    const yScale = d3
      .scaleLinear()
      .domain([yMin, yMax])
      .nice()
      .range([height - margin.bottom, margin.top]);

    const ciArea = d3
      .area<SsysDailyPoint>()
      .x((d) => xScale(d.date))
      .y0((d) => yScale(Math.max(yScale.domain()[0], d.lowerCi)))
      .y1((d) => yScale(Math.min(yScale.domain()[1], d.upperCi)))
      .curve(d3.curveMonotoneX);

    const regLine = d3
      .line<SsysDailyPoint>()
      .x((d) => xScale(d.date))
      .y((d) => yScale(d.regression));

    const obsLine = d3
      .line<SsysDailyPoint>()
      .x((d) => xScale(d.date))
      .y((d) => yScale(d.observed ?? d.regression))
      .curve(d3.curveMonotoneX);

    const todayPoint = allPoints.find((p) => p.dayOffset === 0);
    const todayX = todayPoint ? xScale(todayPoint.date) : width - margin.right;

    const xTicks = xScale.ticks(8).map((d) => ({
      x: xScale(d),
      label: d3.timeFormat('%b %d')(d),
    }));

    const yTicks = yScale.ticks(5).map((v) => ({
      y: yScale(v),
      label: d3.format('.3f')(v),
    }));

    const warningY =
      WARNING_CEILING <= yScale.domain()[1] && WARNING_CEILING >= yScale.domain()[0]
        ? yScale(WARNING_CEILING)
        : null;
    const criticalY =
      CRITICAL_FLOOR <= yScale.domain()[1] && CRITICAL_FLOOR >= yScale.domain()[0]
        ? yScale(CRITICAL_FLOOR)
        : null;

    const dotStep = historicalPoints.length > 45 ? 2 : 1;
    const plottedDots = historicalPoints
      .filter((_, idx) => idx % dotStep === 0 || idx === historicalPoints.length - 1)
      .map((p) => ({
        point: p,
        cx: xScale(p.date),
        cy: yScale(p.observed ?? 0),
        r: p.dayOffset === 0 ? 5 : 3,
      }));

    return {
      xScale,
      yScale,
      ciPathD: ciArea(allPoints) || '',
      regPathD: regLine(allPoints) || '',
      obsPathD: obsLine(historicalPoints) || '',
      todayX,
      xTicks,
      yTicks,
      warningY,
      criticalY,
      plottedDots,
    };
  }, [allPoints, historicalPoints]);

  const activePoint = hoveredPoint || historicalPoints[historicalPoints.length - 1];
  const instabilityImminent = predictedBreachDays !== null && predictedBreachDays <= 14;
  const bisectDate = useMemo(() => d3.bisector<SsysDailyPoint, Date>((d) => d.date).left, []);

  const handleSvgMouseMove = (event: React.MouseEvent<SVGRectElement>) => {
    const svgEl = event.currentTarget.ownerSVGElement;
    if (!svgEl) return;
    const rect = svgEl.getBoundingClientRect();
    const mx = ((event.clientX - rect.left) / rect.width) * width;
    const hoveredDate = chartGeometry.xScale.invert(mx);
    const idx = bisectDate(allPoints, hoveredDate, 1);
    const d0 = allPoints[idx - 1];
    const d1 = allPoints[idx];
    const nearest =
      !d1
        ? d0
        : hoveredDate.getTime() - d0.date.getTime() >
          d1.date.getTime() - hoveredDate.getTime()
        ? d1
        : d0;
    if (nearest) setHoveredPoint(nearest);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="bg-slate-900 border border-slate-800 rounded-xl p-6 font-mono text-xs space-y-4"
      data-testid="ssys-drift-regression-chart"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 pb-3 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <TrendingUp className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              {lookbackDays}-Day S_sys Index Drift &amp; OLS Predictive Instability Regression
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
              D3.js + Framer Motion
            </span>
          </div>
          <p className="text-slate-400 mt-1">
            Models {lookbackDays}-day trailing Composite Systemic Risk Index (S_sys) drift velocity with OLS trendline, 95% residual confidence envelope, and 7-day instability crossover forecast.
          </p>
        </div>

        {/* Trajectory Mode + Time-Range Toggles */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-1">
            {([7, 14, 30, 90] as LookbackDays[]).map((days) => (
              <button
                key={days}
                type="button"
                data-testid={`ssys-range-${days}d`}
                onClick={() => setLookbackDays(days)}
                className={`relative px-2.5 py-1 rounded text-[11px] transition-colors ${
                  lookbackDays === days
                    ? 'text-indigo-200 font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {lookbackDays === days && (
                  <motion.span
                    layoutId="ssysLookbackPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded bg-indigo-950 border border-indigo-600 -z-0"
                  />
                )}
                <span className="relative z-10">{days}D</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setMode('BASELINE')}
            className={`px-3 py-1.5 rounded-lg border text-[11px] transition-colors flex items-center gap-1.5 ${
              mode === 'BASELINE'
                ? 'bg-cyan-950 text-cyan-300 border-cyan-600 font-bold'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Baseline Telemetry
          </button>
          <button
            type="button"
            onClick={() => setMode('CONTAGION_DRIFT')}
            className={`px-3 py-1.5 rounded-lg border text-[11px] transition-colors flex items-center gap-1.5 ${
              mode === 'CONTAGION_DRIFT'
                ? 'bg-rose-950 text-rose-300 border-rose-600 font-bold'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Contagion Stress Drift
          </button>
        </div>
      </div>

      {/* OLS KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <motion.div
          key={`slope-${mode}-${lookbackDays}`}
          initial={{ opacity: 0.7, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25 }}
          className="bg-slate-950 border border-slate-800 rounded-lg p-3"
        >
          <div className="text-[10px] text-slate-500 uppercase">Regression Slope (ΔS_sys/day)</div>
          <div
            className={`text-base font-bold mt-1 ${
              ols.slope > 0.0012 ? 'text-amber-400' : 'text-cyan-300'
            }`}
          >
            {ols.slope >= 0 ? '+' : ''}
            {ols.slope.toFixed(5)} / day
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">{lookbackDays}-day ordinary least squares</div>
        </motion.div>

        <motion.div
          key={`r2-${mode}-${lookbackDays}`}
          initial={{ opacity: 0.7, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25 }}
          className="bg-slate-950 border border-slate-800 rounded-lg p-3"
        >
          <div className="text-[10px] text-slate-500 uppercase">Goodness of Fit (R&sup2;)</div>
          <div className="text-base font-bold text-purple-300 mt-1">
            {ols.r2.toFixed(3)}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            Residual &sigma; = {ols.stdErr.toFixed(4)}
          </div>
        </motion.div>

        <motion.div
          key={`proj-${mode}-${lookbackDays}`}
          initial={{ opacity: 0.7, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25 }}
          className="bg-slate-950 border border-slate-800 rounded-lg p-3"
        >
          <div className="text-[10px] text-slate-500 uppercase">7-Day Projected S_sys</div>
          <div
            className={`text-base font-bold mt-1 ${
              allPoints[allPoints.length - 1].regression >= WARNING_CEILING
                ? 'text-rose-400'
                : 'text-emerald-400'
            }`}
          >
            {allPoints[allPoints.length - 1].regression.toFixed(3)}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            Warning Limit: {WARNING_CEILING.toFixed(3)}
          </div>
        </motion.div>

        <motion.div
          key={`horizon-${mode}-${lookbackDays}`}
          initial={{ opacity: 0.7, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25 }}
          className="bg-slate-950 border border-slate-800 rounded-lg p-3"
        >
          <div className="text-[10px] text-slate-500 uppercase">Instability Breach Horizon</div>
          <div
            className={`text-base font-bold mt-1 flex items-center gap-1.5 ${
              instabilityImminent ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {instabilityImminent ? (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>
              {predictedBreachDays === null
                ? 'NONE (DECAY)'
                : predictedBreachDays === 0
                ? 'BREACHED'
                : `~${predictedBreachDays} Days`}
            </span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {instabilityImminent ? 'Pre-emptive governance gate advised' : 'Outside 14-day risk window'}
          </div>
        </motion.div>
      </div>

      {/* D3 Geometry + Framer Motion SVG Transitions */}
      <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[680px] h-auto">
          {/* Grid lines */}
          <g stroke="#1e293b" strokeDasharray="3,3">
            {chartGeometry.yTicks.map((t, i) => (
              <motion.line
                key={`ygrid-${i}`}
                x1={margin.left}
                x2={width - margin.right}
                animate={{ y1: t.y, y2: t.y }}
                transition={{ duration: 0.35 }}
              />
            ))}
          </g>

          {/* Forecast Window Shading */}
          <motion.rect
            animate={{
              x: chartGeometry.todayX,
              width: Math.max(0, width - margin.right - chartGeometry.todayX),
            }}
            transition={{ duration: 0.4, ease: 'easeInOut' }}
            y={margin.top}
            height={height - margin.top - margin.bottom}
            fill="#0f172a"
            opacity={0.65}
          />
          <motion.line
            animate={{ x1: chartGeometry.todayX, x2: chartGeometry.todayX }}
            transition={{ duration: 0.4, ease: 'easeInOut' }}
            y1={margin.top}
            y2={height - margin.bottom}
            stroke="#38bdf8"
            strokeWidth={1}
            strokeDasharray="3,3"
          />
          <motion.text
            animate={{ x: chartGeometry.todayX + 6 }}
            transition={{ duration: 0.4 }}
            y={margin.top + 12}
            fill="#38bdf8"
            fontSize="9px"
            fontFamily="monospace"
          >
            7D REGRESSION FORECAST
          </motion.text>

          {/* 95% Regression Confidence Envelope */}
          <motion.path
            animate={{
              d: chartGeometry.ciPathD,
              fill:
                mode === 'CONTAGION_DRIFT'
                  ? 'rgba(244, 63, 94, 0.14)'
                  : 'rgba(168, 85, 247, 0.14)',
            }}
            transition={{ duration: 0.45, ease: 'easeInOut' }}
          />

          {/* Threshold lines */}
          {chartGeometry.warningY !== null && (
            <g>
              <motion.line
                x1={margin.left}
                x2={width - margin.right}
                animate={{ y1: chartGeometry.warningY, y2: chartGeometry.warningY }}
                transition={{ duration: 0.35 }}
                stroke="#f59e0b"
                strokeWidth={1.4}
                strokeDasharray="6,4"
              />
              <motion.text
                x={margin.left + 8}
                animate={{ y: chartGeometry.warningY - 5 }}
                transition={{ duration: 0.35 }}
                fill="#fbbf24"
                fontSize="9px"
                fontFamily="monospace"
              >
                ELEVATED STABILITY THRESHOLD (S_sys = 0.350)
              </motion.text>
            </g>
          )}

          {chartGeometry.criticalY !== null && (
            <motion.line
              x1={margin.left}
              x2={width - margin.right}
              animate={{ y1: chartGeometry.criticalY, y2: chartGeometry.criticalY }}
              transition={{ duration: 0.35 }}
              stroke="#ef4444"
              strokeWidth={1.2}
              strokeDasharray="4,4"
            />
          )}

          {/* OLS Linear Regression Line */}
          <motion.path
            fill="none"
            strokeWidth={2}
            strokeDasharray="6,4"
            animate={{
              d: chartGeometry.regPathD,
              stroke: mode === 'CONTAGION_DRIFT' ? '#fb7185' : '#c084fc',
            }}
            transition={{ duration: 0.45, ease: 'easeInOut' }}
          />

          {/* Observed S_sys Curve with Framer Motion pathLength transition */}
          <motion.path
            key={`obs-curve-${mode}-${lookbackDays}`}
            d={chartGeometry.obsPathD}
            fill="none"
            stroke="#22d3ee"
            strokeWidth={2.4}
            initial={{ pathLength: 0, opacity: 0.35 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.65, ease: 'easeOut' }}
          />

          {/* Observed Points */}
          <AnimatePresence>
            {chartGeometry.plottedDots.map((dot) => (
              <motion.circle
                key={`${mode}-${lookbackDays}-${dot.point.dayOffset}`}
                initial={{ r: 0, opacity: 0 }}
                animate={{
                  cx: dot.cx,
                  cy: dot.cy,
                  r: dot.r,
                  opacity: 1,
                }}
                exit={{ r: 0, opacity: 0 }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
                fill={(dot.point.observed ?? 0) >= WARNING_CEILING ? '#f59e0b' : '#22d3ee'}
                stroke="#020617"
                strokeWidth={1}
              />
            ))}
          </AnimatePresence>

          {/* Axes */}
          <g>
            <line
              x1={margin.left}
              x2={width - margin.right}
              y1={height - margin.bottom}
              y2={height - margin.bottom}
              stroke="#475569"
            />
            {chartGeometry.xTicks.map((t, idx) => (
              <g key={`xt-${idx}`} transform={`translate(${t.x},${height - margin.bottom})`}>
                <line y2={5} stroke="#64748b" />
                <text y={17} textAnchor="middle" fill="#64748b" fontSize="10px" fontFamily="monospace">
                  {t.label}
                </text>
              </g>
            ))}

            <line
              x1={margin.left}
              x2={margin.left}
              y1={margin.top}
              y2={height - margin.bottom}
              stroke="#475569"
            />
            {chartGeometry.yTicks.map((t, idx) => (
              <g key={`yt-${idx}`} transform={`translate(${margin.left},${t.y})`}>
                <line x2={-5} stroke="#64748b" />
                <text
                  x={-8}
                  dy="0.32em"
                  textAnchor="end"
                  fill="#64748b"
                  fontSize="10px"
                  fontFamily="monospace"
                >
                  {t.label}
                </text>
              </g>
            ))}
          </g>

          {/* Animated Hover Crosshair */}
          <AnimatePresence>
            {hoveredPoint && (
              <motion.g
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.12 }}
                pointerEvents="none"
              >
                <motion.line
                  animate={{
                    x1: chartGeometry.xScale(hoveredPoint.date),
                    x2: chartGeometry.xScale(hoveredPoint.date),
                  }}
                  transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                  y1={margin.top}
                  y2={height - margin.bottom}
                  stroke="#94a3b8"
                  strokeWidth={1}
                  strokeDasharray="2,2"
                />
                <motion.circle
                  animate={{
                    cx: chartGeometry.xScale(hoveredPoint.date),
                    cy: chartGeometry.yScale(hoveredPoint.observed ?? hoveredPoint.regression),
                  }}
                  transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                  r={5.5}
                  fill={hoveredPoint.observed !== null ? '#22d3ee' : '#c084fc'}
                  stroke="#ffffff"
                  strokeWidth={2}
                />
              </motion.g>
            )}
          </AnimatePresence>

          {/* Transparent Hover Capture Area */}
          <rect
            x={margin.left}
            y={margin.top}
            width={width - margin.left - margin.right}
            height={height - margin.top - margin.bottom}
            fill="transparent"
            style={{ cursor: 'crosshair' }}
            onMouseMove={handleSvgMouseMove}
            onMouseLeave={() => setHoveredPoint(null)}
          />
        </svg>
      </div>

      {/* Legend & Live Cursor Readout */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-4 text-[11px]">
          <span className="flex items-center gap-1.5 text-cyan-300">
            <span className="w-3 h-0.5 bg-cyan-400 inline-block" /> Observed {lookbackDays}d S_sys
          </span>
          <span className="flex items-center gap-1.5 text-purple-300">
            <span className="w-3 h-0.5 border-t-2 border-dashed border-purple-400 inline-block" /> OLS Regression Line
          </span>
          <span className="flex items-center gap-1.5 text-amber-300">
            <span className="w-3 h-0.5 border-t-2 border-dashed border-amber-400 inline-block" /> Warning Threshold (0.350)
          </span>
        </div>

        {activePoint && (
          <motion.div
            key={activePoint.dateLabel}
            initial={{ opacity: 0.6 }}
            animate={{ opacity: 1 }}
            className="text-[11px] flex flex-wrap items-center gap-3 text-slate-300"
          >
            <span className="text-slate-500">
              {activePoint.dayOffset <= 0 ? 'HISTORICAL' : 'FORECAST'} ({activePoint.dateLabel}):
            </span>
            <span>
              Obs:{' '}
              <strong className="text-cyan-300">
                {activePoint.observed !== null ? activePoint.observed.toFixed(4) : '— (Projected)'}
              </strong>
            </span>
            <span>
              OLS Trend:{' '}
              <strong className="text-purple-300">{activePoint.regression.toFixed(4)}</strong>
            </span>
            {activePoint.residual !== null && (
              <span>
                Residual:{' '}
                <strong
                  className={
                    activePoint.residual > 0 ? 'text-amber-300' : 'text-emerald-300'
                  }
                >
                  {activePoint.residual >= 0 ? '+' : ''}
                  {activePoint.residual.toFixed(4)}
                </strong>
              </span>
            )}
          </motion.div>
        )}
      </div>
    </motion.div>
  );
};
