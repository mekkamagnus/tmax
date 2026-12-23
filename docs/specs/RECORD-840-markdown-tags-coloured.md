# RECORD-840 — the record of the run of markdown-mode colours #tags inline (#840)

The history of the rounds of `SPEC-840-markdown-tags-coloured.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and
the table of findings. Rule: `rules/specs.md`.

The branch is `issue-840`. It was built on main `202b0631` and rebased on main `2a4df20a` on
2026-12-23 at 00:48, before the first round: the commits of the branch are named below by their
subject (a rebase changes a sha).

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | The finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-3 | MAJOR | The plan hands the fontifier the lines from the first changed line on. Whether the cells after an open backtick run on a line are code also depends on the lines BELOW it: an edit on line N that takes away or gives the close of a run opened above keeps the old ranges on the lines above (with the members of the coach: every line between an open run and its close; the closing line deleted whole; the last line of the buffer gone). No row edited the closing line of a span across lines. | fixed after round 1 |
| F-2 | 1 | C-6 | MAJOR | The door never compares the buffer shown with the one the fontifier left: every idle frame reads the 5,000 lines of the synthetic buffer and compares its 2,000 ranges. The rows could not see it (their witness was on the T-Lisp primitive `buffer-get-line`; the door reads through `getLine`). | fixed after round 1 |
| F-3 | 1 | C-15 | MINOR | SPEC-423 still ends a paragraph with "A face span is cut around the cells a token or the flash styles" (and two other sentences of its body say the faces go under the tokens). | fixed after round 1 |
| F-4 | 1 | C-15 | MINOR | The parenthesis of C-15 reads "(its colour under a face with a colour alone; …); a face with a colour gives its colour": the first clause is against the second, the code and the row F2-2 (the same parenthesis in F1-6 of SPEC-423: MEMBER-7). | fixed after round 1 |
| F-5 | 1 | none (a line of the record) | MINOR | In M-3 three of the four logs named hold other numbers than the ones set beside them; the envelope of "a frame alone" leaves out its greatest value (MEMBER-9). | fixed after round 1 |
| F-6 | 1 | C-7 | MINOR | The census of the spec says 113 rows, `buffer-fontify-840` 27 and `markdown-tags-840` 44, and C-7 says (27); the head holds 115, 28 and 45. | fixed after round 1 |
| F-7 | 2 | C-7 | MINOR | When lines go at the end of the buffer, `rangesKept` is given an empty window: a range with a face on a line that went has no counterpart after, the whole buffer is read on that keystroke; the row of the case read `toRead` alone, so the whole read passed it. | fixed after round 2 |
| F-8 | 2 | C-13 | MINOR | A range set by hand in a buffer whose mode has a fontifier stands until the next frame and `buffer-face-clear` is undone at it: said by no entry, no chapter and no row (whether it should stand is Q-8 of the spec). | fixed after round 2 |
| F-9 | 2 | C-15 | MINOR | Two sentences still said a face goes under the tokens (the comment on the argument of `renderBufferLines`; a parenthesis of SPEC-423). | fixed after round 2 |
| F-10 | 2 | C-12 | MINOR | THE REAL PATH read less than its criterion: not the bold of the heading on the tag, not a tag that is not named, not a tag in a fenced block. | fixed after round 2 |
| F-11 | 2 | none (two lines of the census) | MINOR | The census said 208 lines for the door (the head held 229) and 34 files (35 by the count of the round; 37 by the command at the head of the fix). | fixed after round 2 |

## Measured before round 1

What was measured to write the spec. One line by measure: what was measured, by what command, what
was observed. Every number comes from the log the line names. A time read while another tab held
the lock of the machine is no time of the record: it is said so where it stands.

- **M-1. The rows on the tree of main `2a4df20a`, each file alone.** By `ONE_TREE=/tmp/l840m/m bun
  GRADE/840/one.ts round-1-red-on-main-2 …` at 00:52–00:54 (a clone of the repository at that sha,
  with the four files of rows copied in; `git -C /tmp/l840m/m rev-parse HEAD` answered `2a4df20a`):
  `markdown-code-840` 0 pass, 1 fail (the file does not load: `src/editor/api/markdown-code.ts` is
  not on main); `buffer-fontify-840` 0 pass, 1 fail (does not load: `buffer-fontify.ts` is not on
  main); `face-line-840` 0 pass, 14 fail; `markdown-tags-840` 0 pass, 44 fail. END RED: 0 of 4
  files exit 0. Log: `GRADE/840/logs/round-1-red-on-main-2.log`.
- **M-1b. A correction of a first reading.** The same four files on the base of the branch
  `202b0631`, at 00:00–00:01 (`round-1-red-on-main.log`): `markdown-tags-840` 1 pass, 42 fail. The
  row green there was "a buffer whose major mode has no fontifier is left as it is": it read no
  line and no colour, which is true with no fontifier at all. The row proves its witness since (the
  commit "test(markdown): #840 — the row of a mode without a fontifier proves its witness"): it
  shows a buffer of markdown with a tag right after and reads it whole. Red on main with that text:
  `round-1-red-on-main-tags-3.log` (0 pass, 43 fail) and `-4.log` (0 pass, 43 fail), on `202b0631`.
- **M-2. The pass on a line of the synthetic buffer.** By `GRADE/840/probes/measure-5.test.ts` at
  23:38 on 2026-12-22, the lock of the machine free (`heavy-run.ts status`: holder none): the pass
  the frame runs (`beforeFrame` on the buffer an edit left; the plan and the fontifier), the median
  of 30: **0.754 ms** on a line without a tag, **0.744 ms** on a tagged line; the insert by the
  primitive: 0.492 ms and 0.485 ms; the plan of a clean buffer (5,000 lines read, 2,000 ranges
  compared): 0.327 ms; the states of code of the 5,000 lines from the top: 0.972 ms. Log:
  `GRADE/840/logs/measure-5.log`. The time of the record for C-17 is the run of
  `GRADE/840/measure-piece.test.ts` under the lock of the tab (M-12).
- **M-3. THE BUDGET (C-10).** The same probe: the recolour of the edited line is **0.754 ms**
  without a tag and **0.744 ms** on a tagged line, against the 5 ms of the issue: about a seventh.
  The row of the budget at four runs of its file on the branch (under the lock of another tab): the
  pass 0.743 to 0.834 ms on a line without a tag and 0.829 to 1.229 ms on a tagged line, an edit and
  its frame 3.369 to 12.659 ms, a frame alone 0.410 to 0.445 ms. Logs:
  `round-1-rows-2.log` (0.769 and 1.229 ms; 12.659 ms; 0.433 ms), `round-1-rows-3.log` (0.806 and
  0.829 ms; 3.568 ms; 0.445 ms), `markdown-tags-840-9.log` (0.834 and 0.996 ms; 3.562 ms; 0.410
  ms), `markdown-tags-840-10.log` (0.743 and 0.929 ms; 3.369 ms; 1.603 ms).
- **M-4. The first frame of a buffer (the whole pass).** The same probe at 23:38, the lock free:
  **575 ms** on the synthetic buffer of the issue (5,000 lines, 1,000 tagged, 2,000 ranges). Under
  the lock of another tab (`measure-dry-2.log`, 01:00): 3,833 ms there; a journal of 300 lines and
  30 headings 25.8 ms; a journal of 2,000 lines and 200 headings 240 ms — times under load.
- **M-5. The frame and the wire with 2,000 ranges on the buffer.** The same probe: a frame of the
  unchanged buffer **0.525 ms**; the frame after an edit (a new buffer: its spans made again) 2.87
  ms; the spans with a face on the state: 2,000; their JSON on the wire **142,379 bytes**; the whole
  state 1,893,032 bytes (`measure-dry-2.log`).
- **M-6. The real client (C-12).** The measure of tmax-use (`bun tmax-use/test/cli.ts
  ./tmax-use/tags-840.tmax-use.ts`, the daemon started by the runner on a private socket from the
  tree of the worktree): 1 passed, 2.33 s. Log: `GRADE/840/logs/e2e-11.log`; the two captures it
  prints are these:
  `ESC[1mESC[38;2;97;175;239m#nextESC[0m` on the heading (the colour of help-link and the bold of
  the heading) and `ESC[1mESC[38;2;198;120;221m#doingESC[0m` on the line typed (help-mode-name).
  THE REAL PATH (the daemon of the process on a socket of its own, the real terminal client in a
  pseudo-terminal of 80 by 24): 1 pass, 7.0 s under the lock of another tab. Log:
  `GRADE/840/logs/round-1-real-path-4.log`.
- **M-7. What the real client found.** The first run of the measure (`e2e-2.log`, 23:35 on
  2026-12-22) drew the heading `ESC[1mESC[38;2;224;108;117m## call the bank #nextESC[0m`: the tag
  in the colour of the heading, one token of the theme, the face under it by the rule F1-6 of
  SPEC-423. The rows of the piece read the spans of the state and were green. That is Q-7 of the
  spec, built on its recommended option: a face over a token, property by property.
- **M-8. The rows of the rule of Q-7 (C-15).** Before the merge was changed: `faces.test.ts` 49
  pass, 2 fail (`round-q7-red-1.log`); after: `faces.test.ts` 51 pass, 0 fail (`round-q7-rows-3.log`);
  `languages.test.ts` 37 pass, 0 fail (`round-q7-rows-2.log`); the files of the help and of the
  capture (`round-q7-rows-4.log`, under the lock of another tab): help-capture-446 9, help-faces-446
  10, help-page-faces 16, help-page-languages 16, daemon-capture-parity 3, render-visual 37, all 0
  fail; in that run three rows of timing of F1-4 were red (5.2 to 6.2 s a row): rows of time under
  load.
- **M-9. The neighbours before round 1.** Thirty-four files that name the faces, the help, the
  manual, the markdown, the inventories and the reference, each alone, before anything was written
  (`pre-r1-neighbours-1.log`, `pre-r1-neighbours-2.log`, 23:36–23:43): END RED 14 of 17 and 14 of
  17. Red: `chore44-baseline-inventory` (2 rows), `command-docstrings-429` (2), `editor-api-registry`
  (1), `tlisp-reference-469` (1), `tlisp-repl-393` (1), and `markdown-module-boundaries` (2 rows: 3
  pass, 2 fail on the branch and on main `2a4df20a` too — `round-1-red-on-main.log`).
- **M-10. The same neighbours after the inventories and the reference were written.**
  `editor-api-registry` 12 pass, `chore44-baseline-inventory` 7, `tlisp-repl-393` 25
  (`pre-r1-inventories-1.log`); `command-docstrings-429` 23 and `tlisp-reference-469` 30
  (`pre-r1-inventories-2.log`): END GREEN. After the rebase on `2a4df20a`: the four files of the
  inventories again, END GREEN (`rebase-1-inventories.log`, 00:49–00:50, under the lock of another
  tab).
- **M-11. The rows of the piece on the branch, each file alone.** `markdown-tags-840` 45 pass,
  `buffer-fontify-840` 28 pass (`round-1-rows-mutants-1.log`), `face-line-840` 14 pass
  (`face-line-840-14.log`), `markdown-code-840` 28 pass (`code-6.log`): 115 rows, 0 fail.
- **M-12. The run under the lock of the tab (`s1`): the measures of the record, the full unit suite
  once, the three typechecks, and the compare by name with the baseline of main `2a4df20a`.**
  Started detached at 00:59:33 on `86c517e6`, queued behind two takes of other tabs. Its logs are
  under `GRADE/840/landing/` (`s1-measure.log`, `s1-suite.log`, `s1-compare.log`,
  `s1-typecheck-*.log`). What it says is written here, in a row that joins this table, when it has
  ended: nothing of it is known at the writing of this line.

- **M-13. The names of five logs changed.** Before round 1 was started, the logs of the readings on
  the base of the branch (`202b0631`) left the names a round reads (`round-1-…`) for names of their
  own: `round-1-red-on-main.log` is `pre-r1-red-on-main-202b0631.log`;
  `round-1-red-on-main-b.log` is `pre-r1-red-on-main-b-202b0631.log`;
  `round-1-red-on-main-tags-2.log`, `-3.log` and `-4.log` are
  `pre-r1-red-on-main-tags-2.log`, `-3.log` and `-4.log`. M-1b and M-9 name them as they were
  written. Their content is not changed. The log of M-1 keeps its name (`round-1-red-on-main-2.log`).

- **M-14. A CORRECTION of M-3 (a finding of round 1, F-5, and MEMBER-9).** M-3 sets four runs
  beside four logs; the numbers of three stood beside the wrong log. Each by its own line
  `MEASURE #840`: `round-1-rows-2.log` — the pass 0.806 ms on a line without a tag and 0.829 ms on
  a tagged line, an edit and its frame 3.568 ms, a frame alone 0.445 ms; `round-1-rows-3.log` —
  0.834 and 0.996 ms, 3.562 ms, 0.410 ms; `markdown-tags-840-9.log` — 0.769 and 1.229 ms,
  12.659 ms, 0.433 ms; `markdown-tags-840-10.log` — 0.743 and 0.929 ms, 3.369 ms, 1.603 ms. So
  the pass is 0.743 to 0.834 ms without a tag and 0.829 to 1.229 ms on a tagged line; an edit and
  its frame 3.369 to 12.659 ms; a frame alone 0.410 to 1.603 ms (not 0.410 to 0.445: the envelope
  of the first text left out its greatest value).
- **M-15. A CORRECTION of the count of M-1 (MEMBER-10).** Two rows were added after the run of M-1
  (one to `markdown-tags-840`, one to `buffer-fontify-840`) and no run on main was made after it.
  The four files at the head of round 1 on the tree of main `2a4df20a`, each alone
  (`round-1-red-on-main-3.log`, 01:34, the same clone): `markdown-tags-840` 0 pass, 49 fail;
  `buffer-fontify-840` does not load (0 pass, 1 fail); `face-line-840` 0 pass, 14 fail;
  `markdown-code-840` does not load (0 pass, 1 fail). END RED: 0 of 4 files exit 0.
- **M-16. The rows of the fix of round 1, red before and green after.** With the source of the door
  of the head of round 1 and the rows of the fix: `buffer-fontify-840` 26 pass, 3 fail;
  `markdown-tags-840` 45 pass, 4 fail (`round-1-red-2.log`, 01:28). With the fix:
  `buffer-fontify-840` 29 pass, 0 fail; `markdown-tags-840` 49 pass, 0 fail (`round-1-fix-2.log`,
  01:28). After the sentences and the manuals: the four files of the piece green and
  `faces.test.ts` 51 pass (`round-1-fix-3.log`, 01:31); the inventories (`command-docstrings-429`
  23, `editor-api-registry` 12, `chore44-baseline-inventory` 7, `tlisp-repl-393` 25) green and
  `markdown-module-boundaries` 3 pass, 2 fail as on main (`round-1-fix-4.log`, 01:36);
  `tlisp-reference-469` 30, `help-faces-446` 10, `help-page-faces` 16 green (`round-1-fix-5.log`,
  01:41). All under the lock of another tab.
- **M-17. Rows of time red under the lock of another tab.** In `round-1-fix-3.log` two rows of
  `languages.test.ts` (F2-3, by two renderers) ended by their limit of 5 s (5.74 and 5.76 s a row;
  the file makes four editors in that row): the file was green at 00:19 (`round-q7-rows-2.log`,
  37 pass) and no line of it nor of the merge changed between. In `s1-new-alone-1.log` a row of
  the real client of `hscroll-497-client.test.ts` (tab-g$) ended by its wait while the file ran
  262 s (the other 23 rows green). Rows of time under load; the chain of the end reads them again.
- **M-18. The run `s1` under the lock of the tab, read from its logs (`GRADE/840/landing/`).**
  Under the lock from 01:50:03 to 02:20:11 on `862e7cbb` (the head with the fix of round 1).
  - The measures (`s1-measure.log`, `GRADE/840/measure-piece.test.ts`, the medians of 30 after
    5 of warm-up; the first frames of 5 fresh editors). **M-3, the time of the record for C-10:
    the recolour of the edited line is 0.547 ms on a line without a tag and 0.707 ms on a tagged
    line** (the budget: 5 ms). The insert by the primitive: 0.636 ms and 0.547 ms. The first
    frame of a buffer: 611 ms on the synthetic buffer of the issue (5,000 lines, 1,000 tagged,
    2,000 ranges), 5.4 ms on a journal of 300 lines and 30 headings, 54.4 ms on a journal of
    2,000 lines and 200 headings. The whole pass asked by hand on the synthetic buffer: 569 ms.
    A frame of the unchanged buffer: 0.113 ms; the frame after an edit (a new buffer): 2.56 ms.
    The plan of a clean buffer: 0.000 ms (one comparison of objects since the fix of F-2). The
    states of code of the 5,000 lines from the top: 0.77 ms. The wire: the spans with a face
    142,379 bytes of JSON (2,000 spans), the whole state 1,893,032 bytes.
  - The full unit suite once (`s1-suite.log`): 10,030 rows, 9,989 pass, 30 fail, 10 skip, in
    28 min 39 s. The three typechecks: exit 0 (`s1-typecheck-*.log`).
  - The compare by name (`s1-compare.log`, the baseline of main `2a4df20a`: 26 failures): 20 AS ON
    MAIN, 10 NEW, 6 GONE. The 10 NEW ran alone on the tree of main: 0 red. Alone on the branch
    (`s1-new-alone-1.log`, `-2.log`, `s1-new-alone-3.log`, 02:21–02:34, under the lock of another
    tab): REAL and fixed after round 1 — `description-rules-447` 2 rows (a reference in the
    docstring of `agenda-spans-of`: "issue #840"), `eval-435`, `symbols-436`, `list-library-438`
    1 row each (three rows count the lines of the manual with the word `defun`: the example of
    the entry of `markdown-code-spans` had one). Green alone on the branch:
    `at-point-popup-client-807` (9 pass), `special-forms-428` (19 pass),
    `save-changed-file-624-table` (14 pass). `hscroll-497-client`: in the suite the names NEW were
    tab-marks-cut and tab-ts4-g$; alone on the branch another row of the same file ended by its
    wait (M-17). After the fix, green alone: `description-rules-447` 15 pass, `eval-435` 20,
    `symbols-436` 26, `list-library-438` 34 (`s1-new-fixed-1.log`), `eval-435` 20 again and
    `face-line-840` 14 (`s1-new-fixed-2.log`).

## Round 1 — 2026-12-23 at 01:16

- **Head:** `aeec7818`, "docs(specs): RECORD-840 — M-13: the names of five logs of the first readings changed before
  round 1". **Grader:** glm-5.4[1m].
- **Verdict:** C-1 MET; C-2 MET; C-3 NOT MET; C-4 MET; C-5 MET; C-6 NOT MET; C-7 MET; C-8 NOT MET; C-9 MET; C-10 MET;
  C-11 MET; C-12 MET; C-13 MET; C-14 MET; C-15 MET (two MINOR); C-16 DEFERRED; C-17 DEFERRED; C-18 DEFERRED. `GRADE: 7/10`.
- **Coach:** one line by finding and ten members, each read against the code before the fix; its whole answer is
  `GRADE/840/round-1/COACH.md`. Its lines are the rows F-1 to F-6 of the table above and these members:
  - MEMBER-1 | C-3 | MAJOR | markdown-code.ts:196 | CLASS: as F-1 | STATE: the lines BETWEEN an open run and its close
    are of the same case | DOOR: `planFontify`, from the first line of the paragraph | ROW: three lines, the close taken
    away on the last; `read` [0, 1, 2].
  - MEMBER-2 | C-3 | MAJOR | markdown-code.ts:162-163 | CLASS: as F-1 | STATE: `changedLines` answers null when the
    lines removed stand at the END of the buffer | DOOR: the branch `changed === null` of `planFontify` | ROW: the
    closing line gone with the last line: `toRead` holds 0.
  - MEMBER-3 | C-6 | MAJOR | buffer-fontify-840.test.ts:60 and :236 | CLASS: as F-2 (a row whose title promises a cost
    its assertion cannot see) | DOOR: `planFontify`, before `linesOf` | ROW: the buffer behind a witness that counts
    `getLine`: the first frame counts its lines, the twenty after it 0.
  - MEMBER-4 | C-15 | MINOR | buffer-lines.ts:1529 | CLASS: as F-3 | STATE: "the faces go under the tokens and the
    flash", nine lines under the comment that says the opposite | DOOR: that sentence | ROW: `rg -n "faces go under" src`
    answers nothing.
  - MEMBER-5 | C-15 | MINOR | src/core/contracts/editor.ts:363 | CLASS: as F-3 | STATE: `faceSpans` is said "merged at
    render, under the tokens and the flash" | DOOR: that sentence of the contract.
  - MEMBER-6 | C-15 | MINOR | src/client/tui-client.ts:144 | CLASS: as F-3 | STATE: the same words in the comment of the
    client | DOOR: that sentence.
  - MEMBER-7 | C-15 | MINOR | SPEC-423-faces.md:113 | CLASS: as F-4 | STATE: F1-6 carries the clause against the code |
    DOOR: the parenthesis of F1-6.
  - MEMBER-8 | C-8 | MINOR | tags.tlisp:133 | CLASS: as F-3 | STATE: the docstring of the fontifier ends "the lines
    that did not change are not read"; the door hands lines whose text did not change; the same words in the two
    manuals | DOOR: the docstring of `markdown-tags-fontify` and the sentences of the manuals | ROW: the row of the manual
    holds the sentence that replaces them.
  - MEMBER-9 | C-17 | MINOR | RECORD-840:54 | CLASS: as F-5 | STATE: "a frame alone 0.410 to 0.445 ms" leaves out
    1.603 ms | DOOR: the line of correction of M-3.
  - MEMBER-10 | C-16 | MINOR | RECORD-840:33 | CLASS: as F-6 | STATE: two rows of the head were never seen red on main |
    DOOR: the red run on main with the four files at the head | ROW: the log shows every row red.
- **Classes:** (1) a line whose code is decided by the lines below it: F-1, MEMBER-1, MEMBER-2 — closed in `openAbove`
  of `planFontify`, by six cases of the plan and four rows of the editor; (2) an idle frame that paid for the whole
  buffer, and a witness that could not see it: F-2, MEMBER-3 — closed by one comparison of objects in `planFontify` and a
  witness on the reads of a line of the buffer; (3) a sentence that says the opposite of the code: F-3, F-4, MEMBER-4 to
  MEMBER-8 — closed in the comments, the docstring, the two manuals and the two specs; (4) a number or a count of the
  papers that its own log or the head does not hold: F-5, F-6, MEMBER-9, MEMBER-10 — closed by the lines M-14 and M-15
  of this record and the census of the spec.
- **Fix:** `f49b5b00` "docs(tmax): #840 round 1 — the sentences that said the opposite of the code …";
  `2f81e145` "fix(editor): #840 round 1 — the door: a line above the edit whose run of code is open at its end is read
  again …; an idle frame compares the buffer with the one the fontifier left and reads no line";
  `862e7cbb` "docs(specs): SPEC-840 and SPEC-423 — round 1: C-7 says the lines above the edit, C-8 the idle frame, C-15
  and F1-6 their parenthesis, the census the counts of the head"; and the commit of this section.
- **After the round, before round 2:** the run `s1` under the lock ended (M-18); its four rows red alone on the branch
  (a reference in a docstring; three counts of a word in the manual) are fixed in the commit after this section.
- **Tokens (bytes / 4):** prompt 14907, spec 4834, verdict 1236, coach 2844.

- **M-19. The rows of the fix at the bar (round 2), red before and green after.** With the source of the
  door of `48ca5d4f` and the rows of the fix: `buffer-fontify-840` 28 pass, 1 fail; `markdown-tags-840`
  50 pass, 2 fail (`round-2-red-1.log`, 02:54–02:56; the second row red there is the row of the
  budget, by its ceiling, under the lock of another tab: the file ran 102 s). With the fix:
  `buffer-fontify-840` 29 pass; `markdown-tags-840` 51 pass, 1 fail (`round-2-fix-1.log`, 02:58: the
  row of THE REAL PATH, widened in that run — on the terminal client a buffer with no file has no
  heading token, since the client tokenizes by the name of the file; the journal of the row is a file
  since); then THE REAL PATH green alone (`round-2-fix-2.log`, 03:03). The whole file of the tags
  (52 rows) was not run alone again before the chain: the chain reads it. `face-line-840` 14, `command-docstrings-429` 23, `description-rules-447` 15,
  `eval-435` 20, `symbols-436` 26, `list-library-438` 34, `markdown-code-840` 28 green
  (`round-2-fix-3.log`, 03:06–03:09); in that run `faces.test.ts` had two rows and
  `languages.test.ts` four rows that ended by their limit of 5 s: rows of time under the lock of
  another tab (M-17). The three typechecks: exit 0 (`typecheck-src-r2.log`, `typecheck-test-r2.log`).

## Round 2 — 2026-12-23 at 02:48

- **Head:** `48ca5d4f`, "docs(specs): RECORD-840 — round 1, 7/10 by glm-5.4[1m] …". **Grader:** glm-5.4[1m].
- **Verdict:** the six rows of round 1 closed. C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET; C-7 MET;
  C-8 MET; C-9 MET; C-10 MET; C-11 MET; C-12 MET; C-13 MET; C-14 MET; C-15 MET; C-16 DEFERRED; C-17 DEFERRED;
  C-18 DEFERRED. Four findings and one of two lines of the census, all MINOR. `GRADE: 9/10`. The bar: the loop
  stops here; the findings are fixed at the bar and the chain of the end reads the head that lands.
- **Coach:** run at the bar before the fix (it is not required at a 9; it found two members). One line by finding
  (F-7 to F-11 of the table) and:
  - MEMBER-1 | C-13 | MINOR | buffer-fontify.ts:17-19 and :89-91; tags.tlisp:22-23 and :133 | CLASS: the causes
    of a whole read named in part | STATE: one cause is given where the code has three; the header of the module
    ends "No whole buffer is read on a keystroke", which a key bound to `buffer-set-face` contradicts | DOOR: the
    causes of a whole read in one list, in the four places.
  - MEMBER-2 | C-8 | MINOR | markdown-tags-840.test.ts:464-474 | CLASS: a row whose title says more than it reads |
    STATE: the row "M-x" calls the defun by its name; the prompt and the door of the command have no row by keys |
    DOOR: the row: the prefix, the name, Return, then a frame.
- **Classes:** (1) the lines that went at the end of the buffer given to `rangesKept` as an empty window: F-7 —
  closed in `planFontify` (the window names the lines that went), by two cases of the plan and a row of the editor;
  (2) a behaviour of the code said nowhere: F-8, MEMBER-1 — closed by a sentence in the two entries of the
  reference, in the chapter of the agenda, in the header of the door, in the comment of `rangesKept`, in the header
  of the module and in the docstring of the fontifier, with a row that reads it; whether a hand-set range should
  stand is Q-8 of the spec; (3) a sentence that says the opposite of the code: F-9 — two sentences; (4) a row
  narrower than its criterion: F-10, MEMBER-2 — THE REAL PATH reads the bold, a tag not named and a tag in a
  fenced block; the command of M-x by the keys; (5) a count of the census not read at the head: F-11 — the census
  is read again by its three commands after the fix (123 rows; 236 lines; 37 files).
- **Fix:** `f6068f53` "docs(tmax): #840 round 2 (at the bar) — a range set by hand where a fontifier colours; the six
  causes of a whole read; two sentences still saying a face goes under the tokens";
  `c83a57e2` "fix(editor): #840 round 2 — the lines that went at the end of the buffer are the window given to
  rangesKept …"; `01de5923` "docs(specs): SPEC-840 — round 2: Q-8 …, the census read at the head, C-7 names the
  case of round 2"; and the commit of this section.
- **After the round, before the landing (2026-12-23 at about 03:26, a dialog of the lead; the order, its last
  block):** the user decided the eight questions — Q-1 "These five (Recommended)", Q-7 "Tag over heading
  (Recommended)", Q-3 "Not coloured (Recommended)", Q-8 "Tag colours own it (Recommended)"; Q-2, Q-4, Q-5 and Q-6
  stand as built (the user answered otherwise on none). All as built: no line of the code changes. The change of
  F1-6 of SPEC-423 is decided by the user (Q-7). The agenda learning to skip a tag inside inline code (Q-3) is
  filed by the lead as its own issue at the landing. The commit "docs(specs): SPEC-840 and SPEC-423 — the
  decisions of the user on the eight questions …" writes them in the two specs.
- **Tokens (bytes / 4):** prompt 19175, spec 5008, verdict 1455, coach 1926.

- **M-20. The chain `e1` under the lock of the tab on `c76c596b` (06:05:20 to 06:36:34; `GRADE/840/landing/`).**
  - The measures (`e1-measure.log`, the medians of 30 after 5 of warm-up): **the recolour of the edited line
    0.405 ms on a line without a tag and 0.477 ms on a tagged line** (C-10: the budget is 5 ms). The insert by the
    primitive: 0.415 ms and 0.362 ms. The first frame of a buffer: 459 ms on the synthetic buffer of the issue, 5.3 ms
    on a journal of 300 lines and 30 headings, 46.6 ms on a journal of 2,000 lines and 200 headings. The whole pass
    asked by hand: 469 ms. A frame of the unchanged buffer: 0.072 ms; the frame after an edit: 1.99 ms. The plan of a
    clean buffer: 0.000 ms. The wire: 142,379 bytes for the 2,000 spans, 1,893,032 for the whole state.
  - The sweep once (`e1-sweep.log`): 65 passed, 1 failed — `eval-47-tabs-viewport-misc`, the failure main has
    (RECORD-807 names it); 370.02 s. The measure of the piece (`tags-840.tmax-use.ts`) passed.
  - The full unit suite once (`e1-suite.log`): 10,033 rows, 10,003 pass, 19 fail, 10 skip, 1 todo; 23 min 59 s.
    The three typechecks: exit 0.
  - The compare by name (`e1-compare.log`, the baseline of main `2a4df20a`, named by `--sha`: main had moved by
    docs only): 18 AS ON MAIN, 1 NEW, 8 GONE. The name NEW — `#308 … SIGNAL-KILLED rg END-TO-END: rg exited 143`,
    in `grep-backend.test.ts`, a file of another piece — is green alone on the tree of main (by the compare) and
    green alone on the branch: 25 pass, 0 fail (`e1-new-alone-1.log`, 06:37). A row of chance (a process ended by
    a signal), not a regression.
- **M-21. The mutation walk `w1` and the walk `w2` of some mutants again (under the lock; 49 mutants).**
  - `w1` (the head `c76c596b` copied by `git archive`; `GRADE/840/logs/mutations-w1/`): the CONTROL green on the five
    files of rows (tags 52, door 29, primitives 14, scanner 28, faces 51). 43 killed, 5 stood.
  - The five, read one by one: `T12` (a name with a hash taken for a name without) is EQUIVALENT by measure: with
    the check of the hash taken out, the word rule on the name with one hash before it (`"##todo"`) gives one span
    that begins at the column 1, so the name is refused with the same message ("… without the hash) or t"): the
    four files were green and no input can tell the two apart. `P3`, `P5`, `P6`, `P8` stood because the list gave
    the mutants of the primitives the two files of rows of the rule of Q-7, which cannot see them (a helper taken
    for another in `mutants-list.ts`): not a proof. `M3` and `M4` were killed by the right rows (THE REAL PATH and
    the two rows F1-6; the two rows F1-5 of a pane).
  - `w2` (`MUT840_ONLY=P3,P5,P6,P8,M3,M4`, the list repaired: 49 mutants, every text found once; 06:38–06:56):
    the control green; 6 of 6 killed, each by its rows: P3 by the three rows of the refusals of
    `buffer-set-face-line`, P5 by the fontifier set again, P6 by the row of `markdown-code-spans` outside a
    fontifier, P8 by the range that crosses the line.
  - So 48 of 49 killed and 1 equivalent (T12).
- **M-22. The second rebase (07:05–07:14): on main `c3afc0b6`.** Main had gained the fourteen commits of #839 piece 3
  while `e1` ran. Its delta touches seven files of the piece — the two manuals and their two built `.info`,
  `src/editor/editor.ts`, `command-docstrings-429.test.ts`, `tlisp-repl-393.test.ts` — so the lighter set was not
  enough and the chain ran again (M-23). The conflicts: the two inventories by their texts (main adds the
  callables of #839 p2 and p3: the listing of the REPL is the 1735 with the eight of the piece; the line of `ALL`
  is the one of main with `...OF_840` after them); the two built `.info` at three commits: the files of main were
  taken, then both manuals were built from the merged sources with the recipe of the Makefile. The proof: a build
  of the committed sources in a private folder (`GRADE/840/info/rb2/`) is the committed file, byte for byte past
  the first line (which names its own output). `git diff --numstat origin/main HEAD` at `bc50d199`: +3586 −81 in
  35 files (33 beside the spec and the record). The 49 texts of the mutants are found once at the head
  (`mutations.ts --check`). The inventories on the rebased head (`rb2-inventories-1.log`, 07:02–07:13, under the
  lock of another tab): `command-docstrings-429` 23 pass, `tlisp-repl-393` 25, `chore44-baseline-inventory` 7,
  `editor-api-registry` 12, `description-rules-447` 15; three counts of `command-docstrings-429` still named the
  head before and were corrected (`1c4d5675`); `tlisp-reference-469` ended by the limit of ten minutes of the
  runner there (30 pass at 01:41; green in the suite of `e2`: no row of it is among the failures).
- **M-23. The chain `e2` under the lock of the tab on `1c4d5675`, the head that lands (07:28:26 to 07:59:38;
  `GRADE/840/landing/`).**
  - The measures (`e2-measure.log`): **the recolour of the edited line 0.466 ms on a line without a tag and 0.606 ms
    on a tagged line** (C-10: the budget is 5 ms). The first frame of a buffer: 512 ms on the synthetic buffer of the
    issue, 5.1 ms on a journal of 300 lines and 30 headings, 44.3 ms on a journal of 2,000 lines and 200 headings.
    The whole pass asked by hand: 548 ms. A frame of the unchanged buffer: 0.105 ms; the frame after an edit: 2.0
    to 2.1 ms. The plan of a clean buffer: 0.000 ms. The wire: 142,379 bytes for the 2,000 spans, 1,893,032 for
    the whole state.
  - The sweep once (`e2-sweep.log`): 65 passed, 1 failed — `eval-47-tabs-viewport-misc`, the failure main has; 378 s.
  - The full unit suite once (`e2-suite.log`): 10,061 rows, 10,031 pass, 19 fail, 10 skip, 1 todo; 23 min 46 s.
  - The compare by name (`e2-compare.log`, the baseline of main `c3afc0b6`: 9,922 rows, 25 failures): 18 AS ON
    MAIN, 1 NEW, 7 GONE. The name NEW — `#690 piece 2 — the preview of the list of the headings, through the real
    client > after one key of the list every screen the client draws …`, in `preview-of-a-list-690.test.ts`, a file
    of another piece — is green alone on the tree of main (by the compare) and green alone on the branch: 13 pass,
    0 fail (`e2-new-alone-1.log`, 08:00). A row of the real client under load, not a regression.
  - The three typechecks: exit 0 (`e2-typecheck-typecheck.log`, `-typecheck:src.log`, `-typecheck:test.log`).

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. The head that lands is `1c4d5675` (the
code; the commits of the record and of the Status follow it, of docs only), on main `c3afc0b6`. The first chain
(`e1`) and the two walks ran on `c76c596b`, the head before the second rebase (M-20, M-21); the chain ran again on
the head that lands because the delta of main touched seven files of the piece (M-22, M-23). A run this piece
does not make is written `none`, with its reason in a clause.

- **C-16 — the rows seen red on main:** every row of the four files red on the tree of main `2a4df20a` (M-1, M-15:
  49, —, 14, — by file), and the seven rows of the fix of round 1 red on the source of the head of round 1
  (`round-1-red-2.log`) and the rows of round 2 on the source before them (`round-2-red-1.log`). Not made on the
  tree of `c3afc0b6`: `none` — the four files name the module and the primitives of the piece, which main has not.
- **C-17 — the cost:** in the record, M-2 to M-5 (a reading with the lock free), M-18 (the run `s1`), M-20 (the
  chain `e1`) and M-23 (the chain `e2`, on the head that lands): the recolour of the edited line 0.466 ms on a line
  without a tag and 0.606 ms on a tagged line; the first frame of the synthetic buffer 512 ms, of a journal of 300
  lines 5.1 ms; the frame of an unchanged buffer 0.105 ms; the wire 142,379 bytes for 2,000 spans beside a state of
  1,893,032. The criterion of the budget (C-10) is met with a tenth of the 5 ms.
- **C-18 — the chain of the end:**
  - **Full unit suite:** 10,061 rows, 10,031 pass, 19 fail, 10 skip, 1 todo: the failures of main by name (18: eight
    rows of `#210 confirmation/mediate`, four of the real path of the help, two of `markdown-module-boundaries`, …)
    and one name NEW that is green alone on the tree of main and on the branch (`#690 piece 2 … through the real
    client`: a row of the real client under load; M-23). 7 names of main GONE. Log: `GRADE/840/landing/e2-suite.log`,
    `e2-compare.log`.
  - **Sweep:** 65 passed, 1 failed: `eval-47-tabs-viewport-misc`, the failure main has (the same in `e1`). The measure
    of the piece passes. Log: `GRADE/840/landing/e2-sweep.log`.
  - **Mutations:** 49 mutants: 48 killed and 1 measured equivalent (`T12`: M-21), on `c76c596b`; the second rebase
    changed no text of the piece's own lines (the 49 texts found once at the head that lands), so the walk was not
    made again: once, as the order says. Logs: `GRADE/840/logs/mutations-w1/`, `mutations-w2/`.
  - **Typechecks:** src, test, whole: exit 0. Logs: `GRADE/840/landing/e2-typecheck-*.log`.
  - **The content check:** `bun scripts/git-hooks/check-content.ts --from origin/main --to HEAD` at exit 0 just
    before the push: read in the commit of the Status that follows the landing.
  - **Landing:** main `b7613d51` (the code head `1c4d5675`, on main `c3afc0b6`), at 08:03 on 2026-12-23; the content
    check exit 0 just before the push (`GRADE/840/logs/check-content-land.log`); grade 9 at round 2 (glm-5.4[1m]).
    The comment on the issue, which closes it:
    https://github.com/mekkamagnus/tmax/issues/840#issuecomment-7972744023
