t=$(mktemp -d) && paperboat example copy malachite/tank-lab --to "$t" >/dev/null && cp -a "$t/tank-lab/." . && rm -rf "$t"
