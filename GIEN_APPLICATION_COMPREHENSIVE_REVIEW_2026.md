# Comprehensive Review & Assessment — GIEN / Omni-Sentinel Application (2026)

> **Evidence Note:** Every finding below is grounded directly in the files present in this workspace snapshot. Where requested external artifacts are absent (e.g., `.git` history, `gien-platform` repository, or `PR #401` diff metadata), this report explicitly flags them as **NOT PRESENT IN WORKSPACE** rather than speculating.

---

## 1. Repository Inventory & `gien-platform` / PR #401 Status

| Category | Verified Count / Status | Key Artifacts Observed |
| :--- | :--- | :--- |
| **Git History & PR #401** | **NOT PRESENT (`NO_GIT`)** | No `.git` directory, no `gien-platform/` repo, and no `PR #401` diff/patch files exist in this workspace snapshot. All assessments reflect the current on-disk tree. |
| **Web Dashboard Pages** | **27 React pages** | `ExecutiveSummary.tsx` (~1,408 lines), `SystemicRiskTelemetry.tsx` (~1,122+ lines), `ComplianceRegulatoryMatrixPage.tsx` (~968 lines), `OSCALAndCompliancePage.tsx`, `PQCComplianceAudit.tsx`, `RiskForecaster.tsx`, `PromptArchitect.tsx`, etc. |
| **Web Components** | **44 analytics + 60 compliance** | Includes newly added `ImmutableWormAuditPanel`, `MonteCarloStressTestDashboard`, `ComplianceAuditTrendViewer`, `GsriAnomalyDrilldownModal`, `CrossDomainVulnerabilityMatrix`, `SeveritySourceFilterToolbar`, `AttackVectorAnomalyTimelineD3`, and `CriticalEventTickerBanner`. |
| **Python Automation & Verifiers** | **52 root scripts** | `sentinel_vardata_api.py`, `verify_pqc_worm_and_tee.py`, `pqc_worm_logger.py`, `pqc_worm_gap_validator.py`, `tee_tpm_attestation_monitor.py`, `gsri_realtime_alert_system.py`, `omni_sentinel_gsri_tee_monitor.py`, etc. |
| **CI Workflow** | **1 workflow present** | `.github/workflows/sentinel-ci-trust-backbone.yml` (runs on PR/push to `main` and every 30 min cron). |
| **Firebase / Deployment Config** | **Present (Firestore + Emulators)** | `firebase.json`, `firebase-blueprint.json`, `firebase-applet-config.json` (named Firestore DB + local emulator ports 8085/9099). |
| **Production Build Output** | **Passes (`tsc && vite build`)** | Single main JS bundle ~`6.88 MB` minified (~`1.51 MB` gzipped) — **0** uses of `React.lazy()` or Vite `manualChunks`. |

---

## 2. Architecture, Telemetry, Provenance & Evidence Integration

- **Strengths:**
  - End-to-end local verification bridge (`sentinel_vardata_api.py`) connects Python WORM/TEE verifiers to the browser's `RemediationWorkflowModal`.
  - Real-time hooks (`useSentinelStream.ts`) gracefully handle disconnected WebSocket endpoints with WebCrypto CSPRNG fallback telemetry.
  - `ImmutableWormAuditPanel.tsx` performs genuine WebCrypto **SHA-384** chained Merkle-DAG re-hashing with live tamper-detection proof testing.
- **Weaknesses:**
  - **Dual Streaming Architectures:** `ExecutiveSummary` uses `useSentinelStream.ts`, while `SystemicRiskTelemetry` separately uses `telemetryService.ts` + RxJS intervals. No live `ws://` server daemon ships inside `sentinel_vardata_api.py`.
  - **Mixed Provenance:** Static/simulated metrics (`96.4%`, `14,892 nodes`, `mldsa87_*` strings) sit beside live `vardata/` API responses without a universal card-level `LIVE` vs. `SIMULATED` badge contract.
  - **Script Overlap:** 52 root-level Python scripts contain overlapping G-SRI polling, alerting, and attestation sweeps, risking threshold drift.

---

## 3. UX, Accessibility, Export Features & Regulator-Reporting Flows

- **Strengths:**
  - Unified 4-tab global navigation (`components/layout/WorkspaceTabs.tsx`) and global `CriticalEventTickerBanner` surface critical G-SRI & TEE `PCR_MATCH` events across all operator terminals.
  - Rich multi-format exports: dedicated Security Brief PDF (`securityBriefPdfExporter.ts`), G-SRI Sparkline PDF, Audit PDF, OSCAL exports, and formula-injection-safe RFC 4180 CSV export (`complianceTelemetryCsvExporter.ts`).
  - ARIA `role="tablist"`, `role="dialog"`, `role="status"`, `aria-live="polite"`, and `Escape` modal dismissal are implemented on core interactive overlays.
- **Issues & Friction Points:**
  - **Chrome Stacking:** Operators see `TopBar` + `CriticalEventTickerBanner` + global `WorkspaceTabs` + draggable `react-grid-layout` bar + in-page `WorkspaceTabs` inside `ExecutiveSummary` and `SystemicRiskTelemetry`.
  - **Header Action Density:** Sticky toolbars hold 5–6 parallel export/action buttons instead of a consolidated export menu.
  - **Mobile / Narrow Viewport Usability:** Multi-column tables and `react-grid-layout` drag handles degrade on small viewports.

---

## 4. Security, Authorization Model, CI Pipeline & Deployment Mapping

- **Security & Authorization Findings:**
  - **Client-Side Role Switching (Critical Gap):** `GovernanceContext.tsx` defaults `role` to `'Regulator / Supervisory Authority'` purely in client React state (`useState`). It is a **persona/view switcher**, not server-enforced RBAC. Privileged actions (`RemediationWorkflowModal`, cluster isolation, emergency override) lack server-side authentication and audit identity binding.
  - **Simulated Post-Quantum Signatures:** `mldsa87_*` / `mldsa65_*` labels are SHA-384/deterministic placeholders rather than real `liboqs`/FIPS 204 cryptographic signatures.
  - **Safe CSV Handling:** `complianceTelemetryCsvExporter.ts` neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`).
- **CI Pipeline Assessment (`.github/workflows/sentinel-ci-trust-backbone.yml`):**
  - **Well-designed structure:** Runs Python strict gate (`ci/eu_ai_dora_trust_gate.py`), TEE sweep, PQC WORM commit/SLA check, continuous telemetry watchdog, `web-dashboard` `tsc && vite build`, OPA/Rego policy evaluation (`policy/eu_dora_ai_act.rego`), and uploads signed evidence artifacts every 30 minutes.
  - **Risk:** Verify that `ci/eu_ai_dora_trust_gate.py` and `policy/eu_dora_ai_act.rego` stay synchronized with the newly added frontend exporters and Python verifiers, and add automated Playwright/pytest assertions.
- **Deployment Mapping:**
  - Firestore config (`firebase.json`) targets a named database plus local emulators (`127.0.0.1:8085`, `9099`). There is no `Dockerfile` or `docker-compose.yml` in the workspace defining containerized hosting for `sentinel_vardata_api.py` + `web-dashboard/dist`.

---

## 5. Prioritized Roadmap & Acceptance Criteria

| Priority | Initiative | Acceptance Criteria |
| :--- | :--- | :--- |
| **P0 (Security)** | Enforce real auth & RBAC on remediation/containment actions | All `/remediate/*` endpoints require verified OIDC/Firebase ID tokens; unauthenticated requests return `401/403`; client role switcher is read-only preview or gated by claims. |
| **P0 (Performance)** | Code-split `App.tsx` with `React.lazy()` + Vite `manualChunks` | Initial JS entry chunk drops below `600 kB` minified (down from `~6.88 MB`); `d3`, `recharts`, `jspdf`, and `firebase` split into cacheable vendor chunks. |
| **P1 (Architecture)** | Unify live telemetry stream & add WebSocket publisher | Single `SentinelTelemetryProvider` feeds both `ExecutiveSummary` and `SystemicRiskTelemetry`; `sentinel_vardata_api.py` publishes live `ws://` frames on localhost. |
| **P1 (Maintainability)** | Consolidate 52 Python scripts into typed package | Active monitors merged into `sentinel_daemon/` with one YAML config; legacy scripts moved to `archive/`; zero duplicate threshold definitions. |
| **P1 (Provenance)** | Universal `LIVE` vs. `SIMULATED` badges + export guard | Every KPI card displays source tag; regulatory PDFs/CSVs include explicit machine-readable `data_provenance` column and require confirmation if simulated. |
| **P2 (UX)** | De-duplicate tab bars & collapse export buttons | Single contextual Export dropdown in sticky header; remove redundant in-page `WorkspaceTabs` chrome; pass Lighthouse accessibility audit ≥ 95. |
| **P2 (Crypto)** | Real FIPS 204 ML-DSA signing in backend | Replace `mldsa87_*` hash placeholders in `pqc_worm_logger.py` with `liboqs-python` or HSM PKCS#11 signature generation + automated verification tests. |
| **P2 (Testing)** | Automated E2E + unit test coverage | Playwright covers the 4 workspace tabs, `RemediationWorkflowModal`, `ImmutableWormAuditPanel` tamper test, and CSV/PDF exports; pytest covers `verify_pqc_worm_and_tee.py`. |

---

## 6. Open Questions for Product & Engineering Decisions

1. Where is the `gien-platform` repository / `PR #401` diff hosted so it can be audited directly alongside this workspace?
2. Which identity provider (Google Sign-In via Firebase Auth, enterprise OIDC/SAML, or mutual TLS client certs) should guard `RemediationWorkflowModal` and cluster-isolation actions?
3. Should the single consolidated backend runtime ship as a `Dockerfile` + `docker-compose.yml` pairing FastAPI (HTTP + WebSockets) with the Vite static bundle?
4. Do you want to keep `react-grid-layout` draggable containers or replace them with a simpler responsive CSS grid to eliminate vertical/nested-chrome friction?
5. Should regulatory exports hard-block when `PCR_MATCH=FALSE` or WORM gaps exist, or allow watermarked "DRAFT / NON-COMPLIANT" exports?
