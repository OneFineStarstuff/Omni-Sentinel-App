import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flame,
  Info,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { GIEN_CONTROL_DOMAINS, ControlDomainSpec } from '../../data/gienDossierData';
import { StatusBadge } from '../ui/StatusBadge';

export type DeadlineUrgencyTier =
  | 'IMMINENT'
  | 'NEAR_TERM'
  | 'UPCOMING'
  | 'NOMINAL';

export interface DoraReportingDeadlineSpec {
  id: string;
  shortTitle: string;
  article: string;
  slaWindowLabel: string;
  baselineHoursRemaining: number;
  regulatorRecipient: string;
  mandatoryTrigger: string;
}

export interface DoraHeatmapCell {
  domain: ControlDomainSpec;
  deadline: DoraReportingDeadlineSpec;
  hoursRemaining: number;
  timeRemainingLabel: string;
  urgencyTier: DeadlineUrgencyTier;
  readinessPct: number;
  ownerRole: string;
  escalationNote: string;
}

const DORA_REPORTING_DEADLINES: DoraReportingDeadlineSpec[] = [
  {
    id: 'ART19_INITIAL',
    shortTitle: 'Art. 19(4)(a) Initial Notice',
    article: 'DORA Art. 19(4)(a) [REAL STATUTE]',
    slaWindowLabel: '<= 4h from classification (<= 24h detection)',
    baselineHoursRemaining: 3.2,
    regulatorRecipient: 'National Competent Authority / ESAs (EBA, ESMA, EIOPA)',
    mandatoryTrigger: 'Major ICT incident / SCRAM containment or Tier-1 SLA breach',
  },
  {
    id: 'ART19_INTERMEDIATE',
    shortTitle: 'Art. 19(4)(b) Intermediate Report',
    article: 'DORA Art. 19(4)(b) [REAL STATUTE]',
    slaWindowLabel: '<= 72h post-initial notification',
    baselineHoursRemaining: 46,
    regulatorRecipient: 'Competent Authority + Joint Supervisory Team',
    mandatoryTrigger: 'Root-cause telemetry (Δ_drift, PCR_MATCH, enclave isolation)',
  },
  {
    id: 'ART28_ROI',
    shortTitle: 'Art. 28(3) Register of Info',
    article: 'DORA Art. 28(3) [REAL STATUTE]',
    slaWindowLabel: 'Annual ESA ICT Third-Party Submission',
    baselineHoursRemaining: 264, // 11 days
    regulatorRecipient: 'ESAs Central ICT Third-Party Oversight Register',
    mandatoryTrigger: 'Full ICT & AI compute dependency ledger validation',
  },
  {
    id: 'ART19_FINAL',
    shortTitle: 'Art. 19(4)(c) Final Post-Incident',
    article: 'DORA Art. 19(4)(c) [REAL STATUTE]',
    slaWindowLabel: '<= 1 month after intermediate report',
    baselineHoursRemaining: 456, // 19 days
    regulatorRecipient: 'Competent Authority / Lead Overseer',
    mandatoryTrigger: 'Remediation closure, financial impact & OPA diff sign-off',
  },
  {
    id: 'ART24_TLPT',
    shortTitle: 'Art. 24–27 TLPT / Red-Team',
    article: 'DORA Art. 24–27 [REAL STATUTE]',
    slaWindowLabel: 'Triennial Threat-Led Penetration Test',
    baselineHoursRemaining: 1080, // 45 days
    regulatorRecipient: 'TIBER-EU / Cyber Resilience Oversight Team',
    mandatoryTrigger: 'Live enclave spoofing, StaR-MoE & PQC failover drill',
  },
];

// Domain-specific simulated filing/exposure offsets in hours so domains requiring active
// remediation (CD-02 GIEN-ZTAI-02, CD-04 Region-4 vTPM, CD-07 Steganographic scrubber, CD-09 Shadow AI)
// pull closer to imminent DORA reporting deadlines cleanly and deterministically.
const DOMAIN_DEADLINE_MODIFIERS: Record<
  string,
  { factor: number; ownerRole: string; focusArticleNote: string }
> = {
  'CD-01': {
    factor: 1.25,
    ownerRole: 'Constitutional Governance Lead',
    focusArticleNote: 'CFE-1.0 hardware kill-switch invariants verified ahead of SLA.',
  },
  'CD-02': {
    factor: 0.62,
    ownerRole: 'MoE Routing & Patch Commander',
    focusArticleNote: 'GIEN-ZTAI-02 [FICTIONAL] 87% patch rollout shortens initial/intermediate notice margin.',
  },
  'CD-03': {
    factor: 1.15,
    ownerRole: 'PQC Cryptography Custodian',
    focusArticleNote: 'ML-DSA-87 WORM & S3 Object Lock COMPLIANCE logs pre-staged for submission.',
  },
  'CD-04': {
    factor: 0.58,
    ownerRole: 'Confidential Compute & HSM SRE',
    focusArticleNote: 'Region-4 vTPM/RTEE measurement delta prioritizes Art. 19 incident readiness.',
  },
  'CD-05': {
    factor: 0.95,
    ownerRole: 'Systemic Risk Actuary',
    focusArticleNote: 'S_sys / G-SRI [FICTIONAL] continuous telemetry stream feeds 4h trigger gate.',
  },
  'CD-06': {
    factor: 0.78,
    ownerRole: 'OSCAL Compliance Automation Lead',
    focusArticleNote: 'Register of Information & OSCAL 1.2.3 SSP package queued for Art. 28 cutoff.',
  },
  'CD-07': {
    factor: 0.66,
    ownerRole: 'Agentic Containment Officer',
    focusArticleNote: 'Steganographic logit scrubber partial remediation requires tight 72h evidence sync.',
  },
  'CD-08': {
    factor: 1.12,
    ownerRole: 'Supervisory Digital Twin Ops',
    focusArticleNote: 'Panels 13–15 TLPT red-team resilience traces archived on schedule.',
  },
  'CD-09': {
    factor: 0.52,
    ownerRole: 'Shadow AI & Jurisdictional Counsel',
    focusArticleNote: 'Unregistered agent discovery & cross-border sync drive closest reporting deadline proximity.',
  },
  'CD-10': {
    factor: 1.05,
    ownerRole: 'zkML Multi-Prover Engineer',
    focusArticleNote: 'HyperNova / Plonky3 batch verification receipts ready for Art. 19(4)(c) dossier.',
  },
};

function formatTimeRemaining(hours: number): string {
  if (hours < 24) {
    return `${hours.toFixed(1)}h`;
  }
  const days = hours / 24;
  return `${Math.round(days)}d (${Math.round(hours)}h)`;
}

function classifyUrgency(hoursRemaining: number): DeadlineUrgencyTier {
  if (hoursRemaining <= 4) return 'IMMINENT';
  if (hoursRemaining <= 72) return 'NEAR_TERM';
  if (hoursRemaining <= 720) return 'UPCOMING'; // <= 30 days
  return 'NOMINAL';
}

const URGENCY_STYLES: Record<
  DeadlineUrgencyTier,
  {
    cellClass: string;
    badgeBg: string;
    label: string;
    dotColor: string;
  }
> = {
  IMMINENT: {
    cellClass:
      'bg-rose-950/75 border-rose-500/80 text-rose-100 hover:border-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.22)]',
    badgeBg: 'bg-rose-900/80 text-rose-200 border-rose-500',
    label: 'IMMINENT (<= 4h)',
    dotColor: 'bg-rose-400',
  },
  NEAR_TERM: {
    cellClass:
      'bg-amber-950/70 border-amber-500/75 text-amber-100 hover:border-amber-300',
    badgeBg: 'bg-amber-900/70 text-amber-200 border-amber-500',
    label: 'NEAR-TERM (<= 72h)',
    dotColor: 'bg-amber-400',
  },
  UPCOMING: {
    cellClass:
      'bg-sky-950/65 border-sky-500/65 text-sky-100 hover:border-sky-300',
    badgeBg: 'bg-sky-900/70 text-sky-200 border-sky-500',
    label: 'UPCOMING (<= 30d)',
    dotColor: 'bg-sky-400',
  },
  NOMINAL: {
    cellClass:
      'bg-emerald-950/60 border-emerald-600/60 text-emerald-100 hover:border-emerald-300',
    badgeBg: 'bg-emerald-900/70 text-emerald-200 border-emerald-500',
    label: 'NOMINAL (> 30d)',
    dotColor: 'bg-emerald-400',
  },
};

export const DORARegulatoryHeatmap: React.FC = () => {
  const [tierFilter, setTierFilter] = useState<'ALL' | DeadlineUrgencyTier>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCell, setSelectedCell] = useState<DoraHeatmapCell | null>(null);

  const matrix = useMemo<DoraHeatmapCell[][]>(() => {
    return GIEN_CONTROL_DOMAINS.map((domain, dIdx) => {
      const mod = DOMAIN_DEADLINE_MODIFIERS[domain.code] ?? {
        factor: 1.0,
        ownerRole: 'GIEN Domain Watchstander',
        focusArticleNote: 'Standard DORA reporting monitoring.',
      };

      return DORA_REPORTING_DEADLINES.map((deadline, colIdx) => {
        const microJitter = (((dIdx * 3 + colIdx * 7) % 5) - 2) * 0.04;
        const rawHours = Math.max(
          1.2,
          deadline.baselineHoursRemaining * Math.max(0.42, mod.factor + microJitter)
        );
        const hoursRemaining = Number(rawHours.toFixed(1));
        const urgencyTier = classifyUrgency(hoursRemaining);
        const readinessPct = Math.min(
          100,
          Math.max(
            78,
            Math.round(domain.complianceScore - (colIdx === 0 && mod.factor < 0.7 ? 4 : 0))
          )
        );

        return {
          domain,
          deadline,
          hoursRemaining,
          timeRemainingLabel: formatTimeRemaining(hoursRemaining),
          urgencyTier,
          readinessPct,
          ownerRole: mod.ownerRole,
          escalationNote: `${mod.focusArticleNote} Recipient: ${deadline.regulatorRecipient}.`,
        };
      });
    });
  }, []);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return matrix.filter((row) => {
      const dom = row[0].domain;
      const matchesText =
        !q ||
        dom.code.toLowerCase().includes(q) ||
        dom.name.toLowerCase().includes(q) ||
        row.some(
          (cell) =>
            cell.deadline.shortTitle.toLowerCase().includes(q) ||
            cell.deadline.article.toLowerCase().includes(q)
        );
      if (!matchesText) return false;
      if (tierFilter === 'ALL') return true;
      return row.some((cell) => cell.urgencyTier === tierFilter);
    });
  }, [matrix, searchQuery, tierFilter]);

  const tierCounts = useMemo(() => {
    const counts: Record<DeadlineUrgencyTier, number> = {
      IMMINENT: 0,
      NEAR_TERM: 0,
      UPCOMING: 0,
      NOMINAL: 0,
    };
    matrix.flat().forEach((c) => {
      counts[c.urgencyTier] += 1;
    });
    return counts;
  }, [matrix]);

  const activeCell = selectedCell ?? matrix[8][0]; // Default highlight on CD-09 Art. 19(4)(a)

  return (
    <section
      aria-label="DORA Regulatory Reporting Deadline Proximity Heatmap"
      data-testid="dora-regulatory-heatmap"
      className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5 font-mono text-xs"
    >
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <CalendarClock className="w-5 h-5 text-amber-400" />
            <h2 className="text-base font-semibold text-slate-100 uppercase tracking-wide">
              DORA Regulatory Deadline Proximity Heatmap (CD-01 – CD-10)
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
              Reg. (EU) 2022/2554 [REAL STATUTE]
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-700">
              [SIMULATED COUNTDOWNS]
            </span>
          </div>
          <p className="text-slate-400 mt-1">
            Color-codes `[FICTIONAL]` GIEN control domains CD-01 through CD-10 by proximity to DORA-mandated reporting &amp; resilience deadlines (Art. 19 4h/72h/1m incident SLAs, Art. 28 Register of Information, Art. 24–27 TLPT cycles).
          </p>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter CD-01..10 or DORA Art..."
              aria-label="Filter DORA heatmap control domains"
              data-testid="dora-heatmap-search-input"
              className="bg-slate-950 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500 w-56"
            />
          </div>
        </div>
      </div>

      {/* Urgency Tier Interactive Summary & Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950/90 border border-slate-800 rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTierFilter('ALL')}
            className={`px-2.5 py-1 rounded border text-[10px] font-bold transition-colors ${
              tierFilter === 'ALL'
                ? 'bg-cyan-950 text-cyan-200 border-cyan-500'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-600'
            }`}
          >
            ALL ({matrix.flat().length} CELLS)
          </button>
          {(
            ['IMMINENT', 'NEAR_TERM', 'UPCOMING', 'NOMINAL'] as DeadlineUrgencyTier[]
          ).map((tier) => {
            const st = URGENCY_STYLES[tier];
            return (
              <button
                key={tier}
                type="button"
                data-testid={`dora-tier-filter-${tier.toLowerCase()}`}
                onClick={() => setTierFilter(tier)}
                className={`px-2.5 py-1 rounded border text-[10px] font-bold flex items-center gap-1.5 transition-colors ${
                  tierFilter === tier
                    ? st.badgeBg
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-600'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${st.dotColor}`} />
                <span>
                  {st.label}: {tierCounts[tier]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="text-[10px] text-slate-500 flex items-center gap-1.5">
          <Flame className="w-3.5 h-3.5 text-rose-400" />
          <span>Closer deadlines render warmer (Rose &rarr; Amber &rarr; Sky &rarr; Emerald)</span>
        </div>
      </div>

      {/* Heatmap Matrix Grid */}
      <div className="overflow-x-auto bg-slate-950 border border-slate-800 rounded-xl p-4">
        <div className="min-w-[880px] space-y-2">
          {/* Clean 6-col CSS Grid Header & Rows */}
          <div className="grid grid-cols-[240px_repeat(5,minmax(120px,1fr))] gap-2 text-[10px] font-bold uppercase text-slate-400 pb-2 border-b border-slate-800">
            <div>Control Domain (CD-01 – CD-10)</div>
            {DORA_REPORTING_DEADLINES.map((dl) => (
              <div key={dl.id} className="text-center px-1">
                <div className="text-slate-200">{dl.shortTitle}</div>
                <div className="text-[9px] text-slate-500 font-normal mt-0.5">
                  {dl.slaWindowLabel}
                </div>
              </div>
            ))}
          </div>

          {filteredRows.length === 0 ? (
            <div className="py-8 text-center text-slate-400">
              No GIEN control domains match filter &quot;{searchQuery}&quot; / tier `{tierFilter}`.
            </div>
          ) : (
            filteredRows.map((row) => {
              const dom = row[0].domain;
              return (
                <div
                  key={dom.code}
                  data-testid={`dora-heatmap-row-${dom.code}`}
                  className="grid grid-cols-[240px_repeat(5,minmax(120px,1fr))] gap-2 items-stretch"
                >
                  <div className="bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-2 flex flex-col justify-center">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-cyan-300">{dom.code}</span>
                      <span className="text-[10px] text-slate-400">
                        {dom.complianceScore.toFixed(1)}%
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-200 truncate" title={dom.name}>
                      {dom.name}
                    </div>
                  </div>

                  {row.map((cell) => {
                    const st = URGENCY_STYLES[cell.urgencyTier];
                    const isSelected =
                      activeCell.domain.code === cell.domain.code &&
                      activeCell.deadline.id === cell.deadline.id;
                    const dimmed =
                      tierFilter !== 'ALL' && cell.urgencyTier !== tierFilter;

                    return (
                      <button
                        key={`${cell.domain.code}-${cell.deadline.id}`}
                        type="button"
                        data-testid={`dora-cell-${cell.domain.code}-${cell.deadline.id}`}
                        onClick={() => setSelectedCell(cell)}
                        className={`rounded-lg border px-2.5 py-2 text-left transition-all flex flex-col justify-between min-h-[56px] ${
                          st.cellClass
                        } ${isSelected ? 'ring-2 ring-white/80 scale-[1.01]' : ''} ${
                          dimmed ? 'opacity-25' : 'opacity-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-xs">
                            T-{cell.timeRemainingLabel}
                          </span>
                          <span className={`w-2 h-2 rounded-full ${st.dotColor}`} />
                        </div>
                        <div className="flex items-center justify-between gap-1 text-[9px] opacity-90 mt-1">
                          <span>{cell.urgencyTier.replace('_', ' ')}</span>
                          <span>{cell.readinessPct}% rdy</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Selected Cell Deadline Drilldown */}
      <div
        data-testid="dora-heatmap-inspector"
        className="bg-slate-950 border border-slate-800 rounded-xl p-4 grid grid-cols-1 lg:grid-cols-4 gap-4"
      >
        <div className="lg:col-span-2 space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800 font-bold">
              {activeCell.domain.code}
            </span>
            <span className="text-slate-100 font-bold">{activeCell.domain.name}</span>
            <StatusBadge
              status={
                activeCell.urgencyTier === 'IMMINENT'
                  ? 'CRITICAL'
                  : activeCell.urgencyTier === 'NEAR_TERM'
                    ? 'WARNING'
                    : 'VERIFIED'
              }
              text={URGENCY_STYLES[activeCell.urgencyTier].label}
              size="sm"
            />
          </div>
          <div className="text-slate-300 text-[11px]">
            <strong>{activeCell.deadline.article}:</strong> {activeCell.deadline.mandatoryTrigger}
          </div>
          <div className="text-slate-400 text-[11px] flex items-start gap-1.5">
            <Info className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
            <span>{activeCell.escalationNote}</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 space-y-1">
          <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
            <Clock className="w-3 h-3 text-amber-400" /> Proximity to Deadline
          </div>
          <div className="text-lg font-bold text-amber-300">
            T-{activeCell.timeRemainingLabel}
          </div>
          <div className="text-[10px] text-slate-400">
            SLA: {activeCell.deadline.slaWindowLabel}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 space-y-1">
          <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
            {activeCell.readinessPct >= 95 ? (
              <ShieldCheck className="w-3 h-3 text-emerald-400" />
            ) : (
              <AlertTriangle className="w-3 h-3 text-amber-400" />
            )}
            Accountable Owner &amp; Readiness
          </div>
          <div className="text-sm font-bold text-emerald-300">
            {activeCell.readinessPct}% Evidence Ready
          </div>
          <div className="text-[10px] text-slate-400 truncate">
            {activeCell.ownerRole}
          </div>
        </div>
      </div>

      {/* Epistemic Notice */}
      <div className="text-[10px] text-slate-500 flex items-center gap-1.5 pt-1">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
        <span>
          [REAL STATUTE] EU DORA Regulation (EU) 2022/2554 Art. 19 / Art. 24–28 reporting clocks; `[FICTIONAL]` GIEN CD-01..CD-10 taxonomy; countdowns &amp; readiness percentages are `[SIMULATED — PLACEHOLDER VALUES ONLY]`.
        </span>
      </div>
    </section>
  );
};
