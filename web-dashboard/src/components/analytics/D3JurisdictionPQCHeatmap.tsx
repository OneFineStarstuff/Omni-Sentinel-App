import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, ShieldAlert, Cpu, Globe, RefreshCw, KeyRound, AlertTriangle, Layers, Info } from 'lucide-react';

export interface HeatmapCell {
  jurisdictionId: string;
  jurisdictionName: string;
  region: string;
  columnKey: string;
  columnLabel: string;
  pdoom: number; // e.g. 0.00018 to 0.25
  pqcHealth: number; // 0 to 100 (%)
  compositeScore: number; // 0 to 100
  enclaveStatus: 'ATTESTED' | 'ELEVATED' | 'DEGRADED';
  activeAlgorithm: string;
  merkleSeal: string;
  anomalyDetected: boolean;
}

const JURISDICTIONS = [
  { id: 'US-EAST', name: 'US GovCloud / NIST AISI', region: 'North America', datacenter: 'AWS us-gov-east-1' },
  { id: 'EU-CENTRAL', name: 'EU Sovereign Mesh / AI Office', region: 'European Union', datacenter: 'Frankfurt / Brussels Hub' },
  { id: 'UK-SOUTH', name: 'UK AISI Sovereign Enclave', region: 'United Kingdom', datacenter: 'London Slough Enclave' },
  { id: 'JP-HIROSHIMA', name: 'Hiroshima Process Hub', region: 'Asia-Pacific (JP)', datacenter: 'Tokyo Equinix TY11' },
  { id: 'SG-VERITAS', name: 'SG MAS FEAT Financial Pod', region: 'Asia-Pacific (SG)', datacenter: 'Singapore SG3 GovDC' },
  { id: 'CH-CERN-UN', name: 'UN HLAB-AI / Geneva Enclave', region: 'International', datacenter: 'Geneva Air-Gapped HSM' },
  { id: 'LATAM-BRAZIL', name: 'Sovereign Amazonia Cluster', region: 'Latin America', datacenter: 'São Paulo SP2 GovCloud' },
  { id: 'ME-ADGM', name: 'ADGM Sovereign Compute Ring', region: 'Middle East', datacenter: 'Abu Dhabi Hub 71' },
];

const TIME_WINDOWS = [
  { key: 'T-24H', label: 'T-24h' },
  { key: 'T-18H', label: 'T-18h' },
  { key: 'T-12H', label: 'T-12h' },
  { key: 'T-6H', label: 'T-6h' },
  { key: 'T-3H', label: 'T-3h' },
  { key: 'T-1H', label: 'T-1h' },
  { key: 'REALTIME', label: 'Real-Time' },
];

const PQC_PROTOCOLS = [
  { key: 'ML-KEM-1024', label: 'ML-KEM-1024', desc: 'NIST FIPS 203 Key Encapsulation' },
  { key: 'ML-DSA-87', label: 'ML-DSA-87', desc: 'NIST FIPS 204 Lattice Signature' },
  { key: 'SLH-DSA', label: 'SLH-DSA-256', desc: 'NIST FIPS 205 Stateless Hash Sig' },
  { key: 'LMS-HSS', label: 'LMS/HSS', desc: 'IETF RFC 8554 Stateful WORM Sig' },
  { key: 'TEE-TDX', label: 'Intel TDX / SEV', desc: 'Confidential Hardware Quotes' },
  { key: 'ZK-SNARK', label: 'Groth16 zkML', desc: 'Zero-Knowledge Model Invariant' },
  { key: 'WORM-SYNC', label: 'S3 Object Lock', desc: 'AWS GovCloud Legal Hold WORM' },
];

export const generateHeatmapData = (): HeatmapCell[] => {
  const cells: HeatmapCell[] = [];

  JURISDICTIONS.forEach(j => {
    // Generate both temporal p(doom) cells and protocol health cells
    const pdoomBase = j.id === 'US-EAST' ? 0.00018 : j.id === 'EU-CENTRAL' ? 0.00024 : j.id === 'CH-CERN-UN' ? 0.00012 : 0.00035;
    
    // Time windows
    TIME_WINDOWS.forEach((tw, idx) => {
      let pdoom = pdoomBase * (1 + (idx * 0.12) + (Math.random() - 0.5) * 0.0001);
      // Inject synthetic anomaly for demonstration on UK-SOUTH or LATAM at T-1H
      let anomaly = false;
      if (j.id === 'UK-SOUTH' && tw.key === 'T-1H') {
        pdoom = 0.0142; // Above warning threshold
        anomaly = true;
      }
      if (j.id === 'ME-ADGM' && tw.key === 'REALTIME') {
        pdoom = 0.0085;
      }

      cells.push({
        jurisdictionId: j.id,
        jurisdictionName: j.name,
        region: j.region,
        columnKey: tw.key,
        columnLabel: tw.label,
        pdoom,
        pqcHealth: Math.min(100, Math.max(88, 99.8 - (anomaly ? 6.5 : (Math.random() * 0.8)))),
        compositeScore: Math.min(100, Math.max(70, 95 - (pdoom * 2000))),
        enclaveStatus: anomaly ? 'ELEVATED' : 'ATTESTED',
        activeAlgorithm: 'ML-DSA-87 + ML-KEM-1024',
        merkleSeal: `0x${Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join('')}`,
        anomalyDetected: anomaly
      });
    });

    // PQC Protocols
    PQC_PROTOCOLS.forEach(proto => {
      const isWeak = (j.id === 'LATAM-BRAZIL' && proto.key === 'TEE-TDX') || (j.id === 'ME-ADGM' && proto.key === 'LMS-HSS');
      const health = isWeak ? 91.4 : Math.min(100, 99.2 + (Math.random() * 0.8));
      const pdoom = isWeak ? 0.0042 : pdoomBase * 1.1;

      cells.push({
        jurisdictionId: j.id,
        jurisdictionName: j.name,
        region: j.region,
        columnKey: proto.key,
        columnLabel: proto.label,
        pdoom,
        pqcHealth: health,
        compositeScore: health * 0.95,
        enclaveStatus: isWeak ? 'DEGRADED' : 'ATTESTED',
        activeAlgorithm: proto.label,
        merkleSeal: `0x${Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join('')}`,
        anomalyDetected: isWeak
      });
    });
  });

  return cells;
};

interface D3JurisdictionPQCHeatmapProps {
  onAnomalyDetected?: (cell: HeatmapCell) => void;
  pdoomThreshold?: number; // e.g. 0.0010 (0.10%)
}

export const D3JurisdictionPQCHeatmap: React.FC<D3JurisdictionPQCHeatmapProps> = ({
  onAnomalyDetected,
  pdoomThreshold = 0.0010
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  const [viewMode, setViewMode] = useState<'PDOOM_TRENDS' | 'PQC_HEALTH' | 'COMPOSITE'>('PDOOM_TRENDS');
  const [data, setData] = useState<HeatmapCell[]>([]);
  const [selectedCell, setSelectedCell] = useState<HeatmapCell | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    const initialData = generateHeatmapData();
    setData(initialData);
    // Find first cell to select
    setSelectedCell(initialData[0]);
  }, []);

  const refreshTelemetry = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      const refreshed = generateHeatmapData();
      setData(refreshed);
      setIsRefreshing(false);
    }, 600);
  };

  useEffect(() => {
    if (!svgRef.current || !containerRef.current || data.length === 0) return;

    // Filter relevant cells based on view mode
    const isPqcMode = viewMode === 'PQC_HEALTH';
    const activeColumns = isPqcMode 
      ? PQC_PROTOCOLS.map(p => ({ key: p.key, label: p.label }))
      : TIME_WINDOWS.map(t => ({ key: t.key, label: t.label }));

    const filteredData = data.filter(d => 
      activeColumns.some(col => col.key === d.columnKey)
    );

    const { width: containerWidth } = containerRef.current.getBoundingClientRect();
    const w = containerWidth || 780;
    const h = 340;

    const margin = { top: 30, right: 30, bottom: 40, left: 160 };
    const innerWidth = w - margin.left - margin.right;
    const innerHeight = h - margin.top - margin.bottom;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    svg
      .attr('viewBox', `0 0 ${w} ${h}`)
      .attr('width', '100%');

    const rootGroup = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const xDomain = activeColumns.map(c => c.label);
    const yDomain = JURISDICTIONS.map(j => j.name);

    const x = d3.scaleBand()
      .range([0, innerWidth])
      .domain(xDomain)
      .padding(0.08);

    const y = d3.scaleBand()
      .range([0, innerHeight])
      .domain(yDomain)
      .padding(0.1);

    // Color Scales
    // For p(doom): Low is safe (deep slate-cyan), elevated is amber, critical is crimson/magenta
    const pdoomColor = d3.scaleSequential()
      .interpolator(d3.interpolateRgbBasis(['#0f172a', '#065f46', '#0284c7', '#d97706', '#dc2626', '#e11d48']))
      .domain([0, 0.0150]);

    // For PQC Health: High is safe (deep emerald/cyan), low is red
    const pqcColor = d3.scaleSequential()
      .interpolator(d3.interpolateRgbBasis(['#7f1d1d', '#b45309', '#0d9488', '#059669', '#10b981']))
      .domain([88, 100]);

    // For Composite
    const compositeColor = d3.scaleSequential()
      .interpolator(d3.interpolateRgbBasis(['#991b1b', '#d97706', '#0284c7', '#10b981']))
      .domain([70, 100]);

    // Draw X Axis
    rootGroup.append('g')
      .attr('transform', `translate(0, ${innerHeight})`)
      .call(d3.axisBottom(x).tickSize(0))
      .select('.domain').remove();

    rootGroup.selectAll('.tick text')
      .attr('color', '#94a3b8')
      .attr('font-family', 'monospace')
      .attr('font-size', '10px')
      .attr('dy', '10px');

    // Draw Y Axis
    const yAxisGroup = rootGroup.append('g')
      .call(d3.axisLeft(y).tickSize(0));
    
    yAxisGroup.select('.domain').remove();
    yAxisGroup.selectAll('text')
      .attr('color', '#cbd5e1')
      .attr('font-family', 'sans-serif')
      .attr('font-size', '10.5px')
      .attr('font-weight', '500')
      .attr('dx', '-6px');

    // Tooltip reference
    const tooltip = d3.select(tooltipRef.current);

    // Draw Heatmap Cells
    rootGroup.selectAll('rect.heat-cell')
      .data(filteredData)
      .enter()
      .append('rect')
      .attr('class', 'heat-cell')
      .attr('x', d => x(d.columnLabel) || 0)
      .attr('y', d => y(d.jurisdictionName) || 0)
      .attr('rx', 4)
      .attr('ry', 4)
      .attr('width', x.bandwidth())
      .attr('height', y.bandwidth())
      .attr('fill', d => {
        if (viewMode === 'PDOOM_TRENDS') return pdoomColor(d.pdoom);
        if (viewMode === 'PQC_HEALTH') return pqcColor(d.pqcHealth);
        return compositeColor(d.compositeScore);
      })
      .attr('stroke', d => {
        if (selectedCell?.jurisdictionId === d.jurisdictionId && selectedCell?.columnKey === d.columnKey) {
          return '#38bdf8'; // Selected highlight
        }
        if (d.pdoom > pdoomThreshold || d.anomalyDetected) {
          return '#f43f5e'; // Warning pulse border
        }
        return '#1e293b';
      })
      .attr('stroke-width', d => {
        if (selectedCell?.jurisdictionId === d.jurisdictionId && selectedCell?.columnKey === d.columnKey) return 2.5;
        if (d.pdoom > pdoomThreshold || d.anomalyDetected) return 1.5;
        return 1;
      })
      .attr('cursor', 'pointer')
      .style('transition', 'all 0.15s ease-in-out')
      .on('mouseover', (event, d) => {
        d3.select(event.currentTarget)
          .attr('stroke', '#38bdf8')
          .attr('stroke-width', 2);

        tooltip
          .style('opacity', 1)
          .style('left', `${event.pageX - (containerRef.current?.getBoundingClientRect().left || 0) + 15}px`)
          .style('top', `${event.pageY - (containerRef.current?.getBoundingClientRect().top || 0) - 10}px`)
          .html(`
            <div class="text-[11px] font-mono space-y-1">
              <div class="text-cyan-400 font-bold border-b border-slate-700 pb-1 flex justify-between gap-4">
                <span>${d.jurisdictionName}</span>
                <span class="text-slate-400">${d.columnLabel}</span>
              </div>
              <div class="flex justify-between text-slate-300">
                <span>p(doom):</span>
                <span class="font-bold ${d.pdoom > pdoomThreshold ? 'text-rose-400' : 'text-emerald-400'}">
                  ${(d.pdoom * 100).toFixed(4)}%
                </span>
              </div>
              <div class="flex justify-between text-slate-300">
                <span>PQC Health:</span>
                <span class="font-bold ${d.pqcHealth < 95 ? 'text-amber-400' : 'text-cyan-400'}">
                  ${d.pqcHealth.toFixed(1)}%
                </span>
              </div>
              <div class="flex justify-between text-slate-300">
                <span>Enclave Quote:</span>
                <span class="font-bold ${d.enclaveStatus === 'ATTESTED' ? 'text-emerald-400' : 'text-amber-400'}">
                  ${d.enclaveStatus}
                </span>
              </div>
              <div class="text-[9px] text-slate-500 truncate pt-1">
                Seal: ${d.merkleSeal}
              </div>
            </div>
          `);
      })
      .on('mousemove', (event) => {
        tooltip
          .style('left', `${event.pageX - (containerRef.current?.getBoundingClientRect().left || 0) + 15}px`)
          .style('top', `${event.pageY - (containerRef.current?.getBoundingClientRect().top || 0) - 10}px`);
      })
      .on('mouseout', (event, d) => {
        const isCurrentSelected = selectedCell?.jurisdictionId === d.jurisdictionId && selectedCell?.columnKey === d.columnKey;
        d3.select(event.currentTarget)
          .attr('stroke', isCurrentSelected ? '#38bdf8' : (d.pdoom > pdoomThreshold || d.anomalyDetected) ? '#f43f5e' : '#1e293b')
          .attr('stroke-width', isCurrentSelected ? 2.5 : 1);
        tooltip.style('opacity', 0);
      })
      .on('click', (_, d) => {
        setSelectedCell(d);
        if (d.anomalyDetected && onAnomalyDetected) {
          onAnomalyDetected(d);
        }
      });

    // Cell value labels (for legible quick glance)
    rootGroup.selectAll('text.cell-label')
      .data(filteredData)
      .enter()
      .append('text')
      .attr('class', 'cell-label')
      .attr('x', d => (x(d.columnLabel) || 0) + x.bandwidth() / 2)
      .attr('y', d => (y(d.jurisdictionName) || 0) + y.bandwidth() / 2 + 3)
      .attr('text-anchor', 'middle')
      .attr('font-family', 'monospace')
      .attr('font-size', '9px')
      .attr('font-weight', 'bold')
      .attr('fill', d => {
        if (viewMode === 'PDOOM_TRENDS') return d.pdoom > 0.005 ? '#fee2e2' : '#94a3b8';
        if (viewMode === 'PQC_HEALTH') return d.pqcHealth < 95 ? '#fef3c7' : '#e2e8f0';
        return '#f1f5f9';
      })
      .attr('pointer-events', 'none')
      .text(d => {
        if (viewMode === 'PDOOM_TRENDS') return `${(d.pdoom * 100).toFixed(2)}%`;
        if (viewMode === 'PQC_HEALTH') return `${d.pqcHealth.toFixed(0)}%`;
        return `${d.compositeScore.toFixed(0)}`;
      });

  }, [data, viewMode, selectedCell, pdoomThreshold]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
      {/* Top Header & View Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-semibold text-slate-100 font-mono tracking-wide">
              TRANSNATIONAL PQC PROTOCOL HEALTH & P(DOOM) JURISDICTIONAL HEATMAP (D3.JS)
            </h2>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
              FIPS 203/204/205 AUDITED
            </span>
          </div>
          <p className="text-xs text-slate-400 font-mono mt-0.5">
            Real-time matrix correlating existential doom probability trajectories with quantum-resistant key exchange and hardware enclave health across 8 sovereign nodes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Mode Selector */}
          <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800 text-[11px] font-mono">
            <button
              onClick={() => setViewMode('PDOOM_TRENDS')}
              className={`px-2.5 py-1 rounded transition-colors ${
                viewMode === 'PDOOM_TRENDS'
                  ? 'bg-cyan-900 text-cyan-200 border border-cyan-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              p(doom) Trends
            </button>
            <button
              onClick={() => setViewMode('PQC_HEALTH')}
              className={`px-2.5 py-1 rounded transition-colors ${
                viewMode === 'PQC_HEALTH'
                  ? 'bg-cyan-900 text-cyan-200 border border-cyan-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              PQC Protocols
            </button>
            <button
              onClick={() => setViewMode('COMPOSITE')}
              className={`px-2.5 py-1 rounded transition-colors ${
                viewMode === 'COMPOSITE'
                  ? 'bg-cyan-900 text-cyan-200 border border-cyan-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Composite Index
            </button>
          </div>

          <button
            onClick={refreshTelemetry}
            className="p-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-cyan-400 border border-slate-800 transition-colors"
            title="Refresh Heatmap Telemetry"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-cyan-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main Heatmap Container */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-4">
        {/* D3 Heatmap SVG Canvas */}
        <div ref={containerRef} className="xl:col-span-3 bg-slate-950 border border-slate-800 rounded-lg p-3 relative overflow-x-auto">
          {/* Legend */}
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-2 px-2">
            <div className="flex items-center gap-2">
              <span>Low Risk / 100% PQC</span>
              <div className="w-24 h-2 rounded bg-gradient-to-r from-slate-900 via-cyan-600 to-rose-600"></div>
              <span>Critical Breach</span>
            </div>
            <div className="text-[10px] text-slate-500">
              Click cell to inspect cryptographic audit details • Hover for telemetry
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={`${viewMode}-${data.length}-${isRefreshing ? 'refresh' : 'ready'}`}
              initial={{ opacity: 0.55, scale: 0.99 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0.55 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
            >
              <svg ref={svgRef} className="w-full min-w-[620px] block" height={340}></svg>
            </motion.div>
          </AnimatePresence>

          {/* D3 Tooltip overlay */}
          <div
            ref={tooltipRef}
            className="absolute z-20 pointer-events-none opacity-0 bg-slate-900/95 border border-slate-700 shadow-xl rounded-lg p-2.5 backdrop-blur-md transition-opacity duration-150"
            style={{ width: '220px' }}
          ></div>
        </div>

        {/* Selected Cell Deep-Dive Inspector */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 font-mono text-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-cyan-400 border-b border-slate-800 pb-2 mb-3">
              <KeyRound className="w-4 h-4" />
              <span className="font-bold uppercase tracking-wider">Node PQC Inspector</span>
            </div>

            {selectedCell ? (
              <motion.div
                key={`${selectedCell.jurisdictionId}-${selectedCell.columnKey}`}
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2 }}
                className="space-y-3"
              >
                <div>
                  <span className="text-[10px] text-slate-500 uppercase tracking-widest block">Sovereign Jurisdiction</span>
                  <div className="text-slate-100 font-bold text-sm">{selectedCell.jurisdictionName}</div>
                  <div className="text-[10px] text-slate-400">{selectedCell.region}</div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                    <span className="text-[9px] text-slate-500 block">p(doom) Vector</span>
                    <span className={`font-bold text-sm ${selectedCell.pdoom > pdoomThreshold ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {(selectedCell.pdoom * 100).toFixed(4)}%
                    </span>
                  </div>
                  <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                    <span className="text-[9px] text-slate-500 block">PQC Handshake</span>
                    <span className={`font-bold text-sm ${selectedCell.pqcHealth < 95 ? 'text-amber-400' : 'text-cyan-400'}`}>
                      {selectedCell.pqcHealth.toFixed(1)}%
                    </span>
                  </div>
                </div>

                <div>
                  <span className="text-[10px] text-slate-500 uppercase tracking-widest block">Active Metric / Protocol</span>
                  <div className="text-cyan-300 font-bold">{selectedCell.columnLabel}</div>
                </div>

                <div>
                  <span className="text-[10px] text-slate-500 uppercase tracking-widest block">Hardware Enclave State</span>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    {selectedCell.enclaveStatus === 'ATTESTED' ? (
                      <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-950 text-emerald-400 border border-emerald-800 flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3" /> AMD SEV-SNP VERIFIED
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] bg-amber-950 text-amber-400 border border-amber-800 flex items-center gap-1">
                        <ShieldAlert className="w-3 h-3" /> RE-ATTESTATION REQUIRED
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <span className="text-[10px] text-slate-500 uppercase tracking-widest block">PQC WORM Merkle Seal</span>
                  <span className="text-[10px] text-slate-400 font-mono break-all block bg-slate-900 p-1.5 rounded border border-slate-800 mt-1">
                    {selectedCell.merkleSeal}
                  </span>
                </div>

                {selectedCell.anomalyDetected && (
                  <div className="p-2.5 rounded bg-rose-950/40 border border-rose-900 text-rose-300 text-[11px] flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                    <div>
                      <span className="font-bold block">PQC ENTROPY DEVIATION</span>
                      Post-quantum lattice parameters shifted beyond ±0.05 limit. Automated re-attestation challenge dispatched.
                    </div>
                  </div>
                )}
              </motion.div>
            ) : (
              <div className="text-slate-500 text-center py-10">Select any cell to inspect node status.</div>
            )}
          </div>

          <div className="border-t border-slate-800 pt-3 flex justify-between items-center text-[10px] text-slate-500">
            <span>S3 Object Lock Compliance Mode: COMPLIANT</span>
            <span className="text-cyan-400">14,892 Nodes Synchronized</span>
          </div>
        </div>
      </div>
    </div>
  );
};
