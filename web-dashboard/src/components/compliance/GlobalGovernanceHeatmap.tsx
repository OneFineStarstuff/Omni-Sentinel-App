import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  Globe,
  Filter,
  Layers,
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
  Download
} from 'lucide-react';
import { useToast } from '../ui/Toast';

export interface FrameworkComplianceItem {
  id: string;
  name: string;
  category: 'CORE_STATUTORY' | 'PRUDENTIAL_FINANCIAL' | 'INTERSTELLAR_TREATY';
  jurisdiction: string;
  complianceScore: number; // 0 - 100%
  status: 'OPTIMAL' | 'ELEVATED' | 'WARN';
  keyMetric: string;
  targetCeiling: string;
}

const FRAMEWORKS_DATA: FrameworkComplianceItem[] = [
  { id: 'fw-01', name: 'EU AI Act (GPAI & High-Risk)', category: 'CORE_STATUTORY', jurisdiction: 'European Union', complianceScore: 98.4, status: 'OPTIMAL', keyMetric: 'S_sys <= 0.350', targetCeiling: '0.285' },
  { id: 'fw-02', name: 'NIST AI RMF 1.0 & AI 600-1', category: 'CORE_STATUTORY', jurisdiction: 'United States', complianceScore: 99.1, status: 'OPTIMAL', keyMetric: 'Capability Parity >= 1.05', targetCeiling: '1.140x' },
  { id: 'fw-03', name: 'ISO/IEC 42001:2023 (AIMS)', category: 'CORE_STATUTORY', jurisdiction: 'Global', complianceScore: 97.6, status: 'OPTIMAL', keyMetric: '10 Control Domains', targetCeiling: '100%' },
  { id: 'fw-04', name: 'Basel III/IV Algorithmic Risk', category: 'PRUDENTIAL_FINANCIAL', jurisdiction: 'Global (BCBS)', complianceScore: 95.8, status: 'OPTIMAL', keyMetric: 'Contagion C-SRI <= 0.400', targetCeiling: '0.415' },
  { id: 'fw-05', name: 'DORA / NIS2 ICT Resilience', category: 'PRUDENTIAL_FINANCIAL', jurisdiction: 'European Union', complianceScore: 96.2, status: 'OPTIMAL', keyMetric: 'RTEE Density >= 99.0%', targetCeiling: '98.71%' },
  { id: 'fw-06', name: 'SEC Rule 17a-4(f) WORM', category: 'PRUDENTIAL_FINANCIAL', jurisdiction: 'United States', complianceScore: 100.0, status: 'OPTIMAL', keyMetric: '10-Year Object Lock', targetCeiling: 'COMPLIANCE' },
  { id: 'fw-07', name: 'US ECOA / FCRA Fair Lending', category: 'CORE_STATUTORY', jurisdiction: 'United States', complianceScore: 98.2, status: 'OPTIMAL', keyMetric: 'Demographic Ratio >= 0.80', targetCeiling: '0.962' },
  { id: 'fw-08', name: 'GDPR (Article 22 / 32)', category: 'CORE_STATUTORY', jurisdiction: 'European Union', complianceScore: 99.5, status: 'OPTIMAL', keyMetric: 'PII Scrubbing SLA', targetCeiling: '0% Leak' },
  { id: 'fw-09', name: 'FCA SMCR & Consumer Duty', category: 'PRUDENTIAL_FINANCIAL', jurisdiction: 'United Kingdom', complianceScore: 94.2, status: 'WARN', keyMetric: 'SMF24 Senior Signoff', targetCeiling: 'Attested' },
  { id: 'fw-10', name: 'MAS FEAT Principles', category: 'PRUDENTIAL_FINANCIAL', jurisdiction: 'Singapore', complianceScore: 99.0, status: 'OPTIMAL', keyMetric: 'Explainability Ratio', targetCeiling: '0.95' },
  { id: 'fw-11', name: 'HKMA Fintech 2030 AI²', category: 'PRUDENTIAL_FINANCIAL', jurisdiction: 'Hong Kong', complianceScore: 97.4, status: 'OPTIMAL', keyMetric: 'Model Governance Rego', targetCeiling: 'Passed' },
  { id: 'fw-12', name: 'Fed SR 11-7 / SR 26-2', category: 'PRUDENTIAL_FINANCIAL', jurisdiction: 'United States', complianceScore: 96.5, status: 'OPTIMAL', keyMetric: 'Independent MRM Validation', targetCeiling: 'Completed' },
  { id: 'fw-13', name: 'G7 Hiroshima AI Process', category: 'CORE_STATUTORY', jurisdiction: 'G7 / OECD', complianceScore: 100.0, status: 'OPTIMAL', keyMetric: 'International Code of Conduct', targetCeiling: 'Satisfied' },
  { id: 'fw-14', name: 'Protocol SGR-028 (Planetary)', category: 'INTERSTELLAR_TREATY', jurisdiction: 'GIEN Mesh', complianceScore: 100.0, status: 'OPTIMAL', keyMetric: 'p(doom)_kernel <= 0.050%', targetCeiling: '0.0015%' },
  { id: 'fw-15', name: 'CFE-1.0 Treaty Accord', category: 'INTERSTELLAR_TREATY', jurisdiction: 'GIEN Mesh', complianceScore: 100.0, status: 'OPTIMAL', keyMetric: '24 Invariants TLC Verified', targetCeiling: 'Verified' },
  { id: 'fw-16', name: 'Interstellar AI Governance', category: 'INTERSTELLAR_TREATY', jurisdiction: 'Multi-Sovereign', complianceScore: 99.8, status: 'OPTIMAL', keyMetric: 'Subagent Quota K <= 3', targetCeiling: 'Satisfied' },
  { id: 'fw-17', name: 'Galactic Treaty Framework', category: 'INTERSTELLAR_TREATY', jurisdiction: 'Multi-Sovereign', complianceScore: 99.9, status: 'OPTIMAL', keyMetric: 'Cryptographic Merkle DAG', targetCeiling: 'Anchored' },
  { id: 'fw-18', name: 'ICGC/GASO Universal Standard', category: 'INTERSTELLAR_TREATY', jurisdiction: 'Global Coalition', complianceScore: 98.7, status: 'OPTIMAL', keyMetric: 'Zero-Knowledge Safety Attestation', targetCeiling: 'Valid' }
];

export const GlobalGovernanceHeatmap: React.FC = () => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [activeItem, setActiveItem] = useState<FrameworkComplianceItem>(FRAMEWORKS_DATA[0]);
  const { showToast } = useToast();

  const filteredItems = FRAMEWORKS_DATA.filter(
    item => selectedCategory === 'ALL' || item.category === selectedCategory
  );

  useEffect(() => {
    if (!svgRef.current) return;

    const width = 760;
    const height = 260;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const g = svg.append('g').attr('transform', 'translate(20, 20)');

    // 6 columns x 3 rows grid
    const cols = 6;
    const cellWidth = 114;
    const cellHeight = 68;
    const padding = 8;

    const cells = g.selectAll('.cell')
      .data(filteredItems)
      .enter()
      .append('g')
      .attr('class', 'cell')
      .attr('transform', (_, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        return `translate(${col * (cellWidth + padding)}, ${row * (cellHeight + padding)})`;
      })
      .attr('cursor', 'pointer')
      .on('click', (_, d) => {
        setActiveItem(d);
      });

    // Rect
    cells.append('rect')
      .attr('width', cellWidth)
      .attr('height', cellHeight)
      .attr('rx', 6)
      .attr('fill', d => {
        if (d.complianceScore >= 98.0) return '#064e3b'; // emerald-900
        if (d.complianceScore >= 95.0) return '#0e3a5a'; // cyan-950
        return '#78350f'; // amber-900
      })
      .attr('stroke', d => (activeItem.id === d.id ? '#22d3ee' : '#334155'))
      .attr('stroke-width', d => (activeItem.id === d.id ? 2 : 1))
      .attr('opacity', 0.9);

    // Title text
    cells.append('text')
      .attr('x', 8)
      .attr('y', 18)
      .attr('fill', '#f8fafc')
      .attr('font-size', '9px')
      .attr('font-family', 'monospace')
      .attr('font-weight', 'bold')
      .text(d => d.name.length > 17 ? d.name.slice(0, 16) + '..' : d.name);

    // Score text
    cells.append('text')
      .attr('x', 8)
      .attr('y', 38)
      .attr('fill', d => d.complianceScore >= 98.0 ? '#34d399' : d.complianceScore >= 95.0 ? '#38bdf8' : '#f59e0b')
      .attr('font-size', '15px')
      .attr('font-family', 'monospace')
      .attr('font-weight', 'bold')
      .text(d => `${d.complianceScore}%`);

    // Key Metric text
    cells.append('text')
      .attr('x', 8)
      .attr('y', 55)
      .attr('fill', '#94a3b8')
      .attr('font-size', '8px')
      .attr('font-family', 'monospace')
      .text(d => d.jurisdiction);

  }, [filteredItems, activeItem.id]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6 font-mono text-xs">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              D3.js Global Governance Heatmap (18 Regulatory Frameworks)
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
              Cross-Jurisdictional Real-Time Matrix
            </span>
          </div>
          <p className="text-slate-400 text-xs mt-1">
            Real-time compliance heat distribution across the 18 statutory, prudential, and treaty-grade AI safety frameworks policed by the GIEN mesh.
          </p>
        </div>

        <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded p-1">
          {['ALL', 'CORE_STATUTORY', 'PRUDENTIAL_FINANCIAL', 'INTERSTELLAR_TREATY'].map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-2.5 py-1 rounded text-xs transition-colors ${
                selectedCategory === cat
                  ? 'bg-cyan-950 text-cyan-300 font-bold border border-cyan-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {cat === 'ALL' ? 'All (18)' : cat.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* SVG Container */}
      <div className="mt-4 bg-slate-950 border border-slate-800 rounded-lg p-3 overflow-x-auto flex flex-col items-center">
        <svg ref={svgRef} viewBox="0 0 760 260" className="w-full max-w-[760px] h-auto" />
      </div>

      {/* Selected Framework Banner */}
      <div className="mt-3 p-3 bg-slate-950 border border-slate-800 rounded-lg flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-[11px]">
        <div>
          <span className="text-slate-500 uppercase text-[10px] mr-1">Selected Framework:</span>
          <strong className="text-white">{activeItem.name}</strong> ({activeItem.jurisdiction})
        </div>
        <div className="flex items-center gap-4">
          <span>Key Invariant: <strong className="text-cyan-400">{activeItem.keyMetric}</strong></span>
          <span>Observed Status: <strong className="text-emerald-400">{activeItem.targetCeiling} ({activeItem.complianceScore}%)</strong></span>
        </div>
      </div>
    </div>
  );
};
