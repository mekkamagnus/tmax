# RECORD-502 — the record of the run of tmax refuses a daemon call without private settings (#502)

The history of the rounds of `SPEC-502-private-daemon-calls.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded. A correction is a new line
that says what it corrects. This file is never read whole in a round: a round reads the spec,
the section of the round before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| — | — | — | — | (no round yet) | — |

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

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines.

- **Full unit suite:** —
- **Sweep:** —
- **Mutations:** —
- **Typechecks:** —
- **Landing:** —
