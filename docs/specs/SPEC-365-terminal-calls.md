# SPEC-365 — Terminals and their calls (#365, first slice; RFC-042 §2 and §6)

**Part A of the hosting layer.** Branch `issue-365`, from `origin/main` at `972d04ef` (2026-11-30). Order: `HOST-ORDER.md`.

**Related:** [RFC-042](../rfcs/RFC-042-agent-aware-workspaces.md) (§2 what exists, §6 the control surface), [RFC-047](../rfcs/RFC-047-daemon-as-agent-control-surface.md) (§2.8 the calls, §4.9 the window policy), [ADR-0195](../adrs/ADR-0195-workspace-shell-project.md) (the shell mode; it allows `$SHELL` only), #365, #394, #395, #396, #397 (the four terminal faults of the trial; the burn-down), #351 (the exit status of a terminal; the burn-down)

## 1. Goal

A lead can drive agents that sit in terminals of one editor, from a program, with no tab in existence: it starts a terminal with a command and a folder, sends text and keys to it by its id, reads its screen as text, waits for a line on it, lists the terminals, makes one the terminal the frame shows, and closes it.

A user who types `tmax file` gets the same window as before.

## 2. Who uses it

| Who | How |
|---|---|
| A lead, a program, an agent inside a terminal of tmax | `tmaxclient --terminal-…`, or `tmax --terminal-…` (the launcher passes the flag to the client and starts no editor), or the JSON-RPC call itself over the socket |
| T-Lisp, in the editor | the primitives of §5.2 and the two functions of §5.3 |
| A human at a keyboard | nothing new: `SPC !` and `C-\` are as before |

## 3. What exists today (read in the code at `972d04ef`)

It is the table of RFC-042 §2. Four rows matter here.

- The manager spawns `$SHELL` only (`src/core/terminal-manager.ts:57-63`); the primitive is `(shell "cwd")` (`src/editor/api/shell-ops.ts:29-40`).
- `shell-send` writes into any terminal and nothing checks who calls (`shell-ops.ts:46-60`). `shell-kill` is the same (`:89-99`).
- The table from a key to bytes is in the handler of the terminal mode only (`src/editor/handlers/terminal-handler.ts:13-57`), so no call can send a key as a key.
- One terminal is active in an editor: `*active-terminal*` in `shell.tlisp`, with a memo of its id in `src/editor/editor.ts:183-200`. Every frame in terminal mode shows that one (`src/server/server.ts:973-983`).

## 4. The decisions this part stands on

Quoted from the order; this part writes no other decision.

1. "A terminal in tmax": the agent inside tmax is a session (claude, codex) in a terminal of tmax.
2. The rule of the order: "a terminal is owned by the frame or the client that started it, and a client does not send keys into a terminal of another unless the window policy allows it".
3. The window policy (RFC-047 §4.9): "a frame belongs to its client; … any key of the human takes the window back".
4. "You must make the frame show the terminal that receives the keys."
5. "The exit status of a terminal is not reliable today (#351): do not build on it."
6. Nothing of the mark of decision 6 (`--as human`, `--as agent`) is on main at `972d04ef`.

**On decision 6.** This part does not need the mark, so it does not wait for it. No call of this part allows a non-owner to feed a terminal: every feed that is not the owner's is refused (§5.1). The day the permission of the window policy exists, one function decides (`mayControlTerminal`, §5.1), and that function is where the mark is read.

**On ADR-0195.** It removed a `command` parameter of the terminal for a security review. Decision 1 above brings a command back. Who can call can already run any command (`make-process`, `shell-exec`), so a terminal with a command gives no new power to a caller; it gives the power a screen. Recorded in [ADR-0331](../adrs/ADR-0331-terminal-command.md).

## 5. The design

### 5.1 The owner of a terminal, and who may feed it

**Decided (2 and 3 above), as this part applies it:**

- A terminal started by a key pressed in a frame, by the connection of that frame, is owned by **the frame**.
- A terminal started by any other path is owned by **the calls**: a call over the socket, `eval`, a key with no frame.
- A call does not send keys into a terminal of a frame, and does not close it. That is the refused case: the window policy of today allows one thing, the keys of the frame itself, and no call.
- Keys pressed in a frame by the connection of that frame feed and close any terminal. That is "a frame belongs to its client" and "any key of the human takes the window back": the window of a human is never a dead window.
- Reading is free for everybody: list, read, wait, and the making of a terminal the one a frame shows. "Reading is not typing" (RFC-047 §4.9 (1)).

**PROPOSED** (the lead brings it to the user; one function changes if it is overruled): a terminal started by a call belongs to *the calls* as one owner, not to the one connection that made the call. Reason: each `tmaxclient` command is a new connection, so with an owner per connection the second command of a program could never reach the terminal the first one started. The connection that started a terminal is not kept.

One function holds the rule, `mayControlTerminal` in `src/core/terminal-owner.ts`, and the three ways bytes reach a terminal go through it: a key of a frame, `eval` of `(shell-send …)`, and the calls of this part. The function reads the scope of the evaluation (`src/tlisp/evaluation-scope.ts`), which gains one fact: `frameKey`, true for a key pressed in a frame by the connection of that frame.

A refusal is said: the call gets an error that names the terminal and its owner; a key that is refused puts the same sentence in the status line of the frame.

**Limits, written down.**

- The one-process editor (`tmax file` with no daemon) has no frame and no connection. A terminal started there is owned by the calls, and its keys and a call on its socket feed it alike. The local frame of RFC-047 step 8 (Question 21, decided) is what closes this.
- A call that names no frame reaches the active frame, as every call does today (RFC-047 §4.8). This part changes no rule of context.

### 5.2 The primitives (TypeScript; `src/core/terminal-manager.ts`, `src/editor/api/shell-ops.ts`)

| Primitive | What it is | State today |
|---|---|---|
| `(shell "cwd")` | as before; the terminal is owned by a frame or by the calls (§5.1) | changed: records the owner |
| `shell-spawn` `(COMMAND ARGS CWD)` | starts COMMAND with ARGS in CWD, at the size the editor knows; gives the id | new |
| `shell-send` `(ID TEXT)` | as before, behind `mayControlTerminal` | changed |
| `shell-send-key` `(ID KEY)` | one key as the keyboard sends it: the table of `terminal-handler.ts`, moved to `src/editor/handlers/terminal-keys.ts`, beside the handler; a key it does not know is an error. A key of text is one character | new |
| `shell-kill` `(ID)` | as before, behind `mayControlTerminal` | changed |
| `shell-forget` `(ID)` | ends the terminal and removes it from the list | new |
| `shell-get-lines` `(ID)` | as before | — |
| `shell-wait` `(ID PATTERN TIMEOUT-MS)` | waits for a row; gives `(row column)`, or the reason as a string (`timeout`, `exited`). On the sync evaluator the screen is looked at once and nothing is waited for | new, async |
| `shell-mark-active` | tells the editor that the active terminal changed, so its memo is dropped | new |

`spawn` of `src/core/pty.ts` takes a command and arguments already; it changes only by what the manager passes.

### 5.3 The functions (T-Lisp; `src/tlisp/core/commands/shell.tlisp`)

| Function | What it does |
|---|---|
| `shell-show` `(ID)` | makes ID the active terminal, enters the terminal mode, calls `shell-mark-active`; a terminal that does not exist is an error, and the frame does not move |
| `shell-close` `(ID)` | `shell-kill`, `shell-forget`; when ID was the terminal shown, `shell-exit` |

`shell-start` is not changed: #396 is its issue.

### 5.4 The calls (PROPOSED names and shapes; through the router and its guards like the calls that exist)

Every call takes the optional `frameId`. It names the frame that shows the terminal: it must be a frame of the calling connection, else the call is refused with "frame … belongs to another client". The rule is asked by all eight, the calls that only read included, so that one rule holds for the family. Without it the frame is the active one, as for every call that names none.

A terminal that does not exist is an error (`-32010`): "No terminal …". A parameter of the wrong type is `-32602`, as elsewhere; the field is named in `data.field`. A call that is refused because of the owner says so before it touches any frame.

| Call | Takes | Gives |
|---|---|---|
| `terminal-start` | `command` (string), `args` (strings, optional), `cwd` (optional), `frameId` | `{ terminal: info }`. The frame of the call shows the new terminal |
| `terminal-list` | `frameId` | `{ terminals: info[] }` |
| `terminal-send` | `id`, `text` | `{ id, shown: true, frameId? }`. The frame of the call shows the terminal |
| `terminal-send-key` | `id`, `key` (one key, named as `keypress` names it: `Enter`, `C-c`, `Up`, `y`) | the same as `terminal-send` |
| `terminal-read` | `id` | `{ id, lines, width, height, alive }`: the rows as plain text, no escape code, the blanks at the end of a row cut |
| `terminal-wait` | `id`, `pattern`, `timeoutMs` (optional) | on a match `{ id, met: true, row, column, waitedMs }`; else `{ id, met: false, reason, waitedMs }` with reason `timeout` or `exited` |
| `terminal-focus` | `id` | `{ id, shown: true, frameId? }` |
| `terminal-close` | `id` | `{ id, closed: true }`. When the frame showed that terminal, the frame leaves the terminal mode |

`info` is `{ id, pid, alive, command, args, cwd, cols, rows, owner, frameId?, shown }`; `owner` is `"frame"` or `"call"`, `frameId` is there for `"frame"`, and `shown` says whether the terminal is the one the editor shows now.

**The wait.** `pattern` is plain text, not a regular expression, that must be in one row of the screen read as `terminal-read` reads it. The screen is looked at when the call comes and at every piece of output after; the daemon serves its other requests meanwhile. The time: **10,000 ms by default, 30,000 ms at most** (the client of today gives up on a request after 30 s, `src/client/rpc-client.ts:87`); a longer wait is several calls. A wait that ends by its time, or because the process ended, is an answer and not an error. Row and column count from 0. Nothing in the wait reads an exit status (#351): only that the process ended, which `alive` tells today.

### 5.5 The commands (PROPOSED)

`tmaxclient`, and the same flags on `tmax` (the launcher passes them to the client and starts no editor, like `--capture`):

```
tmaxclient --terminal-list [--json]
tmaxclient --terminal-start [-C DIR] -- COMMAND [ARG...]     prints the id
tmaxclient --terminal-send ID TEXT
tmaxclient --terminal-key ID KEY          KEY as for --key: y, <Enter>, <C-c>, <Up>
tmaxclient --terminal-read ID             prints the screen
tmaxclient --terminal-wait ID PATTERN [--timeout MS]
tmaxclient --terminal-focus ID
tmaxclient --terminal-close ID
```

`--frame` goes to the call as its `frameId`. Exit codes: 0 when the call succeeded; `--terminal-wait` exits 1 when the wait ended without a match, and prints `{ … }` with `--json` and one line without; every other failure exits 1 with the error of the daemon.

## 6. Completion Criteria

Each one is checked by a test of §7.

- **C1.** `terminal-start` with a command, arguments and a folder starts that command in a pseudo-terminal in that folder and gives its id, its pid and its size. The command must be a string and the arguments must be strings (`-32602`).
- **C2.** `terminal-list` gives every terminal with the fields of `info`, and `owner` is `call` for one started by a call and `frame` with its `frameId` for one started by a key of a frame.
- **C3.** `terminal-send` brings the text to the process. After it the frame of the call is in the terminal mode and shows that terminal.
- **C4.** `terminal-send-key` brings the key to the process as the keyboard would: `Enter`, `C-c`, `Escape`, `Up`, and a letter. A key nobody knows is an error.
- **C5.** `terminal-read` gives the rows as plain text: no escape code, and the blanks at the end of a row cut.
- **C6.** `terminal-wait` gives the row and the column of the first row that holds the pattern, also when the line comes after the call; it gives `met: false` and `timeout` when the time passes, and `exited` when the process ends; another request is answered while one waits. `timeoutMs` above 30,000 or not a positive number is `-32602`.
- **C7.** `terminal-focus` makes the terminal the one the frame shows.
- **C8.** `terminal-close` ends the process, the terminal is gone from the list, and a frame that showed it is back in the normal mode.
- **C9.** A terminal of a frame: a call does not send into it and does not close it, by the call, by `eval` of `(shell-send …)`, and by a `keypress` that names the frame from another connection; each is refused with a sentence that names the owner. A key of the frame itself feeds it. A terminal of the calls takes the calls and the keys of a frame.
- **C10.** A `frameId` that names a frame of another connection is refused for `terminal-start`, `-send`, `-send-key`, `-focus` and `-close`.
- **C11.** The eight flags exist on `tmaxclient` and on `tmax`; `--terminal-wait` exits 1 without a match and 0 with one; a flag without its argument is an error.
- **C12.** `tmax file`: with no terminal the frame is the one of before; `SPC !` and `C-\` do what they did; the two terminals of a test of `shell-integration.test.ts` behave as before.
- **C13.** `bun run typecheck` (the four projects) is clean, and the tests of the part pass.

## 7. The tests

| File | What it proves |
|---|---|
| `test/unit/terminal-calls.test.ts` (new) | C1 to C10: an editor in the process of the test on a private socket, the calls over the socket, two connections for C9 and C10 |
| `test/unit/terminal-manager.test.ts` | the owner is recorded; `shell-wait` at the level of the manager |
| `test/unit/terminal-keys.test.ts` (new) | C4: the table, the same for the keyboard and for the call |
| `test/unit/terminal-owner.test.ts` (new) | C9: `mayControlTerminal`, every pair of owner and caller |
| `test/unit/shell-integration.test.ts` | `shell-show` and `shell-close`; the frame shows the terminal that `shell-show` names (the memo of the editor) |
| `test/unit/cli-terminal-flags.test.ts` (new) | C11: the flags, the exit code, the parameters sent |
| `test/unit/chore44-baseline-inventory.test.ts`, `editor-api-registry.test.ts`, `server-rpc-router.test.ts` | the inventories: 25 calls to 33, the primitives |

Every test is seen to fail before the change for the reason this spec gives, and the failure is kept in the report of the part.

Rules of the machine: every command of a test carries `TMAX_SOCKET=$(mktemp -d)/s TMPDIR=$(mktemp -d) HOME=$(mktemp -d)`, with `~/.gitconfig` copied in. No test touches the default socket.

## 8. The defects #394 to #397

This part depends on none of them and fixes none.

| Issue | Fault of the trial | This part |
|---|---|---|
| #394 | the first frame of the agent is drawn over the old text | untouched; a test of this part does not look at a first frame |
| #395 | the terminal is 80 by 23 and does not follow the window | untouched; a terminal of a call starts at the size the editor knows, as `SPC !` does |
| #396 | after `C-\`, `SPC !` starts a new terminal and the frame keeps the old one | untouched: `shell-start` is as before. The calls of this part keep the rule of decision 4 by `shell-show` and `shell-mark-active`. When #396 is fixed, its fix can be `shell-start` calling `shell-show` |
| #397 | text past the last column is lost | untouched; `terminal-read` reads what the screen holds |

## 9. What stays open

- The permission of the window policy (RFC-047 §4.9 (3): `agent-allow`, `request-frame`) and the mark of decision 6: no call may feed a terminal of a frame until they exist.
- `shell-resize` asks who calls nothing: it sends no key and closes nothing. It is not a call of this part.
- `eval` and `keypress` of the calls that exist: an `eval` that names the frame of another connection still reaches that frame, as every `eval` does today (it can run `(editor/commands/shell/shell-show "id")` and change what the frame shows). It cannot feed a terminal of that frame: the door refuses. Closing that way into a frame of another is RFC-047 step 13, not this part.
- The four inventories of the tests (`rpc-methods`, the primitives, the methods of the editor, the Markdown commands) are refrozen for the eight calls and the five primitives. Two rows of that test fail on main `972d04ef` as well (`Editor public method surface`, `Markdown public command inventory`); they fail the same way here.
- A read of the scrollback (#365; part E reads it).
- A terminal per frame or per tab: one terminal is active in an editor (part B).
- The state of an agent (#362; part C) and a wait for it (part D).
- A regular expression in `terminal-wait`, and a wait longer than the 30 s of the client.
- The launcher starts no editor for these flags: on a socket with no editor the call fails with the error of today. RFC-047 §4.1 asks whether `-e` should do the same.
