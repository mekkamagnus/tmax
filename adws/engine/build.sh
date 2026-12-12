#!/bin/sh
# build.sh — compiles the PureScript sources and makes the two committed bundles:
#   bundle/adw-replay.js  the read-only replay        (RFC-056 phase 1, entry.js)
#   bundle/adw-gate.js    the gate stage, opt-in      (RFC-056 phase 2, entry-stage.js)
# Usage: sh adws/engine/build.sh        (needs `spago`, `purs` 0.15.16 and `bun` on the PATH)
set -eu
cd "$(dirname "$0")"
# The bundles are committed: another compiler gives other bytes.
WANT=0.15.16
GOT=$(purs --version)
[ "$GOT" = "$WANT" ] || { echo "build.sh: purs $WANT makes the committed bundles; this machine has $GOT" >&2; exit 2; }
SET=$(sed -n 's/^    registry: //p' spago.yaml)
spago build
# One bundle: nothing else is added but the line that says what made it (no time, no path).
bundle() {
  OUT="bundle/$1"
  rm -f "$OUT" "bundle/.$1.tmp.js"
  bun build --target=bun --sourcetype=module "$2" --outfile "bundle/.$1.tmp.js" >/dev/null
  { head -n 1 "bundle/.$1.tmp.js"
    echo "// $OUT — made by adws/engine/build.sh with purs $WANT and package set $SET. Do not edit it."
    tail -n +2 "bundle/.$1.tmp.js"
  } > "$OUT"
  rm -f "bundle/.$1.tmp.js"
}
bundle adw-replay.js entry.js
bundle adw-gate.js entry-stage.js
