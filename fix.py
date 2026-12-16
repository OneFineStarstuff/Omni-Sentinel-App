import re
with open('app/src/main/java/com/example/omnisentinel/MainActivity.kt', 'r') as f:
    content = f.read()

replacement = """                    onClick = { 
                        showCriticalAlert = false
                        gSriData = listOf(0.60f, 0.61f, 0.60f, 0.59f, 0.60f, 0.62f, 0.61f, 0.60f, 0.59f, 0.60f) 
                    },"""

content = re.sub(r'onClick = \{ showCriticalAlert = false \},', replacement, content, count=1)

with open('app/src/main/java/com/example/omnisentinel/MainActivity.kt', 'w') as f:
    f.write(content)
