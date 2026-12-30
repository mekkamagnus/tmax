# RECORD-892 — the record of the run of the list draws an input of several lines as ONE row (#892)

The history of the rounds of `SPEC-892-history-rows.md`. A section is added after each round, and
a line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This file is
never read whole in a round: a round reads the spec, the section of the round
before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | none (a line of the record) | MINOR | Two rows carried "(as on main)" in their titles while one half of each asserted the future row shape: each was red on main for its right half, but a title that says "(as on main)" is read as a row that passes on main (the convention of #839 item 2, M-15). Both retitled before the red was called | fixed before round 1 ran: the two titles |
| F-2 | 1 | C-5 | MINOR | The parity rows asked the two builders only with candidates taken from an empty input (no spans) and the two live displays: a match on the shown line, a match on a cut line and a head of blank lines were shown by the probe `GRADE/892/probes/load-cut.test.ts` alone, which is not committed; and one assertion of the row was dead (`noNewlineInView()` with no list open: true on an empty view) | fixed at the bar (round 1): the C-5 row asks both builders with four hand-made shapes (a match on the shown line, on a cut line, a head of blank lines, a match on the shown line after a head cut), asserts the segments of three of them, and the dead assertion is gone |
| F-3 | 1 | C-3 | MINOR | The row of the candidate-whole asked `completion-all-completions` afresh — the table builds new hashmaps at each call — so it never read the candidate the session holds and would pass if a builder kept the mark in the live candidate | fixed at the bar (round 1): the row reads the value and the display of the matches of the session itself |
| F-4 | 1 | C-4 | MINOR | The criterion said the counter `1/1` where the proof row holds two inputs (the three-line one and a one-line one beside it, so that `Up` and `Down` go on) and its counter reads `2/2` | fixed at the bar (round 1): C-4 says the counter counts it once and names the row's `2/2`; a commit of the spec |
| F-5 | 1 | none (a line of the census) | MINOR | The census row said "no new callable"; `git diff e0a05217f..HEAD -- src` adds two callables (`vertico-row-cut`, `vertico-row-span-in`), private (in no export list), helpers of the reference builder: no inventory of callables moves, and the census says so now | fixed at the bar (round 1): the census row names the two helpers; a commit of the spec |
| F-6 | 1 | none (a line of the record) | MINOR | M-11 said the green rows ran "on the head `23c953323`"; the first line of each log names `HEAD e0a05217f` with four tracked files modified — the working copy that held the content committed at 14:21, before its commit | fixed at the bar (round 1): M-12, a new line that says which tree the logs read |

## Measured before round 1

Every line was measured on 2026-12-28 between 14:02 and 14:05 by the tab
`work-892-history-rows` (HIST892), on main `e0a05217f` (the base of the branch, which is the
branch's head too at this hour): NO file of `src/` changed. The probe
`GRADE/892/probes/census.test.ts` ran through `GRADE/892/one.ts` (the runner names the tree, the
head and the private temp folders in the first lines of its log). The logs:
`GRADE/892/logs/census-1.log` (2 rows red — a wrong count of the tab alone, M-5),
`census-2.log` (4 pass, 0 fail), `census-3.log` (4 pass, 0 fail; D2 added).

- **M-1 — one candidate of three lines: what main holds and draws (`census-2.log`, A, B, C, H).**
  The table `tlisp-repl-history-table` answers ONE candidate for the input
  `(defun zz-long (x)` + `C-j` + `  (let ((y (* x 2)))` + `C-j` + `    (+ y 1)))`: its value AND
  its display are the whole input, both hold the newlines. The session of the list holds 1 match;
  the view holds 1 row whose ONE segment (face `candidate`, selected) holds the whole display with
  the newlines; the counter reads `1/1`. The drawn line of the capture holds the newlines: the
  terminal shows so many screen rows for one candidate.
- **M-2 — a candidate that begins with a blank line (`census-2.log`, E).** `C-j` typed first, then
  `(+ 1 2)`, then `RET`: the form evaluates (`=> 3`) and the history holds the value
  `"\n(+ 1 2)"`. Its row's segment text begins with the newline. So the class exists on main, as
  the point 2 of the order says.
- **M-3 — the filter matches any line already (`census-2.log`, D; `census-3.log`, D2).** In the
  open list, the input `zz-long` (the first line) matches with spans `[7,14]`; the input `let`
  (only on the second line) matches the same one candidate with spans `[22,25]`. The match runs
  against the whole display; the spans point into the later line. The piece must keep the match
  and cut only the row.
- **M-4 — the parity of the builders on main (`census-2.log`, F, G).** `vertico-row` and
  `vertico-rows-bulk` answer IDENTICAL rows for the multi-line candidate (the whole display as one
  segment, face `candidate`). A single-line candidate is one row, its display, no mark.
- **M-5 — a slip of the tab, named so that it is not read as a defect of the editor
  (`census-1.log`).** The first run of the probe counted the three draft lines twice: the row
  expected `before + 4` lines after `RET` where `before` already held them — every form adds the
  value and the new prompt, two lines. Corrected; `census-2.log` is green.
- **M-6 — the callers of the list (the search of the census).** `completing-read` and
  `read-from-minibuffer` are called at about 40 places in 25 files under `src/tlisp/core/`
  (`agents/buffer.tlisp`, `agents/list.tlisp`, `commands/buffers.tlisp`, `command-line.tlisp`
  (comments), `commands/describe.tlisp`, `commands/dired.tlisp`, `commands/eval.tlisp`,
  `commands/execute-extended-command.tlisp`, `commands/file-ops.tlisp`, `commands/find-file.tlisp`,
  `commands/man.tlisp`, `commands/markdown/datatable.tlisp`, `commands/markdown/knowledge.tlisp`,
  `commands/markdown/navigation.tlisp`, `commands/occur.tlisp`, `commands/project.tlisp`,
  `commands/replace.tlisp`, `commands/save.tlisp`, `commands/tlisp-repl.tlisp`,
  `fikra/adapter.tlisp`, `fikra/diff.tlisp`, `fikra/modes.tlisp`, `fikra/skills.tlisp`,
  `fikra/threads.tlisp` (comments), `stagehand/log.tlisp`, `stagehand/stash.tlisp`,
  `adws`-door `adw-entry.tlisp`): each prompts over names (buffers, files, commands, functions,
  tags, headings, lines of occur, backends, skills, entries of agents and of stagehand, yes/no
  tables) or takes a raw typed answer, which is one line. None of their candidates can hold a
  newline; `tlisp-repl-history-table` is the ONE table whose candidates can. The cut in the row
  builders changes nothing for them.
- **M-7 — the readers of the rows.** Three doors draw the view, all through
  `renderMinibuffer` (`src/frontend/render/minibuffer.ts`): `src/client/tui-client.ts:114`,
  `src/steep/assam.ts:56`, `src/render/capture-frame.ts:35`. `renderSegments` lays one row into ONE
  screen line and cuts it at the width (#379); a segment text holding a newline is what makes the
  terminal show so many rows. No reader changes.
- **M-8 — the manual pins the old drawing (`docs/tmax/tmax.texinfo:1824`).** The key `M-r` of the
  section of the REPL says "An input of several lines stands on several rows of the list, and an
  input evaluated twice on two." The piece changes the first half of the sentence (C-7).
- **M-9 — the rows and their red (14:07 to 14:09).** The two files of rows ran on the tree of main
  `e0a05217f` (the branch's head; NO tracked file changed — the first line of each log names the
  head and the clean tree). `test/unit/repl-history-rows-892.test.ts` (`GRADE/892/logs/red-inproc-1.log`):
  3 pass, 7 fail. The three passes are the pins that say "(as on main)" (the one-line candidate
  drawn without the mark; the parity of the two builders on a display with newlines and on one
  without — the parity is main's and stays). Each red is the defect's: the row's segment holds the
  newline (`noNewlineInView` false, line 87); the drawn screen line holds the newline (line 98);
  the blank-first candidate drawn as `"\n(+ 1 2)"` instead of `… (+ 1 2)`; a later-line match
  painted `completion-match` into the drawn stream (received `["candidate", "completion-match",
  "candidate"]`, line 145); the two rows whose titles said "(as on main)" and whose failing half
  was the future row shape — retitled before the red was called (the match half is main's, measured
  M-3); the manual row (the old sentence stands). Two rows of the tab were wrong and the editor
  right: the count of the client setup (the draft lines counted twice, M-5's class again) and the
  direction of `Up` written turned around (M-10). `test/unit/repl-history-rows-client-892.test.ts`
  (`GRADE/892/logs/red-client-2.log`): the proof row RED — the screen shows the candidate of three
  lines as so many physical rows (received `(defun zz-long (x)`, `(let ((y (* x 2)))`,
  `(+ y 1)))` where ONE row `(defun zz-long (x)…` is asked); the one-line pin and the removal guard
  pass.
- **M-10 — the slips of the tab, each caught by a run and none by an eye.** (1) The count of the
  census setup counted the draft lines twice (M-5). (2) The same class in the client row: the
  buffer after the defun was expected at 8 lines where 7 is right (`red-client-1.log`). (3) The
  direction of `Up` written turned around in the client row: after Enter the chosen input stands at
  the prompt and `Up` recalls the input BEFORE it (the OLDER one, as the manual says) — the row
  waited for the draft (`client-green-1.log`: received `[7, "TLISP> (+ 1 2)"]`, the editor right).
  (4) `fboundp` of a PRIVATE name as the judge of a module load (`load-cut-1.log`: false for
  `vertico-row-cut`, which no export carries): the exported names are the judge. (5) The `.info`
  read as one line: makeinfo wraps it (`rows-green-1.log`, `-2.log`); the wrap is read as one space.
- **M-11 — the cut, and its greens on the head (14:11 to 14:20).** The cut is in
  `vertico.tlisp` (`vertico-row-cut`, `vertico-row-span-in`, `vertico-candidate-segments` — the
  T-Lisp reference) and in `stdlib.ts` (`verticoRowOf`, the port): identical, the parity row pins
  it. The judge of the edit ran first: the parentheses counted line by line (depth 0 at the end),
  the real parser reads the whole module, `require-module editor/completion/vertico` loads it in an
  editor of the process (`GRADE/892/logs/load-cut-2.log`: 2 pass — the row of `ab\ncd` is
  `a`(match)`b…`, the blank-first row is `… (+ 1 2)`, the bulk equals the reference). Then the rows:
  `rows-green-3.log` 10 pass, 0 fail; `client-green-2.log` 3 pass, 0 fail (the proof of the issue
  through the real client: ONE row, Enter puts the three lines back, `Up` recalls the older input
  and `Down` brings the chosen back). The manual sentence is written
  (`docs/tmax/tmax.texinfo`, "An input of several lines stands on ONE row of the list, shown by its
  first line that has a character and a mark that it continues, and an input evaluated twice on
  two.") and `make info` rebuilt `tmax.info`. The neighbours: 29 files in three batches
  (`GRADE/892/logs/nb-a.log`, `nb-b.log`, `nb-c.log`, 14:15 to 14:18): 29 of 29 files exit 0 — the
  pins of the bulk port (`vertico-bulk-rows`), the renderers (`minibuffer-renderer`,
  `render-minibuffer-wide`, `render-visual`, `daemon-capture-parity`), the lists and their prompts
  (the completion framework, the #807 rows, `buffer-completion`, `file-completion`, `mx-completion-cache`,
  `completion-key-905`, `word-completion-931` and its client file), the REPL and its history (the
  rows of items 1 to 3 of #839, process and client), the counting files (`command-docstrings-429`,
  `tlisp-repl-393`), the rules of the text (`description-rules-447`, `manual-mode-keys-470`),
  `occur-enter-869`. The three typechecks on the working tree: exit 0, 0, 0 (14:20).

## Round 1 — 2026-12-28

- **Head:** `23c953323`, `test: the rows of the one-row drawing, each seen red on the tree of main, and the proof through the real client`. **Grader:** glm-5.4[1m].
- **Verdict:** C-1 MET; C-2 MET; C-3 MET — finding 3 is about its row; C-4 MET — finding 4; C-5 MET — finding 2; C-6 MET (the diff of the four files of the row engine is empty; the 29 neighbours at exit 0); C-7 MET; C-8 DEFERRED; C-9 DEFERRED. `GRADE: 9/10` (14:24; `GRADE/892/round-1/grade.md`) — the bar, at round 1; the loop stops.
- **Coach:** none (a round at the bar).
- **Classes:** five MINOR — three about the rows of the piece (the shapes the parity rows did not pin, the dead assertion, the fresh build the candidate-whole row read), two about the papers (the census line, the tree of M-11).
- **Fix at the bar (the loop asked for nothing):** the C-5 row reads four hand-made shapes of both builders and asserts the segments; the C-3 row reads the session's matches; the dead assertion is gone (`rows-green-5.log`: 10 pass, 0 fail). C-4 and the census line corrected in a commit of the spec. M-12 written. The commits: `test: the parity row reads four hand-made shapes of both builders, and the candidate-whole row reads the session`, `docs(specs): SPEC-892 — the counter of C-4 says what the proof row holds, and the census names the two private helpers`, `docs(specs): RECORD-892 — round 1 …` (a rebase renames their shas).
- **Tokens (bytes / 4):** prompt 8098, spec 3505, verdict 1052 (4,208 bytes), coach 0.

- **M-13 — the rebase on main `b8db700a5` after round 1 (14:29 to 14:31).** Main moved from `e0a05217f`
  to `b8db700a5`: twenty commits, the landing of piece 2 of SPEC-863 (occur as a face on the row
  engine) — its delta touches `src/tlisp/core/commands/occur.tlisp`, `rows.tlisp`,
  `markdown/datatable.tlisp` (the row engine: NO file of the piece), the manuals
  (`docs/tmax/tmax.texinfo`, `tmax.info`) and eight files of tests (none of the piece's). The branch
  rebased at 14:30 without a conflict in any file of the piece: the texinfo merged clean; the ONE
  conflict was the built `docs/tmax/tmax.info` (both sides rebuilt it), resolved by a fresh `make info`
  on the merged texinfo — the first resolution kept the pre-rebase build (its `make` was skipped by a
  fresh mtime), the forced rebuild differs by 19 lines and is the one committed (`12ed39e3c`, the
  rebuild holds the sentence of C-7 AND the occur sections of main). The shas: `45d1bed4c` →
  `40471fdc8`, `089f38a89` → `bf9f87c64`, `23c953323` → `0371d9559`, `b452993b6` → `1a3e561d1`,
  `c4b01e438` → `245323b3e`, `8a382d997` → `aa1e68290`; the head after the rebase is `12ed39e3c`
  (seven commits). On the rebased head: the rows of the piece and the neighbours the delta of main
  touches (9 files: the two files of the piece, `vertico-bulk-rows`, `command-docstrings-429`,
  `tlisp-repl-393`, `manual-mode-keys-470`, `description-rules-447`, `occur-enter-869`,
  `repl-history-839`) — 9 of 9 files exit 0 (`GRADE/892/logs/rebased-rows.log`, 14:32); the three
  typechecks exit 0, 0, 0. The chain of the end c1 (queued at 14:29:14 on the pre-rebase head) was
  stopped before anything ran (its two pids read at their start time 14:29:14, ended by pid); the chain
  c2 runs WHOLE on the rebased head, and the Evidence reads it.

- **M-12 — WHICH TREE the green logs of M-11 read (round 1, F-6; a correction of M-11).** The logs of
  `rows-green-3.log` and `client-green-2.log` open with `HEAD e0a05217f (issue-892)` and four tracked
  files modified: the runs read the WORKING COPY that held the content committed at 14:21 —
  `089f38a89` (the code, the manual, the built reference) and `23c953323` (the rows). No tracked file
  was touched between the last green run (14:14) and the commits (14:21): `git status --short` right
  after the commits names the untracked files alone. That the content committed is the content that
  ran is read the same way as #839 item 2 read it (its M-20). The chain of the end re-runs the rows
  and everything else on the committed head, and the Evidence reads those runs.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec (C-8 and C-9) are judged from these lines. The piece was
REBASED once before the landing (M-13: main moved to `b8db700a5` by the landing of piece 2 of
SPEC-863 — the delta touches the row engine, no file of the piece; the ONE conflict the built
`tmax.info`, resolved by a fresh build). The head that lands is the one this Evidence is committed on.

- **Mutations (C-8):** 11 of 11 killed, none stood (`GRADE/892/landing/c2-chain-walk.log`: eleven
  `MUTANT KILLED`, no `MUTANT STOOD`; the logs of each mutant under `GRADE/892/logs/walk-M*.log`; the
  walk 14:48:59 to 14:49:55 under the lock, on the head `167be8971`). The mutants and the rows that
  see them: `GRADE/892/mutations.ts` (every find verified unique in its file before the walk). The
  control — the rows green without a mutant on the same head: `GRADE/892/logs/rebased-rows.log`
  (9 of 9 files exit 0, 14:32) and `rows-green-5.log` (10 pass), `client-green-2.log` (3 pass).
- **Full unit suite:** 11,149 pass, 52 fail, 11,212 rows across 549 files, in 1 h 5 m 17 s, on
  `167be8971` (14:49:55 to 15:55:12, under the lock; `GRADE/892/landing/c2-chain-suite.log`). By name
  against the baseline of main `f87d1ea52` (`GRADE/892/landing/c2-compare-f87d1ea5.log`): **27 AS ON
  MAIN, 25 NEW, 5 GONE.** The compare could not run the new names alone itself (its tree was at
  `b8db700a5`, not at the sha of the baseline — its own line says so), so every file that holds a NEW
  name ran ALONE, on the branch and on the tree of main: 24 files in two batches on each tree
  (`GRADE/892/logs/alone-branch-a.log`, `-b.log`, `alone-main-a.log`, `-b.log`; the tree of main is
  the clone of `b8db700a5` the chain made, its head printed in the first line of each log). On BOTH
  trees the same result: the 18 files that hold every NEW name are green alone — the suite's reds in
  them were the load, on main as on the branch; and 6 files are red alone on BOTH trees
  (`confirmation-mediate` 8, `markdown-module-boundaries` 2, `test-core-bindings-split` 1,
  `save-as-mode-detect` 1, `helpful-rich-help` 1, `editor-fixture-isolation` 1) — each of their red
  rows is a name the baseline holds (AS ON MAIN; `helpful-rich-help` is the red of main known since
  item 1 of #839 piece 3). None of the 52 is the piece's.
- **Sweep:** 74 passed, 1 failed — `eval-47-tabs-viewport-misc.yaml` (its step "when run inside the
  tmax repo the github remote resolves"), the name the sweep of main fails: as on main
  (`GRADE/892/landing/c2-chain-sweep.log`, 15:55 to 16:02 under the lock, 446 s).
- **Typechecks:** src, test, whole: exit 0, 0, 0 under the lock (16:02:47, 16:03:09, 16:03:44; the
  logs `GRADE/892/landing/c2-chain-typecheck-*.log`), and outside before (14:20, 14:31).
- **Landing:** main: the head this Evidence is committed on. Grade 9 at round 1 (glm-5.4[1m]). The
  comment on the issue is written from this record.
