t=$(mktemp -d) && paperboat example copy malachite/tank-lab --to "$t" >/dev/null && cp -a "$t/tank-lab/." . && rm -rf "$t"
id=$(sed -n 's/^id = "\(.*\)"/\1/p' .paperboat/hub.toml) && rm -rf "${PAPERBOAT_HOME:?}/hubs/${id:?}"
mkdir -p templates
cat > templates/experiment.md <<'EOF'
---
kind: experiment
status: planned
tags: [tank-level]
---
# Experiment

What do you want to find out?

## Setup

- [ ] The tank is empty and the sensor reads 0
- [ ] The pump runs

## Result

## Conclusion
EOF
cat > templates/weekly-check.md <<'EOF'
---
kind: protocol
status: open
tags: [tank-level]
---
# Weekly check

The jobs for every Monday.

- [ ] Rinse the tank
- [ ] Zero the sensor
- [ ] Check the hoses
EOF
paperboat package remove labnotes >/dev/null 2>&1 || true
