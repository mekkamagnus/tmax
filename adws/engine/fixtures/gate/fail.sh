#!/bin/sh
# fail.sh — the stand-in that fails: it notes its launch and exits with 3.
[ -n "${ADW_GATE_COUNTER:-}" ] && echo "launch" >> "$ADW_GATE_COUNTER"
echo "gate: failing on purpose" >&2
exit 3
