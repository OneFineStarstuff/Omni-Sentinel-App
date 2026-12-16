# Global AI Governance: Comparative Analysis & Mapping
**Classification:** TLP:GREEN

## 1. Framework Paradigms
The Omni-Sentinel architecture aligns across three major regulatory paradigms:
*   **Principles-Based (OECD, UN):** Focus on human rights, transparency, and accountability. Omni-Sentinel maps this via the AI Ethics Framework and XAI modules.
*   **Risk-Based (EU AI Act, NIST AI RMF):** Categorizes AI systems by risk level. Omni-Sentinel's S_sys metric and continuous OSCAL validation automate compliance for "High-Risk" tier categorization.
*   **Rights-Based (Proposed US Blueprint for an AI Bill of Rights):** Focuses on algorithmic discrimination and data privacy. Managed via our High-Assurance RAG and zkML pipelines.

## 2. Key Framework Mappings
| Framework | Focus | Omni-Sentinel Implementation |
| :--- | :--- | :--- |
| **EU AI Act** | Risk-tiering, Annex IV Conformity | Automated conformity-as-code generation; SDT stress drills. |
| **NIST AI RMF** | Map, Measure, Manage, Govern | G-SRI/C-SRI telemetry; Kill-switch hysteresis (Govern). |
| **ISO/IEC 42001** | AI Management Systems (AIMS) | PQC WORM Logger for immutable management audit trails. |
| **G7 Hiroshima** | Code of Conduct for advanced AI | EAIP Semantic Firewalls; Watermarking outputs. |

## 3. Implementation Challenges & Mitigations
*   **Challenge:** Regulatory divergence across jurisdictions.
*   **Mitigation:** The **OSCAL Engine** abstracts compliance requirements into unified, machine-readable control domains, allowing real-time mapping across varying international standards without codebase rewrites.
