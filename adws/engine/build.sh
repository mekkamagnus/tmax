#!/bin/sh
# build.sh — compiles the PureScript sources and makes the committed bundle.
# Usage: sh adws/engine/build.sh        (needs `spago`, `purs` 0.15.16 and `bun` on the PATH)
set -eu
cd "$(dirname "$0")"
# The bundle is committed: another compiler gives other bytes.
WANT=0.15.16
GOT=$(purs --version)
[ "$GOT" = "$WANT" ] || { echo "build.sh: purs $WANT makes the committed bundle; this machine has $GOT" >&2; exit 2; }
SET=$(sed -n 's/^    registry: //p' spago.yaml)
spago build
rm -f bundle/adw-replay.js bundle/.adw-replay.tmp.js
bun build --target=bun --sourcetype=module entry.js --outfile bundle/.adw-replay.tmp.js
# The second line says what made the bundle. Nothing else is added: no time, no path.
{ head -n 1 bundle/.adw-replay.tmp.js
  echo "// bundle/adw-replay.js — made by adws/engine/build.sh with purs $WANT and package set $SET. Do not edit it."
  tail -n +2 bundle/.adw-replay.tmp.js
} > bundle/adw-replay.js
rm -f bundle/.adw-replay.tmp.js
