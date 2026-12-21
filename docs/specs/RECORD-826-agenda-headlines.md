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
| F-1 | 1 | C-1 | MAJOR | `agenda-text-of` read the character before a tag with `string-char-at`, which counts characters, where the spans count the units of UTF-16: a tag right after an emoji gave half the emoji for the text (`agenda.tlisp:147`) | fixed after round 1 |
| F-2 | 1 | C-8 | MAJOR | A path of the set that is a file was shown `(0 tasks)` with the line "No task…": a nil of `read-dir` was read as the empty list of a folder (`agenda.tlisp:279-281`) | fixed after round 1 |
| F-3 | 1 | C-4 | MINOR | The marks that close a heading were searched with `[ \t]+` where the scanner of the buffer reads `\s+`; and every carriage return of a line was taken out, not the one at its end (`agenda.tlisp:95`, `:202`) | fixed after round 1 |
| F-4 | 1 | C-14 | MINOR | A second blank line stood before `@section The Subtrees` in the manual (`tmax.texinfo:4738`) | fixed after round 1 |
| F-5 | 1 (the coach, MEMBER-1) | C-8 | MINOR | A file that is there and cannot be read, or that is not UTF-8, answers nil and its tasks are missing without a word | fixed after round 1 |
| F-6 | 1 (the coach, MEMBER-2) | C-8 | MINOR | A folder under the one of the set whose listing fails is passed over, and the count of the root is said as if it were read | fixed after round 1 |
| F-7 | 1 (the tab) | C-6 | MAJOR | A file written with the line endings of Windows gave NO heading: `string-contains-p` was asked with its two arguments in the wrong order, so the carriage return was never taken out | fixed after round 1 |
| F-8 | 1 (the tab) | C-4 | MAJOR | A heading made of its marks alone (`#`, `## `) turned the scan without end (`while loop exceeded maximum iterations`): `agenda-squeeze` asked `string-contains-p` with its arguments in the wrong order too | fixed after round 1 |
| F-9 | 1 (the tab) | C-1 | MINOR | The blanks left where tags stood were never made one blank: the same call of `agenda-squeeze` | fixed after round 1 |
| F-10 | 2 | C-11 | MAJOR | A scanned file that holds no task on the disk, open with changes not saved, was never named: the view asked for the unsaved among the files that have a task alone (`agenda.tlisp:449`, `:353-362`) | fixed after round 2 |
| F-11 | 2 | C-1 | MINOR | `agenda-squeeze` made one blank of every run of two blanks of the text: the blanks of the heading itself were made one too (`agenda.tlisp:164-165`) | fixed after round 2 |
| F-12 | 2 (the coach, MEMBER-1) | C-8 | MINOR | The path of a file was cut at EVERY place where the path of the folder stands in it (`string-replace` is split and join): a file under a folder that holds the path of the set a second time was named short (`agenda.tlisp:397`, `:426`) | fixed after round 2 |
| F-13 | 2 (the coach, MEMBER-2) | C-1 | MINOR | A tab left where a tag stood was not read as a blank: `## a<TAB>#todo<TAB><TAB>b` kept its three tabs (`agenda.tlisp:150`) | fixed after round 2 |
| F-14 | 3 | none (a docstring of a helper) | MINOR | The docstring of `agenda-scan-folders` said each folder is answered as (its path, its tasks); four things are answered since round 2 (`agenda.tlisp:349`) | fixed after round 3 |
| F-15 | 3 | none (a row of C-14 that is right) | MINOR | The row of the manual held two constants alike, `sentence` and `sentenceBuilt` (`markdown-agenda-826.test.ts:823-824`) | fixed after round 3 |
| F-16 | 4 | C-9 | MAJOR | `Enter` handed `find-file-open` the canonical path of the walk, and a file open under another spelling (the daily note, by its relative path under the journal by default) got a second buffer (`agenda.tlisp:573`) | fixed after round 4 |
| F-17 | 4 | none (the line M-x shows) | MINOR | The docstring of `markdown-agenda` and the comment of the file did not say that the agenda follows the journal of the editor until its folders are set | fixed after round 4 |
| F-18 | 4 | none (the manual) | MINOR | The two examples of the manual typed `~/Documents/md-journal`, the literal path of the option (a) of Q-1, and its `.info` with them | fixed after round 4 |
| F-19 | 4 | none (a line of the record) | MINOR | M-17 gave the suite of e1 as 9683 pass, 10 skip, 16 fail, of 9710: its log also holds `1 todo` | fixed after round 4 |
| F-20 | 4 (the tab) | C-11 | MAJOR | The line of what is not saved showed each buffer in turn and asked `buffer-modified-p`, the ONE flag of the editor: every scanned buffer was named, or none, by the flag of the buffer the user stood in (`agenda-unsaved-among`) | fixed after round 4 |
| F-21 | 4 (the tab) | C-11 | MINOR | The last lines of a row of round 1 made the line go away by a flag set in the buffer of the agenda, not in the buffer that was not saved (`markdown-agenda-826.test.ts`) | fixed after round 4 |
| F-22 | 5 | C-7 | MINOR | `markdown-agenda-state-tags-set` took a name that no tag can spell (a blank, a dot, a letter outside ASCII): from then no heading was ever a task (`agenda.tlisp:72`) | fixed after round 5, no row |
| F-23 | 5 | C-9 | MINOR | The criterion named three spellings; the rows built the view with the relative one alone: no row opened the file by `~` or through a link and pressed `Enter` | fixed after round 5 |
| F-24 | 5 | none (a sentence of a docstring) | MINOR | The docstring of `agenda-folders-of` said that an empty set reads nothing, and no row built the view with the set empty | fixed after round 5 |
| F-25 | 5 | none (a line of the spec) | MINOR | The census of the spec said 52 rows where the file held 53: the edit of the tab after round 4 did not match the line | fixed after round 5, no row |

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

- **M-13 — the facts behind the findings of round 1** (`GRADE/826/probe-6a` to `probe-8g`, from 21:33; the tab read them while the coach read the tree, and after). (a) `length` and `substring` count the units of UTF-16; `string-char-at` counts characters (6a). (b) The pattern of the tags written with a look-behind, `(?<![A-Za-z0-9_-])#[A-Za-z0-9_-]+`, answers spans that are the tags alone, on a name that begins with an emoji (6a). (c) A backslash is made without a literal by `(make-string 1 92)`; a literal with two backslashes gives one backslash and a literal `\r` a carriage return (6a, 6c). (d) `read-dir` answers nil on a folder without the right to list it and on a path that is a file; `file-canonical-path` answers the empty string for the folder without the right, on this machine (6a). (e) A file of CRLF opened in a buffer keeps its carriage return (the line has 13 units for 12 characters) and the index of the buffer reads no heading of it: 0 (6a). (f) `string-contains-p` takes (needle, text): asked with (text, needle) it answered false for a carriage return that was there, the code of the last character being 13 (6d). (g) The line `#` and a tab turned the scan without end, and the error named no line of the module (7a, 7b). (h) `let` binds its bindings in parallel: `(let ((name …) (path (concat dir "/" name))) …)` answered `Undefined symbol: name`; `let*` binds in order (the first text of the walk rewritten, `logs/green-14/`, 23 fail). (i) A semicolon inside a string is a character of the string (8d). (j) The first text of the walk after the fix was balanced and misnested: the `out` of its loop closed the `if`, and the walk answered its accumulator (`logs/green-13/`, 19 fail; probes 8b and 8f).
- **M-14 — the rows of the fix are SEEN red on the module before it (C-17, the rows of round 1).** Two runs. (1) The five rows written first, on the head `d2a61065` before any fix (`logs/red-round-1-rows/`, 21:34): 42 rows, 37 pass, 5 fail — the character outside the BMP, the file of CRLF (text and disk), the lines that catch the rule of a heading (red by an error of the scanner, the fault of F-8), and what cannot be read. (2) The seven rows of the fix, with the module of the commit `d2a61065` swapped in from git and put back (`GRADE/826/red-on-head.sh`, `logs/red-on-head/`, 21:43; the module of the worktree compared equal after): 44 rows, 37 pass, 7 fail. The thirty-seven rows of before pass on both.
- **M-15 — the facts behind the findings of round 2** (`GRADE/826/probe-9a` to `probe-9g`, from 22:19). (a) `concat` with the empty string among its arguments adds nothing (`"a" "" " b"` gives `a b`), and `substring` with two equal bounds gives the empty string (9c, 9e). (b) The first rule of the blank asked that the blank before a tag was still KEPT in the text (`>= (- start 1) last`): two tags in a row with one blank between them (`a #todo #t b`) gave `a  b`, for the blank before the second tag was the one the first took. The rule that stands looks for the blank before the tag in the NAME as it is written; each tag takes the blank that follows it (9a, 9d, 9e). (c) A row of the file that is not saved forgot to set the folders of the set in ITS editor: it read the view of the default folder and was red for nothing (`logs/green-19/`, `green-21/`); and its pattern had a blank where the line has a comma (`Not saved,`). (d) In an editor of the process a file without a task, open with changes not saved, is named once the walk hands its files (`probe-9f`, `9g`): the fix was right at its first text.
- **M-16 — the rows of the fix of round 2 are SEEN red on the module before it.** `GRADE/826/red-on-head.sh round-2` (`logs/red-on-head-round-2/`, 22:22: the module of the commit `fed310fc` swapped in from git and put back, compared equal): 46 rows, 43 pass, 3 fail — the blanks by seven shapes, the file without a task not saved, and the path that holds the path of the folder a second time.

## The rebase before round 1 — 2026-12-21

- **Main had moved** from `88d4d03b` to `f5c1a5f5`: the piece 3 of #690 (`src/tlisp/core/commands/buffers.tlisp`, `completion.tlisp`, the manual and its two `.info`, the two inventories of the callables and its spec and record). `git rebase origin/main` at 20:57.
- **Two conflicts.** `docs/tmax/tmax.info`: rebuilt from the merged source (the source, `tmax.texinfo`, merged by itself). `test/unit/tlisp-repl-393.test.ts`: the count of the callables, the side of main (`1684`, the one of the piece 3) against the one of the piece (`1691`); resolved to `1692` by `GRADE/826/resolve-rebase-1.ts`, which found the block once. `test/unit/command-docstrings-429.test.ts` merged by itself, and its three numbers were written again by a script for the rebased head (the callables 1692: the 1684 of main and the eight of the piece; the commands 278).
- **The head after the rebase:** `60cf332e` "docs(specs): SPEC-826 and RECORD-826 …" and `9888198d` "feat(agenda): #826 — M-x markdown-agenda shows the headlines that carry a state tag …", reworded at 21:02 to `f51d91aa` (its message named the callables 1683 to 1691, the numbers of before the rebase; the tree is that of `9888198d`).
- **On `9888198d`** (`logs/rebased-f5c1a5f5-1/`, 20:59, a load of 11 to 27): the file of the piece 37 pass; `command-docstrings-429` 22 pass; `tlisp-repl-393` 25 pass; `chore44-baseline-inventory` 7 pass; `manual-keys-470` 6 pass; `manual-mode-keys-470` 6 pass; `narrow-by-a-level-690` 13 pass; `markdown-module-boundaries` 3 pass, 2 fail (as on main). The e2e (`logs/e2e-e4/`, 21:00): 1 passed in 2.99 s. The three typechecks: exit 0. `git diff --numstat origin/main..HEAD`: twelve files, those of the census.
- **A run by mistake (21:05, MY SLIP).** The runner of the kit (`GRADE/826/kit/one.ts`) was started with a `--` between the name of its log and its files. It takes no `--`: it took `--` for a file and ran `bun test --` over the WHOLE tree, with a private socket, temp folder and HOME, for 606 s, until its bound of ten minutes ended it (exit 124), and WITHOUT the lock of the machine. Its failures were those of a whole suite under a bound; they were read by nobody as a verdict. The log is kept apart (`GRADE/826/kit/logs/slip-1-bun-test-all.log`), the process table was read after it (nothing left) and the tree was unchanged. The evidence of round 1 was made again without the `--` (`round-1-rows.log`, 21:17: 9 files, 8 green and `markdown-module-boundaries` as on main).

## Round 1 — 2026-12-21

- **Head:** `d2a61065`, "docs(specs): RECORD-826 — the rebase before round 1 on main f5c1a5f5: …". **Grader:** glm-5.4[1m] (a separate headless read-only session; started 21:18:45, ended 21:25:56).
- **Verdict:** C-1 and C-8 NOT MET; C-4 and C-14 MET with a finding MINOR each; C-2, C-3, C-5, C-6, C-7, C-9, C-10, C-11, C-12, C-13 and C-15 MET; C-16, C-17 and C-18 DEFERRED. Four findings: two MAJOR, two MINOR. `GRADE: 7/10`. No line of the record is wrong against its own logs. The whole answer is `GRADE/826/kit/round-1/grade.md` (50 lines; the first two are lines of the harness, not of the verdict).
- **Coach:** glm-5.4[1m], 21:27:11 to 21:31:38, BEFORE any fix. Its whole answer is `GRADE/826/kit/round-1/COACH.md` (six lines):
  - F-1 | C-1 | MAJOR | agenda.tlisp:147 | CLASS: a position of a span read by a counter of another unit | DOOR: `agenda-text-of` — the character before the hash is read in the unit of the spans, never by `string-char-at`.
  - F-2 | C-8 | MAJOR | agenda.tlisp:280 | CLASS: a failed read taken for an empty answer | DOOR: `agenda-markdown-files` with `agenda-scan-folder` — nil and the empty list are two answers.
  - F-3 | C-4 | MINOR | agenda.tlisp:95 | CLASS: the rule of a heading written twice and not to the letter | DOOR: `agenda-without-closing-marks` and the line 202 of `markdown-agenda-scan-text`.
  - F-4 | C-14 | MINOR | tmax.texinfo:4738 | CLASS: a line of the change outside the piece | DOOR: the diff of the manual, read by its hunks.
  - MEMBER-1 | C-8 | MINOR | agenda.tlisp:286 | CLASS: a failed read taken for an empty answer — a file that answers nil from `read-file-content`.
  - MEMBER-2 | C-8 | MINOR | agenda.tlisp:260 | CLASS: a failed read taken for an empty answer — a folder under the set whose listing fails.
- **Classes:** four. (1) A position read by a counter of another unit (F-1). (2) A failed read taken for an empty answer (F-2, F-5, F-6). (3) The rule of a heading written twice and not to the letter (F-3). (4) A line outside the piece (F-4). Three members the grader did not name, found by the tab with probes while the coach read (M-13): the arguments of `string-contains-p` in the wrong order at two places (F-7: a file of CRLF invisible; F-9), and an empty text that turned a loop without end (F-8).
- **Fix after round 1, by class.** The spec first, in a commit of its own (`15814e5e` "docs(specs): SPEC-826 — the criteria say what round 1 asked …"): C-1, C-4, C-6 and C-8 say now what the piece holds. The code (`b6582088` "fix(agenda): #826, round 1 — the fix by class …"). (1) The pattern of the tags with a look-behind: every span is the tag; the text and the tags are cut with `substring` alone. (2) A nil of `read-dir` is a folder that cannot be read: the folder of the set says `(cannot read)`; a folder under the set and a file that answers nil are named beside the count (`not read: …`); the walk is three small functions. (3) The search for the closing marks is the pattern of the scanner of the buffer, a backslash made by `(make-string 1 92)`; only the carriage return at the end of a line is taken out. (4) The blank line is gone; the manual says what is named when a file cannot be read, and its `.info` is built again. The three of the tab: every `string-contains-p` of the module is (needle, text); `agenda-squeeze` ends on an empty text. The rows: seven new, seen red first (M-14); the file has 44 rows.
- **After the fix** (`logs/after-round-1/`, 21:44 to 21:48, a load of 8 to 14): the file of the piece 44 pass; `command-docstrings-429` 22; `tlisp-repl-393` 25; `chore44-baseline-inventory` 7; `manual-mode-keys-470` 6; `manual-keys-470` 6; `description-rules-447` 15; `docstring-reader-448` 10; `helpgrep` 5; `editor-api-registry` 12; `architecture-boundaries` 7; `markdown-mx-discoverability` 4; `markdown-commands` 33; `pick-a-heading-690` 13; `buffer-index-691` 31; `markdown-daily-note` 4; `bundled-asset-roots` 3; `terminal-view-manuals-681` 8; `docs-dir-332` 6; `narrow-by-a-level-690` 13. The e2e (`logs/e2e-e5/`, 21:48): 1 passed in 6.17 s. The typechecks: `typecheck:src` exit 0, `typecheck:test` exit 0 after one correction of a type in a row (two errors at 21:53: a number possibly undefined used as an index; `logs/typecheck-test-6.log`, `-7.log`), `typecheck` exit 0.
- **Tokens (bytes / 4):** prompt 8096, spec 3371, verdict 857, coach 1397.

## Round 2 — 2026-12-21

- **Head:** `fed310fc`, "docs(specs): RECORD-826 — round 1: the verdict 7/10 …". **Grader:** glm-5.4[1m] (started 22:08:21, ended 22:13:12).
- **Verdict:** the nine rows carried (F-1 to F-9) are closed, by the grader's reading of each. C-11 NOT MET; C-1 MET with a finding MINOR; C-2 to C-10 and C-12 to C-15 MET; C-16 to C-18 DEFERRED. Two findings: one MAJOR, one MINOR. `GRADE: 8/10`. The whole answer is `GRADE/826/kit/round-2/grade.md` (50 lines; the first two are lines of the harness).
- **Coach:** glm-5.4[1m], 22:13:39 to 22:16:01, BEFORE any fix. Its whole answer is `GRADE/826/kit/round-2/COACH.md` (four lines):
  - F-1 | C-11 | MAJOR | agenda.tlisp:449 | CLASS: the set a line speaks of is taken from the tasks, where the words say the scanned files | DOOR: `agenda-scan-folder` keeps its files in its answer, and `agenda-view` hands those to `agenda-unsaved-among`; `agenda-files-of` goes.
  - F-2 | C-1 | MINOR | agenda.tlisp:164 | CLASS: a rule of one place applied to the whole | DOOR: `agenda-text-of` — the parts are kept as they are written and one blank is made at each seam where a tag was cut; `agenda-squeeze` goes.
  - MEMBER-1 | C-8 | MINOR | agenda.tlisp:397 and :426 | CLASS: a rule of one place applied to the whole — the cut of the folder's path takes every place where it stands in a path | DOOR: the start of the path is compared with the folder and cut once.
  - MEMBER-2 | C-1 | MINOR | agenda.tlisp:150 | CLASS: the same door as F-2, read the other way: a tab is not a blank to it | DOOR: `agenda-text-of` with F-2, a tab read as a blank.
- **Classes:** two. (1) A rule of one place applied to the whole (F-11, F-12, F-13). (2) The set a line speaks of taken from a part of it (F-10): what is not saved was asked of the files that have a task. No member was found by the tab this round.
- **Fix after round 2, by class.** The spec first, in a commit of its own (`34fc14d6` "docs(specs): SPEC-826 — the criteria say what round 2 asked …"): C-1, C-8 and C-11 say now what the piece holds. The code (`ea09e5be` "fix(agenda): #826, round 2 — the fix by class …"). (1) `agenda-scan-folder` answers its files with its tasks, and `agenda-unsaved-among` is asked of every file the walk read (`agenda-scanned-files`); a file of a folder the walk leaves out is not named. (2) `agenda-squeeze` is gone: in `agenda-text-of` the parts stay as they are written, and at each tag between two blanks (a space or a tab, in the name as written) the blank after it goes with it. (3) `agenda-relative` cuts the start of a path once. The rows: three, each seen red first (M-16); the file has 46 rows.
- **After the fix** (`logs/after-round-2/`, 22:22 to 22:24, a load of 6 to 33): the file of the piece 46 pass; `command-docstrings-429` 22; `tlisp-repl-393` 25; `chore44-baseline-inventory` 7; `manual-mode-keys-470` 6; `manual-keys-470` 6; `description-rules-447` 15; `docstring-reader-448` 10; `helpgrep` 5; `editor-api-registry` 12; `architecture-boundaries` 7; `markdown-mx-discoverability` 4; `markdown-commands` 33; `pick-a-heading-690` 13; `buffer-index-691` 31; `markdown-daily-note` 4; `bundled-asset-roots` 3; `terminal-view-manuals-681` 8; `docs-dir-332` 6; `narrow-by-a-level-690` 13. The e2e (`logs/e2e-e6/`, 22:23): 1 passed in 2.30 s. The typechecks: `typecheck:src`, `typecheck:test` and `typecheck` exit 0.
- **A removal through a variable (22:08, MY SLIP).** While the grader of this round read, the tab copied its papers outside the worktree and removed the copy of the hour before with `/bin/rm -rf $R/GRADE-826-at-2100`: a recursive removal through a shell variable, on a folder of its own, under the folder of the papers of the tab. The rule of the table of `CLAUDE.md` since 2026-12-01 says a literal name. Nothing else was touched: the copy of 22:08 is there (`~/.cache/tmax-tabs/work-826-agenda-headlines/papers/GRADE-826-at-2210/`).
- **Tokens (bytes / 4):** prompt 11286, spec 3756, verdict 849, coach 870.

## Round 3 — 2026-12-21

- **Head:** `41b55f5b`, "docs(specs): RECORD-826 — round 2: the verdict 8/10 …". **Grader:** glm-5.4[1m] (started 22:28:40, ended 22:33:23).
- **Verdict:** the thirteen rows carried (F-1 to F-13) are closed, by the grader's reading of each. C-1 to C-15 MET; C-16, C-17 and C-18 DEFERRED. Two findings, both MINOR, on no criterion. `GRADE: 9/10`. The bar is reached at round 3: the loop stops. The whole answer is `GRADE/826/kit/round-3/grade.md` (54 lines; the first two are lines of the harness).
- **Coach:** none (a round at the bar carries no coach).
- **Classes:** none not met. Two MINOR: a sentence left behind by a change (a docstring), and a row that held two constants alike.
- **Fix after round 3, with no new round** (`6a8c9165` "fix(agenda): #826, the two MINOR of round 3 …"): the docstring names the four things a folder is answered with; the row keeps one sentence, and its comment says why the built text is read with its blanks made one. The files that can see them ran alone on the head after the commit (`logs/after-round-3/`, 22:34, a load of 5 to 18): the file of the piece 46 pass; `description-rules-447` 15 pass; `docstring-reader-448` 10 pass; `command-docstrings-429` 22 pass. The three typechecks: exit 0.
- **Tokens (bytes / 4):** prompt 11799, spec 3822, verdict 457, coach 0.

## The change of Q-1 and the chain of the end, read — 2026-12-22

After the 9 of round 3, before the landing. The logs are under `GRADE/826/kit/logs/` and
`GRADE/826/kit/landing/` (not committed). The commits are named as the rebase of this day left them.

- **The word of the user on Q-1** (about 00:27, a dialog of the lead; the block of the order quotes the label):
  "Follow the setting (Recommended)", the option (b). The folder the agenda reads by default follows
  `markdown-journal-dir`. Q-2 to Q-6 stand as built. The change is more than one line, so the piece is
  graded again on the new head (round 4).
- **M-17 — the chain e1 on `e2ddc9f0`** (under the lock from 23:13:39 to 23:52:51; it had waited behind the
  chain of #811 since 22:37). The mutation run (23:13 to 23:23): the control 81 pass, 0 fail; 46 of 49 killed,
  3 SURVIVED (M-18). The full unit suite (22 m 21 s): 9710 rows across 491 files, 9683 pass, 10 skip, 16 fail;
  against the baseline of `f5c1a5f5`: 15 as on main, 1 new, 0 gone (`e1-chain-suite-compare.log`; M-19). The
  sweep (373.70 s): 63 passed, 2 failed, `eval-27-eval-last-sexp-buffer` and `eval-47-tabs-viewport-misc`,
  the two that the records of #469 and #495 name as the two of main. The three typechecks: exit 0.
- **M-18 — the three survivors, read against the code before a row was written.** S10 (`>=` made `=` when a
  fence closes): the row of fences held a fence of four marks closed by three, never the other way; the row "a
  fence is closed by as many marks as opened it or more" is written. V2 (a state with no task has a group): the
  title of a row claimed it and its fixture held all five states; the row takes that half, with a sixth state
  set by the user and `next` set before `todo`, so that the order of the groups shows the setter took. S1
  (`(null fence)` taken out of the binding of `heading`): EQUIVALENT by reading. The `cond` reads its clause
  `fence` first, so a heading bound inside a fence was never read; and `(null opened)` was dead twice over (a
  line that opens a fence begins with a backtick or a tilde). A dead guard makes its own removal unseeable: the
  two guards are taken out of the module and S1 is written as the true one (the clause of the fence read after
  the clause of the heading). Seen: `mutations-survivors-1` (00:32, head `19b6cdb6`): the control 82 pass; S10
  killed, 46 pass, 1 fail; V2 killed, 46 pass, 1 fail; in each the row written for it. `mutations-q1-trials`
  (01:01, head `c1eb51b2` before the rebase): the control 84 pass; S1 killed by the two rows of fences and the
  row of parity (3 fail); J1 (the folders of the user never read) by 18 rows of the view; J2 (an empty path is
  not the working folder) by that row alone; J3 and X1 by the three rows that follow the journal. The list holds
  53 mutants.
- **M-19 — the one name NEW in the suite of e1 is green alone on both trees.** `definition-source-426-real`,
  THE PROOF (M10): "timed out waiting for the page of help-follow on the screen" after 71 s. Alone on the
  branch (`alone-426-branch-1.log`, 00:28): 2 pass, 8189 ms. Alone on a tree of main `f5c1a5f5`
  (`tmax.wt-main-826`, by `main-baseline.ts alone`; `e1-chain-suite-alone.log`): 1 pass, 4.54 s. A chance row of
  the suite. It is read again in the suite of the chain that lands.
- **M-20 — the variable of the journal: how a module reads it.** `probe-10a` (00:33): `markdown-journal-dir`
  answers `Undefined symbol` by its bare name and by its qualified name, before and after the setter (it is not
  exported). `file-canonical-path` answers the empty string for a path that is not there and for the empty path;
  `read-dir ""` answers nil; `.` answers the working folder. `probe-10b` (the variable added to the export list
  of its module, on a trial): read by both names, `daily`, then `~/probe-journal` after the setter. So the
  variable is exported and the agenda reads it by its module's name; no reader function is added. Exported
  variables have a precedent in the repo (`global-snippet-mode` and the like).
- **M-21 — the rows of Q-1 are SEEN red on the code before it.** `red-q1-rows-1.log` (00:35, head `19b6cdb6`,
  the rows not committed, the module as it stood): 46 pass, 3 fail, the three rows of the change. Two slips of
  the tab on the way to green: `green-q1-1` (26 pass, 23 fail), the parameter of `agenda-first-lines` was
  named `folders`, the name its accumulator holds, and read as `given` (one `Undefined symbol`); `green-q1-2`
  (48 pass, 1 fail), the new row said 10 tasks where the fixture held 11, the eleventh made by the row itself.
  `green-q1-3`: 49 pass.
- **M-22 — after the change.** `q1-neighbors-1` (00:44 to 00:51, the lock held by the landing of #805, a load of
  53 at 00:40): the file of the piece 49 pass; `command-docstrings-429` 22; `tlisp-repl-393` 25;
  `chore44-baseline-inventory` 7; `manual-mode-keys-470` 6; `manual-keys-470` 6; `description-rules-447` 15;
  `docstring-reader-448` 10; `helpgrep` 5; `editor-api-registry` 12; `architecture-boundaries` 7;
  `markdown-mx-discoverability` 4; `markdown-commands` 33; `pick-a-heading-690` 13; `buffer-index-691` 31;
  `markdown-daily-note` 4; `bundled-asset-roots` 3; `terminal-view-manuals-681` 8; `docs-dir-332` 6;
  `narrow-by-a-level-690` 13. `q1-neighbors-2` (00:52): `markdown-spec-039` 55; `reload-module-406` 16;
  `capture-daily` 28; `markdown-module-boundaries` 3 pass, 2 fail, as on main. The typechecks: exit 0. The
  e2e (`GRADE/826/logs/e2e-q1/`, 01:00): 1 passed in 5.19 s. The `.info` built with `makeinfo --no-split`
  (exit 0, no warning), and once more under its own name: the same text, the wrap of the first line apart.
- **The commits of this section, as the rebase left them:** `19b6cdb6` "test(agenda): #826, the rows of two
  survivors of the mutation run …"; `49ca01d8` "refactor(agenda): #826, after the mutation run — the binding of
  a heading carries no dead guard …"; `05a55888` "docs(specs): SPEC-826 — the decision of the user on Q-1 …";
  `c1eb51b2` "feat(agenda): #826, Q-1 — with no folder set the agenda follows the journal of the editor …".
- **The rebase on main `b3caa41e`** (01:04, RFC-063 merged): clean, no conflict. Main had moved by five files
  under `docs/rfcs/`, none of the piece. Fifteen commits; `git diff --numstat origin/main..HEAD`: thirteen
  files, those of the census. The branch is not pushed by force after a rebase (the order): the landing pushes
  `issue-826:main`.
- **A correction of M-17 (F-19).** The suite of e1: 9683 pass, 10 skip, 1 todo, 16 fail, of 9710 rows. M-17
  left the `1 todo` out.

## Round 4 — 2026-12-22

The round on the head that holds the decision of the user on Q-1 (the word of the lead in the order: a change
of more than one line is graded again).

- **Head:** `73c03cda`, "docs(specs): RECORD-826 — the change of Q-1 and the chain e1, read …". **Grader:**
  glm-5.4[1m] (a separate headless read-only session; started 01:09:07, ended 01:17:40).
- **Verdict:** the fifteen rows carried (F-1 to F-15) are closed, by the grader's reading of each. C-9 NOT
  MET; C-1 to C-8 and C-10 to C-15 MET; C-16 to C-18 DEFERRED. Four findings: one MAJOR, three MINOR; one line
  of the record. `GRADE: 8/10`. The whole answer is `GRADE/826/kit/round-4/grade.md` (52 lines; the first two
  are lines of the harness).
- **Coach:** glm-5.4[1m], 01:18:31 to 01:23:53, BEFORE any fix. Its whole answer is
  `GRADE/826/kit/round-4/COACH.md` (fifteen lines):
  - F-1 | C-9 | MAJOR | agenda.tlisp:573 | CLASS: a file matched by the spelling of its path | DOOR: `markdown-agenda-jump` — the buffer whose file denotes the path of the row is shown first.
  - F-2 | none | MINOR | agenda.tlisp:554 | CLASS: a text of the module that says where the agenda reads without its default | DOOR: the docstring of `markdown-agenda` and the comment of the file.
  - F-3 | none | MINOR | tmax.texinfo:5020 | CLASS: the literal path of a user's journal typed in a file of the piece | DOOR: the chapter of the agenda, its `.info` built again.
  - F-4 | none | MINOR | RECORD-826 | CLASS: a count of the record that leaves out a line of its log | DOOR: M-17.
  - MEMBER-1 | C-11 | MINOR | agenda.tlisp:401 | CLASS: a file matched by the spelling of its path — the side of the rows: every row hands the spelling of the walk.
  - MEMBER-2 | none | MINOR | tmax.info:4643 | CLASS: the literal path — the built manual too.
  - MEMBER-3 | none | MINOR | markdown-agenda-826.test.ts:861 | CLASS: the literal path — the row that asks its absence reads the module alone.
- **Classes:** four. (1) A file matched by the spelling of its path (F-16; the member: a row of what is not
  saved under another spelling). (2) A text that says where the agenda reads without its default (F-17). (3) The
  literal path of a user's journal in a file of the piece (F-18, two members: the `.info`; the row that reads
  the module alone). (4) A count of the record that leaves out a line of its log (F-19). Two members of class (1)
  found by the tab while the coach read, with probes (M-23): the line of what is not saved asked the ONE flag of
  the editor for every buffer (F-20), and a row of round 1 stood on that (F-21).
- **M-23 — the facts behind the findings of round 4** (`GRADE/826/probe-11a` to `probe-11f`, from 01:19, while
  the coach read the tree). (a) A file opened as `daily.md` (the working folder of the probe), then `Enter` on
  its task: a second buffer, named by the absolute path, is made and shown; the cursor is on its heading.
  `workspace-kept-buffer` is not defined in an editor of the process (a builtin of the server). (b) The row
  written for "shown with its changes not saved" was red on `(buffer-modified-p)` after `Enter`: the flag read
  false AFTER the rebuild, the typed text still there. (c) One call at a time, an editor by call: after
  `(set-buffer-modified-p false)` in the buffer that is current, the other buffer reads false; `buffer-create`,
  `buffer-switch`, `buffer-insert` and the silent switches alone change nothing. (d) The entry of each buffer in
  the metadata of the editor keeps its own flag through every one of those calls; `(buffer-modified-p)` answers
  the flag of the MODEL, which a switch does not reload: false after the switch into a buffer typed in, true
  after the switch into a clean one. (e) The same answers on the tree of main `f5c1a5f5` (`tmax.wt-main-826`),
  from a probe that loads nothing of the agenda. (f) The repository knows it: `reload.tlisp` (#406) reads the
  flag of the current buffer from `buffer-list-details`, and `kill-buffer` switches to a buffer before it asks.
  So `agenda-unsaved-among` asked, for every buffer, the flag of the buffer the user stood in: its rows passed by
  the order of their calls (the scan runs before the view is drawn, while the flag of the model is still that of
  the buffer that was typed in).
- **M-24 — the rows of the fix of round 4 are SEEN red first.** `red-round-4-rows-1.log` (01:25, head
  `73c03cda`, the rows not committed): 48 pass, 4 fail — the two rows of `Enter` under another spelling, the
  literal in the manual, the docstring. `red-round-4-flag-2.log` (01:40, the fix of `Enter` in the tree, the
  line of what is not saved as it stood): 52 pass, 1 fail — a scanned buffer that is clean named beside the one
  that is not saved. The row of the member of the coach passes on the code as it stood; its red is that of the
  mutants E2 and U1 (M-25).
- **Fix after round 4, by class.** The spec first, in two commits of its own (`60ebfdc7` "docs(specs): SPEC-826
  — the criteria say what round 4 asked …" and `c68f3871` "… C-11 says that each buffer is asked for its own
  flag …"). The code (`489cb0ed` "fix(agenda): #826, round 4 — the fix by class …"). (1) One door,
  `agenda-buffers-holding`: the buffers that hold a file, by the file each denotes, read from the list of the
  buffers; `Enter` shows that buffer, with its changes not saved, and opens the file only when no buffer holds
  it; the line of what is not saved reads the same list, and no buffer is shown to read a flag. (2) The
  docstring of `markdown-agenda` and the comment of the file say where the agenda reads until its folders are
  set. (3) The two examples of the manual name folders of their own; the row of the manual asks the literal of
  the module, the source and the `.info`. (4) The correction of M-17, above. The row of F-21 sets the flag in
  the buffer that was not saved. The rows: four new; the file has 53 rows.
- **M-25 — the mutants of the class** (`mutations-round-4-trials`, 01:53, head `489cb0ed`): the control 88 pass;
  E1 (`Enter` opens though a buffer holds the file) killed by the two rows of `Enter`, 2 fail; E2 (a buffer
  matched by the spelling) by the three rows of the spelling, 3 fail; E3 (the one flag of the editor asked
  again) by the row of the flag alone, 1 fail; E4 (the filter by the files gone), 6 fail; U1, 4 fail; V7. The
  list holds 57 mutants.
- **M-26 — after the fix of round 4.** `round-4-fix-rows` (01:43, the tree of `489cb0ed`): the file of the
  piece 53 pass; 18 of the 19 others green; `description-rules-447` 13 pass, 2 fail — the docstring of the new
  helper named a reference (`#406`; D5 R2): the reason moved to a comment above the function.
  `round-4-fix-rows-2` (01:50): the twenty files green. The typechecks: exit 0. The e2e
  (`GRADE/826/logs/e2e-round-4-fix/`, 01:46): 1 passed in 3.14 s. The `.info` built again with `makeinfo
  --no-split` (exit 0).
- **The chain e2 was started at 01:07 and ended at 01:18 by its own pid.** It stood second in the queue of the
  lock when the grader answered 8/10: nothing of it ran (`e2-chain.log`: `take exit 143`, `END TAKE 826`). The
  chain of the end is made again on the head that lands.
- **Tokens (bytes / 4):** prompt 14627, spec 4044, verdict 876, coach 1398.

## Round 5 — 2026-12-22

- **Head:** `3f7089b4`, "docs(specs): RECORD-826 — round 4: the verdict 8/10 …". **Grader:** glm-5.4[1m]
  (a separate headless read-only session; started 01:59:04, ended 02:02:50).
- **Verdict:** the twenty-one rows carried (F-1 to F-21) are closed, by the grader's reading of each. C-1 to C-15
  MET; C-16 to C-18 DEFERRED. Four findings, all MINOR, none on a criterion not met. `GRADE: 9/10`. The bar is
  reached again, on the head that holds the change of Q-1. The loop stops. The whole answer is
  `GRADE/826/kit/round-5/grade.md` (38 lines; the first two are lines of the harness).
- **Coach:** none (a round at the bar carries no coach).
- **Classes:** four MINOR. (1) A name the setter could refuse and did not (F-22). (2) A criterion that names
  more than its rows build (F-23). (3) A sentence of a docstring that no row asks (F-24). (4) A count of the
  spec left behind by an edit (F-25).
- **M-27 — the rows of the fix are SEEN red first.** `red-round-5-1.log` (02:04, head `3f7089b4`, the rows not
  committed, the setter as it stood): 52 pass, 3 fail. The row of the setter by its three new refusals (F-22).
  The two others by two faults of the rows themselves, read before the code was touched: the row of the empty
  set expected a count where there is no folder to count (the first line is `Agenda: `), and the row of `~`
  changed the HOME of the process after the editor was made. Two facts were measured on the way: in an editor
  of the process `~` is expanded each time the path is USED, from the HOME of the process, never when the buffer
  is made (the buffer keeps the name it was given); and the link to the folder of the fixture, put under that
  folder, is not walked (Q-7). `green-round-5-3`: 56 pass.
- **Fix after round 5, with no new round** (as after round 3). The spec first, in a commit of its own
  (`3f63a2cf` "docs(specs): SPEC-826 — after round 5 (9/10, four MINOR) …"): C-7 says that the setter refuses a
  name that no tag can spell and that a set made empty reads no folder; the evidence of C-7 and C-9 counts its
  rows; the census says 56. The code (`d4b71a32` "fix(agenda): #826, the four MINOR of round 5 …"): the setter
  asks of every name the pattern of the tags (`agenda-tag-names-p`, in the place of `agenda-hash-first-p`, which
  it covers); three rows: the empty set, a path through a link, a path under `~`; three refusals in the row of
  the setters.
- **M-28 — the mutants that pin the three rows round 5 asked for** (`mutations-after-round-5-trials`, 02:11,
  head `d4b71a32`): the control 91 pass; J5 (an empty set follows the journal) killed by the row of the empty
  set alone; T1 (the setter takes any name) and T2 (a blank in a name) by the row of the setters; E2 (a buffer
  matched by its spelling) now by five rows, the link and `~` among them. The list holds 60 mutants.
- **After the fix** (`logs/after-round-5.log`, 02:07, the tree of `d4b71a32`): the file of the piece 56 pass;
  `command-docstrings-429` 22; `tlisp-repl-393` 25; `chore44-baseline-inventory` 7; `manual-mode-keys-470` 6;
  `manual-keys-470` 6; `description-rules-447` 15; `docstring-reader-448` 10; `helpgrep` 5; `editor-api-registry`
  12; `architecture-boundaries` 7; `markdown-mx-discoverability` 4; `markdown-commands` 33; `pick-a-heading-690`
  13; `buffer-index-691` 31; `markdown-daily-note` 4; `bundled-asset-roots` 3; `terminal-view-manuals-681` 8;
  `docs-dir-332` 6; `narrow-by-a-level-690` 13. The three typechecks: exit 0. The e2e
  (`GRADE/826/logs/e2e-round-5-fix/`, 02:09): 1 passed in 2.71 s.
- **Tokens (bytes / 4):** prompt 17174, spec 4166, verdict 786, coach 0.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines.

- **C-16 (the cost measured):** MET. M-4 to M-7, measured before round 1: the scan of the journal of the user
  26.7 ms of the processor and the whole view 23.8 (M-4); the growth with the set (M-5: 1000 tasks, 449 ms the
  scan and 677 the view; 5000 tasks, 2288 and 6318); a line by its kind (M-6); the keys of the view (M-7). The
  code of the scan did not change after round 2. `Enter` changed in round 4 (it reads the list of the buffers
  before it opens or shows a file) and was not measured again: it reads no file.
- **C-17 (red seen first):** MET. M-2 (the file of rows on the source of main: 0 pass, 37 fail); M-14 (round 1:
  seven rows on the module before the fix); M-16 (round 2: three); M-18 (the rows of the two survivors of the
  mutation run, each red on its mutant); M-21 (the three rows of Q-1); M-24 (round 4: four, then one); M-27 (the
  row of the setter, round 5).
- **C-18 (the end):** MET.
  - **The chain e3 under the lock**, 03:34:13 to 04:20:25 on 2026-12-22 (it had waited in the queue since
    02:12:06), on `d5bcf202`: the code is that of `d4b71a32`, and the commits after it touch the spec and the
    record alone. The logs are under `GRADE/826/kit/landing/` (`e3-chain.log.part` says the hours).
  - **The mutation run** (03:34 to 03:47): 60 mutants, 60 killed; the control 91 pass, 0 fail. The survivor of e1
    that no row could kill, S1, was a dead guard of the module (M-18).
  - **The full unit suite** (25 m 4 s): 9720 rows across 491 files: 9691 pass, 10 skip, 1 todo, 18 fail. By name
    against the baseline of `f5c1a5f5`, named with `--sha` (the merge base `b3caa41e` has no baseline, and what
    main brought since is five files under `docs/rfcs/`): 14 as on main; 1 as on main alone (the row of #374 "the
    daily note from a buffer in another folder": red alone on the tree of main and on the branch, the same error);
    3 green alone on both trees (two rows of #428 and one of RFC-043: chance rows of the suite); 1 gone. The logs:
    `e3-chain-suite-compare.log`, `e3-chain-suite-alone.log` and `kit/logs/e3-alone-branch.log`,
    `e3-alone-branch-2.log`.
  - **The sweep** (385.05 s): 63 passed, 2 failed, `eval-27-eval-last-sexp-buffer` and `eval-47-tabs-viewport-misc`,
    the two known on main (M-17).
  - **The typechecks:** `typecheck:src`, `typecheck:test` and `typecheck` exit 0.
  - **The content check** (`bun scripts/git-hooks/check-content.ts --from origin/main --to HEAD`): exit 0 just
    before the push of `issue-826:main`, without force.
  - **The first chain of the end**, e1 on `e2ddc9f0`, is M-17; its one name NEW was green alone on both trees
    (M-19), and it was not red in e3.
