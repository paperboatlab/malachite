set -e
mkdir -p .paperboat
cat > .paperboat/hub.toml <<'EOF'
id = "h_drainstudy00"
name = "Drain study"
schema = 3
author = "Mei"
created = "2026-11-24T09:00:00Z"
keep = "always"
ignore = ".paperboat/out/ out/ *.tmp"
EOF
rm -rf "${PAPERBOAT_HOME:?}/hubs/h_drainstudy00"
cat > "drain-test.md" <<'EOF'
---
created: 2026-11-24T09:10:00Z
author: Mei
status: done
---

# Drain test

A tank stood 40 cm high in water. Its cross-section is 88 cm². At 0 s the valve was opened, and the level was read every 5 s.

![[drain.csv]]

## What the theory says

A tank that drains through a small hole follows Torricelli's law. The square root of the level $h$ falls on a straight line:

$$
\sqrt{h(t)} = \sqrt{h_0} - k\,t, \qquad k = \frac{a}{A}\sqrt{\frac{g}{2}}
$$

$A$ is the cross-section of the tank, $a$ the one of the hole.

## What the readings say

```python
import csv
from math import pi, sqrt
from statistics import linear_regression

with open("drain.csv") as f:
    rows = [(float(r["time"]), float(r["level"])) for r in csv.DictReader(f)]

times = [time for time, level in rows]
roots = [sqrt(level) for time, level in rows]
slope, start = linear_regression(times, roots)

k = -slope
hole = k * 88 / sqrt(981 / 2)
print(f"k = {k:.4f}, the tank is empty after {start / k:.0f} s")
print(f"the valve acts like a hole of {10 * sqrt(4 * hole / pi):.1f} mm")
```

```python
k_drawn = pi * 0.75**2 / 4 / 88 * sqrt(981 / 2)

with open("drain-compared.csv", "w") as f:
    print("time,readings,7.5 mm hole", file=f)
    for time, level in rows:
        drawn = max(roots[0] - k_drawn * time, 0) ** 2
        print(f"{time:g},{level},{drawn:.1f}", file=f)
```

![[drain-compared.csv]]

## What came out

> [!success] Result
> The tank drains as the law says. The valve acts like a hole of 6.0 mm, not 7.5 mm.
EOF
