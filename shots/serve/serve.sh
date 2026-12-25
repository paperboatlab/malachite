# The servers of the scenes that open a running app (sourced by ../take.sh, in a copy's shell).
# serve_up <scene> starts what the scene needs and serve_down stops it. Fresh for every scene.

server_of() {
  case $1 in
    malachite-publish-a-book-result|malachite-read-a-hub-window) echo book ;;
    malachite-publish-on-a-website-embed) echo website ;;
    malachite-reader-settings-example) echo reader ;;
    malachite-manage-hubs-start) echo start ;;
    malachite-share-a-hub-sign-in|malachite-share-note|malachite-work-in-a-shared-hub-people|malachite-interface-bar|malachite-interface-log) echo share ;;
    malachite-write-an-algorithm-people) echo algorithm ;;
  esac
}

# the ports of the copy's scenes, the same ones the scene files name
ports="32041 32042 32043 32044"
listening() { ss -Htln "sport = :$1" | grep -q .; }

# wait_port <port>: until it answers
wait_port() {
  local i
  for i in $(seq 1 180); do listening "$1" && return 0; sleep 1; done
  echo "no server on port $1" >&2; return 1
}

serve_down() {
  [ -z "${actors_pid:-}" ] || { kill "$actors_pid" 2>/dev/null; wait "$actors_pid" 2>/dev/null; actors_pid=; }
  [ -z "${server_pid:-}" ] || { kill "$server_pid" 2>/dev/null; wait "$server_pid" 2>/dev/null; server_pid=; }
  local p i
  for p in $ports; do for i in $(seq 1 20); do listening "$p" || break; sleep 1; done; done
  # its copy of the rig guide too: malachite-set-contents-order-card puts one in the same place, and wants it free
  [ -z "${rig:-}" ] || { rm -rf "$rig"; rig=; }
}

# copy_folder <from under shots/> <to>: a fresh copy, set up
copy_folder() {
  rm -rf "$2"; mkdir -p "$(dirname "$2")"; cp -a "$here/$1" "$2"
  (cd "$2" && sh shots-setup.sh >/dev/null && rm shots-setup.sh)
}

# serve <port> <command...>: in the background; its output (which holds tokens) stays in a file of the copy
serve() {
  local port=$1; shift
  "$@" > "$HOME/.serve.log" 2>&1 < /dev/null &
  server_pid=$!
  wait_port "$port"
}

serve_up() {
  local scene=$1 p
  for p in $ports; do ! listening "$p" || { echo "port $p is taken" >&2; return 1; }; done
  case $(server_of "$scene") in
    book)
      rig="$HOME/Rig guide"
      copy_folder "book/Rig guide" "$rig"
      serve 32042 nice malachite "$HOME/Rig guide" --port 32042 ;;
    website)
      rig="$HOME/Rig guide"
      copy_folder "book/Rig guide" "$rig"
      rm -rf "$HOME/site"; mkdir -p "$HOME/site"
      nice malachite hub site "$HOME/Rig guide" "$HOME/site/guide" > /dev/null || return 1
      # the page of the guide that shows how: its first html block
      awk '/^```html$/{f=1;next} /^```$/{if(f)exit} f' "$here/../docs/guides/share/publish-on-a-website.md" > "$HOME/site/index.html"
      serve 32044 python3 -m http.server 32044 --bind 127.0.0.1 --directory "$HOME/site" ;;
    reader)
      local hub="$HOME/reader-example/Rig guide"
      rm -rf "$HOME/reader-example"; copy_folder "book/Rig guide" "$hub"
      sed -i 's/h_rigguide0000/h_rigexample00/' "$hub/.paperboat/hub.toml"
      mkdir -p "$hub/pictures" "$hub/drafts"
      cp "$here/../docs/examples/rig.svg" "$hub/pictures/"
      printf '# Ideas\n\nA second tank.\n' > "$hub/drafts/ideas.md"
      printf 'a,b\n1,2\n' > "$hub/drafts/values.csv"
      # the file the reference page shows
      awk '/^```toml$/{f=1;next} /^```$/{if(f)exit} f' "$here/../docs/reference/reader-settings.md" > "$hub/.paperboat/reader.toml"
      serve 32043 nice malachite "$hub" --port 32043 ;;
    start)
      local docs="$HOME/Documents/paperboat" h p
      rm -rf "$docs" "$HOME/Documents/notes" "$PAPERBOAT_HOME/hubs.toml" "$PAPERBOAT_HOME/recent.json"
      mkdir -p "$HOME/Documents/notes"
      printf '# Meeting with Tomas\n\nOrder two new hoses.\n' > "$HOME/Documents/notes/meeting.md"
      for h in my-hub tank-study "Furuta Lab"; do mkdir -p "$docs/$h"; paperboat hub new "$h" --in "$docs/$h" > /dev/null || return 1; done
      # the list of what was opened, newest first, written by hand: opening each would take a server each
      PB_HOME=$PAPERBOAT_HOME DOCS=$docs node -e '
        const fs = require("fs"), { PB_HOME: home, DOCS: docs, HOME } = process.env;
        const id = (n) => /id = "(.*)"/.exec(fs.readFileSync(`${docs}/${n}/.paperboat/hub.toml`, "utf8"))[1];
        const at = (day) => Date.parse(`2026-11-${day}T16:00:00Z`) / 1000;
        const hub = (n, day) => ({ kind: "hub", path: `${docs}/${n}`, hub: id(n), app: "malachite", at: at(day) });
        const note = { kind: "file", path: `${HOME}/Documents/notes/meeting.md`, app: "malachite", at: at(20) };
        const recent = [hub("Furuta Lab", 23), hub("tank-study", 22), note, hub("my-hub", 18)];
        fs.writeFileSync(`${home}/recent.json`, JSON.stringify({ version: 1, recent }));
      ' || return 1
      serve 32042 nice malachite --port 32042 ;;
    share)
      shared="$HOME/share/tank-lab"
      copy_folder "tank/tank-lab" "$HOME/share/tank-lab"
      # a cell that takes a while, for the running badge, and one in Pump check for the activity log
      local n="$HOME/share/tank-lab/projects/tank-level/notes"
      printf -- '---\ncreated: 2026-11-24T09:10:00Z\nauthor: Mei\n---\n\n# Settling time\n\n```python\nimport time\ntime.sleep(900)\n```\n' > "$n/settling-time.md"
      printf '\n```python\nprint("flow", 12 * 2.0, "ml/s")\n```\n' >> "$n/pump-check.md"
      [ "$scene" = malachite-interface-log ] || sed -i '/^```python$/,$d' "$n/pump-check.md"
      rm -f "$PAPERBOAT_HOME/malachite/share/$(share_key).code"
      serve 32042 nice malachite "$HOME/share/tank-lab" --share 127.0.0.2:32041 --share-cells --port 32042 || return 1
      wait_port 32041 || return 1
      sleep 5
      actors_up "$scene" ;;
    algorithm)
      shared="$HOME/share/tank-study"
      copy_folder "tank-study" "$shared"
      rm -f "$PAPERBOAT_HOME/malachite/share/$(share_key).code"
      serve 32042 nice malachite "$shared" --share 127.0.0.2:32041 --port 32042 || return 1
      wait_port 32041 || return 1
      sleep 5
      actors_up "$scene" ;;
  esac
}

share_key() { printf %s "$(realpath "${shared:-$HOME/share/tank-lab}")" | sha256sum | cut -c1-24; }
share_code() { cat "$PAPERBOAT_HOME/malachite/share/$(share_key).code"; }

# the other people of the shared hub, kept signed in until serve_down
actors_up() {
  case $1 in malachite-share-a-hub-sign-in) return 0 ;; esac
  local log="$HOME/.actors.log" i
  : > "$log"
  SHARE_CODE=$(share_code) nice node "$here/serve/actors.mjs" "$1" > "$log" 2>&1 &
  actors_pid=$!
  for i in $(seq 1 400); do
    grep -q '^ready$' "$log" && return 0
    kill -0 "$actors_pid" 2>/dev/null || break
    sleep 1
  done
  echo "the other people did not get there:" >&2; grep -v "^ " "$log" | head -5 >&2; return 1
}
