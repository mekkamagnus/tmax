#!/bin/sh
# slow-ok.sh — the stand-in that takes a moment: it notes its launch at once, waits, passes.
[ -n "${ADW_GATE_COUNTER:-}" ] && echo "launch" >> "$ADW_GATE_COUNTER"
sleep 0.4
echo "gate: ok, slowly"
exit 0
