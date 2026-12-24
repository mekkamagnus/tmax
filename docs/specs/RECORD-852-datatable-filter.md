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
- **The baseline b1 was ended by the runner's limit** (40 minutes, the limit of a suite in `scripts/run-bounded.ts`; the load average of the machine was 26 on 8 cores, another tab's suite beside): `make exit 1 … the suite was ended by the limit of the runner (exit 124): nothing is written`. So the compare of e1 read nothing (`no baseline for b7bafeb7…: nothing is compared`, exit 2). The baseline is made again as `b2` (queued 19:36).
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
