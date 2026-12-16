import re

exec_summary_path = "/app/applet/web-dashboard/src/pages/ExecutiveSummary.tsx"
with open(exec_summary_path, "r") as f:
    exec_content = f.read()

# Add useKillSwitchManager import if missing
if "useKillSwitchManager" not in exec_content:
    exec_content = "import { useKillSwitchManager } from '../hooks/useKillSwitchManager';\n" + exec_content

# We need to replace the old KPICard definition that hardcoded telemetry check
# First, let's remove the old KPICard entirely.
# It starts at "const KPICard = " and ends right before "export const ExecutiveSummary = () => {"
import re
kpicard_pattern = re.compile(r"const KPICard = \(\{ label, value, status, suffix = '' \}: any\) => \{.*?\n\};", re.DOTALL)
exec_content = re.sub(kpicard_pattern, "", exec_content)

# Define the new KPICard that takes `isBreach` as a prop
new_kpi_card = """
const KPICard = ({ label, value, status, suffix = '', isBreach }: any) => {
  const isSysCard = label === 'S_sys' && isBreach;
  const isPulsing = isBreach && (status === 'AMBER' || status === 'CRITICAL' || status === 'RED');
  const breachClass = isSysCard || isPulsing ? 'border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.5)] border-2 animate-pulse' : 'border-slate-800';
  return (
    <div className={`bg-slate-900 border p-4 rounded-xl flex flex-col justify-between ${status === 'AMBER' && !isBreach && !isSysCard ? 'glow-cyan' : ''} ${breachClass}`}>
      <div className="text-xs font-mono uppercase tracking-widest text-slate-400">{label}</div>
      <div className="mt-2 flex items-end gap-3"><span className="text-2xl font-mono font-medium text-slate-100">{value}{suffix}</span><StatusBadge status={status} size="sm" /></div>
    </div>
  );
};
"""

# Inject new KPICard before export const ExecutiveSummary
exec_content = exec_content.replace("export const ExecutiveSummary = () => {", new_kpi_card + "\nexport const ExecutiveSummary = () => {")

# Update ExecutiveSummary to pass isBreach
# Find `export const ExecutiveSummary = () => {` and add `const { isBreach } = useKillSwitchManager();` inside
exec_content = exec_content.replace(
    "export const ExecutiveSummary = () => {\n  const { showToast } = useToast();",
    "export const ExecutiveSummary = () => {\n  const { showToast } = useToast();\n  const { isBreach } = useKillSwitchManager();"
)

# Update KPICard calls
exec_content = exec_content.replace("<KPICard label=", "<KPICard isBreach={isBreach} label=")

with open(exec_summary_path, "w") as f:
    f.write(exec_content)
