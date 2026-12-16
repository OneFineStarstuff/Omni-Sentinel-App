import React, { useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Shield,
  Lock,
  Scale,
  Download,
  Upload,
  ChevronRight,
  Cpu,
  Edit3,
  Plus,
  RotateCcw,
  ShieldCheck,
  X,
  Link2,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { usePersistentState } from '../../hooks/usePersistentState';
import { useToast } from '../ui/Toast';
import {
  AgiGovernanceRoadmapDocument,
  DEFAULT_AGI_GOVERNANCE_ROADMAP,
  MilestoneCompletionStatus,
  MilestonePriority,
  RoadmapMilestone,
  RoadmapPhaseId,
  RoadmapPillarTag,
  RoadmapTrack,
  validateAgiRoadmapSchema,
} from '../../schemas/agiGovernanceRoadmapSchema';

const PHASES = [
  { id: 'ALL', label: 'All Horizons (2026–2035)' },
  { id: 'P1', label: 'Phase I (2026–2028)' },
  { id: 'P2', label: 'Phase II (2029–2031)' },
  { id: 'P3', label: 'Phase III (2032–2034)' },
  { id: 'P4', label: 'Phase IV (2035)' },
] as const;

const TRACKS: RoadmapTrack[] = [
  'Governance Frameworks',
  'Technical Containment Architecture',
  'ZKP Compliance Integration',
];

const PRIORITIES: MilestonePriority[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

const PILLARS: { id: RoadmapPillarTag; label: string }[] = [
  { id: 'ZKP_COMPLIANCE', label: 'ZKP Compliance' },
  { id: 'TEE_TPM_UPGRADE', label: 'TEE/TPM Upgrade' },
  { id: 'ARCHITECTURE_EVOLUTION', label: 'Architecture Evolution' },
  { id: 'GOVERNANCE_TREATY', label: 'Governance Treaty' },
];

const YEAR_SPAN_BY_PHASE: Record<RoadmapPhaseId, RoadmapMilestone['yearSpan']> = {
  P1: '2026–2028',
  P2: '2029–2031',
  P3: '2032–2034',
  P4: '2035',
};

const DEFAULT_QUARTER_BY_PHASE: Record<RoadmapPhaseId, string> = {
  P1: '2027-Q4',
  P2: '2030-Q2',
  P3: '2033-Q2',
  P4: '2035-Q2',
};

const NEXT_STATUS_MAP: Record<MilestoneCompletionStatus, MilestoneCompletionStatus> = {
  PLANNED: 'IN_PROGRESS',
  IN_PROGRESS: 'AT_RISK',
  AT_RISK: 'COMPLETED',
  COMPLETED: 'PLANNED',
};

const PRIORITY_BADGE_CLASSES: Record<MilestonePriority, string> = {
  CRITICAL: 'bg-rose-950/80 text-rose-300 border-rose-700',
  HIGH: 'bg-amber-950/80 text-amber-300 border-amber-700',
  MEDIUM: 'bg-cyan-950/80 text-cyan-300 border-cyan-700',
  LOW: 'bg-slate-900 text-slate-300 border-slate-700',
};

export const OmniSentinelRoadmapTimeline: React.FC = () => {
  const { showToast } = useToast();
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const [roadmapDoc, setRoadmapDoc] = usePersistentState<AgiGovernanceRoadmapDocument>(
    'omni_sentinel_roadmap_2026_2035_v2',
    DEFAULT_AGI_GOVERNANCE_ROADMAP
  );

  const [selectedPhase, setSelectedPhase] = useState<'ALL' | RoadmapPhaseId>('ALL');
  const [selectedTrack, setSelectedTrack] = useState<'ALL' | RoadmapTrack>('ALL');
  const [selectedPriority, setSelectedPriority] = useState<'ALL' | MilestonePriority>('ALL');
  const [selectedPillar, setSelectedPillar] = useState<'ALL' | RoadmapPillarTag>('ALL');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const [newMilestone, setNewMilestone] = useState<{
    id: string;
    phaseId: RoadmapPhaseId;
    targetQuarter: string;
    track: RoadmapTrack;
    pillarTag: RoadmapPillarTag;
    title: string;
    deliverableSummary: string;
    priority: MilestonePriority;
    status: MilestoneCompletionStatus;
    completionPercentage: number;
    owner: string;
    verificationGate: string;
  }>({
    id: 'RM-28-ZKP-05',
    phaseId: 'P1',
    targetQuarter: '2028-Q3',
    track: 'ZKP Compliance Integration',
    pillarTag: 'ZKP_COMPLIANCE',
    title: 'Zero-Knowledge Cross-Jurisdictional Audit Attestation Relay',
    deliverableSummary: 'Automates encrypted zkML compliance attestation handoffs between regional enclaves and external supervisors.',
    priority: 'HIGH',
    status: 'PLANNED',
    completionPercentage: 15,
    owner: 'zkML Systems & Formal Provers Team',
    verificationGate: '100% Ajv schema validation & <2ms verifier proof runtime.',
  });

  const milestones = roadmapDoc.milestones;

  const schemaCheck = useMemo(() => validateAgiRoadmapSchema(roadmapDoc), [roadmapDoc]);

  const filteredMilestones = useMemo(() => {
    return milestones.filter((m) => {
      const phaseMatch = selectedPhase === 'ALL' || m.phaseId === selectedPhase;
      const trackMatch = selectedTrack === 'ALL' || m.track === selectedTrack;
      const priorityMatch = selectedPriority === 'ALL' || m.priority === selectedPriority;
      const pillarMatch = selectedPillar === 'ALL' || m.pillarTag === selectedPillar;
      return phaseMatch && trackMatch && priorityMatch && pillarMatch;
    });
  }, [milestones, selectedPhase, selectedTrack, selectedPriority, selectedPillar]);

  const phaseSummaries = useMemo(() => {
    return (['P1', 'P2', 'P3', 'P4'] as const).map((pid) => {
      const items = milestones.filter((m) => m.phaseId === pid);
      const avgPct = items.length
        ? Math.round(items.reduce((s, m) => s + m.completionPercentage, 0) / items.length)
        : 0;
      const completedCount = items.filter((m) => m.status === 'COMPLETED').length;
      const atRiskCount = items.filter((m) => m.status === 'AT_RISK').length;
      const criticalCount = items.filter((m) => m.priority === 'CRITICAL').length;
      return {
        pid,
        yearSpan: YEAR_SPAN_BY_PHASE[pid],
        avgPct,
        completedCount,
        totalCount: items.length,
        atRiskCount,
        criticalCount,
      };
    });
  }, [milestones]);

  const overallStats = useMemo(() => {
    const total = milestones.length || 1;
    const overallPct = Math.round(
      milestones.reduce((acc, m) => acc + m.completionPercentage, 0) / total
    );
    const criticalRemaining = milestones.filter(
      (m) => m.priority === 'CRITICAL' && m.status !== 'COMPLETED'
    ).length;
    return { overallPct, criticalRemaining };
  }, [milestones]);

  const updateMilestone = (id: string, patch: Partial<RoadmapMilestone>) => {
    const nowIso = new Date().toISOString();
    setRoadmapDoc((prev) => ({
      ...prev,
      lastUpdatedUtc: nowIso,
      milestones: prev.milestones.map((m) => {
        if (m.id !== id) return m;
        const merged: RoadmapMilestone = {
          ...m,
          ...patch,
          lastUpdatedUtc: nowIso,
        };
        if (patch.completionPercentage !== undefined) {
          merged.completionPercentage = Math.max(0, Math.min(100, Math.round(patch.completionPercentage)));
          if (merged.completionPercentage === 100 && patch.status === undefined) {
            merged.status = 'COMPLETED';
          }
        }
        return merged;
      }),
    }));
  };

  const cycleMilestoneStatus = (id: string) => {
    const target = milestones.find((m) => m.id === id);
    if (!target) return;
    const nextStatus = NEXT_STATUS_MAP[target.status];
    const nextPct =
      nextStatus === 'COMPLETED'
        ? 100
        : nextStatus === 'PLANNED'
        ? Math.min(target.completionPercentage, 20)
        : Math.max(target.completionPercentage, 50);
    updateMilestone(id, { status: nextStatus, completionPercentage: nextPct });
  };

  const handleAddMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    const nowIso = new Date().toISOString();
    const candidate: RoadmapMilestone = {
      id: newMilestone.id.trim().toUpperCase(),
      phaseId: newMilestone.phaseId,
      yearSpan: YEAR_SPAN_BY_PHASE[newMilestone.phaseId],
      targetQuarter: newMilestone.targetQuarter.trim(),
      track: newMilestone.track,
      pillarTag: newMilestone.pillarTag,
      title: newMilestone.title.trim(),
      deliverableSummary: newMilestone.deliverableSummary.trim(),
      priority: newMilestone.priority,
      status: newMilestone.status,
      completionPercentage: Math.max(0, Math.min(100, Math.round(newMilestone.completionPercentage))),
      owner: newMilestone.owner.trim(),
      dependencies: [],
      verificationGate: newMilestone.verificationGate.trim(),
      lastUpdatedUtc: nowIso,
    };

    if (milestones.some((m) => m.id === candidate.id)) {
      showToast(`Milestone ID ${candidate.id} already exists.`, {
        title: 'Duplicate Milestone ID',
        variant: 'CRITICAL',
      });
      return;
    }

    const nextDoc: AgiGovernanceRoadmapDocument = {
      ...roadmapDoc,
      lastUpdatedUtc: nowIso,
      milestones: [...milestones, candidate],
    };

    const check = validateAgiRoadmapSchema(nextDoc);
    if (!check.valid) {
      const msg = check.errors
        .slice(0, 2)
        .map((err) => `${err.instancePath || '/'} ${err.message}`)
        .join('; ');
      showToast(`Schema validation failed: ${msg}`, {
        title: 'Ajv Roadmap Validation Error',
        variant: 'CRITICAL',
      });
      return;
    }

    setRoadmapDoc(nextDoc);
    setShowAddForm(false);
    showToast(`Added milestone ${candidate.id} (${candidate.priority}).`, {
      title: 'Roadmap Milestone Created',
      variant: 'SUCCESS',
    });
  };

  const handleImportRoadmapJson = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text());
      const check = validateAgiRoadmapSchema(parsed);
      if (!check.valid) {
        const msg = check.errors
          .slice(0, 3)
          .map((err) => `${err.instancePath || '/'} ${err.message}`)
          .join('; ');
        showToast(`Rejected JSON: ${msg}`, {
          title: 'Ajv Schema Validation Failed',
          variant: 'CRITICAL',
        });
        return;
      }
      setRoadmapDoc(parsed as AgiGovernanceRoadmapDocument);
      showToast(`Imported validated roadmap (${(parsed as AgiGovernanceRoadmapDocument).milestones.length} milestones).`, {
        title: 'Roadmap Schema Imported',
        variant: 'SUCCESS',
      });
    } catch {
      showToast(`Failed parsing ${file.name} as JSON.`, {
        title: 'Invalid JSON File',
        variant: 'CRITICAL',
      });
    }
  };

  const handleExportRoadmapJson = () => {
    const blob = new Blob([JSON.stringify(roadmapDoc, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `OmniSentinel-AGI-Roadmap-2026-2035-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported Ajv-validated 2026–2035 AGI/ASI Governance Roadmap JSON.', {
      title: 'Roadmap Schema Exported',
      variant: 'SUCCESS',
    });
  };

  const handleResetTemplate = () => {
    setRoadmapDoc(DEFAULT_AGI_GOVERNANCE_ROADMAP);
    setEditingId(null);
    showToast('Restored default 2026–2035 AGI/ASI governance roadmap template.', {
      title: 'Roadmap Reset',
      variant: 'INFO',
    });
  };

  const trackIcon = (milestone: RoadmapMilestone) => {
    if (milestone.pillarTag === 'TEE_TPM_UPGRADE') {
      return <Cpu className="w-3.5 h-3.5 text-fuchsia-400" />;
    }
    if (milestone.track === 'Governance Frameworks') {
      return <Scale className="w-3.5 h-3.5 text-cyan-400" />;
    }
    if (milestone.track === 'Technical Containment Architecture') {
      return <Shield className="w-3.5 h-3.5 text-amber-400" />;
    }
    return <Lock className="w-3.5 h-3.5 text-emerald-400" />;
  };

  return (
    <section
      data-testid="omni-sentinel-roadmap-2026-2035"
      className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-5 font-mono"
    >
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-gray-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-300">
              AGI / ASI Governance &amp; Containment Roadmap Visualizer (2026–2035)
            </h2>
            <span
              data-testid="roadmap-schema-validation-badge"
              className={`text-[10px] px-2 py-0.5 rounded border flex items-center gap-1 font-bold ${
                schemaCheck.valid
                  ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700'
                  : 'bg-rose-950/70 text-rose-300 border-rose-700'
              }`}
            >
              <ShieldCheck className="w-3 h-3" />
              {schemaCheck.valid
                ? `Ajv Draft-07 Schema: VALID (${milestones.length} Milestones)`
                : `Schema Errors: ${schemaCheck.errors.length}`}
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-1">
            Structured 2026–2035 roadmap schema tracking <strong className="text-gray-200">status</strong>,{' '}
            <strong className="text-gray-200">priority</strong>, and{' '}
            <strong className="text-gray-200">completionPercentage</strong> across ZKP regulatory compliance, TEE/TPM protocol upgrades, and long-horizon containment architecture.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="roadmap-add-milestone-btn"
            onClick={() => setShowAddForm((v) => !v)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-950/70 hover:bg-emerald-900/70 text-emerald-300 border border-emerald-700 text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5" /> Add Milestone
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportRoadmapJson(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-950 hover:bg-gray-800 text-cyan-300 border border-gray-700 text-xs"
          >
            <Upload className="w-3.5 h-3.5" /> Import JSON
          </button>
          <button
            type="button"
            onClick={handleExportRoadmapJson}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold border border-indigo-400"
          >
            <Download className="w-3.5 h-3.5" /> Export Schema JSON
          </button>
          <button
            type="button"
            onClick={handleResetTemplate}
            title="Restore baseline 2026-2035 roadmap template"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-950 hover:bg-gray-800 text-gray-300 border border-gray-700 text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </div>

      {/* Collapsible Add Milestone Schema Drawer */}
      <AnimatePresence>
        {showAddForm && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={handleAddMilestone}
            className="bg-gray-950 border border-emerald-800/70 rounded-xl p-4 space-y-3 text-xs overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-gray-800 pb-2">
              <span className="text-emerald-300 font-bold uppercase">
                New Schema-Validated Milestone (Draft-07)
              </span>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="text-gray-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <label className="space-y-1">
                <span className="text-[10px] text-gray-400">Milestone ID (RM-YY-TAG-NN)</span>
                <input
                  required
                  value={newMilestone.id}
                  onChange={(e) => setNewMilestone({ ...newMilestone, id: e.target.value })}
                  className="w-full bg-gray-900 border border-gray-700 rounded px-2 py-1.5 text-gray-100"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-gray-400">Phase Window</span>
                <select
                  value={newMilestone.phaseId}
                  onChange={(e) => {
                    const pid = e.target.value as RoadmapPhaseId;
                    setNewMilestone({
                      ...newMilestone,
                      phaseId: pid,
                      targetQuarter: DEFAULT_QUARTER_BY_PHASE[pid],
                    });
                  }}
                  className="w-full bg-gray-900 border border-gray-700 rounded px-2 py-1.5 text-gray-100"
                >
                  <option value="P1">P1 (2026–2028)</option>
                  <option value="P2">P2 (2029–2031)</option>
                  <option value="P3">P3 (2032–2034)</option>
                  <option value="P4">P4 (2035)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-gray-400">Target Quarter (YYYY-QN)</span>
                <input
                  required
                  value={newMilestone.targetQuarter}
                  onChange={(e) => setNewMilestone({ ...newMilestone, targetQuarter: e.target.value })}
                  className="w-full bg-gray-900 border border-gray-700 rounded px-2 py-1.5 text-gray-100"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-gray-400">Priority</span>
                <select
                  value={newMilestone.priority}
                  onChange={(e) =>
                    setNewMilestone({ ...newMilestone, priority: e.target.value as MilestonePriority })
                  }
                  className="w-full bg-gray-900 border border-gray-700 rounded px-2 py-1.5 text-gray-100"
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="text-[10px] text-gray-400">Execution Track</span>
                <select
                  value={newMilestone.track}
                  onChange={(e) =>
                    setNewMilestone({ ...newMilestone, track: e.target.value as RoadmapTrack })
                  }
                  className="w-full bg-gray-900 border border-gray-700 rounded px-2 py-1.5 text-gray-100"
                >
                  {TRACKS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-gray-400">Technical Pillar</span>
                <select
                  value={newMilestone.pillarTag}
                  onChange={(e) =>
                    setNewMilestone({
                      ...newMilestone,
                      pillarTag: e.target.value as RoadmapPillarTag,
                    })
                  }
                  className="w-full bg-gray-900 border border-gray-700 rounded px-2 py-1.5 text-gray-100"
                >
                  {PILLARS.map((pl) => (
                    <option key={pl.id} value={pl.id}>
                      {pl.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-gray-400">
                  Completion ({newMilestone.completionPercentage}%)
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={newMilestone.completionPercentage}
                  onChange={(e) =>
                    setNewMilestone({
                      ...newMilestone,
                      completionPercentage: Number(e.target.value),
                    })
                  }
                  className="w-full accent-cyan-400 mt-2"
                />
              </label>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[10px] text-gray-400">Milestone Title</span>
                <input
                  required
                  value={newMilestone.title}
                  onChange={(e) => setNewMilestone({ ...newMilestone, title: e.target.value })}
                  className="w-full bg-gray-900 border border-gray-700 rounded px-2 py-1.5 text-gray-100"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-gray-400">Verification Gate</span>
                <input
                  required
                  value={newMilestone.verificationGate}
                  onChange={(e) =>
                    setNewMilestone({ ...newMilestone, verificationGate: e.target.value })
                  }
                  className="w-full bg-gray-900 border border-gray-700 rounded px-2 py-1.5 text-gray-100"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="submit"
                className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
              >
                Validate &amp; Add Milestone
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Decade Summary Strip + 4 Phase Visual Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-gray-950 border border-gray-800 rounded-xl p-3.5 flex flex-col justify-between">
          <div className="text-[10px] text-gray-400 uppercase">Decade Readiness (2026–2035)</div>
          <div className="text-2xl font-bold text-cyan-300 mt-1">{overallStats.overallPct}%</div>
          <div className="text-[10px] text-amber-300 mt-1">
            {overallStats.criticalRemaining} Critical Open Gate(s)
          </div>
        </div>

        {phaseSummaries.map((ps, idx) => (
          <button
            key={ps.pid}
            type="button"
            onClick={() => setSelectedPhase(selectedPhase === ps.pid ? 'ALL' : ps.pid)}
            className={`text-left rounded-xl p-3.5 border transition-all relative ${
              selectedPhase === ps.pid
                ? 'bg-indigo-950/60 border-cyan-500'
                : 'bg-gray-950 border-gray-800 hover:border-gray-700'
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-cyan-300">
                {ps.pid}: {ps.yearSpan}
              </span>
              {idx < 3 && <ChevronRight className="w-3.5 h-3.5 text-gray-600 hidden lg:block" />}
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-xl font-bold text-gray-100">{ps.avgPct}%</span>
              <span className="text-[10px] text-gray-400">
                {ps.completedCount}/{ps.totalCount} Done
                {ps.atRiskCount > 0 ? ` • ${ps.atRiskCount} Risk` : ''}
              </span>
            </div>
            <div className="w-full h-1.5 bg-gray-800 rounded-full overflow-hidden mt-2">
              <motion.div
                animate={{ width: `${ps.avgPct}%` }}
                transition={{ duration: 0.35 }}
                className={`h-full rounded-full ${
                  ps.atRiskCount > 0
                    ? 'bg-amber-400'
                    : ps.avgPct >= 80
                    ? 'bg-emerald-400'
                    : 'bg-cyan-400'
                }`}
              />
            </div>
          </button>
        ))}
      </div>

      {/* Multi-Dimensional Filters: Phase, Track, Priority, Pillar */}
      <div className="space-y-2 text-[11px] bg-gray-950/60 border border-gray-800/80 rounded-xl p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {PHASES.map((ph) => (
              <button
                key={ph.id}
                type="button"
                onClick={() => setSelectedPhase(ph.id)}
                className={`px-2.5 py-1 rounded border transition-colors ${
                  selectedPhase === ph.id
                    ? 'bg-cyan-950/70 text-cyan-300 border-cyan-600 font-bold'
                    : 'bg-gray-950 text-gray-400 border-gray-800 hover:text-gray-200'
                }`}
              >
                {ph.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedPriority('ALL')}
              className={`px-2 py-1 rounded border transition-colors ${
                selectedPriority === 'ALL'
                  ? 'bg-rose-950/50 text-rose-200 border-rose-700 font-bold'
                  : 'bg-gray-950 text-gray-400 border-gray-800 hover:text-gray-200'
              }`}
            >
              All Priorities
            </button>
            {PRIORITIES.map((prio) => (
              <button
                key={prio}
                type="button"
                onClick={() => setSelectedPriority(prio)}
                className={`px-2 py-1 rounded border transition-colors ${
                  selectedPriority === prio
                    ? `${PRIORITY_BADGE_CLASSES[prio]} font-bold`
                    : 'bg-gray-950 text-gray-400 border-gray-800 hover:text-gray-200'
                }`}
              >
                {prio}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-800/70">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedTrack('ALL')}
              className={`px-2.5 py-1 rounded border transition-colors ${
                selectedTrack === 'ALL'
                  ? 'bg-indigo-950/70 text-indigo-300 border-indigo-600 font-bold'
                  : 'bg-gray-950 text-gray-400 border-gray-800 hover:text-gray-200'
              }`}
            >
              All Tracks
            </button>
            {TRACKS.map((tr) => (
              <button
                key={tr}
                type="button"
                onClick={() => setSelectedTrack(tr)}
                className={`px-2.5 py-1 rounded border transition-colors ${
                  selectedTrack === tr
                    ? 'bg-indigo-950/70 text-indigo-300 border-indigo-600 font-bold'
                    : 'bg-gray-950 text-gray-400 border-gray-800 hover:text-gray-200'
                }`}
              >
                {tr}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedPillar('ALL')}
              className={`px-2 py-1 rounded border transition-colors ${
                selectedPillar === 'ALL'
                  ? 'bg-fuchsia-950/50 text-fuchsia-300 border-fuchsia-700 font-bold'
                  : 'bg-gray-950 text-gray-400 border-gray-800 hover:text-gray-200'
              }`}
            >
              All Pillars
            </button>
            {PILLARS.map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => setSelectedPillar(pl.id)}
                className={`px-2 py-1 rounded border transition-colors ${
                  selectedPillar === pl.id
                    ? 'bg-fuchsia-950/60 text-fuchsia-300 border-fuchsia-700 font-bold'
                    : 'bg-gray-950 text-gray-400 border-gray-800 hover:text-gray-200'
                }`}
              >
                {pl.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Milestone Cards Grid with Inline Updates */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 text-xs">
        <AnimatePresence>
          {filteredMilestones.map((m) => {
            const isEditing = editingId === m.id;
            return (
              <motion.div
                key={m.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.2 }}
                data-testid={`roadmap-card-${m.id}`}
                className="bg-gray-950 border border-gray-800 rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-1.5 flex-wrap">
                    <span className="text-[10px] px-2 py-0.5 rounded bg-gray-900 border border-gray-800 text-cyan-300 font-bold">
                      {m.id} • {m.targetQuarter}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[9px] px-1.5 py-0.5 rounded border font-bold ${
                          PRIORITY_BADGE_CLASSES[m.priority]
                        }`}
                      >
                        {m.priority}
                      </span>
                      <button
                        type="button"
                        onClick={() => cycleMilestoneStatus(m.id)}
                        title="Click to cycle status"
                        className="cursor-pointer"
                      >
                        <StatusBadge
                          status={
                            m.status === 'COMPLETED'
                              ? 'VERIFIED'
                              : m.status === 'AT_RISK'
                              ? 'CRITICAL'
                              : m.status === 'IN_PROGRESS'
                              ? 'ACTIVE'
                              : 'INFO'
                          }
                          text={m.status.replace('_', ' ')}
                          size="sm"
                        />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] text-indigo-300 font-semibold">
                    <span className="flex items-center gap-1.5">
                      {trackIcon(m)}
                      <span>{m.track}</span>
                    </span>
                    <button
                      type="button"
                      data-testid={`roadmap-edit-${m.id}`}
                      onClick={() => setEditingId(isEditing ? null : m.id)}
                      className="text-[10px] px-2 py-0.5 rounded bg-gray-900 border border-gray-700 text-gray-300 hover:text-cyan-300 flex items-center gap-1"
                    >
                      <Edit3 className="w-3 h-3" /> {isEditing ? 'Done' : 'Edit'}
                    </button>
                  </div>

                  <div className="text-xs font-bold text-gray-100">{m.title}</div>
                  <p className="text-[11px] text-gray-400 leading-relaxed">
                    {m.deliverableSummary}
                  </p>

                  {m.dependencies.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap text-[10px] text-gray-400">
                      <Link2 className="w-3 h-3 text-gray-500" />
                      <span>Deps:</span>
                      {m.dependencies.map((dep) => (
                        <span
                          key={dep}
                          className="px-1.5 py-0.2 rounded bg-gray-900 border border-gray-800 text-cyan-300"
                        >
                          {dep}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Inline Editor Drawer */}
                  <AnimatePresence>
                    {isEditing && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="bg-gray-900/90 border border-cyan-800/70 rounded-lg p-3 space-y-2.5 text-[11px] overflow-hidden"
                      >
                        <div className="grid grid-cols-2 gap-2">
                          <label className="space-y-1">
                            <span className="text-[9px] text-gray-400 uppercase">Status</span>
                            <select
                              aria-label={`Status for ${m.id}`}
                              value={m.status}
                              onChange={(e) =>
                                updateMilestone(m.id, {
                                  status: e.target.value as MilestoneCompletionStatus,
                                  completionPercentage:
                                    e.target.value === 'COMPLETED' ? 100 : m.completionPercentage,
                                })
                              }
                              className="w-full bg-gray-950 border border-gray-700 rounded px-2 py-1 text-gray-100"
                            >
                              <option value="PLANNED">PLANNED</option>
                              <option value="IN_PROGRESS">IN_PROGRESS</option>
                              <option value="AT_RISK">AT_RISK</option>
                              <option value="COMPLETED">COMPLETED</option>
                            </select>
                          </label>
                          <label className="space-y-1">
                            <span className="text-[9px] text-gray-400 uppercase">Priority</span>
                            <select
                              aria-label={`Priority for ${m.id}`}
                              value={m.priority}
                              onChange={(e) =>
                                updateMilestone(m.id, {
                                  priority: e.target.value as MilestonePriority,
                                })
                              }
                              className="w-full bg-gray-950 border border-gray-700 rounded px-2 py-1 text-gray-100"
                            >
                              {PRIORITIES.map((p) => (
                                <option key={p} value={p}>
                                  {p}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>

                        <label className="block space-y-1">
                          <div className="flex justify-between text-[9px] text-gray-400 uppercase">
                            <span>Completion Percentage</span>
                            <span className="text-cyan-300 font-bold">{m.completionPercentage}%</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={m.completionPercentage}
                            onChange={(e) =>
                              updateMilestone(m.id, {
                                completionPercentage: Number(e.target.value),
                              })
                            }
                            className="w-full accent-cyan-400"
                          />
                        </label>

                        <label className="block space-y-1">
                          <span className="text-[9px] text-gray-400 uppercase">Owner / Lead Team</span>
                          <input
                            value={m.owner}
                            onChange={(e) => updateMilestone(m.id, { owner: e.target.value })}
                            className="w-full bg-gray-950 border border-gray-700 rounded px-2 py-1 text-gray-100"
                          />
                        </label>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="space-y-2 pt-2 border-t border-gray-800/80">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-gray-500">
                      Completion • <span className="text-gray-400">{m.owner}</span>
                    </span>
                    <span className="text-emerald-400 font-bold">{m.completionPercentage}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-gray-900 rounded-full overflow-hidden">
                    <motion.div
                      animate={{ width: `${m.completionPercentage}%` }}
                      transition={{ duration: 0.3 }}
                      className={`h-full rounded-full ${
                        m.status === 'COMPLETED'
                          ? 'bg-emerald-500'
                          : m.status === 'AT_RISK'
                          ? 'bg-amber-500'
                          : 'bg-cyan-500'
                      }`}
                    />
                  </div>
                  <div className="text-[10px] text-gray-500 flex items-start gap-1">
                    {m.status === 'COMPLETED' ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0 mt-0.5" />
                    ) : m.status === 'AT_RISK' ? (
                      <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0 mt-0.5" />
                    ) : (
                      <Clock className="w-3 h-3 text-cyan-400 shrink-0 mt-0.5" />
                    )}
                    <span>Gate: {m.verificationGate}</span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </section>
  );
};
