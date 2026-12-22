---
id: n_example0005
created: 2026-11-10T08:00:00Z
author: lab
kind: project
status: open
---

# Tank level

A gravity-drained tank, its level held by a PID on the pump.

Experiments: [[step-response-5cm]], [[pump-check]]. Protocols: [[protocol-level-sensor]]. Issues: [[sensor-drift]].
Scripts, each a run card where a note needs it: [[calibrate.jl]] (the sensor), [[identify.jl]] (the step's model),
[[sweep.jl]] (the gains), [[step_metrics.py]] and [[svgplot.py]].
