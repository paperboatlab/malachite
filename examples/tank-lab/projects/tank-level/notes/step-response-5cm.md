---
id: n_example0001
created: 2026-11-17T14:03:00Z
author: lab
project: tank-level
kind: experiment
status: in progress
due: 2026-11-28
tags: [tank, step, level-sensor]
---

# Step response at 5 cm

Second step test on the tank after recalibrating the level sensor (see [[protocol-level-sensor]]).
Setpoint from 0 to **5 cm**, pump limited to 60 %, PID gains from [[pump-check]].

![[tank-rig.jpg|The rig on bench 2: pump, tank, outlet valve, level sensor]]

## Model

The tank as a first-order lag, its level $h$ driven by the pump command $u$ with gain $K$ and time constant $\tau$:

$$
\tau \, \dot h(t) = -h(t) + K \, u(t), \qquad h(s) = \frac{K}{\tau s + 1} \, u(s)
$$

The run itself fits a damped second-order model better, the loop closed around the lag:

![[identify.jl]]

## Run

The step as the camera saw it (sped up from the record):

![[step-5cm.webm]]

The run's level, read from its record, overshoot and settling time:

![[step_metrics.py]]

A plot without any package: an object that draws itself as SVG. The `Plot(rows)` cell below needs
both cards above it to have run first: Note › Run all runs them in the note's order.

![[svgplot.py]]

```python
Plot(rows)
```

The same in Julia, once its image is pulled:

```julia
level = [parse(Float64, split(l, ",")[2]) for l in collect(eachline("../runs/2026-11-17_14-01/level.csv"))[2:end]]
println("peak ", round(maximum(level), digits = 2), " cm")
```

## Observations

- Overshoot about 9 %, settled about 38 s after the step ([[step_metrics.py]] above). Same shape as [[pump-check]] with the old sensor.
- Above 8 cm the sensor reads about 1.5 mm high: see [[sensor-drift]].
- Next: repeat at 10 cm for [[tank-characterisation-v2]].

> [!success] Within spec
> Under 10 % overshoot with the pump limited to 60 %.
