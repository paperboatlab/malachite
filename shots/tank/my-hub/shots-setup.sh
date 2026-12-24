t=$(mktemp -d) && paperboat example copy hubs/my-hub --to "$t" >/dev/null && cp -a "$t/my-hub/." . && rm -rf "$t"
id=$(sed -n 's/^id = "\(.*\)"/\1/p' .paperboat/hub.toml) && rm -rf "${PAPERBOAT_HOME:?}/hubs/${id:?}"
