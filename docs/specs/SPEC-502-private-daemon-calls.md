# SPEC-502 — tmax refuses a daemon call without private settings (#502)

Status: landed, grade 9 (round 4, 2026-12-16, glm-5.4[1m]; the loop stopped at the first 9). The code
landed as `9a564b7a`, pushed to main as a fast-forward from `06e79fa4`. The thirteen points under
Open are decided by the user (2026-12-17; "Decisions of the user"): no point stays open. Eleven are
what the code holds (each was built on the answer chosen); Q-9 was a statement and stays as built;
Q-6 and Q-12 are their own pieces, issues #505 and #506. The piece that wrote the decisions is
graded 10 at its round 2 (its section is at the end of the record file).

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-502-private-daemon-calls.md` beside this file. This file changes only when the
goal, a criterion, a decision or a point under Open changes. Rule: `rules/specs.md`.

## Goal

A call of tmax that evaluates, sends keys, captures or changes an editor through a daemon — or that
starts a daemon for such a call — is admitted only when the three settings it receives name private
things: a socket that is not the default one, a `HOME` that is not the home of the account, and a
`TMPDIR` that is not the temp folder of the system or of the user — and, when the call carries them,
a `TMAX_WORKSPACE_DIR`, a `TMAX_LOG_PATH` and an `--init-file` that are not inside the home of the
account (the daemon takes the first two from their own setting, not from `HOME`, and runs the third
as it is given). Anything else is refused before
any socket is opened and before any daemon starts; the refusal says which setting is wrong and why,
and names `scripts/run-tmax-private.ts`. A person who means their own editor types one flag,
`--not-private`, once. Opening the editor (`tmax`, `tmax file.txt`, `-t`) and the reads that start
nothing are not touched. A verb that starts a daemon is guarded on the launcher's door, `-w` with
them (round 1, F-1): with no daemon on the socket it starts one there with the `HOME` of the caller,
where `tmax file.txt` starts none.

tmax cannot see whether a setting was typed in the command line or inherited: a process receives
only values. So the rule judges VALUES. That is also why it catches the two wrong calls of the night
of 2026-12-16 although neither carried anything a marker could have seen: the first has no socket at
all, the second has a garbage socket and the `HOME` and `TMPDIR` of the account.

## Decisions of the user

- 2026-12-16, at about 02:41, on RFC-057: "tmax refuses bare calls" (dialog). Step 2 of the four.
- 2026-12-16, at about 02:48: this work "starts when a working tab frees" (dialog).
- 2026-12-16, at about 13:15: "Widen issue 502" (dialog). The rule as this spec states it, and: how
  tmax tells a private setting from an inherited one is the first thing to measure.
- 2026-12-16, at about 13:15: "No second check" (dialog): the commit check runs before the push.
- 2026-12-17, at about 00:50: "Keep it as built", on the guard of this piece as built (dialog).
- 2026-12-17, at about 01:45, on twelve points under Open (dialog; each label is the answer):
  Q-1 and Q-4 "One word"; Q-2, Q-3, Q-5 and Q-10 "As built"; Q-6 "Guard them" (issue #505); Q-12
  "Private home too" (issue #506); Q-13 "Keep it refused"; Q-11 "Keep the word"; Q-7 "Refuse";
  Q-8 "As built".
- 2026-12-17, at about 02:51, on Q-9 (dialog): "Keep as built".

## Criteria

Every row of the live tests goes through a real entry (`bin/tmax`, `bin/tmaxclient`) and a real
socket in a private folder. "The default socket" is always the stand-in of a uid that has no account
(`SUDO_UID`, `test/helpers/default-socket-standin.ts`); "the home of the account" and "the temp
folder of the user" are private folders the test names to the entry through its fixture
(`test/fixtures/daemon-call-guard-entry.ts`): the real ones are never used, not even as strings.

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | A bare `tmax -e` while an editor owns the default socket is refused: exit 1, nothing on stdout, no request reaches the editor (its buffer is unchanged) | `test/unit/daemon-call-guard-live.test.ts`, row "C-1" |
| C-2 | A bare `tmax -e` while nobody holds the default socket is refused, and nothing starts: no socket file, no lock, no daemon, nothing that is tmax's written under the `HOME` of the call (the transpiler cache that the bun runtime writes under any `HOME` it starts with is not tmax's: `Library` on macOS, `.cache` on Linux — the latter not measured on a Linux machine) | same file, row "C-2" |
| C-3 | The shape of the second wrong call (`E="TMAX_SOCKET=… TMPDIR=… HOME=…"; env $E tmax -e …` in zsh) is refused; the saved workspace of the home it names is not written; no daemon | same file, row "C-3" |
| C-4 | A call whose `HOME` is the home of the account is refused, whatever its socket | `test/unit/daemon-call-guard.test.ts` (table), and the live file, row "C-4" |
| C-5 | A call whose `TMPDIR` is missing, is the temp folder of the user, or is the temp folder of the system (`/tmp`) is refused | the table; live rows "C-5", "C-5d" |
| C-6 | A call with the three private settings is admitted: by the environment; with the socket given by `-s` and by `--socket` on the client's door; through `src/main.ts`, `bin/tmax` and `bin/tmaxclient` with what the system really says | live rows "C-6a", "C-6b", "C-6c" |
| C-7 | `--not-private` admits a guarded call on both doors, and is read once: it reaches no parser and no request as an argument, and no TUI child; the one child that carries it is the daemon the launcher starts for that call (C-15) | live rows "C-7a…" (the fixture), "C-7, C-18: --not-private through the real entries themselves" (`bin/tmax`, `bin/tmaxclient`, `src/main.ts`) and "C-18" of the scripts test; the table, rows "C-7" (the parsers; the arguments of the TUI child); the compiled binary: `test/integration/binary-info-332.test.ts` |
| C-8 | `tmax file.txt` still opens the file in the editor that owns the default socket, and with no daemon still takes the route of the embedded editor; neither needs the flag | live rows "C-8a", "C-8b" |
| C-9 | The calls that start nothing are not touched: `--ping`, `--status`, `--help`, `--version` answer as before with no setting at all, and start nothing | live rows "C-9a"…"C-9d" |
| C-10 | The refusal goes to stderr, exit 1; it names each setting that is not private with its reason, and `scripts/run-tmax-private.ts`, and the flag | the table, rows "C-10"; every live refusal asserts on its words |
| C-11 | Every guarded verb of the two doors is admitted or refused by the same judgement: one list of verbs, one function, called once by each door before its first fallible step | the table, rows "C-11" (the census of verbs is read from the source by the test) |
| C-12 | `bun scripts/run-tmax-private.ts tmax -e '(+ 1 2)'` is admitted and answers | live row "C-12" |
| C-13 | When the system cannot name the home of the account, a guarded call without the flag is refused and the refusal says so | the table, rows "C-13" |
| C-14 | The callers of the repository keep working, each in its way: a script that starts a daemon of its own types the three private settings on every guarded call and carries no flag; a script for a person, on the editor of the person, carries the flag on every guarded call; where the flag stands in a name every call uses, the name carries it, and `bin/trt` expands its name the way that holds on a bash before 4.4; the harness of the sweep gives the client it spawns a private `HOME` and `TMPDIR`. The search of the scripts is tried on made lines (every verb the guard names, no free call), reads the files without an extension under `bin` and `scripts`, and finds no script outside the list that calls a door with a guarded verb. Every test file outside the piece that names an entry of a door in a string is in a table with its way, and a test of the way "settings" carries a private `HOME` and `TMPDIR` itself | `test/unit/daemon-call-guard-scripts.test.ts` (a way, and one count, by script; the search tried; the scripts outside the list; the ten test files; `bin/trt`; the harness); `test/integration/binary-info-332.test.ts` (the compiled binary with the three settings) |
| C-15 | A daemon the launcher starts for a call admitted by the flag is started with the flag too (the compiled binary runs `tmax --daemon`, a guarded verb) | the table, rows "C-15"; the live file, row "C-7a…" (the command line of the real daemon, source tree); `test/integration/binary-info-332.test.ts` (the command line of the daemon the compiled binary starts) |
| C-16 | The proof of step a on the final head: the three wrong calls are refused, no daemon starts, the saved workspace is not written | `GRADE/502/step-a-log-<head>.md` on the final head (record) |
| C-17 | The three typechecks, the full unit suite and the sweep behind the gate (record) | the record file |
| C-18 | `-w NAME`, `--workspace NAME` and `-w new:NAME` on the launcher's door are guarded: bare they are refused like every verb that starts a daemon; with the flag they are admitted | the table, rows "C-18"; the live file, row "C-11" (every verb of the launcher, read from its source), rows "C-7a…" and "C-7, C-18: --not-private through the real entries themselves" (through `bin/tmax` and `src/main.ts`) and row "C-18: --workspace NAME and -w new:NAME are guarded …" (through `bin/tmax`, bare and with the flag; added after the 9, F-19) |
| C-19 | The socket the guard judges is the socket the door uses. The client: the first `-s` names it and the first `--socket` replaces it, in either order. The launcher, which has neither: `TMAX_SOCKET`, else the default socket (a `-s` typed to it names nothing, and on its diagnostic pass-through it stands behind the `-s` the launcher puts first) | the table, rows "C-19"; the live file, rows "C-19" (through `bin/tmaxclient`), "C-19: on the launcher's door …" and "C-19: a --socket typed to bin/tmax …" (through `bin/tmax` and `src/main.ts`) |
| C-20 | A guarded verb after `--` is judged on both doors: the parsers of the doors read a verb wherever it stands | the table, rows "C-20"; the live file, row "C-20" |
| C-21 | A private `HOME` does not make a private `TMAX_WORKSPACE_DIR`, `TMAX_LOG_PATH` or `--init-file`: inside the home of the account (by what the names resolve to), each is refused by its own line; unset or private, each is admitted. An empty `TMAX_WORKSPACE_DIR` is "not set" for the guard and for the daemon alike (its reader takes it so since this piece: the workspace files of the daemon stay under its `HOME`, never in its working folder). A RELATIVE name is refused for every place a call names — first, wherever the caller stands: it would be judged against the working folder of the caller, and the daemon of the source tree reads it against the root of the repository (added after the 9, F-18) | the table, rows "C-21"; the live file, rows "C-21" (the three places), "C-21: an EMPTY TMAX_WORKSPACE_DIR …" (the workspace file of the real daemon) and "C-21: a RELATIVE name is refused …"; `test/unit/last-workspace-sandbox.test.ts`, row "an empty TMAX_WORKSPACE_DIR is not set" |
| C-22 | When the system has a name for the temp folder of the user and does not answer, a private `TMPDIR` cannot be judged: the call is refused and the refusal says so (never taken for "nothing to compare") | the table, rows "C-22"; the live file, row "C-22" |

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The doors: functions that send a request to a daemon for a command line | 2 | `runLauncher` (`src/cli/launcher.ts`: `bin/tmax`, the compiled binary) and `runTmaxClient` (`src/client/cli.ts`: `bin/tmaxclient`, and the launcher itself for `-e`, the diagnostic pass-through and the TUI) |
| Guarded verbs of the launcher | 14 | `-e`, `--test`, `--workspaces`, `--workspace-kill`, `--capture`, `--capture-html`, `--last-error`, `--backtrace`, `--list-buffers`, `--stop` (since #505: a guarded verb of both doors), `--agent-report` (since piece 3 of #811: the launcher hands it to the client and starts nothing), `--daemon`, `-w`, `--workspace` (the long form of `-w`; on the client's door it is a modifier): the list `LAUNCHER_GUARDED_FLAGS` and the guarded verbs of the client that the launcher's own source handles; the test reads them out of that source (`test/helpers/daemon-guard-census.ts`) |
| Guarded verbs of the client | 19 | `--eval`, `--script`, `--key`, `--keys`, `--command`, `--insert`, `--insert-stdin`, `--capture`, `--capture-html`, `--list-buffers`, `--kill-buffer`, `--save`, `--save-as`, `--last-error`, `--backtrace`, `--workspace-new`, `--workspace-kill`, `--stop` (since #505), `--agent-report` (since piece 3 of #811: the hook of an agent writes a report to the daemon of its terminal): the same list. Beside them, TWO verbs that only `--not-private` admits (since #505): `--apply` and `--force` |
| Calls that start nothing or open the editor (free) | 16, and 17 modifiers | `--help`, `--version`, `--ping`, `--status`, `--server-info`, `--frames`, `--clients`, `--diagnostics`, `--since-request`, `--messages`, `--workspaces` on the client's door (on the launcher's it starts a daemon), `--sweep` (the dry run: a read that changes nothing), `-t`, `--tui`, a file name, the bare `tmax`; the modifiers: `-s`, `--socket`, `--frame`, `--workspace`, `--json`, `-n`, `-c`, `-nw` (the client's), `--init-file`, `--clean`, `--tab-bar`, `--dev`, `--no-tty`, `--size` (the launcher's), `--no-wait` (the help of the client names it; its parser reads `-n`), `--agent` and `--terminal` (since piece 3 of #811: the agent and the terminal a report is for — they only modify `--agent-report`); and `--size=WxH`. `--stop`, `--apply` and `--force` left the lists in #505: `--stop` is a guarded verb, `--force` is admitted by `--not-private` alone (it makes the daemon of the default socket a target of the sweep, and with `--apply` it stops it). A long flag that is in neither list is guarded (the call fails closed). The four counts are read from the code by `test/unit/daemon-call-guard.test.ts`, row "the census of the spec counts what the code holds" |

| Other ways to a daemon, not through the two doors | 5 | `src/client/tui-client.ts` (the TUI: `RemoteEditor`), `tmax-use/src/instance.ts` (starts `src/server/server.ts` itself and refuses the default socket), `bin/tmax-mcp-confirmation.ts` (the confirmation bridge: guarded at its own entry since #505), `src/cli/stop-sequence-deps.ts` (`--stop`: the effects of the two doors, which judge the call first), `src/server/sweep.ts` run by its own entry (`bun src/server/sweep.ts --apply`: judged at that entry since #505) |
| The settings of a call that name a place | 5, and one argument | `TMAX_SOCKET` (or `-s`/`--socket`), `HOME`, `TMPDIR`, `TMAX_WORKSPACE_DIR`, `TMAX_LOG_PATH`: the type `Setting` of `src/cli/daemon-call-guard.ts` and every `TMAX_*` that `src/` reads for a place (`rg -n "TMAX_[A-Z_]+" src`); the table test counts both. And one argument: `--init-file` (the launcher hands it to the daemon it starts) |
| The callers of the repository whose call is guarded | 22 | `bin/trt` (the flag, when the person typed it); `scripts/fikra-ghost-ollama-live.sh`, `scripts/fikra-l2-live-e2e.sh`, `scripts/fikra-ollama-chat-live.sh` (the three settings typed: each starts a daemon of its own); `scripts/verify-socket-lifecycle.sh` (the flag: a script for a person, on the real default socket by design); `demos/demo-runner.py` (the flag in the name of its client: it drives the editor of the demo of the user, started outside the doors — Q-11); `tmax-use/src/client.ts` (`--eval`: the sweep, with a private `HOME` and `TMPDIR` from its harness); `test/unit/server-daemon.test.ts`, `test/unit/capture-meta-411.test.ts`, `test/unit/daemon-capture-parity.test.ts`, `test/unit/capture-size-411.test.ts`, `test/unit/capture-tab-bar-411.test.ts`, `test/integration/teval-error-output.test.ts`, `test/integration/binary-info-332.test.ts` (the compiled binary too), `test/unit/workspace-not-written-back-504.test.ts` (since #504: its live file, the real entry with the three settings), `test/unit/workspace-major-mode-live-496.test.ts` (since #496: its live file, the same way), `test/unit/agent-hooks-811d.test.ts` (since piece 3 of #811: its hook script starts the real entry `bin/tmaxclient`, the three settings typed in the environment of its spawn), `test/unit/pi-reports-888.test.ts` (since #888: its extension of pi starts the real entry `bin/tmaxclient`, the three settings typed in the environment of its spawn) (tests outside the pieces #502 and #505: the three settings); `test/integration/stop-embedded.test.ts` (since #505: the flag — its premise is the real default socket). The twenty test files outside the pieces that name an entry of a door in a string are in the table of the scripts test (fourteen with the three settings — #640, #641, #681, piece 3 of #811 and #888 added one each —, one with the flag, one with free calls only, four that pass strings to a function). The test files of the two pieces are not callers from outside: `test/unit/daemon-call-guard-505-live.test.ts` types the three settings and is classed with its piece. Search: `rg -n 'bin/tmaxclient\|bin/tmax\b(?!-use)\|["'"'"'`]src/main\.ts["'"'"'`]…' --pcre2` over `bin scripts test tmax-use adws bench demos`, read line by line on 2026-12-16 and again on 2026-12-17 for #505 |


| The private way itself | 1 | `scripts/run-tmax-private.ts`: sets the three; its own `--stop` is a guarded call since #505 and is admitted by the three settings it sets |
| The callers with free calls only (no change) | 4 | `test/unit/legacy-scaffolding-removed.test.ts` (`--version`), `tmax-use/test/headed.ts` (`--frames`, `--tui`), `tmax-use/src/embedded-instance.ts` (the embedded editor), `test/unit/server-daemon.test.ts` for its `--help`. (`test/integration/stop-embedded.test.ts` was the fifth until #505: its `--stop` carries the flag now) |

| The sources of "the user's" values, which do not read the environment | 4 | the default socket: `canonicalSocketPath()`; the home of the account: `dscacheutil -q user -a uid <uid>` (macOS, 9 ms) or `getent passwd <uid>` (Linux); the temp folder of the user: `getconf DARWIN_USER_TEMP_DIR` (macOS, 5 ms); the temp folder of the system: `/tmp` |

## Open (the proposals; the thirteen are decided)

A point under Open is not a finding. "asks" marks a point that was put to the user before round 1
because its answer changes the code or the text. The thirteen points were decided by the user on
2026-12-17 ("Decisions of the user"): no point is open. Each point keeps the text it was put with;
its `DECIDED` line says the label the user chose and what it means.

- **Q-1 (asks)** How tmax tells a person from an agent. The order's first option: an environment
  marker that the wrapper and the orders set, and a refusal that a person switches off once by a
  flag. The measure (`GUARD-HANDOFF.md`, section 2): a marker the caller must carry is forgotten
  like the three settings — neither call of the night carried one — and once the three values are
  judged it refuses nothing more. (a) the flag alone, with the three values judged: `--not-private`
  is how a person says "my own editor"; (b) a marker too (`TMAX_PRIVATE=1`), required beside the
  three values; (c) refuse only where a tool leaves its mark in the environment (`CLAUDECODE`, …),
  or only outside a terminal. Recommended: (a). DECIDED 2026-12-17: "One word" — (a), on which
  round 1 was built: `--not-private` alone; no marker (b) and no list of tools (c).
- **Q-2 (asks)** Opening a file: `tmax file.txt` on the default socket keeps working; the refusal
  concerns evaluation, keys and captures. (a) yes; (b) refuse bare `tmax` too. Recommended: (a).
  DECIDED 2026-12-17: "As built" — (a): opening a file is free (C-8).
- **Q-3 (asks)** A socket nobody holds. (a) refuse too, unless the three settings are there;
  (b) refuse only when an editor owns the socket. Recommended: (a).
  DECIDED 2026-12-17: "As built" — (a): a bare call on a socket nobody holds is refused too,
  and nothing starts (C-2).
- **Q-4 (asks)** The name of the flag. (a) `--not-private`; (b) `--my-editor`. Recommended: (a):
  a script of the repository may use a private socket with the real home on purpose, and then it is
  the home that is not private, not "my editor". DECIDED 2026-12-17: "One word" — (a):
  `--not-private`.
- **Q-5 (asks)** `tmax --daemon` is guarded too: a daemon started by a one-line command reads the
  home it is given the same way (the proof of step a, third call), and with no socket it is the
  ghost daemon itself. The three words of the user ("evaluates, sends keys or captures") do not
  name it. (a) guarded; (b) free. Recommended: (a). DECIDED 2026-12-17: "As built" — (a):
  `--daemon` is guarded.
- **Q-6** `--stop`, `--workspace-new`, `--sweep --apply` and the confirmation bridge reach or change
  the editor of the user too. They are not in the rule as the user wrote it. Recommended: leave;
  a proposal for another issue. DECIDED 2026-12-17: "Guard them" — not "leave": the four commands
  come under the rule of this spec, refused without the three private settings and free with
  `--not-private`. At the landing of the code, `--workspace-new` was in the guarded verbs already
  and the other three outside the rule. Not in this piece: issue #505. For the sweep the user
  decided later (2026-12-17, at about 13:10) that only `--not-private` admits it: SPEC-505.
- **Q-7 (asks)** When the system cannot name the home of the account (`dscacheutil` or `getent`
  absent or failing): (a) refuse, and say so; (b) let the call go. Recommended: (a): what is not
  known is not private. DECIDED 2026-12-17: "Refuse" — (a): the call is refused and the refusal
  says so (C-13).
- **Q-8 (asks)** On Linux the temp folder of the user is not known to tmax (no `getconf` name for
  it): a `TMPDIR` that is missing or is `/tmp` is refused, any other folder is taken for private.
  (a) that; (b) also refuse the folders under `/run/user/<uid>` and `/tmp/systemd-private-*`.
  Recommended: (a). DECIDED 2026-12-17: "As built" — (a); (b) is not built.
- **Q-9** A `HOME` that a shell profile sets somewhere else than the home of the account is taken
  for private. Recommended: leave; written in the goal. DECIDED 2026-12-17: "Keep as built" — a
  `HOME` that points somewhere else than the home folder of the account is not named as the home
  of the account; the other settings are judged each by its own line, as before (the private
  folders the tests make are of this kind).
- **Q-10 (asks)** `tmax -w NAME` opens a workspace; with no daemon on the socket it starts one
  there with the `HOME` of the caller, as `--daemon` does (round 1, F-1). (a) guarded like
  `--daemon`: a person types `tmax --not-private -w NAME`; (b) free as the opening of the editor.
  Recommended: (a). DECIDED 2026-12-17: "As built" — (a): guarded like `--daemon` (C-18).
- **Q-11 (asks)** `demos/demo-runner.py` drives the editor of the demo of the user, which it starts
  outside the two doors with the `HOME` of the shell; its client calls carry the flag (round 1, F-6).
  (a) the flag stays: the demo shows the configuration of the user; (b) the demo editor gets a
  private `HOME` too. Recommended: (a). DECIDED 2026-12-17: "Keep the word" — (a): the flag stays
  on the calls of the runner of the demo.
- **Q-12 (asks)** The harness of the sweep (`tmax-use/src/instance.ts`) starts its daemon by the
  server's own entry, not through a door, with the `HOME` of the caller: in a run without typed
  settings (CI) that daemon reads the init file and the saved workspace of the account and writes
  the workspace back. The client it spawns now gets a private `HOME` and `TMPDIR`; the daemon does
  not. (a) leave: the standing rule types the three settings for a sweep on the machine of the user,
  and CI has no account of a person; (b) the harness gives its daemon a private `HOME` too.
  Recommended: (a), and (b) as its own piece: it changes what the sweep's daemon loads.
  DECIDED 2026-12-17: "Private home too" — (b), as its own piece: the harness gives its daemon
  a private `HOME` too. Not in this piece: issue #506.
- **Q-13 (asks)** `--init-file FILE` is a sixth setting that names a place: the launcher hands
  it to the daemon it starts, and the daemon runs it as it is given, whatever its `HOME`. The
  rule of the user named three settings; this argument widens it (round 3, F-16). (a) judged
  like the other two: refused inside the home of the account; (b) not judged: it is typed on
  purpose. Recommended: (a). DECIDED 2026-12-17: "Keep it refused" — (a), as fixed after the
  finding of round 3 (F-16): judged like the other two and refused inside the home of the
  account (C-21).

## Out of this piece

- Why the text that lived only in the saved workspace is lost when a daemon writes it back: #504.
- A daemon that is given the home of the user could refuse to load the workspace: another issue.
- The unit-test wrapper gives its children a private `TMPDIR` and socket, not a private `HOME`:
  the callers that need one now carry it; the wrapper is not changed.
- `tmax-use` starts its daemon with the `HOME` of the caller: the sweep is run with typed private
  settings by the standing rule; the daemon's `HOME` was not changed by the piece that landed
  (`9a564b7a`). Q-12 is decided "Private home too": issue #506.
- `--stop`, `--sweep --apply` and the confirmation bridge are outside the rule the code landed
  with; `--workspace-new` is in it (it is one of the guarded verbs, and both doors read that
  list). Q-6 is decided "Guard them": issue #505, which brings the three under the rule (`--stop`
  and the bridge like every guarded call; the sweep by `--not-private` alone).
- The script `scripts/verify-socket-lifecycle.sh` works on the real default socket by design and
  runs `--sweep --apply` there: a script for a person; an agent must not run it.
- The three `scripts/fikra-*-live*.sh` were changed to type the three settings and were not run:
  they need ollama and a `claude` with `--permission-prompt-tool`. If one of them relied on
  something the init file of the account defines, it will say so when it is next run.

## Where the rest is

- The record of the run: `RECORD-502-private-daemon-calls.md`.
- The order of the tab: `GUARD-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/502/` (not committed).
