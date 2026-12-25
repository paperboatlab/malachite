t=$(mktemp -d) && paperboat example copy malachite/tank-lab --to "$t" >/dev/null && cp -a "$t/tank-lab/." . && rm -rf "$t"
id=$(sed -n 's/^id = "\(.*\)"/\1/p' .paperboat/hub.toml) && rm -rf "${PAPERBOAT_HOME:?}/hubs/${id:?}"
# the two boxes at the right a little further off, so that the arrows' words fit before them
sed -i 's/"x":704/"x":728/' projects/tank-level/notes/diagrams/tank-characterisation-v2-1.diagram.svg
