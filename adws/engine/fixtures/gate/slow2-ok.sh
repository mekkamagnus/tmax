#!/bin/sh
# slow2-ok.sh — the stand-in that is still running while a test looks at it:
# it notes its launch at once, waits two seconds, passes.
[ -n "${ADW_GATE_COUNTER:-}" ] && echo "launch" >> "$ADW_GATE_COUNTER"
sleep 2
echo "gate: ok, after two seconds"
exit 0
