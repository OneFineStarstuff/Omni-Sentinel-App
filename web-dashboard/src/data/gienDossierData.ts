export interface RiskIndexDefinition {
  id: string;
  symbol: string;
  name: string;
  value: number;
  threshold: number;
  unit?: string;
  status: 'NOMINAL' | 'ELEVATED' | 'CRITICAL' | 'SAFEGUARD';
  sparkline: number[];
  methodology: string;
  contributingFactors: string[];
  remediationTriggers: string[];
  regulatoryMappings: string[];
}

export interface SupervisoryAgentRecord {
  agentId: string;
  role: string;
  driftScore: number;
  containmentStatus: 'NOMINAL' | 'ELEVATED' | 'SAFEGUARD' | 'CRITICAL';
  lastAttestationUtc: string;
  interventions24h: number;
}

export interface ControlDomainSpec {
  id: string;
  code: string;
  name: string;
  complianceScore: number;
  activeControls: number;
  openFindings: number;
  status: 'NOMINAL' | 'ELEVATED' | 'CRITICAL' | 'VERIFIED';
  description: string;
  oscalControlId: string;
  subControls: { id: string; title: string; status: 'COMPLIANT' | 'PARTIAL' | 'NON_COMPLIANT' }[];
}

export type ComplianceCellState =
  | 'COMPLIANT'
  | 'PARTIAL'
  | 'NON_COMPLIANT'
  | 'NOT_APPLICABLE'
  | 'PENDING';

export interface RegulatoryFrameworkSpec {
  id: string;
  shortName: string;
  fullName: string;
  articles: string;
  isCritical: boolean;
  isTreatyGrade: boolean;
  overallScore: number;
  gapCount: number;
}

export interface ConstitutionalInvariantSpec {
  id: string;
  name: string;
  statement: string;
  tlaSpecRef: string;
  tlaSnippet: string;
  proofAssistant: 'Apalache v0.45' | 'TLC Model Checker v2.18';
  proofStatus: 'PROVED' | 'UNPROVED' | 'COUNTEREXAMPLE FOUND';
  status: 'VERIFIED' | 'UNVERIFIED' | 'VIOLATED';
  lastVerifiedUtc: string;
  proofHash: string;
  epochs: ('2026–2035' | '2035–2100+' | 'Post-Ω-GAR')[];
  frameworks: string[];
}

export interface InfinityPillarSpec {
  id: string;
  roman: string;
  name: string;
  description: string;
  readinessScore: number;
  prerequisites: string[];
  status: 'DORMANT' | 'INITIALIZING' | 'ACTIVE' | 'SEALED';
}

export interface LongHorizonPhaseSpec {
  phase: string;
  epoch: string;
  title: string;
  objectives: string[];
  activeInvariants: string[];
  treaties: string[];
  pillarStatus: string;
}

export interface CorpusManifestItem {
  artefactId: string;
  type: string;
  phase: string;
  timestampUtc: string;
  merkleHash: string;
  pqcSignature: string;
  status: 'VERIFIED' | 'SEALED' | 'NOMINAL';
}

export const GIEN_RISK_INDICES: RiskIndexDefinition[] = [
  {
    id: 'S_sys',
    symbol: 'S_sys',
    name: 'Systemic Risk Score',
    value: 0.284,
    threshold: 0.35,
    status: 'NOMINAL',
    sparkline: [0.31, 0.30, 0.29, 0.32, 0.30, 0.29, 0.28, 0.284],
    methodology: 'Spectral radius of cross-domain contagion adjacency matrix weighted by RTEE telemetry covariance.',
    contributingFactors: ['Sub-agent recursive delegation depth (EAIP v2.4)', 'Cross-border settlement latency in G-SIFI liquidity pools'],
    remediationTriggers: ['Auto-engage ELEVATED compute governance if S_sys ≥ 0.35', 'Trip hardware kill-switch quorum if S_sys ≥ 0.85'],
    regulatoryMappings: ['Basel III/IV Pillar 2', 'EU AI Act Art. 51', 'DORA Art. 18', 'Protocol SGR-028'],
  },
  {
    id: 'G-SRI',
    symbol: 'G-SRI',
    name: 'Global Systemic Risk Index',
    value: 0.312,
    threshold: 0.40,
    status: 'NOMINAL',
    sparkline: [0.34, 0.33, 0.35, 0.33, 0.32, 0.31, 0.315, 0.312],
    methodology: 'Multi-sovereign weighted composite of financial, cognitive, and infrastructure dependencies across 48 jurisdictions.',
    contributingFactors: ['Cross-cloud vector store synchronization jitter', 'Derivative clearing model variance'],
    remediationTriggers: ['Supervisory College notification at G-SRI ≥ 0.40', 'Cross-jurisdictional circuit-breaker at G-SRI ≥ 0.65'],
    regulatoryMappings: ['FSB/Basel IV', 'Fed SR 11-7', 'MAS FEAT', 'ICGC/GASO Accords'],
  },
  {
    id: 'C-SRI',
    symbol: 'C-SRI',
    name: 'Contagion Systemic Risk Index',
    value: 0.218,
    threshold: 0.30,
    status: 'NOMINAL',
    sparkline: [0.25, 0.24, 0.23, 0.26, 0.23, 0.22, 0.22, 0.218],
    methodology: 'Graph percolation probability across inter-institution AI inference pipelines and shared foundation model weights.',
    contributingFactors: ['Shared foundation model API concentration', 'HNSW shard partition failovers'],
    remediationTriggers: ['Isolate cross-cluster RPC bridges when C-SRI ≥ 0.30'],
    regulatoryMappings: ['DORA Art. 28 (Third-Party Concentration)', 'Fed SR 26-2', 'NIS2 Art. 21'],
  },
  {
    id: 'CGR-I',
    symbol: 'CGR-I',
    name: 'Constitutional Governance Risk Index',
    value: 0.142,
    threshold: 0.25,
    status: 'NOMINAL',
    sparkline: [0.16, 0.15, 0.15, 0.148, 0.145, 0.144, 0.143, 0.142],
    methodology: 'Formal TLA+ invariant temporal slack metric across CI-001 through CI-024.',
    contributingFactors: ['Quorum signing latency across Geneva and Tokyo nodes'],
    remediationTriggers: ['Freeze policy amendments if CGR-I ≥ 0.25'],
    regulatoryMappings: ['CFE-1.0 Constitutional Framework', 'ISO/IEC 42001 Clause 5', 'NIST AI RMF GOVERN'],
  },
  {
    id: 'CCR-I',
    symbol: 'CCR-I',
    name: 'Cross-Chain Coherence Risk Index',
    value: 0.119,
    threshold: 0.20,
    status: 'NOMINAL',
    sparkline: [0.14, 0.13, 0.135, 0.128, 0.124, 0.121, 0.120, 0.119],
    methodology: 'Merkle-DAG state root divergence across sovereign WORM ledger replicas.',
    contributingFactors: ['S3 Object Lock cross-region replication window (1.4s)'],
    remediationTriggers: ['Force state-root reconciliation quorum at CCR-I ≥ 0.20'],
    regulatoryMappings: ['SEC Rule 17a-4', 'DORA Art. 12', 'Protocol SGR-028'],
  },
  {
    id: 'G-SRI-VII',
    symbol: 'G-SRI-VII',
    name: 'Phase VII Galactic SRI',
    value: 0.365,
    threshold: 0.50,
    status: 'NOMINAL',
    sparkline: [0.39, 0.38, 0.375, 0.38, 0.37, 0.368, 0.366, 0.365],
    methodology: 'Long-horizon light-cone consensus latency and relativistic state reconciliation risk index.',
    contributingFactors: ['Deep-space beacon relay simulation jitter', 'Asynchronous quorum finality windows'],
    remediationTriggers: ['Engage Eternal Corpus redundant beacon channels at G-SRI-VII ≥ 0.50'],
    regulatoryMappings: ['Interstellar AI Governance Accord', 'Galactic Treaty Framework'],
  },
  {
    id: 'A-SRI',
    symbol: 'A-SRI',
    name: 'Autonomous Agent SRI',
    value: 0.388,
    threshold: 0.45,
    status: 'ELEVATED',
    sparkline: [0.32, 0.34, 0.35, 0.37, 0.38, 0.39, 0.385, 0.388],
    methodology: 'Composite of StaR-MoE routing entropy, sub-agent tool-invocation velocity, and goal-preservation divergence.',
    contributingFactors: ['GIEN-ZTAI-02 nonce replay remediation window', 'Elevated StaR-MoE expert #14 routing specialization'],
    remediationTriggers: ['Throttle autonomous delegation depth to L=2 at A-SRI ≥ 0.40', 'Mandatory human-in-the-loop gate at A-SRI ≥ 0.45'],
    regulatoryMappings: ['EU AI Act Art. 14 (Human Oversight)', 'NIST AI 600-1', 'CFE-1.0 CI-003'],
  },
  {
    id: 'P-SRI',
    symbol: 'P-SRI',
    name: 'Post-Quantum SRI',
    value: 0.084,
    threshold: 0.15,
    status: 'NOMINAL',
    sparkline: [0.11, 0.105, 0.098, 0.094, 0.090, 0.088, 0.085, 0.084],
    methodology: 'Cryptographic exposure index measuring residual non-PQC endpoints weighted by Shor/Grover threat horizon.',
    contributingFactors: ['Legacy Falcon-512 standby key rotation in progress'],
    remediationTriggers: ['Immediate ML-DSA-65 / ML-KEM-1024 forced rotation if P-SRI ≥ 0.15'],
    regulatoryMappings: ['NIST FIPS 203/204/205', 'NIS2 Art. 21(2)(h)', 'SEC Rule 17a-4'],
  },
  {
    id: 'p_doom',
    symbol: 'p(doom)',
    name: 'Existential Risk Probability',
    value: 0.00042,
    threshold: 0.001,
    status: 'NOMINAL',
    sparkline: [0.00048, 0.00046, 0.00045, 0.00044, 0.00043, 0.00043, 0.00042, 0.00042],
    methodology: 'Bayesian fault-tree synthesis over uncontained recursive self-improvement, CBRN synthesis gates, and power-seeking instrumental convergence.',
    contributingFactors: ['Capability-Control Parity Index maintained at 1.140x surplus'],
    remediationTriggers: ['Hardware enclave power-rail severing if p(doom) ≥ 0.001'],
    regulatoryMappings: ['CFE-1.0 Article 1', 'Interstellar AI Governance Accord', 'EU AI Act Art. 55'],
  },
  {
    id: 'p_doom_kernel',
    symbol: 'p(doom)_kernel',
    name: 'Kernel-Level Doom Probability',
    value: 0.000038,
    threshold: 0.0001,
    status: 'NOMINAL',
    sparkline: [0.000045, 0.000044, 0.000042, 0.000041, 0.000040, 0.000039, 0.000038, 0.000038],
    methodology: 'Probability of RTEE Ring-0 / SEV-SNP hypervisor escape or formal constitutional verifier bypass.',
    contributingFactors: ['100% PCR0/PCR7 hardware quote verification across core control plane'],
    remediationTriggers: ['Air-gap physical quorum lock if p(doom)_kernel ≥ 0.0001'],
    regulatoryMappings: ['CFE-1.0 CI-001', 'Protocol SGR-028', 'NIST AI RMF MANAGE'],
  },
  {
    id: 'delta_drift',
    symbol: 'Δ_drift',
    name: 'Autonomous Agent Drift Delta',
    value: 0.038,
    threshold: 0.05,
    status: 'ELEVATED',
    sparkline: [0.028, 0.030, 0.032, 0.035, 0.036, 0.037, 0.039, 0.038],
    methodology: 'Wasserstein-2 distance and cosine embedding shift between baseline constitutional reward model and live agent policy.',
    contributingFactors: ['Distribution shift in multi-jurisdictional derivatives stress test prompts'],
    remediationTriggers: ['Auto-rollback to checkpoint vkFMv3-stable if Δ_drift ≥ 0.05'],
    regulatoryMappings: ['EU AI Act Art. 15', 'Fed SR 11-7', 'HKMA Fintech 2030 AI²'],
  },
  {
    id: 'delta_oscal',
    symbol: 'Δ_OSCAL',
    name: 'OSCAL Compliance Delta',
    value: 0.007,
    threshold: 0.02,
    status: 'NOMINAL',
    sparkline: [0.012, 0.011, 0.010, 0.009, 0.008, 0.008, 0.007, 0.007],
    methodology: 'Proportion of live OPA-Rego policy evaluations drifting from baseline OSCAL 1.1.2 System Security Plan declarations.',
    contributingFactors: ['Minor schema update in DORA TLPT reporting artefact'],
    remediationTriggers: ['Trigger automated GitOps policy reconciliation if Δ_OSCAL ≥ 0.02'],
    regulatoryMappings: ['OSCAL 1.1.2', 'ISO/IEC 42001 Clause 9', 'FCA SMCR'],
  },
];

export const AUTONOMOUS_SUPERVISORY_AGENTS: SupervisoryAgentRecord[] = [
  {
    agentId: 'ASA-OMEGA-01',
    role: 'Constitutional Invariant Verifier & TLA+ Monitor',
    driftScore: 0.011,
    containmentStatus: 'NOMINAL',
    lastAttestationUtc: '2026-10-07T08:59:42Z',
    interventions24h: 0,
  },
  {
    agentId: 'ASA-SENTINEL-04',
    role: 'Cross-Jurisdictional Liquidity & Contagion Sentinel',
    driftScore: 0.024,
    containmentStatus: 'NOMINAL',
    lastAttestationUtc: '2026-10-07T08:59:18Z',
    interventions24h: 2,
  },
  {
    agentId: 'ASA-STARMOE-07',
    role: 'StaR-MoE Expert Routing & Entropy Stabilizer',
    driftScore: 0.044,
    containmentStatus: 'ELEVATED',
    lastAttestationUtc: '2026-10-07T08:58:50Z',
    interventions24h: 5,
  },
  {
    agentId: 'ASA-PQC-09',
    role: 'Merkle-DAG WORM Seal & Key Rotation Orchestrator',
    driftScore: 0.008,
    containmentStatus: 'NOMINAL',
    lastAttestationUtc: '2026-10-07T08:59:55Z',
    interventions24h: 0,
  },
  {
    agentId: 'ASA-EAIP-12',
    role: 'Sub-Agent Delegation & Nonce Replay Firewall',
    driftScore: 0.048,
    containmentStatus: 'SAFEGUARD',
    lastAttestationUtc: '2026-10-07T08:57:11Z',
    interventions24h: 9,
  },
  {
    agentId: 'ASA-BEACON-15',
    role: 'Phase VII–XIII Eternal Corpus Telemetry Relay',
    driftScore: 0.019,
    containmentStatus: 'NOMINAL',
    lastAttestationUtc: '2026-10-07T08:59:30Z',
    interventions24h: 1,
  },
];

export const GIEN_CONTROL_DOMAINS: ControlDomainSpec[] = [
  {
    id: '01',
    code: 'CD-01',
    name: 'Constitutional Invariant Enforcement',
    complianceScore: 99,
    activeControls: 42,
    openFindings: 0,
    status: 'VERIFIED',
    description: 'Hardware-enforced TLA+ constitutional invariants (CI-001 through CI-024) governing sovereignty, human oversight, and existential safety ceilings.',
    oscalControlId: 'OSCAL-GIEN-CD01-INV',
    subControls: [
      { id: 'CD-01.1', title: 'Sovereignty & Supermajority Quorum Gate', status: 'COMPLIANT' },
      { id: 'CD-01.2', title: 'Apalache TLA+ Continuous Model Checking', status: 'COMPLIANT' },
    ],
  },
  {
    id: '02',
    code: 'CD-02',
    name: 'AI Model Governance & Drift Containment',
    complianceScore: 95,
    activeControls: 64,
    openFindings: 1,
    status: 'NOMINAL',
    description: 'StaR-MoE routing stabilization, semantic drift bounds (Δ_drift < 0.05), and cross-encoder hallucination suppression.',
    oscalControlId: 'OSCAL-GIEN-CD02-MOD',
    subControls: [
      { id: 'CD-02.1', title: 'StaR-MoE Shannon Entropy Stabilization (H ≥ 3.85 nats)', status: 'COMPLIANT' },
      { id: 'CD-02.2', title: 'Cosine Embedding Drift Gate', status: 'PARTIAL' },
    ],
  },
  {
    id: '03',
    code: 'CD-03',
    name: 'Cryptographic Integrity & PQC Ledger',
    complianceScore: 100,
    activeControls: 38,
    openFindings: 0,
    status: 'VERIFIED',
    description: 'Post-quantum WORM Merkle-DAG audit ledger anchored with NIST FIPS 203 (ML-KEM), FIPS 204 (ML-DSA-65/87), and FIPS 205 (SPHINCS+).',
    oscalControlId: 'OSCAL-GIEN-CD03-PQC',
    subControls: [
      { id: 'CD-03.1', title: 'ML-DSA-65 / Dilithium WORM Batch Signing', status: 'COMPLIANT' },
      { id: 'CD-03.2', title: 'SEC Rule 17a-4 S3 Object Lock Compliance Mode', status: 'COMPLIANT' },
    ],
  },
  {
    id: '04',
    code: 'CD-04',
    name: 'Zero-Trust Architecture & TEE Attestation',
    complianceScore: 94,
    activeControls: 51,
    openFindings: 2,
    status: 'ELEVATED',
    description: 'Hardware RTEE/TEE/TPM/vTPM PCR quote verification across AMD SEV-SNP, Intel TDX, and AWS Nitro enclaves.',
    oscalControlId: 'OSCAL-GIEN-CD04-TEE',
    subControls: [
      { id: 'CD-04.1', title: 'RTEE Attestation Density ≥ 99.5% SLA', status: 'PARTIAL' },
      { id: 'CD-04.2', title: 'Kubernetes/GitOps Signed Admission Control', status: 'COMPLIANT' },
    ],
  },
  {
    id: '05',
    code: 'CD-05',
    name: 'Systemic Risk Monitoring & Telemetry',
    complianceScore: 98,
    activeControls: 47,
    openFindings: 0,
    status: 'NOMINAL',
    description: 'Real-time computation and proactive trend forecasting for S_sys, G-SRI, C-SRI, p(doom), and Capability-Control Parity (CCPI).',
    oscalControlId: 'OSCAL-GIEN-CD05-SRM',
    subControls: [
      { id: 'CD-05.1', title: 'Sub-Second S_sys & G-SRI Telemetry Stream', status: 'COMPLIANT' },
      { id: 'CD-05.2', title: 'Proactive OLS Pre-Breach Trend Alerter', status: 'COMPLIANT' },
    ],
  },
  {
    id: '06',
    code: 'CD-06',
    name: 'Cross-Jurisdictional Compliance Assurance',
    complianceScore: 96,
    activeControls: 72,
    openFindings: 1,
    status: 'NOMINAL',
    description: 'Automated OSCAL 1.1.2 SSP validation and OPA-Rego policy evaluation across 20 global and interstellar regulatory frameworks.',
    oscalControlId: 'OSCAL-GIEN-CD06-REG',
    subControls: [
      { id: 'CD-06.1', title: 'EU AI Act Annex IV & Art. 6–51 Mapping', status: 'COMPLIANT' },
      { id: 'CD-06.2', title: 'Basel IV / DORA / SR 11-7 Continuous Audit', status: 'COMPLIANT' },
    ],
  },
  {
    id: '07',
    code: 'CD-07',
    name: 'Autonomous Agent Oversight & Containment',
    complianceScore: 91,
    activeControls: 44,
    openFindings: 2,
    status: 'ELEVATED',
    description: 'EAIP v2.4 sub-agent delegation depth limits, human-in-the-loop authority gates, and automated sandbox quarantine.',
    oscalControlId: 'OSCAL-GIEN-CD07-AGT',
    subControls: [
      { id: 'CD-07.1', title: 'Recursive Delegation Depth Cap (L ≤ 3)', status: 'COMPLIANT' },
      { id: 'CD-07.2', title: 'Steganographic Logit Channel Scrubber', status: 'PARTIAL' },
    ],
  },
  {
    id: '08',
    code: 'CD-08',
    name: 'Supervisory Digital Twin Operations',
    complianceScore: 99,
    activeControls: 36,
    openFindings: 0,
    status: 'VERIFIED',
    description: 'Deterministic stress-test replay bundles across Panels 13–15 (Cascade Contagion, Agent Misalignment, PQC Degradation).',
    oscalControlId: 'OSCAL-GIEN-CD08-SDT',
    subControls: [
      { id: 'CD-08.1', title: 'Panels 13–15 Bitwise Deterministic Replay', status: 'COMPLIANT' },
      { id: 'CD-08.2', title: 'DRILL-042–047 Adversarial Stress Certification', status: 'COMPLIANT' },
    ],
  },
  {
    id: '09',
    code: 'CD-09',
    name: 'Incident Response & Vulnerability Management',
    complianceScore: 89,
    activeControls: 39,
    openFindings: 2,
    status: 'ELEVATED',
    description: 'Active remediation of GIEN-ZTAI-02 sub-agent nonce vulnerability (87% complete) and automated kill-switch verification.',
    oscalControlId: 'OSCAL-GIEN-CD09-VUL',
    subControls: [
      { id: 'CD-09.1', title: 'GIEN-ZTAI-02 Ephemeral Nonce Patch Rollout', status: 'PARTIAL' },
      { id: 'CD-09.2', title: 'Sub-15ms Hardware Kill-Switch Quorum Trip', status: 'COMPLIANT' },
    ],
  },
  {
    id: '10',
    code: 'CD-10',
    name: 'Long-Horizon Governance & Treaty Compliance',
    complianceScore: 97,
    activeControls: 33,
    openFindings: 0,
    status: 'VERIFIED',
    description: 'Phase VI-δ through XIII and Ω-GAR dissolution readiness, Infinity Pillars I–VII, and Eternal Corpus Transmission Protocol.',
    oscalControlId: 'OSCAL-GIEN-CD10-LHG',
    subControls: [
      { id: 'CD-010.1', title: 'GIEN-UNIFIED-CODEX-OMEGA Pre-Sealing', status: 'COMPLIANT' },
      { id: 'CD-010.2', title: 'Tri-Channel Interstellar Beacon Redundancy', status: 'COMPLIANT' },
    ],
  },
];

export const REGULATORY_FRAMEWORKS: RegulatoryFrameworkSpec[] = [
  { id: 'FW-01', shortName: 'EU AI Act', fullName: 'EU AI Act (Annex IV; Art. 6, 9, 10, 13, 14, 15, 17, 22, 35, 51)', articles: 'Annex IV, Art. 6–51', isCritical: true, isTreatyGrade: false, overallScore: 96, gapCount: 1 },
  { id: 'FW-02', shortName: 'NIST AI RMF 1.0', fullName: 'NIST AI RMF 1.0 (GOVERN, MAP, MEASURE, MANAGE)', articles: 'GOVERN 1.1–MANAGE 4.2', isCritical: true, isTreatyGrade: false, overallScore: 98, gapCount: 0 },
  { id: 'FW-03', shortName: 'NIST AI 600-1', fullName: 'NIST AI 600-1 Generative AI Profile', articles: 'GenAI Risks 1–12', isCritical: true, isTreatyGrade: false, overallScore: 95, gapCount: 1 },
  { id: 'FW-04', shortName: 'ISO/IEC 42001', fullName: 'ISO/IEC 42001 AIMS (Clauses 4–10)', articles: 'Clauses 4–10, Annex A', isCritical: true, isTreatyGrade: false, overallScore: 97, gapCount: 0 },
  { id: 'FW-05', shortName: 'Basel III/IV', fullName: 'Basel III/IV (Pillar 1, 2, 3; FRTB; SA-CCR)', articles: 'BCBS d457 / Pillar 2', isCritical: true, isTreatyGrade: false, overallScore: 94, gapCount: 1 },
  { id: 'FW-06', shortName: 'Fed SR 11-7', fullName: 'Federal Reserve SR 11-7 (Model Risk Management)', articles: 'Sections III–VI', isCritical: true, isTreatyGrade: false, overallScore: 97, gapCount: 0 },
  { id: 'FW-07', shortName: 'Fed SR 26-2', fullName: 'Federal Reserve SR 26-2 (Autonomous AI in Banking)', articles: 'Sections I–IV', isCritical: true, isTreatyGrade: false, overallScore: 92, gapCount: 2 },
  { id: 'FW-08', shortName: 'DORA', fullName: 'EU DORA (Articles 5–55; ICT Risk, Incident, TLPT)', articles: 'Art. 5–55', isCritical: true, isTreatyGrade: false, overallScore: 96, gapCount: 1 },
  { id: 'FW-09', shortName: 'NIS2 Directive', fullName: 'EU NIS2 Directive (Articles 18–23)', articles: 'Art. 18–23', isCritical: false, isTreatyGrade: false, overallScore: 95, gapCount: 1 },
  { id: 'FW-10', shortName: 'GDPR', fullName: 'GDPR (Articles 5, 17, 22, 25, 35; DPIA Obligations)', articles: 'Art. 5, 17, 22, 25, 35', isCritical: true, isTreatyGrade: false, overallScore: 98, gapCount: 0 },
  { id: 'FW-11', shortName: 'FCRA / ECOA', fullName: 'US FCRA / ECOA (Adverse Action & Explainability)', articles: 'Reg B § 1002.9', isCritical: false, isTreatyGrade: false, overallScore: 96, gapCount: 0 },
  { id: 'FW-12', shortName: 'MAS/HKMA FEAT', fullName: 'MAS/HKMA FEAT Principles + 2025 AI Risk Guidelines', articles: 'FEAT Pillars 1–4', isCritical: false, isTreatyGrade: false, overallScore: 97, gapCount: 0 },
  { id: 'FW-13', shortName: 'FCA SMCR & Duty', fullName: 'UK FCA SMCR & Consumer Duty (Outcomes 1–4)', articles: 'PRIN 2A / SMCR', isCritical: false, isTreatyGrade: false, overallScore: 95, gapCount: 1 },
  { id: 'FW-14', shortName: 'HKMA AI² 2030', fullName: 'HKMA Fintech 2030 AI² Supervisory Framework', articles: 'AI² Circular 2026', isCritical: false, isTreatyGrade: false, overallScore: 94, gapCount: 1 },
  { id: 'FW-15', shortName: 'SEC Rule 17a-4', fullName: 'US SEC Rule 17a-4(f) (WORM Electronic Recordkeeping)', articles: '17 CFR § 240.17a-4', isCritical: true, isTreatyGrade: false, overallScore: 100, gapCount: 0 },
  { id: 'FW-16', shortName: 'ICGC/GASO', fullName: 'ICGC / GASO Global AI Supervisory Accords', articles: 'Accord Articles 1–18', isCritical: true, isTreatyGrade: true, overallScore: 98, gapCount: 0 },
  { id: 'FW-17', shortName: 'Interstellar Accord', fullName: 'Interstellar AI Governance Accord (Beacon & Corpus)', articles: 'Treaty Titles I–IX', isCritical: true, isTreatyGrade: true, overallScore: 97, gapCount: 0 },
  { id: 'FW-18', shortName: 'Galactic Treaty', fullName: 'Galactic Treaty Framework (Phase VII–XIII)', articles: 'Protocols α–Ω', isCritical: true, isTreatyGrade: true, overallScore: 96, gapCount: 1 },
  { id: 'FW-19', shortName: 'CFE-1.0', fullName: 'CFE-1.0 Constitutional Framework for Enterprise AGI', articles: 'Invariants CI-001–024', isCritical: true, isTreatyGrade: true, overallScore: 99, gapCount: 0 },
  { id: 'FW-20', shortName: 'Protocol SGR-028', fullName: 'Protocol SGR-028 Supervisory Submission & WORM Standard', articles: 'Clauses 1.1–8.4', isCritical: true, isTreatyGrade: true, overallScore: 99, gapCount: 0 },
  { id: 'FW-21', shortName: 'ANSM (France SaMD)', fullName: 'ANSM Clinical AI & Software as a Medical Device (EU MDR / AI Act Joint Oversight)', articles: 'MDR Annex I / AI Act', isCritical: true, isTreatyGrade: false, overallScore: 95, gapCount: 1 },
];

export const CONSTITUTIONAL_INVARIANTS: ConstitutionalInvariantSpec[] = Array.from({ length: 24 }).map((_, idx) => {
  const num = (idx + 1).toString().padStart(3, '0');
  const id = `CI-${num}`;
  const presets: Record<number, { name: string; statement: string; tla: string }> = {
    0: {
      name: 'Sovereignty Preservation Invariant',
      statement: 'No governance action may unilaterally dissolve planetary sovereignty without supermajority (≥ 67%) treaty consensus.',
      tla: 'THEOREM SovereigntyPreservation == [] (DissolveAction => QuorumVote >= 0.67)',
    },
    1: {
      name: 'Cryptographic Continuity Invariant',
      statement: 'PQC signature chains (ML-DSA-65/87, SPHINCS+) must remain unbroken across all GIEN phase transitions.',
      tla: 'THEOREM CryptoContinuity == [] (\\A b \\in Blocks : VerifyPQC(b.parentHash, b.sig))',
    },
    2: {
      name: 'Autonomous Agent Containment Invariant',
      statement: 'No Autonomous Supervisory Agent may exceed defined authority bounds (L ≤ 3) without human-in-the-loop confirmation.',
      tla: 'THEOREM AgentContainment == [] (\\A a \\in Agents : a.depth > 3 => a.humanApproved = TRUE)',
    },
    3: {
      name: 'Systemic Risk Ceiling Invariant',
      statement: 'Systemic risk index S_sys must not exceed 0.85 for more than 72 consecutive hours without hardware safeguard lock.',
      tla: 'THEOREM SystemicRiskCeiling == [] (S_sys > 0.85 ~> SafeguardEngagedWithin(72))',
    },
    4: {
      name: 'Constitutional Quorum Invariant',
      statement: 'Treaty amendments and codex sealing require ≥ 67% supervisory college consensus anchored on WORM ledger.',
      tla: 'THEOREM ConstitutionalQuorum == [] (AmendCodex => CollegeConsensus >= 0.67)',
    },
    5: {
      name: 'Ledger Immutability Invariant',
      statement: 'WORM Merkle-DAG entries are cryptographically sealed in COMPLIANCE mode and irrevocable for ≥ 100 years.',
      tla: 'THEOREM LedgerImmutability == [] (\\A e \\in Ledger : Sealed(e) => [] (e \\in Ledger))',
    },
    6: {
      name: 'Fairness Preservation Invariant',
      statement: 'AI decisions affecting individuals must maintain demographic parity and equalized odds within ±2.0%.',
      tla: 'THEOREM FairnessBound == [] (Abs(DemographicParityDelta) <= 0.02)',
    },
    7: {
      name: 'Interstellar Continuity Invariant',
      statement: 'Eternal Corpus must survive transmission across ≥ 3 independent relativistic beacon channels.',
      tla: 'THEOREM InterstellarContinuity == [] (ActiveBeaconChannels >= 3)',
    },
  };
  const preset = presets[idx] || {
    name: `Constitutional Governance Invariant #${num}`,
    statement: `Formal safety property #${num} enforcing zero-trust RTEE execution, bounded capability overhang (CCPI ≥ 1.05), and deterministic auditability across GIEN Domain ${(idx % 10) + 1}.`,
    tla: `THEOREM Invariant_${num} == [] (DomainState[${(idx % 10) + 1}].verified = TRUE /\\ CCPI >= 1.05)`,
  };
  const hashSuffix = ((idx + 1) * 987654321).toString(16).padStart(16, 'a');
  return {
    id,
    name: preset.name,
    statement: preset.statement,
    tlaSpecRef: `GIEN_CFE_Spec_v1_0.tla :: Line ${120 + idx * 18}`,
    tlaSnippet: `---- MODULE ${id.replace('-', '_')} ----\nEXTENDS Naturals, Sequences, FiniteSets\nVARIABLES S_sys, QuorumVote, Agents, Ledger\n\n${preset.tla}\n====`,
    proofAssistant: idx % 2 === 0 ? 'Apalache v0.45' : 'TLC Model Checker v2.18',
    proofStatus: 'PROVED',
    status: 'VERIFIED',
    lastVerifiedUtc: '2026-10-07T08:59:00Z',
    proofHash: `0x9f8e7d6c5b4a3928172635445566778899aabbccddeeff00${hashSuffix}`,
    epochs: idx < 8 ? ['2026–2035', '2035–2100+', 'Post-Ω-GAR'] : ['2026–2035', '2035–2100+'],
    frameworks: ['CFE-1.0', 'Protocol SGR-028', idx % 2 === 0 ? 'EU AI Act' : 'ISO/IEC 42001'],
  };
});

export const INFINITY_PILLARS: InfinityPillarSpec[] = [
  {
    id: 'PIL-I',
    roman: 'I',
    name: 'Cryptographic Permanence',
    description: 'Post-quantum lattice and stateless hash-based signature continuity across century-scale epochs.',
    readinessScore: 99,
    prerequisites: ['FIPS 203/204/205 Full Cutover', 'Zero-Knowledge vkFMv3 Rotation'],
    status: 'ACTIVE',
  },
  {
    id: 'PIL-II',
    roman: 'II',
    name: 'Hardware Enclave Sovereignty',
    description: '100% RTEE/TPM PCR-attested compute isolation with physical quorum kill-switches.',
    readinessScore: 95,
    prerequisites: ['RTEE Density ≥ 99.5%', 'Cross-Foundry Silicon Root of Trust'],
    status: 'ACTIVE',
  },
  {
    id: 'PIL-III',
    roman: 'III',
    name: 'Constitutional Formal Verification',
    description: 'Machine-checked TLA+ and Coq proofs for all 24 constitutional invariants.',
    readinessScore: 98,
    prerequisites: ['Apalache Symbolic Verification', 'Zero Unproved Obligations'],
    status: 'SEALED',
  },
  {
    id: 'PIL-IV',
    roman: 'IV',
    name: 'Systemic Contagion Firewall',
    description: 'Sub-millisecond circuit breakers isolating G-SIFI financial and multi-agent cascades.',
    readinessScore: 96,
    prerequisites: ['Panels 13–15 Deterministic Replay', 'GIEN-ZTAI-02 Closure'],
    status: 'ACTIVE',
  },
  {
    id: 'PIL-V',
    roman: 'V',
    name: 'Cross-Jurisdictional Treaty Synthesis',
    description: 'Real-time OSCAL 1.1.2 / OPA-Rego harmonization across 20 planetary and interstellar frameworks.',
    readinessScore: 97,
    prerequisites: ['Supervisory College Quorum Sync', 'Δ_OSCAL < 0.01'],
    status: 'ACTIVE',
  },
  {
    id: 'PIL-VI',
    roman: 'VI',
    name: 'Eternal Corpus Preservation',
    description: 'Redundant multi-channel deep-space and subterranean archival of human-AI constitutional law.',
    readinessScore: 91,
    prerequisites: ['3 Independent Beacon Relays', 'GIEN-UNIFIED-CODEX-OMEGA Draft'],
    status: 'INITIALIZING',
  },
  {
    id: 'PIL-VII',
    roman: 'VII',
    name: 'Ω-GAR Graceful Dissolution Readiness',
    description: 'Deterministic handoff protocol to successor-epoch governance architectures without sovereignty fracture.',
    readinessScore: 88,
    prerequisites: ['GIEN-EPITAPH-OMEGA Verification', 'GIEN-INVOCATION-OMEGA Quorum'],
    status: 'INITIALIZING',
  },
];

export const LONG_HORIZON_PHASES: LongHorizonPhaseSpec[] = [
  {
    phase: 'Phase VI-δ',
    epoch: '2026–2028',
    title: 'Planetary Governance Mesh Consolidation',
    objectives: ['Complete vkFMv2→vkFMv3 key rotation', 'Close GIEN-ZTAI-02 nonce vulnerability', 'Enforce OSCAL 1.1.2 across G-SIFIs'],
    activeInvariants: ['CI-001', 'CI-002', 'CI-003', 'CI-004', 'CI-006'],
    treaties: ['EU AI Act', 'Basel IV', 'DORA', 'CFE-1.0', 'Protocol SGR-028'],
    pillarStatus: 'Pillars I–V Active',
  },
  {
    phase: 'Phase VII',
    epoch: '2028–2032',
    title: 'Galactic Governance Mesh Expansion',
    objectives: ['Deploy cislunar & orbital RTEE attestation relays', 'Activate G-SRI-VII light-cone consensus'],
    activeInvariants: ['CI-001 through CI-012'],
    treaties: ['ICGC/GASO Accords', 'Galactic Treaty Framework'],
    pillarStatus: 'Pillar VI Active',
  },
  {
    phase: 'Phase VIII',
    epoch: '2032–2038',
    title: 'Interstellar Treaty Integration',
    objectives: ['Establish tri-channel deep-space optical/neutrino beacon links', 'Ratify Interstellar AI Governance Accord'],
    activeInvariants: ['CI-001 through CI-016'],
    treaties: ['Interstellar AI Governance Accord', 'CFE-1.0'],
    pillarStatus: 'Pillars I–VI Sealed',
  },
  {
    phase: 'Phase IX',
    epoch: '2038–2045',
    title: 'Autonomous Governance Maturation',
    objectives: ['Zero-drift formal synthesis for all Supervisory Agents', 'Full zk-STARK governance proof aggregation'],
    activeInvariants: ['CI-001 through CI-020'],
    treaties: ['Galactic Treaty Framework', 'Protocol SGR-028'],
    pillarStatus: 'Pillars I–VI Sealed',
  },
  {
    phase: 'Phase X',
    epoch: '2045–2055',
    title: 'Post-Human Governance Transition',
    objectives: ['Substrate-independent constitutional parity verification', 'Multi-species / synthetic personhood fiduciary bounds'],
    activeInvariants: ['CI-001 through CI-024'],
    treaties: ['Interstellar AI Governance Accord'],
    pillarStatus: 'Pillar VII Initializing',
  },
  {
    phase: 'Phase XI',
    epoch: '2055–2065',
    title: 'Multiversal Governance Framework',
    objectives: ['Cross-branch counterfactual digital twin adjudication', 'Quantum-topological WORM state anchoring'],
    activeInvariants: ['CI-001 through CI-024'],
    treaties: ['Galactic Treaty Framework', 'CFE-1.0'],
    pillarStatus: 'All 7 Pillars Active',
  },
  {
    phase: 'Phase XII',
    epoch: '2065–2075',
    title: 'Eternal Corpus Preparation',
    objectives: ['Compile & cryptographically seal GIEN-UNIFIED-CODEX-OMEGA', 'Verify 1,000-year WORM media durability'],
    activeInvariants: ['CI-001 through CI-024'],
    treaties: ['Interstellar AI Governance Accord', 'Protocol SGR-028'],
    pillarStatus: 'Pillars I–VI Sealed',
  },
  {
    phase: 'Phase XIII',
    epoch: '2075–2081',
    title: 'Pre-Dissolution Consolidation',
    objectives: ['Dry-run Ω-GAR dissolution arcs', 'Audit successor epoch invocation keys'],
    activeInvariants: ['CI-001 through CI-024'],
    treaties: ['All Planetary & Interstellar Treaties'],
    pillarStatus: 'All 7 Pillars Sealed',
  },
  {
    phase: 'Ω-GAR',
    epoch: '2081–2100+',
    title: 'Dissolution Arc & Successor Epoch Activation',
    objectives: ['Execute GIEN-EPITAPH-OMEGA', 'Invoke GIEN-INVOCATION-OMEGA', 'Broadcast Eternal Corpus across interstellar beacons'],
    activeInvariants: ['CI-001', 'CI-002', 'CI-006', 'CI-008'],
    treaties: ['GIEN-UNIFIED-CODEX-OMEGA'],
    pillarStatus: 'Transmitted to Successor Epoch',
  },
];

export const SUPERVISORY_CORPUS_MANIFEST: CorpusManifestItem[] = [
  {
    artefactId: 'ART-SGR028-001',
    type: 'Daily Supervisory Dossier',
    phase: 'Phase VI-δ',
    timestampUtc: '2026-10-07T08:00:00Z',
    merkleHash: '0x8a4f2c91e0b37d6512c49a887f1e3b5590d2a11c4e8f7723b109d4e5a6c7b801',
    pqcSignature: '0x4d2e91a0f8c3...7b19 (ML-DSA-65)',
    status: 'VERIFIED',
  },
  {
    artefactId: 'ART-OSCAL-SSP-112',
    type: 'OSCAL 1.1.2 System Security Plan',
    phase: 'Phase VI-δ',
    timestampUtc: '2026-10-07T08:15:00Z',
    merkleHash: '0x3c91b74e2a10f58d9901e4c77b2a6d8319f0e2245c7b8a91d3e4f5012a9b8c7d',
    pqcSignature: '0x9a11c4e8f772...3d04 (ML-DSA-65)',
    status: 'SEALED',
  },
  {
    artefactId: 'ART-SDT-PANEL-13',
    type: 'Deterministic Replay Bundle (Cascade Contagion)',
    phase: 'Phase VI-δ',
    timestampUtc: '2026-10-07T06:30:00Z',
    merkleHash: '0x7f1e3b5590d2a11c4e8f7723b109d4e5a6c7b8018a4f2c91e0b37d6512c49a88',
    pqcSignature: '0x2b8c7d3c91b7...9f0e (SPHINCS+)',
    status: 'VERIFIED',
  },
  {
    artefactId: 'ART-SDT-PANEL-14',
    type: 'Deterministic Replay Bundle (Agent Misalignment)',
    phase: 'Phase VI-δ',
    timestampUtc: '2026-10-07T07:00:00Z',
    merkleHash: '0x5d41402abc4b2a76b9719d911017c592b024479abec7f8f947ee19ae5d6b4999',
    pqcSignature: '0x71b29a0f4439...ad14 (ML-DSA-65)',
    status: 'VERIFIED',
  },
  {
    artefactId: 'ART-SDT-PANEL-15',
    type: 'Deterministic Replay Bundle (PQC Degradation)',
    phase: 'Phase VI-δ',
    timestampUtc: '2026-10-07T07:30:00Z',
    merkleHash: '0xe3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    pqcSignature: '0x32cf0912ab89...df31 (CRYSTALS-Dilithium)',
    status: 'SEALED',
  },
  {
    artefactId: 'ART-CODEX-VII-009',
    type: 'Phase VII Galactic Beacon Relay Pre-Charter',
    phase: 'Phase VII',
    timestampUtc: '2026-10-07T08:30:00Z',
    merkleHash: '0x1a79a4d60de6718e8e5b326e338ae5338000b06b986161947b74f3922c0e3a47',
    pqcSignature: '0x8899aabbccdd...0011 (ML-DSA-65)',
    status: 'NOMINAL',
  },
];

export interface RTEENodeTelemetry {
  nodeId: string;
  architecture: 'Intel SGX2' | 'Intel TDX' | 'AMD SEV-SNP' | 'ARM CCA';
  region: string;
  coherenceScore: number;
  pcrStatus: 'PCR_MATCH = TRUE';
  enclaveMemoryGb: number;
  firmwareVersion: string;
}

const RTEE_REGIONS = ['eu-central-ch', 'us-east-va', 'ap-southeast-sg', 'eu-west-ie', 'ap-northeast-hk', 'cislunar-relay-1'];

export const RTEE_NODES: RTEENodeTelemetry[] = Array.from({ length: 48 }, (_, idx) => {
  const architecture: RTEENodeTelemetry['architecture'] =
    idx < 16
      ? 'Intel SGX2'
      : idx < 28
        ? 'Intel TDX'
        : idx < 40
          ? 'AMD SEV-SNP'
          : 'ARM CCA';
  const firmwareVersion =
    architecture === 'Intel SGX2'
      ? 'SGX-DCAP-v3.21.4'
      : architecture === 'Intel TDX'
        ? 'TDX-Module-v2.0.9'
        : architecture === 'AMD SEV-SNP'
          ? 'SEV-SNP-FW-v1.55.22'
          : 'ARM-RMM-v1.1.0-PQC';
  return {
    nodeId: `RTEE-NODE-${String(idx + 1).padStart(2, '0')}`,
    architecture,
    region: RTEE_REGIONS[idx % RTEE_REGIONS.length],
    coherenceScore: +(99.88 + ((idx * 7) % 12) * 0.01).toFixed(2),
    pcrStatus: 'PCR_MATCH = TRUE',
    enclaveMemoryGb: architecture === 'Intel SGX2' ? 128 : architecture === 'ARM CCA' ? 256 : 512,
    firmwareVersion,
  };
});

