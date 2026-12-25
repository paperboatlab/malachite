set -e
mkdir -p .paperboat
cat > .paperboat/hub.toml <<'EOF'
id = "h_rigguide0000"
name = "Rig guide"
schema = 3
author = "Mei"
created = "2026-11-24T09:00:00Z"
keep = "always"
ignore = ".paperboat/out/ out/ *.tmp"
EOF
rm -rf "${PAPERBOAT_HOME:?}/hubs/h_rigguide0000"
cat > "index.md" <<'EOF'
---
created: 2026-11-24T09:10:00Z
author: Mei
---

# Rig guide

How we work with the water tank in room 2.14. Read the first page before you switch anything on.

```toctree
[[before-you-start]]
[[rig/index]]
[[step-test]]
```
EOF
mkdir -p "rig"
cat > "rig/index.md" <<'EOF'
---
created: 2026-11-24T09:10:00Z
author: Mei
---

# The rig

A pump fills the tank, a valve drains it, and a sensor measures the level.

```toctree
[[tank-and-pump]]
[[wiring]]
```
EOF
cat > "before-you-start.md" <<'EOF'
---
created: 2026-11-24T09:10:00Z
author: Mei
---

# Before you start

The pump breaks within a minute when it runs dry.

1. Fill the tank to 2 cm.
2. Check that the valve is open.
3. Switch on the amplifier, then the computer.
EOF
mkdir -p "rig"
cat > "rig/tank-and-pump.md" <<'EOF'
---
created: 2026-11-24T09:10:00Z
author: Mei
---

# Tank and pump

## Sizes

| Part | Value |
| --- | --- |
| Tank | 25 cm high, 20 cm² at the bottom |
| Pump | 12 V, 2 l/min |
| Valve | 6 mm, always fully open |

## Care

- Use distilled water. Tap water leaves a crust on the sensor.
- Rinse the tank every Friday, because dust blocks the pump.
EOF
mkdir -p "rig"
cat > "rig/wiring.md" <<'EOF'
---
created: 2026-11-24T09:10:00Z
author: Mei
---

# Wiring

The pump is on output 1 of the amplifier, the level sensor on input 3.

> [!warning] Don't swap the two plugs
> The sensor takes 5 V, and output 1 gives 12 V.
EOF
cat > "step-test.md" <<'EOF'
---
created: 2026-11-24T09:10:00Z
author: Mei
---

# Run a step test

1. Do the checks in [[before-you-start|Before you start]].
2. Set the level to 5 cm and wait 2 minutes.
3. Compare the overshoot with the last test. Under 10 % is fine.
EOF
