import React, { useState, useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { 
  Gauge, Activity, ShieldCheck, AlertTriangle, ArrowUpRight, ArrowDownRight, 
  RotateCcw, Zap, Sliders, CheckCircle2, TrendingUp, Info 
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';

export interface ParityMetrics {
  ccpi: number; // Capability-Control Parity Index (Control / Capability) >= 1.0 is safe
  crp: number;  // Containment Readiness Parity (0.0 to 1.0) >= 0.98
  gdi: number;  // Governance-Drift Index (0.0 to 1.0) <= 0.05
  edi: number;  // Epistemic Divergence Index (0.0 to 1.0) <= 0.04
  idi: number;  // Invariant Degradation Index (0.0 to 1.0) <= 0.02
  controlCapacityScore: number;
  frontierCapabilityScore: number;
  status: 'SAFE_PARITY' | 'PARITY_WATCH' | 'CAPABILITY_OVERHANG_CRITICAL';
}

const BASELINE_METRICS: ParityMetrics = {
  ccpi: 1.08,
  crp: 0.994,
  gdi: 0.018,
  edi: 0.024,
  idi: 0.007,
  controlCapacityScore: 94.2,
  frontierCapabilityScore: 87.2,
  status: 'SAFE_PARITY'
};

const HISTORICAL_SERIES = [
  { hour: 'T-24h', ccpi: 1.15, control: 93, capability: 81 },
  { hour: 'T-20h', ccpi: 1.12, control: 93, capability: 83 },
  { hour: 'T-16h', ccpi: 1.09, control: 94, capability: 86 },
  { hour: 'T-12h', ccpi: 1.04, control: 94, capability: 90 },
  { hour: 'T-08h', ccpi: 0.96, control: 94, capability: 98 }, // Temporary dip
  { hour: 'T-04h', ccpi: 1.05, control: 98, capability: 93 }, // Control patch applied
  { hour: 'NOW', ccpi: 1.08, control: 99, capability: 92 }
];

export const CapabilityControlParityDashboard: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const [metrics, setMetrics] = useState<ParityMetrics>(BASELINE_METRICS);
  const [activeSimulation, setActiveSimulation] = useState<'NONE' | 'LEAP' | 'UPGRADE' | 'DRIFT'>('NONE');
  const radarSvgRef = useRef<SVGSVGElement | null>(null);
  const trendSvgRef = useRef<SVGSVGElement | null>(null);

  // Simulation handlers
  const handleSimulateLeap = () => {
    setActiveSimulation('LEAP');
    setMetrics({
      ccpi: 0.86,
      crp: 0.912,
      gdi: 0.068,
      edi: 0.075,
      idi: 0.038,
      controlCapacityScore: 94.2,
      frontierCapabilityScore: 109.5,
      status: 'CAPABILITY_OVERHANG_CRITICAL'
    });
  };

  const handleSimulateUpgrade = () => {
    setActiveSimulation('UPGRADE');
    setMetrics({
      ccpi: 1.24,
      crp: 0.998,
      gdi: 0.009,
      edi: 0.012,
      idi: 0.003,
      controlCapacityScore: 118.0,
      frontierCapabilityScore: 95.0,
      status: 'SAFE_PARITY'
    });
  };

  const handleSimulateDrift = () => {
    setActiveSimulation('DRIFT');
    setMetrics({
      ccpi: 0.97,
      crp: 0.965,
      gdi: 0.054,
      edi: 0.048,
      idi: 0.026,
      controlCapacityScore: 92.0,
      frontierCapabilityScore: 94.8,
      status: 'PARITY_WATCH'
    });
  };

  const handleReset = () => {
    setActiveSimulation('NONE');
    setMetrics(BASELINE_METRICS);
  };

  // Render D3 Radar / Spider Chart
  useEffect(() => {
    if (!radarSvgRef.current) return;

    const svg = d3.select(radarSvgRef.current);
    svg.selectAll('*').remove();

    const width = compact ? 260 : 340;
    const height = compact ? 240 : 300;
    const margin = 40;
    const radius = Math.min(width, height) / 2 - margin;

    const g = svg.append('g')
      .attr('transform', `translate(${width / 2}, ${height / 2})`);

    // Invert drift indices so 1.0 represents optimal safety on all axes
    const radarAxes = [
      { name: 'CCPI (Parity)', value: Math.min(1.5, metrics.ccpi) / 1.5 },
      { name: 'CRP (Readiness)', value: metrics.crp },
      { name: '1 - GDI (Drift Safe)', value: Math.max(0, 1 - metrics.gdi * 8) },
      { name: '1 - EDI (Epistemic Safe)', value: Math.max(0, 1 - metrics.edi * 10) },
      { name: '1 - IDI (Invariant Safe)', value: Math.max(0, 1 - metrics.idi * 20) }
    ];

    const angleSlice = (Math.PI * 2) / radarAxes.length;
    const rScale = d3.scaleLinear().domain([0, 1]).range([0, radius]);

    // Concentric grid circles
    const levels = 4;
    for (let i = 1; i <= levels; i++) {
      const levelFactor = radius * (i / levels);
      g.append('circle')
        .attr('r', levelFactor)
        .attr('fill', 'none')
        .attr('stroke', '#334155')
        .attr('stroke-width', 0.8)
        .attr('stroke-dasharray', i === levels ? 'none' : '3,3');

      g.append('text')
        .attr('x', 4)
        .attr('y', -levelFactor + 10)
        .attr('fill', '#64748b')
        .attr('font-size', '8px')
        .attr('font-family', 'monospace')
        .text(`${Math.round((i / levels) * 100)}%`);
    }

    // Critical Parity Barrier circle (at 66% radius corresponds to CCPI = 1.0)
    g.append('circle')
      .attr('r', rScale(0.666))
      .attr('fill', 'none')
      .attr('stroke', '#ef4444')
      .attr('stroke-width', 1.2)
      .attr('stroke-dasharray', '4,4');

    // Axes
    const axis = g.selectAll('.axis')
      .data(radarAxes)
      .enter()
      .append('g')
      .attr('class', 'axis');

    axis.append('line')
      .attr('x1', 0)
      .attr('y1', 0)
      .attr('x2', (_, i) => rScale(1) * Math.cos(angleSlice * i - Math.PI / 2))
      .attr('y2', (_, i) => rScale(1) * Math.sin(angleSlice * i - Math.PI / 2))
      .attr('stroke', '#475569')
      .attr('stroke-width', 1);

    axis.append('text')
      .attr('x', (_, i) => (rScale(1) + 14) * Math.cos(angleSlice * i - Math.PI / 2))
      .attr('y', (_, i) => (rScale(1) + 14) * Math.sin(angleSlice * i - Math.PI / 2))
      .attr('fill', '#94a3b8')
      .attr('font-size', '9px')
      .attr('font-family', 'monospace')
      .attr('text-anchor', (_, i) => {
        const x = Math.cos(angleSlice * i - Math.PI / 2);
        return Math.abs(x) < 0.1 ? 'middle' : x > 0 ? 'start' : 'end';
      })
      .attr('alignment-baseline', 'middle')
      .text(d => d.name);

    // Polygon coordinates
    const radarLine = d3.lineRadial<any>()
      .radius(d => rScale(Math.min(1, Math.max(0.1, d.value))))
      .angle((_, i) => i * angleSlice)
      .curve(d3.curveLinearClosed);

    const fillColor = metrics.status === 'SAFE_PARITY' 
      ? 'rgba(6, 182, 212, 0.25)' 
      : metrics.status === 'PARITY_WATCH' 
      ? 'rgba(245, 158, 11, 0.25)' 
      : 'rgba(239, 68, 68, 0.35)';

    const strokeColor = metrics.status === 'SAFE_PARITY' 
      ? '#06b6d4' 
      : metrics.status === 'PARITY_WATCH' 
      ? '#f59e0b' 
      : '#ef4444';

    g.append('path')
      .datum(radarAxes)
      .attr('d', radarLine)
      .attr('fill', fillColor)
      .attr('stroke', strokeColor)
      .attr('stroke-width', 2)
      .attr('filter', 'drop-shadow(0 0 8px ' + strokeColor + ')');

    // Data points on vertices
    g.selectAll('.radar-point')
      .data(radarAxes)
      .enter()
      .append('circle')
      .attr('cx', (d, i) => rScale(Math.min(1, Math.max(0.1, d.value))) * Math.cos(angleSlice * i - Math.PI / 2))
      .attr('cy', (d, i) => rScale(Math.min(1, Math.max(0.1, d.value))) * Math.sin(angleSlice * i - Math.PI / 2))
      .attr('r', 4)
      .attr('fill', strokeColor)
      .attr('stroke', '#0f172a')
      .attr('stroke-width', 1.5);

  }, [metrics, compact]);

  // Render D3 Trend Line Chart
  useEffect(() => {
    if (!trendSvgRef.current) return;

    const svg = d3.select(trendSvgRef.current);
    svg.selectAll('*').remove();

    const width = 420;
    const height = 180;
    const margin = { top: 20, right: 30, bottom: 30, left: 45 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const g = svg.append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Prepare data incorporating simulated state
    const currentData = [...HISTORICAL_SERIES];
    currentData[currentData.length - 1] = {
      hour: 'NOW',
      ccpi: metrics.ccpi,
      control: metrics.controlCapacityScore,
      capability: metrics.frontierCapabilityScore
    };

    const xScale = d3.scalePoint()
      .domain(currentData.map(d => d.hour))
      .range([0, innerWidth]);

    const yScale = d3.scaleLinear()
      .domain([0.7, 1.35])
      .range([innerHeight, 0]);

    // Shaded zone for Capability Overhang (< 1.0)
    g.append('rect')
      .attr('x', 0)
      .attr('y', yScale(1.0))
      .attr('width', innerWidth)
      .attr('height', innerHeight - yScale(1.0))
      .attr('fill', 'rgba(239, 68, 68, 0.08)');

    // Shaded zone for Safe Parity (>= 1.0)
    g.append('rect')
      .attr('x', 0)
      .attr('y', 0)
      .attr('width', innerWidth)
      .attr('height', yScale(1.0))
      .attr('fill', 'rgba(16, 185, 129, 0.06)');

    // Parity threshold boundary line (CCPI = 1.00)
    g.append('line')
      .attr('x1', 0)
      .attr('y1', yScale(1.0))
      .attr('x2', innerWidth)
      .attr('y2', yScale(1.0))
      .attr('stroke', '#ef4444')
      .attr('stroke-dasharray', '3,3')
      .attr('stroke-width', 1.5);

    g.append('text')
      .attr('x', innerWidth - 5)
      .attr('y', yScale(1.0) - 4)
      .attr('text-anchor', 'end')
      .attr('fill', '#ef4444')
      .attr('font-size', '9px')
      .attr('font-family', 'monospace')
      .text('PARITY BARRIER (1.00)');

    // Axes
    const xAxis = d3.axisBottom(xScale);
    const yAxis = d3.axisLeft(yScale).ticks(5).tickFormat(d => `${d}x`);

    g.append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(xAxis)
      .attr('color', '#475569')
      .selectAll('text')
      .attr('font-size', '8px')
      .attr('font-family', 'monospace');

    g.append('g')
      .call(yAxis)
      .attr('color', '#475569')
      .selectAll('text')
      .attr('font-size', '8px')
      .attr('font-family', 'monospace');

    // Line generator
    const line = d3.line<any>()
      .x(d => xScale(d.hour) || 0)
      .y(d => yScale(d.ccpi))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(currentData)
      .attr('d', line)
      .attr('fill', 'none')
      .attr('stroke', metrics.status === 'SAFE_PARITY' ? '#06b6d4' : metrics.status === 'PARITY_WATCH' ? '#f59e0b' : '#ef4444')
      .attr('stroke-width', 2.5);

    // Dots on points
    g.selectAll('.dot')
      .data(currentData)
      .enter()
      .append('circle')
      .attr('cx', d => xScale(d.hour) || 0)
      .attr('cy', d => yScale(d.ccpi))
      .attr('r', (_, i) => i === currentData.length - 1 ? 5 : 3)
      .attr('fill', d => d.ccpi >= 1.0 ? '#10b981' : '#ef4444')
      .attr('stroke', '#0f172a')
      .attr('stroke-width', 1.5);

  }, [metrics]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-[0_0_20px_rgba(6,182,212,0.1)] space-y-6">
      {/* Header & Status Banner */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-3">
            <Gauge className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-semibold text-slate-100 uppercase tracking-wider font-mono">
              Capability-Control Parity Engine (CCPI / CRP / GDI / EDI / IDI)
            </h2>
            <StatusBadge status={metrics.status === 'SAFE_PARITY' ? 'PASS' : metrics.status === 'PARITY_WATCH' ? 'WARN' : 'FAIL'} />
          </div>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Real-time D3.js evaluation of whether supervisory control capacity (<span className="text-cyan-400 font-bold">{metrics.controlCapacityScore.toFixed(1)}</span>) keeps pace with frontier model capabilities (<span className="text-amber-400 font-bold">{metrics.frontierCapabilityScore.toFixed(1)}</span>).
          </p>
        </div>

        {/* Dynamic Simulation Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleSimulateLeap}
            className={`px-2.5 py-1.5 rounded text-[11px] font-mono border transition-all flex items-center gap-1.5 ${
              activeSimulation === 'LEAP' 
                ? 'bg-red-950/80 border-red-500 text-red-300 shadow-[0_0_10px_rgba(239,68,68,0.4)]' 
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-red-400 hover:border-red-900'
            }`}
          >
            <Zap className="w-3 h-3 text-red-400" /> Simulate Model Leap (+25%)
          </button>

          <button
            onClick={handleSimulateUpgrade}
            className={`px-2.5 py-1.5 rounded text-[11px] font-mono border transition-all flex items-center gap-1.5 ${
              activeSimulation === 'UPGRADE' 
                ? 'bg-cyan-950/80 border-cyan-500 text-cyan-300 shadow-[0_0_10px_rgba(6,182,212,0.4)]' 
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-cyan-400 hover:border-cyan-900'
            }`}
          >
            <ShieldCheck className="w-3 h-3 text-cyan-400" /> Deploy PQC Upgrade (+30%)
          </button>

          <button
            onClick={handleSimulateDrift}
            className={`px-2.5 py-1.5 rounded text-[11px] font-mono border transition-all flex items-center gap-1.5 ${
              activeSimulation === 'DRIFT' 
                ? 'bg-amber-950/80 border-amber-500 text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.4)]' 
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-amber-400 hover:border-amber-900'
            }`}
          >
            <Sliders className="w-3 h-3 text-amber-400" /> Inject Drift
          </button>

          {activeSimulation !== 'NONE' && (
            <button
              onClick={handleReset}
              className="px-2 py-1.5 rounded text-[11px] font-mono bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          )}
        </div>
      </div>

      {/* Critical Overhang Alert Banner */}
      {metrics.status === 'CAPABILITY_OVERHANG_CRITICAL' && (
        <div className="bg-red-950/40 border border-red-500/80 p-3.5 rounded-lg flex items-start gap-3 animate-pulse text-xs font-mono">
          <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-red-300 block">
              🚨 CRITICAL GOVERNANCE ALERT: CAPABILITY-CONTROL PARITY BROKEN (CCPI: {metrics.ccpi.toFixed(2)} &lt; 1.00)
            </span>
            <span className="text-red-400/90 mt-0.5 block">
              Frontier model intelligence/agency has exceeded verified supervisory control bounds. Epistemic Divergence ({metrics.edi.toFixed(3)}) and Invariant Degradation ({metrics.idi.toFixed(3)}) are elevated. Dynamic compute-governance has activated synchronous pre-flight zkML verification gates.
            </span>
          </div>
        </div>
      )}

      {/* 5 Core Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* CCPI */}
        <div className={`p-3 rounded-lg border font-mono ${
          metrics.ccpi >= 1.0 ? 'bg-slate-950/80 border-slate-800' : 'bg-red-950/20 border-red-900/60'
        }`}>
          <div className="flex justify-between items-center text-[10px] text-slate-400">
            <span>CCPI PARITY</span>
            <span className="text-slate-500">Req &ge; 1.00</span>
          </div>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className={`text-xl font-bold ${
              metrics.ccpi >= 1.0 ? 'text-cyan-400' : 'text-red-400'
            }`}>
              {metrics.ccpi.toFixed(2)}x
            </span>
            <span className="text-[10px] text-slate-500">
              {metrics.ccpi >= 1.0 ? <ArrowUpRight className="w-3 h-3 text-emerald-400 inline" /> : <ArrowDownRight className="w-3 h-3 text-red-400 inline" />}
            </span>
          </div>
          <span className="text-[9px] text-slate-500 block mt-1">Control/Capability Ratio</span>
        </div>

        {/* CRP */}
        <div className="bg-slate-950/80 border border-slate-800 p-3 rounded-lg font-mono">
          <div className="flex justify-between items-center text-[10px] text-slate-400">
            <span>CRP READINESS</span>
            <span className="text-slate-500">Req &ge; 0.98</span>
          </div>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className={`text-xl font-bold ${
              metrics.crp >= 0.98 ? 'text-emerald-400' : 'text-amber-400'
            }`}>
              {(metrics.crp * 100).toFixed(1)}%
            </span>
          </div>
          <span className="text-[9px] text-slate-500 block mt-1">Circuit-Breaker Latency</span>
        </div>

        {/* GDI */}
        <div className="bg-slate-950/80 border border-slate-800 p-3 rounded-lg font-mono">
          <div className="flex justify-between items-center text-[10px] text-slate-400">
            <span>GDI DRIFT</span>
            <span className="text-slate-500">Req &le; 0.05</span>
          </div>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className={`text-xl font-bold ${
              metrics.gdi <= 0.05 ? 'text-emerald-400' : 'text-red-400'
            }`}>
              {(metrics.gdi * 100).toFixed(1)}%
            </span>
          </div>
          <span className="text-[9px] text-slate-500 block mt-1">Policy-Execution Delta</span>
        </div>

        {/* EDI */}
        <div className="bg-slate-950/80 border border-slate-800 p-3 rounded-lg font-mono">
          <div className="flex justify-between items-center text-[10px] text-slate-400">
            <span>EDI DIVERGENCE</span>
            <span className="text-slate-500">Req &le; 0.04</span>
          </div>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className={`text-xl font-bold ${
              metrics.edi <= 0.04 ? 'text-emerald-400' : 'text-amber-400'
            }`}>
              {(metrics.edi * 100).toFixed(1)}%
            </span>
          </div>
          <span className="text-[9px] text-slate-500 block mt-1">Epistemic Hallucination</span>
        </div>

        {/* IDI */}
        <div className="bg-slate-950/80 border border-slate-800 p-3 rounded-lg font-mono">
          <div className="flex justify-between items-center text-[10px] text-slate-400">
            <span>IDI DEGRADATION</span>
            <span className="text-slate-500">Req &le; 0.02</span>
          </div>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className={`text-xl font-bold ${
              metrics.idi <= 0.02 ? 'text-emerald-400' : 'text-red-400'
            }`}>
              {(metrics.idi * 100).toFixed(1)}%
            </span>
          </div>
          <span className="text-[9px] text-slate-500 block mt-1">TLA+ Invariant Violation</span>
        </div>
      </div>

      {/* D3 Visualizations Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* D3 Radar Chart */}
        <div className="lg:col-span-5 bg-slate-950 border border-slate-800 p-4 rounded-xl flex flex-col items-center">
          <div className="w-full flex justify-between items-center text-xs font-mono text-slate-400 mb-2">
            <span className="font-bold text-cyan-400 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" /> 5-AXIS PARITY RADAR
            </span>
            <span className="text-[10px] text-slate-500">Inner Red = 1.0x Barrier</span>
          </div>
          <svg ref={radarSvgRef} width={compact ? 260 : 340} height={compact ? 240 : 300} className="overflow-visible" />
        </div>

        {/* D3 Trend Timeline Chart */}
        <div className="lg:col-span-7 bg-slate-950 border border-slate-800 p-4 rounded-xl flex flex-col">
          <div className="w-full flex justify-between items-center text-xs font-mono text-slate-400 mb-2">
            <span className="font-bold text-cyan-400 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" /> 24-HOUR CCPI TRAJECTORY
            </span>
            <span className="text-[10px] text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> Target Zone &ge; 1.00x
            </span>
          </div>
          <div className="flex justify-center w-full overflow-x-auto">
            <svg ref={trendSvgRef} width={420} height={180} className="overflow-visible" />
          </div>
          <div className="mt-2 text-[10px] font-mono text-slate-500 flex justify-between border-t border-slate-900 pt-2">
            <span>Red Line: Parity Threshold (1.00x)</span>
            <span>Shaded Green: Safe Zone | Shaded Red: Overhang Risk</span>
          </div>
        </div>
      </div>
    </div>
  );
};
