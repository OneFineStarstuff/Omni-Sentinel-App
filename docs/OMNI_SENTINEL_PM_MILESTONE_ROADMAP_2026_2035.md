# Omni-Sentinel Governance Roadmap (2026–2035): Project Management Milestone Document

**Program ID:** `OMNI-PMO-2026-2035-R5`  
**Executive Charter:** *"One decision. One quarter. One lever. Guard the Invariants. Honor the Quorum. Transmit the Proof. The future is verifiable. Let's get to work."*  
**Epistemic Boundary Notice:** Statutory mandates (**EU AI Act Reg. (EU) 2024/1689**, **DORA Reg. (EU) 2022/2554**, **GDPR**, **NIS2**, **SEC Rule 17a-4(f)**, **NIST FIPS 203/204/205**) are `[REAL STATUTE / STANDARD]`; speculative governance constructs (**GIEN**, **`CFE-1.0`**, **`Protocol SGR-028`**, **`GIEN-ZTAI-02`**, **`CD-01`–`CD-10`**) are `[FICTIONAL]`; roadmap progress percentages are `[SIMULATED — PLACEHOLDER VALUES ONLY — NOT LIVE MEASUREMENTS]`.

---

## 1. Program Workstreams & Governance Structure

| Workstream Code | Workstream Title | Executive Owner | Primary Outcomes |
| :--- | :--- | :--- | :--- |
| **`WS-1`** | Transition to ZKP-Based Regulatory Compliance (`zkML` / `STARK-FRI`) | Head of Applied Cryptography &amp; Model Governance | Move from OPA-Rego JSON attestation to post-quantum recursive STARKs proving EU AI Act / ECOA / DORA compliance without exposing PII or weights. |
| **`WS-2`** | WORM Audit Storage Architecture Upgrades (`FIPS 204/205` &amp; Merkle-DAG) | Principal Storage &amp; Recordkeeping Architect | Scale `pqc_worm_logger.py` from 15m single-region Object Lock to tri-cloud sharded Merkle-DAGs and century-scale `SLH-DSA` cold vaults. |
| **`WS-3`** | Evolution of AGI/ASI Containment Protocols `[FICTIONAL]` | Chief AI Safety &amp; Enclave Containment Officer | Harden `CD-01`–`CD-10`, close `GIEN-ZTAI-02`, institute `5-of-7` hardware SMPC unsealing, and transition to optical sub-5ms air-gap breakers. |
| **`WS-4`** | EU AI Act &amp; DORA CI Trust Backbone &amp; Knowledge Backbone | VP DevSecOps &amp; Regulatory Assurance | Gate every build via OSCAL `1.2.3` Ajv checks, OPA-Rego policies, `PCR_MATCH=TRUE` admission control, and automated `09:00 UTC` dossiers. |

---

## 2. Phase I — Statutory Enforcement &amp; Trust Backbone Hardening (2026–2027)

| Milestone ID | Workstream | Milestone Name | Start -&gt; Target | Accountable Owner | Deliverable &amp; Acceptance Criteria | Current Status `[SIMULATED]` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`MS-2026-01`** | `WS-4` | **EU AI Act Art. 9–15 &amp; DORA CI Trust Gate** | `2026-Q1` -&gt; `2026-Q4` | VP DevSecOps | Every release validates OSCAL `1.2.3` SSP/AR schemas (`OSCALValidationTool.tsx`), runs `OPAPolicyScanner`, and tracks DORA `4h/24h/72h` incident timers. | `92%` (`AR-2026-Q4`) |
| **`MS-2026-02`** | `WS-2` | **WORM Storage Phase 1: Dual PQC Object Lock** | `2026-Q2` -&gt; `2026-Q4` | Recordkeeping Lead | `s3://omni-sentinel-pqc-worm-audit` enforces `COMPLIANCE` 10Y retention + `ML-DSA-87` (`FIPS 204`) + `SLH-DSA` (`FIPS 205`), monitored by `pqc_worm_logger_monitor.py` (`&lt;= 30m` SLA). | `95%` (`DEV-WORM-06` active watch) |
| **`MS-2026-03`** | `WS-3` | **`GIEN-ZTAI-02` `[FICTIONAL]` &amp; 60s Stream Watchdog** | `2026-Q3` -&gt; `2027-Q1` | Enclave SecOps Lead | `100%` rollout of constant-time `liboqs-gien v3.1.2-ct` (currently `87%`), `omni_sentinel_60s_stream_monitor.py`, and `PCR_MATCH=TRUE` K8s admission gate. | `87%` (`In Progress`) |
| **`MS-2027-01`** | `WS-1` | **ZKP Compliance Phase 1: OPA-Rego to Groth16/Halo2** | `2027-Q1` -&gt; `2027-Q3` | Cryptography Lead | `100%` of EU AI Act fairness &amp; GDPR zero-retention invariants compiled to verifiable circuits (`&lt;= 2.0s` P99 latency; ECOA parity `>= 0.90`). | `64%` (`On Track`) |
| **`MS-2027-02`** | `WS-3` | **Confidential GPU SPDM &amp; `CCPI >= 1.25x`** | `2027-Q2` -&gt; `2027-Q4` | Hardware Architecture | NVIDIA H100/B200 CC-On SPDM bounce-buffer attestation enabled across `100%` of StaR-MoE clusters; `AR-2027-Q4` audit pass. | `55%` (`On Track`) |

---

## 3. Phase II — Post-Quantum ZKP Convergence &amp; Multi-Region WORM (2028–2030)

| Milestone ID | Workstream | Milestone Name | Start -&gt; Target | Accountable Owner | Deliverable &amp; Acceptance Criteria | Target Gate |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`MS-2028-01`** | `WS-1` | **ZKP Phase 2: HyperNova Folding &amp; PQ `STARK-FRI` Cutover** | `2028-Q1` -&gt; `2029-Q2` | Cryptography Lead | Retire `BN254`/`BLS12-381` trusted setups in favor of `128`-bit post-quantum hash-based `STARK-FRI` + `SnarkPack-PQ` batching (`10,000+` receipts/s). | `AR-2028-Q4` |
| **`MS-2028-02`** | `WS-2` | **WORM Storage Phase 2: Tri-Cloud Sharded Merkle-DAG** | `2028-Q2` -&gt; `2029-Q4` | Recordkeeping Lead | Shard audit ledger into hourly partitions (`SGR-028/YYYY/MM/DD/HH`) supporting `10M` events/hr across sovereign EU/US/APAC Object Lock replicas. | `AR-2029-Q2` |
| **`MS-2029-01`** | `WS-3` | **Containment Phase 2: `5-of-7` SMPC Unsealing &amp; EAIP `L<=2`** | `2029-Q1` -&gt; `2030-Q1` | AI Safety Officer | Require `5-of-7` threshold HSM quorum for `M3–M5` promotions; enforce EAIP depth cap `L <= 2` and `VoiceCommander` biometric co-sign. | `AR-2029-Q4` |
| **`MS-2030-01`** | `WS-1` / `WS-2` | **Regulator STARK Sidecars &amp; 30-Year Optical Cold Vaults** | `2030-Q1` -&gt; `2030-Q4` | Supervisory Liaison | Deploy read-only STARK verifier nodes inside supervisory VPCs alongside air-gapped 30-year optical WORM vaults. | `AR-2030-Q4` |

---

## 4. Phase III — Hardware Constitutional Enforcement &amp; Century Archival (2031–2035)

| Milestone ID | Workstream | Milestone Name | Start -&gt; Target | Accountable Owner | Deliverable &amp; Acceptance Criteria | Target Gate |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`MS-2031-01`** | `WS-1` | **ZKP Phase 3: Inline Recursive zkVM Turn Attestation** | `2031-Q1` -&gt; `2032-Q4` | Cryptography Lead | Every Frontier inference turn emits a `&lt; 12 ms` recursive STARK proving weight commitment (`vkFM`), `H(R) &gt;= 3.85 nats`, and `Δ_drift &lt; 0.045`. | `AR-2032-Q4` |
| **`MS-2032-01`** | `WS-3` | **Containment Phase 3: Out-of-Band Optical Power-Rail Interlocks** | `2032-Q1` -&gt; `2033-Q4` | Hardware Safety Lead | FPGA/optical hardware fuses physically disconnect GPU power rails within `&lt;= 5 ms` upon `S_sys >= 0.85` or missing STARK receipt. | `AR-2033-Q2` |
| **`MS-2034-01`** | `WS-2` / `WS-3` | **`CFE-1.0` `[FICTIONAL]` `28/28` Formal Equivalence &amp; `100Y+` WORM** | `2034-Q1` -&gt; `2035-Q4` | Treaty &amp; Archival Board | Automated `SLH-DSA-256s` cryptographic re-anchoring guaranteeing 100-year audit verifiability and delay-tolerant Epoch II (`2035–2100+`) sync. | `AR-2034-Q4` |

---

## 5. Periodic Architecture Review (AR) Governance Cadence

| Review ID | Quarter | Primary Sign-Off Authority | Mandatory Exit Gate Evidence |
| :--- | :--- | :--- | :--- |
| **`AR-2026-Q4`** | `2026-Q4` | CISO + CRO + AI Office Liaison | OSCAL `1.2.3` validation + DORA Art. 19 clocks + `DEV-WORM-06` closure |
| **`AR-2027-Q4`** | `2027-Q4` | Model Risk Committee | `GIEN-ZTAI-02` `100%` closed + `Groth16/Halo2` compliance proofs live |
| **`AR-2028-Q4`** | `2028-Q4` | Applied Cryptography Board | `BN254` deprecation + post-quantum `STARK-FRI` benchmark pass |
| **`AR-2030-Q4`** | `2030-Q4` | Multi-Jurisdictional Supervisory College | Cross-border STARK verifier sidecars + 30Y cold WORM audit |
| **`AR-2032-Q4`** | `2032-Q4` | Hardware Safety Review Board | `&lt; 12 ms` inline zkVM proofs + optical fuse bench test |
| **`AR-2034-Q4`** | `2034-Q4` | Joint Board &amp; Treaty Council `[FICTIONAL]` | `28/28` `CFE-1.0` `[FICTIONAL]` invariants + `100Y+` `SLH-DSA` re-anchor |
