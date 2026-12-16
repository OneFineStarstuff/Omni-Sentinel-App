import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import * as d3 from 'd3';
import {
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Shield,
  GitCompare,
  FileText,
  RotateCcw,
  RefreshCw,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';
import { usePersistentState } from '../../hooks/usePersistentState';
import {
  RegulatoryDeadline,
  INITIAL_REGULATORY_DEADLINES,
  REFERENCE_DATE_ISO,
  buildGapMatrixCells,
  computeCompletionVariance,
} from '../../data/complianceGapTimelineData';
import { exportCombinedCompliancePdf } from '../../utils/complianceGapTimelineExport';

export type { RegulatoryDeadline };

interface EurLexTimelineFeedPayload {
  source?: string;
  lastVerifiedUtc?: string;
  deadlines: RegulatoryDeadline[];
}

export const RegulatoryTimeline: React.FC = () => {
  const { showToast } = useToast();
  const [frameworkFilter, setFrameworkFilter] = useState<'ALL' | 'EU AI ACT' | 'DORA'>('ALL');
  const [viewMode, setViewMode] = useState<'TIMELINE' | 'COMPARISON'>('TIMELINE');
  const [deadlines, setDeadlines] = usePersistentState<RegulatoryDeadline[]>(
    'omni_sentinel_regulatory_timeline_v2',
    INITIAL_REGULATORY_DEADLINES
  );
  const [selectedId, setSelectedId] = useState<string>('DORA-2027-01');
  const [feedSourceLabel, setFeedSourceLabel] = useState<string>('EUR-Lex Statutory Feed');
  const [isFetchingFeed, setIsFetchingFeed] = useState<boolean>(false);

  const nowDate = useMemo(() => new Date(), []);
  const nowDateIso = useMemo(() => nowDate.toISOString().slice(0, 10), [nowDate]);

  const fetchEurLexDeadlines = async (showConfirmationToast = false) => {
    setIsFetchingFeed(true);
    try {
      const resp = await fetch('/data/regulatory_deadlines_eurlex.json', {
        cache: 'no-store',
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const payload = (await resp.json()) as EurLexTimelineFeedPayload;
      if (Array.isArray(payload.deadlines) && payload.deadlines.length > 0) {
        setDeadlines((prev) =>
          payload.deadlines.map((remote) => {
            const existing = prev.find((p) => p.id === remote.id);
            return existing
              ? {
                  ...remote,
                  checklist: existing.checklist,
                  initialProgressPct: existing.initialProgressPct,
                  actualCompletionDate: existing.actualCompletionDate,
                }
              : remote;
          })
        );
        if (payload.source) {
          setFeedSourceLabel(payload.source);
        }
        if (showConfirmationToast) {
          showToast('Fetched latest EU AI Act & DORA key dates from EUR-Lex feed.', {
            title: 'Regulatory Dates Synchronized',
            variant: 'SUCCESS',
          });
        }
      }
    } catch {
      // Fallback safely to canonical in-memory dataset
      setFeedSourceLabel('Canonical EUR-Lex Baseline (Offline Cache)');
    } finally {
      setIsFetchingFeed(false);
    }
  };

  useEffect(() => {
    void fetchEurLexDeadlines(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const normalizedDeadlines = useMemo(
    () =>
      deadlines.map((d) => {
        const fallback = INITIAL_REGULATORY_DEADLINES.find((x) => x.id === d.id);
        return {
          ...fallback,
          ...d,
          projectedCompletionDate:
            d.projectedCompletionDate || fallback?.projectedCompletionDate || d.dateIso,
          actualCompletionDate:
            d.actualCompletionDate !== undefined
              ? d.actualCompletionDate
              : fallback?.actualCompletionDate ?? null,
          owner: d.owner || fallback?.owner || 'Governance Lead',
        };
      }),
    [deadlines]
  );

  const visibleDeadlines = useMemo(
    () =>
      normalizedDeadlines.filter(
        (d) => frameworkFilter === 'ALL' || d.framework === frameworkFilter
      ),
    [normalizedDeadlines, frameworkFilter]
  );

  const selected =
    visibleDeadlines.find((d) => d.id === selectedId) ||
    visibleDeadlines[0] ||
    normalizedDeadlines[0];

  const getCountdownBadge = (dl: RegulatoryDeadline) => {
    const targetMs = new Date(`${dl.dateIso}T00:00:00Z`).getTime();
    const diffDays = Math.ceil((targetMs - nowDate.getTime()) / (1000 * 60 * 60 * 24));

    if (dl.initialProgressPct === 100) {
      return {
        label: 'COMPLIANT',
        countdownText: `VERIFIED (${dl.displayDate})`,
        styleClass: 'bg-emerald-950 text-emerald-300 border-emerald-700',
        isUpcoming: false,
      };
    }
    if (diffDays > 0 && diffDays <= 90) {
      return {
        label: `DUE IN ${diffDays}D`,
        countdownText: `T-${diffDays}d URGENT UPCOMING`,
        styleClass: 'bg-rose-950 text-rose-200 border-rose-500 animate-pulse',
        isUpcoming: true,
      };
    }
    if (diffDays > 90) {
      return {
        label: `UPCOMING (${diffDays}D)`,
        countdownText: `T-${diffDays}d REMAINING`,
        styleClass: 'bg-cyan-950 text-cyan-200 border-cyan-600',
        isUpcoming: true,
      };
    }
    if (diffDays === 0) {
      return {
        label: 'DUE TODAY',
        countdownText: 'ENFORCEMENT CUTOVER TODAY',
        styleClass: 'bg-rose-950 text-rose-200 border-rose-500',
        isUpcoming: true,
      };
    }
    return {
      label: `IN FORCE (T+${Math.abs(diffDays)}D)`,
      countdownText: `T+${Math.abs(diffDays)}d ACTIVE REMEDIATION`,
      styleClass: 'bg-amber-950 text-amber-200 border-amber-600',
      isUpcoming: false,
    };
  };

  const upcomingCount = useMemo(
    () => normalizedDeadlines.filter((d) => getCountdownBadge(d).isUpcoming).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalizedDeadlines, nowDate]
  );

  const toggleChecklistItem = (deadlineId: string, itemId: string) => {
    setDeadlines((prev) =>
      prev.map((dl) => {
        if (dl.id !== deadlineId) return dl;
        const updatedChecklist = dl.checklist.map((c) =>
          c.id === itemId ? { ...c, done: !c.done } : c
        );
        const doneCount = updatedChecklist.filter((c) => c.done).length;
        const pct = Math.round((doneCount / updatedChecklist.length) * 100);
        const nextActual =
          pct === 100 ? dl.actualCompletionDate || nowDateIso : null;
        return {
          ...dl,
          checklist: updatedChecklist,
          initialProgressPct: pct,
          actualCompletionDate: nextActual,
        };
      })
    );
  };

  const updateActualDate = (deadlineId: string, newDate: string) => {
    setDeadlines((prev) =>
      prev.map((dl) => {
        if (dl.id !== deadlineId) return dl;
        const clean = newDate.trim() || null;
        return {
          ...dl,
          actualCompletionDate: clean,
          initialProgressPct: clean ? 100 : dl.initialProgressPct,
        };
      })
    );
  };

  const resetMilestones = () => {
    setDeadlines(INITIAL_REGULATORY_DEADLINES);
    showToast('Regulatory timeline milestones reset to canonical EUR-Lex baseline.', {
      title: 'Timeline Reset',
      variant: 'INFO',
    });
  };

  const handleExportCombinedPdf = () => {
    const gapCells = buildGapMatrixCells();
    exportCombinedCompliancePdf(gapCells, normalizedDeadlines);
    showToast('Printable Combined Regulatory Timeline & Gap Heatmap PDF downloaded.', {
      title: 'Combined Audit PDF Ready',
      variant: 'SUCCESS',
    });
  };

  // D3 chronological scale for SVG timeline bar
  const { points, todayX, xScale } = useMemo(() => {
    const scale = d3
      .scaleTime()
      .domain([new Date('2025-01-01T00:00:00Z'), new Date('2027-09-15T00:00:00Z')])
      .range([55, 765]);
    const pts = visibleDeadlines.map((d, idx) => ({
      ...d,
      x: scale(new Date(d.dateIso + 'T00:00:00Z')),
      projX: scale(new Date(d.projectedCompletionDate + 'T00:00:00Z')),
      actualX: d.actualCompletionDate
        ? scale(new Date(d.actualCompletionDate + 'T00:00:00Z'))
        : null,
      yOffset: idx % 2 === 0 ? -24 : 26,
    }));
    return { points: pts, todayX: scale(nowDate), xScale: scale };
  }, [visibleDeadlines, nowDate]);

  const varianceMetrics = useMemo(() => {
    const items = visibleDeadlines.map((dl) => ({
      dl,
      variance: computeCompletionVariance(dl, REFERENCE_DATE_ISO),
    }));
    const completed = items.filter((i) => i.dl.actualCompletionDate !== null).length;
    const slipped = items.filter(
      (i) =>
        i.variance.status === 'SLIPPED_ACTIVE' ||
        i.variance.status === 'COMPLETED_LATE'
    ).length;
    const aheadOrOnTime = items.filter(
      (i) =>
        i.variance.status === 'COMPLETED_AHEAD' ||
        i.variance.status === 'COMPLETED_ON_TIME' ||
        i.variance.status === 'ON_TRACK'
    ).length;
    return { items, completed, slipped, aheadOrOnTime };
  }, [visibleDeadlines]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      data-testid="regulatory-timeline"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Calendar className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-cyan-300">
              EU AI Act (2024/1689) &amp; DORA (2022/2554) Statutory Enforcement Timeline
            </h2>
            <StatusBadge
              status="ACTIVE"
              text={`${upcomingCount} UPCOMING DEADLINES`}
              size="sm"
            />
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Source: <span className="text-cyan-300">{feedSourceLabel}</span> • Live Countdown Ref:{' '}
            <strong className="text-slate-200">{nowDateIso}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
          <button
            type="button"
            data-testid="sync-eurlex-dates-btn"
            onClick={() => void fetchEurLexDeadlines(true)}
            disabled={isFetchingFeed}
            className="px-2.5 py-1.5 rounded border border-cyan-700 bg-cyan-950/60 hover:bg-cyan-900 text-cyan-200 transition-colors flex items-center gap-1 min-h-[36px]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetchingFeed ? 'animate-spin' : ''}`} />
            Sync EUR-Lex Dates
          </button>

          <button
            type="button"
            data-testid="toggle-timeline-view"
            onClick={() => setViewMode('TIMELINE')}
            className={`px-2.5 py-1.5 rounded border transition-colors flex items-center gap-1 min-h-[36px] ${
              viewMode === 'TIMELINE'
                ? 'bg-cyan-950 text-cyan-300 border-cyan-500 font-bold'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" /> Timeline View
          </button>

          <button
            type="button"
            data-testid="toggle-comparison-view"
            onClick={() => setViewMode('COMPARISON')}
            className={`px-2.5 py-1.5 rounded border transition-colors flex items-center gap-1 min-h-[36px] ${
              viewMode === 'COMPARISON'
                ? 'bg-indigo-950 text-indigo-200 border-indigo-500 font-bold'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            <GitCompare className="w-3.5 h-3.5" /> Projected vs. Actual
          </button>

          {(['ALL', 'EU AI ACT', 'DORA'] as const).map((fw) => (
            <button
              key={fw}
              type="button"
              onClick={() => setFrameworkFilter(fw)}
              className={`px-2.5 py-1.5 rounded border transition-colors min-h-[36px] ${
                frameworkFilter === fw
                  ? 'bg-slate-800 text-cyan-300 border-cyan-500 font-bold'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {fw}
            </button>
          ))}

          <button
            type="button"
            data-testid="timeline-export-combined-pdf"
            onClick={handleExportCombinedPdf}
            className="px-2.5 py-1.5 rounded border border-emerald-700/70 bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 font-bold transition-colors flex items-center gap-1 min-h-[36px]"
          >
            <FileText className="w-3.5 h-3.5" /> Printable Combined PDF
          </button>

          <button
            type="button"
            onClick={resetMilestones}
            title="Reset milestones to baseline"
            className="px-2 py-1.5 rounded border border-slate-800 bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors min-h-[36px]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Upcoming Compliance Deadlines Automated Countdown Ribbon */}
      <div
        data-testid="regulatory-countdown-cards"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 font-mono text-xs"
      >
        {visibleDeadlines.map((dl) => {
          const badge = getCountdownBadge(dl);
          const isSelected = dl.id === selected?.id;
          return (
            <button
              key={dl.id}
              type="button"
              onClick={() => setSelectedId(dl.id)}
              className={`text-left rounded-xl border p-3.5 transition-all space-y-1.5 ${
                isSelected
                  ? 'bg-cyan-950/35 border-cyan-500'
                  : badge.isUpcoming
                  ? 'bg-slate-950 border-amber-700/60 hover:border-cyan-500'
                  : 'bg-slate-950 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800 font-bold">
                  {dl.framework} • {dl.displayDate}
                </span>
                <span
                  data-testid={`countdown-label-${dl.id}`}
                  className={`text-[10px] px-2 py-0.5 rounded border font-bold ${badge.styleClass}`}
                >
                  {badge.label}
                </span>
              </div>
              <div className="font-bold text-slate-100 text-xs truncate">{dl.phaseTitle}</div>
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>{dl.legalRef.split(';')[0]}</span>
                <span className="text-cyan-300 font-bold">{dl.initialProgressPct}% Ready</span>
              </div>
            </button>
          );
        })}
      </div>

      {viewMode === 'TIMELINE' ? (
        <>
          {/* D3-Scaled SVG Timeline Axis */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 overflow-x-auto">
            <svg viewBox="0 0 820 140" className="w-full min-w-[680px] h-36">
              <line x1="40" y1="70" x2="780" y2="70" stroke="#334155" strokeWidth="3" />
              <line
                x1={todayX}
                y1="14"
                x2={todayX}
                y2="126"
                stroke="#f59e0b"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
              <text
                x={todayX}
                y="11"
                textAnchor="middle"
                fill="#fbbf24"
                fontSize="9"
                fontFamily="monospace"
                fontWeight="bold"
              >
                TODAY ({nowDateIso})
              </text>

              {points.map((pt) => {
                const isSelected = pt.id === selected.id;
                const color =
                  pt.initialProgressPct === 100
                    ? '#10b981'
                    : pt.framework === 'DORA'
                    ? '#22d3ee'
                    : '#818cf8';
                return (
                  <g
                    key={pt.id}
                    className="cursor-pointer"
                    onClick={() => setSelectedId(pt.id)}
                  >
                    <line
                      x1={pt.x}
                      y1="70"
                      x2={pt.x}
                      y2={70 + pt.yOffset}
                      stroke={isSelected ? '#f8fafc' : '#475569'}
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={pt.x}
                      cy="70"
                      r={isSelected ? 9 : 7}
                      fill={color}
                      stroke={isSelected ? '#f8fafc' : '#0f172a'}
                      strokeWidth="2"
                    />
                    <text
                      x={pt.x}
                      y={70 + pt.yOffset + (pt.yOffset < 0 ? -12 : 12)}
                      textAnchor="middle"
                      fill={isSelected ? '#f8fafc' : '#cbd5e1'}
                      fontSize="9.5"
                      fontFamily="monospace"
                      fontWeight="bold"
                    >
                      {pt.displayDate}
                    </text>
                    <text
                      x={pt.x}
                      y={70 + pt.yOffset + (pt.yOffset < 0 ? -2 : 22)}
                      textAnchor="middle"
                      fill={color}
                      fontSize="8.5"
                      fontFamily="monospace"
                    >
                      {pt.framework} ({pt.initialProgressPct}%)
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selected Deadline Interactive Progress & Checklist */}
          {selected && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 font-mono text-xs">
              <div className="lg:col-span-7 bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-700 text-[10px] font-bold">
                        {selected.framework}
                      </span>
                      <span className="text-amber-300 font-bold">{selected.displayDate}</span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded border font-bold ${
                          getCountdownBadge(selected).styleClass
                        }`}
                      >
                        {getCountdownBadge(selected).countdownText}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-100 mt-1.5">
                      {selected.phaseTitle}
                    </h3>
                    <div className="text-[11px] text-cyan-300 mt-0.5">{selected.legalRef}</div>
                  </div>
                  <StatusBadge
                    status={
                      selected.initialProgressPct === 100
                        ? 'VERIFIED'
                        : selected.defaultStatus === 'IN_FORCE_REMEDIATING'
                        ? 'WARNING'
                        : 'ACTIVE'
                    }
                    text={`${selected.initialProgressPct}% READY`}
                    size="sm"
                  />
                </div>

                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {selected.requirements}
                </p>

                <div className="grid grid-cols-3 gap-2 pt-1 text-[10px]">
                  <div className="bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5">
                    <span className="text-slate-500 block">PROJECTED TARGET</span>
                    <span className="text-cyan-300 font-bold">{selected.projectedCompletionDate}</span>
                  </div>
                  <div className="bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5">
                    <span className="text-slate-500 block">ACTUAL COMPLETION</span>
                    <span className="text-slate-200 font-bold">
                      {selected.actualCompletionDate ?? 'Pending Closure'}
                    </span>
                  </div>
                  <div className="bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5">
                    <span className="text-slate-500 block">SCHEDULE VARIANCE</span>
                    <span
                      className={`font-bold ${
                        computeCompletionVariance(selected).deltaDays > 0
                          ? 'text-rose-400'
                          : 'text-emerald-400'
                      }`}
                    >
                      {computeCompletionVariance(selected).varianceLabel}
                    </span>
                  </div>
                </div>

                <div className="w-full h-2.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                  <div
                    className={`h-full transition-all duration-300 ${
                      selected.initialProgressPct === 100
                        ? 'bg-emerald-500'
                        : selected.initialProgressPct >= 85
                        ? 'bg-cyan-500'
                        : 'bg-amber-500'
                    }`}
                    style={{ width: `${selected.initialProgressPct}%` }}
                  />
                </div>
              </div>

              <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2.5">
                <div className="text-[11px] font-bold text-indigo-300 uppercase flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" /> Interactive Readiness Verification Checklist
                </div>
                {selected.checklist.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleChecklistItem(selected.id, item.id)}
                    className={`w-full text-left p-2.5 rounded-lg border flex items-start gap-2 transition-colors ${
                      item.done
                        ? 'bg-emerald-950/30 border-emerald-800/60 text-emerald-200'
                        : 'bg-amber-950/20 border-amber-700/60 text-amber-200'
                    }`}
                  >
                    {item.done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : selected.defaultStatus === 'IN_FORCE_REMEDIATING' ? (
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    ) : (
                      <Clock className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                    )}
                    <span className="text-[11px] leading-snug">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        /* PROJECTED VS. ACTUAL COMPLETION DELTA COMPARISON VIEW */
        <div data-testid="timeline-comparison-view" className="space-y-4 font-mono">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
              <div className="text-[10px] text-slate-400">MILESTONES COMPARED</div>
              <div className="text-lg font-bold text-cyan-300">{visibleDeadlines.length}</div>
            </div>
            <div className="bg-slate-950 border border-emerald-900/60 rounded-lg p-3">
              <div className="text-[10px] text-slate-400">COMPLETED MILESTONES</div>
              <div className="text-lg font-bold text-emerald-400">{varianceMetrics.completed}</div>
            </div>
            <div className="bg-slate-950 border border-rose-900/60 rounded-lg p-3">
              <div className="text-[10px] text-slate-400">SLIPPED / OVERDUE VS TARGET</div>
              <div className="text-lg font-bold text-rose-400">{varianceMetrics.slipped}</div>
            </div>
            <div className="bg-slate-950 border border-indigo-900/60 rounded-lg p-3">
              <div className="text-[10px] text-slate-400">AHEAD / ON SCHEDULE</div>
              <div className="text-lg font-bold text-indigo-300">{varianceMetrics.aheadOrOnTime}</div>
            </div>
          </div>

          <div className="overflow-x-auto bg-slate-950 border border-slate-800 rounded-xl">
            <table className="w-full text-left text-[11px] border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 bg-slate-900/60">
                  <th className="p-3">Milestone &amp; Owner</th>
                  <th className="p-3">Statutory Deadline</th>
                  <th className="p-3">Projected Completion</th>
                  <th className="p-3">Actual Completion</th>
                  <th className="p-3">Schedule Delta</th>
                  <th className="p-3">Timeline Drift Bar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {varianceMetrics.items.map(({ dl, variance }) => {
                  const isLate =
                    variance.status === 'SLIPPED_ACTIVE' ||
                    variance.status === 'COMPLETED_LATE';
                  const isAhead = variance.status === 'COMPLETED_AHEAD';
                  const projX = xScale(new Date(dl.projectedCompletionDate + 'T00:00:00Z'));
                  const compareX = dl.actualCompletionDate
                    ? xScale(new Date(dl.actualCompletionDate + 'T00:00:00Z'))
                    : todayX;
                  const barLeft = Math.max(0, Math.min(100, ((Math.min(projX, compareX) - 55) / 710) * 100));
                  const barWidth = Math.max(2, (Math.abs(compareX - projX) / 710) * 100);

                  return (
                    <tr key={dl.id} className="hover:bg-slate-900/50">
                      <td className="p-3">
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800 text-[9px] font-bold">
                            {dl.framework}
                          </span>
                          <span className="font-bold text-slate-100">{dl.phaseTitle}</span>
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          Owner: {dl.owner} • Readiness: {dl.initialProgressPct}%
                        </div>
                      </td>
                      <td className="p-3 text-amber-300 font-bold">{dl.dateIso}</td>
                      <td className="p-3 text-cyan-300">{dl.projectedCompletionDate}</td>
                      <td className="p-3">
                        <input
                          type="date"
                          aria-label={`Actual completion date for ${dl.phaseTitle}`}
                          value={dl.actualCompletionDate ?? ''}
                          onChange={(e) => updateActualDate(dl.id, e.target.value)}
                          className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-200 focus:border-cyan-500 outline-none"
                        />
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-1 rounded text-[10px] font-bold border ${
                            isLate
                              ? 'bg-rose-950/70 text-rose-300 border-rose-700'
                              : isAhead
                              ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700'
                              : 'bg-cyan-950/70 text-cyan-300 border-cyan-700'
                          }`}
                        >
                          {variance.varianceLabel}
                        </span>
                      </td>
                      <td className="p-3 min-w-[140px]">
                        <div className="relative h-3 bg-slate-900 rounded-full border border-slate-800 overflow-hidden">
                          <div
                            className={`absolute top-0 bottom-0 rounded-full ${
                              isLate
                                ? 'bg-rose-500/80'
                                : isAhead
                                ? 'bg-emerald-500/80'
                                : 'bg-cyan-500/60'
                            }`}
                            style={{
                              left: `${barLeft}%`,
                              width: `${Math.min(100 - barLeft, barWidth)}%`,
                            }}
                          />
                        </div>
                        <div className="text-[9px] text-slate-500 mt-1">
                          {dl.actualCompletionDate
                            ? `Closed ${dl.actualCompletionDate}`
                            : `Tracked vs ${nowDateIso}`}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </motion.div>
  );
};
