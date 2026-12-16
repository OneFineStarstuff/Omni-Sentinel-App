import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import * as d3 from 'd3';
import {
  Grid,
  AlertOctagon,
  CheckCircle2,
  Info,
  Download,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';
import {
  GapSeverity,
  HeatmapGapCell,
  HEATMAP_OBLIGATIONS,
  HEATMAP_GIEN_DOMAINS,
  INITIAL_REGULATORY_DEADLINES,
  buildGapMatrixCells,
} from '../../data/complianceGapTimelineData';
import {
  computeGapSummaryStats,
  exportComplianceGapHeatmapCsv,
  exportComplianceGapHeatmapPdf,
  exportCombinedCompliancePdf,
} from '../../utils/complianceGapTimelineExport';

export type { GapSeverity, HeatmapGapCell };

const SEVERITY_COLORS: Record<GapSeverity, string> = {
  VERIFIED: '#065f46',
  LOW: '#0e7490',
  MEDIUM: '#a16207',
  HIGH: '#c2410c',
  CRITICAL: '#991b1b',
};

const SEVERITY_BORDER: Record<GapSeverity, string> = {
  VERIFIED: 'border-emerald-700/60 text-emerald-200',
  LOW: 'border-cyan-700/60 text-cyan-200',
  MEDIUM: 'border-amber-600/70 text-amber-200',
  HIGH: 'border-orange-500 text-orange-100',
  CRITICAL: 'border-rose-500 text-rose-100',
};

export const ComplianceGapHeatmap: React.FC = () => {
  const { showToast } = useToast();
  const [onlyHighCritical, setOnlyHighCritical] = useState(false);
  const cells = useMemo(() => buildGapMatrixCells(), []);
  const stats = useMemo(() => computeGapSummaryStats(cells), [cells]);
  const [selectedCell, setSelectedCell] = useState<HeatmapGapCell>(
    () => cells.find((c) => c.severity === 'CRITICAL') || cells[0]
  );

  const coverageScale = useMemo(
    () => d3.scaleLinear<string>().domain([65, 100]).range(['#ef4444', '#10b981']),
    []
  );

  const handleExportCsv = () => {
    exportComplianceGapHeatmapCsv(cells);
    showToast('Compliance Gap Heatmap exported to CSV for offline audit.', {
      title: 'CSV Audit Export Complete',
      variant: 'SUCCESS',
    });
  };

  const handleExportHeatmapPdf = () => {
    exportComplianceGapHeatmapPdf(cells);
    showToast('Compliance Gap Heatmap PDF generated with gap summary statistics.', {
      title: 'Heatmap PDF Exported',
      variant: 'SUCCESS',
    });
  };

  const handleExportCombinedPdf = () => {
    exportCombinedCompliancePdf(cells, INITIAL_REGULATORY_DEADLINES);
    showToast(
      'Printable Combined Compliance Gap & Regulatory Timeline PDF generated.',
      {
        title: 'Combined Supervisory PDF Exported',
        variant: 'SUCCESS',
      }
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      data-testid="compliance-gap-heatmap"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Grid className="w-4 h-4 text-rose-400" />
            <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-rose-300">
              GIEN Control Domains x EU AI Act &amp; DORA Compliance Gap Heatmap
            </h2>
            <StatusBadge
              status={stats.criticalCount > 0 ? 'CRITICAL' : 'VERIFIED'}
              text={`${stats.criticalCount} CRITICAL • ${stats.highCount} HIGH GAPS`}
              size="sm"
            />
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Overlays CD-01–CD-10 across statutory EU AI Act &amp; DORA obligations ({stats.avgCoveragePct}% fleet coverage; {stats.verifiedCount}/{stats.totalCells} cells verified).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <button
            type="button"
            data-testid="filter-high-critical-gaps"
            onClick={() => setOnlyHighCritical((p) => !p)}
            className={`px-3 py-1.5 rounded-lg border font-bold transition-colors flex items-center gap-1.5 min-h-[38px] ${
              onlyHighCritical
                ? 'bg-rose-950/90 text-rose-200 border-rose-500'
                : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
          >
            <AlertOctagon className="w-3.5 h-3.5" />
            {onlyHighCritical ? 'Showing Critical & High Gaps' : 'Isolate Critical / High'}
          </button>

          <button
            type="button"
            data-testid="export-heatmap-csv"
            onClick={handleExportCsv}
            className="px-3 py-1.5 rounded-lg border border-emerald-700/70 bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 font-bold transition-colors flex items-center gap-1.5 min-h-[38px]"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export CSV
          </button>

          <button
            type="button"
            data-testid="export-heatmap-pdf"
            onClick={handleExportHeatmapPdf}
            className="px-3 py-1.5 rounded-lg border border-cyan-700/70 bg-cyan-950/40 hover:bg-cyan-900/60 text-cyan-300 font-bold transition-colors flex items-center gap-1.5 min-h-[38px]"
          >
            <Download className="w-3.5 h-3.5" />
            Heatmap PDF
          </button>

          <button
            type="button"
            data-testid="export-combined-compliance-pdf"
            onClick={handleExportCombinedPdf}
            className="px-3 py-1.5 rounded-lg border border-indigo-600/80 bg-indigo-950/50 hover:bg-indigo-900/60 text-indigo-200 font-bold transition-colors flex items-center gap-1.5 min-h-[38px]"
          >
            <FileText className="w-3.5 h-3.5" />
            Combined Gap + Timeline PDF
          </button>
        </div>
      </div>

      {/* Automated Gap Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 font-mono text-xs">
        <div className="bg-slate-950 border border-rose-900/60 rounded-lg px-3 py-2">
          <div className="text-[10px] text-slate-400">CRITICAL GAPS</div>
          <div className="text-base font-bold text-rose-400">{stats.criticalCount}</div>
        </div>
        <div className="bg-slate-950 border border-orange-900/60 rounded-lg px-3 py-2">
          <div className="text-[10px] text-slate-400">HIGH GAPS</div>
          <div className="text-base font-bold text-orange-400">{stats.highCount}</div>
        </div>
        <div className="bg-slate-950 border border-amber-900/60 rounded-lg px-3 py-2">
          <div className="text-[10px] text-slate-400">MEDIUM / LOW</div>
          <div className="text-base font-bold text-amber-300">
            {stats.mediumCount} / {stats.lowCount}
          </div>
        </div>
        <div className="bg-slate-950 border border-emerald-900/60 rounded-lg px-3 py-2">
          <div className="text-[10px] text-slate-400">VERIFIED CELLS</div>
          <div className="text-base font-bold text-emerald-400">
            {stats.verifiedCount}/{stats.totalCells}
          </div>
        </div>
        <div className="bg-slate-950 border border-cyan-900/60 rounded-lg px-3 py-2 col-span-2 sm:col-span-1">
          <div className="text-[10px] text-slate-400">MEAN COVERAGE</div>
          <div className="text-base font-bold text-cyan-300">{stats.avgCoveragePct}%</div>
        </div>
      </div>

      {/* Heatmap Grid */}
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-1 font-mono text-[10px]">
          <thead>
            <tr>
              <th className="text-left px-2 py-2 text-slate-400 min-w-[165px]">
                GIEN Control Domain
              </th>
              {HEATMAP_OBLIGATIONS.map((ob) => (
                <th
                  key={ob.id}
                  title={ob.fullTitle}
                  className="px-1.5 py-2 text-center text-slate-300 bg-slate-950 rounded border border-slate-800 min-w-[74px]"
                >
                  <div className={ob.framework === 'DORA' ? 'text-cyan-300' : 'text-indigo-300'}>
                    {ob.shortLabel}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {HEATMAP_GIEN_DOMAINS.map((dom) => (
              <tr key={dom.code}>
                <td className="px-2 py-1.5 bg-slate-950 rounded border border-slate-800 text-slate-200">
                  <span className="font-bold text-cyan-300">{dom.code}</span>{' '}
                  <span className="text-slate-400">{dom.name}</span>
                </td>
                {HEATMAP_OBLIGATIONS.map((ob) => {
                  const cell = cells.find(
                    (c) => c.domainCode === dom.code && c.obligationId === ob.id
                  )!;
                  const dimmed =
                    onlyHighCritical &&
                    cell.severity !== 'CRITICAL' &&
                    cell.severity !== 'HIGH';
                  const isSelected =
                    selectedCell.domainCode === cell.domainCode &&
                    selectedCell.obligationId === cell.obligationId;
                  return (
                    <td key={ob.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedCell(cell)}
                        title={`${dom.code} x ${ob.shortLabel}: ${cell.severity} (${cell.coveragePct}%)`}
                        style={{
                          backgroundColor: dimmed ? '#0f172a' : SEVERITY_COLORS[cell.severity],
                        }}
                        className={`w-full py-2 px-1 rounded border text-center font-bold transition-all ${
                          dimmed
                            ? 'opacity-25 border-slate-800 text-slate-500'
                            : SEVERITY_BORDER[cell.severity]
                        } ${isSelected ? 'ring-2 ring-white scale-[1.03]' : ''}`}
                      >
                        {cell.severity === 'CRITICAL'
                          ? 'CRIT'
                          : cell.severity === 'VERIFIED'
                          ? 'OK'
                          : cell.severity}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Selected Cell Evidence Gap Inspector */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 font-mono text-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            {selectedCell.severity === 'VERIFIED' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <Info className="w-4 h-4 text-amber-400" />
            )}
            <span className="font-bold text-slate-100">
              {selectedCell.domainCode} ({selectedCell.domainName}) &times;{' '}
              {HEATMAP_OBLIGATIONS.find((o) => o.id === selectedCell.obligationId)?.fullTitle}
            </span>
            <StatusBadge
              status={
                selectedCell.severity === 'CRITICAL'
                  ? 'CRITICAL'
                  : selectedCell.severity === 'HIGH' || selectedCell.severity === 'MEDIUM'
                  ? 'WARNING'
                  : 'VERIFIED'
              }
              text={selectedCell.severity}
              size="sm"
            />
          </div>
          <p className="text-[11px] text-slate-300">{selectedCell.gapSummary}</p>
        </div>

        <div className="shrink-0 flex items-center gap-4 border-t lg:border-t-0 lg:border-l border-slate-800 pt-3 lg:pt-0 lg:pl-4">
          <div>
            <div className="text-[10px] text-slate-500">EVIDENCE COVERAGE</div>
            <div
              className="text-base font-bold"
              style={{ color: coverageScale(selectedCell.coveragePct) }}
            >
              {selectedCell.coveragePct}%
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-500">ASSIGNED OWNER</div>
            <div className="text-[11px] font-bold text-indigo-300">
              {selectedCell.remediationOwner}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
