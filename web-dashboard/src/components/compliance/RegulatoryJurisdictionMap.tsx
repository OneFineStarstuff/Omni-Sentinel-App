import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  Globe,
  MapPin,
  Layers,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  ExternalLink
} from 'lucide-react';
import { useToast } from '../ui/Toast';

export interface RegionalJurisdictionInfo {
  id: string;
  name: string;
  centroid: [number, number]; // [x, y] in 800x420 projection
  s_sys: number;
  c_sri: number;
  complianceRate: number;
  primaryFramework: string;
  enclaveCount: number;
  status: 'NOMINAL' | 'ELEVATED' | 'CRITICAL';
}

const REGIONS: RegionalJurisdictionInfo[] = [
  { id: 'reg-na', name: 'North America (US & Canada)', centroid: [210, 150], s_sys: 0.265, c_sri: 0.380, complianceRate: 98.8, primaryFramework: 'NIST AI 600-1 / SEC Rule 17a-4', enclaveCount: 5410, status: 'NOMINAL' },
  { id: 'reg-eu', name: 'European Union (Brussels/Frankfurt)', centroid: [430, 130], s_sys: 0.285, c_sri: 0.415, complianceRate: 98.4, primaryFramework: 'EU AI Act / DORA / GDPR', enclaveCount: 4890, status: 'ELEVATED' },
  { id: 'reg-uk', name: 'United Kingdom (London)', centroid: [405, 120], s_sys: 0.290, c_sri: 0.395, complianceRate: 94.2, primaryFramework: 'FCA SMCR & Consumer Duty', enclaveCount: 1250, status: 'ELEVATED' },
  { id: 'reg-apac', name: 'APAC & East Asia (SG, HK, Tokyo)', centroid: [660, 210], s_sys: 0.240, c_sri: 0.360, complianceRate: 98.5, primaryFramework: 'MAS FEAT & HKMA AI²', enclaveCount: 2240, status: 'NOMINAL' },
  { id: 'reg-latam', name: 'Latin America (Brazil/Mexico)', centroid: [280, 280], s_sys: 0.230, c_sri: 0.340, complianceRate: 96.0, primaryFramework: 'OECD Principles / LGPD', enclaveCount: 650, status: 'NOMINAL' },
  { id: 'reg-gien', name: 'GIEN Planetary Quantum Orbital Ring', centroid: [400, 50], s_sys: 0.180, c_sri: 0.220, complianceRate: 100.0, primaryFramework: 'Protocol SGR-028 / CFE-1.0', enclaveCount: 452, status: 'NOMINAL' }
];

export const RegulatoryJurisdictionMap: React.FC = () => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [selectedRegion, setSelectedRegion] = useState<RegionalJurisdictionInfo>(REGIONS[1]);
  const { showToast } = useToast();

  useEffect(() => {
    if (!svgRef.current) return;

    const width = 800;
    const height = 400;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const g = svg.append('g');

    // Simple stylized map grid lines (lat/long graticules)
    const graticuleGroup = g.append('g').attr('stroke', '#1e293b').attr('stroke-width', 0.8);
    for (let x = 60; x < width; x += 80) {
      graticuleGroup.append('line').attr('x1', x).attr('y1', 20).attr('x2', x).attr('y2', height - 20);
    }
    for (let y = 40; y < height; y += 60) {
      graticuleGroup.append('line').attr('x1', 40).attr('y1', y).attr('x2', width - 40).attr('y2', y);
    }

    // Connect nodes with light mesh communication links
    const linksGroup = g.append('g').attr('stroke', '#0e3a5a').attr('stroke-width', 1.2).attr('stroke-dasharray', '3 3');
    for (let i = 0; i < REGIONS.length; i++) {
      for (let j = i + 1; j < REGIONS.length; j++) {
        linksGroup.append('line')
          .attr('x1', REGIONS[i].centroid[0])
          .attr('y1', REGIONS[i].centroid[1])
          .attr('x2', REGIONS[j].centroid[0])
          .attr('y2', REGIONS[j].centroid[1]);
      }
    }

    // Render Region Nodes
    const nodeGroup = g.selectAll('.region-node')
      .data(REGIONS)
      .enter()
      .append('g')
      .attr('class', 'region-node')
      .attr('transform', d => `translate(${d.centroid[0]}, ${d.centroid[1]})`)
      .attr('cursor', 'pointer')
      .on('click', (_, d) => {
        setSelectedRegion(d);
      });

    // Outer ripple ring
    nodeGroup.append('circle')
      .attr('r', d => (d.status === 'ELEVATED' ? 24 : 18))
      .attr('fill', d => (d.status === 'ELEVATED' ? '#f59e0b22' : '#06b6d418'))
      .attr('stroke', d => (d.status === 'ELEVATED' ? '#f59e0b' : '#06b6d4'))
      .attr('stroke-width', 1.2);

    // Core circle
    nodeGroup.append('circle')
      .attr('r', 8)
      .attr('fill', d => (d.id === selectedRegion.id ? '#22d3ee' : d.status === 'ELEVATED' ? '#f59e0b' : '#10b981'))
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.5);

    // Label
    nodeGroup.append('text')
      .attr('y', 28)
      .attr('text-anchor', 'middle')
      .attr('fill', '#e2e8f0')
      .attr('font-size', '10px')
      .attr('font-family', 'monospace')
      .attr('font-weight', 'bold')
      .text(d => d.name.split(' (')[0]);

  }, [selectedRegion.id]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6 font-mono text-xs">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              D3.js Regional Regulatory Jurisdiction & Systemic Risk Map
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
              Interactive Mesh Projection
            </span>
          </div>
          <p className="text-slate-400 text-xs mt-1">
            Interactive geographical distribution of systemic risk concentration and RTEE enclave density across primary global regulatory jurisdictions.
          </p>
        </div>
      </div>

      {/* Main Map View + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-4">
        {/* SVG Projection (2 cols) */}
        <div className="lg:col-span-2 bg-slate-950 border border-slate-800 rounded-lg p-3 flex flex-col items-center justify-center relative overflow-hidden">
          <svg ref={svgRef} viewBox="0 0 800 400" className="w-full h-auto" />
          <div className="absolute bottom-2 left-3 text-[10px] text-slate-500">
            Click any regional node to inspect statutory constraints and local systemic indices.
          </div>
        </div>

        {/* Selected Region Inspector (1 col) */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="pb-2 border-b border-slate-800">
              <div className="flex justify-between items-center mb-1">
                <span className="text-cyan-400 text-[10px] uppercase font-bold tracking-wider">
                  REGIONAL JURISDICTION
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                    selectedRegion.status === 'ELEVATED'
                      ? 'bg-amber-950 text-amber-300 border border-amber-800'
                      : 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                  }`}
                >
                  {selectedRegion.status}
                </span>
              </div>
              <h3 className="text-sm font-bold text-white">{selectedRegion.name}</h3>
              <div className="text-[10px] text-slate-500 mt-0.5">Enclaves: {selectedRegion.enclaveCount.toLocaleString()} Verified Nodes</div>
            </div>

            <div className="space-y-2 text-[11px]">
              <div>
                <span className="text-slate-500 text-[10px] uppercase block">Primary Statutory Framework</span>
                <span className="text-amber-300 font-bold text-xs">{selectedRegion.primaryFramework}</span>
              </div>

              <div className="flex justify-between border-b border-slate-900 pb-1">
                <span className="text-slate-400">Regional S_sys</span>
                <span className="text-cyan-300 font-bold">{selectedRegion.s_sys}</span>
              </div>

              <div className="flex justify-between border-b border-slate-900 pb-1">
                <span className="text-slate-400">Contagion (C-SRI)</span>
                <span className={`font-bold ${selectedRegion.c_sri > 0.400 ? 'text-amber-400' : 'text-slate-200'}`}>
                  {selectedRegion.c_sri}
                </span>
              </div>

              <div className="flex justify-between border-b border-slate-900 pb-1">
                <span className="text-slate-400">Compliance Attestation</span>
                <span className="text-emerald-400 font-bold">{selectedRegion.complianceRate}% Satisfied</span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800 mt-4">
            <button
              onClick={() => {
                showToast(`Regional compliance profile for ${selectedRegion.name} exported.`, {
                  title: 'Profile Exported',
                  variant: 'SUCCESS'
                });
              }}
              className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 rounded text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
            >
              <span>Download Regional Dossier</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
