#!/usr/bin/env bash
# usage: scripts/with-app-toml.sh <malachite-<version>[-<platform>].tar.gz> : writes <the same>-app.tar.gz beside it, the
# archive with app.toml and examples/ that the package index names, and prints its path. A Paperboat before 0.13.0 refuses Malachite's
# app.toml, so the archive `paperboat app update` takes has none: it takes only the two plain names.
set -euo pipefail
cd "$(dirname "$0")/.."
archive=$(cd "$(dirname "$1")" && pwd -P)/$(basename "$1")
d=$(mktemp -d)
trap 'rm -rf "$d"' EXIT
tar -xzf "$archive" -C "$d"
top=$(echo "$d"/malachite-*)
cp -r app.toml examples "$top/"  # examples/: the index lists each as an example package
tar -czf "${archive%.tar.gz}-app.tar.gz" -C "$d" "$(basename "$top")"
echo "${archive%.tar.gz}-app.tar.gz"
