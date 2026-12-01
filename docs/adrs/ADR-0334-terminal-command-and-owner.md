# ADR-0334 — A terminal takes a command, and has an owner

**Issue:** #365 · **Spec:** [SPEC-365](../specs/SPEC-365-terminal-calls.md)
**Its number.** Written and graded as ADR-0331; it is ADR-0334 since the rebase of its landing on main, which had given 0331 to 0333 to #369 and #387 in the meantime. The commit messages of the landing say 0331: they name this record.

Status: accepted (items 1 to 6 with the spec; item 7 by the user, 2026-11-30) · **Date:** 2026-11-30 · **Part of:** the hosting layer of [RFC-042](../rfcs/RFC-042-agent-aware-workspaces.md) (part A)

**Landings.** This record comes with landing 1 of the spec (the owner rule, the manager and the primitives). The calls it names (`terminal-start`, `terminal-send`, `terminal-send-key`, `terminal-close`) are landing 2; the rule they follow is in landing 1. · **Part of:** the hosting layer of [RFC-042](../rfcs/RFC-042-agent-aware-workspaces.md) (part A)

## Context

[ADR-0195](ADR-0195-workspace-shell-project.md) removed the `command`
parameter of a terminal after a security review: only `$SHELL` was
spawned. That stood from the shell mode of SPEC-097 to 2026-11-30.

Two decisions of the user change what a terminal is for:

- "A terminal in tmax": the agent inside tmax is a session (claude,
  codex) in a terminal of tmax (2026-11-30). A terminal must start a
  command, not only a login shell.
- The rule of the hosting layer: "a terminal is owned by the frame or
  the client that started it, and a client does not send keys into a
  terminal of another unless the window policy allows it" (the order of
  the tab `host`). The window policy is RFC-047 §4.9, decided
  2026-11-29.

On main at `972d04ef`, `shell-send` wrote into any terminal and nothing
asked who calls. A call over the socket, by `eval`, could send keys into
the shell a human had opened with `SPC !`.

## Decision

1. **A terminal takes a command.** `terminal-start` and the primitive
   `shell-spawn` run a command with its arguments in a folder. The
   command is an array: no shell reads it, and no T-Lisp literal is
   built from it. `SPC !` is as before (`$SHELL`).
2. **The power is not new.** A caller that can make that call could
   already run any command (`make-process`, `shell-exec`,
   `shell-command`). The command gains a screen, not a right. The
   random id of ADR-0195 stays.
3. **A terminal has an owner.** `"call"` when a call, an `eval`, or a
   key with no frame started it; `{ frame }` when a key pressed in that
   frame by the connection of that frame did (`src/core/terminal-owner.ts`).
4. **One function holds the rule**: `mayControlTerminal`. A terminal of
   a frame is fed and closed by keys of a frame only; a terminal of the
   calls takes calls and keys of a frame alike. Keys pressed in a frame
   by its own connection always feed ("a frame belongs to its client";
   "any key of the human takes the window back"). Reading is free.
5. **One door for the bytes**: `sendToTerminal`
   (`src/editor/api/shell-ops.ts`). A key of a frame, `eval` of
   `(shell-send …)` and the calls `terminal-send`, `terminal-send-key`
   pass there. `shell-kill` and `shell-forget` ask the same function.
6. **The scope of an evaluation says when it is a key of a frame**:
   `frameKey` (`src/tlisp/evaluation-scope.ts`), true only for a key
   that the connection of a frame pressed in that frame. A `keypress`
   that names the frame of another connection is a call.
7. **A terminal started by a call belongs to the calls as one owner**,
   not to the connection that made the call. Decided by the user on
   2026-11-30 (the comment on #365). Reason: every `tmaxclient`
   command is a new connection; with an owner per connection, the
   second command of a program could never reach the terminal the first
   one started.

## Consequences

- The permission of the window policy (`agent-allow`, `request-frame`;
  RFC-047 §4.9 (3)) is not on main, and the mark `--as human` /
  `--as agent` is not either. Until they are, every feed of a terminal
  of a frame by a call is refused. The day they exist, they are read in
  `mayControlTerminal`, and nowhere else.
- The one-process editor has no frame and no connection: a terminal
  started there is owned by the calls, and a call on its socket feeds
  it. The local frame of RFC-047 step 8 (Question 21) closes this.
- #396 (`SPC !` after `C-\` starts a new terminal and the frame keeps
  the old one) is not changed here. The calls of SPEC-365 keep the rule
  "the frame shows the terminal that receives the keys" with
  `shell-show` and `shell-mark-active`; the fix of #396 can be
  `shell-start` calling `shell-show`.
- The exit status of a terminal is not reliable (#351): a wait reads
  only that the process ended (`alive`), never how.
