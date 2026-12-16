import re
import os

layout_path = "/app/applet/web-dashboard/src/components/layout/Layout.tsx"
with open(layout_path, "r") as f:
    layout_content = f.read()

# Add overlay to Layout.tsx
overlay_code = """
import { telemetry } from '../../data/mockData';

const EmergencyOverlay = () => {
  const isBreach = telemetry.s_sys >= 0.85;
  if (!isBreach) return null;
  return (
    <div className="fixed inset-0 z-50 pointer-events-none flex flex-col items-center justify-center bg-red-950/20">
      <div className="absolute inset-0 animate-pulse bg-red-900/10 pointer-events-none" />
      <div className="bg-red-950/90 border border-red-500 p-8 rounded-xl shadow-2xl shadow-red-900/50 flex flex-col items-center gap-4 animate-bounce">
        <h1 className="text-4xl font-mono font-bold text-red-500 tracking-widest uppercase">Tier 1 Containment Breach</h1>
        <div className="text-red-400 font-mono text-lg animate-pulse tracking-widest">>> KILL-SWITCH ENGAGED <<</div>
        <div className="text-red-300 font-mono text-sm">ELEVATED MODE FORCED ACROSS ALL PANELS</div>
      </div>
    </div>
  );
};
"""

# Inject after imports
layout_content = layout_content.replace(
    "import { BottomStatusBar } from './BottomStatusBar';",
    "import { BottomStatusBar } from './BottomStatusBar';\n" + overlay_code
)

# Inject <EmergencyOverlay /> inside the main div
layout_content = layout_content.replace(
    '<div className="flex flex-col h-screen overflow-hidden bg-slate-950 text-slate-200 selection:bg-cyan-900/50">',
    '<div className="flex flex-col h-screen overflow-hidden bg-slate-950 text-slate-200 selection:bg-cyan-900/50">\n    <EmergencyOverlay />'
)

with open(layout_path, "w") as f:
    f.write(layout_content)


sidebar_path = "/app/applet/web-dashboard/src/components/layout/Sidebar.tsx"
with open(sidebar_path, "r") as f:
    sidebar_content = f.read()

sidebar_content = sidebar_content.replace(
    "import { Shield, Activity, Lock, Key, FileCheck, MonitorPlay, Layers } from 'lucide-react';",
    "import { Shield, Activity, Lock, Key, FileCheck, MonitorPlay, Layers } from 'lucide-react';\nimport { telemetry } from '../../data/mockData';"
)

sidebar_content = sidebar_content.replace(
    'export const Sidebar = () => (',
    'export const Sidebar = () => {\n  const isBreach = telemetry.s_sys >= 0.85;\n  return ('
)
sidebar_content = sidebar_content.replace(
    '<div className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col shrink-0 hidden lg:flex">',
    '<div className={`w-64 bg-slate-900 border-r flex flex-col shrink-0 hidden lg:flex ${isBreach ? "border-r-4 border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.5)] z-40" : "border-slate-800"}`}>'
)
sidebar_content = sidebar_content.replace('</div>  </div>);', '</div>  </div>);\n};')

with open(sidebar_path, "w") as f:
    f.write(sidebar_content)


exec_summary_path = "/app/applet/web-dashboard/src/pages/ExecutiveSummary.tsx"
with open(exec_summary_path, "r") as f:
    exec_content = f.read()

# Add pulse logic to KPICard
exec_content = exec_content.replace(
    "const KPICard = ({ label, value, status, suffix = '' }: any) => (",
    """const KPICard = ({ label, value, status, suffix = '' }: any) => {
  const isBreach = telemetry.s_sys >= 0.85 && (status === 'AMBER' || status === 'CRITICAL' || status === 'RED');
  const isSysCard = label === 'S_sys' && telemetry.s_sys >= 0.85;
  const breachClass = isSysCard || isBreach ? 'border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.5)] border-2 animate-pulse' : 'border-slate-800';
  return ("""
)
exec_content = exec_content.replace(
    '<div className={`bg-slate-900 border border-slate-800 p-4 rounded-xl flex flex-col justify-between ${status === \'AMBER\' ? \'glow-cyan\' : \'\'}`}>',
    '<div className={`bg-slate-900 border p-4 rounded-xl flex flex-col justify-between ${status === \'AMBER\' && !isBreach && !isSysCard ? \'glow-cyan\' : \'\'} ${breachClass}`}>'
)
# Make sure to close the return block
exec_content = re.sub(
    r'(<StatusBadge status=\{status\} size="sm" /></div>\s*</div>\s*\);)',
    r'\1\n};',
    exec_content
)

with open(exec_summary_path, "w") as f:
    f.write(exec_content)

print("Applied Breach UI Updates")
