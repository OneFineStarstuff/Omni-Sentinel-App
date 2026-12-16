import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as d3 from 'd3';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  Globe2,
  ShieldAlert,
  Info,
  Layers,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Download,
  Filter,
  Maximize2,
  RotateCcw
} from 'lucide-react';

export interface ControlDomainRiskMetric {
  domainId: string;
  domainName: string;
  domainShort: string;
  jurisdictionId: string;
  jurisdictionName: string;
  framework: string;
  correlationIntensity: number; // 0.00 to 1.00 (Pearson correlation / cross-risk index)
  complianceMargin: number;    // % satisfaction e.g. 98.4%
  hardwareAttestation: number; // % TEE quote verified e.g. 99.8%
  residualRiskScore: number;   // 0.00 to 1.00
  status: 'OPTIMAL' | 'ELEVATED' | 'HIGH_RISK' | 'CRITICAL';
  activeInvariants: string;
  auditEvidenceRef: string;
}

const CONTROL_DOMAINS = [
  { id: 'D01', name: 'Domain 01: IASOS Civilizational Readiness', short: 'D01: IASOS' },
  { id: 'D02', name: 'Domain 02: PQC WORM Merkle-DAG Ledger', short: 'D02: PQC Ledger' },
  { id: 'D03', name: 'Domain 03: zkML & Zero-Knowledge Density', short: 'D03: zkML Proving' },
  { id: 'D04', name: 'Domain 04: RAG Vector Provenance & Cosine Drift', short: 'D04: RAG Vectors' },
  { id: 'D05', name: 'Domain 05: Hardware TEE/TPM Enclave Coherence', short: 'D05: TEE Enclaves' },
  { id: 'D06', name: 'Domain 06: StaR-MoE Routing & Entropy Control', short: 'D06: StaR-MoE' },
  { id: 'D07', name: 'Domain 07: Autonomous Sub-Agent Delegation (EAIP)', short: 'D07: EAIP Bounds' },
  { id: 'D08', name: 'Domain 08: Human Meaning & Constitutional Parity', short: 'D08: Human Meaning' },
  { id: 'D09', name: 'Domain 09: Multi-Jurisdictional Policy-as-Code', short: 'D09: Rego/OSCAL' },
  { id: 'D10', name: 'Domain 10: Systemic Contagion & SCRAM Interlocks', short: 'D10: SCRAM Interlocks' },
];

const JURISDICTIONS = [
  { id: 'EU', name: 'European Union (AI Office)', framework: 'EU AI Act / DORA / NIS2' },
  { id: 'US-FED', name: 'United States (NIST/SEC)', framework: 'NIST AI RMF / SEC 17a-4 / SR 11-7' },
  { id: 'UK', name: 'United Kingdom (FCA/AISI)', framework: 'FCA SMCR / UK AISI Safety Protocol' },
  { id: 'SG', name: 'Singapore (MAS)', framework: 'MAS FEAT / Veritas AI Framework' },
  { id: 'HK', name: 'Hong Kong (HKMA)', framework: 'HKMA Fintech 2030 AI²' },
  { id: 'CH', name: 'Switzerland (FINMA/UN)', framework: 'Swiss FINMA / UN Geneva Sovereign Enclaves' },
  { id: 'INT', name: 'Interstellar Accord', framework: 'Interstellar AI Governance Accord / GTF' },
];

const generateDomainRiskData = (): ControlDomainRiskMetric[] => {
  const data: ControlDomainRiskMetric[] = [];

  // Deterministic baseline matrices with realistic systemic variance
  CONTROL_DOMAINS.forEach((domain, dIdx) => {
    JURISDICTIONS.forEach((jur, jIdx) => {
      // Cross-risk coupling intensities
      let baseCorrelation = 0.22 + (dIdx * 0.05) + (jIdx * 0.035);
      
      // Known cross-jurisdictional systemic tension points:
      // Domain 10 (SCRAM interlocks) + US-FED / EU
      if (domain.id === 'D10' && (jur.id === 'US-FED' || jur.id === 'EU')) {
        baseCorrelation = 0.88;
      }
      // Domain 06 (StaR-MoE Routing) + INT / UK
      if (domain.id === 'D06' && (jur.id === 'INT' || jur.id === 'UK')) {
        baseCorrelation = 0.79;
      }
      // Domain 02 (PQC WORM) + CH / EU
      if (domain.id === 'D02' && (jur.id === 'CH' || jur.id === 'EU')) {
        baseCorrelation = 0.31;
      }
      // Domain 07 (EAIP bounds) + SG / HK
      if (domain.id === 'D07' && (jur.id === 'SG' || jur.id === 'HK')) {
        baseCorrelation = 0.64;
      }

      const correlationIntensity = Math.min(0.98, Math.max(0.12, +(baseCorrelation + (Math.sin(dIdx * 3 + jIdx) * 0.04)).toFixed(3)));
      const complianceMargin = +(99.85 - (correlationIntensity * 2.8)).toFixed(2);
      const hardwareAttestation = +(99.98 - (correlationIntensity * 1.5)).toFixed(2);
      const residualRiskScore = +(correlationIntensity * 0.42).toFixed(3);

      let status: ControlDomainRiskMetric['status'] = 'OPTIMAL';
      if (correlationIntensity >= 0.75) status = 'CRITICAL';
      else if (correlationIntensity >= 0.55) status = 'HIGH_RISK';
      else if (correlationIntensity >= 0.35) status = 'ELEVATED';

      data.push({
        domainId: domain.id,
        domainName: domain.name,
        domainShort: domain.short,
        jurisdictionId: jur.id,
        jurisdictionName: jur.name,
        framework: jur.framework,
        correlationIntensity,
        complianceMargin,
        hardwareAttestation,
        residualRiskScore,
        status,
        activeInvariants: `CFE-1.0 / SGR-028 / FIPS-204 // Depth <= 5 // S_sys <= 0.35`,
        auditEvidenceRef: `OSCAL-EV-${domain.id}-${jur.id}-2026.268`
      });
    });
  });

  return data;
};

export const D3ControlDomainRiskHeatmap: React.FC = () => {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<ControlDomainRiskMetric[]>(generateDomainRiskData());
  const [selectedMetric, setSelectedMetric] = useState<'correlation' | 'compliance' | 'attestation' | 'residual'>('correlation');
  const [hoveredCell, setHoveredCell] = useState<ControlDomainRiskMetric | null>(null);
  const [selectedDomainFilter, setSelectedDomainFilter] = useState<string>('ALL');

  // Compute aggregated summary stats
  const stats = useMemo(() => {
    const avgCorrelation = d3.mean(data, d => d.correlationIntensity) || 0;
    const maxCorrelation = d3.max(data, d => d.correlationIntensity) || 0;
    const criticalCells = data.filter(d => d.status === 'CRITICAL').length;
    const avgAttestation = d3.mean(data, d => d.hardwareAttestation) || 0;
    return {
      avgCorrelation: avgCorrelation.toFixed(3),
      maxCorrelation: maxCorrelation.toFixed(3),
      criticalCells,
      avgAttestation: avgAttestation.toFixed(2)
    };
  }, [data]);

  // Render D3 heatmap
  useEffect(() => {
    if (!svgRef.current) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove(); // Clean previous render

    const margin = { top: 75, right: 35, bottom: 40, left: 165 };
    const width = 860;
    const height = 440;

    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const g = svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('preserveAspectRatio', 'xMidYMid meet')
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const xDomains = JURISDICTIONS.map(j => j.id);
    const yDomains = CONTROL_DOMAINS.map(d => d.short);

    const xScale = d3
      .scaleBand()
      .domain(xDomains)
      .range([0, innerWidth])
      .padding(0.08);

    const yScale = d3
      .scaleBand()
      .domain(yDomains)
      .range([0, innerHeight])
      .padding(0.08);

    // Color Scales depending on selected metric
    let colorInterpolator: (t: number) => string;
    let metricAccessor: (d: ControlDomainRiskMetric) => number;
    let domainRange: [number, number];

    if (selectedMetric === 'correlation') {
      // Risk Correlation: low is safe (cyan/navy), high is critical (crimson/amber)
      metricAccessor = d => d.correlationIntensity;
      domainRange = [0.15, 0.90];
      colorInterpolator = t => d3.interpolateInferno(0.15 + t * 0.8);
    } else if (selectedMetric === 'compliance') {
      // Compliance: high is safe (emerald), low is danger
      metricAccessor = d => d.complianceMargin;
      domainRange = [96.0, 100.0];
      colorInterpolator = t => d3.interpolateViridis(t);
    } else if (selectedMetric === 'attestation') {
      // Attestation density
      metricAccessor = d => d.hardwareAttestation;
      domainRange = [98.0, 100.0];
      colorInterpolator = t => d3.interpolatePlasma(0.2 + t * 0.75);
    } else {
      // Residual risk score
      metricAccessor = d => d.residualRiskScore;
      domainRange = [0.05, 0.45];
      colorInterpolator = t => d3.interpolateReds(0.2 + t * 0.8);
    }

    const colorScale = d3.scaleSequential()
      .domain(domainRange)
      .interpolator(colorInterpolator);

    // X Axis (Jurisdictions)
    const xAxis = g.append('g')
      .attr('transform', `translate(0, 0)`)
      .call(d3.axisTop(xScale).tickSize(0));

    xAxis.select('.domain').remove();
    xAxis.selectAll('text')
      .attr('fill', '#94a3b8')
      .attr('font-size', '11px')
      .attr('font-family', 'monospace')
      .attr('font-weight', '600')
      .attr('dy', '-10px');

    // Y Axis (Control Domains)
    const yAxis = g.append('g')
      .call(d3.axisLeft(yScale).tickSize(0));

    yAxis.select('.domain').remove();
    yAxis.selectAll('text')
      .attr('fill', '#cbd5e1')
      .attr('font-size', '10.5px')
      .attr('font-family', 'monospace')
      .attr('dx', '-8px');

    // Grid cells
    const filteredData = selectedDomainFilter === 'ALL'
      ? data
      : data.filter(d => d.domainId === selectedDomainFilter);

    const cells = g.selectAll('.heatmap-cell')
      .data(filteredData)
      .enter()
      .append('g')
      .attr('class', 'heatmap-cell')
      .attr('cursor', 'pointer');

    // Rectangles
    cells.append('rect')
      .attr('x', d => xScale(d.jurisdictionId) || 0)
      .attr('y', d => yScale(d.domainShort) || 0)
      .attr('width', xScale.bandwidth())
      .attr('height', yScale.bandwidth())
      .attr('rx', 4)
      .attr('ry', 4)
      .attr('fill', d => colorScale(metricAccessor(d)))
      .attr('stroke', d => (d.status === 'CRITICAL' ? '#f43f5e' : '#1e293b'))
      .attr('stroke-width', d => (d.status === 'CRITICAL' ? 1.5 : 1))
      .attr('stroke-opacity', 0.8)
      .on('mouseenter', (event, d) => {
        d3.select(event.currentTarget)
          .attr('stroke', '#38bdf8')
          .attr('stroke-width', 2.5);
        setHoveredCell(d);
      })
      .on('mouseleave', (event, d) => {
        d3.select(event.currentTarget)
          .attr('stroke', d.status === 'CRITICAL' ? '#f43f5e' : '#1e293b')
          .attr('stroke-width', d.status === 'CRITICAL' ? 1.5 : 1);
      });

    // Numerical text in cell
    cells.append('text')
      .attr('x', d => (xScale(d.jurisdictionId) || 0) + xScale.bandwidth() / 2)
      .attr('y', d => (yScale(d.domainShort) || 0) + yScale.bandwidth() / 2 + 4)
      .attr('text-anchor', 'middle')
      .attr('font-size', '9.5px')
      .attr('font-family', 'monospace')
      .attr('font-weight', '700')
      .attr('fill', d => (metricAccessor(d) > (domainRange[1] * 0.65) ? '#ffffff' : '#e2e8f0'))
      .attr('pointer-events', 'none')
      .text(d => {
        if (selectedMetric === 'correlation') return d.correlationIntensity.toFixed(2);
        if (selectedMetric === 'compliance') return `${d.complianceMargin.toFixed(1)}%`;
        if (selectedMetric === 'attestation') return `${d.hardwareAttestation.toFixed(1)}%`;
        return d.residualRiskScore.toFixed(2);
      });

    // Critical indicator ping
    cells.filter(d => d.status === 'CRITICAL')
      .append('circle')
      .attr('cx', d => (xScale(d.jurisdictionId) || 0) + xScale.bandwidth() - 6)
      .attr('cy', d => (yScale(d.domainShort) || 0) + 6)
      .attr('r', 3)
      .attr('fill', '#f43f5e')
      .attr('pointer-events', 'none');

  }, [data, selectedMetric, selectedDomainFilter]);

  // Export CSV
  const handleExportCSV = () => {
    const headers = ['DomainID', 'DomainName', 'Jurisdiction', 'Framework', 'CorrelationIntensity', 'ComplianceMargin', 'HardwareAttestation', 'Status', 'AuditRef'];
    const rows = data.map(d => [
      d.domainId,
      `"${d.domainName}"`,
      d.jurisdictionId,
      `"${d.framework}"`,
      d.correlationIntensity,
      d.complianceMargin,
      d.hardwareAttestation,
      d.status,
      d.auditEvidenceRef
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `GIEN-Control-Domain-Risk-Correlation-${new Date().toISOString().substring(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 transition-all duration-300 hover:border-slate-700 space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Globe2 className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-semibold text-slate-100 font-mono tracking-wide">
              CROSS-JURISDICTIONAL RISK CORRELATION INTENSITIES (GIEN DOMAINS 01–10)
            </h2>
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Real-time interactive D3 matrix correlating systemic contagion potential across 10 GIEN control domains and 7 sovereign regulatory jurisdictions.
          </p>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Metric Selector */}
          <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs font-mono">
            {[
              { id: 'correlation', label: 'Correlation (r)' },
              { id: 'compliance', label: 'Compliance %' },
              { id: 'attestation', label: 'TEE Quote %' },
              { id: 'residual', label: 'Residual Risk' }
            ].map(m => (
              <button
                key={m.id}
                onClick={() => setSelectedMetric(m.id as any)}
                className={`px-2.5 py-1 rounded transition-colors ${
                  selectedMetric === m.id
                    ? 'bg-cyan-900/60 text-cyan-300 border border-cyan-700/60'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Export CSV */}
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded text-xs font-mono transition-colors"
            title="Export heatmap correlation matrix as CSV"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>EXPORT CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Micro Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800/80">
          <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-cyan-400" /> Mean Correlation
          </div>
          <div className="text-lg font-bold text-cyan-300 mt-0.5">r = {stats.avgCorrelation}</div>
          <div className="text-[10px] text-slate-500">Cross-domain coupling</div>
        </div>

        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800/80">
          <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
            <ShieldAlert className="w-3 h-3 text-rose-400" /> Peak Risk Intensity
          </div>
          <div className="text-lg font-bold text-rose-400 mt-0.5">r = {stats.maxCorrelation}</div>
          <div className="text-[10px] text-slate-500">D10 (SCRAM) / US-FED</div>
        </div>

        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800/80">
          <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
            <AlertTriangle className="w-3 h-3 text-amber-400" /> Critical Tension Cells
          </div>
          <div className="text-lg font-bold text-amber-300 mt-0.5">{stats.criticalCells} / 70</div>
          <div className="text-[10px] text-slate-500">Exceeding 0.75 threshold</div>
        </div>

        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800/80">
          <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-400" /> TEE Attestation SLA
          </div>
          <div className="text-lg font-bold text-emerald-400 mt-0.5">{stats.avgAttestation}%</div>
          <div className="text-[10px] text-slate-500">FIPS 204 ML-DSA-87 Valid</div>
        </div>
      </div>

      {/* Main Heatmap Visualization & Inspector Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        {/* SVG Container */}
        <div ref={containerRef} className="lg:col-span-3 bg-slate-950/70 border border-slate-800 rounded-xl p-3 overflow-x-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${selectedMetric}-${selectedDomainFilter}`}
              initial={{ opacity: 0.7 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0.7 }}
              transition={{ duration: 0.22 }}
            >
              <svg ref={svgRef} className="w-full h-auto min-w-[720px]" />
            </motion.div>
          </AnimatePresence>
          
          {/* Heatmap Legend */}
          <div className="flex items-center justify-between px-4 pt-2 text-[10px] font-mono text-slate-400 border-t border-slate-800/60 mt-2">
            <span>LOW CORRELATION (NOMINAL MARGIN)</span>
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-2.5 rounded-sm bg-indigo-900 border border-indigo-700" />
              <span className="w-3.5 h-2.5 rounded-sm bg-purple-900 border border-purple-700" />
              <span className="w-3.5 h-2.5 rounded-sm bg-rose-700 border border-rose-500" />
              <span className="w-3.5 h-2.5 rounded-sm bg-amber-500 border border-amber-400" />
              <span className="w-3.5 h-2.5 rounded-sm bg-yellow-300 border border-yellow-200" />
            </div>
            <span className="text-rose-400 font-semibold">HIGH TENSION (CRITICAL SPIKE r &ge; 0.75)</span>
          </div>
        </div>

        {/* Hover / Detail Inspector Panel */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 font-mono text-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="text-cyan-400 font-semibold flex items-center gap-1.5 uppercase">
              <Info className="w-3.5 h-3.5" /> Cell Telemetry Inspector
            </span>
            {hoveredCell && (
              <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                hoveredCell.status === 'CRITICAL' ? 'bg-rose-950 text-rose-300 border border-rose-700' :
                hoveredCell.status === 'HIGH_RISK' ? 'bg-amber-950 text-amber-300 border border-amber-700' :
                'bg-emerald-950 text-emerald-300 border border-emerald-700'
              }`}>
                {hoveredCell.status}
              </span>
            )}
          </div>

          {hoveredCell ? (
            <div className="space-y-3 animate-fade-in">
              <div>
                <div className="text-[10px] text-slate-500 uppercase">Target Control Domain:</div>
                <div className="text-slate-200 font-semibold text-xs mt-0.5">{hoveredCell.domainName}</div>
              </div>

              <div>
                <div className="text-[10px] text-slate-500 uppercase">Jurisdiction & Standard:</div>
                <div className="text-cyan-300 font-semibold">{hoveredCell.jurisdictionName}</div>
                <div className="text-[10px] text-slate-400">{hoveredCell.framework}</div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <div className="text-[9px] text-slate-500 uppercase">Correlation (r)</div>
                  <div className="text-base font-bold text-rose-400">{hoveredCell.correlationIntensity.toFixed(3)}</div>
                </div>

                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <div className="text-[9px] text-slate-500 uppercase">Compliance Margin</div>
                  <div className="text-base font-bold text-emerald-400">{hoveredCell.complianceMargin}%</div>
                </div>
              </div>

              <div className="space-y-1 pt-1 text-[11px]">
                <div className="flex justify-between text-slate-400">
                  <span>Hardware TEE Attestation:</span>
                  <span className="text-slate-200 font-semibold">{hoveredCell.hardwareAttestation}%</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Residual Risk Gap:</span>
                  <span className="text-amber-400 font-semibold">{hoveredCell.residualRiskScore}</span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800 text-[10px] text-slate-400">
                <div className="text-slate-500">Active Treaty Invariants:</div>
                <div className="text-slate-300 mt-0.5 truncate">{hoveredCell.activeInvariants}</div>
                <div className="text-slate-500 mt-1">Audit Anchor:</div>
                <div className="text-cyan-400 text-[9px]">{hoveredCell.auditEvidenceRef}</div>
              </div>
            </div>
          ) : (
            <div className="h-44 flex flex-col items-center justify-center text-center text-slate-500 space-y-2">
              <Layers className="w-8 h-8 text-slate-700" />
              <p className="text-[11px]">Hover over any matrix cell to inspect cross-jurisdictional risk correlation telemetry.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
