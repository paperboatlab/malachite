set -e
mkdir -p .paperboat
cat > .paperboat/hub.toml <<'EOF'
id = "h_newtankstudy01"
name = "tank-study"
schema = 3
author = "Mei"
created = "2026-11-24T09:00:00Z"
EOF
rm -rf "${PAPERBOAT_HOME:?}/hubs/h_newtankstudy01"
cat > "valve-opening.md" <<'EOF'
---
created: 2026-11-24T09:10:00Z
author: Mei
---

# Valve opening

```algorithm
Algorithm: Find the valve opening
Input: the wanted flow q, a tolerance tol
Output: the opening x, from 0 to 1

a <- 0
b <- 1
while b - a > tol
  x <- (a + b) / 2
  set the valve to x and measure the flow f
  if f < q  // too little
    a <- x
  else
    b <- x
return x
```
EOF
cat > "sensor-bracket.md" <<'EOF'
---
created: 2026-11-24T09:20:00Z
author: Mei
---

# Sensor bracket

![[sensor-bracket.stl]]
EOF
cat > "fill-test.md" <<'EOF'
---
created: 2026-11-24T09:30:00Z
author: Mei
---

# Fill test

![[fill-test.pbr]]
EOF
