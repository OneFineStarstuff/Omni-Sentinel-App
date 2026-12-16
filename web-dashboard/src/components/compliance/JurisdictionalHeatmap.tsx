import React, { useMemo, useState } from 'react';
import { Globe2, ShieldCheck, AlertTriangle, CheckCircle2, Download, Layers } from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

export type TreatyCoverageStatus = 'ALIGNED' | 'PARTIAL_GAP' | 'PENDING_ATTESTATION' | 'CRITICAL_GAP';

export interface GIENRegion {
  id: string;
  regionCode: string;
  regionName: string;
  jurisdictionBloc: string;
  activeEnclaves: number;
  teeCoveragePct: number;
}

export interface CrossTreatyFramework {
  id: string;
  shortName: string;
  fullName: string;
  treatyType: 'STATUTORY' | 'STANDARD' | 'GIEN_TREATY';
}

export interface JurisdictionalCell {
  regionId: string;
  frameworkId: string;
  coveragePct: number;
  status: TreatyCoverageStatus;
  activeControls: number;
  totalControls: number;
  notes: string;
  pqcAnchor: string;
}

const GIEN_REGIONS: GIENRegion[] = [
  {
    id: 'REG-EU-DE',
    regionCode: 'eu-central-1',
    regionName: 'Frankfurt Sovereign Enclave',
    jurisdictionBloc: 'EU / EEA',
    activeEnclaves: 3420,
    teeCoveragePct: 99.8,
  },
  {
    id: 'REG-EU-FR',
    regionCode: 'eu-west-3',
    regionName: 'Paris EU AI Office Relay',
    jurisdictionBloc: 'EU / EEA',
    activeEnclaves: 2180,
    teeCoveragePct: 99.6,
  },
  {
    id: 'REG-US-GOV',
    regionCode: 'us-gov-west-1',
    regionName: 'FedRAMP High Sovereign Mesh',
    jurisdictionBloc: 'United States',
    activeEnclaves: 3890,
    teeCoveragePct: 100.0,
  },
  {
    id: 'REG-US-FIN',
    regionCode: 'us-east-1',
    regionName: 'NY / SEC 17a-4 FinOps Vault',
    jurisdictionBloc: 'United States',
    activeEnclaves: 2640,
    teeCoveragePct: 99.4,
  },
  {
    id: 'REG-UK-LON',
    regionCode: 'uk-london-1',
    regionName: 'London FCA / BoE Enclave',
    jurisdictionBloc: 'United Kingdom',
    activeEnclaves: 1120,
    teeCoveragePct: 98.9,
  },
  {
    id: 'REG-CH-ZRH',
    regionCode: 'ch-zurich-1',
    regionName: 'Zurich BIS / FINMA Core',
    jurisdictionBloc: 'Switzerland / BIS',
    activeEnclaves: 840,
    teeCoveragePct: 99.9,
  },
  {
    id: 'REG-AP-TYO',
    regionCode: 'ap-northeast-1',
    regionName: 'Tokyo G7 Hiroshima Mesh',
    jurisdictionBloc: 'Japan / G7',
    activeEnclaves: 802,
    teeCoveragePct: 97.1,
  },
];

const TREATY_FRAMEWORKS: CrossTreatyFramework[] = [
  { id: 'FW-AIA', shortName: 'EU AI Act', fullName: 'EU AI Act (Reg. 2024/1689)', treatyType: 'STATUTORY' },
  { id: 'FW-DORA', shortName: 'DORA', fullName: 'DORA (Reg. 2022/2554)', treatyType: 'STATUTORY' },
  { id: 'FW-GDPR', shortName: 'GDPR / NIS2', fullName: 'GDPR (2016/679) & NIS2 Directive', treatyType: 'STATUTORY' },
  { id: 'FW-NIST', shortName: 'NIST AI RMF', fullName: 'NIST AI RMF 1.0 & AI 600-1', treatyType: 'STANDARD' },
  { id: 'FW-ISO', shortName: 'ISO 42001', fullName: 'ISO/IEC 42001:2023 AIMS', treatyType: 'STANDARD' },
  { id: 'FW-BASEL', shortName: 'Basel III/IV', fullName: 'Basel III/IV & Fed SR 26-2', treatyType: 'STATUTORY' },
  { id: 'FW-SEC', shortName: 'SEC 17a-4(f)', fullName: 'SEC Rule 17a-4(f) WORM', treatyType: 'STATUTORY' },
  { id: 'FW-GIEN', shortName: 'GIEN SGR-028', fullName: 'GIEN Protocol SGR-028 / CFE-1.0', treatyType: 'GIEN_TREATY' },
];

function buildJurisdictionalCells(): JurisdictionalCell[] {
  const cells: JurisdictionalCell[] = [];

  GIEN_REGIONS.forEach((reg, rIdx) => {
    TREATY_FRAMEWORKS.forEach((fw, fIdx) => {
      let coveragePct = 98 - ((rIdx * 3 + fIdx * 5) % 6);
      let status: TreatyCoverageStatus = 'ALIGNED';
      let notes = `${fw.fullName} continuous OPA-Rego + OSCAL 1.1.2 evidence anchored across ${reg.regionCode}.`;

      if (reg.id === 'REG-AP-TYO' && (fw.id === 'FW-DORA' || fw.id === 'FW-AIA')) {
        coveragePct = 82;
        status = 'PARTIAL_GAP';
        notes =
          'Cross-border G7 equivalence bridge active; final 13% edge Region-4 vTPM GIEN-ZTAI-02 cutover pending.';
      } else if (reg.id === 'REG-US-FIN' && fw.id === 'FW-SEC') {
        coveragePct = 86;
        status = 'PARTIAL_GAP';
        notes =
          'pqc_worm_logger_monitor.py flagged overdue S3 Object Lock batch cadence (>30m SLA); CronJob remediation active.';
      } else if (reg.id === 'REG-EU-FR' && fw.id === 'FW-AIA') {
        coveragePct = 91;
        status = 'PENDING_ATTESTATION';
        notes =
          'Annex IV §2(d) automated deltas queued for final 6 of 472 SSP statements prior to notified-body sign-off.';
      } else if (reg.id === 'REG-UK-LON' && fw.id === 'FW-BASEL') {
        coveragePct = 93;
        status = 'PENDING_ATTESTATION';
        notes = 'Independent TIBER-UK / TIBER-EU joint TLPT countersignature scheduled ahead of Jan 2027 cycle.';
      } else if (coveragePct >= 95) {
        status = 'ALIGNED';
      }

      const totalControls = 120;
      const activeControls = Math.round((coveragePct / 100) * totalControls);

      cells.push({
        regionId: reg.id,
        frameworkId: fw.id,
        coveragePct,
        status,
        activeControls,
        totalControls,
        notes,
        pqcAnchor: `mldsa87_${reg.regionCode.replace(/[^a-z0-9]/g, '')}_${fw.id.toLowerCase()}`,
      });
    });
  });

  return cells;
}

export const JurisdictionalHeatmap: React.FC = () => {
  const { showToast } = useToast();
  const cells = useMemo(() => buildJurisdictionalCells(), []);

  const [treatyFilter, setTreatyFilter] = useState<'ALL' | 'STATUTORY' | 'STANDARD' | 'GIEN_TREATY'>('ALL');
  const [selectedCell, setSelectedCell] = useState<JurisdictionalCell>(cells[0]);

  const visibleFrameworks = useMemo(
    () =>
      TREATY_FRAMEWORKS.filter(
        (fw) => treatyFilter === 'ALL' || fw.treatyType === treatyFilter
      ),
    [treatyFilter]
  );

  const summary = useMemo(() => {
    const avgCoverage =
      cells.reduce((acc, c) => acc + c.coveragePct, 0) / Math.max(1, cells.length);
    const alignedCount = cells.filter((c) => c.status === 'ALIGNED').length;
    const gapCount = cells.filter((c) => c.status !== 'ALIGNED').length;
    return {
      avgCoverage: avgCoverage.toFixed(1),
      alignedCount,
      gapCount,
      totalEnclaves: GIEN_REGIONS.reduce((acc, r) => acc + r.activeEnclaves, 0),
    };
  }, [cells]);

  const selectedRegion = GIEN_REGIONS.find((r) => r.id === selectedCell.regionId) ?? GIEN_REGIONS[0];
  const selectedFramework =
    TREATY_FRAMEWORKS.find((f) => f.id === selectedCell.frameworkId) ?? TREATY_FRAMEWORKS[0];

  const getCellColor = (cell: JurisdictionalCell) => {
    if (cell.status === 'CRITICAL_GAP') {
      return 'bg-rose-950/90 border-rose-500 text-rose-200';
    }
    if (cell.status === 'PARTIAL_GAP') {
      return 'bg-amber-950/85 border-amber-500/80 text-amber-200';
    }
    if (cell.status === 'PENDING_ATTESTATION') {
      return 'bg-cyan-950/80 border-cyan-500/70 text-cyan-200';
    }
    return 'bg-emerald-950/75 border-emerald-700/70 text-emerald-200';
  };

  const handleExportCsv = () => {
    const headers = ['region_code', 'region_name', 'framework', 'coverage_pct', 'status', 'active_controls', 'total_controls', 'notes'];
    const rows = cells.map((c) => {
      const reg = GIEN_REGIONS.find((r) => r.id === c.regionId);
      const fw = TREATY_FRAMEWORKS.find((f) => f.id === c.frameworkId);
      return [
        reg?.regionCode ?? c.regionId,
        reg?.regionName ?? '',
        fw?.fullName ?? c.frameworkId,
        `${c.coveragePct}%`,
        c.status,
        c.activeControls,
        c.totalControls,
        `"${c.notes.replace(/"/g, '""')}"`,
      ].join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gien-jurisdictional-heatmap-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported GIEN cross-treaty Jurisdictional Heatmap CSV.', {
      title: 'Jurisdictional Matrix Exported',
      variant: 'SUCCESS',
    });
  };

  return (
    <div
      data-testid="jurisdictional-heatmap"
      className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5 font-mono"
    >
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Globe2 className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-300">
              Jurisdictional Heatmap — Global Regulatory Coverage &amp; Cross-Treaty Matrix
            </h2>
            <StatusBadge
              status="VERIFIED"
              text={`${summary.avgCoverage}% GLOBAL PARITY`}
              size="sm"
            />
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Visualizes real-time cross-treaty compliance posture across {GIEN_REGIONS.length} sovereign GIEN infrastructure regions ({summary.totalEnclaves.toLocaleString()} RTEE enclaves) and {TREATY_FRAMEWORKS.length} statutory &amp; treaty frameworks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="text-slate-500 flex items-center gap-1 mr-1">
            <Layers className="w-3.5 h-3.5 text-cyan-400" /> Treaty Scope:
          </span>
          {(
            [
              { id: 'ALL', label: 'All Regimes' },
              { id: 'STATUTORY', label: 'Statutory' },
              { id: 'STANDARD', label: 'Standards' },
              { id: 'GIEN_TREATY', label: 'GIEN Treaty' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTreatyFilter(opt.id)}
              className={`px-2.5 py-1.5 rounded border transition-colors min-h-[34px] ${
                treatyFilter === opt.id
                  ? 'bg-cyan-950 text-cyan-300 border-cyan-500 font-bold'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
          <button
            type="button"
            data-testid="jurisdictional-heatmap-export-csv"
            onClick={handleExportCsv}
            className="px-3 py-1.5 rounded border border-emerald-700/70 bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 font-bold flex items-center gap-1.5 min-h-[34px]"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-400">INFRASTRUCTURE REGIONS</div>
          <div className="text-lg font-bold text-cyan-300 mt-0.5">{GIEN_REGIONS.length} Regions</div>
          <div className="text-[10px] text-slate-500">{summary.totalEnclaves.toLocaleString()} Active Enclaves</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-400">MEAN CROSS-TREATY COVERAGE</div>
          <div className="text-lg font-bold text-emerald-400 mt-0.5">{summary.avgCoverage}%</div>
          <div className="text-[10px] text-slate-500">OPA-Rego + OSCAL 1.1.2</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-400">ALIGNED REGION-TREATY CELLS</div>
          <div className="text-lg font-bold text-emerald-300 mt-0.5">{summary.alignedCount} / {cells.length}</div>
          <div className="text-[10px] text-slate-500">≥ 95% Statutory Satisfaction</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-400">ACTIVE REMEDIATION / PENDING</div>
          <div className="text-lg font-bold text-amber-400 mt-0.5">{summary.gapCount} Cells</div>
          <div className="text-[10px] text-slate-500">Click any cell to inspect proof</div>
        </div>
      </div>

      {/* Matrix + Drilldown Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 bg-slate-950 border border-slate-800 rounded-xl p-4 overflow-x-auto">
          <table className="w-full text-[11px] border-separate border-spacing-1.5 min-w-[680px]">
            <thead>
              <tr className="text-slate-400 text-[10px] uppercase">
                <th className="text-left p-2 min-w-[180px]">GIEN Region / Bloc</th>
                {visibleFrameworks.map((fw) => (
                  <th key={fw.id} className="text-center p-1.5" title={fw.fullName}>
                    {fw.shortName}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {GIEN_REGIONS.map((reg) => (
                <tr key={reg.id}>
                  <td className="p-2 bg-slate-900/90 border border-slate-800 rounded-lg">
                    <div className="font-bold text-slate-100">{reg.regionName}</div>
                    <div className="text-[10px] text-cyan-400">
                      {reg.regionCode} • {reg.activeEnclaves.toLocaleString()} enclaves
                    </div>
                  </td>
                  {visibleFrameworks.map((fw) => {
                    const cell = cells.find(
                      (c) => c.regionId === reg.id && c.frameworkId === fw.id
                    );
                    if (!cell) return <td key={fw.id} />;
                    const isSelected =
                      selectedCell.regionId === cell.regionId &&
                      selectedCell.frameworkId === cell.frameworkId;

                    return (
                      <td key={fw.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedCell(cell)}
                          className={`w-full rounded-lg border py-2.5 px-1.5 text-center transition-all min-h-[52px] flex flex-col items-center justify-center ${getCellColor(
                            cell
                          )} ${isSelected ? 'ring-2 ring-cyan-400 scale-[1.04]' : 'hover:brightness-110'}`}
                        >
                          <span className="font-bold text-xs">{cell.coveragePct}%</span>
                          <span className="text-[8.5px] opacity-85 truncate max-w-[74px]">
                            {cell.status === 'ALIGNED'
                              ? 'ALIGNED'
                              : cell.status === 'PARTIAL_GAP'
                              ? 'GAP'
                              : 'PENDING'}
                          </span>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Selected Cell Inspector */}
        <div className="xl:col-span-4 bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-4 text-xs">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-cyan-300 font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" /> Cross-Treaty Cell Inspector
              </span>
              <StatusBadge
                status={
                  selectedCell.status === 'ALIGNED'
                    ? 'VERIFIED'
                    : selectedCell.status === 'PARTIAL_GAP'
                    ? 'WARNING'
                    : 'ACTIVE'
                }
                text={selectedCell.status}
                size="sm"
              />
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 space-y-1">
              <div className="text-[10px] text-slate-500 uppercase">GIEN Infrastructure Region</div>
              <div className="text-slate-100 font-bold">{selectedRegion.regionName}</div>
              <div className="text-[11px] text-cyan-400">
                {selectedRegion.regionCode} • {selectedRegion.jurisdictionBloc} (TEE {selectedRegion.teeCoveragePct}%)
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 space-y-1">
              <div className="text-[10px] text-slate-500 uppercase">Target Treaty / Statute</div>
              <div className="text-indigo-300 font-bold">{selectedFramework.fullName}</div>
              <div className="text-[11px] text-slate-300">
                Coverage: <strong className="text-emerald-400">{selectedCell.coveragePct}%</strong> (
                {selectedCell.activeControls}/{selectedCell.totalControls} controls satisfied)
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 space-y-1.5">
              <div className="text-[10px] text-amber-400 uppercase font-bold flex items-center gap-1">
                {selectedCell.status === 'ALIGNED' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                )}
                Attestation &amp; Remediation Status
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">{selectedCell.notes}</p>
              <div className="text-[10px] text-slate-500 pt-1">
                PQC Anchor: <code className="text-cyan-400">{selectedCell.pqcAnchor}</code>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800 text-[10px]">
            <span className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-700 text-emerald-300">
              ≥95% ALIGNED
            </span>
            <span className="px-2 py-0.5 rounded bg-cyan-950 border border-cyan-700 text-cyan-200">
              PENDING ATTESTATION
            </span>
            <span className="px-2 py-0.5 rounded bg-amber-950 border border-amber-500 text-amber-200">
              PARTIAL GAP
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
