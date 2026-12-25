set -e
mkdir -p .paperboat
cat > .paperboat/hub.toml <<'EOF'
id = "h_plottankstudy"
name = "tank-study"
schema = 3
author = "Mei"
created = "2026-11-24T09:00:00Z"
keep = "always"
ignore = ".paperboat/out/ out/ *.tmp"
EOF
rm -rf "${PAPERBOAT_HOME:?}/hubs/h_plottankstudy"
cat > "drain-readings.md" <<'EOF'
---
created: 2026-11-24T09:10:00Z
author: Mei
---

# Drain readings

```julia
using JulixPlot

rows = [parse.(Float64, split(line, ",")) for line in readlines("drain.csv")[2:end]]
t, level = first.(rows), last.(rows)

fig = Figure(; size = (640, 320))
ax = Axis(fig[1, 1]; xlabel = "time [s]", ylabel = "level [cm]")
scatter!(ax, t, level; label = "measured")
lines!(ax, t, (sqrt(40) .- 0.0715 .* t) .^ 2; label = "model")
axislegend(ax)
fig
```
EOF
