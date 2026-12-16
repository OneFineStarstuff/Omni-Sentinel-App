import React, { useMemo, useState } from 'react';
import * as d3 from 'd3';
import { motion } from 'framer-motion';
import {
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ShieldCheck,
  Download,
  RotateCcw,
  Layers,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';
import { usePersistentState } from '../../hooks/usePersistentState';

export type DoraRoadmapTrack = 'ALL' | 'GOVERNANCE_ICT' | 'INCIDENTS_ROI' | 'TLPT_TPRM';

export interface DoraChecklistTask {
  id: string;
  label: string;
  done: boolean;
}

export interface DoraEnforcementPhase {
  id: string;
  phaseCode: string;
  track: Exclude<DoraRoadmapTrack, 'ALL'>;
  dateIso: string;
  displayDate: string;
  title: string;
  articles: string;
  statutoryMandate: string;
  gienDeploymentScope: string;
  owner: string;
  tasks: DoraChecklistTask[];
}

const INITIAL_DORA_PHASES: DoraEnforcementPhase[] = [
  {
    id: 'DORA-P1',
    phaseCode: 'PHASE I',
    track: 'GOVERNANCE_ICT',
    dateIso: '2023-01-16',
    displayDate: '16 Jan 2023',
    title: 'DORA Entry into Force & Institutional Gap Baseline',
    articles: 'Reg. (EU) 2022/2554 Art. 64(1)',
    statutoryMandate:
      'Regulation enters into force 20 days after Official Journal publication; launches 24-month transposition & ICT governance alignment.',
    gienDeploymentScope:
      'GIEN Control Domains CD-01..CD-10 chartered with OSCAL 1.1.2 baseline SSP & PQC architectural blueprint.',
    owner: 'Chief Risk Officer',
    tasks: [
      { id: 'dp1-1', label: 'Map all AI/ICT assets across GIEN CD-01 through CD-10', done: true },
      { id: 'dp1-2', label: 'Establish Management Body accountability under Art. 5', done: true },
    ],
  },
  {
    id: 'DORA-P2',
    phaseCode: 'PHASE II',
    track: 'GOVERNANCE_ICT',
    dateIso: '2024-07-17',
    displayDate: '17 Jul 2024',
    title: 'ESAs Batch 1 & 2 RTS/ITS Technical Standards Adopted',
    articles: 'Delegated Regs. 2024/1772, 2024/1774 & ITS 2024/2956',
    statutoryMandate:
      'Finalizes ICT risk management methods, major incident materiality thresholds, and Register of Information templates.',
    gienDeploymentScope:
      'OPA/Rego automated policy engine & NIST FIPS 203/204/205 cryptographic key lifecycle deployed in staging.',
    owner: 'Principal Cryptography Architect',
    tasks: [
      { id: 'dp2-1', label: 'Deploy RTS 2024/1774 cryptographic key rotation policies', done: true },
      { id: 'dp2-2', label: 'Encode RTS 2024/1772 incident thresholds in OPA/Rego', done: true },
    ],
  },
  {
    id: 'DORA-P3',
    phaseCode: 'PHASE III',
    track: 'INCIDENTS_ROI',
    dateIso: '2025-01-17',
    displayDate: '17 Jan 2025',
    title: 'Full DORA Statutory Application Date (Go-Live)',
    articles: 'Reg. (EU) 2022/2554 Art. 64(2) — Arts. 5–44',
    statutoryMandate:
      'Full legal enforceability of ICT risk management, 4h/72h/1m incident reporting, resilience testing, and ICT third-party oversight.',
    gienDeploymentScope:
      '48 sovereign RTEE enclaves, DORARiskMonitor 4h/72h/30d tracking, and S3 Object Lock WORM logging live; 15m CronJob cutover completing.',
    owner: 'Platform Reliability Lead',
    tasks: [
      { id: 'dp3-1', label: 'Activate 4h Initial / 72h Intermediate DORA Art. 19 reporting pipeline', done: true },
      { id: 'dp3-2', label: 'Enforce 48/48 SEV-SNP & TDX hardware attestation coherence', done: true },
      { id: 'dp3-3', label: 'Complete S3 Object Lock 15m WORM CronJob SLA across Region-4 edge', done: false },
    ],
  },
  {
    id: 'DORA-P4',
    phaseCode: 'PHASE IV',
    track: 'INCIDENTS_ROI',
    dateIso: '2025-04-30',
    displayDate: '30 Apr 2025',
    title: 'Initial Register of Information (RoI) Competent Authority Filing',
    articles: 'Art. 28(3) & Implementing Reg. (EU) 2024/2956',
    statutoryMandate:
      'Financial entities submit complete ICT Third-Party Contractual Registers (RoI) to national competent authorities and ESAs.',
    gienDeploymentScope:
      'Automated OSCAL 1.1.2 & ITS 2024/2956 RoI crosswalk exporting all 14 critical ICT third-party providers.',
    owner: 'Head of DevSecOps',
    tasks: [
      { id: 'dp4-1', label: 'Catalog 100% of Critical ICT Third-Party Providers (CTPPs)', done: true },
      { id: 'dp4-2', label: 'Verify automated ITS 2024/2956 RoI JSON/XML export', done: true },
    ],
  },
  {
    id: 'DORA-P5',
    phaseCode: 'PHASE V',
    track: 'TLPT_TPRM',
    dateIso: '2026-03-31',
    displayDate: '31 Mar 2026',
    title: 'ESAs Direct CTPP Oversight & Annual RoI Re-Certification',
    articles: 'Chapter V Section II (Arts. 31–44) & Art. 28(3)',
    statutoryMandate:
      'Lead Overseer direct supervisory inspections of designated Critical ICT Third-Party Providers and annual RoI re-submission.',
    gienDeploymentScope:
      'C-SRI & CCR-I compute concentration bounds enforced across EU/US sovereign cloud zones with multi-cloud exit playbooks.',
    owner: 'Chief AI Governance Officer',
    tasks: [
      { id: 'dp5-1', label: 'Validate multi-cloud exit strategy drills for frontier inference', done: true },
      { id: 'dp5-2', label: 'Complete Q1 2026 RoI delta sync & LEI supplier checks', done: true },
    ],
  },
  {
    id: 'DORA-P6',
    phaseCode: 'PHASE VI',
    track: 'TLPT_TPRM',
    dateIso: '2027-01-17',
    displayDate: '17 Jan 2027',
    title: '2027 Annual Resilience Test Cycle & TPRM Concentration Audit',
    articles: 'Reg. (EU) 2022/2554 Arts. 24–25 & Art. 29',
    statutoryMandate:
      'Mandatory annual digital operational resilience testing attestation and third-party sub-outsourcing chain audit.',
    gienDeploymentScope:
      'SDT Panels 13–15 continuous Monte Carlo stress suite & automated CI/CD trust backbone running blocking gates.',
    owner: 'Red-Team TLPT Lead',
    tasks: [
      { id: 'dp6-1', label: 'Execute 100,000-scenario SDT Panel 14 sub-50ms SCRAM drill', done: true },
      { id: 'dp6-2', label: 'Seal 2027 third-party AI model sub-processor concentration audit', done: false },
    ],
  },
  {
    id: 'DORA-P7',
    phaseCode: 'PHASE VII',
    track: 'TLPT_TPRM',
    dateIso: '2027-07-17',
    displayDate: '17 Jul 2027',
    title: 'First Triennial TIBER-EU Threat-Led Penetration Testing (TLPT)',
    articles: 'Reg. (EU) 2022/2554 Art. 26(1) & Art. 27',
    statutoryMandate:
      'At least every 3 years, significant financial entities must complete independent external TLPT covering live production critical functions.',
    gienDeploymentScope:
      'Zero-knowledge-proof (zkML) verifiable red-team harness integrated with independent TIBER-EU external testers.',
    owner: 'Red-Team TLPT Lead',
    tasks: [
      { id: 'dp7-1', label: 'Approve TIBER-EU Threat Intelligence & Purple-Team Scope', done: true },
      { id: 'dp7-2', label: 'Obtain independent external TLPT attestation countersignature', done: false },
    ],
  },
  {
    id: 'DORA-P8',
    phaseCode: 'PHASE VIII',
    track: 'GOVERNANCE_ICT',
    dateIso: '2028-01-17',
    displayDate: '17 Jan 2028',
    title: 'Commission 3-Year Statutory Review & PQC Mandate Alignment',
    articles: 'Reg. (EU) 2022/2554 Art. 58',
    statutoryMandate:
      'European Commission 3-year review of DORA scope, CTPP oversight effectiveness, and emerging quantum/AI resilience rules.',
    gienDeploymentScope:
      'Full NIST FIPS 203/204/205 migration + ZK-compliance proofs ready for Horizon 2028–2030 statutory filing.',
    owner: 'Supervisory Architecture Council',
    tasks: [
      { id: 'dp8-1', label: 'Maintain 100% ML-KEM-1024 & ML-DSA-87 enclave coverage', done: true },
      { id: 'dp8-2', label: 'Deliver Commission Art. 58 supervisory readiness briefing', done: false },
    ],
  },
];

function computePhaseDeploymentPct(tasks: DoraChecklistTask[]): number {
  if (tasks.length === 0) return 100;
  const doneCount = tasks.filter((t) => t.done).length;
  return Math.round((doneCount / tasks.length) * 100);
}

export const DORARoadmapTimeline: React.FC = () => {
  const { showToast } = useToast();
  const [phases, setPhases] = usePersistentState<DoraEnforcementPhase[]>(
    'omni_sentinel_dora_roadmap_v1',
    INITIAL_DORA_PHASES
  );
  const [trackFilter, setTrackFilter] = useState<DoraRoadmapTrack>('ALL');
  const [selectedPhaseId, setSelectedPhaseId] = useState<string>('DORA-P6');

  const nowDate = useMemo(() => new Date(), []);
  const nowIso = useMemo(() => nowDate.toISOString().slice(0, 10), [nowDate]);

  const visiblePhases = useMemo(
    () => phases.filter((p) => trackFilter === 'ALL' || p.track === trackFilter),
    [phases, trackFilter]
  );

  const selectedPhase = useMemo(
    () => visiblePhases.find((p) => p.id === selectedPhaseId) || visiblePhases[0] || phases[0],
    [visiblePhases, selectedPhaseId, phases]
  );

  const getCountdownMeta = (phase: DoraEnforcementPhase) => {
    const pct = computePhaseDeploymentPct(phase.tasks);
    const targetMs = new Date(`${phase.dateIso}T00:00:00Z`).getTime();
    const diffDays = Math.ceil((targetMs - nowDate.getTime()) / (1000 * 60 * 60 * 24));

    if (pct === 100 && diffDays <= 0) {
      return {
        badgeLabel: 'DEPLOYED • ENFORCED',
        countdownText: `VERIFIED (${phase.displayDate})`,
        styleClass: 'bg-emerald-950/90 text-emerald-300 border-emerald-700',
        dotColor: '#10b981',
        isUpcoming: false,
      };
    }
    if (pct === 100 && diffDays > 0) {
      return {
        badgeLabel: `READY (T-${diffDays}D)`,
        countdownText: `T-${diffDays}d EARLY DEPLOYMENT`,
        styleClass: 'bg-emerald-950/80 text-emerald-300 border-emerald-600',
        dotColor: '#10b981',
        isUpcoming: true,
      };
    }
    if (diffDays > 0 && diffDays <= 90) {
      return {
        badgeLabel: `DUE IN ${diffDays}D`,
        countdownText: `T-${diffDays}d CRITICAL WINDOW`,
        styleClass: 'bg-rose-950/90 text-rose-200 border-rose-500 animate-pulse',
        dotColor: '#f43f5e',
        isUpcoming: true,
      };
    }
    if (diffDays > 90) {
      return {
        badgeLabel: `T-${diffDays}D REMAINING`,
        countdownText: `T-${diffDays}d TO DEADLINE`,
        styleClass: 'bg-cyan-950/90 text-cyan-200 border-cyan-600',
        dotColor: '#22d3ee',
        isUpcoming: true,
      };
    }
    if (diffDays === 0) {
      return {
        badgeLabel: 'CUTOVER TODAY',
        countdownText: 'MANDATORY EFFECTIVE DATE TODAY',
        styleClass: 'bg-rose-950 text-rose-200 border-rose-500',
        dotColor: '#f43f5e',
        isUpcoming: true,
      };
    }
    return {
      badgeLabel: `IN FORCE (T+${Math.abs(diffDays)}D)`,
      countdownText: `T+${Math.abs(diffDays)}d ACTIVE REMEDIATION`,
      styleClass: 'bg-amber-950/90 text-amber-200 border-amber-600',
      dotColor: '#f59e0b',
      isUpcoming: false,
    };
  };

  const summaryStats = useMemo(() => {
    const totalTasks = phases.reduce((acc, p) => acc + p.tasks.length, 0);
    const doneTasks = phases.reduce(
      (acc, p) => acc + p.tasks.filter((t) => t.done).length,
      0
    );
    const overallPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 100;
    const upcomingDeadlines = phases.filter((p) => {
      const targetMs = new Date(`${p.dateIso}T00:00:00Z`).getTime();
      return targetMs > nowDate.getTime();
    });
    const nextUpcoming = upcomingDeadlines[0] || null;
    const nextDays = nextUpcoming
      ? Math.ceil(
          (new Date(`${nextUpcoming.dateIso}T00:00:00Z`).getTime() - nowDate.getTime()) /
            (1000 * 60 * 60 * 24)
        )
      : null;

    return {
      overallPct,
      completedPhases: phases.filter((p) => computePhaseDeploymentPct(p.tasks) === 100).length,
      totalPhases: phases.length,
      upcomingCount: upcomingDeadlines.length,
      nextDeadlineLabel: nextUpcoming ? `${nextUpcoming.phaseCode} (T-${nextDays}d)` : 'All Enforced',
    };
  }, [phases, nowDate]);

  const { axisPoints, todayX } = useMemo(() => {
    const scale = d3
      .scaleTime()
      .domain([new Date('2023-01-01T00:00:00Z'), new Date('2028-04-01T00:00:00Z')])
      .range([50, 810]);
    const pts = visiblePhases.map((phase, idx) => ({
      phase,
      x: scale(new Date(`${phase.dateIso}T00:00:00Z`)),
      yOffset: idx % 2 === 0 ? -24 : 26,
      pct: computePhaseDeploymentPct(phase.tasks),
      meta: getCountdownMeta(phase),
    }));
    const clampedTodayX = Math.max(40, Math.min(820, scale(nowDate)));
    return { axisPoints: pts, todayX: clampedTodayX };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visiblePhases, nowDate]);

  const toggleTask = (phaseId: string, taskId: string) => {
    setPhases((prev) =>
      prev.map((p) =>
        p.id !== phaseId
          ? p
          : {
              ...p,
              tasks: p.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t)),
            }
      )
    );
  };

  const resetBaseline = () => {
    setPhases(INITIAL_DORA_PHASES);
    showToast('DORA (EU) 2022/2554 roadmap milestones restored to baseline.', {
      title: 'DORA Roadmap Reset',
      variant: 'INFO',
    });
  };

  const exportRoadmapJson = () => {
    const payload = {
      regulation: 'Regulation (EU) 2022/2554 (DORA)',
      exportedAtUtc: new Date().toISOString(),
      overallGienDeploymentPct: summaryStats.overallPct,
      phases: phases.map((p) => ({
        ...p,
        deploymentPct: computePhaseDeploymentPct(p.tasks),
        countdown: getCountdownMeta(p).countdownText,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DORA-2022-2554-GIEN-Roadmap-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported DORA (EU) 2022/2554 deployment roadmap JSON.', {
      title: 'DORA Roadmap Exported',
      variant: 'SUCCESS',
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      data-testid="dora-roadmap-timeline"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-5 font-mono text-xs"
    >
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Calendar className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-300">
              DORA (Regulation (EU) 2022/2554) Enforcement Roadmap &amp; GIEN Deployment Tracker
            </h2>
            <StatusBadge
              status="ACTIVE"
              text={`${summaryStats.overallPct}% GIEN DEPLOYED`}
              size="sm"
            />
          </div>
          <p className="text-slate-400 mt-1">
            Chronological tracking of statutory DORA phases (2023–2028) and GIEN control implementation with live deadline countdown indicators (Ref UTC: {nowIso}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {(
            [
              { id: 'ALL', label: 'All Phases' },
              { id: 'GOVERNANCE_ICT', label: 'ICT Risk & RTS' },
              { id: 'INCIDENTS_ROI', label: 'Incidents & RoI' },
              { id: 'TLPT_TPRM', label: 'TLPT & CTPP' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTrackFilter(t.id)}
              className={`px-2.5 py-1.5 rounded border transition-colors min-h-[36px] ${
                trackFilter === t.id
                  ? 'bg-cyan-950 text-cyan-300 border-cyan-500 font-bold'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
          <button
            type="button"
            onClick={exportRoadmapJson}
            className="px-2.5 py-1.5 rounded border border-emerald-700/70 bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 font-bold flex items-center gap-1 min-h-[36px]"
          >
            <Download className="w-3.5 h-3.5" /> Export JSON
          </button>
          <button
            type="button"
            onClick={resetBaseline}
            title="Reset DORA deployment checklist"
            className="px-2 py-1.5 rounded border border-slate-800 bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-slate-200 min-h-[36px]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase">Overall GIEN Deployment</div>
          <div className="text-lg font-bold text-emerald-400 mt-0.5">
            {summaryStats.overallPct}%
          </div>
          <div className="w-full h-1.5 bg-slate-900 rounded-full mt-1.5 overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${summaryStats.overallPct}%` }}
            />
          </div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase">Phases Fully Deployed</div>
          <div className="text-lg font-bold text-cyan-300 mt-0.5">
            {summaryStats.completedPhases} / {summaryStats.totalPhases}
          </div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase">Upcoming Mandatory Deadlines</div>
          <div className="text-lg font-bold text-amber-300 mt-0.5">
            {summaryStats.upcomingCount} Scheduled
          </div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-500 uppercase">Next Statutory Countdown</div>
          <div className="text-lg font-bold text-indigo-300 mt-0.5">
            {summaryStats.nextDeadlineLabel}
          </div>
        </div>
      </div>

      {/* D3-Scaled Visual Timeline Axis */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 overflow-x-auto">
        <svg viewBox="0 0 860 150" className="w-full min-w-[720px] h-36">
          <line x1="35" y1="75" x2="825" y2="75" stroke="#334155" strokeWidth="3" />
          <line
            x1={todayX}
            y1="14"
            x2={todayX}
            y2="136"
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
            TODAY ({nowIso})
          </text>

          {axisPoints.map(({ phase, x, yOffset, pct, meta }) => {
            const isSelected = phase.id === selectedPhase.id;
            return (
              <g
                key={phase.id}
                className="cursor-pointer"
                onClick={() => setSelectedPhaseId(phase.id)}
              >
                <line
                  x1={x}
                  y1="75"
                  x2={x}
                  y2={75 + yOffset}
                  stroke={isSelected ? '#f8fafc' : '#475569'}
                  strokeWidth="1.5"
                />
                <circle
                  cx={x}
                  cy="75"
                  r={isSelected ? 9 : 7}
                  fill={meta.dotColor}
                  stroke={isSelected ? '#f8fafc' : '#0f172a'}
                  strokeWidth="2"
                />
                <text
                  x={x}
                  y={75 + yOffset + (yOffset < 0 ? -12 : 12)}
                  textAnchor="middle"
                  fill={isSelected ? '#f8fafc' : '#cbd5e1'}
                  fontSize="9"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  {phase.displayDate}
                </text>
                <text
                  x={x}
                  y={75 + yOffset + (yOffset < 0 ? -2 : 22)}
                  textAnchor="middle"
                  fill={meta.dotColor}
                  fontSize="8.5"
                  fontFamily="monospace"
                >
                  {phase.phaseCode} ({pct}%)
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Phase Cards with Live Countdown Indicators */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {visiblePhases.map((phase) => {
          const pct = computePhaseDeploymentPct(phase.tasks);
          const meta = getCountdownMeta(phase);
          const isSelected = phase.id === selectedPhase.id;

          return (
            <button
              key={phase.id}
              type="button"
              data-testid={`dora-phase-card-${phase.id}`}
              onClick={() => setSelectedPhaseId(phase.id)}
              className={`text-left rounded-xl border p-3.5 space-y-2 transition-all ${
                isSelected
                  ? 'bg-cyan-950/35 border-cyan-500 shadow-lg'
                  : 'bg-slate-950 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                <span className="text-[10px] font-bold text-indigo-300">
                  {phase.phaseCode} • {phase.displayDate}
                </span>
                <span
                  data-testid={`dora-countdown-${phase.id}`}
                  className={`text-[9px] px-1.5 py-0.5 rounded border font-bold ${meta.styleClass}`}
                >
                  {meta.badgeLabel}
                </span>
              </div>
              <div className="font-bold text-slate-100 leading-snug line-clamp-2">
                {phase.title}
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>GIEN Progress</span>
                  <span className="text-emerald-400 font-bold">{pct}%</span>
                </div>
                <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                  <div
                    className={`h-full transition-all duration-300 ${
                      pct === 100 ? 'bg-emerald-500' : pct >= 60 ? 'bg-cyan-500' : 'bg-amber-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Phase Detail & Interactive Deployment Tasks */}
      {selectedPhase && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-slate-950 border border-slate-800 rounded-xl p-4">
          <div className="lg:col-span-7 space-y-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-700 text-[10px] font-bold">
                {selectedPhase.phaseCode} • {selectedPhase.displayDate}
              </span>
              <span
                className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                  getCountdownMeta(selectedPhase).styleClass
                }`}
              >
                {getCountdownMeta(selectedPhase).countdownText}
              </span>
              <span className="text-[10px] text-slate-400">
                Owner: <strong className="text-slate-200">{selectedPhase.owner}</strong>
              </span>
            </div>

            <h3 className="text-sm font-bold text-white">{selectedPhase.title}</h3>
            <div className="text-[11px] text-cyan-300">{selectedPhase.articles}</div>

            <p className="text-[11px] text-slate-300 leading-relaxed">
              <strong className="text-slate-200">Statutory Mandate:</strong>{' '}
              {selectedPhase.statutoryMandate}
            </p>
            <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3 text-[11px] text-emerald-300/90 flex items-start gap-2">
              <Layers className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong>GIEN Deployment Scope:</strong> {selectedPhase.gienDeploymentScope}
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-2">
            <div className="text-[11px] font-bold uppercase text-indigo-300 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" /> GIEN Deployment Verification Checklist
            </div>
            {selectedPhase.tasks.map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() => toggleTask(selectedPhase.id, task.id)}
                className={`w-full text-left p-2.5 rounded-lg border flex items-start gap-2 transition-colors ${
                  task.done
                    ? 'bg-emerald-950/30 border-emerald-800/60 text-emerald-200'
                    : 'bg-amber-950/20 border-amber-700/60 text-amber-200'
                }`}
              >
                {task.done ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                )}
                <span className="text-[11px] leading-snug">{task.label}</span>
              </button>
            ))}
            {computePhaseDeploymentPct(selectedPhase.tasks) < 100 && (
              <div className="text-[10px] text-amber-300 flex items-center gap-1.5 pt-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                Click checklist tasks above to record real-time deployment sign-off.
              </div>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
};
