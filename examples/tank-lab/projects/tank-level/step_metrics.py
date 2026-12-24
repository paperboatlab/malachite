# step_metrics.py: the step at 5 cm (runs/2026-11-17_14-01), read from its record: overshoot and settling time.
# `rows` stays in the session for what comes after (svgplot.py's Plot).
import csv
with open("runs/2026-11-17_14-01/level.csv") as f:
    rows = [(float(r["t"]), float(r["level"])) for r in csv.DictReader(f)]
peak = max(l for _, l in rows)
overshoot = (peak - 5.0) / 5.0
settled = next(t for t, _ in reversed(rows) if abs(_ - 5.0) > 0.1)
print(f"overshoot {overshoot:.1%}, settled after {settled - 10:.1f} s")
round(overshoot, 3)
