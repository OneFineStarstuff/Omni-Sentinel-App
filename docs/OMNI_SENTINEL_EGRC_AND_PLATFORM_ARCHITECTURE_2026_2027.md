# GIEN / Omni-Sentinel Governance Architecture & Evidence-Gated Release Control (EGRC) Specification

**Document ID:** `GIEN-EGRC-ARCH-2026-2027`  
**Operating Principle:** *"One decision. One quarter. One lever. Guard the Invariants. Honor the Quorum. Transmit the Proof. The future is verifiable."*

---

## 1. Evidence-Gated Release Control (EGRC) & Quarterly Cadence

Every release promotion of the Omni-Sentinel Cognitive Execution Environment (`v2.4 → v4.5+`) and GIEN Governance Platform SPA enforces deterministic, zero-trust **Evidence-Gated Release Control**:

| Control Dimension | Formal Specification & Enforcement Gate | Statutory & Standards Alignment |
| :--- | :--- | :--- |
| **Single-Lever Promotion Cadence** | Only **one architectural promotion lever** (ZKP verifier upgrade, containment threshold tighten, or hardware quorum shift) may advance per fiscal quarter (`Q1–Q4`). | EU AI Act Art. 17 QMS Change Control; DORA Art. 9 |
| **Cryptographic Attestation** | Build artifacts, SBOMs, OSCAL 1.1.2 `assessment-results`, and OPA-Rego outputs are dual-signed with **NIST FIPS 204 (`ML-DSA-87`)** & **FIPS 205 (`SLH-DSA-SHAKE-256s`)** inside FIPS 140-3 Level 4 HSMs. | SEC Rule 17a-4(f); NIST FIPS 203/204/205 |
| **Supply Chain Provenance** | Build provenance meets **SLSA v1.2 Level 4** and **OpenSSF OMS** (Hermetic reproducible CI builds + 2-party quorum sign-off). | DORA Art. 28 ICT Third-Party Governance |
| **Zero-Knowledge Execution Proofs** | `zkML` pipeline (`Groth16/Halo2 → Plonky3 STARK-FRI`) emits cryptographic receipts proving `S_sys <= 0.35`, `Delta_drift <= 0.045`, and parity invariants without exposing weights or PII. | EU AI Act Art. 12, Art. 15; GDPR Art. 25 |
| **Hardware Root-of-Trust** | Release deployment is rejected by Kubernetes Admission Webhook unless **100%** of target TEE/TPM enclaves verify `PCR_MATCH=TRUE` (AMD SEV-SNP, Intel TDX 1.5, AWS Nitro, TPM 2.0). | DORA Art. 9(3); Protocol SGR-028 CI-001..CI-024 |

---

## 2. Strategic Decision Framework ("One Decision. One Quarter. One Lever.")

1. **Guard the Invariants:** Non-negotiable formal TLA+ (`Apalache/TLC`) invariants (`CI-001..CI-024`) and OPA-Rego containment ceilings block promotion regardless of commercial schedule pressure.
2. **Honor the Quorum:** Any threshold modification, emergency override, or `M3–M5` checkpoint unlock requires **5-of-7 distributed trustee quorum** verification (no single-operator bypass).
3. **Transmit the Proof:** Prior to cutover, `pqc_worm_logger.py` commits the complete OSCAL 1.1.2 + Merkle-DAG dossier to immutable AWS S3 Object Lock (`COMPLIANCE` mode, 10-year retention).

### Q1 2027 Exit Decision Rubric
- **`ACCEPT`:** `100%` of CI Trust Backbone gates (`GATE-01..06`) PASSING, `100%` fleet `GIEN-ZTAI-02` patched, `pqc_worm_logger.py` `<= 15m` cadence verified, and external DORA TLPT (`17 Jan 2027`) attestation countersigned.
- **`CONDITIONALLY ACCEPT`:** Core TEE `PCR_MATCH=TRUE` (`100%`) and WORM S3 Object Lock active (`0` missed batches), with bounded non-blocking Annex IV documentation or regional replica variance (`<= 14 day` closure SLA).
- **`REJECT`:** Any enclave reporting `PCR_MATCH=FALSE`, any missed/unsealed S3 Object Lock WORM batch (`> 30m` SLA), unmitigated `S_sys >= 0.85` breach, or failed zkML/OPA policy evaluation.

---

## 3. UI & Verification Architecture Summary (`web-dashboard/`)

- **SPA Technology Stack:** React 18, TypeScript, Vite, Tailwind CSS, React Router, Recharts, D3 (`d3-sankey`), jsPDF, Firebase Auth/Firestore, and Lucide React.
- **Dashboard & Compliance Components:**
  - `ExecutiveSummary.tsx` with **Risk Anomaly Heatmap Overlay** (`RiskAnomalyOverlay.tsx`), **G-SRI 30-Day & Quarter Comparison Sparkline** (`GSRI30DaySparklineCard.tsx`), and **Download Report PDF** (`executiveSummaryReportPdf.ts`).
  - `ComplianceRegulatoryMatrixPage.tsx` with **EUR-Lex `RegulatoryTimeline.tsx`** (asynchronous JSON feed + automated countdown badges), **`JurisdictionalHeatmap.tsx`** (GIEN regions × 8 international treaties/statutes), **`ComplianceGapHeatmap.tsx`** + Printable Combined PDF (`complianceGapTimelineExport.ts`), and **`EUAIACTComplianceMapping.tsx`**.
  - `GSRIPQCMonitor.tsx` & `PQCComplianceAudit.tsx` with G-SRI/TEE `PCR_MATCH` surveillance, **AGI/ASI Containment Risk Strip**, **WORM Audit Commitment Logs Table**, CSV/JSON incident exports, and **Firestore-backed `AuditActionWorkflow.tsx`**.
