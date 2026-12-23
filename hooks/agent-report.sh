#!/bin/sh
# agent-report.sh — the hook of tmax by which an agent reports itself (#811 piece 3; SPEC-811-the-agent-hooks.md).
# installed by tmax (agent-hooks-install); managed by tmax: a later install overwrites this file.
# Add custom hooks beside this file instead of editing it.
#
# The agent that calls this hook names itself in the first argument (claude, codex). The terminal of tmax that
# runs the agent names its daemon in the environment: TMAX_AGENT_SOCKET (the socket of that daemon) and
# TMAX_AGENT_TERMINAL (the id of the terminal) are set by the daemon on the terminal's pseudo-terminal, so the
# agent's children see them. Outside a terminal of tmax both are absent, and this hook writes nothing — it lives
# beside the hooks of the other integrations (herdr's among them), and neither reads the other.
#
# The hook JSON the agent writes on stdin is forwarded unparsed; the daemon reads it.
# A hook never fails its agent: whatever is missing or fails, this hook ends 0.

# End quietly, AFTER reading the JSON the agent writes: a hook that ends with its stdin unread makes the write
# of the agent fail (EPIPE — seen by the rows of this piece; Claude Code 2.1.329 shows nothing of it on its screen).
quiet() { cat >/dev/null 2>&1; exit 0; }

# The client of tmax is called by name: tmaxclient when it is on the PATH (a tree of sources), else the
# launcher tmax (the name a machine where tmax is installed has: it hands --agent-report to its client).
# Neither on the PATH: nothing is written.
client="$(command -v tmaxclient || command -v tmax)" || quiet

agent="${1:-}"
[ -n "$agent" ] || quiet
[ -n "${TMAX_AGENT_SOCKET:-}" ] || quiet
[ -n "${TMAX_AGENT_TERMINAL:-}" ] || quiet

"$client" --not-private -s "$TMAX_AGENT_SOCKET" --agent-report --agent "$agent" --terminal "$TMAX_AGENT_TERMINAL" >/dev/null 2>&1
exit 0
