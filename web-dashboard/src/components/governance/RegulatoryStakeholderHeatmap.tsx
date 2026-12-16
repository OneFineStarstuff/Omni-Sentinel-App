import React, { useState, useMemo } from 'react';
import { Globe, ShieldCheck, AlertTriangle, XCircle, Layers } from 'lucide-react';

interface JurisdictionFramework {
  id: string;
  shortName: string;
  fullName: string;
  region: string;
  opaPackage: string;
}

interface GienControlDomain {
  id: string;
  name: string;
}

interface HeatmapCellDetail {
  domain: GienControlDomain;
  framework: JurisdictionFramework;
  score: number;
  status: 'COMPLIANT' | 'ELEVATED' | 'REMEDIATING';
  oscalControl: string;
  note: string;
}

const GIEN_DOMAINS: GienControlDomain[] = [
  { id: '01', name: 'Constitutional Invariants' },
  { id: '02', name: 'Zero-Trust Attestation' },
  { id: '03', name: 'zkML Proof Pipeline' },
  { id: '04', name: 'PQC Ledger Integrity' },
  { id: '05', name: 'OSCAL Compliance Engine' },
  { id: '06', name: 'Supervisory Digital Twin' },
  { id: '07', name: 'Compute Governance Allocation' },
  { id: '08', name: 'Autonomous Agent Containment' },
  { id: '09', name: 'Vulnerability Remediation' },
  { id: '10', name: 'Guardian Attestation Registry' },
];

const FRAMEWORKS: JurisdictionFramework[] = [
  { id: 'EU_AIA', shortName: 'EU AI Act', fullName: 'EU AI Act (Reg 2024/1689)', region: 'EEA', opaPackage: 'gien.eu_aia.art14' },
  { id: 'NIST_RMF', shortName: 'NIST AI 600-1', fullName: 'NIST AI RMF 1.0 & AI 600-1', region: 'USA', opaPackage: 'gien.nist.measure_2_11' },
  { id: 'ISO_42001', shortName: 'ISO 42001', fullName: 'ISO/IEC 42001:2023 AIMS', region: 'Global', opaPackage: 'gien.iso.aims_cl6' },
  { id: 'BASEL_IV', shortName: 'Basel III/IV', fullName: 'Basel III/IV Operational Resilience', region: 'BIS', opaPackage: 'gien.bcbs.ope50' },
  { id: 'FED_SR', shortName: 'SR 11-7/26-2', fullName: 'Federal Reserve SR 11-7 & SR 26-2', region: 'USA', opaPackage: 'gien.fed.mrm_sr26' },
  { id: 'DORA_NIS2', shortName: 'DORA / NIS2', fullName: 'DORA & NIS2 ICT Resilience', region: 'EU', opaPackage: 'gien.dora.art16' },
  { id: 'MAS_HKMA', shortName: 'MAS / HKMA AI²', fullName: 'MAS FEAT & HKMA Fintech 2030 AI²', region: 'APAC', opaPackage: 'gien.apac.feat_ai2' },
  { id: 'FCA_SMCR', shortName: 'FCA SMCR', fullName: 'FCA SMCR & Consumer Duty', region: 'UK', opaPackage: 'gien.uk.fca_duty' },
  { id: 'SEC_17A4', shortName: 'SEC 17a-4(f)', fullName: 'SEC Rule 17a-4(f) WORM Ledger', region: 'USA', opaPackage: 'gien.sec.worm_17a4' },
  { id: 'CFE_SGR', shortName: 'CFE / SGR-028', fullName: 'CFE-1.0 & Protocol SGR-028', region: 'GIEN', opaPackage: 'gien.treaty.sgr028' },
  { id: 'ICGC_GAL', shortName: 'ICGC / Galactic', fullName: 'ICGC/GASO & Galactic Treaty', region: 'Mesh', opaPackage: 'gien.cosmic.treaty' },
];

function computeCellScore(domainId: string, frameworkId: string): HeatmapCellDetail {
  const domain = GIEN_DOMAINS.find((d) => d.id === domainId)!;
  const framework = FRAMEWORKS.find((f) => f.id === frameworkId)!;

  // Reflect real GIEN-ZTAI-02 remediation in Domain 02 and Domain 09
  let base = 98;
  if (domainId === '02' || domainId === '09') {
    base = frameworkId === 'DORA_NIS2' || frameworkId === 'NIST_RMF' ? 84 : 89;
  } else if (domainId === '03' || domainId === '06') {
    base = 94;
  } else {
    // Deterministic subtle variation across cells
    const hash = (domainId.charCodeAt(1) * 13 + frameworkId.charCodeAt(0) * 7) % 6;
    base = 95 + hash;
  }
  const score = Math.min(100, base);
  const status: HeatmapCellDetail['status'] =
    score >= 95 ? 'COMPLIANT' : score >= 88 ? 'ELEVATED' : 'REMEDIATING';

  return {
    domain,
    framework,
    score,
    status,
    oscalControl: `OSCAL-CD${domain.id}-${framework.id}`,
    note:
      status === 'REMEDIATING'
        ? `GIEN-ZTAI-02 hot-patch active in Region 4 (${score}% RTEE coherence); OPA package ${framework.opaPackage} enforcing failover routing.`
        : `Continuous OSCAL 1.1.2 & OPA policy ${framework.opaPackage} verified nominal (${score}% control adherence).`,
  };
}

export const RegulatoryStakeholderHeatmap: React.FC = () => {
  const matrix = useMemo(() => {
    return GIEN_DOMAINS.map((domain) =>
      FRAMEWORKS.map((fw) => computeCellScore(domain.id, fw.id))
    );
  }, []);

  const [selectedCell, setSelectedCell] = useState<HeatmapCellDetail>(
    matrix[1][5] // Domain 02 x DORA/NIS2 highlight
  );

  const getCellStyle = (score: number) => {
    if (score >= 96) return 'bg-emerald-950/90 text-emerald-300 border-emerald-700/60 hover:border-emerald-400';
    if (score >= 90) return 'bg-cyan-950/80 text-cyan-300 border-cyan-700/60 hover:border-cyan-400';
    return 'bg-amber-950/90 text-amber-300 border-amber-600/80 hover:border-amber-400';
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 font-mono text-xs space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              Regulatory Stakeholder &amp; GIEN Control Domain Heatmap
            </h2>
          </div>
          <p className="text-slate-400 mt-1">
            Maps GIEN Control Domains 01–10 compliance health against tracked terrestrial, financial, and treaty-grade regulatory frameworks.
          </p>
        </div>

        <div className="flex items-center gap-3 text-[10px]">
          <span className="flex items-center gap-1 text-emerald-400">
            <span className="w-2.5 h-2.5 rounded bg-emerald-700 inline-block" /> ≥96% Nominal
          </span>
          <span className="flex items-center gap-1 text-cyan-400">
            <span className="w-2.5 h-2.5 rounded bg-cyan-700 inline-block" /> 90–95% Elevated
          </span>
          <span className="flex items-center gap-1 text-amber-400">
            <span className="w-2.5 h-2.5 rounded bg-amber-600 inline-block" /> &lt;90% Remediating
          </span>
        </div>
      </div>

      {/* Matrix Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[10px]">
          <thead>
            <tr>
              <th className="text-left py-2 px-2 text-slate-400 uppercase border-b border-slate-800 min-w-[175px]">
                GIEN Control Domain
              </th>
              {FRAMEWORKS.map((fw) => (
                <th
                  key={fw.id}
                  className="py-2 px-1.5 text-center text-slate-300 border-b border-slate-800 whitespace-nowrap"
                  title={fw.fullName}
                >
                  <div>{fw.shortName}</div>
                  <div className="text-[8px] text-slate-500 font-normal">{fw.region}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {matrix.map((row, rowIdx) => {
              const domain = GIEN_DOMAINS[rowIdx];
              return (
                <tr key={domain.id} className="hover:bg-slate-800/30">
                  <td className="py-2 px-2 font-semibold text-slate-200 whitespace-nowrap">
                    <span className="text-cyan-400 mr-1.5">CD-{domain.id}</span>
                    {domain.name}
                  </td>
                  {row.map((cell) => {
                    const isSelected =
                      selectedCell.domain.id === cell.domain.id &&
                      selectedCell.framework.id === cell.framework.id;
                    return (
                      <td key={`${cell.domain.id}-${cell.framework.id}`} className="p-1 text-center">
                        <button
                          type="button"
                          onClick={() => setSelectedCell(cell)}
                          className={`w-full py-1.5 px-1 rounded border transition-all font-bold ${getCellStyle(
                            cell.score
                          )} ${isSelected ? 'ring-2 ring-white scale-[1.03]' : ''}`}
                          title={`${cell.domain.name} × ${cell.framework.fullName}: ${cell.score}%`}
                        >
                          {cell.score}%
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Selected Cell Statutory Drilldown */}
      {selectedCell && (
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              {selectedCell.status === 'COMPLIANT' ? (
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
              ) : selectedCell.status === 'ELEVATED' ? (
                <Layers className="w-4 h-4 text-cyan-400" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-400" />
              )}
              <span className="text-slate-100 font-bold">
                CD-{selectedCell.domain.id} ({selectedCell.domain.name}) × {selectedCell.framework.fullName}
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300">
                {selectedCell.oscalControl}
              </span>
            </div>
            <p className="text-slate-400 text-[11px]">{selectedCell.note}</p>
          </div>
          <div className="text-right shrink-0">
            <div className="text-[9px] text-slate-500 uppercase">Control Posture</div>
            <div
              className={`text-lg font-bold ${
                selectedCell.score >= 96
                  ? 'text-emerald-400'
                  : selectedCell.score >= 90
                  ? 'text-cyan-400'
                  : 'text-amber-400'
              }`}
            >
              {selectedCell.score}% ({selectedCell.status})
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
