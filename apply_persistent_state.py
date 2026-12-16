exec_summary_path = "/app/applet/web-dashboard/src/pages/ExecutiveSummary.tsx"
with open(exec_summary_path, "r") as f:
    exec_content = f.read()

exec_content = exec_content.replace(
    "import { useKillSwitchManager } from '../hooks/useKillSwitchManager';",
    "import { useKillSwitchManager } from '../hooks/useKillSwitchManager';\nimport { usePersistentState } from '../hooks/usePersistentState';"
)

# Replace the array with a state-driven one
exec_content = exec_content.replace(
    "export const ExecutiveSummary = () => {",
    """export const ExecutiveSummary = () => {
  const [acknowledgedActions, setAcknowledgedActions] = usePersistentState<string[]>('acknowledged_actions', []);
  
  const handleAcknowledge = (id: string) => {
    if (!acknowledgedActions.includes(id)) {
      setAcknowledgedActions(prev => [...prev, id]);
      showToast(`Action ${id} acknowledged and logged.`);
    }
  };
"""
)

# Filter actions
exec_content = exec_content.replace(
    "{recommendedActions.map((action, i) => (",
    "{recommendedActions.filter(a => !acknowledgedActions.includes(a.id)).map((action, i) => ("
)

exec_content = exec_content.replace(
    "onClick={() => showToast(`Action ${action.id} acknowledged.`)}",
    "onClick={() => handleAcknowledge(action.id)}"
)

with open(exec_summary_path, "w") as f:
    f.write(exec_content)
