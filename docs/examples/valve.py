"""How large a hole the open valve is like, from the readings in drain.csv."""
import csv
from math import pi, sqrt
from statistics import linear_regression

with open("drain.csv") as f:
    rows = [(float(r["time"]), float(r["level"])) for r in csv.DictReader(f)]

slope, _ = linear_regression([t for t, _ in rows], [sqrt(h) for _, h in rows])
hole = -slope * 88 / sqrt(981 / 2)  # in cm2, for a tank of 88 cm2
print(f"the valve acts like a hole of {10 * sqrt(4 * hole / pi):.1f} mm")
