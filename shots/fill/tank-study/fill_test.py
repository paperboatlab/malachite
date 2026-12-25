# Fill the tank to 5 cm with the pump, and keep the level and the flow.
import paperboat.results as results
from math import pi, sqrt

t, level, flow = [], [], []
now, total, dt = 0.0, 0.0, 0.5                         # cm, cm·s, s
for step in range(361):
    error = 5 - now
    total += error * dt
    pump = min(max(1.2 * error + 0.03 * total, 0), 2)  # l/min, 2 at most
    out = pi * 0.6**2 / 4 * sqrt(2 * 981 * now)        # cm³/s, valve of 0.6 cm
    t.append(step * dt)
    level.append(now)
    flow.append(pump)
    now += dt * (pump * 1000 / 60 - out) / 88          # the tank has 88 cm²

results.save("fill-test.pbr", {"t": t, "level": level},
             units={"level": "cm"}, title="Fill to 5 cm")
top = max(level)
print(f"At 5 cm after {t[next(i for i, h in enumerate(level) if h >= 5)]:.0f} s, "
      f"and {top - 5:.1f} cm too high at {t[level.index(top)]:.0f} s.")
