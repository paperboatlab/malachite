t=$(mktemp -d) && paperboat example copy malachite/tank-lab --to "$t" >/dev/null && cp -a "$t/tank-lab/." . && rm -rf "$t"
id=$(sed -n 's/^id = "\(.*\)"/\1/p' .paperboat/hub.toml) && rm -rf "${PAPERBOAT_HOME:?}/hubs/${id:?}"
sed -i 's/^author = .*/author = "Mei"/' .paperboat/hub.toml
n=projects/tank-level/notes
sed 's/kp 40, ki 2/kp 55, ki 3/' $n/pump-check.md > "$n/pump-check (Mei's conflicted copy 2026-12-01).md"
