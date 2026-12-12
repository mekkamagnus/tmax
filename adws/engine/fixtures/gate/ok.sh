#!/bin/sh
# ok.sh — a harmless stand-in for a gate (RFC-056 phase 2, the tests of the gate stage):
# it notes its launch when ADW_GATE_COUNTER names a file, prints a line, and passes.
[ -n "${ADW_GATE_COUNTER:-}" ] && echo "launch" >> "$ADW_GATE_COUNTER"
echo "gate: ok"
exit 0
