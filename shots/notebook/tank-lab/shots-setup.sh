t=$(mktemp -d) && paperboat example copy malachite/tank-lab --to "$t" >/dev/null && cp -a "$t/tank-lab/." . && rm -rf "$t"
id=$(sed -n 's/^id = "\(.*\)"/\1/p' .paperboat/hub.toml) && rm -rf "${PAPERBOAT_HOME:?}/hubs/${id:?}"
n=projects/tank-level/notes
sed -i 's/^status: in progress$/status: done/' $n/step-response-5cm.md
grep -q '^status: done$' $n/step-response-5cm.md
sed -i '0,/^# Tank characterisation v2$/{s//&\n/}' $n/tank-characterisation-v2.md
cat > $n/step-response-10cm.md <<'EOF'
---
created: 2026-11-24T09:10:00Z
author: Mei
id: n_stepresp10cm
project: tank-level
kind: experiment
status: in progress
---

# Step response at 10 cm

The second step of [[tank-characterisation-v2]]: the setpoint goes from 0 to **10 cm**, with the gains from [[pump-check]].

## What to expect

The first step went over its setpoint by this much:

![[step_metrics.py]]

The second one should do the same. Above 8 cm the sensor reads 0.4 mm too much for each cm, see [[sensor-drift]].

```python
peak = 10 * (1 + overshoot)
shown = peak + 0.04 * (peak - 8)
print(f"peak {peak:.1f} cm, the sensor shows {shown:.1f} cm")
```

## Before the run

- [ ] Zero the sensor with [[protocol-level-sensor]]
- [ ] Open the outlet valve fully
- [ ] Limit the pump to 60 %

## Result

The level went up to 11.1 cm on the sensor and settled after 39 s. That fits the plan.
EOF
