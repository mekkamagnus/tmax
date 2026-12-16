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
| F-7 | 2 | C-2, C-21, C-3, C-14 | MEDIUM | three rows of the piece are red on the Linux runner of CI (`.github/workflows/ci.yml:88`): two spell `/private/tmp` (a link of macOS: `daemon-call-guard.test.ts:67`, `:274`), and row C-3 starts `/bin/zsh`, which `ubuntu-latest` has not (`daemon-call-guard-live.test.ts:109`) | fixed `f7c4a7db`, to be confirmed round 3 |
| F-8 | 2 | C-14 | LOW | the search of the scripts test does not know `-w` and `--workspace`, guarded since round 1 (`VERB`, `daemon-call-guard-scripts.test.ts:52`): a script line `"$TMAX" -w demo` would not be seen | fixed `f7c4a7db`, to be confirmed round 3 |
| F-9 | 2 | C-7 | LOW | C-7 says the flag reaches "no child as an argument"; C-15 has the daemon the launcher starts carry it (`daemon-call-guard.ts:260`, `launcher.ts:131`); the TUI child has no row | fixed `f7c4a7db`, to be confirmed round 3 |
| F-10 | 2 | C-2, C-19 | HIGH | on the launcher's door the guard reads `-s`/`--socket`, which the launcher does not have (`readSettings`, `daemon-call-guard.ts:123`): `tmax -s <private> -e …` with no `TMAX_SOCKET` and a private `HOME` and `TMPDIR` is admitted, `ensureDaemon` starts a daemon on the default socket, and the client's door refuses afterwards (found by the coach of round 2; `--socket` is an unknown flag of the launcher and starts nothing) | withdrawn as written (round 2, by measure); what holds is F-11 |
| F-11 | 2 | C-19 | LOW | CORRECTION of F-10, by measure (row "C-19: on the launcher's door …", `GRADE/502/files/red-f10/`): `tmax -s <private> -e …` starts NOTHING — the launcher stops the call at `unknown flag '-s'` (`parseArgs` refuses a short flag it does not know). What holds: on the launcher's door the guard reads a name the launcher does not use — with a private `TMAX_SOCKET`, `tmax -s <default socket> --capture` is refused although the call goes to the private socket (a false refusal) | fixed `f7c4a7db`, to be confirmed round 3 |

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

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines.

- **Full unit suite:** —
- **Sweep:** —
- **Mutations:** —
- **Typechecks:** —
- **Landing:** —
