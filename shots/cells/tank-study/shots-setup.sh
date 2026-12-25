set -e
mkdir -p .paperboat
cat > .paperboat/hub.toml <<'EOF'
id = "h_celltankstudy"
name = "tank-study"
schema = 3
author = "Mei"
created = "2026-11-24T09:00:00Z"
keep = "always"
ignore = ".paperboat/out/ out/ *.tmp"
EOF
rm -rf "${PAPERBOAT_HOME:?}/hubs/h_celltankstudy"
cat > "drain-readings.md" <<'EOF'
---
created: 2026-11-24T09:10:00Z
author: Mei
---

# Drain readings

```python
import csv

with open("drain.csv") as f:
    rows = [(float(r["time"]), float(r["level"])) for r in csv.DictReader(f)]

print(len(rows), "readings, the last at", rows[-1][0], "s")
```

```python
half = next(t for t, level in rows if level <= rows[0][1] / 2)
print("half empty after", half, "s")
max(level for t, level in rows)
```
EOF
