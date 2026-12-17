# SPEC-505 — the four commands come under the guard of the daemon calls (#505)

Status: in grading, branch `issue-505`, from main `1c4fd690`.

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-505-four-commands-under-guard.md` beside this file. This file changes only
when the goal, a criterion, a decision, the census, a point under Open, a point under "Out of this
piece" or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

`--stop`, `--sweep --apply` and the confirmation bridge come under the rule of SPEC-502, and
`--workspace-new`, a guarded verb since that piece, is proven on both doors. A call of `--stop`
is refused without the three private settings and names `scripts/run-tmax-private.ts`; a call with
`--not-private` or with the three settings goes through and stops the daemon of the socket of the
call. A sweep with `--apply` is admitted by `--not-private` ALONE: bare, and with the three
private settings, it is refused, and the refusal names the flag and says why the settings do not
admit it. The dry run (`--sweep` without `--apply` and without `--force`) is free. The bridge is
refused before it dials anything without
the flag or the three settings, and it dials the socket of the daemon that wrote its config: the
third argument of its command line, else `TMAX_SOCKET`, else the default socket. Nothing else that
was refused or free changes.

## Decisions of the user

- 2026-12-17, at about 01:45: "Guard them" (dialog; Q-6 of SPEC-502). The four commands come
  under the same rule as the calls that evaluate.
- 2026-12-17, at about 13:10: "Only --not-private" (dialog; Q-1 of this piece: is a sweep
  admitted by the three private settings?). This REPLACES the rule above for the sweep: a sweep
  touches every daemon of the account whatever socket the call names.
- 2026-12-17, at about 13:10: "The daemon's socket" (dialog; Q-2: which socket does the bridge
  dial?). The socket of the daemon that wrote the config, else the default one. The code held it
  already: the question was put on a wrong premise, read from the name of `defaultSocketPath()`
  and not from its body (the record, the correction of 13:50). The piece proves it and changes
  nothing there.
- 2026-12-17, at about 13:12: "Recommended options at once" (dialog). A question for the user no
  longer stops a piece: the tab builds on the recommended options and goes on.

## Criteria

Every row of the live files goes through a real entry (`bin/tmax`, `bin/tmaxclient`) or the real
door in the process of the test. "The default socket" is the stand-in of a uid that has no
account; "the home of the account" and "the temp folder of the user" are private folders the test
names (`test/fixtures/daemon-call-guard-entry.ts`) where a row needs them: the real ones are never
used, not even as strings.

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | `--stop` is a guarded verb of both doors. A bare call is refused: exit 1, the settings named, `scripts/run-tmax-private.ts` and the flag, and the daemon of a private socket is not touched. With `--not-private` the daemon of the socket of the call is stopped. With the three private settings it is stopped. A private socket does not make a private `HOME`: with the home the system names as the account's the call is refused on its `HOME` line | `test/unit/daemon-call-guard-505.test.ts`, rows "C-1"; `test/unit/daemon-call-guard-505-doors.test.ts`, rows "C-1" (the real door in the process; the stop sequence is a recorder); `test/unit/daemon-call-guard-505-live.test.ts`, rows "C-1" (the real entries, a real daemon) |
| C-2 | `--workspace-new NAME` is guarded on both doors: bare refused; with the flag, and with the three settings, the workspace is made in the daemon of the socket of the call. On the launcher's door the gate admits the call and the launcher's own parser stops it as a flag it has not: nothing starts | the table, rows "C-2"; the live file, rows "C-2" |
| C-3 | A sweep with `--apply` is admitted by `--not-private` ALONE. Bare, and with the three private settings, `--sweep --apply` is refused before anything is swept: the refusal names the flag and says that a sweep acts on every daemon; it does not name the private way; the sweep is not reached. `--force` is a verb of the same rule (it makes the daemon of the default socket a target of the sweep, and with `--apply` it stops it): with the flag the sweep is reached and the flag travels to its own entry with the arguments. `--apply` and `--force` are guarded on both doors wherever they stand. The dry run (`--sweep` alone) is free. The sweep's own entry (`bun src/server/sweep.ts --apply`) judges its command line with the same gate, before anything is swept — and stops there when it refuses (the row proves the refusal RETURNS, not only prints) | the table, rows "C-3" (the gate, its refusal, the lists, `gateOfSweep`, the source of the entry); the doors file, rows "C-3" (the real door in the process; the sweep is a recorder); the live file, row "C-3" (a dry run through `bin/tmax`). **Not proven through a real entry, by design:** a sweep with `--apply`. It signals every orphan daemon of the machine and removes every stale lock under the real `/tmp`, whatever the socket of the call names, and it would on the tree before this piece too (the red run): no test runs it. The record says it under Evidence |
| C-4 | The confirmation bridge is a call through a daemon without a verb on its command line: it is judged by the gate of a call that is guarded by what it does. A bridge with no flag and no private setting is refused before it dials anything: exit 1, the settings named, the private way and the flag. With the three private settings, and with the flag, it is admitted. The socket it dials is the third argument of its command line, else `TMAX_SOCKET`, else the default socket; a third argument wins over `TMAX_SOCKET`. The daemon writes the flag in the `--mcp-config` it gives its CLI. The socket is not changed by this piece: the bridge dialed the daemon's socket before it | the table, row "C-4"; `test/unit/mcp-confirmation-shim.test.ts`, rows "C-4" (the real bridge, a fake daemon); `test/unit/fikra-approvals.test.ts`, row "hook PRESENT …" (the args of the config) |
| C-5 | Nothing else that was refused or free changes. The lists of the guard: 18 guarded verbs of the client, 14 free flags, 15 modifiers, two verbs that only the flag admits (`--apply`, `--force`); `--stop` is in no other list, and neither of the two in the modifiers. The rows of #502 that pin the lists say what the code holds, and its rows stay green. The census of SPEC-502 says what the code holds | the table, rows "C-3: the census of the lists"; `test/unit/daemon-call-guard.test.ts` and `test/unit/daemon-call-guard-live.test.ts` (the pins rewritten: 13 guarded verbs of the launcher, 18 of the client); the row "the census of the spec counts what the code holds"; the census of SPEC-502 (changed by this piece) |
| C-6 | The callers keep working, each in its way. `scripts/verify-socket-lifecycle.sh` (a script for a person, on the real default socket by design) carries the flag on its nine guarded lines: its four `--stop` and its `--sweep --apply` since this piece. `test/integration/stop-embedded.test.ts` carries the flag on its `--stop`: its premise is the real default socket. `demos/demo-runner.py` stops the editor of the demo through the name of its client, which carries the flag. `scripts/run-tmax-private.ts` needs no change: its `--stop` is admitted by the three settings it sets. `test/integration/binary-info-332.test.ts` needs no change (a private environment) | `test/unit/daemon-call-guard-scripts.test.ts` (a way and one count by script; the search tried on `--stop` and `--apply`; the test of the way "flag"); `bash -n scripts/verify-socket-lifecycle.sh`. **Not run:** `test/integration/stop-embedded.test.ts` (it binds the real default socket and starts an editor with the `HOME` of the run: Q-2 under Open). Its change is one argument |
| C-7 | The typechecks, the full unit suite and the sweep behind the gate `(record)` | the record file |
| C-8 | The mutation run once, at the first 9 `(record)` | the record file |

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The ways `--stop` reaches a daemon | 2 | the two doors (`runLauncher`, `runTmaxClient`), each with `runStopSequence(realStopDeps(socket))` (`src/cli/stop-sequence.ts`, `stop-sequence-deps.ts`); both call the gate first. `--stop` moved from `FREE_FLAGS` to `GUARDED_FLAGS`, which both doors read |
| The ways `--workspace-new` reaches a daemon | 1 | `runTmaxClient` sends `workspace-new`; the launcher sends it for `-w new:NAME` (C-18 of SPEC-502). It was in `GUARDED_FLAGS` since #502: nothing changed in the code for it |
| The entries of the sweep | 2 | the launcher's door (`runLauncher`: `--apply` and `--force` were modifiers, they are the verbs only the flag admits now) and the sweep's own entry (`main` of `src/server/sweep.ts`, run as `bun src/server/sweep.ts --apply`): `gateOfSweep` stands in `main` before `runSweep`, and the launcher hands the flag on |
| The ways the bridge reaches a daemon | 1 | `bin/tmax-mcp-confirmation.ts` dials the socket itself; the CLI of the daemon's assistant starts it from the config `fikra-claude-write-mcp-config` writes (`src/tlisp/core/fikra/backend-claude.tlisp`). The gate is `judgeDaemonCall`, in the entry of the bridge. The socket it dials, `socketOverride ?? defaultSocketPath()`, is not changed: `defaultSocketPath()` reads `TMAX_SOCKET` first, then the canonical socket (`src/core/socket-path.ts`) |
| The lists of the guard | 18, 14, 15, 2, 6 | `GUARDED_FLAGS` 18, `FREE_FLAGS` 14, `MODIFIER_FLAGS` 15, `FLAG_ONLY_FLAGS` 2 (`--apply`, `--force`), `LAUNCHER_GUARDED_FLAGS` 6: `src/cli/daemon-call-guard.ts`; the table of #505 and the table of #502 count them |
| The callers changed | 3 | `scripts/verify-socket-lifecycle.sh`, `test/integration/stop-embedded.test.ts`, `src/tlisp/core/fikra/backend-claude.tlisp` (the config). Not changed: `demos/demo-runner.py`, `scripts/run-tmax-private.ts`, `test/integration/binary-info-332.test.ts`, `scripts/fikra-*-live*.sh` |
| The files of #502 whose pins are rewritten | 3 | `test/unit/daemon-call-guard.test.ts` (the sizes of the lists, the list of the guarded verbs of the launcher, the list a verb a door handles is looked up in); `test/unit/daemon-call-guard-live.test.ts` (two counts: 13 and 18); `test/unit/daemon-call-guard-scripts.test.ts` (the free rows of the made lines, the count by script, the ways of the test files, the count of the guarded callers). Each pin says a number the code holds after this piece; the diff of the three files is the list |
| What no test runs, and why | 2 | `--sweep --apply` through a real entry (it would signal and remove on the machine); `test/integration/stop-embedded.test.ts` (the real default socket) |
| What was read for the questions, before round 1 | 3 | the sweep scans the process table and every `tmax*` folder under `/tmp` (`src/server/sweep.ts`: `findLocks`, `discover`), whatever the uid and the socket of the call; the bridge dialed `socketOverride ?? defaultSocketPath()`, which reads `TMAX_SOCKET` first (measured by hand on the bridge of `1c4fd690`: the request reaches the listener on `TMAX_SOCKET`); the bridge inherits the environment of the daemon (`make-process`: `process.env` and the extras) |

## Open (proposals, until the user decides)

The two questions of this piece were put to the user before round 1 and are decided ("Decisions
of the user"). The points below are proposals; none is built on.

- **Q-1** The manual and the README print `tmax --stop` (`docs/tmax/tmax.texinfo`, lines 325 and
  2161; `README.md`, line 98). Since this piece a person types `tmax --not-private --stop`; the
  refusal names the flag. Recommended: the row of the manuals says so; not changed here.
  State: open.
- **Q-2** `test/integration/stop-embedded.test.ts` binds the REAL default socket
  (`/tmp/tmax-<uid>/server`) and starts the embedded editor with the `HOME` of the run. When the
  editor of the user does not run, `bun run test:integration` starts an editor on that socket
  that loads the saved workspace of the account. Recommended: another issue (a stand-in, or a
  private socket and home, for that test). State: open.
- **Q-3** A daemon started by a binary older than this piece writes a config without the flag;
  the new bridge refuses it: the confirmation of L2 is off until that daemon is started again.
  The bridge is an asset of the compiled binary (`bun run build:tmax` builds
  `dist/tmax-mcp-confirmation.ts`): the binary must be rebuilt after the landing. Recommended:
  leave; said in the comment on the issue. State: open.
- **Q-4** `bun scripts/run-tmax-private.ts tmax --sweep --apply` is refused: a sweep is admitted
  by the flag alone. Recommended: leave. State: open.
- **Q-5** Two tests of the full unit suite write into the working folder of the run: the suite of
  2026-12-17 at 09:20 left `daily/2026-12-17.md` and `test-markdown-full.tex` in the root of the
  worktree (removed by their names; the tests were not traced). Recommended: another issue.
  State: open.

## Out of this piece

- Why the text that lived only in the saved workspace is lost when a daemon writes it back: #504.
- The harness of the sweep gives its daemon a private `HOME`: #506.
- The skills outside the repository that call `tmax --stop` on the socket of the user's editor
  need `--not-private` once the binary is rebuilt (for the lead; not a file of the repository).

## Where the rest is

- The record of the run: `RECORD-505-four-commands-under-guard.md`.
- The order of the tab: `GUARD2-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/guard2/505/` (not committed).
