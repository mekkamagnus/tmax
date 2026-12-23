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

agent="${1:-}"
[ -n "$agent" ] || exit 0
[ -n "${TMAX_AGENT_SOCKET:-}" ] || exit 0
[ -n "${TMAX_AGENT_TERMINAL:-}" ] || exit 0
command -v tmaxclient >/dev/null 2>&1 || exit 0

tmaxclient --not-private -s "$TMAX_AGENT_SOCKET" --agent-report --agent "$agent" --terminal "$TMAX_AGENT_TERMINAL" >/dev/null 2>&1
exit 0
