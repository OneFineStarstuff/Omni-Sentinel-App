with open("/app/applet/README.md", "r") as f:
    content = f.read()

new_docs = """
#### 8. AI Risk Assessment Methodology
Methodologies covering technical and societal risks, AGI containment risk, and real-time telemetry metrics (S_sys, p(doom)).
* **Location:** `/docs/AI_RISK_ASSESSMENT_METHODOLOGY.md`

#### 9. Global AI Governance Comparative Analysis
Mapping the Omni-Sentinel mesh against the EU AI Act, NIST AI RMF, ISO 42001, and OECD Principles.
* **Location:** `/docs/GLOBAL_GOVERNANCE_COMPARATIVE_ANALYSIS.md`

#### 10. AI-Driven Workflow Recommendation Engine
Architecture for context-aware recommendations, RLHF feedback loops, and personalized operator onboarding.
* **Location:** `/docs/WORKFLOW_RECOMMENDATION_ENGINE_ARCH.md`

#### 11. Advanced Prompt Architect Specifications
Design for prompt semantic versioning, persona inheritance, and injection-resistant template libraries.
* **Location:** `/docs/PROMPT_ARCHITECT_SPEC.md`
"""

if "AI Risk Assessment Methodology" not in content:
    content = content.replace("---", new_docs + "\n---", 1)
    with open("/app/applet/README.md", "w") as f:
        f.write(content)
