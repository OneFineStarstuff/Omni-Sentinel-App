with open("/app/applet/README.md", "r") as f:
    content = f.read()

new_section = """#### 12. Master Implementation & Daily Operations Manual
A comprehensive synthesis covering daily DevSecOps implementation plans, alignment strategies across the TypeScript/Kotlin stacks, and real-time systemic risk monitoring methodologies.
* **Location:** `/docs/OMNI_SENTINEL_DAILY_IMPLEMENTATION_AND_BEST_PRACTICES.md`

"""

if "Master Implementation & Daily Operations Manual" not in content:
    content = content.replace("---", new_section + "---", 1)
    with open("/app/applet/README.md", "w") as f:
        f.write(content)
