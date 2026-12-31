t=$(mktemp -d) && paperboat example copy malachite/tank-lab --to "$t" >/dev/null && cp -a "$t/tank-lab/." . && rm -rf "$t"
id=$(sed -n 's/^id = "\(.*\)"/\1/p' .paperboat/hub.toml) && rm -rf "${PAPERBOAT_HOME:?}/hubs/${id:?}"
printf -- '# Level control review\n\nMei, bench 2\n\n---\n\n## The rig\n\n- Setpoint from 0 to 5 cm\n- Pump limited to 60 %%\n\n![[tank-rig.jpg]]\n\n---\n\n## One run\n\n![[fill-test.pbr]]\n' > 'Level control review.md'
