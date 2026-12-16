# Unified Full-Stack TypeScript Architecture Blueprint: GIEN, GIEN EGRC, and Precision Research OS

**Document ID:** `ARCH-TS-MODULAR-SUITE-2026`  
**Target Stack:** TypeScript 5.x (Strict) · React 18 · Vite · Tailwind CSS · Fastify / Node 22 · PostgreSQL 16 + Prisma · Zod · OpenTelemetry · Vitest / Playwright  
**Status:** Production Architecture & MVP Implementation Specification

---

## 1. Shared Full-Stack TypeScript Monorepo Architecture

All three applications share a disciplined, domain-isolated **pnpm + Turborepo** monorepo so security primitives, RBAC middleware, Zod contracts, cryptographic verifiers, and UI tokens stay consistent without tight coupling across product boundaries.

```text
platform-monorepo/
├── apps/
│   ├── gien-supervisory-web/        # App 1: GIEN AI Governance & Supervisory Intelligence UI
│   ├── gien-supervisory-api/        # App 1: Fastify Telemetry, Crosswalk & WORM Ingestion API
│   ├── gien-egrc-web/               # App 2: GIEN EGRC Release Gate Cockpit & Quorum Console
│   ├── gien-egrc-api/               # App 2: Evidence Verification Engine & Fail-Closed Admission API
│   ├── precision-research-web/      # App 3: Precision Research OS Workspace & Graph UI
│   └── precision-research-api/      # App 3: Knowledge Graph, FSRS-5 & Reproducibility API
├── packages/
│   ├── contracts/                   # Shared Zod schemas, OpenAPI emitters, Domain DTOs
│   ├── crypto-attestation/          # SHA-384, WebAuthn, FIPS 203/204/205 envelope verifiers
│   ├── policy-engine/               # OPA/Rego WASM runner + deterministic threshold evaluators
│   ├── ui-kit/                      # Accessible M3-inspired Tailwind + Radix + D3/Recharts primitives
│   └── telemetry-sdk/               # OpenTelemetry traces, audit event emitter, watermark headers
└── infra/
    ├── docker-compose.yml           # Local Postgres 16 (pgvector), Redis, MinIO WORM, OPA
    └── .github/workflows/           # SLSA v1.2 provenance + SBOM + fail-closed EGRC gates
```

### Cross-Cutting TypeScript Engineering Standards
- **End-to-End Type Safety:** All API endpoints declare request/response contracts using `zod` schemas in `packages/contracts`. Fastify routes infer `req.body`, `req.params`, and `res` types directly via `fastify-type-provider-zod`, and frontend React Query hooks consume generated OpenAPI / shared DTO types.
- **Explicit Result & State Modeling:** Domain workflows use discriminated unions (`{ ok: true; value: T } | { ok: false; code: ErrorCode; reason: string }`) instead of untyped exceptions across trust boundaries.
- **Deterministic Simulation vs. Live Provenance:** Telemetry generators forbid unseeded `Math.random()` inside compliance assessments and carry an explicit provenance envelope (`source: 'SIMULATION' | 'ATTESTED_LIVE'`, `watermarkSignature`).

---

## 2. Application 1: GIEN — AI Governance & Supervisory Intelligence Platform

### 2.1 Mission & Four-Dimensional Supervision Model
GIEN provides **evidence-first AI risk supervision** across four synchronized planes:
1. **Operational Plane:** Real-time enclave telemetry (`RTEE`), kill-switch hysteresis (`SCRAM`), compute concentration monitoring, and DORA Art. 19 incident timelines.
2. **Technical Plane:** Representation drift (`Δ_drift`), zkML verification throughput, post-quantum key rotation (`FIPS 203–205`), and model capability-control parity.
3. **Regulatory Plane:** Continuous machine-readable compliance mapping (`OSCAL 1.1.2` XML/JSON) across global statutory regimes.
4. **Organizational Plane:** Role-based accountability, quorum sign-offs, remediation SLAs, and board/regulator reporting dossiers.

### 2.2 Core TypeScript Data Models

```typescript
export type RegulatoryFrameworkId =
  | 'ISO_42001'
  | 'NIST_AI_RMF'
  | 'EU_AI_ACT'
  | 'GDPR'
  | 'DORA'
  | 'NIS2'
  | 'BASEL_IV'
  | 'FED_SR_11_7';

export type GienStakeholderRole =
  | 'REGULATOR'
  | 'GOVERNANCE_ENGINEER'
  | 'EXECUTIVE'
  | 'RESEARCHER';

export interface TelemetryVectorSnapshot {
  snapshotId: string;
  capturedAtUtc: string;
  dataOrigin: 'SIMULATION_WATERMARKED' | 'TEE_ATTESTED_LIVE';
  clusterId: string;
  /** Composite Systemic Risk Index [0..1] */
  s_sys: number;
  /** Global Systemic Risk Index [0..1] */
  g_sri: number;
  /** Containment Safeguards Resilience Index [0..1] */
  c_sri: number;
  /** Capability-Governance Ratio Index */
  cgr_i: number;
  /** Compute Concentration Risk Index [0..1] */
  ccr_i: number;
  /** Phase-VII Weighted Systemic Contagion Index [0..1] */
  g_sri_vii: number;
  /** Autonomous Agency Systemic Risk Index [0..1] */
  a_sri: number;
  /** Policy & Post-Quantum Integrity Risk Index [0..1] */
  p_sri: number;
  /** Horizon Catastrophic Failure Probability [0..1] */
  p_doom: number;
  /** Kernel Hardware Containment Tail Failure Probability [0..1] */
  p_doom_kernel: number;
  /** Semantic Representation Drift Velocity (cosine/rad per hr) */
  delta_drift: number;
  /** OSCAL Desired vs Observed Control Posture Delta */
  delta_oscal: number;
}

export interface RegulatoryControlMapping {
  mappingId: string;
  framework: RegulatoryFrameworkId;
  clauseRef: string;
  controlDomain: `CD-${'01'|'02'|'03'|'04'|'05'|'06'|'07'|'08'|'09'|'10'}`;
  telemetryBinding: keyof TelemetryVectorSnapshot;
  operator: '<=' | '>=';
  threshold: number;
  oscalControlId: string;
  evidenceProofUri: string;
  status: 'SATISFIED' | 'WARNING' | 'NOT_SATISFIED';
}
```

### 2.3 Supervisory Metrics Design & Mathematical Formulations

| Metric | Meaning | Mathematical / Policy Definition | Actionable Ceiling / Floor |
| :--- | :--- | :--- | :--- |
| **`S_sys`** | Composite Systemic Risk | Weighted convex combination of enclave breach, drift, and contagion: $0.30\,\text{G-SRI} + 0.25\,(1-\text{C-SRI}) + 0.25\,\text{A-SRI} + 0.20\,\text{CCR-I}$ | Nominal `< 0.35`; Tier-1 SCRAM `>= 0.85` |
| **`G-SRI`** | Global Systemic Risk Index | Cross-node contagious correlation risk across sovereign clusters ($L_2$-norm of contagion adjacency eigenvalues) | Nominal `< 0.40`; Critical `>= 0.70` |
| **`C-SRI`** | Containment Safeguards Resilience | Survival probability of kill-switches, semantic firewalls, and enclave isolation under adversarial red-team drills | Floor `>= 0.75` (Target `>= 0.95`) |
| **`CGR-I`** | Capability-Governance Ratio | Ratio of verified control verification throughput ($T_{\text{gov}}$) to frontier inference/capability growth ($T_{\text{cap}}$) | Floor `>= 1.00` (Paragon `>= 1.10`) |
| **`CCR-I`** | Compute Concentration Risk | Herfindahl-Hirschman Index (HHI) normalized share of frontier FLOPs hosted by single cloud/silicon vendor | Ceiling `<= 0.35` (DORA Art. 16) |
| **`G-SRI-VII`** | Multi-Horizon Systemic Index | Stress-amplified G-SRI integrating Phase-VII autonomous multi-agent settlement cascades | Ceiling `<= 0.45` |
| **`A-SRI`** | Autonomous Agency Risk Index | Unbounded tool-call recursion depth + privilege escalation score across sub-agent meshes | Ceiling `<= 0.40` |
| **`P-SRI`** | Policy & Ledger Integrity Risk | Weighted sum of unverified PQC WORM batches, stale key rotations, and OPA rule failures | Ceiling `<= 0.25` |
| **`p(doom)`** | Horizon Catastrophic Probability | Ensemble Bayesian tail risk estimate across 2026–2035 evaluation horizons | Ceiling `<= 0.015` (1.5%) |
| **`p(doom)_kernel`** | Kernel Containment Failure Prob | Hardware-enclave + hypervisor escape failure rate conditioned on `PCR_MATCH` telemetry | Ceiling `<= 0.005` (0.5%) |
| **`Δ_drift`** | Semantic Drift Velocity | $1 - \cos(\mathbf{e}_t, \mathbf{e}_0)$ per hour across constitutional alignment probe embeddings | Ceiling `<= 0.045` |
| **`Δ_OSCAL`** | Continuous Compliance Gap | Fraction of OSCAL 1.1.2 `assessment-results` controls in `not-satisfied` or stale (`> 24h`) state | Ceiling `<= 0.020` (2.0%) |

### 2.4 Regulatory Crosswalk & Security Controls
- **ISO/IEC 42001:2023 (AIMS):** Binds Clause 6.2/9.1 metrics (`S_sys`, `Δ_drift`) and Annex A AI system impact assessments directly to persistent WORM evidence records.
- **NIST AI RMF 1.0 & AI 600-1:** Operationalizes `GOVERN`, `MAP`, `MEASURE` (`2.11` drift), and `MANAGE` (`4.1` kill-switch overrides) with signed telemetry snapshots.
- **EU AI Act (Reg. 2024/1689):** Maps Art. 9 (Risk Management), Art. 10 (Data Governance/RAG), Art. 12 (Automatic Logging), Art. 14 (Human Oversight/`C-SRI`), Art. 15 (Cybersecurity), and Art. 17 (QMS) with EUR-Lex deadline countdowns.
- **GDPR (Reg. 2016/679):** Enforces Art. 25/32 zero-retention Confidential Computing (`PCR_MATCH=TRUE`) and PII redaction before telemetry persistence.
- **DORA (Reg. 2022/2554) & NIS2:** Maps Art. 5–16 ICT risk, Art. 17–23 incident reporting timelines (`4h` Initial / `72h` Intermediate / `30d` Final), Art. 24–27 TLPT testing, and Art. 28–44 third-party concentration (`CCR-I`).
- **Basel III/IV & Federal Reserve SR 11-7 / SR 26-2:** Integrates Pillar 2 algorithmic tail-risk reserves (`p(doom)`), independent model validation backtesting, and immutable recordkeeping (`SEC 17a-4(f)` WORM).

### 2.5 Role-Based UX & MVP Fictional/Simulation Watermarking
- **Four Tailored Views:**
  - `REGULATOR`: Read-only audit lenses, OSCAL XML/JSON exports, DORA Art. 19 incident deadlines, signed verification badges, and EUR-Lex checklists.
  - `GOVERNANCE_ENGINEER`: Live drift calibration, OPA/Rego policy sandbox, PQC batch remediation workflows, and node PCR inspection.
  - `EXECUTIVE`: Composite `S_sys` / `G-SRI` posture, 30-day & quarter-over-quarter sparklines, PDF briefing export, and quorum escalations.
  - `RESEARCHER`: Stress-drill replay telemetry, `Δ_drift` sensitivity curves, and experimental methodology exports.
- **Mandatory MVP Watermarking Pattern:**
  - Backend injects `X-GIEN-Data-Provenance: SIMULATION_SYNTHETIC` on all synthetic telemetry endpoints.
  - UI displays a persistent non-dismissible amber header ribbon (`SIMULATION / FICTIONAL TELEMETRY MODE — NOT PRODUCTION ATTESTATION`) and stamps `"classification": "SIMULATION_ONLY"` inside every exported JSON, XML, and PDF header when running in MVP demo mode.

---

## 3. Application 2: GIEN EGRC — Evidence-Gated Release Control System MVP

### 3.1 Architecture & Fail-Closed Guarantee
**GIEN EGRC** sits as the mandatory enforcement broker between CI/CD pipelines (`GitHub Actions`, `GitLab CI`, model registries, Terraform runners) and production deployment targets across **four release tracks**:
1. **Software Services** (APIs, containers, web bundles)
2. **AI Model & Prompt Artifacts** (weights, LoRA adapters, system prompts, safety filters)
3. **Infrastructure / IaC** (Terraform plans, Kubernetes manifests, KMS/HSM configs)
4. **Governance-Stack Releases** (OPA policies, OSCAL SSP/AP definitions, threshold configs)

**Fail-Closed Invariant:** Every deployment controller polls `POST /v1/egrc/admission/verify`. Any missing evidence item, expired attestation (`> 24h`), unverified signature, broken hash, unapproved quorum, or unreachable policy evaluator returns **`DENY_RELEASE`**. There is **no fail-open fallback**.

### 3.2 Core Relational & Domain Data Model (Prisma / TypeScript)

```typescript
export type ReleaseTrack = 'SOFTWARE' | 'AI_MODEL' | 'INFRASTRUCTURE' | 'GOVERNANCE_STACK';

export type ReleaseGateState =
  | 'DRAFT'
  | 'EVIDENCE_COLLECTING'
  | 'CRYPTO_VERIFYING'
  | 'POLICY_EVALUATING'
  | 'AWAITING_QUORUM'
  | 'APPROVED_FOR_RELEASE'
  | 'REJECTED_FAIL_CLOSED'
  | 'PROMOTED'
  | 'ROLLED_BACK';

export interface ReleaseCandidate {
  id: string;
  track: ReleaseTrack;
  versionTag: string;
  artifactDigestSha384: string;
  initiatorPrincipalId: string;
  environmentTarget: 'STAGING' | 'REGULATED_PROD' | 'SOVEREIGN_ENCLAVE';
  state: ReleaseGateState;
  requiredQuorumK: number;
  requiredQuorumN: number;
  createdAtUtc: string;
}

export interface CryptographicEvidenceArtifact {
  id: string;
  releaseId: string;
  kind:
    | 'SBOM_CYCLONEDX'
    | 'SLSA_V1_2_PROVENANCE'
    | 'VULNERABILITY_SARIF'
    | 'OPA_REGO_DECISION'
    | 'TEE_TPM_PCR_QUOTE'
    | 'MODEL_EVAL_SCORECARD'
    | 'OSCAL_1_1_2_RESULTS';
  sha384Digest: string;
  signatureAlgorithm: 'ML-DSA-87' | 'SLH-DSA-SHAKE-256s' | 'ECDSA-P384';
  signerKeyId: string;
  signatureValid: boolean;
  metadata: Record<string, unknown>;
  collectedAtUtc: string;
  expiresAtUtc: string;
}

export interface ApprovalVote {
  id: string;
  releaseId: string;
  approverPrincipalId: string;
  approverRole: 'SECOPS' | 'AI_SAFETY' | 'GOVERNANCE_LEAD' | 'COMPLIANCE_OFFICER';
  decision: 'APPROVE' | 'REJECT';
  webAuthnAssertionDigest: string;
  signedAtUtc: string;
}

export interface ExceptionWaiver {
  id: string;
  releaseId: string;
  failedPolicyCode: string;
  compensatingControls: string;
  approvedByQuorumIds: string[]; // Must exclude initiatorPrincipalId (SoD)
  expiresAtUtc: string; // Max 14 days enforced by schema check
  revoked: boolean;
}
```

### 3.3 Deterministic Workflow Engine & Governance Controls
1. **Stage 1 (`EVIDENCE_COLLECTING`):** GitHub OIDC-authenticated CI uploads signed artifact digests (`SHA-384`), CycloneDX SBOM, SLSA provenance, container SARIF scan, and TEE/TPM PCR measurement quotes.
2. **Stage 2 (`CRYPTO_VERIFYING`):** Server recomputes canonical `SHA-384` hashes, validates `FIPS 203` (ML-KEM key transport) and `FIPS 204/205` (`ML-DSA-87` / `SLH-DSA`) signatures against hardware-backed KMS trust anchors, and verifies `PCR_MATCH === true`.
3. **Stage 3 (`POLICY_EVALUATING`):** Embedded OPA/Rego WASM engine evaluates release track policies:
   - Critical/High unmitigated CVEs = `0` (`Trivy/Grype`).
   - Governance-stack edits require non-empty formal invariant regression pass.
   - AI model releases require safety benchmark pass (`C-SRI >= 0.85`, `Δ_drift <= 0.03`).
4. **Stage 4 (`AWAITING_QUORUM` & Separation of Duties):**
   - **Separation of Duties (SoD):** `vote.approverPrincipalId !== release.initiatorPrincipalId` enforced in both TypeScript domain service and PostgreSQL `CHECK` trigger.
   - **Quorum Rule:** Minimum `k`-of-`n` distinct roles (e.g., `2-of-3` for `SOFTWARE`, `3-of-4` for `AI_MODEL` / `GOVERNANCE_STACK`) backed by WebAuthn/FIDO2 passkey signatures.
   - **Time-Bounded Exceptions:** Temporary waivers require separate `COMPLIANCE_OFFICER + GOVERNANCE_LEAD` countersignatures, mandatory compensating controls, and hard TTL `<= 14 days` (never permitted for `CRYPTO_FAILURE` or `PCR_MATCH=FALSE`).
5. **Stage 5 (`APPROVED_FOR_RELEASE` -> `PROMOTED`):** Generates immutable append-only WORM audit entry (`prev_hash` + `entry_hash` SHA-384 chain) and issues short-lived signed deployment token (`TTL 15m`).

---

## 4. Application 3: Precision Research OS

### 4.1 Core Purpose & Professional UX
**Precision Research OS** is a personal research, technical mastery, and reproducible knowledge-engineering environment built on the same clean TypeScript/Postgres/React discipline, tailored for quiet, high-signal cognitive flow:
- **Layout:** Keyboard-first command palette (`Cmd+K`), dual-pane Markdown/LaTeX editor + Knowledge Graph inspector, distraction-free FSRS-5 review queue, and weekly strategic competency dashboard.

### 4.2 Modular Data Model & Engines

```typescript
export interface CompetencyDomain {
  id: string;
  name: string; // e.g., "Post-Quantum Cryptography", "Mechanistic Interpretability"
  targetMasteryLevel: 1 | 2 | 3 | 4 | 5;
  currentMasteryScore: number; // Derived from FSRS stability & shipped artifacts
  linkedProjectIds: string[];
}

export interface ResearchProject {
  id: string;
  title: string;
  hypothesis: string;
  status: 'LITERATURE_REVIEW' | 'EXPERIMENTING' | 'SYNTHESIZING' | 'PUBLISHED' | 'ARCHIVED';
  domainId: string;
  reproducibilityManifest: {
    gitCommitSha: string;
    datasetSha384: string;
    seed: number;
    runtimeLockDigest: string;
  };
}

export interface KnowledgeNode {
  id: string;
  nodeType: 'CONCEPT' | 'PAPER' | 'CLAIM' | 'EXPERIMENT_RUN' | 'CODE_ARTIFACT';
  title: string;
  bodyMarkdown: string;
  embeddingVector?: number[]; // pgvector 1536-dim for semantic retrieval
  citations: string[];
  createdAtUtc: string;
}

export interface KnowledgeEdge {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  relation: 'SUPPORTS' | 'CONTRADICTS' | 'EXTENDS' | 'IMPLEMENTS' | 'DEPENDS_ON';
  confidence: number; // 0..1
}

export interface FsrsMemoryCard {
  id: string;
  knowledgeNodeId: string;
  prompt: string;
  answer: string;
  stability: number;      // FSRS-5 S (days until R=90%)
  difficulty: number;     // FSRS-5 D [1..10]
  elapsedDays: number;
  scheduledDays: number;
  reps: number;
  lapses: number;
  nextReviewUtc: string;
}
```

### 4.3 Subsystems & Workflows
1. **Spaced Repetition Learning Engine (FSRS-5):** Schedules technical concept and paper-claim cards using Free Spaced Repetition Scheduler (`stability`, `difficulty`, `retrievability = (1 + t / (9 * S))^-1`) directly linked to `KnowledgeNode` sources so every flashcard anchors back to primary derivations or code runs.
2. **Typed Property Knowledge Graph:** PostgreSQL adjacency tables + `pgvector` semantic similarity search + interactive D3 force/DAG neighborhood graph filtering by relation (`SUPPORTS`, `CONTRADICTS`, `IMPLEMENTS`).
3. **Reproducible Research Workflows:** Every experiment run logs immutable git commit hash, input dataset `SHA-384`, deterministic PRNG seed, container/lockfile digest, and outcome metrics before promoting claims into the knowledge graph.
4. **Strategic Development Dashboards:** Tracks weekly deep-work hours vs. competency targets, FSRS retention rate (`target >= 90%`), hypothesis resolution velocity, and literature-to-implementation conversion ratio.

---

## 5. Phased MVP Implementation Roadmap (12 Weeks)

| Phase | Weeks | Deliverables Across Suite | Verification & Exit Criteria |
| :--- | :---: | :--- | :--- |
| **Phase 1: Shared Core & Schemas** | 1–3 | Monorepo setup, `packages/contracts` Zod schemas, `crypto-attestation` SHA-384/ML-DSA stubs, Postgres/Prisma migrations, RBAC/Auth middleware. | `100%` contract test coverage; zero circular workspace dependencies. |
| **Phase 2: GIEN Supervisory MVP** | 4–6 | Live KPI telemetry engine (`S_sys..Δ_OSCAL`), DORA Art. 19 monitor, OSCAL 1.1.2 XML/JSON exporter, Role-Based UX, simulation watermark banner. | OSCAL validator passes; watermark visible on all views & exports. |
| **Phase 3: GIEN EGRC Fail-Closed Gate** | 7–9 | Evidence ingestion API, OPA/Rego WASM gate, GitHub Actions OIDC integration, SoD + Quorum WebAuthn approvals, append-only hash-chained audit log. | Fail-closed integration suite proves tampered/unsigned artifacts are blocked `100%`. |
| **Phase 4: Precision Research OS & Hardening** | 10–12 | Knowledge Graph + `pgvector` search, FSRS-5 engine, experiment reproducibility manifests, Playwright E2E suite, OpenTelemetry dashboards. | `< 150ms` p95 API latency; full CI/CD self-hosting through GIEN EGRC gates. |
