# SPEC-627 — The home of the lock: under a private HOME no lock is taken (#627, piece 2)

Status: landed on 2026-12-20 on `main` (the chain of the end ran on `81d4c627`, on `main` `20ee7ab9`; the head that lands is the commit of this Status, rebased on a `main` whose deltas touch no file of the piece); grade 9 at rounds 1 and 2 (glm-5.4[1m]); F-4 to F-7 and F-9 are MINOR and open, for the lead to file

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the record file:
`RECORD-627-the-home-of-the-lock.md` beside this file. This file changes only when the goal, a criterion, a
decision, the census, a point under Open, a point under "Out of this piece" or "Where the rest is" changes, or
its Status. Rule: `rules/specs.md`.

Written 2026-12-20 from issue #627 and the order of the lead (`LOCK634-ORDER.md`, not committed), on `main`
`78cd482d`. The order gives three pieces on one script, `scripts/heavy-run.ts`: #634 (landed), this one, and
#630. It asks which of two ways is right — a refusal, or a folder of the lock that does not depend on HOME —
and says to read it. The reading is in the record (M-1 to M-6); the way taken is the refusal (Q-1).

## Goal

With no folder named, the folder of the lock followed `HOME` (`homedir()/.heavy-run`). A take started with a
HOME that is not the home of the account took a lock under THAT home, said nothing of it, and its run went
beside every heavy run of the machine. After this piece:

1. With no folder named, under a HOME that is not the home of the account, every verb of the script REFUSES
   (exit 2) and says why: `take`, `status`, `release` and `acquire`. The command of a take does not run, and no
   folder of a lock is made under that HOME.
2. A folder named — by `--lock-dir` or by `TMAX_HEAVY_LOCK_DIR` — admits any HOME: the rows of the tests and
   the engine work as before.
3. The home of the account is read by the ONE reader of the tree (`accountHomeOf` of
   `src/cli/daemon-call-guard-deps.ts`, #502: the table of the users), never from `HOME`. When it could not be
   read, and a HOME is given, the script refuses too and says why the reader could not: the lock is not taken
   on a guess.
4. The two other doors that read the folder of the lock from an environment refuse the same way, by the same
   function: `main-baseline make` (before it makes anything) and `lead-watch --live`.

What the lock is and where it lives are not changed: one by machine, in `~/.heavy-run` under the home of the
account (RFC-060, decision 2).

## Decisions of the user

The labels are quoted; the place is named.

- 2026-12-17, about 13:12: "Recommended options at once" — a question for the user no longer stops a piece
  (the pane; `LOCK634-ORDER.md` quotes it).
- 2026-12-18, 04:10: decision 2 of RFC-060, where the lock lives: "one by machine, in a fixed folder of the
  home" (`SPEC-533-machine-owner-p1.md`). This piece does not move it.
- 2026-12-20, 12:24: THE RULING OF THE LEAD on the moves of `main` while a chain runs (the pane; quoted whole in `GRADE/627/commit/ruling-of-the-lead.txt`, not committed): "a landing whose delta touches no file of the piece does not make that chain stale; write in the record the head it ran on and each delta of main after it … A landing that touches a file of the piece makes it stale: stop and post WAITING FOR THE LEAD again." The lead speaks for the user to the tabs (the order of 2026-12-20). The record, under Evidence, names the head and each delta.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | `lockDirOf` gives the folder: the flag, else the environment name, whatever `HOME` is. With neither: `machineLockDir()` when no `HOME` is given (the system then names the home of the account), when `HOME` is empty, and when `HOME` IS the home of the account — the same folder on the disk, so a trailing slash, a dot and a link to it are that home | `test/unit/heavy-run.test.ts` row "the folder of the lock: the flag, else the environment name, whatever HOME is…" |
| C-2 | With no folder named, `lockDirOf` REFUSES under a `HOME` that is not the home of the account: another folder, one that is not there, a file, a link that leads nowhere. The reason names `HOME` and the home of the account, says that nothing was done, and says what to do (a folder for a test; the private settings of a command after the `--`). When the home of the account could not be read it refuses too: the reason says WHY, in the words of the reader, and that it cannot be said whether `HOME` is a private one | row "with no folder named, under a HOME that is not the home of the account the folder is refused…" |
| C-3 | The home of the account is read by the reader of the tree (`accountHomeOf` of `src/cli/daemon-call-guard-deps.ts`, #502), which does not read `HOME`: with the HOME of the test switched to a private folder, the reader names the same folder, and that is not the private one. A source that does not answer, is not there, or has no record makes the answer "not known" with its why, never a guess (the rows of the reader; the piece did not change them) | `test/unit/heavy-run.test.ts` row "the home of the account is read by the reader of the tree (#502)…"; `test/unit/daemon-call-guard.test.ts` rows "macOS: the home of the account by dscacheutil…", "Linux: the home of the account by getent…", "C-13, C-22: a source that does not answer, is not there, or has no record…" |
| C-4 | `bun scripts/heavy-run.ts <verb>` with no folder named and a HOME that is not the home of the account: `take`, `status`, `release` and `acquire` refuse with exit 2; the line names `HOME` and the home of the account and says what to do; nothing is written on the output; the command of `take` does not run; no folder of a lock is made under that HOME | row "with no folder named and a HOME that is not the home of the account, the four verbs refuse…" |
| C-5 | A folder named admits a private HOME: by the environment name alone, `take`, `status`, `acquire --as` and `release --as` work on THAT folder and nothing is made under the HOME | row "a folder named by the environment name admits a private HOME…" |
| C-6 | `main-baseline make` reads the folder of the lock from its own environment through the same function: under a HOME that is not the home of the account, with no folder named, it REFUSES (exit 2) BEFORE it makes anything — no suite runs, no baseline and no log are written, no trio is left; the same make with a folder named takes THAT folder | `test/unit/main-baseline.test.ts` row "the lock the suite of make takes is named by make to the suite from ITS OWN environment…" |
| C-7 | `lead-watch --live` under a HOME that is not the home of the account, with no folder named, refuses (exit 2), says why, and reads no lock: it does not say that the lock is free | `test/unit/lead-watch.test.ts` row "under a HOME that is not the home of the account, with no folder of the lock named, the watch refuses…" |
| C-8 | The doors of the tests keep a row from the lock of the machine. The door of the lock script and the door of the watch give the private folder by the flag AND by the environment name; a row that opens one with NO folder gets a private HOME of the test file, under which no lock of the machine can be reached — and the door of the lock script refuses a row that would give a HOME of its own then, the door of the watch takes none. The door of the baseline gives its folder by the environment name alone, and a row may take that name away: it then gives the HOME of the row (C-6) | rows "a test never takes the lock of the machine: the script is started in ONE door…" and "…started in ONE place…" |
| C-9 | The texts say the rule: the header and the usage of `scripts/heavy-run.ts`, the header and the usage of `scripts/lead-watch.ts`, the usage of `scripts/main-baseline.ts`, and rule 4 of `rules/machine.md` | read at the head |
| C-10 | Measured with the script of `main` `78cd482d`, in a disposable copy: two takes under two private HOMEs take the lock both at once and their runs OVERLAP; under ONE home they run one after the other. At the head no run begins, and no folder of a lock is made under either home; a take that names a folder runs | `GRADE/627/measure/two-homes.ts` → `two-homes-on-main-78cd482d.txt`, `two-homes-on-the-head.txt` (record) |
| C-11 | The rows of the piece were seen red on `main` `78cd482d`: the three rows by the script at the assertion of the defect (exit 0 where 2 is asked; `take` said "the lock is taken") | `GRADE/627/red/` (record) |
| C-12 | The typechecks pass: `bun run typecheck:src`, `typecheck:test`, `typecheck` | the logs of the landing (record) |
| C-13 | The full unit suite and the sweep ran under the lock at the head that lands, compared by name with the baseline of main; the mutation run was made once and every mutant was killed. The suite runs under a private HOME: every row of the three files that names a folder by the flag is green there (the other half of C-5) | the record, under Evidence (record) |

## The census of each class

Every member by a search of the code on `main` `78cd482d` (`rg`), and what this piece does to it.

| Class | Count | Where the list comes from |
|---|---|---|
| Doors that read the folder of the lock from an environment, in `scripts` | 3 | `rg -n "lockDirOf\(" scripts`: `scripts/heavy-run.ts` (`main`), `scripts/lead-watch.ts` (`main`), `scripts/main-baseline.ts` (`lockFolderForTheSuite`). All three refuse now, by the one function (C-4, C-6, C-7) |
| Places that make the folder of the lock follow `HOME` | 1 | `rg -n "homedir\(\)" scripts`: `machineLockDir` in `scripts/heavy-run.ts`. It is kept: it is the folder under the home of the account, reached now only when `HOME` is that home or is not given. (`scripts/run-tmax-private.ts` reads `homedir()` for the git configuration: not the lock) |
| Ways the two facts of Bun about a home were measured | 3 | `os.homedir()`, `os.userInfo().homedir` (both follow `HOME`), and no `HOME` (the system names the home of the account). The record, M-2 |
| Readers of the home of the account in the tree | 1 on `main`, 1 at the head | `rg -n "accountHomeOf\|getpwuid\|dscacheutil\|getent" src scripts test`: `accountHomeOf` of `src/cli/daemon-call-guard-deps.ts` (#502: `dscacheutil` on macOS, `getent` on Linux, two seconds at most), with its rows in `test/unit/daemon-call-guard.test.ts`. The first head of the piece built a SECOND reader (`/usr/bin/perl`): it is removed after round 1 (F-1), and the lock script uses the one of the tree. `/bin/sh` with `~<name>` is no reader: bash 3.2 answers the literal text when the name is built at run time (the record, M-3) |
| Verbs of the script that refuse | 4 | `take`, `status`, `release`, `acquire`: all four read the folder at the one line of `main` |
| Files of `scripts` and `test` that NAME the script | 6 on `main` and at the head | `git grep -l 'heavy-run\.ts"' 78cd482d -- scripts test`: `lead-watch.ts`, `main-baseline.ts`, and the rows `adw-flow`, `heavy-run`, `lead-watch`, `main-baseline`. Each starts it, or is it, with a folder named by the flag or by the environment name |
| Doors of the tests that start one of the three scripts | 3 | `heavy()` in `test/unit/heavy-run.test.ts`, `watch()` in `test/unit/lead-watch.test.ts`, `mb()` in `test/unit/main-baseline.test.ts`. The first two gain the way to open with no folder, under a private HOME (C-8); the third already let a row take the name away by its environment |
| Rows that pinned the old way on `main` | 1, rewritten | `test/unit/main-baseline.test.ts`, "a make under a private home takes the lock under THAT home" (line 899 on `main`): it asked for the defect. It is the row of C-6 now |
| Texts of the tree, outside the tests and the specs, that say where the lock lives | 4 | `rg -n "\.heavy-run"` without `docs/specs`, `test`, `GRADE` and `daily`: the header of `scripts/heavy-run.ts` (changed: the refusal is said there), rule 4 of `rules/machine.md` (changed: the refusal and the place of a private HOME), the comment above `underHeavyLock` in `adws/engine/src/ADW/Flow/CLI.purs` (true as it stands: not changed), `adws/engine/README.md` line 674 (true as it stands: not changed) |
| Usages that say under which home the script runs | 3, all changed | The text of `USAGE` of `scripts/heavy-run.ts` (a paragraph on the refusal), of `scripts/lead-watch.ts` (three lines at `--lock-dir`), of `scripts/main-baseline.ts` (one sentence under "One heavy run at a time"); the headers of `heavy-run.ts` and `lead-watch.ts` say it too |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the text.

- **Q-1 (asks)** The order of the lead gives two ways. (a) REFUSE under a HOME that is not the home of the
  account, with no folder named; (b) keep the lock in a folder that does not depend on HOME (the home of the
  account whatever HOME is), so that a private HOME in front of the script becomes harmless. Recommended: (a).
  Why: (b) moves the lock out of the home the user chose for it (RFC-060, decision 2) or keeps it there while
  reading it against `HOME`; a test that forgets its folder would then take the lock of the MACHINE where today
  it takes one under its own HOME and hurts nobody; and (b) says nothing to the one who typed the private HOME
  in front of the script. (a) is also what the issue asks. State: open — built on (a).
- **Q-2 (asks)** Do `status` and `release` refuse too? (a) yes: all four verbs, one function; (b) only `take`
  and `acquire` refuse, and the two that only read answer of the lock of the account. Recommended: (a). Why:
  under (b) a `status` with a private HOME says of another lock that it is free, and a `release --as` of the
  engine says "the lock is free" while the lock of the machine is held. State: open — built on (a).
- **Q-3 (asks)** A HOME is given and the home of the account CANNOT be read (no `/usr/bin/perl` on the
  machine, or it cannot be run). (a) refuse, and say that it cannot be said; (b) go on as before this piece.
  Recommended: (a): the lock is not taken on a guess, and nothing is refused when no HOME is given. On this
  machine `/usr/bin/perl` is in the base system (the record, M-3). The way out on a machine without it is
  `TMAX_HEAVY_LOCK_DIR="$HOME/.heavy-run"` in the profile. State: open — built on (a).
- **Q-4** Linux. The reader of the tree names the home of the account by `getent` there (the rows of
  `test/unit/daemon-call-guard.test.ts` answer for it), and no machine with Linux was measured by this tab.
  Recommended: leave — measure on a machine with Linux before the script is relied on there. State: open.

## Out of this piece

- The order of the lead (`LOCK634-ORDER.md`, "THE LOCK OF THE MACHINE") still says that two faults of the lock
  are open (#627, #634). After the landing the lead strikes #627 there.
- The rule table of `CLAUDE.md` has no row for "a private HOME goes after the `--` of a take": the script
  refuses it now, so the row would name the refusal. For the lead, with the `correct` skill.
- A take that names by `--lock-dir` a folder under a private HOME takes a lock there, as it is asked to: the
  flag is the way of the tests, and nothing can tell a folder of a test from a mistake. Not a defect.
- The reader of the home of the account is the one of `src/cli/daemon-call-guard-deps.ts` (#502); its header
  said already that `os.userInfo().homedir` follows `HOME` in Bun (measured on 2026-12-16, and again by M-2).
  A script that needs it imports it, as the lock script does now.
- The kit of a tab may type a private HOME in front of `take`: from now on that take is refused with the line
  of C-4. The scripts under `GRADE/` are not in the tree; the lead tells the tabs.
- #630: a take that waits says its place every second (piece 3 of the order).
- Rows red in a whole suite and green alone, seen in the suites of the two chains and read alone on both trees (the record, Evidence): two rows of `test/unit/main-baseline.test.ts` ("two make on one head started at once…": a wait of 20 s for the count of a stand-in suite; "a tree that moves while make waits at the lock…", red behind the first); three rows of the real client (`test/unit/hscroll-497-client.test.ts`: "tab-ts4-g$", "tab-rows", "tab-wrap-after-g$"; `test/unit/special-forms-428-real.test.ts`: "THE PROOF: SPC h f, defun, Enter…", red alone on `main` too); one row of `test/unit/run-bounded.test.ts` ("a look at the processes that cannot be made does not end the run…"). For the lead to file.

## Where the rest is

- The record of the run: `RECORD-627-the-home-of-the-lock.md`.
- The order of the tab: `LOCK634-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches, the measure and its two answers): `GRADE/627/` (not committed).
- The rules of the lock: `rules/machine.md`; the design: `docs/rfcs/RFC-060-one-owner-of-the-machine.md`,
  `SPEC-533-machine-owner-p1.md`; the piece before: `SPEC-634-the-hour-of-the-holder.md`.
