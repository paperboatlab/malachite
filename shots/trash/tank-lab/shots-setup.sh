t=$(mktemp -d) && paperboat example copy malachite/tank-lab --to "$t" >/dev/null && cp -a "$t/tank-lab/." . && rm -rf "$t"
id=$(sed -n 's/^id = "\(.*\)"/\1/p' .paperboat/hub.toml) && rm -rf "${PAPERBOAT_HOME:?}/hubs/${id:?}"
sed -i 's/^author = .*/author = "Mei"/' .paperboat/hub.toml
node --input-type=module -e '
  const { Hub } = await import(process.env.PAPERBOAT_HOME + "/apps/malachite/server/hub.ts");
  const hub = new Hub(".");
  hub.trash("projects/tank-level/sweep.jl"); hub.trash("projects/tank-level/media/step-5cm.webm");
'
