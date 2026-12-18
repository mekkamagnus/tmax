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
  and not from its body (the record, the correction of 13:50). The piece proves it. The ONE
  normalization it brings: an EMPTY third argument is taken for no argument (the bridge dials
  `TMAX_SOCKET` then); before, the empty word was dialed as it stood.
- 2026-12-17, at about 13:12: "Recommended options at once" (dialog). A question for the user no
  longer stops a piece: the tab builds on the recommended options and goes on.
- 2026-12-17, at 17:52: "Its own fix" (in the order of the lead). On the grades 1, 2, 2: the tab
  does what it proposed in its record (the same-environment pairs, the exit witness, the dry-run
  count through the real formatter, the caller checks made executable, the refusal per caller,
  the census in the spec), and the rounds go on to 9 or the cap.

## Criteria

Every row of the live files goes through a real entry (`bin/tmax`, `bin/tmaxclient`) or the real
door in the process of the test. "The default socket" is the stand-in of a uid that has no
account; "the home of the account" and "the temp folder of the user" are private folders the test
names (`test/fixtures/daemon-call-guard-entry.ts`) where a row needs them: the real ones are never
used, not even as strings.

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | `--stop` is a guarded verb of both doors. A bare call is refused: exit 1, the settings named, `scripts/run-tmax-private.ts` and the flag, and the daemon of a private socket is not touched. With `--not-private` the daemon of the socket of the call is stopped: its PROCESS exits by itself (awaited with a bound before any cleanup), and its socket and lock are gone. With the three private settings it is stopped. The pair that proves the flag is ONE pair by door: the same entry, environment, socket and arguments, only the flag changes, on an environment where the three settings are NOT complete (the `HOME` the fixture names as the account's) — without the flag the call is refused on its `HOME` line and the daemon survives; with it the daemon stops. A private socket does not make a private `HOME`: with the home the system names as the account's the call is refused on its `HOME` line | `test/unit/daemon-call-guard-505.test.ts`, rows "C-1"; `test/unit/daemon-call-guard-505-doors.test.ts`, rows "C-1" (the real door in the process; the stop sequence is a recorder); `test/unit/daemon-call-guard-505-live.test.ts`, rows "C-1" (the real entries, a real daemon; the pair through the real door; and the SAME pair through the real entries `bin/tmax` and `bin/tmaxclient`, where the settings are incomplete because `TMPDIR` is the temp folder of the system — the home and the temp folder of the account are never named, not even as strings) |
| C-2 | `--workspace-new NAME` is guarded on both doors: bare refused; with the flag, and with the three settings, the workspace is made in the daemon of the socket of the call. The same pair as for `--stop` proves the flag: one call through the real door, the flag the only difference; without it nothing is made. The launcher routes no `--workspace-new`: the word is refused wherever it stands — as a flag, behind `--`, as the value of an option — with no exception, before anything happens (the client's parser reads it anywhere, and the launcher hands lines to the client: `tmax --status --workspace-new w` and `tmax --not-private --status -- --workspace-new w` created the workspace through the delegation). On a call the gate admits, the refusal that follows is the launcher's own and nothing starts | the table, rows "C-2"; the live file, rows "C-2" (the pair; the launcher's refusal with and without a daemon listening) |
| C-3 | A sweep with `--apply` is admitted by `--not-private` ALONE. Bare, and with the three private settings, `--sweep --apply` is refused before anything is swept: the refusal names the flag and says that a sweep acts on every daemon; it does not name the private way; the sweep is not reached. `--force` is a verb of the same rule (it makes the daemon of the default socket a target of the sweep, and with `--apply` it stops it): with the flag the sweep is reached and the flag travels to its own entry with the arguments. `--apply` and `--force` are guarded on both doors wherever they stand. The dry run (`--sweep` alone) is free. The sweep's own entry (`bun src/server/sweep.ts --apply`) judges its command line with the same gate, before anything is swept — and stops there when it refuses (the row proves the refusal RETURNS, not only prints). The canonical daemon of the default socket is signalled, and its files removed, only when the sweep was asked to apply AND `--force` is there AND the process that lists the owners of a socket names it: `--force` alone is a dry run. THE WITNESSES OF THE CANONICAL DAEMON PROTECT IT AND NEVER AUTHORIZE A SIGNAL. The sidecar of the canonical socket (the lock BESIDE that socket, found by its path — never a lock that says so in its text) names a pid: when the listing answers nothing (it is not installed, it fails, or it names nobody) and the process table shows that pid alive with a daemon's command line, the daemon is the canonical one — never an orphan, never signalled on the sidecar's word. A sidecar whose daemon is gone is a stale lock: an ordinary `--apply` removes it (the lifecycle script of the repository relies on it). A pid lsof names is never in the stale path, though the process table omits it. A pid that now belongs to another program is signalled by nobody. When BOTH witnesses fail (the sidecar unreadable, the listing silent), a live daemon with no lock is an orphan whose socket is UNKNOWN: the sweep acts on it only under `--force`. A lock that merely CLAIMS the canonical socket gives no right over the canonical files. A daemon that SURVIVES the signals keeps its files and is not counted as reaped. WHAT THE SWEEP COULD NOT IDENTIFY IT DOES NOT ACT ON (round 7). A lock that names no pid is `stale-unknown`: it is removed, with the socket beside it, only under `--force`. A lock is a live daemon's on the word of the LISTING only (the pids that own the socket beside it): the pid a lock's TEXT names gives no daemon a socket. A command shape is the OPERAND of the interpreter, never a word behind it, and an absolute `src/main.ts` counts only under the root this code runs from; a daemon of another shape is found by its lock, on the word of the listing. A process table that could not be read is not an empty table: nothing is signalled or removed, not under `--force` either, the report says so and the entry exits 1. What a sweep acts on is ONE rule shared by the sweep and its report: what it prints says what it did (a dry run names its count, on an empty machine too; a reaped daemon is a daemon), what it kept is counted from the candidates with the reason of each, and a dry run names no command that acts | the table, rows "C-3" (the gate, its refusal, the lists, `gateOfSweep`; the apply-by-force matrix over a PLANTED canonical daemon with every signal and removal RECORDED, through the real `runSweep`; the real formatter `printReport` on the same candidates and on an EMPTY report; the SECOND witness — the SIDECAR of the canonical socket, planted by its path in a private scan root: lsof made to answer nothing, the daemon is the canonical one and is signalled by nobody (not even under `--apply` with `--force`); with lsof's word it is reaped; a dead daemon's sidecar is a stale lock an ordinary `--apply` removes; a recycled pid is signalled by nobody; BOTH witnesses failing (an unreadable sidecar): an orphan with no lock is acted on only under `--force`; a lock that claims the canonical socket gives no right over the canonical files; a daemon that survives the signals keeps its files; **round 7:** the socket beside the protected sidecar is planted and read after every part; a lock that names no pid is left by an ordinary `--apply`, beside the canonical socket and anywhere else, with lsof silent and with lsof naming the daemon; the pid a lock's text names gives a daemon no socket when both witnesses are gone; of two locks naming one pid the one the listing confirms is the daemon's; the bridge, the shape as an argument and the entry of another project are signalled by nobody, their stale lock goes, and the embedded entry of this code is a daemon; a daemon of a shape not learned is found by its lock; a table that could not be read removes nothing, not under `--force` either, and the entry exits 1; `realPs` and `realCanonicalPids` take the call of the listing as their parameter; the line of the kept is counted from what was kept; the entry itself run with a RECORDER in place of the sweep — a refused call never reaches it, an admitted one reaches it with the options named); the doors file, rows "C-3" (the real door in the process; the sweep is a recorder); the live file, row "C-3" (through `bin/tmax`: a dry run with no setting; `--sweep --force` without the consent REFUSED, exit 1, nothing on stdout; and ONE dry run with `--force` and the consent, on the stand-in — the canonical daemon there is the stand-in's and there is none, so nothing is signalled or removed, on the tree before the piece too). **Not proven through a real entry, by design:** a sweep with `--apply`. It signals every orphan daemon of the machine and removes every stale lock under the real `/tmp`, whatever the socket of the call names, and it would on the tree before this piece too (the red run): no test runs it. The record says it under Evidence |
| C-4 | The confirmation bridge is a call through a daemon whose command line is DATA, not options. Its grammar is `[--not-private] <source> <token> [socket-path]`: the consent is the FIRST word, or nothing (a later word that equals the flag is data). The one value it uses is its socket, and it is judged as ITSELF (`judgeSocketCall`: an empty command line, the socket named by `TMAX_SOCKET`): nothing that looks like an option can move the judged socket away from the dialed one. A bridge without the consent is refused before it dials anything: exit 1, each setting by its own line, and a recovery that is the BRIDGE's (it names no command of the launcher). With the three private settings, and with the consent, it is admitted. The socket it dials is the third argument (an empty one is no argument), else `TMAX_SOCKET`, else the default socket; a third argument wins over `TMAX_SOCKET`. The daemon writes the flag in the `--mcp-config` it gives its CLI | the table, row "C-4" (`judgeSocketCall`, the function the bridge calls, with the socket as a value); `test/unit/mcp-confirmation-shim.test.ts`, rows "C-4" (the real bridge, fake daemons: a listener on the stand-in of the default socket counts the connections; a private environment with the default socket as third argument is refused and the listener sees nothing; one pair against the default socket, explicit and implicit, the consent the only difference; two live listeners compete; on an environment only the consent could admit, the flag as a later word, a first word that only begins like it and a shorter spelling are DATA — refused, and the listener on the default socket counts no request; an empty third argument; and since round 7 every refused side sends a permission request on a stdin that STAYS OPEN: exit 1 comes before the end of the input, stdout is empty, and a bridge that judged at the end of its input turns five rows red); `test/unit/fikra-approvals.test.ts`, row "hook PRESENT …" (the args of the config) |
| C-5 | Nothing else that was refused or free changes. The lists of the guard: 18 guarded verbs of the client, 14 free flags, 15 modifiers, two verbs that only the flag admits (`--apply`, `--force`); `--stop` is in no other list, and neither of the two in the modifiers. The rows of #502 that pin the lists say what the code holds, and its rows stay green. The census of SPEC-502 says what the code holds | the table, rows "C-3: the census of the lists"; `test/unit/daemon-call-guard.test.ts` and `test/unit/daemon-call-guard-live.test.ts` (the pins rewritten: 13 guarded verbs of the launcher, 18 of the client); the row "the census of the spec counts what the code holds" (15 guarded callers: six scripts, seven tests outside the pieces with the three settings, one with the flag, the spawn of the harness); the census of SPEC-502 (changed by this piece) |
| C-6 | The callers keep working, each in its way. `scripts/verify-socket-lifecycle.sh` (a script for a person, on the real default socket by design) carries the flag on its nine guarded lines: its four `--stop` and its `--sweep --apply` since this piece. `test/integration/stop-embedded.test.ts` carries the flag on its `--stop`: its premise is the real default socket. `demos/demo-runner.py` stops the editor of the demo through the name of its client, which carries the flag. `scripts/run-tmax-private.ts` needs no change: its `--stop` is admitted by the three settings it sets. `test/integration/binary-info-332.test.ts` needs no change (a private environment) | `test/unit/daemon-call-guard-scripts.test.ts`. Each check reads the COMMAND of the call (the line up to its comment, its shell boundaries, its redirections and `--`) and is seen to refuse what it must: EVERY active spawn whose arguments name the entry and reach `--stop` carries the flag right before it, through an array or through a NAME that is followed to the array the file builds (refused: a commented valid spawn beside an active unflagged one, a name whose array lacks the flag, an unflagged stop after a spread, a name the file does not build); the flag of the lifecycle script is a word of the command before its verb, and before the word `--` (refused: in a comment, after another command, a longer word, behind `--`, after a redirection glued to `&&`, `|`, `&` or `;`); an entry on the PATH (`tmax`, `tmaxclient`) is an entry when it is the head of a command, and so are `${TMAX}` and `${TMAXCLIENT}`; the three settings of a typed script stand at the start of the command of the call (refused: in an earlier command, in a comment); a name is defined by an ACTIVE assignment whose flag is a whole word, and is used by the command of each call before its verb. `bash -n scripts/verify-socket-lifecycle.sh`. **Not run:** `test/integration/stop-embedded.test.ts` (it binds the real default socket and starts an editor with the `HOME` of the run: Q-2 under Open). **Not read:** the environment given to each spawn of the seven test files of the way "settings" (the check reads the file: Q-6 under Open) |
| C-7 | The typechecks, the full unit suite and the sweep behind the gate `(record)` | the record file |
| C-8 | The mutation run once, at the first 9 `(record)` | the record file |

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The ways `--stop` reaches a daemon | 2 | the two doors (`runLauncher`, `runTmaxClient`), each with `runStopSequence(realStopDeps(socket))` (`src/cli/stop-sequence.ts`, `stop-sequence-deps.ts`); both call the gate first. `--stop` moved from `FREE_FLAGS` to `GUARDED_FLAGS`, which both doors read |
| The ways `--workspace-new` reaches a daemon | 2 | `runTmaxClient` sends `workspace-new` (it was in `GUARDED_FLAGS` since #502). The launcher used to carry it to the client through its diagnostic pass-through (`--status --workspace-new w`): it refuses it before that pass-through now, wherever the word stands (`src/cli/launcher.ts`); the launcher sends the verb itself only for `-w new:NAME` (C-18 of SPEC-502) |
| The entries of the sweep | 2 | the launcher's door (`runLauncher`: `--apply` and `--force` were modifiers, they are the verbs only the flag admits now) and the sweep's own entry (`main` of `src/server/sweep.ts`, run as `bun src/server/sweep.ts --apply`): `gateOfSweep` stands in `main` before the sweep, and the launcher hands the flag on. `main` takes the sweep it performs as a parameter (the real one is `runSweep`; a test hands a recorder) |
| The ways the bridge reaches a daemon | 1 | `bin/tmax-mcp-confirmation.ts` dials the socket itself; the CLI of the daemon's assistant starts it from the config `fikra-claude-write-mcp-config` writes (`src/tlisp/core/fikra/backend-claude.tlisp`). Its judgment is `judgeSocketCall` (`src/cli/daemon-call-guard.ts`): the socket as a value, an empty command line. The socket it dials is the third argument (an empty one is no argument), else what `defaultSocketPath()` names — `TMAX_SOCKET` first, then the canonical socket (`src/core/socket-path.ts`) |
| The lists of the guard | 18, 14, 15, 2, 6 | `GUARDED_FLAGS` 18, `FREE_FLAGS` 14, `MODIFIER_FLAGS` 15, `FLAG_ONLY_FLAGS` 2 (`--apply`, `--force`), `LAUNCHER_GUARDED_FLAGS` 6: `src/cli/daemon-call-guard.ts`; the table of #505 and the table of #502 count them |
| The callers changed | 3 | `scripts/verify-socket-lifecycle.sh`, `test/integration/stop-embedded.test.ts`, `src/tlisp/core/fikra/backend-claude.tlisp` (the config). Not changed: `demos/demo-runner.py`, `scripts/run-tmax-private.ts`, `test/integration/binary-info-332.test.ts`, `scripts/fikra-*-live*.sh` |
| The files of #502 whose pins are rewritten | 3 | `test/unit/daemon-call-guard.test.ts` (the sizes of the lists, the list of the guarded verbs of the launcher, the list a verb a door handles is looked up in); `test/unit/daemon-call-guard-live.test.ts` (two counts: 13 and 18); `test/unit/daemon-call-guard-scripts.test.ts` (the free rows of the made lines, the count by script, the ways of the test files, the count of the guarded callers). Each pin says a number the code holds after this piece; the diff of the three files is the list |
| What the sweep needs before it acts (round 7) | 4 | a process table that was READ (`realPs`: `null` when the call failed and printed nothing); a command shape that is the operand of the interpreter (`isTmaxDaemonCommand`), or a lock the listing confirms; a lock that names a pid (`stale-unknown` otherwise: only `--force`); a socket the listing names the daemon an owner of (`ownersOf`: `lsof -t -a -U <socket>`; `canonicalPids` is the same call on the canonical socket). One rule, `keptReason`, names the reason when any is missing — and the report is made from it |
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
- **Q-6** The check of the seven test files of the way "settings" reads the FILE (it must name a
  private `HOME` and a private `TMPDIR` outside its comments), not the environment each of their
  spawns hands its child: reading the environment of a TypeScript call from its text is not made.
  Recommended: a shared builder of the private environment that a test imports, so that one
  function is checked. State: open.
- **Q-7** Findings of the coach of round 5 that belong to the sweep and the launcher as they were
  before this piece, and are not changed here. Recommended: other issues.
  - A line the launcher delegates to the client is read by the client's parser, which reads a
    verb wherever it stands: so a file behind `--` or the value of an option that equals `--stop`
    stops a daemon when the consent is typed (`tmax --not-private --status -- --stop`); and the
    TUI delegation reads a file name the same way.
  - The launcher stops the socket it read when its module was loaded, while the gate judges the
    socket of the environment of the call.
  - The sweep counts a failed probe of a pid as a dead one when the error is not "no such
    process", and a removal that fails leaves no trace in its report.
  - The refusal of #502 names the launcher and its wrapper for a call made to the door of the
    client.
  State: open.
- **Q-8** The caller checks of the scripts test read a line with expressions, not with a parser
  of the shell and of TypeScript: a consent inside a quoted value, a spawn whose arguments span
  lines, a name given another value between its definition and its use are not told apart.
  Recommended: a real parser for that test, in its own issue. State: open.
- **Q-9** The protection of the daemon of the default socket is the design of the sweep before this
  piece (BUG-29). This piece touched it because `--force` makes that daemon a target, and rounds
  5, 6 and 7 each found a HIGH there. Since round 7 the sweep acts only on what it can identify
  (four words, in the census). Recommended: an issue of its own for the design — by what the
  daemon of the default socket is known — with the rows of this piece as its start. State: open.
  The verdict of round 8 (9/10) found three ways into the files of a living daemon that the
  issue takes first (F-147 of the record): the stale path of the sweep unlinks the socket beside
  a lock without asking the listing who owns it — a sidecar that names a dead pid while the
  listing names a live owner; a daemon of a shape not learned, on a host where the listing is
  silent (its lock is `stale-recycled`: an ordinary `--apply` removes its files); a process table
  read in part (`ps` printed some lines and failed). None is a regression of this piece: the
  stale path removed the socket beside a lock before it too. State: open at the landing.
  The mutation run of the landing found a fourth thing for that issue (M23 of the record): the
  guard of round 6 that keeps the canonical socket and its sidecar when an ORPHAN's lock points
  at them has no row that reaches it — since round 7 an orphan holds that sidecar only when two
  listings disagree, and a private scan root cannot make a lock name the canonical path. It is
  a protection without a proof. Recommended: give it its row, or take it out, in that issue.
- **Q-11** The bridge builds the socket it dials with `process.env.TMAX_SOCKET ||
  defaultSocketPath()`; `defaultSocketPath()` reads `TMAX_SOCKET` first, so the first operand
  does nothing (the mutation run: an equivalent mutant, M27). Recommended: a simplification in
  a change of its own. State: open.
- **Q-10** Two behaviours of the sweep changed with round 7, on purpose. On a host where `lsof`
  is not installed or names nobody, an orphan of a KNOWN shape that has its lock is no longer
  reaped by an ordinary `--apply`: its lock is not confirmed by a listing, so its socket is
  unknown, and only `--force` reaches it (the report names it). A daemon of a shape the sweep
  has not learned is in the other case there: it is not a daemon to the sweep, its lock is
  `stale-recycled`, and an ordinary `--apply` removes the lock and the socket beside it while
  it lives (Q-9, the second way). And the embedded entry spelled relative
  (`bun src/main.ts …`, the shape the launcher of the repository uses) of ANOTHER project, with
  its parent gone, is reaped under `--force` like any orphan without a lock: its root is not
  known. Measured on this machine (macOS, 2026-12-17): `lsof` names the owner of a socket whose
  path is 101 bytes long. Recommended: leave. State: open.

## Out of this piece

- Why the text that lived only in the saved workspace is lost when a daemon writes it back: #504.
- The harness of the sweep gives its daemon a private `HOME`: #506.
- The skills outside the repository that call `tmax --stop` on the socket of the user's editor
  need `--not-private` once the binary is rebuilt (for the lead; not a file of the repository).

## Where the rest is

- The record of the run: `RECORD-505-four-commands-under-guard.md`.
- The order of the tab: `GUARD2-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/guard2/505/` (not committed).
