import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck, CheckCircle2, Clock, Activity, Server } from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { ProgressBar } from '../gien/GienComponents';

interface DoraMilestone {
  id: string;
  track: 'ICT_RISK_FRAMEWORK' | 'RESILIENCE_TESTING' | 'INCIDENT_AND_TPRM';
  articles: string;
  title: string;
  progressPct: number;
  status: 'COMPLETE' | 'IN_PROGRESS' | 'ACTIVE_TEST';
  rtsReference: string;
  evidenceArtifact: string;
  lastUpdatedUtc: string;
}

const DORA_MILESTONES: DoraMilestone[] = [
  {
    id: 'DORA-M1',
    track: 'ICT_RISK_FRAMEWORK',
    articles: 'Arts. 5–8',
    title: 'ICT Governance, Asset Mapping & Cryptographic Key Policy Updates',
    progressPct: 100,
    status: 'COMPLETE',
    rtsReference: 'Commission Delegated Reg. (EU) 2024/1774',
    evidenceArtifact: 'OSCAL SSP v4.0 + FIPS 203/204/205 Key Rotation Dashboard',
    lastUpdatedUtc: '2026-11-22T06:00:00Z',
  },
  {
    id: 'DORA-M2',
    track: 'ICT_RISK_FRAMEWORK',
    articles: 'Arts. 9–12',
    title: 'Continuous RTEE Enclave Protection & S3 Object Lock WORM Backup Policy',
    progressPct: 91,
    status: 'IN_PROGRESS',
    rtsReference: 'RTS Art. 15 Backup & Restoration Windows',
    evidenceArtifact: 'pqc_worm_logger_monitor.py + GIEN-ZTAI-02 (87% edge patch)',
    lastUpdatedUtc: '2026-11-22T08:45:00Z',
  },
  {
    id: 'DORA-M3',
    track: 'RESILIENCE_TESTING',
    articles: 'Arts. 24–25',
    title: 'Automated CI/CD Security Scans, SAST/DAST & OSCAL Regression Suite',
    progressPct: 94,
    status: 'ACTIVE_TEST',
    rtsReference: 'Annual Basic Digital Operational Resilience Testing',
    evidenceArtifact: 'sentinel-ci-trust-backbone.yml + RAGStressTest Injection Suite',
    lastUpdatedUtc: '2026-11-22T08:30:00Z',
  },
  {
    id: 'DORA-M4',
    track: 'RESILIENCE_TESTING',
    articles: 'Arts. 26–27',
    title: 'Threat-Led Penetration Testing (TLPT) & SDT Panels 13–15 Monte Carlo Drills',
    progressPct: 97,
    status: 'ACTIVE_TEST',
    rtsReference: 'TIBER-EU / RTS on TLPT Scoping & Red-Team Quorums',
    evidenceArtifact: 'SDTStressDrills (100,000 scenarios, 48ms SCRAM freeze verified)',
    lastUpdatedUtc: '2026-11-22T09:00:00Z',
  },
  {
    id: 'DORA-M5',
    track: 'INCIDENT_AND_TPRM',
    articles: 'Arts. 17–23 & 28–44',
    title: 'Major Incident Threshold Telemetry & Register of Information (RoI) Export',
    progressPct: 89,
    status: 'IN_PROGRESS',
    rtsReference: 'RTS 2024/1772 (Incidents) + ITS 2024/2956 (RoI)',
    evidenceArtifact: 'gsri_realtime_alert_system.py + DoraComplianceDashboard RoI Export',
    lastUpdatedUtc: '2026-11-22T08:50:00Z',
  },
];

export const DORAReadinessTracker: React.FC = () => {
  const [selectedTrack, setSelectedTrack] = useState<
    'ALL' | 'ICT_RISK_FRAMEWORK' | 'RESILIENCE_TESTING' | 'INCIDENT_AND_TPRM'
  >('ALL');

  const visible = DORA_MILESTONES.filter(
    (m) => selectedTrack === 'ALL' || m.track === selectedTrack
  );

  const avgReadiness = (
    DORA_MILESTONES.reduce((sum, m) => sum + m.progressPct, 0) / DORA_MILESTONES.length
  ).toFixed(1);

  const ictFrameworkAvg = (
    DORA_MILESTONES.filter((m) => m.track === 'ICT_RISK_FRAMEWORK').reduce(
      (s, m) => s + m.progressPct,
      0
    ) / 2
  ).toFixed(1);

  const testingCoverageAvg = (
    DORA_MILESTONES.filter((m) => m.track === 'RESILIENCE_TESTING').reduce(
      (s, m) => s + m.progressPct,
      0
    ) / 2
  ).toFixed(1);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      data-testid="dora-readiness-tracker"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-emerald-300">
              DORA (Regulation (EU) 2022/2554) Implementation &amp; Testing Readiness Tracker
            </h2>
            <StatusBadge status="ACTIVE" text={`${avgReadiness}% OVERALL`} size="sm" />
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Real-time progress across ICT Risk Management Framework updates (Arts. 5–16), Digital Operational Resilience Testing / TLPT (Arts. 24–27), and RTS/ITS 2024 obligations.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
          {(
            [
              { id: 'ALL', label: 'All Milestones' },
              { id: 'ICT_RISK_FRAMEWORK', label: 'ICT Risk Framework' },
              { id: 'RESILIENCE_TESTING', label: 'Resilience & TLPT Testing' },
              { id: 'INCIDENT_AND_TPRM', label: 'Incidents & TPRM' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedTrack(tab.id)}
              className={`px-2.5 py-1 rounded border transition-colors ${
                selectedTrack === tab.id
                  ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500 font-bold'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Top Track Progress Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono">
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-400 flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-cyan-400" /> ICT Risk Framework (Arts. 5–16)
            </span>
            <span className="text-emerald-400 font-bold">{ictFrameworkAvg}%</span>
          </div>
          <ProgressBar label="ICT Risk Framework Coverage" value={Number(ictFrameworkAvg)} colorClass="bg-cyan-500" />
          <div className="text-[10px] text-slate-500">RTS (EU) 2024/1774 policy &amp; crypto alignment</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-400 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-emerald-400" /> Resilience &amp; TLPT Testing (Arts. 24–27)
            </span>
            <span className="text-emerald-400 font-bold">{testingCoverageAvg}%</span>
          </div>
          <ProgressBar label="Resilience & TLPT Testing Coverage" value={Number(testingCoverageAvg)} colorClass="bg-emerald-500" />
          <div className="text-[10px] text-slate-500">100,000 SDT stress scenarios + CI gates active</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-400" /> Statutory Enforcement Horizon
            </span>
            <span className="text-amber-300 font-bold">IN FORCE (17 JAN 2025)</span>
          </div>
          <ProgressBar label="Overall DORA Milestone Readiness" value={Number(avgReadiness)} colorClass="bg-indigo-500" />
          <div className="text-[10px] text-slate-500">RoI &amp; 15m WORM cadence remediation prioritized Q1</div>
        </div>
      </div>

      {/* Milestone Breakdown */}
      <div className="space-y-2.5 font-mono text-xs">
        {visible.map((m) => (
          <div
            key={m.id}
            className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                {m.progressPct === 100 ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <Activity className="w-4 h-4 text-cyan-400 shrink-0" />
                )}
                <span className="font-bold text-indigo-300">{m.id}</span>
                <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-cyan-300 text-[10px]">
                  {m.articles}
                </span>
                <span className="font-semibold text-slate-100">{m.title}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-emerald-400 font-bold">{m.progressPct}%</span>
                <StatusBadge
                  status={m.status === 'COMPLETE' ? 'VERIFIED' : m.status === 'ACTIVE_TEST' ? 'ACTIVE' : 'WARNING'}
                  text={m.status.replace('_', ' ')}
                  size="sm"
                />
              </div>
            </div>

            <ProgressBar
              label={`${m.id} Completion`}
              value={m.progressPct}
              colorClass={m.progressPct >= 95 ? 'bg-emerald-500' : 'bg-amber-500'}
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-slate-400">
              <span>{m.rtsReference} • Evidence: <span className="text-slate-300">{m.evidenceArtifact}</span></span>
              <span className="text-slate-500">Updated: {m.lastUpdatedUtc}</span>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
};
