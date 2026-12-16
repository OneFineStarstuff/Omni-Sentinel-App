import re

# 1. Update App.tsx
app_path = "/app/applet/web-dashboard/src/App.tsx"
with open(app_path, "r") as f:
    app_content = f.read()

new_imports = """import { RAGGovernanceDashboard } from './pages/RAGGovernance';
import { AgentInteroperabilityViewer } from './pages/AgentInteroperability';
import { EthicsAudit } from './pages/EthicsAudit';
"""

app_content = app_content.replace(
    "import { ErrorBoundary } from './components/ui/ErrorBoundary';",
    new_imports + "import { ErrorBoundary } from './components/ui/ErrorBoundary';"
)

new_routes = """            <Route path="rag" element={<RAGGovernanceDashboard />} />
            <Route path="eaip" element={<AgentInteroperabilityViewer />} />
            <Route path="ethics" element={<EthicsAudit />} />
"""

app_content = app_content.replace(
    '<Route path="stacks" element={<GovernanceStacks />} />',
    '<Route path="stacks" element={<GovernanceStacks />} />\n' + new_routes
)

with open(app_path, "w") as f:
    f.write(app_content)


# 2. Update Layout.tsx (Add ControlPanel and usePDoomMonitor)
layout_path = "/app/applet/web-dashboard/src/components/layout/Layout.tsx"
with open(layout_path, "r") as f:
    layout_content = f.read()

layout_content = layout_content.replace(
    "import { BottomStatusBar } from './BottomStatusBar';",
    "import { BottomStatusBar } from './BottomStatusBar';\nimport { ControlPanel } from '../ui/ControlPanel';\nimport { usePDoomMonitor } from '../../hooks/usePDoomMonitor';"
)

layout_content = layout_content.replace(
    "export const Layout = () => (",
    """export const Layout = () => {
  usePDoomMonitor(30.0);
  return (
"""
)
layout_content = layout_content.replace(
    "  </div>\n);",
    "    <ControlPanel />\n  </div>\n);\n}"
)

with open(layout_path, "w") as f:
    f.write(layout_content)


# 3. Update Sidebar.tsx
sidebar_path = "/app/applet/web-dashboard/src/components/layout/Sidebar.tsx"
with open(sidebar_path, "r") as f:
    sidebar_content = f.read()

sidebar_content = sidebar_content.replace(
    "import { Shield, Activity, Lock, Key, FileCheck, MonitorPlay, Layers } from 'lucide-react';",
    "import { Shield, Activity, Lock, Key, FileCheck, MonitorPlay, Layers, Database, Network, Scale } from 'lucide-react';"
)

new_links = """  { path: '/rag', label: 'RAG Governance', icon: Database },
  { path: '/eaip', label: 'Agent Interop', icon: Network },
  { path: '/ethics', label: 'Ethics Audit', icon: Scale },
"""

sidebar_content = sidebar_content.replace(
    "{ path: '/stacks', label: 'Governance Stacks', icon: Layers },",
    "{ path: '/stacks', label: 'Governance Stacks', icon: Layers },\n" + new_links
)

with open(sidebar_path, "w") as f:
    f.write(sidebar_content)

