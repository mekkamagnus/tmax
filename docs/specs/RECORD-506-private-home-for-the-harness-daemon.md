# RECORD-506 — the record of the run of the private HOME for the daemon of the harness (#506)

The history of the rounds of `SPEC-506-private-home-for-the-harness-daemon.md`. A section is added
after each round, and a line by finding in the table; nothing that is written is reworded, but for
the Status of a finding, which each round brings up to date. A correction is a new line that says
what it corrects. This file is never read whole in a round: a round reads the spec, the section of
the round before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it.

| ID | Round | Criterion | Severity | The finding | Status |
|---|---|---|---|---|---|
| — | — | — | — | (none before round 1) | — |

## Measured before round 1

All on `main` `200263b4` (the tree before the piece), on 2026-12-18, with a private socket, a
private `TMPDIR` and a private `HOME` standing for the home of the account — typed in the scripts;
the real home of the account is never named to a daemon. One daemon at a time: light runs.

| What | Result | Log |
|---|---|---|
| Does the init file of the home run in the daemon of the harness? | YES. The sentinel file defined a function; the daemon answered 42 to a call of it | `GRADE/guard2/506/measure-1.log`, line 1 |
| What is written under the home by the start of the daemon? | `~/.config/tmax/messages.log` (274 bytes) and 150 files of Bun's cache of transpilation (`~/Library/Caches/bun/@t@/*.pile`) | the same log, line 2 |
| Is the saved workspace of the home read or written? | NO, neither. The harness isolates it since BUG-61: the workspace folder of the instance is `<socket>-ws`; after the close it holds `default.json` and its copy. The sentinel file of the home (not JSON) is as it was: had it been read, an error would have come | the same log, lines 3, 8 and 9 |
| What is written under the home by a file opened and saved, and by the close? | `messages.log` grows (1282, then 1511 bytes); nothing else | the same log, lines 6 and 7 |
| What does a private `HOME` cost the daemon? | Nothing measured: 3.3 to 4.6 seconds to the first answer in all three ways (the same private home again; a new one each time; a new one with `BUN_RUNTIME_TRANSPILER_CACHE_PATH` naming a warm folder), eight fresh daemons by way, under the load of the machine (another tab's suite was running) | `GRADE/guard2/506/measure-2.log` |
| Does the embedded instance run under the home of the caller? | NO. `tmax-use/src/embedded-instance.ts` spawns with `HOME=<an isolated folder>` (read in its source, lines 14 to 99) | — |
| Does the unit suite run the tests of the harness? | NO. `scripts/run-unit-tests.ts` lists `test/unit/*.test.ts` at the TOP level only (493 files, less the `adw-*`: the suite says 458); the 14 files under `test/unit/tmax-use/` are of no suite | — |
| Are those files green? | NOT all: run alone on the tree of `main` `200263b4`, `instance.test.ts` has 3 rows red (a fake spawn never makes the socket; the launch polls 400 × 100 ms; the rows allow 15 s) and `client.test.ts` has 1 (a result not trimmed) | `GRADE/guard2/compare/r506-1/TABLE.md` |
| What else of the harness process reaches the daemon? | Everything in its environment, as before: in a unit test the preload names `TMAX_LOG_PATH` for the process, and the daemon's log goes there | `src/editor/log-persist.ts`; `bunfig.toml` |
| RED, SEEN on the tree before the change | The three rows of the piece failed on what they judge: the marker of the stand-in was found through `~` by the daemon (its HOME was the stand-in); the marker of the private home was not found; the recorder was given the HOME a caller asked for | `GRADE/guard2/506/red-1.log` |
| After the change: the stand-in after a start, a file opened and saved, and a close | UNCHANGED (its 3 files); the init file did not run; the folder of the instance (workspace, private home) was gone after the close | `GRADE/guard2/506/measure-1-after.log` |
| Does any source read `XDG_CONFIG_HOME`? | NO (`rg` over `src`). The init file is `$HOME/.config/tmax/init.tlisp` | — |

**A correction of the text of the issue:** it says the daemon of the harness "writes the workspace
back (the damage of #504)". The measure says the harness's daemon does not read or write the
workspace of the home since BUG-61. What it does under the home of the caller today is the two
lines above: it RUNS the init file of the account, and it WRITES its messages into the log of the
account.

## Rounds

(none yet)
