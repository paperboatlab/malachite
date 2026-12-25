set -e
mkdir -p .paperboat
cat > .paperboat/hub.toml <<'EOT'
id = "h_filltankstudy1"
name = "tank-study"
schema = 3
author = "Mei"
created = "2026-11-24T09:00:00Z"
EOT
rm -rf "${PAPERBOAT_HOME:?}/hubs/h_filltankstudy1"
cat > "fill-by-script.md" <<'EOT'
---
created: 2026-11-24T09:30:00Z
author: Mei
---

# Fill by script

![[fill_test.py]]
EOT
