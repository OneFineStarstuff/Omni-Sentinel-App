import re

sidebar_path = "/app/applet/web-dashboard/src/components/layout/Sidebar.tsx"
with open(sidebar_path, "r") as f:
    c = f.read()

# I need to find the ending and add `};` since we changed it to `() => { ... return (`.
if c.endswith(";"):
    c = c[:-1] + "\n};\n"
elif c.strip().endswith(");"):
    c = c.strip()[:-2] + ");\n};\n"
else:
    c = c + "\n};\n"

with open(sidebar_path, "w") as f:
    f.write(c)
