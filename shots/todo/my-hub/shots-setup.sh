t=$(mktemp -d) && paperboat example copy hubs/my-hub --to "$t" >/dev/null && cp -a "$t/my-hub/." . && rm -rf "$t"
id=$(sed -n 's/^id = "\(.*\)"/\1/p' .paperboat/hub.toml) && rm -rf "${PAPERBOAT_HOME:?}/hubs/${id:?}"
sed -i 's/^author = .*/author = "Mei"/' .paperboat/hub.toml
sed -i 's/^- \[ \] Numerics/- [x] Numerics/' todo.md
