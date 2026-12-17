# RECORD-502 — the record of the run of tmax refuses a daemon call without private settings (#502)

The history of the rounds of `SPEC-502-private-daemon-calls.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded. A correction is a new line
that says what it corrects. This file is never read whole in a round: a round reads the spec,
the section of the round before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | Goal, C-11 | MEDIUM | `tmax -w NAME` and `-w new:NAME` start a daemon on the default socket with the `HOME` of the caller (`ensureDaemon`, `launcher.ts:414-428`), and `new:` changes the editor by the launcher's own client; `-w` is in the free list; no live row sends it | fixed `bcde7a04`, closed round 2 |
| F-2 | 1 | C-6, C-11 | LOW | the live row titled "the socket given by -s" sends `--socket` (`daemon-call-guard-live.test.ts:392-397`); no row runs `bin/tmax` or `bin/tmaxclient` themselves, which the spec says | fixed `bcde7a04`, closed round 2 |
| F-3 | 1 | C-6, C-11 | LOW | the guard takes the first of `-s`/`--socket` (`daemon-call-guard.ts:104-112`); the client lets `--socket` win over `-s` (`cli.ts:187-203`): a call is admitted for one socket and reaches another | fixed `bcde7a04`, closed round 2 |
| F-4 | 1 | C-11 | LOW | `--` stops the guard (`daemon-call-guard.ts:87`); the client's parser has no end-of-options: `tmaxclient -n -- --eval '(+ 1 2)'` is not judged | fixed `bcde7a04`, closed round 2 |
| F-5 | 1 | C-13 | LOW | a `getconf DARWIN_USER_TEMP_DIR` that fails is silent (`daemon-call-guard-deps.ts:68-72`, `daemon-call-guard.ts:169`): the temp folder of the user is not compared and `notKnown` stays empty | fixed `bcde7a04`, closed round 2 |
| F-6 | 1 | C-14 | LOW | three `scripts/fikra-*-live*.sh` and `demos/demo-runner.py` start a daemon on a private socket with the `HOME` and `TMPDIR` of the shell, admitted by the flag: such a daemon reads the init file and the saved workspace of the account and writes the workspace back | fixed `bcde7a04`, closed round 2 |
| F-7 | 2 | C-2, C-21, C-3, C-14 | MEDIUM | three rows of the piece are red on the Linux runner of CI (`.github/workflows/ci.yml:88`): two spell `/private/tmp` (a link of macOS: `daemon-call-guard.test.ts:67`, `:274`), and row C-3 starts `/bin/zsh`, which `ubuntu-latest` has not (`daemon-call-guard-live.test.ts:109`) | fixed `f7c4a7db` on macOS, confirmed round 3 by reading; on Linux not yet: F-17 |
| F-8 | 2 | C-14 | LOW | the search of the scripts test does not know `-w` and `--workspace`, guarded since round 1 (`VERB`, `daemon-call-guard-scripts.test.ts:52`): a script line `"$TMAX" -w demo` would not be seen | fixed `f7c4a7db`, closed round 3 for the folders it read; the member in `test/` is F-12 |
| F-9 | 2 | C-7 | LOW | C-7 says the flag reaches "no child as an argument"; C-15 has the daemon the launcher starts carry it (`daemon-call-guard.ts:260`, `launcher.ts:131`); the TUI child has no row | fixed `f7c4a7db`, closed round 3 |
| F-10 | 2 | C-2, C-19 | HIGH | on the launcher's door the guard reads `-s`/`--socket`, which the launcher does not have (`readSettings`, `daemon-call-guard.ts:123`): `tmax -s <private> -e …` with no `TMAX_SOCKET` and a private `HOME` and `TMPDIR` is admitted, `ensureDaemon` starts a daemon on the default socket, and the client's door refuses afterwards (found by the coach of round 2; `--socket` is an unknown flag of the launcher and starts nothing) | withdrawn as written (round 2, by measure); what holds is F-11 |
| F-11 | 2 | C-19 | LOW | CORRECTION of F-10, by measure (row "C-19: on the launcher's door …", `GRADE/502/files/red-f10/`): `tmax -s <private> -e …` starts NOTHING — the launcher stops the call at `unknown flag '-s'` (`parseArgs` refuses a short flag it does not know). What holds: on the launcher's door the guard reads a name the launcher does not use — with a private `TMAX_SOCKET`, `tmax -s <default socket> --capture` is refused although the call goes to the private socket (a false refusal) | fixed `f7c4a7db`, closed round 3 by reading; the shape with `--socket` behind the launcher's `-s` has no row: F-14 |
| F-12 | 3 | C-14 | MEDIUM | a caller in a folder no search reads: `test/integration/binary-info-332.test.ts:32`, `:41` call the compiled `tmax -e` with `env: { ...process.env, TMAX_SOCKET }` — the `HOME` and `TMPDIR` of the run; refused now; the file is in `bun run test` (`test:integration`), not in the census of the spec | fixed `0e5cebdf`, closed round 4 |
| F-13 | 3 | C-21 | LOW | `TMAX_WORKSPACE_DIR=""` is taken for unset by the guard (`daemon-call-guard.ts:177-181`) and for `""` by the daemon (`workspace.ts:43`, `??`): its workspace files fall into its working folder; no row sends an empty value | fixed `0e5cebdf`, closed round 4 |
| F-14 | 3 | C-7, C-19 | LOW | `--not-private` goes through the fixture only (no row through `bin/tmax`, `bin/tmaxclient` or `src/main.ts`); and `bin/tmax --socket <default socket> --capture` with a private `TMAX_SOCKET` (the typed `--socket` behind the launcher's `-s`) has no row | fixed `0e5cebdf`, closed round 4 |
| F-15 | 3 | C-14 | LOW | `bin/trt:19-20`: `FLAG=()` and `"${FLAG[@]}"` under `set -euo pipefail`: on a bash older than 4.4 (the 3.2 of macOS) an empty array is an unbound variable, and `bin/trt` without the flag exits 1 before tmax; the row of the scripts test matches the text and does not run the script | fixed `0e5cebdf`, closed round 4 by reading (measured on the bash 3.2 of macOS in round 3) |
| F-16 | 3 | C-21 | LOW | `--init-file` is a sixth setting that names a place the guard does not judge (`launcher.ts:132-133`, `server.ts:1866`): inside the home of the account it is admitted with a private `HOME`; the daemon reads it | fixed `0e5cebdf`, closed round 4 (Q-13 asks the user) |
| F-17 | 3 | C-2, C-7 (old) | LOW | to measure: `treeOf` leaves out `Library` only (`daemon-call-guard-live.test.ts:139-151`); on Linux bun keeps its cache under `$HOME/.cache`, so row C-2 may be red on the Linux runner | `Library` and `.cache` left out in `0e5cebdf`; round 4: open, not measured on a Linux machine |
| F-18 | 4 | C-21 | LOW | a relative `TMAX_WORKSPACE_DIR`, `TMAX_LOG_PATH` or `--init-file` is judged against the working folder of the caller (`resolvedPath`, `socket-path.ts:51`), and the daemon of the source tree reads it against the root of the repository (`exec-target.ts:43-46`): admitted from a folder outside the home, the daemon writes into the working tree of the repository; no row sends a relative name | fixed `9bf81dde` after the 9, red first on the head of round 4 (`GRADE/502/files/red-f18/`); not graded by a round |
| F-19 | 4 | C-18 | LOW | "with the flag they are admitted" is proven for `-w NAME` only: `--workspace NAME` with the flag goes through no door, and `-w new:NAME` through none, bare or with the flag | rows in `9bf81dde` after the 9 (green before and after: rows that were missing); not graded by a round |
| D-1 | decisions 1 | P-2 | MEDIUM | the DECIDED line of Q-12 adds a private `TMPDIR` to the decision of the user, whose label ("Private home too") and option (b) name a private `HOME` only | fixed `8f6b2b36`, closed round 2 |
| D-2 | decisions 1 | P-3 | MEDIUM | the DECIDED line of Q-9 reads as if a call were admitted by its `HOME` alone; the guard judges each setting by its own line and admits a call only when none is named | fixed `8f6b2b36`, closed round 2 |
| D-3 | decisions 1 | P-4 | MEDIUM | a line under "Out of this piece" puts `--workspace-new` outside the rule with the other three commands; it is one of the guarded verbs of the client (`daemon-call-guard.ts:40`), which both doors read | fixed `8f6b2b36`, closed round 2 |
| D-4 | decisions 1 | P-1 | LOW | the heading of Open still says "proposals, until the user decides" | fixed `8f6b2b36`, closed round 2 |

## Before the rounds

- **The proof of step a** (2026-12-16 15:17, head `06e79fa4`): the two wrong calls of the night
  and the third shape (names as long as an agent's temp folder), made on private folders through
  `bin/tmax`. The first starts a daemon on the default socket (a stand-in); the second and the
  third start one with the home they inherit and write the saved workspace back about 5 s after
  the call (the text that lived only in it: 1 time before, 0 after). Log:
  `GRADE/502/step-a-run4.console.txt`.
- **The measure of step b:** a process cannot see whether a setting was typed or inherited; Bun
  cannot name the home of the account once `HOME` is set; `dscacheutil` (9 ms), `getconf` (5 ms)
  and `canonicalSocketPath()` can. `GUARD-HANDOFF.md`, section 2.
- **The census of the callers** (12 with a guarded call, 5 with free calls only, 1 the private
  way): the table of the spec; each line read on 2026-12-16.
- **Red first** (2026-12-16 15:58, the live rows run while the two doors were still the source of
  main `06e79fa4`; the pure module was there, called by nothing): 7 rows red, each for its own
  reason — C-2, C-3, C-4, C-5, C-1 got exit 0 where the refusal must give 1 (the bare call and
  the wrongly set call were admitted; the shell shape started a daemon); C-10: the usage had no
  flag; C-7: `--not-private` was an unknown flag. 7 rows green that must keep working before and
  after (C-8a, C-8b, C-9a–c, C-9d, C-6a/b, C-6c, C-12). No daemon and no folder left. Log:
  `GRADE/502/red-live-on-main-doors.log`. The table test of the module: 22 rows; the scripts
  test: red on its flag row (no script carried the flag), green on its count row.
- **Green with the doors wired** (2026-12-16 16:06; again after the callers, 19:39): the live file 14 of 14
  (`GRADE/502/green-live-run2.log`, `GRADE/502/files/batch1/`), the table 22 of 22, the scripts 2
  of 2. `bun run typecheck` exit 0 (the four typechecks; `GRADE/502/typecheck-2.log`, 19:43).
- **The proof of step a on the guarded head** (2026-12-16 19:48, worktree at `08fc5ae6` with the
  piece uncommitted): the three wrong calls refused (C-16), no daemon, the saved workspace of the
  stand-in home with the same hash before and after, the init file read 0 more times. Log:
  `GRADE/502/step-a-on-guarded-head-08fc5ae6-worktree.md`. It is run again on the head that lands.
- **Files red on this head and red on `06e79fa4` alike** (run on a copy of the tree of main made
  with `git archive 06e79fa4`; `GRADE/502/main-*.log`): `test/unit/tmax-use/instance.test.ts`
  (16 pass, 3 fail: three rows whose fake daemon never makes the socket time out at 15 s while
  `launch` polls 400 × 100 ms), `test/unit/tmax-use/client.test.ts` (9 pass, 1 fail: a stub
  answers `"  42  "` and the row expects `"42"`), `test/unit/chore44-baseline-inventory.test.ts`
  (5 pass, 2 fail: 8 names of the Editor's public surface and the Markdown command inventory
  are not in the frozen lists), one row of `test/unit/capture-meta-411.test.ts` (P2-6: the
  source root is `/tmp`, not null) and `test/integration/stop-embedded.test.ts` (0 pass, 1 fail:
  the socket of the embedded session never appears). None is in a line this piece changes.

## Round 1 — 2026-12-16

- **Head:** `4727c2ed`. **Grader:** glm-5.4[1m] (codex at its limit: its probe answered exit 1).
- **Verdict:** C-1 to C-15 MET; C-16 and C-17 DEFERRED. `GRADE: 7/10`. Six findings (one MEDIUM,
  five LOW), `GRADE/502/round-1/grade.md`.
- **Coach:** glm-5.4[1m], read against the code before any fix (its whole answer is
  `GRADE/502/round-1/COACH.md`; the lines of the table above are its lines; each finding held):
  - F-1, the goal and C-11, MEDIUM, `launcher.ts:414-426`: a route of the launcher that starts a
    daemon for a word the guard lists as free; the two lists of the guard; `-w` joins
    `LAUNCHER_GUARDED_FLAGS`; a person types `tmax --not-private -w NAME`. Member: `-w NAME`
    without `new:`; none other (the five other callers of `ensureDaemon` are behind a guarded word).
  - F-2, C-6 and C-11, LOW, `daemon-call-guard-live.test.ts:399-404`: a row whose witness is not
    what its title and the spec name; the two helpers of the live file; send `-s`, and one
    admitted and one refused row through `bin/tmaxclient`. Member: the client's door never ran
    with what the system really says (every row stood facts in through the fixture); a title named
    a row "C-5d" that the spec did not have.
  - F-3, C-6 and C-11, LOW, `daemon-call-guard.ts:100-102`: the guard judges a value other than
    the one the door uses; `readSettings`; the rule of the client (`--socket` replaces `-s`) and a
    table row with both spellings in both orders. Member: the other order; "admitted by the
    launcher, refused by the client" is not a hole (the call went to the default socket before
    #502 too).
  - F-4, C-11, LOW, `daemon-call-guard.ts:82`: the guard reads the command line otherwise than
    the parser it guards; `isGuardedCall`; the stop at `--` goes. Members: `--list-buffers`,
    `--last-error`, `--backtrace` after `--` on the pass-through of the launcher, and every verb
    of the client, `--insert-stdin`, `--save`, `--kill-buffer` among them.
  - F-5, C-13, LOW, `daemon-call-guard-deps.ts:62-76`: a source that does not answer is taken for
    "there is nothing to compare"; `guardFactsOf`; `userTempFolderOf` answers `{ folder, why }`
    and `judgeSettings` refuses TMPDIR when the why is not empty. Member: none.
  - F-6, C-14, LOW, the three fikra scripts and `demo-runner.py`: a caller that starts a daemon
    with the `HOME` of the shell behind the flag; the rule the scripts test pins; the three
    settings typed on each line that starts a daemon, and no flag there. Members:
    `verify-socket-lifecycle.sh` (a person's script, by design) and `tmax-use/src/instance.ts:68`
    (the daemon of the sweep, outside the doors).
  - MORE: `core/workspace.ts:43` and `editor/log-persist.ts:27` take `TMAX_WORKSPACE_DIR` and
    `TMAX_LOG_PATH` before they look at `HOME`: a call with a private `HOME` and one of them
    inherited from the account was admitted. `readSettings` reads both; `judgeSettings` refuses
    each inside the home of the account.
- **Classes:** (1) a word a door uses to start a daemon or to send a request, listed free (F-1);
  (2) a row whose witness is not the thing named (F-2); (3) the guard reads a value otherwise
  than the door or the daemon uses it: the socket (F-3), `--` (F-4), and the two settings the
  daemon reads before `HOME` (MORE); (4) a source that does not answer is taken for an answer
  (F-5); (5) a caller that gives a daemon the `HOME` of the shell behind the flag (F-6).
- **Fix:** `bcde7a04` (the code and the rows), the spec in `87592de3`. By class: (1) `-w` and
  `--workspace` guarded on the launcher's door; (2) the live file sends `-s` and `--socket`, and
  goes through `bin/tmax` and `bin/tmaxclient` with what the system says; (3) the socket read as
  the client reads it, `--` no verb, `TMAX_WORKSPACE_DIR` and `TMAX_LOG_PATH` judged (C-19, C-20,
  C-21); (4) C-22; (5) the three fikra scripts type the three settings. Two departures from the
  coach: `bin/tmax` has a row of its own although it is one `exec` line (the spec names it), and
  `demo-runner.py` keeps the flag: it starts no daemon through a door and drives the editor of the
  demo of the user on purpose (Q-11 asks). Three faults of the tab's own new code were found by
  its rows before the commit: `--` itself judged a verb; the word after a flag taken as its value
  when it was another flag; a refusal that did not name the value it refused.
- **Tokens (bytes / 4):** prompt 1865, spec 3419, verdict 1430, coach 1852.

## Round 2 — 2026-12-16

- **Head:** `24827134`. **Grader:** glm-5.4[1m] (codex at its limit: probe exit 1).
- **Verdict:** the six findings of round 1 fixed; C-1 to C-15 and C-18 to C-22 MET; C-16
  and C-17 DEFERRED. `GRADE: 8/10`. Three findings (one MEDIUM, two LOW),
  `GRADE/502/round-2/grade.md`.
- **Coach:** glm-5.4[1m], read against the code before any fix (its whole answer is
  `GRADE/502/round-2/COACH.md`; "the three findings hold"):
  - F-7: no line of its own (the third row rested on the word of the grader that the Linux
    runner has no zsh; read: `.github/workflows/ci.yml` runs `bun run test:unit` on
    `ubuntu-latest`).
  - F-8, C-14, LOW, `daemon-call-guard-scripts.test.ts:52` (`VERB`), `:51` (`ENTRY`), `:29`
    (`WAY_OF`): a line of a script that calls a door with a guarded verb and that the
    search does not see; `VERB`, built from the two sets the guard exports, with a row that
    compares the two. Members: `ENTRY` does not know `src/main.ts`; `WAY_OF` is a list by
    hand that counts only its own keys — a new script that calls a door is never asked for.
  - F-9, C-7, LOW, the row C-7 against C-15 and `cli.ts:392`: a sentence of the spec wider
    than the code; the sentence of C-7; "no parser, no request, and no child as an argument,
    but the daemon of C-15", and one row on the arguments of the TUI child. Member: the
    source daemon too (`exec-target.ts:36`): the flag is put on the command line of a
    program with no door.
  - MORE, given as HIGH, C-19: "on the launcher's door the guard reads `-s`; `tmax -s
    <private> -e …` is admitted and `ensureDaemon` starts a daemon on the default socket".
    **Measured by the tab before the fix (row "C-19: on the launcher's door …",
    `GRADE/502/files/red-f10/`): it does not hold** — the launcher stops that call at
    `unknown flag '-s'`; nothing starts (F-10 withdrawn). What holds is F-11: the guard
    judged a name the launcher does not use.
- **Classes:** (1) a row that assumes the system it was written on (F-7); (2) a search
  that keeps a copy of a list and a list nobody extends (F-8); (3) a sentence of the spec
  wider than the code (F-9); (4) the guard judges a value other than the one the door uses
  (F-11: the class of F-3, on the other door).
- **Fix:** `f7c4a7db` (the code and the rows), the spec in `ce40d84e`. By class: (1) the two
  rows ask the system what `/tmp` resolves to; the wrong call is made as a program hands its
  settings to another (every system) and as the line in zsh (where zsh is) — run with the
  shell pointed at nothing: 20 of 20 (`GUARD_TEST_ZSH`, a knob of the test file); (2) the
  verbs and the entries of the search are read from the guard, the search is tried on made
  lines, every script outside the list is asked, a line of documentation is no call, the
  harness of the sweep has its row; (3) `tuiClientArgs` in the client and a row of the
  table; (4) `readSettings` takes the door: the launcher judges `TMAX_SOCKET` only. The
  Linux half of the guard (F-7, consequence) is exercised only where Linux runs: the rows
  through `src/main.ts`, `bin/tmax` and `bin/tmaxclient` read what the system says on the
  system they run on, and CI runs them on Linux.
- **A slip of the tab, recorded:** F-10 was written into this record on the word of the coach
  before it was measured, as HIGH. A claim goes in after its measure.
- **Tokens (bytes / 4):** prompt 3847, spec 4524, verdict 1072, coach 1329.

## Round 3 — 2026-12-16

- **Head:** `42b3e5f4`. **Grader:** glm-5.4[1m] (codex at its limit: its probe answered exit 1).
- **Verdict:** C-14 NOT MET; C-16 and C-17 DEFERRED. `GRADE: 7/10`. 6 findings as the grader numbered them (`GRADE/502/round-3/grade.md`):
  - 1. MEDIUM — C-14 (the callers of the repository). `test/integration/binary-info-332.test.ts:32` and `:41` call the compiled `dist/tmax` with `-e` and `env: { ...process.env, TMAX_SOCKET: socket }`.
  - 2. LOW — C-21 (the guard reads a value otherwise than the daemon uses it). `src/cli/daemon-call-guard.ts:177-181` treats `TMAX_WORKSPACE_DIR=""` as unset, so the call is admitted. The daemon reads it with `??` (`src/core/workspace.ts:43`), so for it the folder is `""`. Its paths become `default.json` and the like, relative to its own working folder (`workspace.ts:393`).
  - 3. LOW — C-7 and C-19 (shapes no row sends through the real doors).
  - 4. LOW — C-14 (`bin/trt`). `bin/trt:19-20` sets `FLAG=()` and runs `"${FLAG[@]}"` under `set -euo pipefail`.
  - 5. LOW — `--init-file`, a place the guard does not judge. `src/cli/launcher.ts:132-133` hands `--init-file` to the daemon the launcher starts, and the daemon reads it (`src/server/server.ts:1866`).
  - 6. LOW, not measured — F-7 (a row that assumes the system it was written on). `treeOf` (`daemon-call-guard-live.test.ts:139-151`) leaves out only `Library`, which is where bun keeps its cache on macOS. On Linux bun keeps that cache under `$HOME/.cache`. If that is right, row C-2 is red on the Linux runner, because a bun that starts with the `HOME` of the row writes there. No run on Linux is in the evidence, so this i
- **Coach:** glm-5.4[1m], read against the code before any fix (its whole answer is `GRADE/502/round-3/COACH.md`; the lines of the table above are its lines):
  - F-12: no line of its own (in MORE: the only caller under `test/` is `binary-info-332`; the glob of the scripts test reads no file without an extension — `bin/tmax`, `bin/tmaxclient`, `bin/trt` — a blind spot with nothing in it today).
  - F-13, C-21, LOW, `daemon-call-guard.ts:127`, `:178`, `workspace.ts:43`, `:393`: a setting whose empty value the guard and its reader in the daemon take differently; the reader `src/core/workspace.ts:43`; `||` for `??` there and a row that sends `TMAX_WORKSPACE_DIR=""` (the other way, the guard refusing "", leaves the drop for a daemon started outside the doors). Member that changes no judgement: `HOME=""`.
  - F-14, C-7 and C-19, LOW, `daemon-call-guard-live.test.ts:507-519`: a shape sent through no real entry; the rows that go through `binTmax`, `binTmaxclient` and `realEntry`; the flag through the three, with a private `HOME` and `TMPDIR` and the stand-in socket as `TMAX_SOCKET` — never the `HOME` of the account; and `--socket` behind the `-s` of the launcher. Members: `-w NAME` with the flag through the fixture alone; `dist/tmax` is the entry of no row.
  - F-15, C-14, LOW and MEDIUM where `/bin/bash` 3.2 is the bash that `env` finds, `bin/trt:19`, `:21`: the expansion of an array that may be empty under `set -u` on a bash before 4.4; the expansion line; `"${FLAG[@]+"${FLAG[@]}"}`. Members: none (`scripts/link.sh:12` has two names in its array; `scripts/tmax-tmux-audit.sh:81`, `:83` run only in an else).
  - F-16, C-21 and the census row "5", LOW, `launcher.ts:133`, `daemon-call-guard.ts:156`: a name of a place a daemon reads as it is given, whatever its `HOME`; the user's word first (a point under Open), then `Setting`, the goal, and `--init-file` read on the launcher's door, refused inside the home of the account; the census 5 → 6. Member: none (`--clean` names no place).
  - F-17, C-2, LOW, not measured, `daemon-call-guard-live.test.ts:143`: a row that leaves out, by the name of one system, what the bun runtime writes under a `HOME`; measure first; then leave out `Library/Caches` and `.cache`. Member: `ZSH` (row C-3 through zsh on the Linux runner).
  - MORE: none.
- **Classes:** (1) a caller in a folder no search reads (F-12); (2) a setting whose empty value two readers take differently (F-13); (3) a shape sent through no real entry (F-14); (4) the expansion of an array that may be empty on an old bash (F-15); (5) a name of a place the guard does not judge (F-16); (6) a row that assumes the system it was written on, the class of F-7 (F-17).
- **Fix:** `0e5cebdf` (the code and the rows), the spec in `326f5d00`. By class: (1) `test/integration/binary-info-332.test.ts` carries the three settings; the scripts test holds the table of the ten test files outside the piece that name an entry of a door in a string, reads the files without an extension under `bin` and `scripts`, and reads the count of the census from its lists (the row said 12 and listed 13: 14 now); (2) the reader of the daemon takes an empty `TMAX_WORKSPACE_DIR` for "not set" — red on the reader of the previous commit (`GRADE/502/files/red-f13.log`), a live row sees the workspace file of the real daemon land under its `HOME`; (3) the flag through `bin/tmax`, `bin/tmaxclient` and `src/main.ts`; `-w` with the flag; `--socket` behind the `-s` of the launcher, both ways round; the compiled binary itself: a bare call refused with nothing started, the flag admitted, its daemon carrying the flag; (4) the safe expansion, measured on the bash 3.2 of macOS; (5) `--init-file` read on the launcher's door and refused inside the home of the account (Q-13 asks); (6) `Library` and `.cache` left out — not measured on Linux. The member of F-17 (zsh on the Linux runner) was closed in round 2: the row holds without zsh.
- A slip of the tab, recorded: to see that `bin/trt` reaches tmax, the tab ran it with NO socket at all (it removed `TMAX_SOCKET` with `env -u`, which the rules forbid by name) and trusted the guard under test to refuse it. It did, and nothing started (`ps`: no daemon began in that minute); the stand-in for the default socket (`SUDO_UID`) was the way, and it is what the row uses. Second slip, in the row of the compiled binary: it spread the environment of the run, which carries a private `TMAX_SOCKET`, where it meant to give none — the guard admitted the call (rightly) and a private daemon stayed behind; stopped by its pid after reading its environment; the row builds its environment word by word now.
- **Tokens (bytes / 4):** prompt 4055, spec 4698, verdict 1159, coach 1790.

## Round 4 — 2026-12-16

- **Head:** `1645620d`. **Grader:** glm-5.4[1m] (codex at its limit: its probe answered exit 1).
- **Verdict:** every criterion MET; C-16 and C-17 DEFERRED. `GRADE: 9/10`. 2 new findings: F-18, F-19 (`GRADE/502/round-4/grade.md`).
- **Coach:** none — the round gave 9, and the loop stops at the first 9.
- **Classes:** (1) the guard reads a value otherwise than the daemon uses it — a RELATIVE name, the class of F-3, F-11 and F-13 (F-18); (2) a shape that no row sends through a door (F-19, the class of F-2 and F-14).
- **Fix:** after the 9, not graded by a round: (1) a relative `HOME`, `TMPDIR`, `TMAX_WORKSPACE_DIR`, `TMAX_LOG_PATH` or `--init-file` is refused (the daemon of the source tree reads a relative name against the root of the repository, not against the working folder of the caller); (2) `--workspace NAME` and `-w new:NAME` have their rows, bare and with the flag, through the fixture and through `bin/tmax`. The commits are in the section "Evidence".
- **Tokens (bytes / 4):** prompt 5437, spec 5263, verdict 1522, coach 0.

## After the 9 — 2026-12-16

The loop stopped at the 9 of round 4. Its two LOW findings were read against the code by the tab and
fixed after the 9; no round graded them and no coach ran (the lead decides whether a read of them is
wanted before the landing).

- **F-18, a relative name.** Red first, on the head of round 4: a relative `HOME` was admitted
  (`GRADE/502/files/red-f18/`). The fix (`9bf81dde`, the spec in `e6b967a0`): a relative
  `TMAX_SOCKET`, `HOME`, `TMPDIR`, `TMAX_WORKSPACE_DIR`, `TMAX_LOG_PATH` or `--init-file` is refused —
  first, wherever the caller stands. Through the real entry the worktree is under the home of the
  account, and a relative `ws` was refused as "inside the home" by the rule that came first: refused
  either way, but by a rule that depended on where the caller stands; the rule of the relative name
  stands before it now (one row of the table and one of the live file, with the home of the account
  set to the parent of the working folder). Measured on the way: the bun RUNTIME puts its cache
  under whatever `HOME` it is given, a relative one too; the two children of the row that carry a
  relative `HOME` or `TMPDIR` run in the private folder of the test, so that what the row compares
  under the root of the repository is only what tmax could write.
- **F-19, the two spellings of `-w`.** Rows in `9bf81dde`: `--workspace NAME` and `-w new:NAME`, bare
  through `bin/tmax` (refused), and with the flag through `bin/tmax` on the stand-in socket with a
  private `HOME` (admitted: the workspace is made in the daemon of the stand-in).
- **One row more before the mutation run (`23dde079`).** Walking the mutations planned, one had no
  row to kill it: had the launcher stopped handing the flag to the client's door on the diagnostic
  pass-through, `tmax --not-private --capture` would have been refused there. The row sends that call
  through `bin/tmax`.
- **Tokens of round 4 (bytes / 4):** prompt 5437, spec 5263, verdict 1522.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. Every number is read from its log by
`GRADE/502/record-evidence.ts`; the rows, the suite, the sweep and the proof were run on `74671ead`, the head
before the commit of this section (a commit of the record alone).

- **Full unit suite (C-17):** 8473 pass, 20 fail, 4 skip, 1 todo — 8498 tests across 450 files, 975 s, behind the gate (load 5.0 at the start, after 10 minutes of waiting for the heavy run of another tab; `full-unit.gate.log`). The 20 failing rows are in 10 files: chore44-baseline-inventory.test.ts (2), confirmation-mediate.test.ts (8), editor-fixture-isolation.test.ts (1), helpful-rich-help.test.ts (1), markdown-module-boundaries.test.ts (2), project-ops.test.ts (1), save-as-mode-detect.test.ts (1), stagehand-log.test.ts (1), test-core-bindings-split.test.ts (1), tlisp-reference-469.test.ts (2). **19 rows in 9 files are red alone on the tree of main `06e79fa4` too, with the same counts** (confirmation-mediate, editor-fixture-isolation, helpful-rich-help, markdown-module-boundaries, project-ops, save-as-mode-detect, test-core-bindings-split, tlisp-reference-469, chore44-baseline-inventory; `GRADE/502/compare/full-unit/TABLE.md`: each file run alone in the worktree and alone in a copy of the tree of main made with `git archive`, with a git tree of its own). **1 is green alone on both trees** and failed once inside the suite (stagehand-log, a row of #290: a flake under the load of a full run, known in the notes of the tabs). Nothing in the list is the piece's. Log: `GRADE/502/end/full-unit.log`; the rows by file: `GRADE/502/end/full-unit.failures.txt`.
- **Sweep (C-17):** 62 passed, 2 failed (356 s, behind the gate, load 4.6): `playbooks/eval-27-eval-last-sexp-buffer.yaml` and `playbooks/eval-47-tabs-viewport-misc.yaml` — the two known on main (#343 everywhere; #344 in a linked worktree). Log: `GRADE/502/end/sweep.log`.
- **Mutations:** 38 of 40 killed by the run made once on `23dde079`; 2 survived it: M39, for which a row was missing (row written in `74671ead`; the mutation swapped in once more: KILLED, `GRADE/502/mutations/M39.again.log`), and M28, an equivalent change (every component before a `..` is already resolved: `realpathOrWritten(dirname(real))` and `dirname(real)` answer the same; the code of #380, not touched). **39 of 40 killed; 1 equivalent.** The scripts test kills none, as it must (it runs no guard). Logs: `GRADE/502/mutations/` (`VERDICTS.md`, `M01.log` … `M40.log`); the SUMMARY.md of the run uses another rule and is not read.
- **Typechecks:** src, test, tmax-use, bench: exit 0 (`GRADE/502/end/typecheck-final.log`).
- **The rows of the piece on `74671ead` (`GRADE/502/files/final/`):** the live file 25 pass, 0 fail; the table 29 pass, 0 fail; the scripts test 11 pass, 0 fail; the row of the reader 4 pass, 0 fail; the compiled binary 3 pass, 0 fail. 23 files one at a time: 18 pass; 5 red with the counts they have on main: tmax-use/instance 16/3; tmax-use/client 9/1; chore44-baseline-inventory 5/2; capture-meta-411 37/1; stop-embedded 0/1.
- **The proof of step a on the final head (C-16):** the three wrong calls refused (`tmax: refused` 4 times), the saved workspace of the stand-in home not written (2 rows "changed NOT"), no daemon left. Log: `GRADE/502/step-a-log-74671ead.md`.
- **Not measured on a Linux machine (F-17, open):** the rows were made portable (no `/private/tmp`, no `/bin/zsh` needed, `.cache` left out); CI runs the unit suite on Linux and will tell.
- **Two commits of this history:** `b2cbb1b6` put forty stray bytes into this file (a `perl` without `-C`); `d8edce59` repaired them. The commit check of the repository does not see such bytes: a proposal to the lead, not changed here.
- **Landing:** grade 9 at round 4 (glm-5.4[1m] at every round; codex at its limit at every probe). The push to main is a fast-forward from `06e79fa4` of the head that holds this line; the comment on the issue is written from this record after the push.

## The piece of the decisions — 2026-12-17

The thirteen points under Open of this spec were decided by the user in three dialogs (2026-12-17,
at about 00:50, 01:45 and 02:51). They are written in the spec by the tab `work-502`, on the branch
`spec-502-decided`, from main `1a91795d`: a piece of documentation, under the lighter loop of
`rules/specs.md` (the bar is 9, at most three rounds, no coach before round 3). Its findings are
D-n in the table above. No file of code is changed by it. Its criteria:

- P-1: no point stays open. "State: open" is nowhere in the spec, and no sentence of the spec says
  that a point is open, asks or waits for the user.
- P-2: each of the thirteen points carries ONE DECIDED line: the label the user chose for that
  point, the date 2026-12-17, and what it means, in the form `rules/specs.md` asks for; the labels
  are under "Decisions of the user", with the place where they were said.
- P-3: each meaning that says a thing is as the code holds is true in the code.
- P-4: Q-6 and Q-12 name issues #505 and #506 with the right label, and say the work is not in
  this piece.
- P-5: the Status line says that the thirteen points are decided, and every number the piece wrote
  in the spec is counted from the spec and from the words of the user.
- P-6: no file of code changes; the two tests that read the spec pass; no row of the census changes.

- **Measured before round 1:** a script reads each fact from the code, the spec and GitHub
  (`GRADE/guard2/facts-1.ts`, not committed): every answer the spec reads as "as built" is what
  `src/cli/daemon-call-guard.ts` and `src/cli/daemon-call-guard-deps.ts` hold (thirteen lines, by
  `isGuardedCall` and `judgeSettings` with facts given, and the facts a Linux system would give);
  the spec has thirteen points, each with its DECIDED line on one line, and no "State: open"; the
  issues #505 and #506 are open and their text carries the labels. On `0beb9966`: 24 OK, 0 NO. The
  two tests that read the spec: 40 pass, 0 fail.

### Round 1 — 2026-12-17

- **Head:** `0beb9966`, "docs(specs): SPEC-502 — the thirteen points under Open are decided by the
  user".
- **Grader:** codex, at its default model (the probe answered OK).
- **Verdict:** P-1 NOT MET; P-2 NOT MET; P-3 NOT MET; P-4 NOT MET; P-5 MET; P-6 MET. `GRADE: 7/10`.
- **Coach:** none (the lighter loop: no coach before round 3).
- **Classes:** (1) a DECIDED line says more than the user decided (D-1); (2) a sentence wider than
  the code — a DECIDED line that reads as if a call were admitted by its `HOME` alone (D-2), and a
  line under "Out of this piece" that puts `--workspace-new` outside the rule although it is a
  guarded verb (D-3); (3) a word that says a point is pending: the heading of Open (D-4).
- **Fix:** `8f6b2b36` (the spec alone), the four classes at once: Q-12 names a private `HOME` only;
  Q-9 says that such a `HOME` is not named as the home of the account and that the other settings
  are still judged each by its line; Q-6 and "Out of this piece" say that `--workspace-new` is one
  of the guarded verbs and that the other three commands are outside the rule; the heading of Open
  says that the thirteen are decided. Q-13 names its finding (F-16) instead of a round. The facts
  script read three facts more on that head (the four commands on the two doors; the bridge, which
  reads no guard; `9a564b7a` an ancestor of the head): 29 OK, 0 NO.
- **Tokens (bytes / 4):** prompt 3540, spec 6016, verdict 391, coach 0.

### Round 2 — 2026-12-17

- **Head:** `70a68127`, "docs(specs): RECORD-502 — round 1 of the piece of the decisions: four
  findings (D-1 to D-4), 7/10".
- **Grader:** codex, at its default model (the probe answered OK).
- **Verdict:** P-1 MET; P-2 MET; P-3 MET; P-4 MET; P-5 MET; P-6 MET. `GRADE: 10/10`.
- **Coach:** none (the loop stopped at the first grade at the bar; no coach ran in this piece).
- **Classes:** none left open. The four findings of round 1 are closed: by the verdict ("Findings:
  none") and by the facts script on `70a68127` (29 OK, 0 NO; three lines more than before round 1:
  the four commands on the two doors, the bridge without a guard, `9a564b7a` an ancestor of the
  head).
- **Fix:** none in this round (the head is the commit of the record of round 1).
- **Tokens (bytes / 4):** prompt 4607, spec 6095, verdict 19, coach 0.

### Evidence of the piece (written once, at the end)

The criteria are judged from these lines. The heavy runs were made on `77fd9498`: the tree of main
`1a91795d` with the two files of the piece and nothing else.

- **Full unit suite:** 8481 pass, 20 fail, 4 skip, 1 todo — 8506 tests across 450 files, 985 s, behind the gate (the gate waited eleven minutes for the load; 9.8 when the run started). The 20 failing rows are in 10 files: chore44-baseline-inventory (2), confirmation-mediate (8), editor-fixture-isolation (1), helpful-rich-help (1), markdown-module-boundaries (2), project-ops (1), reconnect-ladder (1), save-as-mode-detect (1), test-core-bindings-split (1), tlisp-reference-469 (2). **19 rows in 9 files are red alone on the tree of main `1a91795d` too, with the same rows by name** (each file run alone in the worktree and alone in a copy of that tree made with `git archive`; `GRADE/guard2/compare/502d/TABLE.md`). **1 row is green alone on both trees** and failed once inside the suite (reconnect-ladder, a row with a live daemon): its cause was not read. Log: `GRADE/guard2/end/full-unit-502d.log`; the rows by file: `full-unit-502d.failures.txt`.
- **Sweep:** 62 passed, 2 failed (354 s, behind the gate, load 9.6): `playbooks/eval-27-eval-last-sexp-buffer.yaml` and `playbooks/eval-47-tabs-viewport-misc.yaml` — the two known on main (see the Evidence of the run above). Log: `GRADE/guard2/end/sweep-502d.log`.
- **Mutations:** none. The piece changes no file of code and no test: there is nothing to mutate.
- **Typechecks:** `bun run typecheck` exit 0 on `77fd9498` (`GRADE/guard2/end/typecheck-77fd9498.log`).
- **The two tests that read the spec** (`test/unit/daemon-call-guard.test.ts`, `test/unit/daemon-call-guard-scripts.test.ts`): 40 pass, 0 fail on the tree of `77fd9498`. No row of the census changed.
- **The facts script** (`GRADE/guard2/facts-1.ts`, read only): 29 OK, 0 NO on the tree of `77fd9498`.
- **Landing:** grade 10 at round 2 (codex at its default model at both rounds; 7, 10). The push to main is a fast-forward of the head that holds this line, rebased on the main of that moment; the comment on the issue is written from this record after the push.
- **Correction (after the rebase of 2026-12-17):** the branch was written on main `1a91795d`; main moved to `40705f2f` by the landing of #497, which touches no file of this piece. The shas named in this section are renamed, each with the same subject: `0beb9966` is `a8187cc2`, `8f6b2b36` is `ebcb9e7a`, `70a68127` is `fe53b911`, `4c99fd9a` is `077ea6d2`, `77fd9498` is `68bf1bbf`, and the commit of the Evidence `14516ef6` is `ed9a2402`. The heavy runs were made on the tree before the rebase. On the rebased tree ran again: the two tests that read the spec (40 pass, 0 fail), the facts script (29 OK, 0 NO) and `bun run typecheck` (exit 0).
