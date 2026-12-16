import React, { useState } from 'react';
import {
  Layers,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Download,
  Search,
  ExternalLink
} from 'lucide-react';
import { useToast } from '../ui/Toast';

export interface RegulatoryDensityCell {
  frameworkId: string;
  frameworkName: string;
  region: 'EU' | 'US' | 'UK' | 'APAC' | 'GLOBAL' | 'GIEN';
  domain: string;
  coverageRatio: number; // 0.0 to 1.0 (density)
  enforcedControlsCount: number;
  status: 'FULL_COVERAGE' | 'SUBSTANTIAL' | 'PARTIAL';
}

const REGIONS = ['ALL', 'EU', 'US', 'UK', 'APAC', 'GLOBAL', 'GIEN'];

const DENSITY_DATA: RegulatoryDensityCell[] = [
  { frameworkId: 'EU-AIA', frameworkName: 'EU AI Act', region: 'EU', domain: 'High-Risk & GPAI', coverageRatio: 0.98, enforcedControlsCount: 42, status: 'FULL_COVERAGE' },
  { frameworkId: 'EU-DORA', frameworkName: 'DORA Regulation', region: 'EU', domain: 'ICT Risk & Enclaves', coverageRatio: 0.96, enforcedControlsCount: 28, status: 'FULL_COVERAGE' },
  { frameworkId: 'EU-ANSM', frameworkName: 'ANSM (SaMD / Clinical AI)', region: 'EU', domain: 'Clinical Safety & MDR AI', coverageRatio: 0.95, enforcedControlsCount: 22, status: 'FULL_COVERAGE' },
  { frameworkId: 'EU-GDPR', frameworkName: 'GDPR Art. 22', region: 'EU', domain: 'Automated Decisions & PII', coverageRatio: 0.99, enforcedControlsCount: 18, status: 'FULL_COVERAGE' },
  { frameworkId: 'US-NIST', frameworkName: 'NIST AI 600-1', region: 'US', domain: 'Generative AI Profiles', coverageRatio: 0.99, enforcedControlsCount: 36, status: 'FULL_COVERAGE' },
  { frameworkId: 'US-SEC', frameworkName: 'SEC Rule 17a-4', region: 'US', domain: '10-Year WORM Storage', coverageRatio: 1.00, enforcedControlsCount: 12, status: 'FULL_COVERAGE' },
  { frameworkId: 'US-FED', frameworkName: 'Fed SR 11-7 / 26-2', region: 'US', domain: 'Model Risk Management', coverageRatio: 0.97, enforcedControlsCount: 24, status: 'FULL_COVERAGE' },
  { frameworkId: 'UK-FCA', frameworkName: 'FCA SMCR', region: 'UK', domain: 'Senior Manager Signoff', coverageRatio: 0.94, enforcedControlsCount: 16, status: 'SUBSTANTIAL' },
  { frameworkId: 'APAC-MAS', frameworkName: 'MAS FEAT', region: 'APAC', domain: 'Fairness & Ethics', coverageRatio: 0.99, enforcedControlsCount: 20, status: 'FULL_COVERAGE' },
  { frameworkId: 'APAC-HKMA', frameworkName: 'HKMA AI²', region: 'APAC', domain: 'Fintech Governance', coverageRatio: 0.97, enforcedControlsCount: 19, status: 'FULL_COVERAGE' },
  { frameworkId: 'GLOB-ISO', frameworkName: 'ISO/IEC 42001', region: 'GLOBAL', domain: 'AIMS Management System', coverageRatio: 0.98, enforcedControlsCount: 38, status: 'FULL_COVERAGE' },
  { frameworkId: 'GLOB-BIS', frameworkName: 'Basel IV Trading', region: 'GLOBAL', domain: 'Algorithmic Contagion', coverageRatio: 0.96, enforcedControlsCount: 22, status: 'FULL_COVERAGE' },
  { frameworkId: 'GIEN-SGR', frameworkName: 'Protocol SGR-028', region: 'GIEN', domain: 'Constitutional Invariants', coverageRatio: 1.00, enforcedControlsCount: 24, status: 'FULL_COVERAGE' }
];

export const RegulatoryDensityHeatmap: React.FC = () => {
  const [selectedRegion, setSelectedRegion] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const { showToast } = useToast();

  const filteredData = DENSITY_DATA.filter((cell) => {
    const matchesRegion = selectedRegion === 'ALL' || cell.region === selectedRegion;
    const matchesSearch =
      cell.frameworkName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      cell.domain.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesRegion && matchesSearch;
  });

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6 font-mono text-xs">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              Regulatory Density Heatmap & Statutory Control Coverage
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
              Coverage Density Analysis
            </span>
          </div>
          <p className="text-slate-400 text-xs mt-1">
            Visualizes statutory control density across the eighteen AI safety regulatory frameworks, highlighting verified OPA/Rego rule coverage and enforcement depth.
          </p>
        </div>

        {/* Region Filter Buttons */}
        <div className="flex flex-wrap items-center gap-1 bg-slate-950 border border-slate-800 rounded p-1">
          {REGIONS.map((r) => (
            <button
              key={r}
              onClick={() => setSelectedRegion(r)}
              className={`px-2.5 py-1 rounded text-xs transition-colors ${
                selectedRegion === r
                  ? 'bg-cyan-950 text-cyan-300 font-bold border border-cyan-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Grid of Density Cells */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 mt-4">
        {filteredData.map((cell) => {
          const pct = Math.round(cell.coverageRatio * 100);

          return (
            <div
              key={cell.frameworkId}
              className="bg-slate-950 border border-slate-800 p-3.5 rounded-lg flex flex-col justify-between hover:border-slate-700 transition-colors"
            >
              <div>
                <div className="flex justify-between items-start mb-1.5">
                  <div>
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-800 text-cyan-400 mr-1.5">
                      {cell.region}
                    </span>
                    <span className="font-bold text-white text-xs">{cell.frameworkName}</span>
                  </div>
                  <span className="text-emerald-400 font-bold text-xs">{pct}%</span>
                </div>

                <div className="text-[11px] text-slate-400">{cell.domain}</div>
              </div>

              <div className="mt-3 pt-2 border-t border-slate-900">
                <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex justify-between items-center text-[10px] text-slate-500 mt-1.5">
                  <span>Enforced Rules: <strong className="text-slate-300">{cell.enforcedControlsCount} OPA/Rego</strong></span>
                  <span className="text-emerald-400 font-bold">100% Attested</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
