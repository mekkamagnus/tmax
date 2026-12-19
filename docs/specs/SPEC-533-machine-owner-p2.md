# SPEC-533 — One owner of the machine, piece 2: main measured once by head, the watch as a script, one grader by piece (#533)

Status: landed on 2026-12-19, grade 9 at round 4 (6, 6, 8, 8, 9, 8: round 5 read the changes after the bar, by the word of the lead); F-20 to F-24 are open in #625

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the record file:
`RECORD-533-machine-owner-p2.md` beside this file. This file changes only when the goal, a criterion, a decision, the
census, a point under Open, a point under "Out of this piece" or "Where the rest is" changes, or its Status.
Rule: `rules/specs.md`.

Written 2026-12-19 from the text of RFC-060 (accepted by the user at 04:10 on 2026-12-18: "Build all of it") and the
order of the tab (`RFC060-ORDER.md`, not committed), on `main` `77012482` — the head where piece 1 landed (S1 and S2:
`SPEC-533-machine-owner-p1.md`, grade 9). The RFC has five steps; this is the second piece: S3, S4 and S5. The
measurements behind it are in the record, under "Measured before round 1"; where a number is not measured it says so.

## Goal

A landing no longer runs a suite of main for each branch: the failures of a head of main are measured ONCE, under
the lock, and kept in a file beside the repository; a chain compares its own failures with that file BY NAME and
says of each AS ON MAIN, NEW or GONE; a name that is not there is run alone once on the tree of main before it is
called new. The checks the lead makes by hand every minute — a hung test, a wait at the lock, a refusal whose reset
time has passed, a tab idle with nothing running — are a script that prints one line by finding from a list it is
given or from the machine; its job of launchd is a template and its command of install a text: no job is loaded on
the machine of the user. The rule of the grader and of the severity of a finding is written in a file.

## Decisions of the user

The labels are quoted; the place is the dialog `/ask-user-question` of the lead, written in the status block of
the RFC and at the end of the order.

- 2026-12-18, 04:10: "Build all of it (Recommended)" — S1 to S5. Decision 4: S4 is a script under launchd on this
  machine; decision 5: one grader by piece, and the rule of severity.
- 2026-12-18, 04:10: decision 6, who builds it: a tab started by the queue rule (this tab, `work-533`).
- 2026-12-19, 08:41 (the lead, the word for piece 2): go on with piece 2 as the order says; the grader is
  `glm-5.4[1m]`; the heavy runs of the tab go through `heavy-run.ts take`.
- 2026-12-17, about 13:12: "Recommended options at once" — a question for the user no longer stops a piece.

## The design (the decisions of the user, as the piece builds them)

**S3, `scripts/main-baseline.ts`.** Three verbs.

- `make` measures the failures of a head of main ONCE: it runs the full unit suite and writes
  `<baselines>/<sha>.json` — the sha of main it measured, the moment, how long the suite ran, how many rows ran,
  passed, failed and were skipped, and every failing NAME. The suite goes through the runner and takes the lock of
  the machine (`heavy-run.ts take`: the usage text gives the whole command), and it runs with a private temp folder
  of at most 60 bytes (the rows of #504 refuse a socket path over 100 bytes: record, M-2). When the file of that sha
  is there already, `make` runs nothing and says so. `make --from-log <log> --sha <sha>` measures nothing: the
  baseline is read from a log of the suite that is already there, and the log must name that sha on its first line.
- `compare <log>` reads the failures of a branch's suite BY NAME and the baseline of the merge base of the branch
  (`--sha` names another head). It says of each failure AS ON MAIN (its name is in the baseline) or NEW (it is not),
  and GONE of each name of the baseline that is not red on the branch. Its exit is 0 when no name is NEW, 1 when
  one is.
- `alone` is what `compare` does with a name that is NEW, once, when `--tree <folder>` gives a checkout of main at
  the sha of the baseline: the file is the one the log names for that failure, the row is run by its name through
  the runner, with a private temp folder of at most 60 bytes. A name that fails there too is said AS ON MAIN, ALONE
  and is not NEW. Without `--tree`, or with a folder at another sha, the name stays NEW and the output says that
  the run alone was not made.
- The baselines live OUTSIDE the repository: the folder is `tmax-lead-captures/baselines` beside the repository
  (the sibling of the folder of the repository), and `--baselines <folder>` names another. A test never writes in
  the folder of the machine.

**S4, `scripts/lead-watch.ts`.** The script makes the checks that need no judgment and prints ONE LINE by finding;
it prints nothing when there is none. What it reads is one model: processes (pid, parent, the share of a core, the
start, the command), the lock of the machine (the holder and the queue), refusals (the model, when it refused, when
the limit resets) and panes (the tab, how long it has been idle, whether a process of it runs), all at one moment.
`--input <file>` gives the model in a file (JSON). `--live` makes it from the machine: the processes by `ps`, the
lock by the folder of piece 1 (`heavy-run.ts status`), the refusals and the panes only from a file given
(`--refusals`, `--panes`). The script writes nothing, sends no signal, and runs no command of tmux or of herdr.

| Finding | When |
|---|---|
| `HUNG TEST` | a process of a test whose tree uses 90 % of a core or more, 15 minutes past its own limit: the limit read from the runner's command line (`--kind file` 4 minutes, `--kind suite` 40, `--limit` another); without the runner, 40 minutes |
| `WAIT AT THE LOCK` | a waiter of the queue 30 minutes old or more: its label, since when, behind whom |
| `REFUSAL PAST ITS RESET` | a refusal whose moment of reset has passed at the moment of the input: the model may be asked again |
| `TAB IDLE` | a pane idle 30 minutes or more with no process of it running |

The job of launchd is `scripts/lead-watch.plist.template`: a template whose paths are placeholders; the command of
install is in the usage text of the script. **No job is loaded on the machine of the user by this piece** (the
lead installs it, after the landing and by the word of the user).

**S5, `rules/specs.md`.** Three sentences: the severity of a finding (major is a criterion not met, or a behaviour by
which a person loses work; minor is the text, a name, a built file); an order names the grader and its prompt file; a
round whose grader died is void and runs again with the same grader, and a piece does not change grader between its
rounds.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | `make` writes one file by head: the sha, the moment, the duration of the suite, the rows that ran, passed, failed and were skipped, and every failing name | `test/unit/main-baseline.test.ts`, "make writes one file by head …" |
| C-2 | A head is measured once: when the file of its sha is there, `make` runs nothing and says so | `main-baseline.test.ts`, "a head is measured once …" |
| C-3 | A baseline is read from a log that is there already; the log must name the sha given, or nothing is written | `main-baseline.test.ts`, "a baseline is read from a log …" |
| C-4 | `compare` says of each failure AS ON MAIN or NEW, and GONE of each name of the baseline that is not red; its exit is 0 with no NEW and 1 with one; it reads the baseline of the merge base unless `--sha` names another | `main-baseline.test.ts`, "compare says of each failure …", "compare reads the baseline of the merge base …" |
| C-5 | A comparison does not depend on the order of the lines nor on the times printed: two logs of the same names compare the same | `main-baseline.test.ts`, "a comparison does not depend on the order …" |
| C-6 | A name that is not in the baseline is run ALONE once on the tree of main before it is called NEW: one that fails there too is AS ON MAIN, ALONE | `main-baseline.test.ts`, "a name that is not in the baseline is run alone once …" |
| C-7 | Without a tree, or with a folder at another sha, the name stays NEW and the output says that the run alone was not made | `main-baseline.test.ts`, "without a tree …" |
| C-8 | The suite of `make` takes the lock of the machine and goes through the runner; its private temp folder is at most 60 bytes: the usage text gives the whole command | `main-baseline.test.ts`, "the usage text gives the whole command …" |
| C-9 | The baselines live outside the repository: the folder beside it by default, another by `--baselines`; a test never writes in the folder of the machine | `main-baseline.test.ts`, "the folder of the baselines …", "a test never writes in the folder of the machine …" |
| C-10 | The watch prints one line by finding from a file, and nothing when there is none | `test/unit/lead-watch.test.ts`, "the watch prints one line by finding …", "the watch prints nothing when …" |
| C-11 | A hung test is a process of a test at a full core, 15 minutes past its own limit; the limit is read from the runner's command line, and is 40 minutes without the runner | `lead-watch.test.ts`, "a hung test …" (three rows: by kind, by `--limit`, without the runner), "a test under its limit …" |
| C-12 | A wait at the lock is a waiter 30 minutes old or more; the line says its label, since when and behind whom | `lead-watch.test.ts`, "a wait at the lock …", "a young waiter …" |
| C-13 | A refusal whose reset time has passed at the moment of the input is said; one whose reset is still to come is not | `lead-watch.test.ts`, "a refusal past its reset …" |
| C-14 | A tab idle 30 minutes or more with nothing running is said; one with a process of it running is not | `lead-watch.test.ts`, "a tab idle …" |
| C-15 | `--live` makes the model from the machine: the processes by `ps`, the lock by the folder of piece 1; it writes nothing and sends no signal | `lead-watch.test.ts`, "--live makes the model from the machine …" |
| C-16 | The job of launchd is a template and its command of install is in the usage text; the script loads no job | `lead-watch.test.ts`, "the job of launchd is a template …" |
| C-17 | `rules/specs.md` carries the rule of severity | `rules/specs.md`, the section "The grader and the severity" (its first bullet, "Severity"); the row reads it: `test/unit/lead-watch.test.ts`, "the rule of the grader is in a file …" |
| C-18 | `rules/specs.md` carries the rule of the grader: the order names it and its prompt file; a dead grader makes a void round; a piece keeps its grader | `rules/specs.md`, the same section; the same row |
| C-19 | One measure on one piece: the same prompt and the same model on the same head, twice, differ by at most one point | record, Evidence `(record)` |
| C-20 | The two scripts and their rows run under Bun 1.3.9; the typechecks of the repository pass with them | record, Evidence `(record)` |

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The scripts the piece adds | 2: `scripts/main-baseline.ts`, `scripts/lead-watch.ts`; one template: `scripts/lead-watch.plist.template` | `ls scripts/main-baseline.ts scripts/lead-watch.ts scripts/lead-watch.plist.template` |
| The rows of the two test files | 54 at the landing: 31 in `test/unit/main-baseline.test.ts`, 23 in `test/unit/lead-watch.test.ts` (by the command, on `a1706ee2`); 52 at the graded head | `rg -c '^\s*test\(' test/unit/main-baseline.test.ts test/unit/lead-watch.test.ts` |
| The checks of the watch that need no judgment | 4: a hung test, a wait at the lock, a refusal past its reset, a tab idle | the table of the design (S4) |
| The verbs of the baseline | 3: `make`, `compare`, `alone` | `rg -n "verb" scripts/main-baseline.ts` |
| The places of `rules/specs.md` the piece changes | 1 section, "The grader and the severity" | `rg -n "^## " rules/specs.md` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the text. Each is
built on its recommended option and goes on ("Recommended options at once").

- **Q-5 (asks)** Where the tree of main for a run alone comes from. (a) a checkout given by `--tree`, at the sha of
  the baseline, checked before anything runs; (b) the script makes a worktree of that sha, installs in it and
  removes it. Recommended: (a): nothing is made on the machine by a comparison, and a folder of work is never
  removed by a script. State: open, built on (a).
- **Q-6 (asks)** The thresholds of the watch: 15 minutes past the limit of a test (the rule of the lead of 01:00),
  90 % of a core, a waiter of 30 minutes, a pane idle 30 minutes. They are constants at the top of the script.
  Recommended: these. State: open, built on them.
- **Q-7 (asks)** Where the panes and the refusals come from in `--live`. (a) a file given (`--panes`, `--refusals`):
  the lead's tools write them; (b) the script asks herdr or tmux itself. Recommended: (a): the script runs no
  command of a multiplexer. State: open, built on (a).
- **Q-8** This piece holds three steps (S3, S4, S5) and is graded as one, as the order says. Recommended: as the
  order says; if a round shows it is too large for one reading, it is split by step. State: open.

## Out of this piece

- The wrapper of the suite (`scripts/run-unit-tests.ts`) ends a file run alone when no test of it ends in 120
  seconds (`INACTIVITY_TIMEOUT_MS`): `test/unit/adw-flow.test.ts` is such a file — 49 of 49 pass under Bun alone in
  196 s (record, M-3). For the lead to file.
- The rows of #504 refuse a socket path over 100 bytes by a number of their own (record, M-2): the limit that
  matters is 104 (learnings 8c), and the wrapper of the suite adds 23 bytes to `TMPDIR`. For the lead to file.
- #532 (the baseline of the failing names is one sample) is what S3 answers in part: a baseline is tied to one sha;
  a name red on main alone is "as on main". Whether a second sample changes a baseline is not measured here.
- #521 (a check of a round has no deadline) and #519 (a blocked run is never opened again) are named by the RFC and
  are not built here.
- **The folder of the lock follows HOME** (`scripts/heavy-run.ts:62`, `machineLockDir`: `homedir()/.heavy-run`).
  A private HOME typed in front of `heavy-run.ts take` (or given to any process that calls it) takes a lock under
  THAT home, not the one of the machine, and says nothing of it. Seen on 2026-12-19: two mutation walks and the
  first start of a measure ran beside the heavy chain of another tab (record, "Slips of the tab", 2). For the lead
  to file: a `take` under a home that is not the home of the account refuses, unless `--lock-dir` or
  `TMAX_HEAVY_LOCK_DIR` names a folder.
- **The rows of piece 1 leave stand-ins behind.** Thirteen were alive on 2026-12-19 at 08:46 with parent 1,
  started between 00:32 and 05:40: the stand-ins of `test/unit/heavy-run.test.ts:72` and
  `test/unit/run-bounded.test.ts:74` to `:114`. Ended by their pids by this tab (record). For the lead to file,
  with #589.
- **`bun test` prints its `(fail)` lines and its counts on the ERROR output when its output and its error output
  are two pipes**, and only its first line on the other. A reader of a live run that reads one stream sees no
  failure. Measured 2026-12-19 at 09:03. For the lead to file (the wrapper of the suite and any reader of a run).
- **A `heavy-run.ts take` that waits says its place in the queue every second.** A line is said when it differs
  from the last, and the age in it ("15m20s ago") changes each second: 2719 lines of wait in a launcher log of
  2730 lines, for 47 minutes (`scripts/heavy-run.ts`, `acquireLock`: a line is said when it differs from the
  last). For the lead to file, with #589.
- **A log of `bun test` prints a row as `suite > row`, and bun matches `--test-name-pattern` against the name
  with ANOTHER separator there** (measured 2026-12-19 under Bun 1.4.5 and 1.3.9: `a > b` matches nothing, `a b`
  finds the row). A name read from a log and used as a pattern misses its row when a suite stands above it.
  Found by the first real use of `alone` at the landing (record, Evidence); closed in the script (`patternsFor`).
  For the lead to file: a fact for `docs/learnings.md`, which the tab does not edit.
- **Twelve names are red in the suite of this landing only: green alone on the tree of main** (their waits of the
  real client time out in the company of the whole suite; a workspace "already exists"; record, Evidence). Three of
  them are red in the baseline of `00075f52` too: the names red in a whole suite change from one run to another
  (#532: a baseline is one sample). None is of a file of this piece. For the lead to file, by file.

## Where the rest is

- The record of the run: `RECORD-533-machine-owner-p2.md`.
- The order of the tab: `RFC060-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/533/p2/` (not committed).
- The RFC: `docs/rfcs/RFC-060-one-owner-of-the-machine.md`. Piece 1: `SPEC-533-machine-owner-p1.md`. The two
  findings open after piece 1 are #589.
