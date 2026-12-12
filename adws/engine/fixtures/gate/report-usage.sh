#!/bin/sh
# report-usage.sh — the stand-in that reports what it used, as a model command
# would (RFC-056 phase 2, the tests of the task controls): it writes its tokens
# to the file ADW_TASK_USAGE names, notes its launch, and passes.
[ -n "${ADW_GATE_COUNTER:-}" ] && echo "launch" >> "$ADW_GATE_COUNTER"
[ -n "${ADW_TASK_USAGE:-}" ] && printf '{"inputTokens":120,"outputTokens":30,"cachedTokens":10}' > "$ADW_TASK_USAGE"
echo "gate: ok, 150 tokens reported"
exit 0
