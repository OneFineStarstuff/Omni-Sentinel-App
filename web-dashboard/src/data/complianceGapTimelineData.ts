export type GapSeverity = 'VERIFIED' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface ObligationColumn {
  id: string;
  framework: 'EU AI Act' | 'DORA';
  shortLabel: string;
  fullTitle: string;
}

export interface HeatmapGapCell {
  domainCode: string;
  domainName: string;
  obligationId: string;
  severity: GapSeverity;
  coveragePct: number;
  gapSummary: string;
  remediationOwner: string;
}

export interface DeadlineChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface RegulatoryDeadline {
  id: string;
  framework: 'EU AI ACT' | 'DORA';
  dateIso: string;
  displayDate: string;
  projectedCompletionDate: string;
  actualCompletionDate: string | null;
  phaseTitle: string;
  legalRef: string;
  requirements: string;
  owner: string;
  defaultStatus: 'ENFORCED_COMPLETE' | 'IN_FORCE_REMEDIATING' | 'UPCOMING';
  initialProgressPct: number;
  checklist: DeadlineChecklistItem[];
}

export const REFERENCE_DATE_ISO = '2026-11-26';

export const HEATMAP_OBLIGATIONS: ObligationColumn[] = [
  { id: 'AIA-ART9', framework: 'EU AI Act', shortLabel: 'AIA Art.9', fullTitle: 'EU AI Act Art. 9 — Risk Management System' },
  { id: 'AIA-ART10', framework: 'EU AI Act', shortLabel: 'AIA Art.10', fullTitle: 'EU AI Act Art. 10 — Data & Data Governance' },
  { id: 'AIA-ANNEX4', framework: 'EU AI Act', shortLabel: 'AIA Annex IV', fullTitle: 'EU AI Act Art. 11 & Annex IV — Technical Docs' },
  { id: 'AIA-ART12', framework: 'EU AI Act', shortLabel: 'AIA Art.12', fullTitle: 'EU AI Act Art. 12 — Automatic Event Logging' },
  { id: 'AIA-ART14', framework: 'EU AI Act', shortLabel: 'AIA Art.14', fullTitle: 'EU AI Act Art. 14 — Human Oversight & SCRAM' },
  { id: 'AIA-ART15', framework: 'EU AI Act', shortLabel: 'AIA Art.15', fullTitle: 'EU AI Act Art. 15 — Robustness & Cybersecurity' },
  { id: 'AIA-ART17', framework: 'EU AI Act', shortLabel: 'AIA Art.17', fullTitle: 'EU AI Act Art. 17 — Quality Management System' },
  { id: 'DORA-ICT', framework: 'DORA', shortLabel: 'DORA 5-16', fullTitle: 'DORA Arts. 5–16 — ICT Risk Framework' },
  { id: 'DORA-INC', framework: 'DORA', shortLabel: 'DORA 17-23', fullTitle: 'DORA Arts. 17–23 — Major Incident Reporting' },
  { id: 'DORA-TLPT', framework: 'DORA', shortLabel: 'DORA 24-27', fullTitle: 'DORA Arts. 24–27 — Resilience & TLPT Testing' },
  { id: 'DORA-TPRM', framework: 'DORA', shortLabel: 'DORA 28-44', fullTitle: 'DORA Arts. 28–44 — ICT Third-Party & RoI' },
];

export const HEATMAP_GIEN_DOMAINS: { code: string; name: string }[] = [
  { code: 'CD-01', name: 'Constitutional Invariants' },
  { code: 'CD-02', name: 'AI Model & Drift Control' },
  { code: 'CD-03', name: 'PQC Merkle-DAG Ledger' },
  { code: 'CD-04', name: 'Zero-Trust RTEE/TEE' },
  { code: 'CD-05', name: 'Systemic Risk Telemetry' },
  { code: 'CD-06', name: 'OSCAL & Rego Matrix' },
  { code: 'CD-07', name: 'Autonomous Agent Containment' },
  { code: 'CD-08', name: 'Supervisory Digital Twin' },
  { code: 'CD-09', name: 'Incident & ZTAI-02 Patching' },
  { code: 'CD-10', name: 'Long-Horizon & Treaty Gov' },
];

export function buildGapMatrixCells(): HeatmapGapCell[] {
  const cells: HeatmapGapCell[] = [];
  for (const dom of HEATMAP_GIEN_DOMAINS) {
    for (const ob of HEATMAP_OBLIGATIONS) {
      let severity: GapSeverity = 'VERIFIED';
      let coveragePct = 98;
      let gapSummary = 'Automated OPA-Rego & OSCAL 1.1.2 evidence verified in CI.';
      let remediationOwner = 'Governance Automation Lead';

      if (dom.code === 'CD-03' && (ob.id === 'AIA-ART12' || ob.id === 'DORA-ICT')) {
        severity = 'CRITICAL';
        coveragePct = 68;
        gapSummary =
          'pqc_worm_logger_monitor.py flagged overdue S3 Object Lock batch commit (>30m SLA); 15m cluster CronJob required.';
        remediationOwner = 'Platform Reliability Lead';
      } else if (dom.code === 'CD-04' && (ob.id === 'AIA-ART15' || ob.id === 'DORA-ICT')) {
        severity = 'CRITICAL';
        coveragePct = 74;
        gapSummary =
          'Region-4 vTPM attestation plane reported 503 DEGRADED (148ms) during 13% edge GIEN-ZTAI-02 cutover.';
        remediationOwner = 'Principal Cryptography Architect';
      } else if (dom.code === 'CD-09' && (ob.id === 'AIA-ART15' || ob.id === 'DORA-TPRM')) {
        severity = 'HIGH';
        coveragePct = 81;
        gapSummary =
          'GIEN-ZTAI-02 constant-time liboqs remediation at 87% fleet coverage; final 13% edge nodes unpatched.';
        remediationOwner = 'Principal Cryptography Architect';
      } else if (dom.code === 'CD-06' && (ob.id === 'AIA-ANNEX4' || ob.id === 'AIA-ART17')) {
        severity = 'HIGH';
        coveragePct = 84;
        gapSummary =
          '6 of 472 OSCAL SSP control statements require automated Annex IV §2(d) delta synthesis on protected main.';
        remediationOwner = 'Head of DevSecOps';
      } else if (dom.code === 'CD-07' && (ob.id === 'AIA-ART14' || ob.id === 'AIA-ART10')) {
        severity = 'HIGH';
        coveragePct = 85;
        gapSummary =
          'RAG corpus hash lineage & steganographic logit channel scrubber require blocking PR gate attachment.';
        remediationOwner = 'Chief AI Governance Officer';
      } else if (dom.code === 'CD-02' && (ob.id === 'AIA-ART9' || ob.id === 'DORA-TLPT')) {
        severity = 'MEDIUM';
        coveragePct = 91;
        gapSummary =
          'Cosine embedding drift gate shows elevated variance (0.038) on multi-jurisdictional derivative prompts.';
        remediationOwner = 'Chief Risk Officer';
      } else if (dom.code === 'CD-08' && ob.id === 'DORA-TLPT') {
        severity = 'LOW';
        coveragePct = 95;
        gapSummary =
          'SDT Panels 13–15 complete internally; external TIBER-EU independent assessor countersignature scheduled.';
        remediationOwner = 'Red-Team TLPT Lead';
      }

      cells.push({
        domainCode: dom.code,
        domainName: dom.name,
        obligationId: ob.id,
        severity,
        coveragePct,
        gapSummary,
        remediationOwner,
      });
    }
  }
  return cells;
}

export const INITIAL_REGULATORY_DEADLINES: RegulatoryDeadline[] = [
  {
    id: 'DORA-2025-01',
    framework: 'DORA',
    dateIso: '2025-01-17',
    displayDate: '17 Jan 2025',
    projectedCompletionDate: '2025-01-10',
    actualCompletionDate: '2025-02-04',
    phaseTitle: 'DORA Full Application & RTS/ITS Cutover',
    legalRef: 'Reg. (EU) 2022/2554 Art. 64; RTS 2024/1772, 2024/1774; ITS 2024/2956',
    requirements:
      'Mandatory ICT risk management (Arts. 5–16), major ICT incident reporting, Register of Information (RoI), and digital operational resilience testing.',
    owner: 'Platform Reliability Lead',
    defaultStatus: 'IN_FORCE_REMEDIATING',
    initialProgressPct: 67,
    checklist: [
      { id: 'd1', label: 'Documented ICT Risk Management Framework (RTS 2024/1774)', done: true },
      { id: 'd2', label: 'Automated S3 Object Lock WORM 15m CronJob SLA (<30m)', done: false },
      { id: 'd3', label: 'Register of Information (ITS 2024/2956) Export Verified', done: true },
    ],
  },
  {
    id: 'AIA-2025-02',
    framework: 'EU AI ACT',
    dateIso: '2025-02-02',
    displayDate: '2 Feb 2025',
    projectedCompletionDate: '2025-01-25',
    actualCompletionDate: '2025-01-21',
    phaseTitle: 'Prohibited AI Practices & AI Literacy Obligations',
    legalRef: 'Reg. (EU) 2024/1689 Art. 4 & Art. 5',
    requirements:
      'Ban on unacceptable-risk AI practices (social scoring, subliminal manipulation, untargeted scraping) and mandatory AI literacy for staff.',
    owner: 'Chief AI Governance Officer',
    defaultStatus: 'ENFORCED_COMPLETE',
    initialProgressPct: 100,
    checklist: [
      { id: 'a1', label: 'OPA-Rego Art. 5 Prohibition Guardrails Deployed', done: true },
      { id: 'a2', label: 'AIActClassificationTag Prohibited-Tier Blocker Active', done: true },
    ],
  },
  {
    id: 'AIA-2025-08',
    framework: 'EU AI ACT',
    dateIso: '2025-08-02',
    displayDate: '2 Aug 2025',
    projectedCompletionDate: '2025-07-20',
    actualCompletionDate: '2025-07-28',
    phaseTitle: 'GPAI Models & Governance Provisions Effective',
    legalRef: 'Reg. (EU) 2024/1689 Chapter V (Arts. 51–56) & Art. 99 Penalties',
    requirements:
      'General-Purpose AI transparency documentation, copyright compliance, and systemic-risk model evaluations (>= 10^25 FLOPs).',
    owner: 'Head of DevSecOps',
    defaultStatus: 'ENFORCED_COMPLETE',
    initialProgressPct: 100,
    checklist: [
      { id: 'a3', label: 'SDT Panels 13–15 Adversarial Red-Team Battery Active', done: true },
      { id: 'a4', label: 'RAGDataAudit Copyright & Provenance Manifest Sealed', done: true },
    ],
  },
  {
    id: 'AIA-2026-08',
    framework: 'EU AI ACT',
    dateIso: '2026-08-02',
    displayDate: '2 Aug 2026',
    projectedCompletionDate: '2026-07-15',
    actualCompletionDate: null,
    phaseTitle: 'High-Risk AI Core Rules (Annex III, Arts. 9–17, Annex IV)',
    legalRef: 'Reg. (EU) 2024/1689 Art. 113(2) & Chapter III',
    requirements:
      'Full enforcement of Risk Management (Art. 9), Data Governance (Art. 10), Technical Docs (Art. 11/Annex IV), Logging (Art. 12), Oversight (Art. 14), and QMS (Art. 17).',
    owner: 'Principal Cryptography Architect',
    defaultStatus: 'IN_FORCE_REMEDIATING',
    initialProgressPct: 33,
    checklist: [
      { id: 'a5', label: 'CITrustBackbone Art. 17 QMS Gate Matrix Operational', done: true },
      { id: 'a6', label: 'Automated Annex IV §2(d) Deltas for Final 6/472 SSP Controls', done: false },
      { id: 'a7', label: 'Region-4 Edge GIEN-ZTAI-02 Rollout 100% Patched', done: false },
    ],
  },
  {
    id: 'DORA-2027-01',
    framework: 'DORA',
    dateIso: '2027-01-17',
    displayDate: '17 Jan 2027',
    projectedCompletionDate: '2026-12-15',
    actualCompletionDate: null,
    phaseTitle: 'DORA First Triennial TLPT & RoI Supervisory Cycle',
    legalRef: 'Reg. (EU) 2022/2554 Art. 26(1) (3-Year TIBER-EU TLPT)',
    requirements:
      'Completion of independent Threat-Led Penetration Testing (TLPT) attestations across significant financial AI execution stacks.',
    owner: 'Red-Team TLPT Lead',
    defaultStatus: 'UPCOMING',
    initialProgressPct: 50,
    checklist: [
      { id: 'd4', label: 'SDT Panel 14 Sub-50ms SCRAM Hardware Freeze Certified', done: true },
      { id: 'd5', label: 'External TIBER-EU Red-Team Attestation Sign-off', done: false },
    ],
  },
  {
    id: 'AIA-2027-08',
    framework: 'EU AI ACT',
    dateIso: '2027-08-02',
    displayDate: '2 Aug 2027',
    projectedCompletionDate: '2027-06-30',
    actualCompletionDate: null,
    phaseTitle: 'Annex I Embedded Regulated-Product AI & Legacy GPAI Cutover',
    legalRef: 'Reg. (EU) 2024/1689 Art. 6(1), Annex I & Art. 111(3)',
    requirements:
      'Conformity assessment applicability for AI safety components embedded in Union harmonized product legislation and pre-2025 GPAI legacy models.',
    owner: 'Chief Risk Officer',
    defaultStatus: 'UPCOMING',
    initialProgressPct: 50,
    checklist: [
      { id: 'a8', label: 'Hardware RTEE/TPM Conformity & Notified Body Dossier', done: true },
      { id: 'a9', label: 'Legacy Pre-2025 Model Weights vkFMv3 Recertification', done: false },
    ],
  },
];

export interface CompletionVariance {
  deltaDays: number;
  varianceLabel: string;
  status: 'COMPLETED_AHEAD' | 'COMPLETED_ON_TIME' | 'COMPLETED_LATE' | 'SLIPPED_ACTIVE' | 'ON_TRACK';
}

export function computeCompletionVariance(
  deadline: RegulatoryDeadline,
  referenceDateIso: string = REFERENCE_DATE_ISO
): CompletionVariance {
  const projectedMs = new Date(`${deadline.projectedCompletionDate}T00:00:00Z`).getTime();
  const isComplete = deadline.initialProgressPct === 100 || deadline.actualCompletionDate !== null;

  if (deadline.actualCompletionDate) {
    const actualMs = new Date(`${deadline.actualCompletionDate}T00:00:00Z`).getTime();
    const deltaDays = Math.round((actualMs - projectedMs) / (1000 * 60 * 60 * 24));
    if (deltaDays < 0) {
      return {
        deltaDays,
        varianceLabel: `${deltaDays}d (Ahead)`,
        status: 'COMPLETED_AHEAD',
      };
    }
    if (deltaDays === 0) {
      return {
        deltaDays: 0,
        varianceLabel: '0d (On Target)',
        status: 'COMPLETED_ON_TIME',
      };
    }
    return {
      deltaDays,
      varianceLabel: `+${deltaDays}d (Late)`,
      status: 'COMPLETED_LATE',
    };
  }

  const refMs = new Date(`${referenceDateIso}T00:00:00Z`).getTime();
  const deltaDays = Math.round((refMs - projectedMs) / (1000 * 60 * 60 * 24));
  if (deltaDays > 0 && !isComplete) {
    return {
      deltaDays,
      varianceLabel: `+${deltaDays}d Overdue`,
      status: 'SLIPPED_ACTIVE',
    };
  }
  return {
    deltaDays,
    varianceLabel: `${deltaDays}d vs Target`,
    status: 'ON_TRACK',
  };
}
