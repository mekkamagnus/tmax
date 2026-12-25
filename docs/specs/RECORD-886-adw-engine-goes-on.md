# RECORD-886 — the engine goes on by itself: the record of the piece

The record of `SPEC-886-adw-engine-goes-on.md`. The findings, what was measured before round 1,
the history of the rounds and the evidence of the end. Rule: `rules/specs.md`.

## Measured before round 1

Read only, from the records of the first real run (`tmax.wt-lead-engine/agents/4f120c92/runs/ce0355f1/`),
by `GRADE/886/tools/measure.ts` (not committed; its output is `GRADE/886/measure-before.out`), at
20:23 on 2026-12-25. The run was in flight: `verify.1` was reserved at 12:13 UTC.

| M | Measure | Found |
|---|---|---|
| M-1 | The deadline of each job of the run (`live.jsonl`: `deadlineAt` − `at`) | `research.1`: 3,599,989 ms; `research.2`: 1,199,993; `fix.1`: 1,199,993; `fix.2`: 3,599,993. |
| M-2 | How each began | `research.1`: `launch --foreground` through the door (the profile given). `research.2` and `fix.1`: `flow resume --id 4f120c92 --run ce0355f1 --retry` at 19:17, typed on the engine. `fix.2`: the same at 19:57 with `--deadline-ms 3600000` typed. |
| M-3 | What the record of the run keeps of a bound (`flow.json`) | version 1; fourteen keys; none names a deadline, a quota, a limit or an estimate. |
| M-4 | Where the code reads the deadline of a job | `ADW.Flow.CLI.argsOf`: `fi "deadline-ms" 1200000 flags` — the command line of the engine alone. `ADW.Launch.resume` gives the profile's `jobFlags` again; a resume typed on `flow` does not. |
| M-5 | The reservation of each try (the ledger) | every try of a model reserved 1,200,000 ms and 100,000 tokens, whatever its deadline (`--estimate-ms`, `--estimate-tokens`: their defaults). |
| M-6 | `fix.1` as it ended | `job.json`: `status: "timed-out"`, exit 124, `deadlineMs: 1200000`, `elapsedMs: 1200329`; the ledger settled it with `tokens: -1` (none reported) while `report.json` counted 5,770,448 in flight (#844). |
| M-7 | The structured end of `research.1` | one object at the end; its keys `research`, `size`, `blockers`; inside `research`: `facts` alone. `size` is not inside `research` and is beside it. |
| M-8 | What the reader of a research does (`ADW.Flow.Research.parseResearch`) | reads `facts`, `size`, `blockers` inside `research` only; refuses with `no \`size\` in \`research\``. |
| M-9 | Where a step is tried again | `drive`: under `--retry` alone (`retry && s.attempts < attemptCap`); `guardResearch`: under `--retry` alone; `withRequestOf` (the loop): exit 125 only (#739); any other exit of a job of the loop ends the loop (`blocked`). `beforeTheLoop` (a proof that failed): by itself already. |
| M-10 | The cost of the research | `research.1`: 1,763,794 tokens (1,620,224 cached), 66 turns, 432,696 ms; `research.2`: 474,687 (385,728 cached), 45 turns, 129,074 ms. |

### What the measures say

1. **The bound reached the first job and no other.** The profile reached the door, and the door
   gave `--deadline-ms` to `flow start`: `research.1` had an hour. The block of 19:12 named the way
   `flow resume … --retry`, typed on the engine: that command reads its own command line, and the
   record of the run keeps no bound (M-3). Every job after it had the default until the flag was
   typed by a hand (M-1, M-2). #910 says "every job got twenty": the first had sixty.
2. **The shape.** The three keys the prompt names were all there; two sat one level up (M-7). The
   sentence of the refusal was true and did not say it (M-8).
3. **The retries.** Both were typed by a hand, and each cost a wait of the lead: 19:12 to 19:17,
   and 19:39:59 to 19:57:08 (seventeen minutes with the run idle).
4. **Not the same defect as the reservation** (M-5): the estimate of a step is #845 and #843.
   Corrected on the word of the lead at 20:25 ("the reservation is part of that record"): the TIME a
   job of a model reserves is its deadline where no estimate is given (C-21, Q-5); the estimate in
   tokens and the time a check reserves stay #845 and #843.

### Told by the lead after the measure, and measured again

| M | Measure | Found |
|---|---|---|
| M-11 | `fix.2`, the same job with sixty minutes typed on the resume (told at 20:25) | ended well by itself at 20:13:40: 991,759 ms, 5,688,716 tokens, exit code 0; its reservation: 1,200,000 ms and 100,000 tokens. |
| M-12 | The third stop of the run (#911, told at 20:57): `verify.1` | `reserved as record 9 (1 call, 600000 ms, 1 tokens)`; 1512 s; exit code 1; `key-names-448`: one row past 30000 ms; "the tests of the fix did not end on the code before it (exit 137)". |
| M-13 | What sent the 137 of the witness (`receipts/verify.1.log`, `scripts/adw-verify.ts`) | the bound of FIFTEEN MINUTES of the check itself: `run([…], Math.max(MINUTE, Math.min(deadline - Date.now(), 15 * MINUTE)))` and its timer `proc.kill(9)`. The witness began at 20:23:51 and the check ended at 20:38:53: fifteen minutes and two seconds. Nobody else sent it. |
| M-14 | What the recipe `bugfix` had to judge a failure by | nothing: the door dropped `--check-alone` (a graded run alone) and wrote no baseline (a graded run alone). `ADW.Flow.extraChecks`, `ADW.Launch.baselineFor`. |

## The rounds

None: the piece has no grading round. The block of the lead of 20:04 says "A CODE piece: bar 9",
and the order of this tab says, on the word of the user of 2026-12-12 (its line 34: "The lead does
not change it"), that the pieces of the engine go with NO grading round, no coach, no subagent;
focused tests, both Buns, the tests of PureScript, `bun run typecheck`; and a report in the pane.
The word of the user stands, as it did for the engine's pieces before this one (RECORD-885). What
stands for a round is under Evidence: every row red on the engine of main and green on the piece,
and the mutants killed.

A defect found while the piece is built is written here, as it was found:

1. **The first review of every graded row was asked again.** On the built bundle the rows of
   `adw-flow.test.ts` showed `review.1.2` asked again because `review.1` "crashed (exit code 0)":
   `tryEndOf` gave every code a class, and 0 fell to `Crashed`. Fixed (`askedAgain 0` is false, and
   the row "ended well: asked again by nobody" is in `Test.ADW.Flow`), before any of it reached a
   run. Found by the rows that were there, not by a row of the piece.
2. **A check named a deadline of twenty minutes** (`requestOf` gave the default to every kind of
   step). Fixed: a check names none.
3. **`flow status --json` printed a line of prose before its JSON** (the line of a check judged by
   name). Fixed: that line is for a command that works in the run alone.
4. **A first try that slept slept again at the second**: the stand-in slept before it wrote its line
   of the echo, so its deadline ended it and the next try read no line before it. The stand-in, not
   the engine: it sleeps after the echo now.
5. **At the third try of a class that stays, the block offered `--retry` "for an attempt 4 of 3"**
   (`blockCauseOf`, a text of the piece). A row of #519 saw it when the whole file of the flow ran
   on 2026-12-26 at 00:07. Fixed: the way says the tries are spent, and names no `--retry`.
6. **A mutant that "survived" twice was no mutant.** It rewrote the first line of a function of two
   lines (`needsBaseline`), and the line after made it true again. The script says now when a
   mutant leaves the bundle as it was, and that mutant is defined on the whole of its function.
7. **The script of the mutants died on a path it could not read** (`scripts/adw-verify.ts`) after
   its last mutant was built: the bundle in the tree was the mutant's, and the commands after it
   read it. Their outputs were void and ran again. The script puts every source back and builds
   the bundle again in a `finally` now, and writes its summary whatever comes.

## Evidence of the end

### What the piece is

The branch `engine-goes-on`, rebased on main `34904728` (the landing of #839 item 6) without a
conflict. Its history was rebuilt twice on a branch of its own, by cherry-picks whose tree was
compared equal with the head before (`git diff --stat` empty both times): once to squash its two
commits of work in progress into the commit they belonged to, and once before the push, because two
subjects began with `fix` and named an issue (`#739`, `#911`): GitHub closes an issue named so at
the push to main, and #911 stays open for the lead. Nineteen commits, each with the trailer of
attribution: `5a988422` (the spec and this record), `c430213c` (the flags of a job kept; a research
read by what it holds), `ee71ab20` (the witness of `adw-verify`), `aa616187` (the engine),
`2b6a7693`, `ab9a6a0b`, `336e386e`, `9c94f8cc`, `08f676b4`, `2453301d`, `b311c2ed`, `8eef3683`,
`ab100194`, `1c3670dd`, `9c76e46b` (the learnings), `fa387602` (bounds of three rows), `c3b205f7`
(the rows of the live reporting and of the open status), `a326e3ba`, `e7983bec` (the Evidence), then
the commits of documents that follow. Every rebuild renames a commit: the shas the blocks of the
handoff name are those of an earlier history; the first one stays on the local branch
`engine-goes-on-keep` until the lead drops it. The engine and its bundle (the hash of the bundle
`2523c242…`) are the same bytes from `aa616187` to the head: what the takes proved on `ba29e44b`
and `cd25ddc6` is the engine that lands.

### The rows

| Proof | Result | Where |
|---|---|---|
| The rows of the spec on the engine of MAIN (`0aa3d1a6`, its bundle in place) | 18 of 18 red: 16 in `adw-flow.test.ts`, 2 in `adw-default-switch.test.ts`. Two are red by their last line alone (a class that stays; a run held: guards of what main already did). | `GRADE/886/red-on-main.out` |
| The rows of the spec on the piece, Bun 1.3.9 | 16 pass, 0 fail; 2 pass, 0 fail | `final-flow-139.out`, `final-door-139.out` |
| The same, Bun 1.4.5 | 16 pass, 0 fail; 2 pass, 0 fail | `final-flow-145.out`, `final-door-145.out` |
| The whole `adw-flow.test.ts`, Bun 1.4.5, under the lock | 122 pass, 0 fail | `logs/engine-145-886/adw-flow.log` |
| The whole `adw-flow.test.ts`, Bun 1.3.9, alone with the limits of its rows, under the lock | 122 pass, 0 fail | `logs/alone-1.3.9-adw-flow-886.log` |
| The tests of PureScript | 315 of 315 | `logs/purs-under-lock-886.log` |
| `adw-verify.test.ts` | 11 pass, 0 fail, under each Bun | `logs/engine-145-886/`, `logs/engine-139-886/` |
| The mutants, twelve, on the rebased head | 12 killed; the bundle built again from the tree as it is; `git status` of the engine: nothing | `mutants.out`, `mutants/*.out` |
| `bun run typecheck`; the scripts through a temporary tsconfig | exit 0; exit 0, on the rebased head and under the lock | `typecheck-1.out`, `typecheck-2.out`, `landing/typecheck-886.out` |

### What was red under the take, and what each red was

The take of the lock ran from 01:19:47 to 02:24:54 on 2026-12-26 (`ba29e44b`): the 22 files of
`adws/engine/tests.txt`, each alone through the runner, under Bun 1.4.5 and under Bun 1.3.9
(`logs/under-the-lock-886.out`). Red in it, and read one by one:

| File | Red under | What it was | Since |
|---|---|---|---|
| `adw-live.test.ts` | both Buns, 2 rows | two rows of the rule before: a job its deadline ended is asked again twice now (the last record in the journal is that of the third try), and the JSON of the status gains `again` and `jobDeadline` | both rows say what the engine does now (`a92753f7`); the file alone: 14 pass, 0 fail (`logs/again-adw-live-139.log`) |
| `adw-open-status.test.ts` | both Buns, 1 row | the line of an open step says how long the deadline of its job is, after its cost | the row says so (`a92753f7`); alone: 3 pass, 0 fail |
| `adw-workspace.test.ts` | both Buns, 1 row | its date row: it expects a creation in December 10 to 19, and the clock is past it. Nobody's: it is red on main as it is (RECORD-885, "the two rows red that are nobody's") | nothing: alone under the piece it is red the same way, 15 pass, 1 fail (`logs/again-adw-workspace-139.log`) |
| `adw-stream-recorded.test.ts` | Bun 1.3.9 alone, 1 row | the race of an open report that RECORD-885 names as nobody's | alone under each Bun: 11 pass, 0 fail (`logs/again-adw-stream-recorded-139.log`, `logs/again-adw-stream-recorded-145.log`) |
| `adw-flow.test.ts` | Bun 1.3.9 through the runner, 2 rows | a hold `unknown-outcome` on `patch.1` ("its child is gone and wrote no receipt") in two rows, under a load of 11: the class of chance that the comment of `waitWith` names (2026-12-14) | alone under each Bun the file is whole: 122 pass; the two rows alone: 2 pass (`again-flow-two.out`) |

The tests of the OLD runner were not run under that take: the wrapper of the suite refused Bun
1.3.9 (`Bun >= 1.4.0 is required`), and the summary said `? pass ? fail`. The tool puts the Bun that
runs it first on the PATH now; the old runner runs under a take of its own after the sweep.

### The landing, by the lighter set

The lead at 23:58 on 2026-12-25: the lighter set, only when the delta of main shares no file of
code with the piece. Measured: `0aa3d1a6..34904728` is 22 names (8 of `test/unit`, `src/tlisp`, 2 of
`src/editor/api`, the specs and the record of #839, four manuals, one inventory); none is under
`adws/`, `scripts/adw-verify.ts`, a row of the piece, or a document the piece changes. On the head
`ba29e44b`, under the take (`landing/summary-886.out`):

- the typechecks: exit 0; the scripts: exit 0;
- the 8 test files of the delta of main, each alone: every one exit 0 (23, 12, 52, 5, 28, 19, 25,
  32 rows; none red);
- the sweep once: NOT made under that take. The tool of the chains before this piece
  (`GRADE/056/trial-stop/suite-of-tree.ts`) takes the lock itself, and inside a take it waited for
  the lock its own parent held (the slip below). It was ended at 03:26:16 and is queued as a take of
  its own (`landing/sweep-886.out`).

(The summary of that take prints "shared with the piece" before six names: a line of the script
compares the delta of main with every name the branch adds since the BASE of the piece, which, on a
rebased head, is main's own delta. The names are the specs and the manuals of #839, not files of the
piece: the reading of the lead stands.)

### The sweep and the old runner

Two takes of their own, after the deadlock, on `cd25ddc6` (the engine and its bundle are those of
`aa83f74a`; since then only rows of two test files and documents changed):

- **The sweep once** (`GRADE/886/tools/sweep-886.ts`: a take from 04:46 to 05:45 on 2026-12-26,
  `bin/tmax-use test` through the runner, a private trio after the `--`; `landing/sweep-886.console`):
  **69 passed, 1 failed** in 517 s. The one is `eval-47-tabs-viewport-misc`, its row "when run inside
  the tmax repo the github remote resolves": the same playbook RECORD-885 names as "the known" at its
  own landing (68 passed, 1 failed there). The piece changes no file of the editor: not of the piece.
- **The old runner, the way back** (`GRADE/886/tools/old-runner-886.sh`, a take from 05:45 to
  05:46: `logs/old-runner-886.out`): `test:adw:typescript` 486 pass, 0 fail across 17 files; the ten
  others 182 pass, 0 fail.
- **The two files whose rows changed after the first take**, alone under each Bun on `cd25ddc6`:
  `adw-live.test.ts` 14 pass, 0 fail and `adw-open-status.test.ts` 3 pass, 0 fail, under Bun 1.4.5
  and under Bun 1.3.9 (`logs/again-adw-live-{145,139}.log`, `logs/again-adw-open-status-{145,139}.log`).

Main had not moved at 05:50 on 2026-12-26 (`origin/main` is `34904728`, the base of the branch).

### The landing

The content check `bun scripts/git-hooks/check-content.ts --from origin/main --to HEAD` at exit 0 just before the push (05:53); `git push -u origin engine-goes-on`; then `git push origin engine-goes-on:main` WITHOUT force: `349047285..3c5f69775` at 05:54 on 2026-12-26. Read right after: #906, #910 and #911 OPEN (the lead closes them); #739 was closed before, and no subject of the branch names an issue beside a closing keyword. The engine and its bundle on main are those the takes proved.

## The slips of the tab

- 20:23: a command of mine made a file under the shared temp folder and removed it in the SAME
  command through a variable of the shell (`rm -f /tmp/measure-886-tail.$$`). The file was its own
  and nothing else was touched (`ls` read: nothing left), and it is against the rule of the exact
  literal name (CLAUDE.md, the rule table). Not repeated.
- 20:30: a stray `cat > GRADE_NEEDED` in a command of mine waited on its input for two minutes and
  was stopped; the empty file was removed by its literal name.
- 20:30 to 20:40: four scratch files were made straight under `/tmp` (`spec886-splice.ts`,
  `spec886-research-block.purs`, and two more), each removed by its literal name in a command of
  its own. The scratch of the piece lives under `GRADE/886/tools/` since.
- 22:39: `head -n -1` (a flag of GNU) on this machine printed nothing, and the command after it
  wrote a file of 19 lines over `test/unit/adw-flow.test.ts` (3,339 lines). Nothing was lost: the
  file was read back from the commit `449ea05c` and the five edits not committed yet were applied
  again from their file. **A text is never rewritten from the output of a command nobody read**: the
  lesson of #829 (its point 6) again, in another shape.
- 23:08: the script of the mutants died on a path it could not read after its last mutant was built
  into the bundle; the commands after it read that bundle (a green run under Bun 1.4.5 and the whole
  files). Stopped; the bundle put back from its copy and compared (the hash, `git status`); the
  outputs void; the script repaired (defect 7).
- 23:38 to 01:19: the take of the lock was ENDED by me before it ran (it waited for a marker that a
  chain with a red row had written), and queued again when the rows were green. Read first: its pid
  (20548), its start time and its label. Nothing ran under it.
- **02:27 to 03:26: I DEADLOCKED THE LOCK OF THE MACHINE for fifty-eight minutes.** My take (pid
  33992, taken 01:19:47) ran `landing-886.sh`, which called `GRADE/056/trial-stop/suite-of-tree.ts`
  for the sweep. That tool takes the lock ITSELF: its take (pid 46089, since 02:27:41) waited for the
  lock its own parent held. Four takes starved behind it (the walk and the chain of DT862, the round
  4 of #811). The lead saw it at 03:28 and wrote it in the order. **What I did:** read the status and
  the start time of each process; `kill 46089` (03:26:08); `landing-886.sh` said "sweep: exit 143 …
  NO SUMMARY LINE (the run is no proof)"; the chain and the take ended by themselves at 03:26:16; the
  sweep was queued as a take of its OWN at the end of the queue (`GRADE/886/tools/sweep-886.ts`:
  `heavy-run.ts take -- env HOME=… TMPDIR=… TMAX_SOCKET=… scripts/run-bounded.ts -- bin/tmax-use
  test`). **A sweep never takes the lock from inside a take.** The tool of the chains before this
    `heavy-run` as an issue.
- About 05:51: a loop of mine meant to rebuild the history ran its cherry-picks to no effect (their
  output was piped away and their exit codes not read) and AMENDED the commit of main under its own
  branch, twice, with the subjects it meant to give two commits of the piece. A branch of its own
  (`ego-subjects`), nothing pushed, nothing of `engine-goes-on` touched: the branch was made again
  from `origin/main`, and the loop is a script that reads every exit code and stops at the first one
  that is not 0 (`GRADE/886/tools/subjects-886.sh`). **A step that rewrites history reads the exit
  code of every command it runs.**
