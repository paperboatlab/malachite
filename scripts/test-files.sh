#!/usr/bin/env bash
# usage: scripts/test-files.sh browser|other : the test/*.test.ts that start a browser (startApp of test/browser.ts, or
# chromium itself), or the others; every file is in exactly one. CI runs the others before a merge and the browser's
# after it: TEST_FILES="$(scripts/test-files.sh other)" npm test
set -euo pipefail
cd "$(dirname "$0")/.."
case ${1:-} in
  browser) list=-l ;;
  other) list=-L ;;
  *) sed -n 2p "$0" >&2; exit 2 ;;
esac
grep -E -w "$list" 'startApp|chromium\.(launch|connect)' test/*.test.ts
