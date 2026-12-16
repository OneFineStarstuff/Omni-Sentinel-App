with open("/app/applet/README.md", "r") as f:
    content = f.read()

new_section = """#### 13. Web Dashboard Implementation Guide
Concrete implementation patterns for the React/TypeScript telemetry dashboard, covering D3.js visualization rules, Web Crypto/Audio/Speech API integrations for emergency UX, and high-assurance RAG governance components.
* **Location:** `/docs/WEB_DASHBOARD_IMPLEMENTATION_GUIDE.md`

"""

if "Web Dashboard Implementation Guide" not in content:
    content = content.replace("---", new_section + "---", 1)
    with open("/app/applet/README.md", "w") as f:
        f.write(content)
