---
id: n_example0006
created: 2026-11-19T10:00:00Z
author: lab
project: tank-level
kind: protocol
status: open
due: 2026-12-05
tags: [tank, step]
---

# Tank characterisation v2

Step tests at three levels, now that the sensor is zeroed ([[protocol-level-sensor]]) and its drift
above 8 cm is known ([[sensor-drift]]). The first one is done: [[step-response-5cm]].

| Step | Setpoint [cm] | Pump limit | Gains | Status |
| :--- | ---: | ---: | :--- | :---: |
| 1 | 5 | 60 % | kp 40, ki 2 ([[pump-check]]) | done |
| 2 | 10 | 60 % | kp 40, ki 2 | open |
| 3 | 15 | 80 % | from [[sweep.jl]] | open |

Each step, in order:

![Diagram](diagrams/tank-characterisation-v2-1.diagram.svg)

The gains for step 3 come from the loop simulated and swept over them:

![[sweep.jl]]

> [!todo] Before step 3
> Raise the pump limit to 80 % and check that the outlet valve is fully open.
