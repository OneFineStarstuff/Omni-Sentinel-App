import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  FileWarning,
  Plus,
  Send,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

export type DoraSeverity = 'MAJOR' | 'SIGNIFICANT' | 'ELEVATED';
export type DoraStageKey = 'INITIAL' | 'INTERMEDIATE' | 'FINAL';
export type StageComplianceStatus = 'SUBMITTED' | 'OVERDUE' | 'DELAY_RISK' | 'ON_TRACK';

export interface DoraIncidentStage {
  stage: DoraStageKey;
  label: string;
  statutoryRef: string;
  /** Statutory deadline offset in hours from detection/classification or prior report */
  deadlineHours: number;
  dueUtc: string;
  submittedUtc: string | null;
}

export interface DoraActiveIncident {
  id: string;
  title: string;
  affectedService: string;
  severity: DoraSeverity;
  detectedUtc: string;
  classifiedMajorUtc: string;
  rootCauseCategory: string;
  esaAuthority: string;
  stages: DoraIncidentStage[];
}

interface StageEvaluation {
  stage: DoraIncidentStage;
  status: StageComplianceStatus;
  remainingMinutes: number;
  isPotentialDelay: boolean;
}

const REFERENCE_EVALUATION_NOW_MS = new Date('2026-11-28T13:45:00Z').getTime();

const INITIAL_DORA_INCIDENTS: DoraActiveIncident[] = [
  {
    id: 'INC-DORA-2026-041',
    title: 'GIEN-ZTAI-02 Sub-Agent Ephemeral Nonce Replay Vulnerability',
    affectedService: 'Region-4 RTEE Enclave Mesh (12 Edge vTPM Nodes)',
    severity: 'MAJOR',
    detectedUtc: '2026-11-28T09:50:00Z',
    classifiedMajorUtc: '2026-11-28T10:15:00Z',
    rootCauseCategory: 'Cryptographic Session / Zero-Trust Auth',
    esaAuthority: 'EBA / ESMA Joint ICT Oversight Hub',
    stages: [
      {
        stage: 'INITIAL',
        label: 'Initial Notification (4h Classification / 24h Detection)',
        statutoryRef: 'DORA Art. 19(4)(a) & Reg. (EU) 2025/301',
        deadlineHours: 4,
        dueUtc: '2026-11-28T14:15:00Z',
        submittedUtc: null,
      },
      {
        stage: 'INTERMEDIATE',
        label: 'Intermediate Report (72h Window)',
        statutoryRef: 'DORA Art. 19(4)(b)',
        deadlineHours: 72,
        dueUtc: '2026-12-01T10:15:00Z',
        submittedUtc: null,
      },
      {
        stage: 'FINAL',
        label: 'Final Root-Cause Report (1 Month / 30d)',
        statutoryRef: 'DORA Art. 19(4)(c)',
        deadlineHours: 720,
        dueUtc: '2026-12-28T10:15:00Z',
        submittedUtc: null,
      },
    ],
  },
  {
    id: 'INC-DORA-2026-039',
    title: 'PQC WORM S3 Object Lock Batch Latency Spike (> 18m Interval)',
    affectedService: 'eu-central-1 Sovereign Immutable Ledger Vault',
    severity: 'MAJOR',
    detectedUtc: '2026-11-28T08:10:00Z',
    classifiedMajorUtc: '2026-11-28T08:40:00Z',
    rootCauseCategory: 'Immutable Audit Pipeline / Storage Lock',
    esaAuthority: 'BaFin / EBA Competent Authority',
    stages: [
      {
        stage: 'INITIAL',
        label: 'Initial Notification (4h Classification / 24h Detection)',
        statutoryRef: 'DORA Art. 19(4)(a) & Reg. (EU) 2025/301',
        deadlineHours: 4,
        dueUtc: '2026-11-28T12:40:00Z',
        submittedUtc: null,
      },
      {
        stage: 'INTERMEDIATE',
        label: 'Intermediate Report (72h Window)',
        statutoryRef: 'DORA Art. 19(4)(b)',
        deadlineHours: 72,
        dueUtc: '2026-12-01T08:40:00Z',
        submittedUtc: null,
      },
      {
        stage: 'FINAL',
        label: 'Final Root-Cause Report (1 Month / 30d)',
        statutoryRef: 'DORA Art. 19(4)(c)',
        deadlineHours: 720,
        dueUtc: '2026-12-28T08:40:00Z',
        submittedUtc: null,
      },
    ],
  },
  {
    id: 'INC-DORA-2026-036',
    title: 'DRILL-047 Black-Unicorn-7 Semantic Leakage Containment Activation',
    affectedService: 'StaR-MoE Inference Router & Semantic Firewall',
    severity: 'MAJOR',
    detectedUtc: '2026-11-25T14:00:00Z',
    classifiedMajorUtc: '2026-11-25T14:30:00Z',
    rootCauseCategory: 'Model Containment / Prompt Firewall',
    esaAuthority: 'ESMA / EU AI Office Supervisory Liaison',
    stages: [
      {
        stage: 'INITIAL',
        label: 'Initial Notification (4h Classification / 24h Detection)',
        statutoryRef: 'DORA Art. 19(4)(a) & Reg. (EU) 2025/301',
        deadlineHours: 4,
        dueUtc: '2026-11-25T18:30:00Z',
        submittedUtc: '2026-11-25T17:12:00Z',
      },
      {
        stage: 'INTERMEDIATE',
        label: 'Intermediate Report (72h Window)',
        statutoryRef: 'DORA Art. 19(4)(b)',
        deadlineHours: 72,
        dueUtc: '2026-11-28T14:30:00Z',
        submittedUtc: null,
      },
      {
        stage: 'FINAL',
        label: 'Final Root-Cause Report (1 Month / 30d)',
        statutoryRef: 'DORA Art. 19(4)(c)',
        deadlineHours: 720,
        dueUtc: '2026-12-25T14:30:00Z',
        submittedUtc: null,
      },
    ],
  },
  {
    id: 'INC-DORA-2026-032',
    title: 'CTPP Secondary Sovereign Cloud Failover Verification & Exit Test',
    affectedService: 'eu-west-3 Third-Party Compute Interconnect',
    severity: 'SIGNIFICANT',
    detectedUtc: '2026-11-22T06:00:00Z',
    classifiedMajorUtc: '2026-11-22T06:25:00Z',
    rootCauseCategory: 'ICT Third-Party Concentration / Failover',
    esaAuthority: 'EIOPA / EBA Joint Oversight',
    stages: [
      {
        stage: 'INITIAL',
        label: 'Initial Notification (4h Classification / 24h Detection)',
        statutoryRef: 'DORA Art. 19(4)(a)',
        deadlineHours: 4,
        dueUtc: '2026-11-22T10:25:00Z',
        submittedUtc: '2026-11-22T08:40:00Z',
      },
      {
        stage: 'INTERMEDIATE',
        label: 'Intermediate Report (72h Window)',
        statutoryRef: 'DORA Art. 19(4)(b)',
        deadlineHours: 72,
        dueUtc: '2026-11-25T06:25:00Z',
        submittedUtc: '2026-11-24T19:15:00Z',
      },
      {
        stage: 'FINAL',
        label: 'Final Root-Cause Report (1 Month / 30d)',
        statutoryRef: 'DORA Art. 19(4)(c)',
        deadlineHours: 720,
        dueUtc: '2026-12-22T06:25:00Z',
        submittedUtc: null,
      },
    ],
  },
];

function formatDurationMinutes(totalMinutes: number): string {
  const abs = Math.abs(Math.round(totalMinutes));
  const days = Math.floor(abs / 1440);
  const hours = Math.floor((abs % 1440) / 60);
  const mins = abs % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

function evaluateStage(
  stage: DoraIncidentStage,
  referenceNowMs: number,
  delayBufferMinutes: number
): StageEvaluation {
  if (stage.submittedUtc) {
    const dueMs = new Date(stage.dueUtc).getTime();
    const submittedMs = new Date(stage.submittedUtc).getTime();
    return {
      stage,
      status: 'SUBMITTED',
      remainingMinutes: Math.round((dueMs - submittedMs) / 60000),
      isPotentialDelay: false,
    };
  }

  const dueMs = new Date(stage.dueUtc).getTime();
  const remainingMinutes = Math.round((dueMs - referenceNowMs) / 60000);

  if (remainingMinutes <= 0) {
    return {
      stage,
      status: 'OVERDUE',
      remainingMinutes,
      isPotentialDelay: true,
    };
  }

  if (remainingMinutes <= delayBufferMinutes) {
    return {
      stage,
      status: 'DELAY_RISK',
      remainingMinutes,
      isPotentialDelay: true,
    };
  }

  return {
    stage,
    status: 'ON_TRACK',
    remainingMinutes,
    isPotentialDelay: false,
  };
}

export const DORARiskMonitor: React.FC = () => {
  const { showToast } = useToast();
  const [incidents, setIncidents] = useState<DoraActiveIncident[]>(INITIAL_DORA_INCIDENTS);
  const [delayBufferMinutes, setDelayBufferMinutes] = useState<number>(60);
  const [filterMode, setFilterMode] = useState<'ALL' | 'FLAGGED' | 'ON_TRACK' | 'SUBMITTED'>('ALL');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | DoraSeverity>('ALL');
  const [focusedIncidentId, setFocusedIncidentId] = useState<string | null>(null);
  const [newIncidentTitle, setNewIncidentTitle] = useState('');
  const [newIncidentService, setNewIncidentService] = useState('Sentinel RTEE Inference Cluster');
  const [showNewForm, setShowNewForm] = useState(false);

  const evaluatedIncidents = useMemo(() => {
    return incidents.map((inc) => {
      const stageEvals = inc.stages.map((st) =>
        evaluateStage(st, REFERENCE_EVALUATION_NOW_MS, delayBufferMinutes)
      );
      const hasOverdue = stageEvals.some((s) => s.status === 'OVERDUE');
      const hasDelayRisk = stageEvals.some((s) => s.status === 'DELAY_RISK');
      const allSubmitted = stageEvals.every((s) => s.status === 'SUBMITTED');
      const activeStage =
        stageEvals.find((s) => s.status !== 'SUBMITTED') ?? stageEvals[stageEvals.length - 1];

      return {
        incident: inc,
        stageEvals,
        activeStage,
        hasOverdue,
        hasDelayRisk,
        isFlagged: hasOverdue || hasDelayRisk,
        allSubmitted,
      };
    });
  }, [incidents, delayBufferMinutes]);

  const filteredIncidents = useMemo(() => {
    return evaluatedIncidents.filter((item) => {
      if (severityFilter !== 'ALL' && item.incident.severity !== severityFilter) return false;
      if (filterMode === 'FLAGGED') return item.isFlagged;
      if (filterMode === 'ON_TRACK') return !item.isFlagged && !item.allSubmitted;
      if (filterMode === 'SUBMITTED') return item.stageEvals.some((s) => s.status === 'SUBMITTED');
      return true;
    });
  }, [evaluatedIncidents, filterMode, severityFilter]);

  const criticalPathNodes = useMemo(() => {
    const severityRank: Record<DoraSeverity, number> = { MAJOR: 3, SIGNIFICANT: 2, ELEVATED: 1 };
    return evaluatedIncidents
      .filter((item) => severityFilter === 'ALL' || item.incident.severity === severityFilter)
      .flatMap((item) =>
        item.stageEvals
          .filter((se) => se.status !== 'SUBMITTED')
          .map((se) => ({
            incidentId: item.incident.id,
            title: item.incident.title,
            severity: item.incident.severity,
            severityWeight: severityRank[item.incident.severity],
            stage: se.stage.stage,
            label: se.stage.label,
            dueUtc: se.stage.dueUtc,
            status: se.status,
            remainingMinutes: se.remainingMinutes,
          }))
      )
      .sort((a, b) => a.remainingMinutes - b.remainingMinutes || b.severityWeight - a.severityWeight)
      .slice(0, 6);
  }, [evaluatedIncidents, severityFilter]);

  const metrics = useMemo(() => {
    const flaggedDelay = evaluatedIncidents.filter((i) => i.hasDelayRisk).length;
    const overdueCount = evaluatedIncidents.filter((i) => i.hasOverdue).length;
    const totalPendingStages = evaluatedIncidents.reduce(
      (acc, i) => acc + i.stageEvals.filter((s) => s.status !== 'SUBMITTED').length,
      0
    );
    const submittedStages = evaluatedIncidents.reduce(
      (acc, i) => acc + i.stageEvals.filter((s) => s.status === 'SUBMITTED').length,
      0
    );
    return {
      totalIncidents: evaluatedIncidents.length,
      flaggedDelay,
      overdueCount,
      totalPendingStages,
      submittedStages,
    };
  }, [evaluatedIncidents]);

  const handleMarkStageSubmitted = (incidentId: string, stageKey: DoraStageKey) => {
    const nowIso = new Date(REFERENCE_EVALUATION_NOW_MS).toISOString();
    setIncidents((prev) =>
      prev.map((inc) => {
        if (inc.id !== incidentId) return inc;
        return {
          ...inc,
          stages: inc.stages.map((st) =>
            st.stage === stageKey ? { ...st, submittedUtc: nowIso } : st
          ),
        };
      })
    );
    showToast(`Marked DORA Art. 19 ${stageKey} notification filed for ${incidentId}.`, {
      title: 'ESA Regulatory Filing Logged',
      variant: 'SUCCESS',
    });
  };

  const handleLogSimulatedIncident = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIncidentTitle.trim()) return;

    const detected = new Date(REFERENCE_EVALUATION_NOW_MS - 190 * 60000); // 3h10m ago -> flags < 60m buffer
    const classified = new Date(REFERENCE_EVALUATION_NOW_MS - 185 * 60000);
    const initialDue = new Date(classified.getTime() + 4 * 3600000);
    const intermediateDue = new Date(classified.getTime() + 72 * 3600000);
    const finalDue = new Date(classified.getTime() + 720 * 3600000);

    const newItem: DoraActiveIncident = {
      id: `INC-DORA-2026-0${42 + incidents.length}`,
      title: newIncidentTitle.trim(),
      affectedService: newIncidentService.trim() || 'Sentinel Core Enclave',
      severity: 'MAJOR',
      detectedUtc: detected.toISOString(),
      classifiedMajorUtc: classified.toISOString(),
      rootCauseCategory: 'Real-Time ICT / AI Containment Alert',
      esaAuthority: 'EBA / ESMA Joint ICT Oversight Hub',
      stages: [
        {
          stage: 'INITIAL',
          label: 'Initial Notification (4h Classification / 24h Detection)',
          statutoryRef: 'DORA Art. 19(4)(a) & Reg. (EU) 2025/301',
          deadlineHours: 4,
          dueUtc: initialDue.toISOString(),
          submittedUtc: null,
        },
        {
          stage: 'INTERMEDIATE',
          label: 'Intermediate Report (72h Window)',
          statutoryRef: 'DORA Art. 19(4)(b)',
          deadlineHours: 72,
          dueUtc: intermediateDue.toISOString(),
          submittedUtc: null,
        },
        {
          stage: 'FINAL',
          label: 'Final Root-Cause Report (1 Month / 30d)',
          statutoryRef: 'DORA Art. 19(4)(c)',
          deadlineHours: 720,
          dueUtc: finalDue.toISOString(),
          submittedUtc: null,
        },
      ],
    };

    setIncidents((prev) => [newItem, ...prev]);
    setNewIncidentTitle('');
    setShowNewForm(false);
    showToast(`Logged major ICT incident ${newItem.id} into DORA Art. 19 SLA Monitor.`, {
      title: 'Incident Mapped to DORA Timeline',
      variant: 'WARNING',
    });
  };

  const handleExportDoraIncidentReport = () => {
    const payload = {
      reportType: 'EU_DORA_ART_19_INCIDENT_NOTIFICATION_MONITOR',
      regulation: 'Regulation (EU) 2022/2554 Art. 19 & Delegated Reg. (EU) 2025/301',
      evaluationTimeUtc: new Date(REFERENCE_EVALUATION_NOW_MS).toISOString(),
      delayRiskBufferMinutes: delayBufferMinutes,
      summary: metrics,
      incidents: evaluatedIncidents.map((item) => ({
        ...item.incident,
        delayFlagged: item.isFlagged,
        overdue: item.hasOverdue,
        evaluatedStages: item.stageEvals.map((se) => ({
          stage: se.stage.stage,
          status: se.status,
          remainingMinutes: se.remainingMinutes,
          dueUtc: se.stage.dueUtc,
          submittedUtc: se.stage.submittedUtc,
        })),
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `OmniSentinel-DORA-Art19-Incident-Monitor-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported DORA Art. 19 Incident Reporting Timeline & Delay Flags JSON.', {
      title: 'DORA Incident Report Exported',
      variant: 'SUCCESS',
    });
  };

  return (
    <section
      data-testid="dora-risk-monitor"
      aria-label="DORARiskMonitor Incident Reporting Timeline Widget"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-5 font-mono"
    >
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <ShieldAlert className="w-5 h-5 text-amber-400" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-100">
              DORA Risk Monitor — Active Incident &amp; Statutory Reporting SLA Tracker
            </h2>
            {metrics.overdueCount > 0 || metrics.flaggedDelay > 0 ? (
              <StatusBadge
                status="CRITICAL"
                text={`${metrics.overdueCount} OVERDUE • ${metrics.flaggedDelay} DELAY RISK`}
                size="sm"
              />
            ) : (
              <StatusBadge status="GREEN" text="ALL SLAs ON TRACK" size="sm" />
            )}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Maps live ICT/AI security incidents to EU DORA Art. 19 &amp; RTS (EU) 2025/301 notification windows (Initial 4h/24h, Intermediate 72h, Final 30d) and flags potential notification delays ahead of breach.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowNewForm((prev) => !prev)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 text-cyan-300 border border-cyan-800/70 text-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Log Incident
          </button>
          <button
            type="button"
            onClick={handleExportDoraIncidentReport}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white border border-indigo-400 text-xs font-bold transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export Art. 19 JSON
          </button>
        </div>
      </div>

      {/* KPI Cards + SLA Buffer Control */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5">
          <div className="text-[10px] text-slate-500 uppercase">Active DORA Incidents</div>
          <div className="text-xl font-bold text-slate-100 mt-1">{metrics.totalIncidents}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">Tracked under Art. 17–19</div>
        </div>

        <div className="bg-rose-950/25 border border-rose-800/70 rounded-lg p-3.5">
          <div className="text-[10px] text-rose-300 uppercase flex items-center gap-1">
            <AlertOctagon className="w-3 h-3" /> Overdue Notifications
          </div>
          <div className="text-xl font-bold text-rose-400 mt-1">{metrics.overdueCount}</div>
          <div className="text-[10px] text-rose-300/80 mt-0.5">Immediate ESA escalation</div>
        </div>

        <div className="bg-amber-950/25 border border-amber-800/70 rounded-lg p-3.5">
          <div className="text-[10px] text-amber-300 uppercase flex items-center gap-1">
            <FileWarning className="w-3 h-3" /> Potential Delay Flags
          </div>
          <div className="text-xl font-bold text-amber-400 mt-1">{metrics.flaggedDelay}</div>
          <div className="text-[10px] text-amber-300/80 mt-0.5">
            Within {delayBufferMinutes}m warning window
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5">
          <div className="text-[10px] text-slate-500 uppercase">Filed ESA Notices</div>
          <div className="text-xl font-bold text-emerald-400 mt-1">{metrics.submittedStages}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            {metrics.totalPendingStages} remaining stages
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 flex flex-col justify-between">
          <div className="text-[10px] text-cyan-400 uppercase flex items-center justify-between">
            <span className="flex items-center gap-1">
              <SlidersHorizontal className="w-3 h-3" /> Delay Buffer
            </span>
            <span className="font-bold">{delayBufferMinutes}m</span>
          </div>
          <input
            type="range"
            min={15}
            max={180}
            step={15}
            aria-label="DORA notification delay risk buffer minutes"
            value={delayBufferMinutes}
            onChange={(e) => setDelayBufferMinutes(Number(e.target.value))}
            className="w-full accent-amber-400 mt-2 cursor-pointer"
          />
          <div className="text-[10px] text-slate-500 mt-1">
            Early-warning threshold before deadline
          </div>
        </div>
      </div>

      {/* Optional Add Incident Drawer */}
      {showNewForm && (
        <form
          onSubmit={handleLogSimulatedIncident}
          className="bg-slate-950 border border-cyan-800/70 rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs items-end"
        >
          <div>
            <label className="block text-[10px] text-slate-400 uppercase mb-1">
              Incident Summary
            </label>
            <input
              type="text"
              value={newIncidentTitle}
              onChange={(e) => setNewIncidentTitle(e.target.value)}
              placeholder="e.g., Enclave TPM quote drift in eu-north-1"
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-cyan-500"
              required
            />
          </div>
          <div>
            <label className="block text-[10px] text-slate-400 uppercase mb-1">
              Affected ICT / AI Service
            </label>
            <input
              type="text"
              value={newIncidentService}
              onChange={(e) => setNewIncidentService(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-cyan-500"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="flex-1 bg-cyan-600 hover:bg-cyan-500 text-white font-bold px-3 py-2 rounded-lg transition-colors"
            >
              Trigger DORA SLA Clock
            </button>
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="px-3 py-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Critical Path Reporting Deadlines Timeline by Severity */}
      <div
        data-testid="dora-critical-path-timeline"
        className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              DORA Critical Path Reporting Timeline (Severity-Prioritized)
            </div>
            <div className="text-[10.5px] text-slate-400 mt-0.5">
              Critical path sequences upcoming unsubmitted deadlines: MAJOR (4h Initial → 72h Intermediate → 30d Final), SIGNIFICANT (24h → 72h → 30d), ELEVATED (24h → 7d → 30d).
            </div>
          </div>

          <div className="flex flex-wrap gap-1 text-[10px]">
            {(['ALL', 'MAJOR', 'SIGNIFICANT', 'ELEVATED'] as const).map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`px-2 py-1 rounded border transition-colors ${
                  severityFilter === sev
                    ? 'bg-indigo-950 text-indigo-200 border-indigo-500 font-bold'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>
        </div>

        {criticalPathNodes.length === 0 ? (
          <div className="text-[11px] text-emerald-400 py-2">
            All reporting stages for the selected severity tier are filed.
          </div>
        ) : (
          <div className="relative pt-2 overflow-x-auto">
            <div className="flex items-stretch gap-3 min-w-[720px] pb-1">
              {criticalPathNodes.map((node, idx) => {
                const isOverdue = node.status === 'OVERDUE';
                const isRisk = node.status === 'DELAY_RISK';
                const borderColor = isOverdue
                  ? 'border-rose-600 bg-rose-950/30'
                  : isRisk
                  ? 'border-amber-500 bg-amber-950/25'
                  : 'border-cyan-800/70 bg-slate-900/90';

                return (
                  <React.Fragment key={`${node.incidentId}-${node.stage}`}>
                    <button
                      type="button"
                      onClick={() => setFocusedIncidentId(node.incidentId)}
                      className={`flex-1 min-w-[165px] text-left rounded-lg border p-2.5 transition-all hover:border-cyan-400 ${borderColor} ${
                        focusedIncidentId === node.incidentId ? 'ring-1 ring-cyan-400' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px]">
                        <span
                          className={`px-1.5 py-0.5 rounded font-bold ${
                            node.severity === 'MAJOR'
                              ? 'bg-rose-950 text-rose-300 border border-rose-800'
                              : node.severity === 'SIGNIFICANT'
                              ? 'bg-amber-950 text-amber-300 border border-amber-800'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {node.severity}
                        </span>
                        <span
                          className={`font-bold ${
                            isOverdue
                              ? 'text-rose-400'
                              : isRisk
                              ? 'text-amber-300'
                              : 'text-cyan-300'
                          }`}
                        >
                          {isOverdue
                            ? `-${formatDurationMinutes(node.remainingMinutes)}`
                            : `+${formatDurationMinutes(node.remainingMinutes)}`}
                        </span>
                      </div>
                      <div className="text-[11px] font-bold text-slate-100 mt-1.5 truncate">
                        {node.incidentId} • {node.stage}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate mt-0.5">
                        Due {node.dueUtc.slice(5, 16).replace('T', ' ')}Z
                      </div>
                    </button>
                    {idx < criticalPathNodes.length - 1 && (
                      <div className="flex items-center shrink-0">
                        <div className="w-4 h-0.5 bg-gradient-to-r from-rose-500 via-amber-400 to-cyan-500" />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'ALL', label: `All Incidents (${metrics.totalIncidents})` },
              {
                id: 'FLAGGED',
                label: `Delay / Overdue (${metrics.flaggedDelay + metrics.overdueCount})`,
              },
              { id: 'ON_TRACK', label: 'On Track' },
              { id: 'SUBMITTED', label: 'Has Submitted Reports' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id)}
              className={`px-3 py-1.5 rounded-lg border transition-colors ${
                filterMode === tab.id
                  ? 'bg-amber-950/70 text-amber-200 border-amber-500 font-bold'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <span className="text-[10px] text-slate-500">
          Reference Clock: 2026-11-28T13:45:00Z (RTS Art. 19 Timeline Active)
        </span>
      </div>

      {/* Incident List & Stage Timeline Matrix */}
      <div className="space-y-4">
        {filteredIncidents.map(({ incident, stageEvals, hasOverdue, hasDelayRisk }) => (
          <div
            key={incident.id}
            data-testid={`dora-incident-${incident.id}`}
            className={`bg-slate-950 rounded-xl p-4 border space-y-3 transition-all ${
              focusedIncidentId === incident.id
                ? 'ring-2 ring-cyan-400 border-cyan-500'
                : hasOverdue
                ? 'border-rose-700/80'
                : hasDelayRisk
                ? 'border-amber-700/80'
                : 'border-slate-800'
            }`}
          >
            {/* Incident Title Row */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-cyan-300">{incident.id}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-indigo-300">
                    {incident.severity} ICT INCIDENT
                  </span>
                  {hasOverdue && (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-700 font-bold flex items-center gap-1">
                      <AlertOctagon className="w-3 h-3" /> DELAY BREACH / OVERDUE
                    </span>
                  )}
                  {!hasOverdue && hasDelayRisk && (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-700 font-bold flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> POTENTIAL DELAY FLAGGED
                    </span>
                  )}
                  {!hasOverdue && !hasDelayRisk && (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 font-bold flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3" /> REPORTING ON SCHEDULE
                    </span>
                  )}
                </div>
                <div className="text-sm font-semibold text-slate-100 mt-1">{incident.title}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Service: <span className="text-slate-300">{incident.affectedService}</span> • Authority:{' '}
                  <span className="text-cyan-400">{incident.esaAuthority}</span>
                </div>
              </div>

              <div className="text-[10px] text-slate-400 lg:text-right shrink-0 space-y-0.5">
                <div>Detected: {incident.detectedUtc}</div>
                <div>Classified Major: {incident.classifiedMajorUtc}</div>
              </div>
            </div>

            {/* 3-Stage DORA Reporting Timeline Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
              {stageEvals.map(({ stage, status, remainingMinutes }) => {
                const badgeStyles =
                  status === 'SUBMITTED'
                    ? 'border-emerald-800/70 bg-emerald-950/20 text-emerald-300'
                    : status === 'OVERDUE'
                    ? 'border-rose-700 bg-rose-950/40 text-rose-200'
                    : status === 'DELAY_RISK'
                    ? 'border-amber-600 bg-amber-950/30 text-amber-200'
                    : 'border-slate-800 bg-slate-900/70 text-slate-300';

                return (
                  <div
                    key={stage.stage}
                    className={`rounded-lg border p-3 flex flex-col justify-between gap-2 ${badgeStyles}`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold uppercase tracking-wide">{stage.stage}</span>
                        {status === 'SUBMITTED' ? (
                          <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-400">
                            <CheckCircle2 className="w-3 h-3" /> FILED
                          </span>
                        ) : status === 'OVERDUE' ? (
                          <span className="flex items-center gap-1 text-[10px] font-bold text-rose-400">
                            <AlertOctagon className="w-3 h-3" /> OVERDUE BY{' '}
                            {formatDurationMinutes(remainingMinutes)}
                          </span>
                        ) : status === 'DELAY_RISK' ? (
                          <span className="flex items-center gap-1 text-[10px] font-bold text-amber-300">
                            <Clock className="w-3 h-3" /> DUE IN{' '}
                            {formatDurationMinutes(remainingMinutes)} (RISK)
                          </span>
                        ) : (
                          <span className="text-[10px] text-cyan-300">
                            DUE IN {formatDurationMinutes(remainingMinutes)}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-semibold mt-1 text-slate-100">
                        {stage.label}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{stage.statutoryRef}</div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-[10px]">
                      <span className="text-slate-400">
                        {stage.submittedUtc
                          ? `Sent: ${stage.submittedUtc.slice(11, 16)}Z`
                          : `Due: ${stage.dueUtc.slice(0, 16).replace('T', ' ')}Z`}
                      </span>
                      {!stage.submittedUtc && (
                        <button
                          type="button"
                          onClick={() => handleMarkStageSubmitted(incident.id, stage.stage)}
                          className="flex items-center gap-1 px-2 py-1 rounded bg-cyan-700 hover:bg-cyan-600 text-white font-bold transition-colors"
                        >
                          <Send className="w-3 h-3" /> File Notice
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
