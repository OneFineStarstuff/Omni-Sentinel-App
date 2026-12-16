import os

layout_path = "/app/applet/web-dashboard/src/components/layout/Layout.tsx"
with open(layout_path, "r") as f:
    layout_content = f.read()

layout_content = layout_content.replace(
    ">>> KILL-SWITCH ENGAGED <<<",
    "&gt;&gt; KILL-SWITCH ENGAGED &lt;&lt;"
)
layout_content = layout_content.replace(
    ">> KILL-SWITCH ENGAGED <<",
    "&gt;&gt; KILL-SWITCH ENGAGED &lt;&lt;"
)

with open(layout_path, "w") as f:
    f.write(layout_content)

sidebar_path = "/app/applet/web-dashboard/src/components/layout/Sidebar.tsx"
with open(sidebar_path, "r") as f:
    sidebar_content = f.read()

print("SIDEBAR:", sidebar_content[-100:])

