import React, { useMemo, useState } from 'react';
import { Clock, AlertOctagon, ShieldCheck, AlertTriangle } from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';

export interface DoraReportingWindow {
  incidentId: string;
  incidentName: string;
  severity: 'MAJOR' | 'SIGNIFICANT' | 'ELEVATED';
  stageName: string;
  statutoryRef: string;
  totalWindowMinutes: number;
  remainingMinutes: number;
  dueUtc: string;
}

const ACTIVE_REPORTING_WINDOWS: DoraReportingWindow[] = [
  {
    incidentId: 'INC-DORA-2026-041',
    incidentName: 'GIEN-ZTAI-02 Ephemeral Nonce Replay',
    severity: 'MAJOR',
    stageName: 'Initial ESA Notification (4h)',
    statutoryRef: 'DORA Art. 19(4)(a)',
    totalWindowMinutes: 240,
    remainingMinutes: 30,
    dueUtc: '2026-11-28T14:15:00Z',
  },
  {
    incidentId: 'INC-DORA-2026-036',
    incidentName: 'DRILL-047 Containment Activation',
    severity: 'MAJOR',
    stageName: 'Intermediate Report (72h)',
    statutoryRef: 'DORA Art. 19(4)(b)',
    totalWindowMinutes: 4320,
    remainingMinutes: 45,
    dueUtc: '2026-11-28T14:30:00Z',
  },
  {
    incidentId: 'INC-DORA-2026-039',
    incidentName: 'PQC WORM Batch Lock Spike',
    severity: 'MAJOR',
    stageName: 'Initial ESA Notification (4h)',
    statutoryRef: 'DORA Art. 19(4)(a)',
    totalWindowMinutes: 240,
    remainingMinutes: -65,
    dueUtc: '2026-11-28T12:40:00Z',
  },
  {
    incidentId: 'INC-DORA-2026-032',
    incidentName: 'CTPP Secondary Cloud Failover',
    severity: 'SIGNIFICANT',
    stageName: 'Final Report (30d)',
    statutoryRef: 'DORA Art. 19(4)(c)',
    totalWindowMinutes: 43200,
    remainingMinutes: 34120,
    dueUtc: '2026-12-22T06:25:00Z',
  },
];

function formatRemaining(mins: number): string {
  const abs = Math.abs(Math.round(mins));
  const d = Math.floor(abs / 1440);
  const h = Math.floor((abs % 1440) / 60);
  const m = abs % 60;
  const label = d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
  return mins < 0 ? `-${label}` : label;
}

export const DORAReportingGauge: React.FC = () => {
  const [selectedIdx, setSelectedIdx] = useState<number>(0);

  const selected = ACTIVE_REPORTING_WINDOWS[selectedIdx];

  const gaugeState = useMemo(() => {
    const pctRaw = Math.max(
      0,
      Math.min(100, (selected.remainingMinutes / selected.totalWindowMinutes) * 100)
    );
    const isOverdue = selected.remainingMinutes <= 0;
    const isUrgent = !isOverdue && (selected.remainingMinutes <= 60 || pctRaw <= 20);

    const strokeColor = isOverdue ? '#f43f5e' : isUrgent ? '#f59e0b' : '#10b981';
    const statusLabel = isOverdue
      ? 'OVERDUE — BREACH'
      : isUrgent
      ? 'DELAY RISK (< 60m)'
      : 'WITHIN SLA WINDOW';

    // Semi-circular arc geometry (radius 76, circumference half = pi * 76)
    const radius = 76;
    const halfCircumference = Math.PI * radius;
    const dashOffset = halfCircumference * (1 - pctRaw / 100);

    return {
      pctRaw: pctRaw.toFixed(1),
      isOverdue,
      isUrgent,
      strokeColor,
      statusLabel,
      radius,
      halfCircumference,
      dashOffset,
    };
  }, [selected]);

  return (
    <div
      data-testid="dora-reporting-gauge"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 font-mono flex flex-col justify-between"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Clock className="w-4 h-4 text-amber-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
              DORA Reporting Window Remaining Gauge
            </h3>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Real-time countdown proportion remaining before mandatory DORA Art. 19 notification cutoffs.
          </p>
        </div>
        <StatusBadge
          status={gaugeState.isOverdue ? 'CRITICAL' : gaugeState.isUrgent ? 'AMBER' : 'GREEN'}
          text={gaugeState.statusLabel}
          size="sm"
        />
      </div>

      {/* Incident Window Selector Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px]">
        {ACTIVE_REPORTING_WINDOWS.map((win, idx) => {
          const overdue = win.remainingMinutes <= 0;
          const urgent = !overdue && win.remainingMinutes <= 60;
          return (
            <button
              key={win.incidentId}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`p-2 rounded-lg border text-left transition-colors ${
                selectedIdx === idx
                  ? 'bg-slate-800 border-cyan-500 text-slate-100 font-bold'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="truncate">{win.incidentId.replace('INC-DORA-2026-', 'INC-')}</span>
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    overdue ? 'bg-rose-500' : urgent ? 'bg-amber-400' : 'bg-emerald-400'
                  }`}
                />
              </div>
              <div className="text-[9px] text-slate-500 truncate mt-0.5">{win.stageName}</div>
            </button>
          );
        })}
      </div>

      {/* Radial Semi-Circular Gauge */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col items-center justify-center">
        <svg viewBox="0 0 200 118" className="w-56 h-32 overflow-visible" role="img" aria-label={`DORA reporting remaining time gauge for ${selected.incidentId}`}>
          {/* Track Arc */}
          <path
            d="M 24 100 A 76 76 0 0 1 176 100"
            fill="none"
            stroke="#1e293b"
            strokeWidth="14"
            strokeLinecap="round"
          />
          {/* Value Arc */}
          <path
            d="M 24 100 A 76 76 0 0 1 176 100"
            fill="none"
            stroke={gaugeState.strokeColor}
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray={gaugeState.halfCircumference}
            strokeDashoffset={gaugeState.dashOffset}
            style={{ transition: 'stroke-dashoffset 0.45s ease, stroke 0.3s ease' }}
          />
          <text
            x="100"
            y="78"
            textAnchor="middle"
            fill={gaugeState.strokeColor}
            fontSize="22"
            fontWeight="bold"
          >
            {formatRemaining(selected.remainingMinutes)}
          </text>
          <text x="100" y="96" textAnchor="middle" fill="#94a3b8" fontSize="9.5">
            {gaugeState.isOverdue ? 'OVERDUE PAST DEADLINE' : `${gaugeState.pctRaw}% WINDOW LEFT`}
          </text>
          <text x="20" y="114" textAnchor="start" fill="#64748b" fontSize="8">
            0% (Deadline)
          </text>
          <text x="180" y="114" textAnchor="end" fill="#64748b" fontSize="8">
            100% ({Math.round(selected.totalWindowMinutes / 60)}h SLA)
          </text>
        </svg>

        {/* Active Window Metadata */}
        <div className="w-full mt-2 pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
          <div>
            <div className="text-slate-100 font-bold">{selected.incidentName}</div>
            <div className="text-slate-400 text-[10px]">
              {selected.stageName} • {selected.statutoryRef} • Severity: {selected.severity}
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] shrink-0">
            {gaugeState.isOverdue ? (
              <AlertOctagon className="w-3.5 h-3.5 text-rose-400" />
            ) : gaugeState.isUrgent ? (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            )}
            <span className="text-slate-300">Due: {selected.dueUtc.slice(0, 16).replace('T', ' ')}Z</span>
          </div>
        </div>
      </div>
    </div>
  );
};
