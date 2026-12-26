# RECORD-907 — the record of the run of the datatable: the prompt of the tags — an empty input shows the whole list again; Enter on an empty input cancels; the row `none`; Tab toggles (#907)

The history of the rounds of `SPEC-907-tag-prompt-empty-input.md`. A section is added after each round, and
a line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and
the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-3; Q-4 | MINOR | C-3 said the row `none` is offered on a narrowed list while the word "matches `none` (fuzzy, as a tag)"; the code matches the word as typed, case-sensitive: `non` offers the row and `Non`, `NON`, `nonE` do not. The rows pinned two other cases alone (`NONE`, `None`) | fixed after round 1, closed round 1 |
| F-2 | 1 | none (the record) | MINOR | M-7 counts the copy of the file of the user 330 lines in its step 4 and 331 in its step 5: two counts (the newlines; the elements of the split), neither wrong, and the record did not say so | fixed after round 1, closed round 1 |
| F-3 | 1 | none (the spec) | MINOR | The census row "The keys of a candidate the door reads" named `rg -n 'hashmap-get candidate' src/tlisp/core/completion/vertico.tlisp` as the source of its count 1 → 2; that search answers five lines on main and six at the head (every key read in the file): the count is of the keys `vertico-insert` reads | fixed after round 1, closed round 1 |

## Measured before round 1

What was measured to write the spec, on main `ebe5516d5` (the worktree clean, 2026-12-26 from 14:00).
One line by measure: what was measured, by what command, what was observed. A sentence that a round
finds without a measure is measured in that round: its row joins this section and names the round.
A row is not changed. The probes are under `GRADE/907/probes/` and their logs under `GRADE/907/logs/`
(not committed); every run went through `scripts/run-bounded.ts` by `GRADE/907/one-here.ts`, with a
private HOME, TMPDIR and socket. The lock of the machine was held by `COMP905` (its chain of the end,
taken 13:33:47) when the first probe ran; one file is not heavy and no lock was taken.

- **M-1 — the file of the user, read and copied, never written** (2026-12-26 at 14:06:42, the clock
  read first). `~/Documents/md-journal/tmax-task.md`: 15,631 bytes, modified 14:01:05, its sha256
  beginning `3b92466e5f87dac7`; copied with `cp -p` to
  `~/.cache/tmax-tabs/work-907-tag-prompt/user-file/tmax-task-2026-12-26.md` and compared with `cmp`
  (equal). `wc -l` 330; `rg -c '^#{1,6} '` 86 headings; 76 carry one of `todo next doing parked
  landed` as a tag; `rg -o '#[A-Za-z0-9_-]+' | sort -u | wc -l` 83 distinct words after a hash, among
  them the numbers of issues (`#839`, `#911`, …) and the scope tags `tmax` and `word`; `rg -c
  '#none\b'` 0: no heading carries `none` as a tag. The file is LIVING (the lead works in it): a count
  of it names the hour of its copy. How many tags the VIEW knows on it is read at the head (C-13).
- **M-2 — what the prompt of the tags does today, in an editor of the process** (`GRADE/907/probes/
  measure-main.test.ts`; the log `GRADE/907/logs/measure-main-7.log`, its lines `M-2…`). The fixture is
  that of the rows of #900 (two files, seven tasks; the view knows `todo next doing completed
  cancelled tmax errand learning`), the first task `## fix the parser crash #todo #tmax`. Observed:
  1. (M-2a) The table for `""`: `whole-list` false, no candidate. For `" "`: `whole-list` true, the
     eight tags, each value ` todo` and the like. For `"todo ta"`: one candidate, `tmax`, its value
     `todo tmax`; for `"no"`, `"none"`, `"non"`: none.
  2. (M-2a) `markdown-datatable-parse-tags`: `""` → `("ok" ())`; `"  "` → `("ok" ())`; `"none"` →
     `("ok" ("none"))`; `"#none"` → `("ok" ("none"))`; `"todo none"` → `("ok" ("todo" "none"))`;
     `"NONE"` → `("ok" ("NONE"))`. Today `none` is a tag as any new word.
  3. (M-2b) `t`: the input `todo tmax`, the selection `-1`, eight candidates, `total-count` 0; the
     message on the line of the prompt `0/8`; no row marked in the view. One Backspace at a time:
     `todo tma` (one candidate `tmax`, the cursor on it, `1/1`), `todo tm`, `todo t` (four
     candidates, `1/4`), `todo ` (eight, `-1`, `0/8`), `todo` (eight, `-1`), `tod` (one, `0`,
     `1/1`), `to`, `t` (four), **`""`: no candidate, the selection `-1`, `No match`.** A blank typed
     over the empty input: the eight tags are back, their values ` todo` …; the blank erased: none
     again. `Tab` and `Down` with the input empty: nothing changes. **So the list closes when the
     input becomes empty and nothing is offered until a character is typed again.**
  4. (M-2c) A blank typed over the empty input (the whole list under it), `Up` to no row, Enter: the
     question of a heading with no state tag opens (`No state tag: the heading is no task any more and
     leaves the view. y writes it; anything else changes nothing: `); nothing is written before `y`;
     `y` and Enter: the line on the disk is `## fix the parser crash`, the view holds six tasks, the
     history `(" ")`. (M-2c2) `g`, `t` on the task the cursor fell to (`todo learning`), nine
     Backspace, Enter: `todo` is written to that heading and kept in the history. The steps `t`,
     Backspace … Enter on an input that is EMPTY were not driven as such in the process: Enter on
     the blank alone (step 4) is the same door, and M-3 holds the empty input in the real client.
  5. (M-2d) `t`, `Down` seven times, `Tab`: the input `todo tmax errand` (a tag not in the input is
     added). `Down`, `Tab` on `todo`, a tag already in the input: the input `todo tmax errand todo` —
     **Tab adds it again**; Enter writes `## fix the parser crash #todo #tmax #errand` (a word given
     twice is written once). `todo tmax ta`: one candidate, `tmax`, under the cursor; Enter on it
     writes the tags the heading already has. No candidate carries an annotation: the table answers
     `""` for every row, and nothing tells a tag already in the input from the others.
  6. (M-2e) `g`, `t`, nine Backspace, `none` typed: no candidate, `No match`, the selection `-1`;
     Enter: the question of no state tag opens (the answer `none` alone would make the heading no
     task). On main the word is a tag: `y` would write `## fix the parser crash #none`.
  7. (M-2f) Two rows marked (`j`, `x`, `j`, `x`: `read the chapter #todo #learning` and
     `call the bank #next #errand`, which share no tag): the first line of the view `Marked: 2
     rows`; `t`: the prompt `Tags of 2 rows (2 files not open in the editor: no undo): `, the input
     `""`, **no candidate, `No match`**; Escape: the first line of the view still `Marked: 2 rows`.
- **M-3 — the same in a REAL client** (`GRADE/907/probes/measure-main-client.test.ts`; the log
  `GRADE/907/logs/measure-main-client-1.log`; a daemon of the probe on a socket of its own under a
  private HOME, the client in a pseudo-terminal of 100 x 30; each step read once the screen stopped
  changing; the screens are in `GRADE/907/logs/measure-main-client.txt`, each row with the codes of
  its runs). Observed:
  1. At `t`, before a key: the line of the prompt on the row 20, `Tags (1 file not open in the
     editor: no undo): todo tmax` and `0/8` at its right end; the eight tags on the rows 21 to 28,
     each with no code (no face); the status line on the row 29. No row is marked.
  2. After nine Backspace: **the list is gone**; the line of the prompt has moved down to the row
     28, `Tags (1 file not open in the editor: no undo):` and `No match` at its right end. `Down`
     and `Tab`: the screen does not change.
  3. Enter: the prompt closes (the screen of the question was not read: the printer of the probe
     looks for a line that begins `Tags` or `No state tag`, and the question of the confirm is drawn
     otherwise; M-2, step 4, holds it in the process). Escape: back in the view.
  4. `t` again, `Down`: the row `todo` carries the background `48;5;21` (the blue of a selected row)
     and the message reads `1/8`. `Tab` on `todo`: the input `todo tmax todo` — the tag is added
     again; the cursor on no row.
  5. The look of an annotated row, read on the prompt of the refile (`R`): `daily.md` then two blanks
     and `not open: no undo`, on the same row, with no code on either run in this capture. So the
     mark of this piece will stand two blanks after the tag, on the row (Q-10 (a)).
- **M-4 — whether the annotation a table writes on a candidate is kept through the session**
  (`GRADE/907/probes/measure-annotator.test.ts`; the log `GRADE/907/logs/measure-annotator-3.log`).
  A table of the probe writes `MARK` as the annotation of its candidate; asked through
  `editor/completion/completion-all-completions`: under a category with no annotator (`probe-907-none`)
  the annotation is `""`; under `markdown-datatable-tags` (no annotator on main) `""`; under
  `markdown-datatable-refile` (its annotator) `not open: no undo`. So **a table's own annotation is
  overwritten by marginalia unless an annotator of its category answers it**
  (`src/tlisp/core/completion/marginalia.tlisp`, `marginalia-annotate-candidate`; the lesson of
  fikra/skills in `docs/learnings.md`). The annotator of the refile, asked by hand with a candidate
  that carries an extra key, reads its extra key (`kept`): a candidate keeps the keys a table gives it.
  The keys of a candidate of the tags today: `value display annotation spans annotation-spans`. Two
  facts of the interpreter, for the door: `hashmap-get` of a key a hashmap does not hold answers nil
  (`or` falls to the next); `hashmap-set` of nil KEEPS the key in `hashmap-keys`, and `member` over
  the keys tells it; an empty string held is TRUTHY (`(or "" "fell")` answers `""`). So the door may
  read the `insert` of a candidate with `or` alone: a candidate without the key, or with nil held,
  takes its value, and an `insert` that is the empty string (a tag toggled off an input of one word)
  stays the empty string.
- **M-5 — the census, read on main `ebe5516d5` at 14:22** (the searches of the spec, run as
  written): the functions of the module 222; its variables 26; the functions of vertico 12; the
  tables that answer `list-from-start` 3; the keys of the view 24; the `(interactive)` of the module
  12; the calls of `marginalia-register-annotator` under `src/tlisp` 6 (8 lines with the export and
  the definition); the frozen list of the markdown functions 390 lines; the callables of the editor
  1833 (`test/unit/tlisp-repl-393.test.ts`, its row of the count); the rows of #860 51, of #900 31,
  of #852 24. The files that name the functions of the prompt of the tags: `test/unit/
  markdown-datatable-860.test.ts`, `test/unit/markdown-datatable-900.test.ts`,
  `test/unit/markdown-datatable-862.test.ts`, `test/unit/tlisp-repl-393.test.ts` and
  `test/unit/command-docstrings-429.test.ts`; the playbooks `tmax-use/tests/datatable-860.tmax-use.ts`
  (192 lines; its lines 123 to 132: the empty answer that asked) and `tmax-use/tests/
  datatable-900.tmax-use.ts` (203 lines; its line 193: Tab ADDS the tag as the next word).
- **M-6 — what the first probes of this tab got wrong, that nothing they printed is used where it
  was wrong.** (1) `perl -0pi -e` with `$/` in the replacement text: under `-0` the record separator
  is the NUL byte, and `$/` in a replacement became ONE RAW NUL in the probe (`rg` then took the file
  for a binary one: "found \0 byte around offset 13224"); found with `od -c`, put back by a Bun
  script that refused any other state (`GRADE/907/fix-nul.ts`), and `GRADE/907/no-control-bytes.ts`
  reads every probe of this tab before it runs. (2) The labels of the steps of M-2b said 4 to 9 for six
  Backspace: read as three swallowed keys for a quarter of an hour; the probe
  `probe-backspace.test.ts` (`logs/probe-backspace-5.log`) measured that one Backspace deletes one
  character in five setups, and the labels were wrong, not the editor. (3) The first printer of the
  real client took the first frame where the input held no `todo`, which was a frame between two keys
  (`tod`, then `to`): a screen is read once it STOPS changing. (4) The question of the confirm is not
  found by a line that begins with its words: it was read in the process alone. The logs of the
  wrong runs are kept (`measure-main.log` to `measure-main-6.log`, `probe-backspace.log` to `-4`): a
  log is never written over.

- **M-7 — the head in a REAL client** (2026-12-26 at about 15:02; `GRADE/907/probes/measure-head.test.ts`;
  the log `GRADE/907/logs/measure-head-2.log`; the screens `measure-head-a.txt`,
  `measure-head-a-short.txt`, `measure-head-b.txt` under the same folder). A daemon of the probe on a
  socket of its own under a private HOME, the client in a pseudo-terminal; each step read once the
  screen stopped changing; the code that of `4eee9fe70`. Observed:
  1. (a) The fixture of the rows, on a terminal of 100 x 30. At `t`: the line of the prompt on the
     row 19, `9/9` at its right end; the rows 20 to 28: `todo`, two blanks, `chosen` (the run
     `  chosen` carries the code `2`, a dim face); `next`, `doing`, `completed`, `cancelled` with no
     code; `tmax  chosen`; `errand`; `learning`; `none`, two blanks, `remove every tag` (dim). **So
     the mark stands two blanks after the tag, in a dim face (SGR 2); nothing else on the row
     changes.** After nine Backspace: the same nine rows, no `chosen`, no row marked, `9/9`. `Down`:
     the row `todo` carries the background `48;5;21` (the blue of a selected row). `Tab`: the input
     `todo`, its row `chosen`. `Down` four times: `cancelled` under the cursor; `Tab`: the input
     `todo cancelled`, the row `cancelled  chosen`. One Backspace: `todo cancelle`, ONE row under the
     prompt (`1/9`), its matched part in bold and underlined (`1`, `4`) over the blue. Nine more: the
     input empty, the whole list back.
  2. (a, the row `none`) `Down` nine times from no row: the ninth row (`none`) under the cursor, its
     annotation dim over the blue. `Tab`: the prompt has moved to the row 27 (one row under it), the
     input `none`, `1/9`, the row `none  remove every tag` under the cursor. Enter: the question (its
     line is not found by the printer of the probe, which looks for a line that begins with its
     words; the screens of the copy of the file of the user hold it, step 5). `y`, Enter: the status
     line `Tags written to 1 heading`; the first line of `daily.md` is `## fix the parser crash`.
  3. (s) The same fixture on a terminal of 80 x 12: the line of the prompt on the row 1, nine rows
     under it (the eight tags and the row `none`, the ninth), the status line on the row 11; the
     input emptied: the same nine rows with no mark.
  4. (b) **The copy of the file of the user** (the copy of 14:06, copied again into the folder of the
     probe; 15,626 characters, 330 lines), the datatable on its folder with the five states the file
     carries set by the probe (`todo next doing parked landed`), on a terminal of 120 x 40. 76
     tasks. **The view knows FIVE tags: the five states** (its tasks carry no scope tag), so the
     list holds six rows with the row `none` last. At `t` on the first task of the view: the input
     `todo`, `6/6`, the rows `todo  chosen`, `next`, `doing`, `parked`, `landed`, `none  remove
     every tag` (the rows 33 to 38), the most rows shown 10. After the four characters of the input
     are deleted: the same six rows, no `chosen`, the selection `-1`. Enter: the prompt closes; **the
     copy is byte for byte what it was**; the status `Nothing was written: the answer is empty`.
  5. (b) `t`, the four characters deleted, `non` typed: ONE row under the prompt, `none  remove every
     tag`, under the cursor (`1/6`). `Tab`: the input `none`. Enter: **the question on the row 38**:
     `No state tag: the heading is no task any more and leaves the view. y writes it; anything else
     changes nothing:  No match` (the message of the empty table at its right end). `y`: the `y`
     stands in the input. Enter: `Tags written to 1 heading`. **The copy after: 331 lines before and
     after; ONE line differs** — the line 22 of the file (its index 21), `### A GitHub console over
     gh #todo` before, `### A GitHub console over gh` after; every other line equal. So C-13 holds.
  6. A line of the daemon at the stop of each client: `Client … error: read ECONNRESET` (the client
     is ended by the probe; nothing else was printed).
- **M-8 — the rows SEEN RED on the source of main** (2026-12-26 from 14:58 to 15:05; disposable
  copies of `ebe5516d5` made by `git archive` with the files of the worktree copied in, by
  `GRADE/907/on-main.ts`; the environment of the account with a private HOME, TMPDIR and socket; the
  lock of the machine was free from 15:05, read by `heavy-run.ts status`):
  1. `test/unit/markdown-datatable-907.test.ts` on the copy of main (`logs/red-on-main-piece-1.log`):
     **36 rows, 34 red, 2 green.** The two green are the two guards of what the piece keeps, read
     alone by their names (`logs/red-on-main-guards.log`: 2 pass): `anything else changes nothing: an
     empty confirm, a word that is not y, Escape, C-g` (on main the word `none` alone opens the
     question too, since it is no state tag) and `the table of the filter answers as before`. Every
     other row is red on what it asserts: the whole list under an empty input (0 candidate on main),
     the row `none`, the mark `chosen`, the `insert`, Enter on an empty input (the question opens on
     main), the manual.
  2. The playbook `tmax-use/tests/datatable-907.tmax-use.ts` on the copy of main
     (`logs/red-on-main-playbook-907.log`): red at its first list — `expected every tag under the
     input, todo and tmax marked chosen and the row none last; no row under the cursor`.
  3. The two files of rows rewritten, copied into a copy of main
     (`logs/red-on-main-rewritten.log`): `markdown-datatable-860.test.ts` 47 pass, 4 red — the
     candidates after a blank, the EMPTY input, Tab and Enter (its list for `ne`), the answer `none`
     that asks once; its two other rows rewritten (the ways out of the question; the question bound
     to its opening) are green there: guards. `markdown-datatable-900.test.ts` 24 pass, 7 red — the
     two keys of the table of `t`, the opening with every tag, Tab that adds, a word typed that
     narrows, the blank, the room, and the row of the manual.
  4. The two playbooks rewritten on copies of main: `datatable-860` red (`expected the empty answer
     closes the prompt and asks nothing, got {"open":true,"prompt":"No state tag: …`, `logs/
     red-on-main-playbook-860.log`); `datatable-900` red (`expected every tag under the input of t
     before a key, the two among the words marked chosen and the row none last`,
     `logs/red-on-main-playbook-900.log`).
- **M-9 — the rows GREEN at the head, each file alone** (`GRADE/907/one-here.ts`; the head `6384a629d`
  for the last four lines, the code being that of `4eee9fe70` from its commit): `markdown-datatable-
  907.test.ts` 36 pass (`logs/piece-7.log`, again in `head-b-1.log` and `head-c-1.log`);
  `markdown-datatable-860.test.ts` 51 pass and `markdown-datatable-900.test.ts` 31 pass
  (`logs/piece-4.log`, `head-c-1.log`); the files of the completion, 14 files exit 0
  (`logs/head-a-1.log`: minibuffer-input 7, minibuffer-exact-selection-and-annotate-memo 10,
  minibuffer-renderer 3, vertico-bulk-rows 4, vertico-marginalia-tlisp 1, tlisp-completion-framework
  2, tlisp-completion-runtime 2, mx-completion-cache 4, buffer-completion 4, file-completion 7,
  fikra-skills 16, render-minibuffer-wide 27, completion-at-point-807 46, markdown-tags-840 52);
  the datatable and the manual (`logs/head-b-1.log`, `head-c-1.log`): 826 55, 851 49, 852 31, 862
  72, manual-keys-470 6, manual-mode-keys-470 6, major-mode-docs 3, markdown-commands 33,
  buffer-index-691 31, repl-completion-839 18; the inventories and the readers of docstrings
  (`logs/piece-6.log`): editor-api-registry 12, chore44-baseline-inventory 7, command-docstrings-429
  23, tlisp-repl-393 25, and (`logs/piece-5.log`) variable-page-425 32, description-rules-447 15,
  special-forms-428 19. The playbooks at the head (`GRADE/907/e2e.ts`): `datatable-907` 1 passed
  (`logs/e2e-playbook-2.log`; the first run, `e2e-playbook-1.log`, was red on a list of the probe:
  `ROWS.slice(2)` named the second and the third rows where the first and the third had left),
  `datatable-860` 1 passed (`logs/e2e-playbook-860-head.log`), `datatable-900` 1 passed
  (`logs/e2e-playbook-900-head.log`). The three typechecks exit 0 at 14:56 (`logs/typecheck-src-1.log`,
  `typecheck-test-1.log`, `typecheck-1.log`), BEFORE the last two commits: they run again at the head
  before round 1 (the section of the round names the logs).
- **M-10 — the census at the head before round 1** (the searches of the spec, run as written): the
  functions of the module 227 (222 on main); its variables 26; the functions of vertico 12; the
  calls of `marginalia-register-annotator` 7 (9 lines with the export and the definition; 6 and 8 on
  main); the tables that answer `list-from-start` 3; the keys of the view 24; the `(interactive)` of
  the module 12; the frozen list of the markdown functions 395 lines (390 on main; read again from
  the sources by `GRADE/907/regenerate-markdown-fns.ts` with the search of the test of CHORE-44: five
  names added, none taken); the callables of the editor 1834 (1833 on main); the rows 36 in the file
  of the piece, 51 in the file of #860 and 31 in the file of #900; `git diff --name-status
  ebe5516d5..HEAD` names twelve files beside the spec and the record, none of TypeScript under
  `src/`; `git diff --stat ebe5516d5..HEAD -- src/tlisp/core/completion/vertico.tlisp`: 3 lines
  added, 2 taken. One search of the spec was too wide and is corrected in the spec: `rg -n '"insert"'
  src/tlisp` answers 42 lines, most of them the name of the mode `insert`; the search that names the
  key of a candidate is `rg -n 'candidate "insert"|"insert" \(' src/tlisp` (two lines: the door and
  the table).
- **M-11 — what the building got wrong first; each was read in what the row RECEIVED before anything
  was changed.** (1) Lists of the flex matcher written by hand: `to` was said to match two tags and
  matches one; `n` was said to match four and matches five in another order. A row of this piece
  pins what it can derive (a prefix, a whole word) and leaves to the matcher of the editor what is
  its own rule. (2) `[...].concat([a, b])` adds the two elements: the row of the list of annotations
  was written with a pair in it. (3) The door puts the cursor on the row whose VALUE is the input:
  after a Tab that puts the value of a row, the next count of arrows starts there. (4) Enter takes
  the row under the cursor: `todo none` typed reaches the accept as `none` (the row is offered for
  the word), so the refusal is for an answer as typed with no row under the cursor — C-3 says so
  since. (5) Once `#NONE` is written the completion offers it for `None` typed later: the row takes
  a fresh fixture by word. (6) A message quoted in the section of a mode of the manual must be
  printed by the code (`manual-mode-keys-470`, its row 6): the words beside the row `none` are an
  annotation, and stand in the manual without quotes (the commit `6384a629d`). (7) A scope tag alone
  asks (`#tmax` typed alone opens the question): the row answers `y`. (8) The label of a step of a
  probe says what ITS keys do: `Down` four times is the fifth row; the first run of the measure of
  the head (`measure-head-1.log`) labelled two steps wrong, and the second run is the one the record
  reads.

- **M-12 — a correction of M-7, its steps 4 and 5 (round 1, F-2).** The copy of the file of the user is counted
  two ways there: 330 LINES in step 4 (the newlines of the copy: `split("\n").length - 1`) and 331 in step 5 (the
  elements of the split by the newline, the last of them empty). Both counts are true, before the write and after
  it: the copy gained no line. The log prints both (`measure-head-b.txt`, its lines (b0) and (b9)).

## Round 1 — 2026-12-26

- **Head:** `73cd076a2`, `docs(specs): the datatable — the spec of the prompt of the tags brought up to date at the head before round 1, and the measures of the record`. **Grader:** glm-5.4[1m] (headless, read only; `GRADE/907/round-1/grade.log`: start 15:20:04, end 15:24:53, exit 0; the prompt is the first of this piece: 635 lines).
- **Verdict:** C-1 MET; C-2 MET; C-3 MET — finding 1 MINOR; C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 MET; C-9 MET; C-10 MET; C-11 MET; C-12 MET (record, M-8); C-13 MET (record, M-7); C-14 at 9. `GRADE: 9/10`. The grader wrote: "Nothing else was found against the code or the rows".
- **Coach:** `none` (a round at the bar: the loop stops at the first 9).
- **Classes:** the text of a criterion that said more than the code does (F-1); a count of a paper read two ways (F-2); a search named in a census for a count it does not give (F-3). Nothing in the code.
- **Fix after round 1 (the tab):**
  - F-1: C-3 says the row is offered "while the word being typed spells part of `none` as the word is typed (the row is no tag: the case counts)", and that a word in another case is a tag as typed. The rows follow: the row of the lists of the table takes `Non`, `NON`, `nonE`, `nOn` and `todo Non` among the words that offer no row; the row of the tags in another case takes `Non`, `NON` and `nonE`. The commits `97f4b73d3` (the rows) and `86fa372c6` (the criterion).
  - F-2: the correction is the line M-12 above (a new line; M-7 is not reworded).
  - F-3: the census of the spec names the body of `vertico-insert` as what gives its count, and the wider search with what it answers (five lines on main, six at the head). The commit `86fa372c6`.
  - Two rows the tab had named for the walk of the end were added in the same change, each red on a copy of main (`logs/red-on-main-after-round-1.log`): the docstring of the command on its new rule (C-6: no row read it), and a hash typed before a word that is not the last (C-4: a member no row held). The file holds 38 rows; `logs/piece-10.log`: 38 pass.
- **Tokens (bytes / 4):** prompt 17880, spec 7336, verdict 926, coach 0.
- **The rebase after round 1** (2026-12-26 at 15:37; main had moved twelve commits, the landing of the completion
  key): on origin/main `9f819d8b4`. The commits of the branch were renamed; by their subjects: the spec and its
  record `a286b735c` → `e6e457a05`; the change `4eee9fe70` → `39ac6982e`; the rows `386224e53` → `07b0c13b2`; the
  manual `bce7b67d6` → `4bd35180f`; the words not quoted `6384a629d` → `da8fc9695`; the lesson `e9eda6a21` →
  `474dbf71e`; the spec at the head before round 1 `73cd076a2` → `e83a5ba96`; the rows after round 1 `97f4b73d3` →
  `2094816f8`; C-3 and the census `86fa372c6` → `a2d119598`; the record of round 1 `a0243b557` → `d5fd84ed9`. The
  two commits of the manual conflicted in `docs/tmax/tmax.info` alone (the source merged by itself): the file of main
  was taken and built again from the merged source by `makeinfo --no-split`, after the tool was proven to build the
  committed `.info` of main from its own source. The delta of main shares no file of code with the piece, so the
  LIGHTER SET is the tab's.
- **The lighter set on the rebased head** (each file alone; the load of the machine 15 to 25 all along, the lock
  held by other tabs): `logs/lighter-a-1.log` (17 files: 15 exit 0) and `logs/lighter-b-1.log` (19 files exit 0);
  `markdown-datatable-907.test.ts` and `markdown-datatable-900.test.ts` were red in the first log by the default
  bound of five seconds alone — a row that builds six editors (five words in another case, then `non`), and in the
  file of #900 its first three rows; both files green alone in `logs/lighter-a-2.log` (38 pass, 31 pass). The row of
  six editors takes a bound of ninety seconds (`8c883b531`, `test(datatable): the row of the word none in another
  case builds six editors: a bound of ninety seconds`; not a retry). The playbooks `logs/e2e-lighter-playbook-907.log`,
  `-860.log`, `-900.log`: 1 passed each; the typechecks `logs/lighter-typecheck-src.log`, `-test.log`, `-whole.log`:
  exit 0. The head `8c883b531` is pushed under the own name (the stale remote branch deleted with a lease and pushed
  again). The branch was pushed at `73cd076a2` before round 1.
- **The trial of the walker of mutants** (2026-12-26 at about 15:55, under one take of the lock:
  `logs/mutations-trial-1/`): the runner proven on the control and ONE mutant (`D1`, the door that ignores the
  insert): killed by eight rows; the control of the file of the piece green (38 pass, 55 s); the file of #900 red by
  one row at the default bound of five seconds (`the room is read again at each change of the input: the terminal
  grew short while the prompt was open`, 5,560 ms under a load of 20) — a row of that piece, to file. So the walk
  reads the file of the piece alone: its control is green, and no timeout there can read as a kill. The list holds
  38 mutants (`GRADE/907/mutants-list.ts`; `--check`: every text found once in its file).

## The end — 2026-12-26 (the walk, the chain, the second rebase)

A fresh session of the tab took the piece on at 16:26 (`origin/main` had not moved: `9f819d8b4`). The runs below
are on `3c14a50da`, the head the handoff left; every log is under `GRADE/907/` (not committed). Each number here is
read from its log.

- **The launcher `GRADE/907/start-detached-x.ts`** was named by the handoff and was not on the disk: the fresh
  session wrote it at 16:30 (the kinds `walk`, `chain`, then `alone` and `lighter`).
- **The walk `w1`** (16:27:45 to 16:42:59, under one take; `logs/mutations-w1/`): the control green (38 pass, 24 s);
  the runner wrote `every mutant killed (38 of 38)`. **That line was wrong for three.** A reader written after the
  walk (`GRADE/907/read-walk.ts <label>`: is each run whole, did the editor load, which rows are red) found 39 runs
  whole, no timeout, each red name a title of the file, and 35 mutants killed by rows — and `O3`, `C2`, `C4` NO
  mutants: their replacement kept every closer of the original and dropped an opener, the module did not parse, the
  core bindings did not load (`Unexpected closing parenthesis`), and their 37 red rows said nothing. The three were
  rewritten with their parentheses kept and the same change (`GRADE/907/mutants-list.ts`); `mutations.ts --check`
  now reads each mutated `.tlisp` file with the real parser (seen red on the old three, green on the new list).
- **The walk `w2`** (16:48:02 to 16:49:31, under one take; `logs/mutations-w2/`): the control green; `O3` killed by
  12 rows, `C2` by 11, `C4` by 3. The walk changed no code and no row.
- **The chain `e1`** (one take, 16:50:06 to 18:29:34): the sweep, the full unit suite (a bound of 3 hours), the three
  typechecks, the compare by name. The load of the machine was 200 to 380 while the suite ran. The line `sweep exit 0`
  of the log of the chain is the exit of the `echo` that ends `sweep-in.sh`: the exit of the sweep is the last line
  of its own log, `# exit 1` (71 passed, 1 failed).
- **The sweep's one failure is #344** (open since 2026-11-24): `eval-47-tabs-viewport-misc.yaml`, the step `when run
  inside the tmax repo the github remote resolves`. `browse-git-github-remote` reads the `config` of the folder a
  linked worktree's `.git` names, which is not there (it is in the common folder). The playbook alone on the branch,
  in this worktree: the same step red, 0 passed, 1 failed (`logs/e1-solo-eval47-branch.log`). Alone in a PLAIN clone
  at main `6dc3a200c`, its origin at the GitHub URL: 1 passed (`logs/e1-solo-eval47-main.log`). The file of the
  primitive is the same on main and on the branch. Not the piece's.
- **The names NEW by name after the suite: 50, in 22 files.** A list of more than twenty test files is a heavy run,
  so they ran under one take: **`a2`** (18:31:29 to 18:51:56; `logs/a2-1.log`, `logs/a2-2.log`), each file ALONE on
  the branch, in the environment of the account. 21 files green; `save-as-mode-detect.test.ts` 4 pass, 1 fail. **The
  take `a1`** (18:31:02) ran nothing: `alone-in.ts`, written in the minute before, gave one array to the `spawnSync` of
  `node:child_process`, which takes the file and its arguments apart; it refused in 34 ms and the lock was given back
  (`landing/a1-alone.log`).
- **A correction: the one red row of that file is not a new name.** The tab first read it as one. The row is
  `Editor.saveFile(<file>.md) re-detects markdown-mode — the :w <file> path (BUG-77)`, and the compare lists it AS
  ON MAIN (it is in the baseline of `f87d1ea52`). Measured alone with its file: red on the baseline
  (`logs/e1-baseline-save-as-1.log`), on the main of today `9f819d8b4` (`logs/e1-main-today-save-as-1.log`) and on
  the branch a second time (`logs/e1-branch-save-as-2.log`), each 4 pass, 1 fail; by its name alone on the branch
  too (`logs/e1-branch-save-as-name-alone-1.log`). The three NEW names of that file pass in each of those runs.
- **The two names of #905** could not run alone on the tree of the baseline (the rows are younger than it): their
  file alone on the main of today `9f819d8b4`, 18 pass (`logs/e1-main-today-905-1.log`).
- **The second rebase** (2026-12-26 at 18:56; main had gained one commit, `6dc3a200c`, RFC-065: two files under
  `docs/rfcs/`, none shared with the piece): on origin/main `6dc3a200c`. The commits of the branch were renamed
  again; by their subjects: the spec and its record `e6e457a05` → `193e5cfce`; the change `39ac6982e` →
  `2904a44ca`; the rows `07b0c13b2` → `1226d3ac4`; the manual `4bd35180f` → `cc950c408`; the words not quoted
  `da8fc9695` → `e3cf6c565`; the lesson `474dbf71e` → `855d3515b`; the spec at the head before round 1 `e83a5ba96`
  → `935423c64`; the rows after round 1 `2094816f8` → `4879c340c`; C-3 and the census `a2d119598` → `70e80de22`;
  the record of round 1 `d5fd84ed9` → `0b7019a7e`; the bound of ninety seconds `8c883b531` → `1ff3bbe13`; the record
  of the first rebase `3c14a50da` → `8973e1fb6`. The tree of `8973e1fb6` differs from `3c14a50da` by those two files
  alone. The delta shares no file of code with the piece: the LIGHTER SET is the tab's.
- **The lighter set on the rebased head `8973e1fb6`** (`landing/l1-lighter.log`, 18:58:14 to 19:07:30; the load 7
  to 21; no lock: each call holds at most twenty files): the same 36 files as before, each alone — 17 of 17 and 19 of
  19 exit 0, 784 pass, 0 fail (`logs/l1-a-1.log`, `logs/l1-b-1.log`; the file of the piece 38 pass, the file of #860
  51 pass, the file of #900 31 pass); the three files of measures `datatable-907`, `-860`, `-900`: 1 passed each
  (`logs/e2e-l1-playbook-*.log`); the three typechecks exit 0.
- The branch was pushed under its own name at 19:09 (the remote branch, stale after the rebase, deleted with a lease
  and pushed again).

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause. The logs are under `GRADE/907/` (not committed);
the section "The end" above tells each run.

- **The rows SEEN red on main:** M-8 and its logs (`logs/red-on-main-piece-1.log`, `-rewritten.log`, `-guards.log`,
  `-playbook-907.log`, `-playbook-860.log`, `-playbook-900.log`); the two rows added after round 1, each red on a
  copy of main (`logs/red-on-main-after-round-1.log`).
- **Full unit suite:** once under the lock, on `3c14a50da` (16:57:39 to 18:19:50; `landing/e1-suite.log`): 10,795
  tests across 529 files, 10,707 pass, 77 fail, under a load of 200 to 380. Compared by name with the baseline of main
  `f87d1ea52` (`landing/e1-compare.log`): 27 as on main, 50 new, 5 gone. Of the 50 new names, 48 ran alone by name on
  the tree of the baseline: green; 2 are younger than that tree. The 22 files of the 50 names ran alone on the branch
  (`a2`): 21 green; the last is red by one row that is AS ON MAIN (in the baseline), and its three new names pass.
  The file of #905 alone on the main of today: 18 pass. **No row of the piece is red.** A whole suite was NOT run on
  the rebased head `8973e1fb6`: the lighter set stands in its place, the delta of main being two files of docs.
- **Sweep:** once under the lock, on `3c14a50da` (16:50:06 to 16:57:39; `landing/e1-sweep.log`): 71 passed, 1
  failed (452.53 s). The failure is the one known on main (#344), red from any linked worktree: read in "The end".
- **Mutations:** 38 of 38 killed BY ROWS on `3c14a50da` — 35 in `w1`, 3 in `w2` after the three that were no mutant
  were rewritten. Every kill is a red row in a run that ended whole (`Ran 38 tests`), with the module loaded and no
  timeout; the fewest rows that kill a mutant is 1 (A1, C3, C7, C9, M1 to M6), the most 22 (O4). No file where a
  mutant or its rows sits changed after `w2`.
- **Typechecks:** typecheck:src exit 0; typecheck:test exit 0; typecheck exit 0 — under the lock on `3c14a50da`
  (18:19:50 to 18:21:47) and again on the rebased head `8973e1fb6` (19:06:31 to 19:07:30).
- **Landing:** **Landed on main `496bc6f4b` on 2026-12-26 at 19:12:13**: the push `issue-907:main` without force,
  a fast-forward over `6dc3a200c`; the content check of the commits of the branch at exit 0 just before the push
  (`landing/check-content-1.log`, 19:11:44); no subject names the issue after a closing keyword. The remote branch,
  stale after the rebase, was deleted with a lease (at `3c14a50da`) and pushed again by its own name before the
  landing. **#907 OPEN after the push; CLOSED after the comment and the close command**: one comment (19:12:38,
  https://github.com/mekkamagnus/tmax/issues/907#issuecomment-8091569029: what changed, the checks of the end, the
  questions that stay open and what is out of the piece), then `gh issue close 907` (the state read after each:
  `CLOSED`, closed at 2026-12-26T11:12:46Z). The binary of the user is not rebuilt by the tab and the tab is not
  closed by the tab: the lead's.
