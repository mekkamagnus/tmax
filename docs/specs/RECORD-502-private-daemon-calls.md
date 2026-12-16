# RECORD-502 — the record of the run of tmax refuses a daemon call without private settings (#502)

The history of the rounds of `SPEC-502-private-daemon-calls.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded. A correction is a new line
that says what it corrects. This file is never read whole in a round: a round reads the spec,
the section of the round before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | Goal, C-11 | MEDIUM | `tmax -w NAME` and `-w new:NAME` start a daemon on the default socket with the `HOME` of the caller (`ensureDaemon`, `launcher.ts:414-428`), and `new:` changes the editor by the launcher's own client; `-w` is in the free list; no live row sends it | fixed `bcde7a04`, to be confirmed round 2 |
| F-2 | 1 | C-6, C-11 | LOW | the live row titled "the socket given by -s" sends `--socket` (`daemon-call-guard-live.test.ts:392-397`); no row runs `bin/tmax` or `bin/tmaxclient` themselves, which the spec says | fixed `bcde7a04`, to be confirmed round 2 |
| F-3 | 1 | C-6, C-11 | LOW | the guard takes the first of `-s`/`--socket` (`daemon-call-guard.ts:104-112`); the client lets `--socket` win over `-s` (`cli.ts:187-203`): a call is admitted for one socket and reaches another | fixed `bcde7a04`, to be confirmed round 2 |
| F-4 | 1 | C-11 | LOW | `--` stops the guard (`daemon-call-guard.ts:87`); the client's parser has no end-of-options: `tmaxclient -n -- --eval '(+ 1 2)'` is not judged | fixed `bcde7a04`, to be confirmed round 2 |
| F-5 | 1 | C-13 | LOW | a `getconf DARWIN_USER_TEMP_DIR` that fails is silent (`daemon-call-guard-deps.ts:68-72`, `daemon-call-guard.ts:169`): the temp folder of the user is not compared and `notKnown` stays empty | fixed `bcde7a04`, to be confirmed round 2 |
| F-6 | 1 | C-14 | LOW | three `scripts/fikra-*-live*.sh` and `demos/demo-runner.py` start a daemon on a private socket with the `HOME` and `TMPDIR` of the shell, admitted by the flag: such a daemon reads the init file and the saved workspace of the account and writes the workspace back | fixed `bcde7a04`, to be confirmed round 2 |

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

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines.

- **Full unit suite:** —
- **Sweep:** —
- **Mutations:** —
- **Typechecks:** —
- **Landing:** —
