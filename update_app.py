with open("/app/applet/web-dashboard/src/App.tsx", "r") as f:
    app_content = f.read()

# Add imports
app_content = app_content.replace(
    "import { GovernanceStacks } from './pages/GovernanceStacks';",
    "import { GovernanceStacks } from './pages/GovernanceStacks';\nimport { ErrorBoundary } from './components/ui/ErrorBoundary';\nimport { NotFound } from './pages/NotFound';"
)

# Wrap in ErrorBoundary and add NotFound route
app_content = app_content.replace(
    "<ToastProvider>",
    "<ErrorBoundary>\n    <ToastProvider>"
).replace(
    "</ToastProvider>",
    "</ToastProvider>\n    </ErrorBoundary>"
)

app_content = app_content.replace(
    '<Route path="stacks" element={<GovernanceStacks />} />',
    '<Route path="stacks" element={<GovernanceStacks />} />\n            <Route path="*" element={<NotFound />} />'
)

with open("/app/applet/web-dashboard/src/App.tsx", "w") as f:
    f.write(app_content)
