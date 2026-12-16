import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  Tooltip,
  ReferenceLine,
  YAxis,
  XAxis,
} from 'recharts';
import { TrendingUp, Activity, CalendarRange, Download } from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import type { SparklinePointForPdf } from '../../utils/executiveSummaryReportPdf';

export type ComparisonQuarter = 'Q3 2026' | 'Q2 2026' | 'Q1 2026';

interface GSRI30DaySparklineCardProps {
  currentGsri: number;
  warningThreshold?: number;
  criticalThreshold?: number;
  onDownloadReport?: (
    series: SparklinePointForPdf[],
    comparisonQuarterLabel: string | null
  ) => void;
}

const QUARTER_OFFSETS: Record<ComparisonQuarter, { base: number; driftSlope: number }> = {
  'Q3 2026': { base: 0.24, driftSlope: 0.28 },
  'Q2 2026': { base: 0.19, driftSlope: 0.19 },
  'Q1 2026': { base: 0.14, driftSlope: 0.13 },
};

export const buildGsriSparklineSeries = (
  currentGsri: number,
  compareMode: '30D' | 'QUARTER',
  selectedQuarter: ComparisonQuarter
): SparklinePointForPdf[] => {
  const baseDate = new Date('2026-11-27T00:00:00Z');
  const points: SparklinePointForPdf[] = [];
  const startVal = 0.21;
  const qCfg = QUARTER_OFFSETS[selectedQuarter];

  for (let i = 29; i >= 0; i--) {
    const dt = new Date(baseDate.getTime() - i * 86400000);
    const progress = (29 - i) / 29;
    const harmonic = Math.sin((29 - i) * 0.55) * 0.022 + Math.cos((29 - i) * 0.25) * 0.014;
    const val =
      i === 0
        ? currentGsri
        : Number(
            Math.max(
              0.08,
              Math.min(0.95, startVal + (currentGsri - startVal) * Math.pow(progress, 1.35) + harmonic)
            ).toFixed(3)
          );

    const quarterHarmonic = Math.cos((29 - i) * 0.42) * 0.018;
    const quarterBaseline =
      compareMode === 'QUARTER'
        ? Number(
            Math.max(
              0.08,
              Math.min(0.85, qCfg.base + qCfg.driftSlope * progress + quarterHarmonic)
            ).toFixed(3)
          )
        : undefined;

    points.push({
      dayLabel: i === 0 ? 'Today' : `D-${i}`,
      date: dt.toISOString().slice(0, 10),
      gsri: val,
      quarterBaseline,
    });
  }
  return points;
};

export const GSRI30DaySparklineCard: React.FC<GSRI30DaySparklineCardProps> = ({
  currentGsri,
  warningThreshold = 0.4,
  criticalThreshold = 0.65,
  onDownloadReport,
}) => {
  const [viewMode, setViewMode] = useState<'30D' | 'QUARTER'>('30D');
  const [selectedQuarter, setSelectedQuarter] = useState<ComparisonQuarter>('Q3 2026');

  const series = useMemo(
    () => buildGsriSparklineSeries(currentGsri, viewMode, selectedQuarter),
    [currentGsri, viewMode, selectedQuarter]
  );

  const stats = useMemo(() => {
    const values = series.map((p) => p.gsri);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const meanVal = values.reduce((a, b) => a + b, 0) / values.length;
    const netDrift = series[series.length - 1].gsri - series[0].gsri;
    const qValues = series
      .map((p) => p.quarterBaseline)
      .filter((v): v is number => v !== undefined);
    const quarterMean =
      qValues.length > 0 ? qValues.reduce((a, b) => a + b, 0) / qValues.length : null;
    const qoqDelta = quarterMean !== null ? meanVal - quarterMean : null;
    return { minVal, maxVal, meanVal, netDrift, quarterMean, qoqDelta };
  }, [series]);

  const isCritical = currentGsri >= criticalThreshold;
  const isWarning = !isCritical && currentGsri >= warningThreshold;

  return (
    <div
      data-testid="gsri-30d-sparkline-card"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 font-mono space-y-3"
    >
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <Activity className="w-4 h-4 text-cyan-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
            G-SRI Historical Trend &amp; Quarter Comparison Sparkline
          </h3>
          <StatusBadge
            status={isCritical ? 'CRITICAL' : isWarning ? 'WARNING' : 'VERIFIED'}
            text={isCritical ? 'CRITICAL DRIFT' : isWarning ? 'ELEVATED DRIFT' : 'NOMINAL'}
            size="sm"
          />
        </div>

        {/* View Mode Switcher & Quarter Selector */}
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <button
            type="button"
            data-testid="sparkline-mode-30d"
            onClick={() => setViewMode('30D')}
            className={`px-2.5 py-1 rounded border transition-colors min-h-[32px] ${
              viewMode === '30D'
                ? 'bg-cyan-950 text-cyan-300 border-cyan-500 font-bold'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            30-Day View
          </button>
          <button
            type="button"
            data-testid="sparkline-mode-quarter"
            onClick={() => setViewMode('QUARTER')}
            className={`px-2.5 py-1 rounded border transition-colors flex items-center gap-1 min-h-[32px] ${
              viewMode === 'QUARTER'
                ? 'bg-violet-950 text-violet-300 border-violet-500 font-bold'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            <CalendarRange className="w-3.5 h-3.5" />
            Quarter Comparison
          </button>

          {viewMode === 'QUARTER' && (
            <select
              data-testid="sparkline-quarter-select"
              value={selectedQuarter}
              onChange={(e) => setSelectedQuarter(e.target.value as ComparisonQuarter)}
              className="bg-slate-950 border border-violet-700 rounded px-2.5 py-1 text-violet-200 text-[11px] min-h-[32px] focus:outline-none"
            >
              <option value="Q3 2026">Compare vs Q3 2026</option>
              <option value="Q2 2026">Compare vs Q2 2026</option>
              <option value="Q1 2026">Compare vs Q1 2026</option>
            </select>
          )}

          {onDownloadReport && (
            <button
              type="button"
              data-testid="sparkline-download-report-btn"
              onClick={() =>
                onDownloadReport(series, viewMode === 'QUARTER' ? selectedQuarter : null)
              }
              className="px-2.5 py-1 rounded bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-700 text-emerald-300 font-bold flex items-center gap-1 min-h-[32px]"
            >
              <Download className="w-3.5 h-3.5" />
              Download Report
            </button>
          )}
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
        <span>
          30d Min: <strong className="text-slate-200">{stats.minVal.toFixed(3)}</strong>
        </span>
        <span>
          Current Mean: <strong className="text-cyan-300">{stats.meanVal.toFixed(3)}</strong>
        </span>
        <span className="flex items-center gap-1">
          <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
          30d Delta:{' '}
          <strong className={stats.netDrift > 0.1 ? 'text-amber-400' : 'text-emerald-400'}>
            {stats.netDrift >= 0 ? '+' : ''}
            {stats.netDrift.toFixed(3)}
          </strong>
        </span>
        {viewMode === 'QUARTER' && stats.quarterMean !== null && stats.qoqDelta !== null && (
          <>
            <span>
              {selectedQuarter} Mean:{' '}
              <strong className="text-violet-300">{stats.quarterMean.toFixed(3)}</strong>
            </span>
            <span>
              QoQ Drift Variance:{' '}
              <strong className={stats.qoqDelta > 0.05 ? 'text-rose-400' : 'text-emerald-400'}>
                {stats.qoqDelta >= 0 ? '+' : ''}
                {stats.qoqDelta.toFixed(3)}
              </strong>
            </span>
          </>
        )}
      </div>

      <div className="h-32 w-full bg-slate-950 border border-slate-800 rounded-lg p-2">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={series} margin={{ top: 6, right: 8, left: 8, bottom: 2 }}>
            <defs>
              <linearGradient id="gsri30dSparkGrad" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor={isCritical ? '#f43f5e' : isWarning ? '#f59e0b' : '#22d3ee'}
                  stopOpacity={0.45}
                />
                <stop
                  offset="95%"
                  stopColor={isCritical ? '#f43f5e' : isWarning ? '#f59e0b' : '#22d3ee'}
                  stopOpacity={0}
                />
              </linearGradient>
            </defs>
            <XAxis dataKey="dayLabel" hide />
            <YAxis domain={[0, Math.max(0.85, stats.maxVal + 0.1)]} hide />
            <Tooltip
              contentStyle={{
                backgroundColor: '#020617',
                borderColor: '#334155',
                fontSize: '11px',
                fontFamily: 'monospace',
              }}
              formatter={(value: unknown, name: unknown) => [
                Number(value).toFixed(3),
                name === 'quarterBaseline' ? `${selectedQuarter} Baseline` : 'Current G-SRI',
              ]}
              labelFormatter={(_label, payload) => {
                const pt = payload?.[0]?.payload as SparklinePointForPdf | undefined;
                return pt ? `${pt.date} (${pt.dayLabel})` : '';
              }}
            />
            <ReferenceLine y={warningThreshold} stroke="#f59e0b" strokeDasharray="3 3" />
            <ReferenceLine y={criticalThreshold} stroke="#f43f5e" strokeDasharray="3 3" />
            <Area
              type="monotone"
              dataKey="gsri"
              stroke={isCritical ? '#f43f5e' : isWarning ? '#f59e0b' : '#22d3ee'}
              strokeWidth={2}
              fill="url(#gsri30dSparkGrad)"
              isAnimationActive={false}
            />
            {viewMode === 'QUARTER' && (
              <Line
                type="monotone"
                dataKey="quarterBaseline"
                stroke="#a78bfa"
                strokeWidth={1.8}
                strokeDasharray="4 4"
                dot={false}
                isAnimationActive={false}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
