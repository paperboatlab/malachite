#!/usr/bin/env bash
# take.sh [<name>...]: takes the scenes beside this script (all, or those named) and moves the pictures into
# ../docs/shots/. In a shell that sourced a copy's env.sh. A scene that fails is named at the end; the rest are taken.
set -uo pipefail
: "${PBD_NAME:?first: . <docs-next-env>/copies/<name>/env.sh}"
here=$(cd "$(dirname "$0")" && pwd)
names=("$@")
[ ${#names[@]} -gt 0 ] || { names=("$here"/*.scene.toml); names=("${names[@]##*/}"); names=("${names[@]%.scene.toml}"); }
mkdir -p "$here/../docs/shots"
. "$here/serve/serve.sh"
tmp=$(mktemp -d)
trap 'serve_down; rm -rf "$tmp"' EXIT
failed=()
for n in "${names[@]}"; do
  SECONDS=0
  scene=$here/$n.scene.toml dir=$here
  served=$(server_of "$n")
  if [ -n "$served" ] && ! serve_up "$n"; then
    serve_down; failed+=("$n"); echo "$n FAILED: its server"; continue
  fi
  # the code of a shared hub goes into a copy of the scene that is thrown away, never into the file
  if grep -q '"SHARE-CODE"' "$scene"; then
    sed "s/\"SHARE-CODE\"/\"$(share_code)\"/" "$scene" > "$tmp/$n.scene.toml"
    scene=$tmp/$n.scene.toml dir=$tmp
  fi
  if shots run "$scene" > /dev/null; then
    mv "$dir/$n-light.webp" "$dir/$n-dark.webp" "$here/../docs/shots/"
    # a scene with a line "# corners 14" is a window cut at its border: clear what lies outside it
    r=$(sed -n 's/^# corners \([0-9]*\)$/\1/p' "$scene")
    [ -z "$r" ] || bash "$here/corners.sh" "$r" "$here/../docs/shots/$n-light.webp" "$here/../docs/shots/$n-dark.webp"
    echo "$n ${SECONDS}s  light $(du -k --apparent-size "$here/../docs/shots/$n-light.webp" | cut -f1) KB, dark $(du -k --apparent-size "$here/../docs/shots/$n-dark.webp" | cut -f1) KB"
  else
    failed+=("$n"); echo "$n FAILED after ${SECONDS}s"
  fi
  [ -z "$served" ] || serve_down
done
[ ${#failed[@]} -eq 0 ] || { echo "failed: ${failed[*]}"; exit 1; }
