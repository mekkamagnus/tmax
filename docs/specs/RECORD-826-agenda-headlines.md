# RECORD-826 — the record of the run of the agenda of the headlines that carry a state tag (#826)

The history of the rounds of `SPEC-826-agenda-headlines.md`. A section is added after each
round, and a line by finding in the table; nothing that is written is reworded, but for the Status
of a finding, which each round brings up to date. A correction is a new line that says what it
corrects. This file is never read whole in a round: a round reads the spec, the section of the
round before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| | | | | | |

## Measured before round 1

What was measured to write the spec, on main `88d4d03b` (the branch `issue-826` starts there). The
scripts are `GRADE/826/` (not committed); every run went through `scripts/run-bounded.ts` with a
private socket, temp folder and HOME typed in front of it. The machine was shared all evening: the
lock was held by other tabs (the baseline of `main` for the tab of #805 from 20:04, then its round
2 from 20:28), and the load was between 12 and 60.

- **M-1 — the primitives that stand for a folder and a file.** `rg -n 'api.set\("' src/editor/api/file-ops.ts` answers 18 primitives; the editor has `read-dir`, `read-file-content`, `file-canonical-path`, `file-exists-p`, `file-stat`. `directory-files` and `getenv` are of the standalone profile alone (`registerIOPrimitives` is called from `src/tlisp/profiles/standalone.ts` only): both answer nothing in an editor (`GRADE/826/probe-1a.test.ts`, 19:28). So the walk of a folder is written in T-Lisp on `read-dir`, and nothing of TypeScript was added. In the same probe: `string-replace` takes (source, search, replacement), `string-join` (separator, list), `stable-sort` (predicate, list); `file-canonical-path` answers the empty string for a path that is not there; `(string= nil "")` throws.
- **M-2 — the red of the rows on the source of main (C-17).** The file of rows on the head `88d4d03b`, the module not there (`logs/red-before-the-module/`, 19:35): 0 pass, 37 fail. By the error before each line of failure: 34 rows by `Undefined symbol` (`markdown-agenda-scan-text` 14, `markdown-agenda-folders-set` 16, `markdown-agenda-scan-folders` 3, `markdown-agenda-state-tags-set` 1); 1 by `ENOENT` on the file of the module (the row that reads its source); 1 by the sentence of the manual (`toContain`); and the hook `afterAll` of the file, unnamed, by the refusal of its own cleanup to remove the folder of the fixture, whose path was not canonical yet. That refusal is a fault of the file of rows, not of the code: corrected before the first green (the folder is made canonical where it is made); the folder that run left was read and removed by its exact literal name.
- **M-3 — the journal of the user, as it is today.** Read only (`ls`, `find`, `rg`; then `GRADE/826/measure-1.test.ts`): 34 files `.md` under `~/Documents/md-journal` (70 files with the folder `.git`), 4694 bytes, 232 characters of newline (266 lines by the split of each file), 66 lines shaped like a heading. No state tag is in it today (`rg -n -i '#(todo|next|doing|completed|cancelled|done)\b'` answers nothing): the agenda of the journal holds 0 tasks.
- **M-4 — the cost of the journal of the user (C-16).** `GRADE/826/measure-1.test.ts` (`logs/measure-2/`, 20:36 to 20:43; load 28 to 37; the lock held by the tab of #805). Two clocks: the time of the processor of the process (`process.cpuUsage`) and the time of the wall; under that load the wall says more of the other tab, so the processor is the number. `markdown-agenda-scan-folders` on the journal: processor 26.7 ms (least 17.7), wall 98.8 ms, median of 21. `markdown-agenda` (the whole view drawn): processor 23.8 ms (least 16.9), wall 89.8 ms.
- **M-5 — the growth with greater sets.** The same run. Three sets made under the private temp folder (each note of 100 headings, one in two with `#todo #tmax`, ten folders under the root):

  | set | tasks | scan: processor | the view: processor |
  |---|---|---|---|
  | 5 files x 100 headings | 250 | 132.5 ms | 166.7 ms |
  | 20 files x 100 headings | 1000 | 449.4 ms | 677.2 ms |
  | 100 files x 100 headings | 5000 | 2288.4 ms | 6318.0 ms |

  The scan grows about linearly (5.1 times for 5 times the tasks); the view grows more than
  linearly (9.3 times for 5): each row is added with a copy of the whole map of the rows
  (`hashmap-set` answers a new map) and of the whole list of the lines (`cons` copies its tail).
- **M-6 — a line by its kind.** The same run: `markdown-agenda-scan-text` on 2000 lines of one kind. A line of text: 45.7 ms of the processor (0.023 ms a line). A heading without a tag: 316.8 ms (0.158 ms a line). A heading with a state tag and another tag: 504.9 ms (0.253 ms a line).
- **M-7 — the keys of the view (C-10).** The same run, on the view of 1000 tasks, the cursor on the first row: `j` 3.2 ms of the processor; `Enter` (it opens the file of the task) 11.9 ms; `g` (the whole view built again) 724.0 ms. The rows are built by a build of the view: a key reads no file.
- **M-8 — two shortcuts of the scanner, and a first measure that told nothing.** A first measure of the time of the wall (`GRADE/826/probe-5b.test.ts`, 20:30, load 48): scan 539 / 1876 / 8885 ms and view 677 / 2696 / 21943 ms on the three sets, before two shortcuts were written (a line is searched only when its first character after three blanks is a hash, a backtick or a tilde; a name is searched for tags only when it holds a hash); after them, at 20:33 under the same load: scan 645 / 2213 / 9519 ms, view 840 / 3018 / 17536 ms. The two runs do not tell the shortcuts apart: under a load of 48 the noise of the wall is larger than their effect. They stand on their plain sense (M-6: a line of text costs a seventh of a heading without a tag) and not on a measure of before and after. A wrong order of the arguments of `string-contains-p` in the second shortcut was caught by the rows (36 pass, 1 fail, `logs/green-11/`) and not by the measure: a measure is no proof of a code.
- **M-9 — a literal of T-Lisp is not a copy of a text.** `GRADE/826/probe-4a.test.ts`, 20:01: a text with the two characters backslash and `n` written into a literal as `\\n` comes back with a NEWLINE. The row of parity first sent the files through a literal and read one line too many from a heading of `docs/learnings.md`; the row now reads each file with `read-file-content`, as the editor does.
- **M-10 — the real client (C-13).** `GRADE/826/e2e.sh` runs `tmax-use/tests/agenda-826.tmax-use.ts` through the runner of tmax-use, a daemon of the run on a private socket. The first run (`logs/e2e-e1/`): red by the row itself — it pressed `j` from the first task, which stood on the title of the group `Next`, and `Enter` said `No task on this line`; the view was right. The row presses `j` then `k` and opens the first task (`logs/e2e-e2/`, 20:24): 1 passed in 6.65 s.
- **M-11 — what turned red, and what was red on main.** `logs/main-neighbors/` (19:32, the source of main): `markdown-module-boundaries` 3 pass, 2 fail (the count 153 for 131; `src` among the requires). `logs/neighbors-1/` (20:14, the change without its inventories): `command-docstrings-429` 20 pass, 2 fail; `tlisp-repl-393` 24 pass, 1 fail; `chore44-baseline-inventory` 6 pass, 1 fail; `manual-mode-keys-470` 3 pass, 3 fail (the keymap `agenda` classed nowhere; the table of the keys of the view read inside the chapter Markdown, which is the span of the mode `markdown`); `markdown-module-boundaries` 3 pass, 2 fail. The four were written: the eight names in the inventories (the callables 1683 to 1691, the commands 274 to 278), the keymap in the table, and the section of the agenda moved into a chapter of its own (`GRADE/826/move-agenda-chapter.ts`). After: `logs/neighbors-2/` and `logs/neighbors-3/`: all green save `markdown-module-boundaries`, as on main. `logs/neighbors-4/` (20:50, the head before the commit): twenty files alone, each green.
- **M-12 — the shape of the module.** `GRADE/826/depth2.ts` reads the depth of every form of a file of T-Lisp: the module ends at depth 0 and its 39 `defun` open at depth 1. The first versions did not: closes stood one off in more than one form (the export closed the module; a `while` was not closed; three forms closed one too many), and each was found by the counter and by the error of the loader (`Unexpected closing parenthesis`, `Undefined symbol: agenda-view`). A string that ends in `)` (`" tasks)"`) turned every count by eye wrong twice.

## The rebase before round 1 — 2026-12-21

- **Main had moved** from `88d4d03b` to `f5c1a5f5`: the piece 3 of #690 (`src/tlisp/core/commands/buffers.tlisp`, `completion.tlisp`, the manual and its two `.info`, the two inventories of the callables and its spec and record). `git rebase origin/main` at 20:57.
- **Two conflicts.** `docs/tmax/tmax.info`: rebuilt from the merged source (the source, `tmax.texinfo`, merged by itself). `test/unit/tlisp-repl-393.test.ts`: the count of the callables, the side of main (`1684`, the one of the piece 3) against the one of the piece (`1691`); resolved to `1692` by `GRADE/826/resolve-rebase-1.ts`, which found the block once. `test/unit/command-docstrings-429.test.ts` merged by itself, and its three numbers were written again by a script for the rebased head (the callables 1692: the 1684 of main and the eight of the piece; the commands 278).
- **The head after the rebase:** `60cf332e` "docs(specs): SPEC-826 and RECORD-826 …" and `9888198d` "feat(agenda): #826 — M-x markdown-agenda shows the headlines that carry a state tag …", reworded at 21:02 to `f51d91aa` (its message named the callables 1683 to 1691, the numbers of before the rebase; the tree is that of `9888198d`).
- **On `9888198d`** (`logs/rebased-f5c1a5f5-1/`, 20:59, a load of 11 to 27): the file of the piece 37 pass; `command-docstrings-429` 22 pass; `tlisp-repl-393` 25 pass; `chore44-baseline-inventory` 7 pass; `manual-keys-470` 6 pass; `manual-mode-keys-470` 6 pass; `narrow-by-a-level-690` 13 pass; `markdown-module-boundaries` 3 pass, 2 fail (as on main). The e2e (`logs/e2e-e4/`, 21:00): 1 passed in 2.99 s. The three typechecks: exit 0. `git diff --numstat origin/main..HEAD`: twelve files, those of the census.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines.

- **C-17 (red seen first):** MET. M-2.
