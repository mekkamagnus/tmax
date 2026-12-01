# SPEC-365 — Terminals and their calls (#365, first slice; RFC-042 §2 and §6)

**Part A of the hosting layer.** Branch `issue-365`, from `origin/main` at `972d04ef` (2026-11-30). Order: `HOST-ORDER.md`.

**This branch is LANDING 1 of 3** (section 0). The calls of section 5.4 and the commands of section 5.5 are the next two landings: they are described here, and they are not in this branch.

**The record.** 2026-11-30: the user took the four proposals of this spec, each through a question with options; they are decided and in a comment on #365 (§4). The part was graded whole first (6, 8, 8 and 8 of 10 over four rounds; §10); then the user decided that a part too large for one reading is landed in pieces (section 0). Each piece is graded whole, from its own round 1.

**Related:** [RFC-042](../rfcs/RFC-042-agent-aware-workspaces.md) (§2 what exists, §6 the control surface), [RFC-047](../rfcs/RFC-047-daemon-as-agent-control-surface.md) (§2.8 the calls, §4.9 the window policy), [ADR-0195](../adrs/ADR-0195-workspace-shell-project.md) (the shell mode; it allows `$SHELL` only), #365, #394, #395, #396, #397 (the four terminal faults of the trial; the burn-down), #351 (the exit status of a terminal; the burn-down)

## 0. The three landings

By the decision of the user of 2026-11-30 ("smaller pieces"): a part too large for one reading is landed in pieces that each mean something on their own. Each piece is graded whole against this spec, with its own count of ten rounds, and lands on its own at 9. The order keeps a user of `tmax file` working after each.

| Landing | What it holds | Files | Its criteria |
|---|---|---|---|
| **1. The owner rule, the manager and the primitives** (this branch) | the key table; the owner of a terminal and who may feed it; the fact `frameKey` of the scope; the manager with the command, the owner and the wait; the primitives of section 5.2; the functions of section 5.3 | `src/core/pty.ts` (the door of every signal), `src/core/terminal-manager.ts`, `src/core/terminal-owner.ts`, `src/editor/handlers/terminal-keys.ts`, `src/editor/handlers/terminal-handler.ts`, `src/tlisp/evaluation-scope.ts`, `src/server/rpc/handlers/editing.ts` (the keypress stamps `frameKey`), `src/editor/api/shell-ops.ts`, `src/tlisp/core/commands/shell.tlisp`, `src/editor/editor.ts`, `src/editor/runtime/editor-api-context.ts`, `src/editor/tlisp-api.ts` | C9 whole; the tables of sections 5.2 and 5.3; the key table of C4; the wait of C6 at the level of the manager and of the primitive; C12; C13 |
| 2. The calls through the router | the eight calls of section 5.4, their guards, their sync | `src/server/rpc/types.ts`, `router.ts`, `handlers/terminals.ts`, `handlers/context.ts`, `src/server/server.ts` | C1 to C10 whole; C13 |
| 3. The commands of the client | the flags of section 5.5 on `tmaxclient` and on `tmax` | `src/client/terminal-flags.ts`, `src/client/cli.ts`, `src/cli/launcher.ts` | C11; C13 |

What a user of `tmax file` sees after landing 1: `SPC !` opens a terminal as before, and `C-\` leaves it as before. One thing changes, by the rule of the owner: a call, an `eval` of `(shell-send …)`, or a `keypress` that names the frame of another connection no longer sends keys into the terminal a frame opened at its keyboard; the frame says so in its status line. A terminal opened by a call belongs to the calls.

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

**The decisions of the user on the four proposals (2026-11-30, in a comment on #365).**

1. A terminal started by a call belongs to the calls as ONE owner. Reading is free for everybody. A terminal opened by `SPC !` belongs to its window, and a call does not type into it.
2. The names are those proposed: the calls `terminal-list`, `terminal-start`, `terminal-send`, `terminal-send-key`, `terminal-read`, `terminal-wait`, `terminal-show`, `terminal-close`, and the same as flags on `tmaxclient` and on `tmax`. (`terminal-focus` was proposed first; the call and its flag are `terminal-show`.)
3. The wait is 10 seconds by default and 30 at most.
4. One change to the proposal: the pattern of a wait is plain text by default, and a flag makes the pattern a regular expression. The name of the flag was left to this part: **`regex`** on the call and **`--regex`** on the command line. It is the one name this part chose.

**On decision 6.** This part does not need the mark, so it does not wait for it. No call of this part allows a non-owner to feed a terminal: every feed that is not the owner's is refused (§5.1). The day the permission of the window policy exists, one function decides (`mayControlTerminal`, §5.1), and that function is where the mark is read.

**On ADR-0195.** It removed a `command` parameter of the terminal for a security review. Decision 1 above brings a command back. Who can call can already run any command (`make-process`, `shell-exec`), so a terminal with a command gives no new power to a caller; it gives the power a screen. Recorded in [ADR-0334](../adrs/ADR-0334-terminal-command-and-owner.md).

## 5. The design

### 5.1 The owner of a terminal, and who may feed it

**Decided (2 and 3 above), as this part applies it:**

- A terminal started by a key pressed in a frame, by the connection of that frame, is owned by **the frame**.
- A terminal started by any other path is owned by **the calls**: a call over the socket, `eval`, a key with no frame.
- A call does not send keys into a terminal of a frame, and does not close it. That is the refused case: the window policy of today allows one thing, the keys of the frame itself, and no call.
- Keys pressed in a frame by the connection of that frame feed and close any terminal. That is "a frame belongs to its client" and "any key of the human takes the window back": the window of a human is never a dead window.
- Reading is free for everybody: list, read, wait, and the making of a terminal the one a frame shows. "Reading is not typing" (RFC-047 §4.9 (1)).

**Decided by the user (2026-11-30, §4):** a terminal started by a call belongs to *the calls* as one owner, not to the one connection that made the call. Reason: each `tmaxclient` command is a new connection, so with an owner per connection the second command of a program could never reach the terminal the first one started. The connection that started a terminal is not kept.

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
| `shell-send-key` `(ID KEY)` | one key as the keyboard sends it: the table of `terminal-handler.ts`, moved to `src/editor/handlers/terminal-keys.ts`, beside the handler; a key it does not know is an error. A key of text is one character. A key comes by its name (`Enter`, `C-c`) or as `keypress` gives it (`\r` is `Enter`, `\x1b` is `Escape`): `keyName`, one place. An Alt key (`M-x`), the rule of #399, is in the same table: the keyboard and the primitive send Escape and the byte | new |
| `shell-kill` `(ID)` | ends the process, behind `mayControlTerminal`; the terminal stays in the list. The process is asked to end the way a terminal that closes asks (SIGHUP; a shell saves its history and goes); a process that has not exited a second later is made to end (SIGKILL). The end is sure, and no signal ever follows a process that is gone (the door of every signal, below). Before, SIGTERM alone, which the shell of a user ignores: the flag said ended and the process ran on | changed |
| `shell-forget` `(ID)` | ends the process as `shell-kill` does, and removes the terminal from the list | new |
| `shell-get-lines` `(ID)` | as before | — |
| `shell-wait` `(ID PATTERN TIMEOUT-MS)` | waits for a row that holds PATTERN as plain text; gives `(row column)`, or the reason as a string (`timeout`, `exited`). An empty PATTERN is refused (an error, on both evaluators), as the call `terminal-wait` refuses it: an empty text is in every row, and a wait for it says nothing. It waits in an `async-let` binding, as every primitive that waits. Anywhere else the screen is looked at once and nothing is waited for, and the answer is one of the same two: `(row column)` when the row is there; else `exited` when the process has ended and `timeout` when it has not. The screen is looked at before the question "has the process ended?": a row that an ended process left is found | new, async |
| `shell-mark-active` | tells the editor that the active terminal changed, so its memo is dropped | new |

`spawn` of `src/core/pty.ts` takes a command and arguments already.

**The door of every signal (`PTYHandle.kill`, `src/core/pty.ts`).** A number of a process is given to another process when the first is reaped. Bun records the exit of the process it started when it reaps it (`exitCode` or `signalCode` is set then, and not before, even when the process holds a signal). So every signal of this landing goes through one door, and the door asks that record at the moment of the signal: **nothing is sent to a process once Bun has recorded its exit.** While Bun has not, the number is still the one of the process started here. The code Bun gives at the `exit` of the terminal is a status of the terminal, not of the process: it is not asked. On this machine (Bun 1.4.5) the handle of a process does not refuse a signal after the exit, and has no `killable`: the record is the only evidence, and the door is where it is read.

In the manager, a request to end without a signal starts a **graceful end**: the process is asked through the door (SIGHUP), the terminal is marked ended, and one making-to-end is set to the terminal (SIGKILL through the door a second later). While a graceful end is under way, from the request until Bun records the exit of the process, no other request signals anything more, whether or not it names a signal: the handle of the making-to-end is the evidence, and it stays after the making-to-end has gone out; the exit of the process drops it. A process whose exit Bun has recorded is asked nothing, and no making-to-end starts for it. `forget` and `destroy` end the process the same way. A request that names a signal while no end is under way is one request: that signal alone, nothing after it, and it starts no graceful end. A wait that is open ends at the request, after the screen was looked at once more.

### 5.3 The functions (T-Lisp; `src/tlisp/core/commands/shell.tlisp`)

| Function | What it does |
|---|---|
| `shell-show` `(ID)` | makes ID the active terminal, enters the terminal mode, calls `shell-mark-active`; a terminal that does not exist is an error, and the frame does not move |
| `shell-close` `(ID)` | `shell-kill`, `shell-forget`; when ID was the terminal shown, `shell-exit` |

`shell-start` is not changed: #396 is its issue.

### 5.4 The calls (LANDING 2: not in this branch)

(The names are decided, §4; the shapes are as proposed; through the router and its guards like the calls that exist.)

Every call takes the optional `frameId`. It names the frame that shows the terminal: it must be a frame of the calling connection, else the call is refused with "frame … belongs to another client". The rule is asked by all eight, the calls that only read included, so that one rule holds for the family. Without it the frame is the active one, as for every call that names none.

A terminal that does not exist is an error (`-32010`): "No terminal …". A parameter of the wrong type is `-32602`, as elsewhere; the field is named in `data.field`. A call that is refused because of the owner says so before it touches any frame.

| Call | Takes | Gives |
|---|---|---|
| `terminal-start` | `command` (string), `args` (strings, optional), `cwd` (optional), `frameId` | `{ terminal: info }`. The frame of the call shows the new terminal |
| `terminal-list` | `frameId` | `{ terminals: info[] }` |
| `terminal-send` | `id`, `text` | `{ id, shown: true, frameId? }`. The frame of the call shows the terminal |
| `terminal-send-key` | `id`, `key` (one key, named as `keypress` names it: `Enter`, `C-c`, `Up`, `y`; or the character `keypress` takes for it: `\r` is `Enter`, `\x1b` is `Escape`) | the same as `terminal-send` |
| `terminal-read` | `id` | `{ id, lines, width, height, alive }`: the rows as plain text, no escape code, the blanks at the end of a row cut |
| `terminal-wait` | `id`, `pattern`, `timeoutMs` (optional), `regex` (optional, `true` or `false`) | on a match `{ id, met: true, row, column, waitedMs }`; else `{ id, met: false, reason, waitedMs }` with reason `timeout` or `exited` |
| `terminal-show` | `id` | `{ id, shown: true, frameId? }` |
| `terminal-close` | `id` | `{ id, closed: true }`. When the frame showed that terminal, the frame leaves the terminal mode |

`info` is `{ id, pid, alive, command, args, cwd, cols, rows, owner, frameId?, shown }`; `owner` is `"frame"` or `"call"`, `frameId` is there for `"frame"`, and `shown` says whether the terminal is the one the editor shows now.

**The wait.** `pattern` is **plain text by default**: it must be in one row of the screen read as `terminal-read` reads it, and every character of it is a character (`(` is a parenthesis, `[` a bracket). With `regex: true` the pattern is a **regular expression** (that of JavaScript, with no flag): each row is tested on its own, and the column is where the match starts. A regular expression that does not compile is `-32602`, with `pattern` as the field, as is a `regex` that is not `true` or `false`.

The screen is looked at when the call comes and at every piece of output after; the daemon serves its other requests meanwhile. The screen is looked at **before** the wait asks whether the process ended: the last output of a process is on its screen, and a wait that comes after the end finds a row that is there.

The time: **10,000 ms by default, 30,000 ms at most** (decided, §4; the client of today gives up on a request after 30 s, `src/client/rpc-client.ts:87`); a longer wait is several calls. A wait that ends by its time, or because the process ended with no match on the screen, is an answer and not an error. Row and column count from 0. Nothing in the wait reads an exit status (#351): only that the process ended, which `alive` tells today.

### 5.5 The commands (LANDING 3: not in this branch; the names are decided, §4)

`tmaxclient`, and the same flags on `tmax` (the launcher passes them to the client and starts no editor, like `--capture`):

```
tmaxclient --terminal-list [--json]
tmaxclient --terminal-start [-C DIR] -- COMMAND [ARG...]     prints the id
tmaxclient --terminal-send ID TEXT
tmaxclient --terminal-send-key ID KEY     KEY as for --key: y, <Enter>, <C-c>, <Up>
tmaxclient --terminal-read ID             prints the screen
tmaxclient --terminal-wait ID TEXT [--regex] [--timeout MS]
tmaxclient --terminal-show ID
tmaxclient --terminal-close ID
```

**How the arguments are read** (`parseTerminalFlags` in `src/client/terminal-flags.ts`, a pure function).

1. The FIRST terminal flag in the arguments is the command. Everything before it comes back to tmaxclient (`--json`, `--frame`, `-s`, `--help`): so the flags of tmaxclient come BEFORE the terminal flag.
2. The values of the command are the tokens right after its flag, taken by their place, whatever they look like: a text, a pattern, a key, an id or a folder may begin with a dash, and may be the spelling of another flag or of an option (`--terminal-send ID --terminal-read` sends the text `--terminal-read`; `--terminal-wait ID --timeout` waits for the text `--timeout`).
3. A terminal flag that is left over after the values is a second command: an error ("one terminal flag at a time").
4. The two options of `--terminal-wait`, `--timeout MS` and `--regex`, are read only AFTER its two values, in any order among themselves, and in the order of the arguments: the number of `--timeout` is the token that stands right after it (`--timeout --regex 500` is an error, not the time 500). A token there that is not an option comes back to tmaxclient.
5. Everything after `--terminal-start` is the folder of `-C` (when the first token is `-C`), then the command and its arguments; after `--` the command may begin with a dash.
6. A key is read as `--key` reads it: `<Enter>`, `Enter` and `RET` are one key, `Space` is the space, `<C-c>` is `C-c`.

What is missing is still an error: a value that is not there, a `--timeout` without a number of milliseconds, a `-C` without a folder, a `--terminal-start` without a command.

`--frame` goes to the call as its `frameId`. Exit codes: 0 when the call succeeded; `--terminal-wait` exits 1 when the wait ended without a match, and prints `{ … }` with `--json` and one line without; every other failure exits 1 with the error of the daemon.

## 6. Completion Criteria

Each one is checked by a test of §7. **In landing 1 the criteria are** (section 0): **C9 whole; the tables of sections 5.2 and 5.3, each row; the key table of C4 (`terminal-keys.test.ts`); the wait of C6 at the level of the manager and of the primitive (`terminal-manager.test.ts`, and the primitive `shell-wait` after the end of the process); C12; C13.** C1 to C3, C5, C7, C8, C10 and C11 are about the calls and the commands of landings 2 and 3: they are not graded in landing 1.

- **C1.** `terminal-start` with a command, arguments and a folder starts that command in a pseudo-terminal in that folder and gives its id, its pid and its size. The command must be a string and the arguments must be strings (`-32602`).
- **C2.** `terminal-list` gives every terminal with the fields of `info`, and `owner` is `call` for one started by a call and `frame` with its `frameId` for one started by a key of a frame.
- **C3.** `terminal-send` brings the text to the process. After it the frame of the call is in the terminal mode and shows that terminal.
- **C4.** `terminal-send-key` brings the key to the process as the keyboard would: `Enter`, `C-c`, `Escape`, `Up`, and a letter. A key nobody knows is an error.
- **C5.** `terminal-read` gives the rows as plain text: no escape code, and the blanks at the end of a row cut.
- **C6.** `terminal-wait` gives the row and the column of the first row that holds the pattern, also when the line comes after the call; it gives `met: false` and `timeout` when the time passes, and `exited` when the process ends with no match; another request is answered while one waits. A wait that comes after the process ended finds the row the screen keeps, and says `exited` for a row that is not there, by the call and by the primitive. The pattern is a plain text by default; with `regex: true` it is a regular expression, and the column is where the match starts. `timeoutMs` above 30,000 or not a positive number is `-32602`; so are a `regex` that is not a flag and a regular expression that does not compile.
- **C7.** `terminal-show` makes the terminal the one the frame shows.
- **C8.** `terminal-close` ends the process, the terminal is gone from the list, and a frame that showed it is back in the normal mode.
- **C9.** A terminal of a frame: a call does not send into it and does not close it, by the call, by `eval` of `(shell-send …)`, and by a `keypress` that names the frame from another connection; each is refused with a sentence that names the owner. A key of the frame itself feeds it. A terminal of the calls takes the calls and the keys of a frame.
- **C10.** A `frameId` that names a frame of another connection is refused for every call of the family.
- **C11.** The eight flags exist on `tmaxclient` and on `tmax`, each with the name of its call; `--terminal-wait` exits 1 without a match and 0 with one, and `--regex` makes its pattern a regular expression; a flag without its argument is an error. The arguments are read as section 5.5 says, for every member: a value is taken by its place, whatever it looks like (a dash, `--help`, the spelling of another terminal flag, `--timeout`, `--regex`, in every place of a value: the id, the text, the key, the pattern, the folder and the command of `--terminal-start`); a terminal flag left over is a second command; `--help` after `--terminal-start` is an argument of the command, and outside a terminal command it prints the help.
- **C12.** `tmax file`: with no terminal the frame is the one of before; `SPC !` and `C-\` do what they did; the two terminals of a test of `shell-integration.test.ts` behave as before.
- **C13.** `bun run typecheck` (the four projects) is clean, and the tests of the part pass.

## 7. The tests

| File | What it proves |
|---|---|
Landing 1 (this branch):

| File | What it proves |
|---|---|
| `test/unit/terminal-owner.test.ts` (new) | C9: `mayControlTerminal`, every pair of owner and caller |
| `test/unit/terminal-keys.test.ts` (new) | C4, the table: every named key, with its bytes written as literals and asked with a raw key that is not those bytes; a chord outside the list; a key of text; a key nobody knows; the primitive `shell-send-key` writes the bytes of every key of the table to the terminal of its id (a stub manager remembers every write), and writes nothing for a key nobody knows or a terminal that is not there; a key that comes as `keypress` gives it |
| `test/unit/terminal-manager.test.ts` | the command, the arguments, the folder and the owner are kept; a command that is not a non-empty string and an argument that is not a string start nothing; a file and a folder that is not there, as the folder, start nothing; the process runs the command it was given, with its arguments, in its folder (seen by what it prints: the unique name of the folder and the arguments); `shell-kill` ends and keeps, `shell-forget` ends and removes (the process is gone, asked by its pid), and a process that holds the first signal is made to end; no signal follows a process that is gone and one request is made while an end is under way (a handle of the test in place of the real one writes down every signal the manager asks for, and separately the ones it accepts: the making-to-end once; a request with or without a signal during the grace, and after the making-to-end has gone out; the exit during the grace with the terminal kept, forgotten and destroyed; a process whose exit is recorded asked nothing by kill, forget and destroy; a terminal that leaves the list and whose end still comes; a request with a signal named as one request, and what follows it; forget and destroy after it; a wait at the request; and the door itself on a real process: the count of the signals sent does not move after the exit); `shell-mark-active` calls the editor once a call; the wait: a match at once or when the output comes, the time, the end of the process, a terminal that is not there; a wait after the end of the process finds the row the screen keeps; a finder (a regular expression) reads the same screen |
| `test/unit/shell-integration.test.ts` | **Each result depends on its input** (two folders, two terminals or two arguments give two answers; a test reads what the process prints, never the echo of what was typed): `(shell FOLDER)` runs the shell in the folder it is given; `shell-spawn` gives the command, its arguments and its folder to the process; `shell-send` sends to the terminal of its id and `shell-get-lines` reads the terminal of its id; `shell-send-key` puts every key the terminal can show; a refused key, a refused text and a refused Enter write nothing (each is followed by a marker and an Enter that the frame itself sends: the row printed is exactly the marker); `shell-kill` ends and keeps, `shell-forget` ends and removes, and both are refused for the terminal of a frame; `shell-wait` takes its pattern as a plain text (a dot is a dot) and waits its time; `shell-show` of a terminal that is not there, while one is shown, changes nothing, and between two terminals the memo of the editor follows; **the path of a key**: the keys of a frame reach a terminal of the calls, and a key of another connection is refused for the terminal of the frame (the real handler of the terminal mode, with the scope of a keypress). Also: the primitives and the functions exist; the wait in an `async-let`, after the end of the process, while the editor is free, with `timeout`; outside an `async-let` the same two answers, looked up at once; the nine tests of before (C12) |
| `test/unit/editor-api-registry.test.ts`, `test/unit/chore44-baseline-inventory.test.ts` | the inventory of the primitives: 454 to 459 |

Landing 2: `test/unit/terminal-calls.test.ts` (new), `server-rpc-router.test.ts`, `chore44-baseline-inventory.test.ts`. Landing 3: `test/unit/cli-terminal-flags.test.ts` (new), `test/unit/terminal-flags.test.ts` (new).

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
- The code Bun gives at the `exit` of a terminal is a status of the terminal and not the exit code of the process (the types of Bun say so: `node_modules/bun-types/bun.d.ts`). That is a fact for #351 (the exit status of a terminal), which is not this landing's.
- A signal by number is not identity-bound in Bun 1.4.5: the handle does not refuse after the exit. The door reads the record Bun makes at the reap. An operating-system handle bound to the identity of the process would make the door unnecessary; there is none without a dependency.
- A wait longer than the 30 s of the client; flags for the regular expression of a wait (none: the expression is used as it is given).
- The launcher starts no editor for these flags: on a socket with no editor the call fails with the error of today. RFC-047 §4.1 asks whether `-e` should do the same.

## 10. The record of the grades

**Round 1: 6/10.** Five findings, and five classes in the document of the coach (`GRADE/365/COACH-1.md`). What closed each:

| Finding of round 1 | Class | The change |
|---|---|---|
| A wait on a terminal whose process ended answered `exited` before it looked at the screen | the screen is skipped before "has the process ended?" (`TerminalManager.wait`) | the screen is looked at first, for a terminal that exists; `exited` only when no row matches and the process ended |
| `--help` among the arguments of `--terminal-start` printed the help of tmaxclient | a value of a terminal command read again as a flag of the client | the help is asked outside a terminal command (the arguments without the terminal command) |
| A value that begins with a dash was refused | a value judged by its first character | values are taken by their place; the flags of tmaxclient come before the terminal flag |
| A test sent a wait and a close together on a connection whose helper lost one answer | the helper of the tests gave each answer to every open request | one listener; each answer goes to the request of its id; a test keeps both open on one connection |
| A test checked that `FROM-` was absent after it sent `z` | a negative assertion on a text that was never sent | the text that was sent is the text checked absent, and the same text typed by the frame itself is checked present |

In the same round the four proposals became decisions (§4): the call `terminal-focus` is `terminal-show`, the flag `--terminal-key` is `--terminal-send-key`, and `regex` / `--regex` is new.

**Round 2: 8/10.** The four other classes of round 1 were found closed. One finding, one class (`GRADE/365/COACH-2.md`):

| Finding of round 2 | Class | The change |
|---|---|---|
| `--terminal-send ID --terminal-read` was refused as two commands, and `--terminal-wait ID --timeout` was refused instead of waiting for that text | a value is read as an option before its place is counted (`parseTerminalFlags`) | the command is the first terminal flag in the arguments; its values are the tokens right after it, by their place, whatever they look like; the options of a wait are read only after its two values; a terminal flag left over is a second command. The members the grader did not report are in the table test of the parser: every terminal flag in the place of an id, a text, a key, a pattern, a folder and a command; `--timeout` as an id and as a pattern; `--regex` as a pattern |

With the same rule, a key is read as `--key` reads it (`<Enter>`, `Enter`, `RET`, `Space`, `<C-c>`), and the call takes the character `keypress` takes for a key.

**Round 3: 8/10, no finding.** The grader found the class of round 2 covered. Its notes say why it is not 9: its sandbox refused a Unix-socket `listen` (`EPERM`), so the checks that need a socket did not run for it, and it read 4 of the 43 slices of the whole diff. The coach (`GRADE/365/COACH-3.md`) searched the six classes for a member no grader reported and found one, in the class of round 2: `--terminal-wait ID TEXT --timeout --regex 500` was accepted with the time 500, because `--regex` was taken out before the number of `--timeout` was read. Closed: the options are read in the order of the arguments, and the number of `--timeout` is the token right after it (rule 4 of section 5.5).

## 11. The record of the landings

Each landing is graded whole, from its own round 1.

**Landing 1, round 1: 8/10.** Three findings, all of one class (`GRADE/365/p1/COACH-1.md`): a behavioural test accepts an outcome that does not depend on the input or the step it names. The grader named three (a file as the folder; `shell-spawn` that proves neither the arguments nor the folder; the path of a key not exercised for a terminal of the calls). The coach named the other members: the folder of `shell`, the id of `shell-get-lines`, an output satisfied by the echo, the raw key given as the expected bytes in the table test, a refused key not proved to send nothing, `shell-kill` and `shell-forget` not isolated with their guard, a pattern with a metacharacter, a timeout not proved to wait, `shell-mark-active` known only through `shell-show`, `shell-show` of an id that is not there while one is shown. Closed by the tests of section 7, each on two inputs that give two answers. No step of the code changed.

**Landing 1, round 2: 8/10.** The class of round 1 was found closed. Two findings, two classes (`GRADE/365/p1/COACH-2.md`):

| Finding of round 2 | Class | The change |
|---|---|---|
| On the sync evaluator `shell-wait` gave `nil` for a row that is not there, and the test expected it | a primitive gives one kind of result on the sync evaluator and another on the async one (the non-async branch of `shell-wait`) | the same two answers on both: `(row column)`, or `exited` when the process has ended and `timeout` when it has not. The screen is looked at before the question. The test asks the same four answers of both evaluators |
| A refused `shell-send-key` was checked against a screen that cannot show a byte held in the terminal | a refusal is checked against a screen that cannot reveal buffered bytes (the tests of refused input) | after each refused input (a key, a text, an Enter, a key of another connection, a key nobody knows) a marker and an Enter are sent by the frame itself, and the row the process prints is exactly that marker, with no row before it |

**The decision of the user on the stuck grade (2026-12-01): fix it, with a new count of ten rounds.**

**Landing 1, round 3: 8/10.** One finding: the tests of `shell-kill` did not prove that the process is gone. The fix asked for its pid, and the row it proved was more than a test: after `shell-kill` the process of the shell of a user was NOT gone (it ignores SIGTERM). The end is sure now (section 5.2), and the tests of the kill and of the forget check that the process is gone by its pid. The proof of the rows is a mutation, kept in `GRADE/365/p1/mutation-kill.txt`: with the call that ends the process taken out, two rows go red; with the making-to-end after the grace taken out, one row goes red; with both put back, all pass.

**A new count of ten rounds starts here (rounds b1 to b10).**

**Landing 1, round b1 (the first of the new count): 8/10.** One finding, rated high, against the fix of round 3: the `SIGKILL` was scheduled by the number of the process and not cancelled when the process exited, so that it could reach a process that is not ours. One class (`GRADE/365/p1/COACH-b1.md`): a process is signalled after the evidence that ties it to its terminal has run out. Members the grader did not report: a second request signals again; `forget` and `destroy` signal by a flag that is not an identity; the end of the terminal's output was taken for the exit of the process; a probe by number was taken for an identity. Closed by the door of every signal (section 5.2): the record Bun makes at the reap is asked at the moment of every signal; the making-to-end is one to a terminal and the exit cancels it; the exit of the process is Bun's `exited`, not the end of the terminal. The rows are proved by four mutations (`GRADE/365/p1/mutation-door.txt`): the signal itself (4 rows red), the making-to-end (3), the record no longer asked at the door (2), a second request no longer refused (1). A fifth step, the manager asking the same record before the door, made no row go red: it was taken out of the code.

**Landing 1, round b2: 8/10.** The high finding of round b1 was not repeated. Two findings, two classes (`GRADE/365/p1/COACH-b2.md`):

| Finding of round b2 | Class | The change |
|---|---|---|
| `kill(id)` and then `kill(id, "SIGKILL")` during the grace: the second request signalled at once | a request reaches the door, or starts another making-to-end, while a graceful end is under way or after the exit | every request is refused while a graceful end is under way, with or without a signal; the handle of the making-to-end stays as the evidence after it has gone out, until the exit; a process whose exit is recorded is asked nothing and gets no making-to-end; `destroy` ends the process as `kill` does |
| The test could not see the cancellation of the making-to-end: the handle of the test refused the signal, so taking the cancellation out left it green | a test observes a refusal downstream and so cannot see a request upstream that should never have been made | the handle of the test writes down every signal the manager asks for, before it looks at anything, and separately the ones it accepts; the tests assert what was asked |

The rows are proved by six mutations on the final code (`GRADE/365/p1/mutation-door.txt`): the signal itself (4 rows red), the making-to-end (7), the record no longer asked at the door (2), a request no longer refused while an end is under way (3), the exit no longer dropping the making-to-end (1), a process whose exit is recorded asked again (2).

**The decision of the user on the second stop (2026-12-01): fix it, with a new count of ten rounds.**

**Landing 1, round b3: 8/10.** One finding: `shell-wait` refused an empty pattern, and the row of the spec did not say so. Narrowed, as recommended: an empty PATTERN is refused, as the call refuses it (section 5.2), and the tests of both evaluators and of the primitive prove it.

**A new count of ten rounds starts here (rounds c1 to c10).**

**Landing 1, round c1 (the first of the third count): 9/10, no finding.** The grader read all 29 slices of the diff, the spec, the report, the record of the seven mutations and every log of the live evidence; it found the classes of the earlier rounds closed; it reran the tests of the owner and of the keys itself (43 passed); its notes say the recorded typecheck and live checks passed, and that the two inventory failures are on main. By the order the loop stops at the first round that gives 9.

