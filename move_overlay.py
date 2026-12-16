# Layout.tsx update
layout_path = "/app/applet/web-dashboard/src/components/layout/Layout.tsx"
with open(layout_path, "r") as f:
    layout_content = f.read()

layout_content = layout_content.replace("import { EmergencyOverlay } from '../ui/EmergencyOverlay';\n", "")
layout_content = layout_content.replace("    <EmergencyOverlay />\n", "")

with open(layout_path, "w") as f:
    f.write(layout_content)

# App.tsx update
app_path = "/app/applet/web-dashboard/src/App.tsx"
with open(app_path, "r") as f:
    app_content = f.read()

app_content = app_content.replace(
    "import { Layout } from './components/layout/Layout';",
    "import { Layout } from './components/layout/Layout';\nimport { EmergencyOverlay } from './components/ui/EmergencyOverlay';"
)

app_content = app_content.replace(
    "<ToastProvider>",
    "<ToastProvider>\n      <EmergencyOverlay />"
)

with open(app_path, "w") as f:
    f.write(app_content)

