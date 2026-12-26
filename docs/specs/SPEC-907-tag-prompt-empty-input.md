# SPEC-907 — the datatable: the prompt of the tags — an empty input shows the whole list again; Enter on an empty input cancels; the row `none`; Tab toggles (#907)

Status: landed on main `496bc6f4b` on 2026-12-26 at 19:12 (the code at `2904a44ca`, the last rows at `1ff3bbe13`, the
Evidence at `496bc6f4b`), grade 9 at round 1 (glm-5.4[1m], 15:20; the three findings MINOR, text alone, fixed after
the round); the branch `issue-907` rebased on main `6dc3a200c` before the landing. **#907 CLOSED** at 19:12 by one
comment and the close command (https://github.com/mekkamagnus/tmax/issues/907#issuecomment-8091569029). The points
under Open (Q-1 to Q-10) stay proposals: none is decided by the user.

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-907-tag-prompt-empty-input.md` beside this file. This file changes only when the
goal, a criterion, a decision, the census, a point under Open, a point under "Out of this piece"
or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

In the datatable view, the prompt of the tags (`t`) shows the WHOLE list of tags under an EMPTY
input: at its opening and each time the input becomes empty again — when every character is
deleted — every tag the view knows is under the input as at the opening, the states first, with
no row under the cursor. `Enter` on an empty input CANCELS: the prompt closes and the heading
keeps its tags. The list ends with ONE more row, `none`: taken like a tag, it is the way to clear
every tag of a heading (or of each marked heading). A tag that already stands in the input is
marked `chosen` in the list, and `Tab` TOGGLES: a tag not chosen is put into the input, a tag
chosen is taken out of it. The logic is T-Lisp; nothing of TypeScript is added.

## Decisions of the user

- 2026-12-25 at about 19:20, a message to the lead (the body of the issue #907): "for the tag
  selection, if you delete all the characters a.k.a the input is empty then the whole list of tags
  should show again" (the request).
- 2026-12-25 at about 20:04 (a dialog of the lead; the first comment on #907): "1 but it should be
  addressed on how to clear tags" — to "What should Enter do on the empty input when the list is
  shown?"; option 1 said "Enter takes the empty answer: the task loses its tags". So Enter on an
  empty input CANCELS, and the piece says how every tag is cleared. The body of the issue said
  "Enter takes the empty answer as typed": that is REPLACED by this decision.
- 2026-12-25 at about 21:44 (a dialog of the lead; the second comment on #907): "1 but also how are
  we handling the multiple tag selection/deselection workflow" — to "How should every tag be
  cleared?"; option 1 said "One more row at the end of the list, `none` — remove every tag". So the
  row `none` is CHOSEN.
- The decisions of SPEC-860 that hold here, each a dialog of the lead on 2026-12-25: "Ask y once
  (Recommended)" at about 01:00 (a heading that would have no state tag asks once before anything is
  written: the row `none` goes through that question, Q-1); "Into the open buffer (Recommended)" at
  00:55 and "Write hidden rows too (Recommended)" (where a write goes and which rows it reaches).
- The toggling of `Tab` and the mark `chosen` are the proposal of the lead (the second comment on
  #907), built on: the user decided the row `none` and did not decide them (Q-2).

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | **An EMPTY input shows the WHOLE list.** When the input of the prompt of `t` is empty, or holds blanks alone — at the opening when the rows marked share no tag, and after every character of the input is deleted — the list under it is the WHOLE list, as at the opening of the prompt of the filter: every tag the view knows (the state tags, in the order of the list; then the scope tags of the scan, in the order of first appearance), one tag a line with no part matched and no annotation, then the row `none` (C-3); NO row is under the cursor. On that list the keys are those of any whole list (SPEC-900, C-3): `Tab` with no row does nothing, the first `Down` goes to the first tag, `Tab` on a row puts the tag into the empty input, and the list is cut to the room. The message on the line of the prompt counts the rows of the whole list (`9/9` on the fixture of the unit rows: eight tags and the row `none`). The candidates of the table for an empty input are the whole list: each value is the tag alone | `test/unit/markdown-datatable-907.test.ts`: the table for `""` and `" "` (its two keys; its rows, their order, their values); `t` after nine Backspace and after the last word and its blank are erased; a blank typed over the empty input and erased again; the message on the line of the prompt; the room; the playbook: the screen after every character is deleted |
| C-2 | **`Enter` on an empty input CANCELS.** With an input that is empty or holds blanks alone and NO row under the cursor, Enter closes the prompt: no file, no buffer, no heading, no mark and no row of the view changes; the editor is back in the view, its mode and its cursor as after `C-g`; the answer is not kept in the history; the status line says `Nothing was written: the answer is empty`. The question of a heading with no state tag (SPEC-860, C-11) is NOT asked for an empty answer any more: it is asked for an answer of scope tags alone, as before, and for `none` (C-3) | the same unit file: the rows of Enter on the empty input (the prompt closed; the file as it was, compared as bytes; the rows of the view; the cursor; the mode; the history; the message), of Enter on a blank alone, of Enter on the empty input with rows marked (the marks kept; the first line of the view) |
| C-3 | **The row `none` clears every tag.** The list ends with ONE more row, `none`, after every tag: on the whole list, and on a narrowed list while the word being typed spells part of `none` as the word is typed (the row is no tag: the case counts — `non` offers it, `Non` does not); its annotation reads `remove every tag`. It is taken like a tag: `Tab` on the row makes the input `none`, and Enter on the row, or Enter when the input is `none` (a `#` typed before the word is dropped), asks ONCE — the question of a heading with no state tag, `No state tag: the heading is no task any more and leaves the view. y writes it; anything else changes nothing: ` — and `y` writes NO tag to the heading: the line of the heading is its text without any tag, the row leaves the view as any row without a state tag does, and `u` gives the line back where the write went through a buffer (SPEC-860, C-7 and C-8). Anything else, `C-g` and `Escape` change nothing. An answer that REACHES the accept with `none` among other words (`none todo`; `todo none` with the cursor on no row) is REFUSED with the word named: nothing is written and the prompt opens again with the answer; the word is never written as a tag by this prompt. With the row `none` under the cursor (the last word being typed spells part of it, as `todo non`) Enter takes the ROW: the answer is read as `none` and the question opens. `none` is read as spelled by its row: the word in another case (`NONE`, `None`, `Non`, `NON`) offers no row and is a tag as any new word is, written as typed with the words it stands among (measured on main, the record, M-2a) | the same unit file: the row `none` in the candidates (the last; on the whole list; on a narrowed list; not when the word does not spell part of it as typed), its annotation through the session; `none` typed, `Tab` on the row; the question, `y`, the line on the disk and in a buffer, the rows of the view, the cursor, undo; anything else, Escape, `C-g`; `none todo`, `todo none` and `#none todo` refused; the word in another case a tag, and no row `none` under it; `#none` read as `none`; a heading whose tags hold `none` (Q-7); the history |
| C-4 | **`Tab` toggles; a tag already in the input is marked `chosen`.** A tag that stands among the whole words of the input — before the last word, or the last word itself when it is that tag; whatever its case; a `#` typed before it does not count — is marked in the list: the annotation `chosen` beside it, on the whole list as on a narrowed one; the other tags and the row `none` carry no mark. `Tab` on a tag NOT chosen puts it into the input as before (in place of the word being typed, or as the next word). `Tab` on a tag ALREADY chosen TAKES IT OUT, wherever the word stands: every word of the input that spells the tag is removed and the word being typed stays. The prompt stays open and nothing is written until Enter. Enter does not take a tag out: with a row under the cursor it takes that tag into the words as before (a tag already among them changes nothing), with no row it takes the words as typed (Q-2) | the same unit file: the candidates of the table (`todo tmax`: the annotation through the session, by tag; `todo tmax ta`; a tag typed as `Tmax`; `todo #tmax`; the last word a chosen tag), the rows of Tab on the whole list (a tag not chosen added; a chosen tag taken out: the first word, the last word, both; the input empty after it), on a narrowed list (a chosen tag taken out and the word being typed kept; a tag not chosen put in place of the word), of Enter with a chosen tag under the cursor (nothing changes), of the message and the file after each Tab |
| C-5 | **Marked rows.** With rows marked and no tag shared, `t` opens on an EMPTY input and the whole list is under it from the start. The words of the input are the tags the marked rows share, so a tag that only SOME of them have is offered as NOT chosen: `Tab` adds it to the set every marked row gets, and `Tab` on a chosen tag takes it out of that set. With `none` as the input, the question and `y` remove every tag from EACH marked heading (in one file and in two); the marks are cleared after the write, as after any write, and kept after a cancel, after an empty Enter and after a refused answer | the same unit file: the opening with two marked rows that share nothing (the input empty; the list; no row under the cursor), the tag of one row alone offered as not chosen and added by Tab, the write to every marked row; `none` with two marked rows in one file and in two (each heading without a tag; the marks cleared); the marks kept after a cancel and after an empty Enter; the first line of the view |
| C-6 | **The door: a candidate says what `Tab` puts.** `vertico-insert` puts into the input the `insert` of the candidate under the cursor when it carries one, else its `value`, as before. A table whose candidates carry no `insert` is as on main. The logic is T-Lisp: the table of the prompt of the tags builds its candidates, the door reads one key more of a candidate; no primitive is added, nothing of TypeScript changes, no command enters M-x. The command `markdown-datatable-edit-tags` keeps its docstring on the new rule | the same unit file: the rows of the door (a candidate with an `insert` and one without, through a table of the test that answers the two keys of SPEC-900; a candidate that carries `insert` nil takes its value), of `git diff ebe5516d5..HEAD --stat` naming no file of TypeScript under `src/`; the files of the completion green (`test/unit/minibuffer-input.test.ts`, `test/unit/vertico-bulk-rows.test.ts`, `test/unit/tlisp-completion-runtime.test.ts`, the record); the four inventories and the readers of docstrings (C-11); the docstring of the command read through `describe-function-data` (its five words of the new rule) |
| C-7 | **The prompt of the filter is not changed.** `markdown-datatable-filter-table` answers as SPEC-900 lands it: an empty input is the whole list with no row under the cursor; `Tab` puts the tag under the cursor into the string; Enter with an empty input clears the filter. Its rows carry no `insert` and no annotation; the category `markdown-datatable-filter` has no annotator | the same unit file: the rows that guard it (the metadata and the candidates of `/` for `""`, `todo `, `todo`; the annotation of its rows through the session; Enter on the empty input of `/` clears the filter, as SPEC-900 lands it); `test/unit/markdown-datatable-852.test.ts` and `test/unit/markdown-datatable-900.test.ts` green, with their rows that pinned the old rule of `t` rewritten on their own purpose (named in the census and in the record) |
| C-8 | **The answer, read.** `(markdown-datatable-parse-tags "none")` and `"#none"` answer `("ok" ())`: no word, so the heading would have no tag. `todo none`, `none todo` and `#none todo` answer `("no" why)`, why naming the word. `NONE`, `None` and `non` answer `("ok" (the word))`: a tag as any new word. Every other answer is read as SPEC-860 lands it (C-4) | the same unit file: the rows of the parse |
| C-9 | **Measured through the client door of the harness: the playbook of the datatable.** `tmax-use/tests/datatable-907.tmax-use.ts`, by the capture of the daemon (the renderer the client of the terminal shares), on a screen of 80 x 30: `t`, then every character deleted: the whole list is UNDER the line of the input again, above the status line, no row under the cursor, and the row `none  remove every tag` last; a tag of the input shows `chosen` beside it; `Down` and `Tab` on a tag not chosen put it into the empty input and its row shows `chosen`; `Tab` on a chosen tag takes it out and the mark goes; Enter on the empty input closes the prompt, the status line says why, and the file keeps its heading; `Tab` on `none`, Enter, the question, Escape: nothing changes; `y`: the heading loses its tags; in a buffer that holds the file the line changes there and `u` gives it back; two rows marked and `none`: each heading loses its tags, the marks are cleared. The LOOK of the mark on a screen of the real client in a pseudo-terminal: the tag, two blanks, the words `chosen` (or `remove every tag`) in a dim face (SGR 2); the same list on a terminal of 12 rows: nine rows, the row `none` the ninth; the screens are kept (the record, M-7) | `tmax-use/tests/datatable-907.tmax-use.ts` green (the log `GRADE/907/logs/e2e-playbook-2.log`); the record, M-7 |
| C-10 | **The manual.** The section "The edit of the tags" of `docs/tmax/tmax.texinfo` says: the whole list is under an empty input, at the opening and when the input is emptied; no row is under the cursor while the list is whole; Enter on an empty input writes nothing and closes the prompt; a tag already in the prompt is marked `chosen`; `Tab` toggles; Enter does not take a tag out; the row `none` at the end of the list, the question and what `y` writes; `none` with other words is refused. The words that said the opposite are gone (`An empty prompt offers no candidate`; the empty answer among those that leave the heading no task). Its `.info` is built from it | a row of the unit file that reads the chapter and the `.info`; the rows of the manual of #860 and #900 green |
| C-11 | **The inventories.** The module exports ONE name more, `markdown-datatable-tags-annotation` (the annotator of its category: an annotation is kept through the session only by an annotator of the category, measured in the record, M-4). The four inventories green at the head (`test/unit/editor-api-registry.test.ts`, `test/unit/chore44-baseline-inventory.test.ts`, `test/unit/command-docstrings-429.test.ts`, `test/unit/tlisp-repl-393.test.ts`); the files that read every docstring green (`test/unit/variable-page-425.test.ts`, `test/unit/description-rules-447.test.ts`, `test/unit/special-forms-428.test.ts`); a docstring names no issue and holds no backslash | the logs under `GRADE/907/logs/` (the record) |
| C-12 | The rows of the change are SEEN red on the source of main `ebe5516d5`, by name `(record)` | the record, "Measured before round 1" |
| C-13 | **The file of the user** on a COPY, read and copied, never written: `t`, every character deleted: the list is back with the tags the copy knows; `none`, the question, `y`: one heading loses its tags and every other line of the copy is equal to the line before; Enter on an empty input: the copy is byte for byte what it was `(record)` | the record, the measure on the copy |
| C-14 | At 9: the mutation run once (every mutant killed, or a survivor measured equivalent); the full unit suite once and the sweep once under the lock, compared by name with the baseline of main; the three typechecks; the content check `(record)` | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The keys of the prompt of the tags, after this piece

| Key | Does |
|---|---|
| `Down`, `C-n` | the next row; from no row, the first tag |
| `Up`, `C-p` | the row before; from the first row of a whole list, no row |
| `Tab` | TOGGLES the tag under the cursor: not chosen, into the input (in place of the word being typed, or as the next word); chosen, out of the input. On the row `none`: the input becomes `none`. With no row under the cursor, nothing |
| `Enter` | with a row under the cursor: the tag taken into the words (a tag already among them changes nothing), or the question of `none`; with no row: the words as typed; the empty input CANCELS |
| `Left`, `Right`, `M-A` | change nothing in the input: the cursor stays where it is |
| `Backspace`, `M-p`, `M-n`, `C-g`, `Escape` | as SPEC-860 and SPEC-900 land them |

No key is bound by this piece: the six are bound in `minibuffer-dispatch-key` (`Enter` is the name
of the key; `RET` is no key).

## The census of each class

The counts are read on main `ebe5516d5`; the counts of the piece are read again at the head that
goes to round 1 and at the head that lands (the record).

| Class | Count | Where the list comes from |
|---|---|---|
| The functions of the module of the datatable | 222 on main → 227 at the head: `markdown-datatable-tags-word-names-p`, `-chosen-p`, `-without`, `-none-row` and `-annotation`, none exported but the last. The frozen list `.chore44-baseline/markdown-fns.txt` grows by five lines (390 on main → 395) | `rg -c '^\(defun ' src/tlisp/core/commands/markdown/datatable.tlisp` |
| The variables of the module | 26 on main → 26 at the head: the word `none` is spelled where it is read (a candidate, the parse, the refusal), and is no setting | `rg -c '^\(defvar ' src/tlisp/core/commands/markdown/datatable.tlisp` |
| The functions of the module of vertico | 12 on main → 12: `vertico-insert` changes in its body alone | `rg -c '^\(defun ' src/tlisp/core/completion/vertico.tlisp` |
| The keys of a candidate the door reads | 1 on main (`value`) → 2 at the head: `insert`, read by `vertico-insert` alone — the count is of the keys that function reads (its body: `rg -n 'defun vertico-insert' -A7 src/tlisp/core/completion/vertico.tlisp`); a candidate that carries no `insert` takes its value | the body of `vertico-insert` (`src/tlisp/core/completion/vertico.tlisp`). The wider search `rg -n 'hashmap-get candidate' src/tlisp/core/completion/vertico.tlisp` answers every key read in the file: five lines on main (`value`, `display`, `annotation`, `spans`, `annotation-spans`) and six at the head (round 1, F-3: the row named that search for a count it does not give) |
| The keys of a candidate of the prompt of `t` | 5 on main (`value display annotation spans annotation-spans`) → 7 at the head: `insert`, on a tag already among the words alone (what Tab puts); `mark`, on such a tag (`chosen`) and on the row `none` (`remove every tag`), read by the annotator of the category | `(hashmap-keys (nth 0 (…tags-table "todo tmax" "all-completions")))` in an editor; the row of the door in the file of the piece |
| The tables that build a candidate with an `insert` | 0 on main → 1: `markdown-datatable-tags-table` | `rg -n 'candidate "insert"\|"insert" \(' src/tlisp` answers two lines at the head: the door and the table (none on main). The search `rg -n '"insert"' src/tlisp` is too wide: 42 lines, most the name of the mode `insert` (the record, M-10) |
| The categories that have an annotator | 6 calls on main (`fikra-skill`, `markdown-datatable-refile`, `buffer`, `command`, `file`, `agent`) → 7: `markdown-datatable-tags` | `rg -n 'marginalia-register-annotator' src/tlisp` (8 lines on main: 6 calls, the export and the definition) |
| The tables that answer the two keys of the door | 3 on main → 3 (the filter, the tags, the refile) | `rg -n '"list-from-start" t' src/tlisp/core/commands` |
| The keys of the view | 24 on main → 24: none is bound | `rg -o 'keymap-set-key kmap "[^"]*"' src/tlisp/core/commands/markdown/datatable.tlisp` |
| The commands that enter M-x from the module | 12 on main → 12; the callables of the editor: 1833 on main → 1834 at the head (the annotator, a function the prompt calls by name) | the `(interactive)` of the module; `test/unit/tlisp-repl-393.test.ts`, its row of the count |
| The candidates of the prompt of `t` on an EMPTY input | 0 on main (measured, M-2) → 9 on the fixture of the unit rows (5 states, 3 scope tags, the row `none`); the message on the line of the prompt at the opening of `t`: `0/8` on main → `9/9` | the unit file; the record |
| The annotation of a row of the prompt of `t` | none on main → `chosen` on a tag among the words of the input, `remove every tag` on the row `none`; the rows of the filter: none, as before | the unit file (the rows through the session) |
| The rows of #860 and #900 the piece rewrites | in `test/unit/markdown-datatable-860.test.ts`, six rows: the row of the candidates after a blank (C-3), the row of an EMPTY input (C-3: it said that none is offered and that the empty answer asks), the row of Tab and Enter (C-3: its list for `ne` gains the row `none`), the row of the EMPTY answer that asks (C-11: it takes `none` where it took the empty answer), and two rows that keep their purpose with `none` in the place of the empty answer — the ways out of the question and the question bound to its opening (C-11). On the tree of main `ebe5516d5` the first four are red and the last two green (the answer `none` alone opens the question there too: they are guards). In `test/unit/markdown-datatable-900.test.ts`, seven rows of its describe of `t` (C-8): the two keys of the table, the opening, Tab that adds, a word typed that narrows, the blank, the room, and its row of the manual (C-10: two sentences): the seven are red on the tree of main. The playbooks `tmax-use/tests/datatable-860.tmax-use.ts` (its empty answer that asked) and `tmax-use/tests/datatable-900.tmax-use.ts` (its list of `t`, its Tab) are red on the tree of main (the record, M-8) | `git diff ebe5516d5..HEAD -- test/unit/markdown-datatable-860.test.ts test/unit/markdown-datatable-900.test.ts tmax-use/tests/datatable-860.tmax-use.ts tmax-use/tests/datatable-900.tmax-use.ts`; the logs `GRADE/907/logs/red-on-main-rewritten.log`, `red-on-main-playbook-860.log`, `red-on-main-playbook-900.log` |
| The rows of the piece | 38 in `test/unit/markdown-datatable-907.test.ts` at the head after round 1: the 36 before the round — 34 red and 2 green on a disposable copy of main `ebe5516d5` (the two green are guards of what the piece keeps: the ways out of the question of `none`, which opens on main too; the table of the filter) — and two added after round 1, each red on a copy of main too (`logs/red-on-main-after-round-1.log`: 0 pass, 4 fail with the two rows widened in the same round): the docstring of the command on the new rule (C-6), and a hash typed before a word that is not the last (C-4); and one playbook `tmax-use/tests/datatable-907.tmax-use.ts`, red on the tree of main at its first list (the record, M-8) | the logs `GRADE/907/logs/red-on-main-piece-1.log`, `red-on-main-guards.log`, `red-on-main-after-round-1.log`, `red-on-main-playbook-907.log`; the file green at the head after round 1: `piece-10.log` |
| The files of the change | twelve beside the spec and the record at the head before round 1: the module of the datatable, `vertico.tlisp`, the frozen list of the markdown functions, the manual and its `.info`, the file of rows of the piece, its playbook, the two files of rows and the two playbooks of #860 and #900, and the two files of the inventories (`command-docstrings-429`, `tlisp-repl-393`). Nothing of `src/` that is TypeScript; no primitive; no command enters M-x | `git diff --name-status ebe5516d5..HEAD` |
| The file of the user | at the copy of 2026-12-26 14:06 (15,631 bytes, modified 14:01:05; the file is LIVING): 330 lines, 86 headings, 76 task headings; 83 distinct words after a hash in its text, among them the numbers of issues; no heading carries `none` as a tag. Read at the head on a copy of that copy, in a real client, with the five states the file carries set by the probe (`todo next doing parked landed`): 76 tasks; the view knows FIVE tags, the five states (its tasks carry no scope tag), so its list holds six rows with the row `none` last, whole on a screen (the record, M-7) | the record, M-1 and M-7 |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1. The piece goes on at once on the recommended option
(the rule of the user, 2026-12-17: "Recommended options at once"). Q-1, Q-2, Q-3, Q-5, Q-6 and Q-7
are the open points of the order of the tab on their recommended options; Q-4, Q-8, Q-9 and Q-10 are
this tab's.

- **Q-1 (asks)** Whether `none` asks before it clears every tag. (a) it asks ONCE, the question of a
  heading with no state tag ("Ask y once", the decision of 2026-12-25 at about 01:00): the answer is
  explicit and the question stands between it and a heading that leaves the view — a file no buffer
  holds has no undo; (b) `y` is not asked: the row is chosen on purpose, and Enter writes at once.
  Recommended: (a). The piece goes on on (a) — C-3.
- **Q-2 (asks)** What Enter does with a tag already in the input under the cursor. (a) Enter does
  NOT take a tag out: it takes the tag into the words as before (a tag already among them changes
  nothing; the word being typed is replaced by it), and `Tab` alone takes a tag out — on main, on a
  narrowed list where a row is under the cursor from the first character, Enter on a chosen tag
  writes the tags the heading already has (measured, M-2d); (b) Enter does what `Tab` does and
  writes: with `todo tmax tma` in the prompt and `tmax` under the cursor it would drop `tmax` and
  write `tma`. Recommended: (a). The piece goes on on (a) — C-4.
- **Q-3 (asks)** `none` with other words (`todo none`). (a) refused with the word named, nothing
  written; (b) read as the answer `none`: every tag is cleared. Recommended: (a). The piece goes on
  on (a) — C-3, C-8.
- **Q-4 (asks)** The word `none` spelled in another case. (a) only `none` is the row: `NONE` and
  `None` are tags as any new word is, as on main; (b) any case reads as the row. Recommended: (a):
  the row gives the word as it is spelled. The piece goes on on (a) — C-3, C-8.
- **Q-5 (asks)** Where the row `none` is offered. (a) like a tag: on the whole list, and on a
  narrowed list while the word being typed matches it (`non` finds it): where a view knows more
  tags than the room shows (10), the last row would not be reached by the arrows — on the copy of
  the file of the user the view knows five tags, so its list is six rows and whole on the screen
  (measured before round 1, the record, M-7); with Q-1 (a) a word half typed (`no`) and Enter
  cannot clear a heading: the question stands in the way; (b) on the whole list alone: it is taken
  by `Tab` on its row or typed whole.
  Recommended: (a). The piece goes on on (a) — C-3.
- **Q-6** The list under the input `none`: the row `none` alone, under the cursor (the door puts the
  cursor on the row whose value is the input), with the tags the word matches. `Tab` on it changes
  nothing. Recommended: leave. State: open; the piece goes on so.
- **Q-7** A heading of a file that carries `none` among its tags (a `#none` written in a file). The
  scan reads it as any tag, so it is a whole tag to the prompt: the prompt opens with `none` among
  the words and the WHOLE list under them (the tag `none` marked `chosen`, the row `none` last, no
  row under the cursor), and Enter takes the words as typed, which is refused: the heading is not
  changed by accident; the tag can be taken off by hand in the file. (Measured on the head: the row
  of C-3 that opens such a heading.) Recommended: leave. State: open; the piece goes on so.
- **Q-8 (asks)** What the status line says on an empty Enter. (a) `Nothing was written: the answer
  is empty`; (b) nothing, as after `C-g`. Recommended: (a): Enter closed the prompt and a line says
  why nothing changed. The piece goes on on (a) — C-2.
- **Q-9** The message on the line of the prompt of `t`: `9/9` at the opening on the fixture (the
  rows of the whole list of how many), where main said `0/8` (its count of the whole was 0 for this
  table). Recommended: leave. State: open; the piece goes on so.
- **Q-10 (asks)** The look of the mark. (a) the annotation of the row, two blanks after the tag, in
  the face of an annotation — as `not open: no undo` stands beside a file of the refile; (b) a mark
  before the tag. Recommended: (a): the door draws an annotation as it stands; (b) changes the
  renderer every prompt shares. Measured on the screen in a real client before round 1 (the
  record, M-7): the tag, two blanks, the words in a dim face (SGR 2). The piece goes on on (a) —
  C-4, C-9.

## Out of this piece

- A key of its own to clear the tags; the saved views (#853); the live refresh (#855); the key `y`
  (#899); the list of files of the refile (#917); a change to the prompt of the filter.
- An undo for a file no buffer holds (SPEC-860, Q-2): `none` written to such a file has no undo,
  as any write there; the question of C-3 stands before it.
- A key that goes to the last row of a list in the minibuffer (`End`): on a long list the row
  `none` is reached by typing (`non`), Q-5. To file.
- A row of the file of #900 red at the default bound of five seconds under a load of 20 (`the room
  is read again at each change of the input: the terminal grew short while the prompt was open`;
  the record, the trial of the walker). To file.
- The sweep run from a linked worktree is red at one step, on main as on the branch: #344 (open),
  `browse-git-github-remote` reads a `config` that a linked worktree does not have.
- The view of a prompt is ONE for the daemon, cut to the room of the frame whose key was handled
  last (SPEC-900, its "Out of this piece").

## Where the rest is

- The record of the run: `RECORD-907-tag-prompt-empty-input.md`.
- The order of the tab: `DT907-ORDER.md` (not committed).
- The evidence (logs, measures, verdicts, coaches): `GRADE/907/` (not committed).
- The specs and the records of the pieces before: `docs/specs/SPEC-860-datatable-edit-tags.md`,
  `docs/specs/SPEC-900-tag-list-under-prompt.md` and their records.
- The design: `docs/rfcs/RFC-063-markdown-agenda.md`, section 13.6, 16.
- The issue: #907.
