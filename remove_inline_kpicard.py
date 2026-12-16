import re

file_path = "/app/applet/web-dashboard/src/pages/ExecutiveSummary.tsx"
with open(file_path, "r") as f:
    content = f.read()

# Pattern to remove the inline KPICard definition
kpicard_pattern = re.compile(r"const KPICard = \(\{ label, value, status, suffix = '', isBreach \}: any\) => \{.*?\n\};\n?", re.DOTALL)
content = re.sub(kpicard_pattern, "", content)

# Add the import statement
if "import { KPICard }" not in content:
    content = content.replace(
        "import { StatusBadge } from '../components/ui/StatusBadge';",
        "import { StatusBadge } from '../components/ui/StatusBadge';\nimport { KPICard } from '../components/ui/KPICard';"
    )

with open(file_path, "w") as f:
    f.write(content)

