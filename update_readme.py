with open("/app/applet/README.md", "r") as f:
    content = f.read()

new_docs = """
#### 5. AI Ethics and Bias Mitigation Framework
Defines the pre-, in-, and post-processing pipelines for ensuring algorithmic fairness and XAI constraints.
* **Location:** `/docs/AI_ETHICS_BIAS_MITIGATION_FRAMEWORK.md`

#### 6. Enterprise AI Agent Interoperability Protocol (EAIP)
Standardized JSON-LD schemas, Zero-Trust attestations, and semantic firewall routing for multi-agent ecosystems.
* **Location:** `/docs/EAIP_SPECIFICATION.md`

#### 7. C-Suite & Regulatory Briefing Materials
High-level strategic alignment summaries, ROI on safety, and proven incident response (DRILL-047) readouts.
* **Location:** `/docs/CSUITE_REGULATORY_BRIEFING.md`
"""

if "AI Ethics and Bias Mitigation Framework" not in content:
    content = content.replace("---", new_docs + "\n---", 1)
    with open("/app/applet/README.md", "w") as f:
        f.write(content)
