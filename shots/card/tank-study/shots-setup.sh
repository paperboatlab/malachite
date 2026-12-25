set -e
mkdir -p .paperboat
cat > .paperboat/hub.toml <<'EOF'
id = "h_cardtankstudy"
name = "tank-study"
schema = 3
author = "Mei"
created = "2026-11-24T09:00:00Z"
keep = "always"
ignore = ".paperboat/out/ out/ *.tmp"
EOF
rm -rf "${PAPERBOAT_HOME:?}/hubs/h_cardtankstudy"
cat > "drain-readings.md" <<'EOF'
---
created: 2026-11-24T09:10:00Z
author: Mei
---

# Drain readings

![[drain.csv]]
EOF
