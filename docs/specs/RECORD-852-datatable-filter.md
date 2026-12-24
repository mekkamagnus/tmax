# RECORD-852 — the record of the run of the datatable, piece 2: the filter in the minibuffer (#852)

The history of the rounds of `SPEC-852-datatable-filter.md`. A section is added after each round,
and a line by finding in the table; nothing that is written is reworded, but for the Status of a
finding, which each round brings up to date. A correction is a new line that says what it
corrects. This file is never read whole in a round: a round reads the spec, the section of the
round before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-12 | MINOR | The manual says "Enter takes the string as it stands"; Enter takes the tag under the selection, or the string as typed when no candidate is offered (the playbook types `tod` and Enter, and the first line reads `Filter: todo (2 of 5 tasks)`) | fixed after round 1 (the sentence said in the words that hold, the `.info` built; commit `cdc51dcf`) |
| F-2 | 1 | C-9 (its words are met); the docstring of the history name | MINOR | The history holds what the door added, not what the prompt accepted: a refused match string (`todo &`) and the empty string that cleared are in it, and M-p brings the refused string back | fixed after round 1 (`minibuffer-history-drop-last`, the accept takes an answer that did not stand off the history; a row pins it; commit `331c67f4`) |
| F-3 | 1 | C-8 | MINOR | The docstring and the row comment say the sign of the last term is "a leading `+` or `-` of the run"; only the hyphen can be one (`+` is no character a name can spell, so a run never begins with one — a `+` stays in the prefix, and the candidates are right anyway). The branch itself is needed: without it a run that begins with a hyphen (`tmax -to`) would complete to nothing | fixed after round 1 (the words said in what holds, the branch kept, a row for the `+` in the prefix beside it; commit `331c67f4`) |
| F-4 | 1 | none (a line of the record and of the census) | MINOR | The census of the spec says the piece adds three variables; the head holds four (the name of the history among them), and M-4 of the record says four | fixed after round 1 (the census row corrected, its own commit: `3d0bea2b`) |
| F-5 | 1 | none (the evidence cells of C-11 and C-12) | MINOR | C-11's evidence names `test/unit/chore44-baseline-inventory.test.ts`, in no log of round 1 (three files were run); C-12's evidence names "the row of the manual in `test/unit/markdown-datatable-852.test.ts`", a row the file did not hold (the row that reads the manual was the one of #851) | fixed after round 1 (the row of the manual written in the file of the piece; the fourth inventory run and its baseline: `round-1-inventories-2.log` red (the frozen set held none of the seventeen functions of the filter), the frozen inventory regenerated the way its test computes the live set, green in `round-1-inventories-3.log`; commits `331c67f4`, the baseline commit) |

## Measured before round 1

- **M-1 — the file of the user, read and COPIED, never written** (2026-12-24, about 16:45;
  `GRADE/852/measures/m1-user-file.ts`). The source
  `~/Documents/md-journal/tmax-task.md` (10,290 bytes, mtime 2026-12-24T05:41:25Z) copied under a
  private temp folder. 284 lines, 73 headings. The tags, by the landed rule
  (`markdown-datatable-spans-of`'s search, outside the fenced blocks), in order of first
  appearance: `tmax` (6 headings), `next` (state, 1), `todo` (state, 40), `parked` (2), `doing`
  (state, 3), `landed` (19) — 6 distinct tags, none with a hyphen. 44 headings carry a state tag
  under the default list (`todo next doing completed cancelled`): `todo` 40, `next` 1, `doing` 3.
  The set of strings the proof of C-14 runs on the copy is read from this list.
- **M-2 — the rows and the playbook are SEEN red on the source of main `b7bafeb7`** (C-15;
  `GRADE/852/logs/red-on-main-852.log`, `GRADE/852/logs/red-on-main-playbook.log`; the module of
  main swapped in, the runs made, the module of the branch put back). The unit file: 29 of its 30
  rows red, 1 green — the green one is the guard of the view with NO filter standing (it pins the
  drawing of piece 1, which this piece must not change; it is green on main by design). The
  playbook: red at its first read of the prompt (on main `/` is no key of the view, the prompt
  never opens, and `minibuffer-state-get` answers nil).
- **M-3 — the proof of the filter on a COPY of the file of the user** (C-14 `(record)`;
  `GRADE/852/measures/m3-user-file.ts`, its paper `m3-user-file.md`; the copy of 17:04, 284 lines,
  a fresh copy of the same source M-1 read). An editor of the process on the copy: the view holds
  44 rows. For seven match strings — `todo`, `-landed`, `tmax`, `parked|next`, `landed -tmax`,
  `todo -tmax`, `cancelled` — the rows the view keeps are EXACTLY those an independent reader of
  the grammar (a mini-matcher written in the script, from the spec, apart from the module) keeps
  of the rows the view drew before the filter, and the first line named the kept and the whole
  each time (`Filter: todo (40 of 44 tasks)`…). On the copy, the scope tags ride on no task
  heading (the headings that carry `tmax`, `parked` or `landed` carry no state tag), so the
  partial keeps the copy gives are the states'; the partial keeps over scope tags are the unit
  rows' (C-14). The refusal door read too: `todo &` refused with the mark named at its place, the
  view kept. The file of the user was read and copied, never written.
- **M-4 — the census at the head** `5f4b9007` (2026-12-24 17:0x): the module holds 114 `defun`
  and 21 `defvar` (the 97 and 17 of main, and the 17 functions and 4 variables of the filter:
  the filter standing, the scan kept, the folders given, and the name of the history); the keymap
  of the view binds 20 keys; the module enters M-x with 8 commands; the callables of the editor
  read 1790 in an editor (the row of `tlisp-repl-393` green at the head). The four rows of #851
  rewritten stand green with the twenty keys.

The census searches of the spec were run on main `b7bafeb7` (2026-12-24): the module as landed
holds 97 `defun` and 17 `defvar`; the keymap of the view binds the eighteen keys of piece 1; the
module enters M-x with six commands; the minibuffer holds two histories; the four rows of #851
that pin the eighteen keys or press `/` stand at `test/unit/markdown-datatable-851.test.ts` lines
793–810, 864–865, 874–880 and 1108–1116. The grader of the rounds is glm-5.4[1m]
(`scripts/verifier-glm.sh`), as piece 1's was; the order of this piece names no grader, and the
standing one of the datatable pieces is taken.

## Round 1 — 2026-12-24

- **Head:** `b03f5a4a`, `test: #852 — the table of the keys in the manual row of #851 reads the twenty keys (the two of the filter among them)`. **Grader:** glm-5.4[1m] (`GRADE/852/round.sh grade`, `verifier-glm.sh`).
- **Verdict:** C-1 to C-13 MET; C-14 MET (the record: DEFERRED); C-15, C-16 DEFERRED. Findings 1 to 5, all MINOR or lines of the record (F-1 to F-5 of the table). `GRADE: 9/10`. The bar is 9 and the loop stops at the first 9.
- **Coach:** none (a 9 at the first round: the coach runs in every round below the bar).
- **Classes:** sentences that say less or more than the door does (F-1, F-2, F-3); a history that holds what was not accepted (F-2); a census row that was not read again at the head (F-4); an evidence cell that names a row not written and a file not run (F-5).
- **Fix:** F-1 the sentence and the built `.info` (`cdc51dcf`); F-2 `minibuffer-history-drop-last` in the minibuffer module, the accept of the filter takes an answer that did not stand off the history, a row pins the refusal and the empty string, the docstring says what holds (`331c67f4`); F-3 the words of the docstring and of the row comment, the branch kept, a row for `tmax +to` beside it (`331c67f4`); F-4 the census row (`3d0bea2b`); F-5 the row of the manual in the file of the piece, and the fourth inventory run: red at `round-1-inventories-2.log` (the frozen inventory of the markdown functions held none of the seventeen of the filter), the baseline regenerated the way its test computes the live set, green at `round-1-inventories-3.log`. After the fix: the file of the piece 31 pass 0 fail; #851 49 pass 0 fail; the minibuffer files beside it green (`round-1-fix.log`); the playbook of the piece green (`e2e-round-1-fix.log`); the three typechecks exit 0.
- **Tokens (bytes / 4):** prompt 34,843 bytes (8,711; of it spec 4,467, summary 1,224, measured 927), verdict 3,878 bytes (970, read from `grade.md`), coach 0.

## After round 1 — the first chain of the end (e1), and what it found (2026-12-24, the evening)

- **The order of the runs.** Three heavy runs were queued on the lock at 17:33 by arrival: the baseline of main `b7bafeb7` (`b1`), the mutation walk (`w1`), the chain (`e1`), all on the head `0aaf1fc5` (the commits of the fix of round 1 and of the record). `GRADE/852/landing/` holds their logs.
- **The baseline b1 was ended by the runner's limit** (40 minutes, the limit of a suite in `scripts/run-bounded.ts`; the load of the machine was NOT read during that run — it read 26 to 28 on 8 cores at 19:29, more than an hour after, and its cause was not read): `make exit 1 … the suite was ended by the limit of the runner (exit 124): nothing is written`. So the compare of e1 read nothing (`no baseline for b7bafeb7…: nothing is compared`, exit 2). The baseline is made again as `b2` (queued 19:36).
- **The walk w1** (`GRADE/852/logs/mutations-w1/`): the control GREEN (the rows of the piece 31 pass, those of #851 49 pass); **23 of 24 killed; C1 survived.** C1 is measured EQUIVALENT and is out of the list: the gate on an empty last term (`markdown-datatable-filter-candidates`) has no effect a row can see, for the flex matcher answers no span for an empty pattern — `GRADE/852/build/probe-c1.test.ts`: `(string-flex-spans "" tag t)` is nil for `todo`, `next`, `tmax`, `well-being`; the body C1 lets run offers nothing; the table answers none for `""`, `tmax|`, `tmax ` and `tmax -`; under C1 the rows of the piece stayed 31 pass. The gate stays in the module as piece 1 kept B9. The list holds 23 mutants from now on.
- **The walk inside e1 is VOID**: its control was RED (the rows of #851: 48 pass, 1 fail — the real-client row "at 100 columns: M-x typed in the terminal opens one list in the line format…", `cursor.row` 30 for 3, read in 88 s). Run alone on both trees at a load of 28 (`e1-control-row-branch.log`, `e1-control-row-main.log`): 49 pass, 0 fail on the branch and on the tree of main. The row is piece 1's and was not changed here.
- **The sweep** (`e1-sweep.log`): 67 passed, 1 failed in 396 s — `eval-47-tabs-viewport-misc.yaml`, at its step "when run inside the tmax repo the github remote resolves" (`"has-remote"` not found): the playbook the record of #851 names red on the tree of main too, in each of its three chains. The playbook of the piece and those of #851 and #826 pass.
- **The suite** (`e1-suite.log`): 10,257 pass, 10 skip, **32 fail**, 10,300 rows in 2,054 s (34 min). The three typechecks exit 0.
- **The 32, read by name before any baseline stood.** EIGHT are regressions of the piece, every one from the fix of round 1 or from a docstring this piece wrote, each seen red ALONE on the branch (`e1-suspects-branch.log`) and fixed before the next chain:
  1. `command-docstrings-429` S-3 and S-4, `tlisp-repl-393` (the count): the fix of F-2 exported `minibuffer-history-drop-last`, which stood in no inventory (the callables were 1790 in the row and 1791 in the editor).
  2. `description-rules-447` D5 (three rows): the docstrings of this piece named `RFC-063` (R2) and held `a--b` as an example (R4).
  3. `variable-page-425` V-3: the two defvars whose docstring held a backslash escape (`markdown-datatable-filter`, `markdown-datatable-scanned`) are held by the environment under another text than their literal.
  4. `special-forms-428` S-8: the page of `form` is a record, and the record held the doc of the mode as piece 1 wrote it.

  The other 24 are in fifteen files; four of the files were run alone on both trees (`e2-red-on-main.log`): `special-forms-428-real` (2 rows), `definition-source-426-real` (1), `helpful-rich-help` (1: `help-source-location is nil for a TS primitive`), `markdown-module-boundaries` (2: AC11.1 pins a count of 131 where main already holds 271; AC11.2 wants seven modules where the aggregator loads `datatable` too) — the SAME rows red on the branch and on the tree of main. The rest wait for the baseline (the compare by name of e2).
- **The fix** (commits `2eadb716`, `39e69811`): the references to the design stand in `;;` comments and no more in a docstring; no backslash and no double hyphen in a docstring; the doc of the mode says "the backslash clears the filter"; the two inventories hold the new name (the callables are the 1791); the record of S-8 holds the doc of the mode. After the fix, eighteen files alone (`e2-docstrings.log`): the rows of the piece 31 pass, those of #851 49, of #826 55, the two inventories 23 and 25, `variable-page-425` 32, `description-rules-447` 15, `special-forms-428` 19, `chore44-baseline-inventory` 7, `editor-api-registry` 12, the two files of the manual 6 and 6, `major-mode-docs` 3, `minibuffer-input` 7 — all exit 0; the four files that are red on main stay red by the same rows. The three typechecks exit 0 (`typecheck-*-e2-docstrings.log`).
- **The slips of the tab** (each cost a chain):
  - The fix of round 1 exported one function; after it the two inventory files I had edited BEFORE the fix were not run again (the neighbouring files of the minibuffer were). The grader had passed; only the suite could see it.
  - The docstrings of the piece were written in the manner of the comments of piece 1 (an RFC, an issue, an example with two hyphens) and three files that read every docstring were not run before the first chain.
  - The frozen inventory of the markdown functions (`.chore44-baseline/markdown-fns.txt`) was regenerated only when the round-1 grader named the file it had not seen run (F-5); it was red before.

## After round 1 — the second chain of the end (e2), on the fixed head (2026-12-24, 20:46 to 21:30)

- **The head:** `3bf34c53` (the fix of what the first chain found: `2eadb716`, `39e69811`; then the record). The baseline `b2` had the lock before it (33 min 16 s) and was written: **23 fail of 10,269 rows**.
- **The steps** (`GRADE/852/landing/e2-chain.log.part`): the walk 20:46:00 to 20:51:07 (exit 0); the sweep 20:51:07 to 20:57:33 (exit 0); the suite 20:57:33 to 21:29:21 (exit 1: the suite has failures, as main's has); the three typechecks exit 0 (21:29:26, 21:29:44, 21:30:13); the compare by name exit 1 (four NEW; each read alone below).
- **The walk:** the control GREEN (the rows of the piece 31 pass in 9.5 s, those of #851 49 pass in 19 s); **23 of 23 killed** (`GRADE/852/logs/mutations-e2/`).
- **The sweep:** 67 passed, 1 failed in 386 s — `eval-47-tabs-viewport-misc.yaml`, the same step as in e1.
- **The suite:** 10,268 pass, 10 skip, **21 fail**, 10,300 rows in 1,907 s.
- **The compare by name** (`e2-compare.log`): **17 as on main, 4 NEW, 6 gone.** None of the eight regressions of e1 is red any more. The four NEW name no row of the piece.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not make is written `none`, with its reason in a clause.

### The head that lands

The chain e2 read `3bf34c53` on `issue-852`, on main `b7bafeb7`. Main did not move under the piece (`git fetch origin main` at 21:42: `origin/main` is `b7bafeb7`): no rebase. The head that lands differs from the head the chain read by commits of the spec and the record alone (`feaa5b0d` C-1 says five rows; `7659627b` the census read again; this commit). Measured in an editor at the head: the module of the datatable enters M-x with **8 commands** (the 6 of piece 1 and the 2 of the filter); the callables of the editor are **1791** (the row of `tlisp-repl-393` and S-4 of `command-docstrings-429`, green in `GRADE/852/logs/e2-docstrings.log`). The three typechecks exit 0 at the head the chain read (`GRADE/852/landing/e2-typecheck-*.log`) and at `39e69811` before it (`typecheck-*-e2-docstrings.log`).

### The rounds

Round 1 only: 9/10 at the bar (its section above: the tokens, the verdict). No second round: a 9 stops the loop.

### The mutation walk (`GRADE/852/mutants-list.ts`; the logs under `GRADE/852/logs/mutations-<name>/`)

| Walk | Head | Read |
|---|---|---|
| w1 | `0aaf1fc5` | the control green; 23 of 24 killed; **C1 survived** |
| e1 (inside the first chain) | `0aaf1fc5` | VOID: the control red (a real-client row of #851, green alone on both trees) |
| e2 (inside the second chain) | `3bf34c53` | the control green; **23 of 23 killed** |

- **C1 is out of the list, measured equivalent.** The gate on an empty last term in `markdown-datatable-filter-candidates` has no effect a row can see: the flex matcher answers no span for an empty pattern (`GRADE/852/build/probe-c1.test.ts`: `(string-flex-spans "" tag t)` is nil for `todo`, `next`, `tmax` and `well-being`; the table answers none for `""`, `tmax|`, `tmax ` and `tmax -`). Under C1 the rows of the piece stayed 31 pass (`mutations-w1/mutation-C1-1.log`). The gate stays in the module as piece 1 kept B9 of its list.
- The mutants are of what this piece adds: the grammar and the matcher (R1 to R7), the doors and the view (D1 to D10), the completion (C2 to C5), the keys (K1 to K3). What piece 1 graded is not made again here.

### The sweep (once by chain)

| Chain | Head | Read |
|---|---|---|
| e1 | `0aaf1fc5` | 67 passed, 1 failed in 396 s: `eval-47-tabs-viewport-misc.yaml` |
| e2 | `3bf34c53` | 67 passed, 1 failed in 386 s: the same playbook |

The one failure is `eval-47-tabs-viewport-misc.yaml` at its step "when run inside the tmax repo the github remote resolves" (`"has-remote"` not found). Run ALONE on both trees with the three private settings typed (`GRADE/852/logs/e2e-eval47-alone-branch.log`, `e2e-eval47-alone-main.log`): the same step fails on the branch and on the tree of main `b7bafeb7` (0 passed, 1 failed each). The record of #851 names it red on main `7e3f8379`. Its cause was not looked for here: no file of the piece is near a remote of git. The playbook of the piece passes in each sweep, with those of #851 and #826.

### The full unit suite (once by chain)

| Chain | Head | Ran | Fail | By name (the baseline of `b7bafeb7`) |
|---|---|---|---|---|
| e1 | `0aaf1fc5` | 10,300 rows in 2,054 s | 32 | 20 as on main, **12 NEW**, 3 gone (`e1-compare-2.log`) |
| e2 | `3bf34c53` | 10,300 rows in 1,907 s | 21 | 17 as on main, **4 NEW**, 6 gone (`e2-compare.log`) |

- **The 12 NEW of e1.** Eight are regressions of the piece, every one from its fix of round 1 or from a docstring it wrote — found by reading the 32 by name before any baseline stood, each seen red ALONE on the branch (`e1-suspects-branch.log`), and fixed (`2eadb716`, `39e69811`): `description-rules-447` D5 (three rows), `variable-page-425` V-3, `special-forms-428` S-8, `command-docstrings-429` S-3 and S-4, `tlisp-repl-393` (the count). The other four are real-client rows of other pieces, red under the load of the suite: `hscroll-497-client` (`tab-g$`, `tab-zl`, `wrap-after-scroll`) and `repl-history-client-839` (C-5). They are green in the suite of e2; the file of #497 ran green alone on both trees afterwards (`e2-new-alone-branch.log`, `e2-new-alone-main.log`: 24 pass each).
- **The 4 NEW of e2.** None names a row of the piece. The compare ran each alone on the tree of main: 0 red. Alone on the branch and on the tree of main (`e2-new-alone-branch.log`, `e2-new-alone-main.log`): `read-only-operators` 85 pass, 0 fail on both; `hscroll-497-client` 24 pass, 0 fail on both; `server-observability` 5 pass, 0 fail on both; `completion-at-point-client-807` — the NEW row of the suite ("the pause is the delay: 100 ms, 200 ms and 300 ms") is green alone on the branch, and the file was red alone ONCE on the branch by ANOTHER row, its budget row ("a key with the popup open adds less than 20 ms … at 500 rows": "timed out waiting for the popup open", 17.4 s), with the load average read at 21:32 as 5, 17 and 20 (the one and five minute averages: it was falling). That file was then run five times more on the branch and six times on the tree of main, interleaved (`e2-807-alone-branch-2` to `-6`, `e2-807-alone-main-1` to `-6`): 13 pass, 0 fail each time; the load average read 4 to 6 at 21:42. The budget row is green in the suite of main (it is in no baseline). The piece touches two files under `src`: the module of the datatable and the module of the minibuffer (one function added); neither is of the completion at point. This is what was measured; it is not a proof that the four are rows of load.
- **The 3 gone of e1 and the 6 of e2** are rows red in the suite of main and green in the suite of the branch: `#497 tab-ts4-zs`, `#807 piece 2` ("a stale M-/ …"), `#811 piece 1b C-6`, `#426` ("on the page of a function of TypeScript …"), `#807` ("a popup belongs to the frame …", "in two panes …").
- The load of the machine: 26 to 28 on 8 cores at 19:29 and 19:32, while the suite of e1 ran (`uptime`); 5 at 21:32, after the suite of e2. The load was not read during e2; its cause was not read at any time.

### The baselines of main

`b7bafeb7`: made by this tab on a clone of main it made (`main-b7bafeb7-git`, a clone with alternates at that sha, `node_modules` linked). **b1**: ended by the limit of a suite in the runner (40 minutes) — `nothing is written` (`GRADE/852/landing/b1-baseline.log`). **b2**: 23 fail of 10,269 rows in 33 min 16 s under the lock (a week-day evening; the load of the machine was not read during it) — the baseline both compares name (`b2-baseline.log`; `tmax-lead-captures/baselines/b7bafeb7….json`).

### The rows seen red on the previous commit (C-15)

- **The rows of the piece on the SOURCE of main** (before round 1; the module of main swapped into the worktree, the runs made, the module of the branch put back): `markdown-datatable-852.test.ts` 1 pass, 29 fail (`red-on-main-852.log`) — the green one is the guard of the view with no filter; the playbook red at its first read of the prompt (`red-on-main-playbook.log`).
- **The rows of the piece on the TREE of main** (after the fix; the file copied into the clone of main): **1 pass, 30 fail** of 31 (`red-on-main-final.log`); the green one is the same guard. The playbook in the clone: 0 passed, 1 failed (`e2e-playbook-on-main-tree.log`).
- **The rows the piece rewrote, on the tree of main** (`red-on-main-rewritten.log`): of #851, the keymap row, the help-page row and the row of the manual are red (46 pass, 3 fail); **the take-over row's bound and the candidates row are GREEN there** — they are rows of piece 1 that this piece adapts (they assert that keys other than `/` change nothing), not rows that prove it. `command-docstrings-429` S-3 and S-4, `tlisp-repl-393` (the count) and `special-forms-428` S-8 are red.
- `none` for the two playbooks of #851 and #826 in the sweep of a tree of main: they are not changed by the piece.

### The file of the user (the measure of the piece)

`~/Documents/md-journal/tmax-task.md` was read and COPIED; the file of the user was never written. M-1: 6 tags, none with a hyphen; 44 tasks under the default list. M-3: the view in an editor of the process on a copy of 17:04 (284 lines), 44 rows; seven match strings keep exactly what an independent reader of the grammar keeps, the first line naming the kept and the whole each time. The copy is of the source as it stood at 05:41.

### What the piece does not make

- A second round: `none` (a 9 stops the loop).
- A coach: `none` (the coach runs in a round below the bar).
- A terminal in a pseudo-terminal driven for this piece: `none`. The keys `/` and `\` are pressed by `handleKey` in the rows of the unit file, and through the client door of the harness of tmax-use in the playbook (`frame.keys('/')`, `frame.keys('\\')`, the characters a terminal sends); the page of the prompt is read from the capture of the daemon.
- A real client on the copy of the file of the user: `none` (M-3 drives an editor of the process).

### The content check

`bun scripts/git-hooks/check-content.ts --from origin/main --to HEAD`: exit 0 at `7659627b` (`GRADE/852/logs/content-check-7659627b.log`), and run again at the head of the push, just before it.

### The slips of the tab in the chain of the end (none reached main)

- The fix of round 1 exported one function and the inventories were not re-run; the docstrings broke three files that read every description (the section "After round 1"). The first full suite found them.
- The first baseline was ended by the limit of the runner: a second take of 33 minutes made it. The load of the machine was not read during the first.
- **The clone of main lost four tracked files for a minute.** To see the rewritten rows red on the tree of main, the four files of the branch were copied over their names in the clone and, after the run, removed by their exact paths — but those four files are tracked on main: the clone then showed them deleted. The clone is this tab's own (made for the baseline); its status was read (` D` four files, two untracked entries), and the four were put back by `git checkout -- <the four paths>`, which touches no untracked file: the clone is at `b7bafeb7` again, with no tracked file differing from main. The baseline had been measured before, on the whole clone.
- zsh dropped a search over folders whose pattern matched nothing (`no matches found`): the search was made again with `find`.
