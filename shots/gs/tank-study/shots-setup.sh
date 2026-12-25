set -e
mkdir -p .paperboat
cat > .paperboat/hub.toml <<'EOF'
id = "h_gstankstudy"
name = "tank-study"
schema = 3
author = "Mei"
created = "2026-11-24T09:00:00Z"
keep = "always"
ignore = ".paperboat/out/ out/ *.tmp"
EOF
rm -rf "${PAPERBOAT_HOME:?}/hubs/h_gstankstudy"
cat > "drain-test.md" <<'EOF'
---
kind: note
status: done
tags: [tank]
created: 2026-11-24T09:10:00Z
author: Mei
---

# Drain test

The tank drains through a 6 mm hole. Level every 10 s.

## Result

```python
levels = [40, 31, 23, 17, 12]  # cm, one every 10 s
roots = [h ** 0.5 for h in levels]
rate = (roots[0] - roots[-1]) / 40
print(f"empty after {roots[0] / rate:.0f} s")
```

The valve was open: see [[Valve check]]
EOF
cat > "Valve check.md" <<'EOF'
---
kind: note
status: open
created: 2026-11-24T09:10:00Z
author: Mei
---

# Valve check

Fully open, 6 mm, checked with a gauge.
EOF
