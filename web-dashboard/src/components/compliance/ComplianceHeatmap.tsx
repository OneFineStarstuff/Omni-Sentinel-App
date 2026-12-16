import React, { useMemo, useState } from 'react';
import * as d3 from 'd3';
import { Grid, ShieldCheck, AlertTriangle, Layers, Info } from 'lucide-react';
import { GIEN_CONTROL_DOMAINS, ControlDomainSpec } from '../../data/gienDossierData';

interface JurisdictionSpec {
  id: string;
  shortName: string;
  authority: string;
  framework: string;
  baselineOffset: number;
}

const JURISDICTIONS: JurisdictionSpec[] = [
  { id: 'EU', shortName: 'EU (AI Act/DORA)', authority: 'EU AI Office / ESAs', framework: 'EU AI Act & DORA', baselineOffset: 0 },
  { id: 'US', shortName: 'US (Fed/NIST)', authority: 'Federal Reserve / NIST', framework: 'SR 11-7 & NIST AI 600-1', baselineOffset: 1 },
  { id: 'UK', shortName: 'UK (FCA/PRA)', authority: 'FCA & Bank of England', framework: 'FCA SMCR / SS1/23', baselineOffset: -1 },
  { id: 'SG', shortName: 'SG (MAS FEAT)', authority: 'Monetary Authority of Singapore', framework: 'MAS FEAT / Veritas', baselineOffset: 0 },
  { id: 'HK', shortName: 'HK (HKMA AI²)', authority: 'HKMA Fintech 2030', framework: 'HKMA AI² Assurance', baselineOffset: -2 },
  { id: 'CH', shortName: 'CH (FINMA)', authority: 'Swiss FINMA', framework: 'FINMA Circular 2023/1', baselineOffset: 1 },
  { id: 'INTL', shortName: 'Global (ISO/BCBS)', authority: 'ISO/IEC & BIS Basel', framework: 'ISO 42001 & Basel IV', baselineOffset: 0 },
  { id: 'CFE', shortName: 'Planetary (SGR-028)', authority: 'ICGC / GIEN Quorum', framework: 'CFE-1.0 & SGR-028', baselineOffset: 1 },
];

export interface HeatmapNodeCell {
  domain: ControlDomainSpec;
  jurisdiction: JurisdictionSpec;
  complianceDensity: number; // 0..100 %
  riskExposure: number; // 0..1.00 normalized exposure
  opaPassRate: string;
  statusTier: 'OPTIMAL' | 'HIGH_DENSITY' | 'ELEVATED' | 'CRITICAL';
  remediationNote: string;
}

type HeatmapMode = 'COMPLIANCE_DENSITY' | 'RISK_EXPOSURE';

export const ComplianceHeatmap: React.FC = () => {
  const [metricMode, setMetricMode] = useState<HeatmapMode>('COMPLIANCE_DENSITY');
  const [selectedCell, setSelectedCell] = useState<HeatmapNodeCell | null>(null);

  const matrixCells = useMemo<HeatmapNodeCell[][]>(() => {
    return GIEN_CONTROL_DOMAINS.map((dom, dIdx) =>
      JURISDICTIONS.map((jur, jIdx) => {
        // Deterministic realistic variance derived from domain score + jurisdictional baseline
        const deterministicDelta = ((dIdx * 7 + jIdx * 5) % 9) - 4;
        const complianceDensity = Math.max(
          76,
          Math.min(100, dom.complianceScore + jur.baselineOffset + deterministicDelta)
        );

        // Risk exposure inversely correlates with density and amplifies open findings
        const rawExposure =
          (100 - complianceDensity) * 0.018 + dom.openFindings * 0.045;
        const riskExposure = Number(Math.min(0.65, Math.max(0.01, rawExposure)).toFixed(3));

        let statusTier: HeatmapNodeCell['statusTier'] = 'OPTIMAL';
        if (complianceDensity < 86 || riskExposure >= 0.25) {
          statusTier = 'CRITICAL';
        } else if (complianceDensity < 93 || riskExposure >= 0.14) {
          statusTier = 'ELEVATED';
        } else if (complianceDensity < 97) {
          statusTier = 'HIGH_DENSITY';
        }

        const remediationNote =
          statusTier === 'CRITICAL' || statusTier === 'ELEVATED'
            ? `Prioritize ${dom.code} OPA rule sync & enclave PCR re-attestation for ${jur.shortName}.`
            : `All ${dom.activeControls} OSCAL controls verified nominal under ${jur.framework}.`;

        return {
          domain: dom,
          jurisdiction: jur,
          complianceDensity,
          riskExposure,
          opaPassRate: `${Math.round((complianceDensity / 100) * dom.activeControls)}/${dom.activeControls}`,
          statusTier,
          remediationNote,
        };
      })
    );
  }, []);

  const activeCell = selectedCell || matrixCells[8][0]; // Default focus on CD-09 EU hotspot

  // D3 Sequential Color Scales for nodes
  const densityColorScale = useMemo(
    () =>
      d3
        .scaleLinear<string>()
        .domain([78, 89, 95, 100])
        .range(['#be123c', '#d97706', '#0284c7', '#059669'])
        .clamp(true),
    []
  );

  const exposureColorScale = useMemo(
    () =>
      d3
        .scaleLinear<string>()
        .domain([0.01, 0.1, 0.22, 0.35])
        .range(['#065f46', '#0369a1', '#d97706', '#e11d48'])
        .clamp(true),
    []
  );

  const getNodeStyle = (cell: HeatmapNodeCell) => {
    const bgColor =
      metricMode === 'COMPLIANCE_DENSITY'
        ? densityColorScale(cell.complianceDensity)
        : exposureColorScale(cell.riskExposure);

    return {
      backgroundColor: bgColor,
    };
  };

  const summaryStats = useMemo(() => {
    const flat = matrixCells.flat();
    const avgDensity =
      flat.reduce((acc, c) => acc + c.complianceDensity, 0) / flat.length;
    const avgExposure =
      flat.reduce((acc, c) => acc + c.riskExposure, 0) / flat.length;
    const elevatedCount = flat.filter(
      (c) => c.statusTier === 'ELEVATED' || c.statusTier === 'CRITICAL'
    ).length;

    return {
      avgDensity: avgDensity.toFixed(1),
      avgExposure: avgExposure.toFixed(3),
      elevatedCount,
      totalNodes: flat.length,
    };
  }, [matrixCells]);

  return (
    <div
      className="bg-slate-900 border border-slate-800 rounded-xl p-6 font-mono text-xs space-y-5"
      data-testid="compliance-heatmap"
    >
      {/* Header & Mode Switch */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 pb-3 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Grid className="w-5 h-5 text-emerald-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              GIEN 10-Domain &times; Jurisdiction Compliance &amp; Risk Exposure Heatmap
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
              CD-01 – CD-10 Matrix ({summaryStats.totalNodes} Nodes)
            </span>
          </div>
          <p className="text-slate-400 mt-1">
            Maps compliance density (%) and normalized risk exposure across all 10 GIEN Control Domains and 8 sovereign/treaty jurisdictions. Click any color-coded node to inspect OSCAL controls.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMetricMode('COMPLIANCE_DENSITY')}
            className={`px-3 py-1.5 rounded-lg border text-[11px] transition-colors ${
              metricMode === 'COMPLIANCE_DENSITY'
                ? 'bg-emerald-950 text-emerald-300 border-emerald-600 font-bold'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            Compliance Density (%)
          </button>
          <button
            type="button"
            onClick={() => setMetricMode('RISK_EXPOSURE')}
            className={`px-3 py-1.5 rounded-lg border text-[11px] transition-colors ${
              metricMode === 'RISK_EXPOSURE'
                ? 'bg-rose-950 text-rose-300 border-rose-600 font-bold'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            Risk Exposure Score
          </button>
        </div>
      </div>

      {/* Summary Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase">Mean Compliance Density</div>
          <div className="text-lg font-bold text-emerald-400 mt-0.5">
            {summaryStats.avgDensity}%
          </div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase">Mean Risk Exposure</div>
          <div className="text-lg font-bold text-cyan-300 mt-0.5">
            {summaryStats.avgExposure}
          </div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase">Elevated / Critical Nodes</div>
          <div className="text-lg font-bold text-amber-400 mt-0.5">
            {summaryStats.elevatedCount} / {summaryStats.totalNodes}
          </div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase">GIEN Domains Covered</div>
          <div className="text-lg font-bold text-slate-100 mt-0.5">
            {GIEN_CONTROL_DOMAINS.length} / 10 Active
          </div>
        </div>
      </div>

      {/* Heatmap Matrix Table */}
      <div className="overflow-x-auto bg-slate-950 border border-slate-800 rounded-xl p-4">
        <table className="w-full border-separate border-spacing-1.5 min-w-[780px]">
          <thead>
            <tr>
              <th className="text-left text-[10px] text-slate-500 uppercase py-1 px-2 w-60">
                GIEN Control Domain (CD-01 – CD-10)
              </th>
              {JURISDICTIONS.map((jur) => (
                <th
                  key={jur.id}
                  className="text-center text-[10px] text-slate-300 font-bold py-1 px-1"
                  title={`${jur.authority} (${jur.framework})`}
                >
                  {jur.shortName}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrixCells.map((row) => {
              const domain = row[0].domain;
              return (
                <tr key={domain.id}>
                  <td className="py-1 px-2 bg-slate-900/90 border border-slate-800 rounded-lg">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-cyan-400 font-bold">{domain.code}</span>
                      <span className="text-[9px] text-slate-500">{domain.oscalControlId}</span>
                    </div>
                    <div className="text-[11px] text-slate-200 truncate max-w-[215px]">
                      {domain.name}
                    </div>
                  </td>

                  {row.map((cell) => {
                    const isSelected =
                      activeCell.domain.id === cell.domain.id &&
                      activeCell.jurisdiction.id === cell.jurisdiction.id;

                    return (
                      <td key={`${cell.domain.id}-${cell.jurisdiction.id}`} className="text-center">
                        <button
                          type="button"
                          onClick={() => setSelectedCell(cell)}
                          style={getNodeStyle(cell)}
                          className={`w-full h-11 rounded-lg flex flex-col items-center justify-center transition-transform hover:scale-105 text-white font-bold shadow-sm border ${
                            isSelected
                              ? 'ring-2 ring-white border-white scale-105'
                              : 'border-black/30'
                          }`}
                          title={`${cell.domain.code} × ${cell.jurisdiction.shortName}: ${cell.complianceDensity}% density | ${cell.riskExposure} exposure`}
                        >
                          <span className="text-[11px] leading-tight">
                            {metricMode === 'COMPLIANCE_DENSITY'
                              ? `${cell.complianceDensity}%`
                              : cell.riskExposure.toFixed(2)}
                          </span>
                          <span className="text-[9px] opacity-85 font-normal">
                            {cell.opaPassRate}
                          </span>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Color Scale Legend */}
        <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-[10px] text-slate-400">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="uppercase text-slate-500 font-bold">Node Legend:</span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-emerald-600 inline-block" /> Optimal (&ge;97% / &le;0.05)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-sky-600 inline-block" /> High Density (93–96%)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-amber-600 inline-block" /> Elevated Risk (86–92%)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-rose-700 inline-block" /> Critical Exposure (&lt;86% / &ge;0.25)
            </span>
          </div>
          <span className="flex items-center gap-1 text-cyan-400">
            <Info className="w-3 h-3" /> Hover or click any node to inspect domain controls
          </span>
        </div>
      </div>

      {/* Selected Node Inspection Panel */}
      {activeCell && (
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              {activeCell.statusTier === 'OPTIMAL' || activeCell.statusTier === 'HIGH_DENSITY' ? (
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-400" />
              )}
              <span className="text-sm font-bold text-white">
                {activeCell.domain.code}: {activeCell.domain.name}
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300">
                {activeCell.jurisdiction.shortName} &bull; {activeCell.jurisdiction.authority}
              </span>
            </div>
            <p className="text-slate-400 leading-relaxed">{activeCell.domain.description}</p>
            <div className="text-[11px] text-amber-300/90 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{activeCell.remediationNote}</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 shrink-0 text-[11px]">
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[9px] text-slate-500 uppercase">Density</div>
              <div className="text-sm font-bold text-emerald-400 mt-0.5">
                {activeCell.complianceDensity}%
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[9px] text-slate-500 uppercase">Risk Exposure</div>
              <div className="text-sm font-bold text-amber-300 mt-0.5">
                {activeCell.riskExposure.toFixed(3)}
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[9px] text-slate-500 uppercase">OPA Controls</div>
              <div className="text-sm font-bold text-cyan-300 mt-0.5">
                {activeCell.opaPassRate}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
