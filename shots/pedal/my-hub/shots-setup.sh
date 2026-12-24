t=$(mktemp -d) && paperboat example copy hubs/my-hub --to "$t" >/dev/null && cp -a "$t/my-hub/." . && rm -rf "$t"
id=$(sed -n 's/^id = "\(.*\)"/\1/p' .paperboat/hub.toml) && rm -rf "${PAPERBOAT_HOME:?}/hubs/${id:?}"
sed -i 's/^author = .*/author = "Mei"/' .paperboat/hub.toml
# version <day> <file> <old> <new>: the change, kept as a version made on that day. Malachite passes no GIT_ variable on,
# so a "git" first on PATH dates the commit
gitdir=$(mktemp -d)
printf '#!/bin/sh\nGIT_AUTHOR_DATE="$DAY" GIT_COMMITTER_DATE="$DAY" exec %s "$@"\n' "$(command -v git)" > "$gitdir/git"
chmod +x "$gitdir/git"
version() {
  DAY="$1" PATH="$gitdir:$PATH" node --input-type=module -e '
    import fs from "node:fs"; import path from "node:path";
    const app = path.join(process.env.PAPERBOAT_HOME, "apps/malachite/server");
    const { Hub } = await import(app + "/hub.ts"); const { History } = await import(app + "/history.ts");
    const [file, from, to] = process.argv.slice(1);
    if (from) { const old = fs.readFileSync(file, "utf8"); if (!old.includes(from)) throw new Error(file + " has no " + from); fs.writeFileSync(file, old.replace(from, to)); }
    new History(new Hub(".")).save();
  ' "$2" "$3" "$4"
}
f=pedal/pedal.md
version 2026-11-20T18:00:00 $f "takes the highs off" "cuts the highs"
version 2026-11-21T11:20:00 $f "cuts the highs" "softens the highs"
version 2026-11-23T20:05:00 $f "softens the highs" "takes the highs off"
