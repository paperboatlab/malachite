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
sed -i 's/^name = .*/name = "Furuta Lab"/; s/^author = .*/author = "Mei"/' .paperboat/hub.toml
grep -q '^author = ' .paperboat/hub.toml || sed -i '/^name = /a author = "Mei"' .paperboat/hub.toml
paperboat package remove labnotes >/dev/null 2>&1 || true
paperboat package make labnotes templates/experiment.md templates/weekly-check.md --hub . --license CC-BY-4.0
rm -rf templates
paperboat package install --from ./packages/labnotes >/dev/null
grep -q '^\[packages\]' .paperboat/hub.toml || printf '\n[packages]\nlabnotes = "^0.1.0"\n' >> .paperboat/hub.toml
sed -i '/^\[packages\]/a julixplot = "^0.2.0"\noptimization = "^0.2.0"' .paperboat/hub.toml
