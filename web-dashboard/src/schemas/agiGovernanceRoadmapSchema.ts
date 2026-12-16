import Ajv, { ErrorObject } from 'ajv';
import addFormats from 'ajv-formats';

export type RoadmapPhaseId = 'P1' | 'P2' | 'P3' | 'P4';

export type RoadmapTrack =
  | 'Governance Frameworks'
  | 'Technical Containment Architecture'
  | 'ZKP Compliance Integration';

export type RoadmapPillarTag =
  | 'ZKP_COMPLIANCE'
  | 'TEE_TPM_UPGRADE'
  | 'ARCHITECTURE_EVOLUTION'
  | 'GOVERNANCE_TREATY';

export type MilestonePriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export type MilestoneCompletionStatus = 'COMPLETED' | 'IN_PROGRESS' | 'AT_RISK' | 'PLANNED';

export interface RoadmapMilestone {
  id: string;
  phaseId: RoadmapPhaseId;
  yearSpan: '2026–2028' | '2029–2031' | '2032–2034' | '2035';
  targetQuarter: string;
  track: RoadmapTrack;
  pillarTag: RoadmapPillarTag;
  title: string;
  deliverableSummary: string;
  priority: MilestonePriority;
  status: MilestoneCompletionStatus;
  completionPercentage: number;
  owner: string;
  dependencies: string[];
  verificationGate: string;
  lastUpdatedUtc: string;
}

export interface AgiGovernanceRoadmapDocument {
  schemaVersion: string;
  documentId: string;
  programName: string;
  horizon: string;
  lastUpdatedUtc: string;
  milestones: RoadmapMilestone[];
}

export const AGI_GOVERNANCE_ROADMAP_SCHEMA = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'Omni-Sentinel 2026-2035 AGI/ASI Governance Roadmap Schema',
  type: 'object',
  required: ['schemaVersion', 'documentId', 'programName', 'horizon', 'lastUpdatedUtc', 'milestones'],
  additionalProperties: false,
  properties: {
    schemaVersion: { type: 'string', pattern: '^1\\.[0-9]+\\.[0-9]+$' },
    documentId: { type: 'string', minLength: 4 },
    programName: { type: 'string', minLength: 4 },
    horizon: { type: 'string', pattern: '^2026[-–]2035$' },
    lastUpdatedUtc: { type: 'string', format: 'date-time' },
    milestones: {
      type: 'array',
      minItems: 1,
      items: {
        type: 'object',
        required: [
          'id',
          'phaseId',
          'yearSpan',
          'targetQuarter',
          'track',
          'pillarTag',
          'title',
          'deliverableSummary',
          'priority',
          'status',
          'completionPercentage',
          'owner',
          'dependencies',
          'verificationGate',
          'lastUpdatedUtc',
        ],
        additionalProperties: false,
        properties: {
          id: { type: 'string', pattern: '^RM-[0-9]{2}-[A-Z]{2,5}-[0-9]{2}$' },
          phaseId: { type: 'string', enum: ['P1', 'P2', 'P3', 'P4'] },
          yearSpan: { type: 'string', enum: ['2026–2028', '2029–2031', '2032–2034', '2035'] },
          targetQuarter: { type: 'string', pattern: '^20(2[6-9]|3[0-5])-Q[1-4]$' },
          track: {
            type: 'string',
            enum: [
              'Governance Frameworks',
              'Technical Containment Architecture',
              'ZKP Compliance Integration',
            ],
          },
          pillarTag: {
            type: 'string',
            enum: [
              'ZKP_COMPLIANCE',
              'TEE_TPM_UPGRADE',
              'ARCHITECTURE_EVOLUTION',
              'GOVERNANCE_TREATY',
            ],
          },
          title: { type: 'string', minLength: 5 },
          deliverableSummary: { type: 'string', minLength: 10 },
          priority: { type: 'string', enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] },
          status: { type: 'string', enum: ['COMPLETED', 'IN_PROGRESS', 'AT_RISK', 'PLANNED'] },
          completionPercentage: { type: 'integer', minimum: 0, maximum: 100 },
          owner: { type: 'string', minLength: 3 },
          dependencies: {
            type: 'array',
            items: { type: 'string', pattern: '^RM-[0-9]{2}-[A-Z]{2,5}-[0-9]{2}$' },
          },
          verificationGate: { type: 'string', minLength: 8 },
          lastUpdatedUtc: { type: 'string', format: 'date-time' },
        },
      },
    },
  },
};

const ajvInstance = new Ajv({ allErrors: true, verbose: true, strict: false });
addFormats(ajvInstance);
const compiledRoadmapValidator = ajvInstance.compile(AGI_GOVERNANCE_ROADMAP_SCHEMA);

export function validateAgiRoadmapSchema(doc: unknown): {
  valid: boolean;
  errors: ErrorObject[];
} {
  const valid = Boolean(compiledRoadmapValidator(doc));
  return {
    valid,
    errors: compiledRoadmapValidator.errors ? [...compiledRoadmapValidator.errors] : [],
  };
}

export const DEFAULT_AGI_GOVERNANCE_ROADMAP: AgiGovernanceRoadmapDocument = {
  schemaVersion: '1.0.0',
  documentId: 'OMNI-SENTINEL-AGI-ROADMAP-2026-2035',
  programName: 'Omni-Sentinel Enterprise AGI/ASI Governance & Containment Program',
  horizon: '2026–2035',
  lastUpdatedUtc: '2026-12-01T12:00:00Z',
  milestones: [
    // Phase I: 2026–2028
    {
      id: 'RM-26-ZKP-01',
      phaseId: 'P1',
      yearSpan: '2026–2028',
      targetQuarter: '2026-Q4',
      track: 'ZKP Compliance Integration',
      pillarTag: 'ZKP_COMPLIANCE',
      title: 'Groth16/Halo2 Regulatory Compliance Receipts & NIST FIPS 203/204/205 WORM',
      deliverableSummary:
        'Deploy zero-knowledge policy conformance circuits binding EU AI Act / DORA controls to dual-signed ML-DSA-87 AWS S3 Object Lock ledger commits.',
      priority: 'CRITICAL',
      status: 'COMPLETED',
      completionPercentage: 100,
      owner: 'PQC & Cryptographic Assurance WG',
      dependencies: [],
      verificationGate: 'ML-DSA-87 + SLH-DSA anchored every 15m with 100% Ajv OSCAL 1.1.2 verification.',
      lastUpdatedUtc: '2026-12-01T12:00:00Z',
    },
    {
      id: 'RM-26-TEE-01',
      phaseId: 'P1',
      yearSpan: '2026–2028',
      targetQuarter: '2027-Q2',
      track: 'Technical Containment Architecture',
      pillarTag: 'TEE_TPM_UPGRADE',
      title: 'Upgrade TEE/TPM Verification to PCR[10] + Confidential GPU SPDM 1.2 Quotes',
      deliverableSummary:
        'Standardize AMD SEV-SNP, Intel TDX 1.5, H100 CC SPDM, and Kubernetes vTPM 2.0 remote attestation under strict PCR_MATCH=TRUE admission gates.',
      priority: 'CRITICAL',
      status: 'IN_PROGRESS',
      completionPercentage: 88,
      owner: 'Hardware Root-of-Trust Engineering',
      dependencies: ['RM-26-ZKP-01'],
      verificationGate: '100% PCR_MATCH=TRUE across 7 enclave tiers; <=2ms mean quote verification latency.',
      lastUpdatedUtc: '2026-12-01T12:00:00Z',
    },
    {
      id: 'RM-26-CONT-01',
      phaseId: 'P1',
      yearSpan: '2026–2028',
      targetQuarter: '2027-Q4',
      track: 'Technical Containment Architecture',
      pillarTag: 'ARCHITECTURE_EVOLUTION',
      title: '50ms SCRAM Kill-Switch Mesh & Fail-Closed OPA/Envoy Isolation',
      deliverableSummary:
        'Evolve sovereign cluster control planes with hardware cgroup freeze interlocks and automated webhook escalation on G-SRI / PCR violations.',
      priority: 'CRITICAL',
      status: 'IN_PROGRESS',
      completionPercentage: 85,
      owner: 'Containment & Runtime Safety SRE',
      dependencies: ['RM-26-TEE-01'],
      verificationGate: '48ms SCRAM freeze verified under SDT Drill-047 with zero lateral exfiltration.',
      lastUpdatedUtc: '2026-12-01T12:00:00Z',
    },
    {
      id: 'RM-26-GOV-01',
      phaseId: 'P1',
      yearSpan: '2026–2028',
      targetQuarter: '2028-Q1',
      track: 'Governance Frameworks',
      pillarTag: 'GOVERNANCE_TREATY',
      title: 'EU AI Act, DORA & OSCAL 1.1.2 Continuous Supervisory Crosswalk',
      deliverableSummary:
        'Automate EUR-Lex compliance milestones, DORA Art. 19 <4h incident SLA tracking, and continuous OSCAL SSP validation.',
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      completionPercentage: 92,
      owner: 'Regulatory Governance Architecture',
      dependencies: ['RM-26-ZKP-01'],
      verificationGate: '100% OSCAL Ajv schema pass and automated regulator dossier export.',
      lastUpdatedUtc: '2026-12-01T12:00:00Z',
    },

    // Phase II: 2029–2031
    {
      id: 'RM-29-ZKP-02',
      phaseId: 'P2',
      yearSpan: '2029–2031',
      targetQuarter: '2029-Q3',
      track: 'ZKP Compliance Integration',
      pillarTag: 'ZKP_COMPLIANCE',
      title: 'Post-Quantum STARK-FRI Recursive Regulatory Compliance Proofs (vkFMv3)',
      deliverableSummary:
        'Refine ZKP regulatory compliance using transparent Plonky3 STARK-FRI recursion, removing trusted setups for frontier multi-cluster inference audits.',
      priority: 'CRITICAL',
      status: 'IN_PROGRESS',
      completionPercentage: 60,
      owner: 'zkML Systems & Formal Provers Team',
      dependencies: ['RM-26-ZKP-01'],
      verificationGate: '<1ms recursive verification per 1,024 inference steps with NIST PQC soundness.',
      lastUpdatedUtc: '2026-12-01T12:00:00Z',
    },
    {
      id: 'RM-29-TEE-02',
      phaseId: 'P2',
      yearSpan: '2029–2031',
      targetQuarter: '2030-Q2',
      track: 'Technical Containment Architecture',
      pillarTag: 'TEE_TPM_UPGRADE',
      title: 'Threshold ML-KEM-1024 Bound TEE/TPM Protocol v3 & Side-Channel Guard',
      deliverableSummary:
        'Upgrade TEE/TPM attestation protocols to bind monotonic hardware nonces with ML-KEM-1024 quorum unsealing and continuous microarchitectural jitter auditing.',
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      completionPercentage: 45,
      owner: 'Silicon Security & Attestation Lab',
      dependencies: ['RM-26-TEE-01'],
      verificationGate: 'Zero replayable TPM quotes across distributed multi-cloud frontier pods.',
      lastUpdatedUtc: '2026-12-01T12:00:00Z',
    },
    {
      id: 'RM-29-CONT-02',
      phaseId: 'P2',
      yearSpan: '2029–2031',
      targetQuarter: '2031-Q1',
      track: 'Technical Containment Architecture',
      pillarTag: 'ARCHITECTURE_EVOLUTION',
      title: 'Recursive Multi-Agent Sandboxing & Capability-Control Parity (CGR-I >= 1.25)',
      deliverableSummary:
        'Harden long-horizon architecture with dynamic FLOP rationing, semantic egress firewalls, and strict EAIP delegation depth isolation.',
      priority: 'CRITICAL',
      status: 'AT_RISK',
      completionPercentage: 35,
      owner: 'Agentic Containment Taskforce',
      dependencies: ['RM-26-CONT-01', 'RM-29-TEE-02'],
      verificationGate: 'Zero uncontained tool escalation across 100k adversarial Monte Carlo simulations.',
      lastUpdatedUtc: '2026-12-01T12:00:00Z',
    },
    {
      id: 'RM-29-GOV-02',
      phaseId: 'P2',
      yearSpan: '2029–2031',
      targetQuarter: '2031-Q4',
      track: 'Governance Frameworks',
      pillarTag: 'GOVERNANCE_TREATY',
      title: 'Sovereign Supervisory College & 5-of-7 Quorum Treaty Protocol (SGR-028)',
      deliverableSummary:
        'Operationalize federated 5-of-7 regulator quorum signatures for threshold updates and synchronized frontier compute emergency halts.',
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      completionPercentage: 48,
      owner: 'International Supervisory Liaison',
      dependencies: ['RM-26-GOV-01'],
      verificationGate: 'Multi-jurisdiction FSB/ECB/EU AI Office quorum signature rehearsal passed.',
      lastUpdatedUtc: '2026-12-01T12:00:00Z',
    },

    // Phase III: 2032–2034
    {
      id: 'RM-32-ZKP-03',
      phaseId: 'P3',
      yearSpan: '2032–2034',
      targetQuarter: '2032-Q4',
      track: 'ZKP Compliance Integration',
      pillarTag: 'ZKP_COMPLIANCE',
      title: 'End-to-End Zero-Knowledge Training Lineage & Streaming Audit Proofs',
      deliverableSummary:
        'Provide continuous confidential ZKP proofs binding dataset curation, constitutional RLHF rewards, and production weight digests for external regulators.',
      priority: 'HIGH',
      status: 'PLANNED',
      completionPercentage: 25,
      owner: 'zkML Governance Provenance Group',
      dependencies: ['RM-29-ZKP-02'],
      verificationGate: '100% reproducible training-to-inference ZKP compliance attestation chain.',
      lastUpdatedUtc: '2026-12-01T12:00:00Z',
    },
    {
      id: 'RM-32-TEE-03',
      phaseId: 'P3',
      yearSpan: '2032–2034',
      targetQuarter: '2033-Q2',
      track: 'Technical Containment Architecture',
      pillarTag: 'TEE_TPM_UPGRADE',
      title: 'Autonomous Hardware Root-of-Trust & Optical Enclave Mesh Attestation',
      deliverableSummary:
        'Upgrade verification protocols to hardware-enforced confidential optical interconnects with zero-trust deterministic attestation across clustered ASI accelerators.',
      priority: 'CRITICAL',
      status: 'PLANNED',
      completionPercentage: 18,
      owner: 'Confidential Compute Architecture',
      dependencies: ['RM-29-TEE-02'],
      verificationGate: '100% attested HBM/NVLink enclave boundaries with <0.5ms mutual attestation overhead.',
      lastUpdatedUtc: '2026-12-01T12:00:00Z',
    },
    {
      id: 'RM-32-CONT-03',
      phaseId: 'P3',
      yearSpan: '2032–2034',
      targetQuarter: '2034-Q1',
      track: 'Technical Containment Architecture',
      pillarTag: 'ARCHITECTURE_EVOLUTION',
      title: 'Air-Gapped Frontier Compute Vaults & Recursive Self-Improvement Locks',
      deliverableSummary:
        'Evolve infrastructure topology to physical air-gapped compute vaults with hardware interlocks halting unverified weight-modification trajectories.',
      priority: 'CRITICAL',
      status: 'PLANNED',
      completionPercentage: 20,
      owner: 'Long-Horizon Containment Directorate',
      dependencies: ['RM-29-CONT-02', 'RM-32-TEE-03'],
      verificationGate: 'p(doom)_kernel <= 1.0e-6 sustained across Tier-4 frontier safety evaluations.',
      lastUpdatedUtc: '2026-12-01T12:00:00Z',
    },
    {
      id: 'RM-32-GOV-03',
      phaseId: 'P3',
      yearSpan: '2032–2034',
      targetQuarter: '2034-Q4',
      track: 'Governance Frameworks',
      pillarTag: 'GOVERNANCE_TREATY',
      title: 'CFE-1.0 Constitutional Embedding & Automated Regulatory Sunset Gates',
      deliverableSummary:
        'Encode formal TLA+/Apalache treaty invariants directly into sovereign registry smart-gates with automated model sunsetting on drift.',
      priority: 'MEDIUM',
      status: 'PLANNED',
      completionPercentage: 15,
      owner: 'Formal Constitutional Verification',
      dependencies: ['RM-29-GOV-02'],
      verificationGate: 'Apalache/TLC formal proof verified across 28/28 CFE-1.0 constitutional invariants.',
      lastUpdatedUtc: '2026-12-01T12:00:00Z',
    },

    // Phase IV: 2035
    {
      id: 'RM-35-ZKP-04',
      phaseId: 'P4',
      yearSpan: '2035',
      targetQuarter: '2035-Q2',
      track: 'ZKP Compliance Integration',
      pillarTag: 'ZKP_COMPLIANCE',
      title: 'Real-Time Cryptographic Proof-of-Alignment at Planetary Scale',
      deliverableSummary:
        'Attach unforgeable post-quantum ZKP compliance certificates to every autonomous frontier inference with sub-millisecond verification.',
      priority: 'CRITICAL',
      status: 'PLANNED',
      completionPercentage: 12,
      owner: 'Global ZKP Assurance Consortium',
      dependencies: ['RM-32-ZKP-03'],
      verificationGate: '100% inference proof coverage at <= 0.5ms latency overhead.',
      lastUpdatedUtc: '2026-12-01T12:00:00Z',
    },
    {
      id: 'RM-35-CONT-04',
      phaseId: 'P4',
      yearSpan: '2035',
      targetQuarter: '2035-Q3',
      track: 'Technical Containment Architecture',
      pillarTag: 'ARCHITECTURE_EVOLUTION',
      title: 'Silicon-Verified Constitutional Kernel & Zero-Drift Containment Mesh',
      deliverableSummary:
        'Converge long-term containment infrastructure and TEE/TPM hardware roots into self-verifying constitutional compute substrates.',
      priority: 'CRITICAL',
      status: 'PLANNED',
      completionPercentage: 10,
      owner: 'Omni-Sentinel Core Architecture Board',
      dependencies: ['RM-32-CONT-03', 'RM-32-TEE-03'],
      verificationGate: 'Delta_drift = 0.000 continuous; C-SRI >= 0.9999.',
      lastUpdatedUtc: '2026-12-01T12:00:00Z',
    },
    {
      id: 'RM-35-GOV-04',
      phaseId: 'P4',
      yearSpan: '2035',
      targetQuarter: '2035-Q4',
      track: 'Governance Frameworks',
      pillarTag: 'GOVERNANCE_TREATY',
      title: 'Perpetual Verifiable AI Governance Standard & Cross-Treaty Equilibrium',
      deliverableSummary:
        'Achieve automated cross-treaty regulatory parity (Delta_OSCAL = 0.000) backed by WORM archival finality.',
      priority: 'HIGH',
      status: 'PLANNED',
      completionPercentage: 10,
      owner: 'Treaty Finality & Supervisory Council',
      dependencies: ['RM-32-GOV-03', 'RM-35-ZKP-04'],
      verificationGate: 'Continuous Delta_OSCAL = 0.000 across all sovereign supervisory nodes.',
      lastUpdatedUtc: '2026-12-01T12:00:00Z',
    },
  ],
};
