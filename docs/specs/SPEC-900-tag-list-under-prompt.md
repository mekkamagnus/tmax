# SPEC-900 — the datatable: the list of tags under the prompt of `/` from the start, and the door of the minibuffer that serves it (#900)

Status: grade 9 at round 1 (glm-5.4[1m]); `t` wired through the door at the rebase by the word of the lead (2026-12-25, 08:29); the chain of the end on `57333ee0` (its base `2dbfee8d`) and the lighter set on `ea4cf00d` (its base `c9dde429`), the head that lands less the spec and the record; landing on main on 2026-12-25.

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-900-tag-list-under-prompt.md` beside this file. This file changes only when the
goal, a criterion, a decision, the census, a point under Open, a point under "Out of this piece"
or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

In the datatable view, `/` opens the prompt of the filter WITH THE LIST OF TAGS UNDER THE INPUT,
before anything is typed: every tag the last scan knows, the states first, one tag a line. The user
does not have to know the tags: they are on the screen. The list narrows while the last term is
typed (the completion of #852, unchanged) and it comes back whole when a new term begins (after a
blank, `-`, `|`, `+`) or when the last term is erased. While the list is whole no row is under the
cursor: the first arrow down goes to the first tag. `Down`, `Up`, `C-n` and `C-p` move in the list;
`Tab` puts the tag under the cursor into the input without applying the filter; Enter with a row
under the cursor applies the filter of that string, and Enter with no row applies the input as
typed (an empty input clears the filter, as before). The list never takes the screen: it is cut to
what the terminal holds under the input.

The mechanism is ONE door of the minibuffer, for every prompt over a known set: a completion table
answers two keys in its metadata, and the prompt shows its whole list from the start, keeps the
cursor off a whole list and cuts the list to the room. The prompt of the filter is the first table
through the door. The edit of the tags (`t`, #860) takes the same list through the same door: its prompt opens
with every tag under the tags of the task, and `Tab` adds a tag as the next word. The logic is T-Lisp; nothing of
TypeScript is added.

## Decisions of the user

- 2026-12-25, at about 03:00, a message to the lead: "It would be more convient if '/' would start
  of with the input box and a list of tags below it so that the user wouldn't have to think of all
  the tags that are available" (the request).
- 2026-12-25: "Tag only" (a dialog of the lead; the comment on #900): a line of the list shows the
  tag ALONE. The count of rows by a tag was the recommendation of the lead and was NOT taken: it is
  not drawn.
- 2026-12-25: "Arrows move, Tab takes (Recommended)" (a dialog of the lead; the comment on #900):
  the arrow keys and `C-n` / `C-p` move in the list; `TAB` puts the tag under the cursor into the
  input; Enter then applies the filter.
- 2026-12-25: "Same list for t (Recommended)" (a dialog of the lead; the comment on #900): the
  edit of tags opens the same list from the start; one door of the minibuffer serves both prompts.
- 2026-12-25: "Before piece 5 (Recommended)" (a dialog of the lead; the comment on #900): where
  the piece stands in the queue.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | **The list from the start.** `/` opens the prompt and, BEFORE any key, the list is on the screen UNDER the input line: every tag the last scan knows — the state tags, in the order of the list, then the scope tags of the scan, in the order of first appearance — one tag a line, the tag ALONE (no count, no annotation, no part highlighted). The input is empty and no row is under the cursor. On the prompt line the message says how many tags MATCH of how many the view knows: `8/8` at the opening and `4/8` for `t` on the fixture of the unit rows. (On main it said `No match` at the opening and, on a narrowed list, the row under the cursor of the rows shown (`1/3` for `t`): the table offered nothing for the empty input, so the count of the whole was 0. Round 1 of the record named that change of a narrowed list, F-1.) | `test/unit/markdown-datatable-900.test.ts`: the rows of the session at the opening (the candidates, their order, their display, their annotation; the selection); the rows of the screen at the opening in a real client; `tmax-use/tests/datatable-900.tmax-use.ts`: the screen read before a key |
| C-2 | **Narrows while the last term is typed; whole again when a term begins.** A typed term narrows the list as #852 landed it (fuzzy, case-insensitive, against the LAST term, the matched part highlighted; the words of the match string before the term are kept in the value). An input whose last term is empty — the input empty, or ending right after a word of the match string: a blank, `\|`, or a sign (`-`, `+`) that follows a blank or `\|` (a hyphen glued to a word is part of its run of name characters, as #852 lands it: `todo-` is one term) — offers EVERY tag again, each whole; the value of a candidate is the input with its last term completed by the tag (the sign of the term kept). Erasing the last term gives the whole list back | the same unit file: the rows of the candidates for `""`, `"todo "`, `"todo |"`, `"todo -"` and `"todo +"` (every tag; the value: the input with the tag after it), the narrowing for `"t"`, and the way back by Backspace; the playbook: the list narrowed, then whole again |
| C-3 | **No row under the cursor while the list is whole.** At the opening, after a new term begins and after the last term is erased, the selection is the prompt (no row). `Down` and `C-n` then put the cursor on the FIRST tag; `Up` and `C-p` from no row leave it there. `Tab` with no row under the cursor changes nothing. Enter with no row under the cursor applies the input as typed: the empty input clears the filter, as before; a string ending after a word of the match string is applied or refused by the grammar of #852, as before | the same unit file: the rows of the selection (at the opening; after a blank; after Backspace), of each key, of Enter at the opening (the filter cleared, the prompt closed) |
| C-4 | **A tag is taken from the list.** `Down`, `Up`, `C-n`, `C-p` move in the list (a row is marked as selected in the view). `Tab` puts the tag under the cursor into the input and the prompt STAYS OPEN: the filter is not applied. The input then holds the words before the term and the tag; the list narrows to the tags that term matches, with that tag under the cursor. Enter applies the filter of the input, as #852 lands it (the first line of the view names it; the rows are those the matcher keeps) | the same unit file: the rows of the keys on the whole list (the selection moves; the selected row of the view), of Tab (the input, the prompt open, the filter unchanged, the candidates after it), of Enter after Tab (the first line, the rows kept); the playbook: the arrows, Tab, Enter |
| C-5 | **The filter is not changed.** The grammar, the matcher, the refusal, the history, `g`, `\` and `q` are those of SPEC-852 at its landing (the message of the prompt line is the one thing that reads otherwise: C-1). A narrowed list keeps its cursor on its first row after the input changes, as #852 lands it; a prompt opened with a filter standing starts with that string as its input, its list narrowed to it and the tag under the cursor | `test/unit/markdown-datatable-852.test.ts` green, with its rows that pinned the empty term rewritten (named in the record); the same unit file of this piece: the rows of the opening with a filter standing and of the narrowing with its cursor |
| C-6 | **One door of the minibuffer.** A completion table that answers `list-from-start` in its metadata opens its prompt through the door: (a) WHEN THE INPUT CHANGES — at the opening and at each new input — no row is under the cursor when the metadata of the table, asked with that input, answers `whole-list`; a refresh that changes nothing in the input (`M-A`, `Left`, `Right`) leaves the cursor where the user put it, on a whole list as on a narrowed one; (b) the prompt shows at most the room (C-7). The door is for a prompt that ALLOWS INPUT: a prompt that requires a match always has a row under the cursor, on a whole list too (no row is a state such a prompt never had). A table that answers neither key opens its prompt as before: M-x, find-file and every other prompt behave as they do on main. The logic is T-Lisp (`src/tlisp/core/completion/minibuffer.tlisp`, the table of the filter): no TypeScript is added, no primitive is added, no command enters M-x | the same unit file: the rows of a table of the test that answers the two keys (the selection on a whole list; on a narrowed one; a refresh that changes nothing in the input; a prompt that requires a match), the rows of a table that answers neither (the selection on its first row after the input changes, `max-visible` 10); the files of the completion green, named in the record (`test/unit/minibuffer-input.test.ts`, `test/unit/minibuffer-exact-selection-and-annotate-memo.test.ts`, `test/unit/minibuffer-renderer.test.ts`, `test/unit/vertico-bulk-rows.test.ts`, `test/unit/vertico-marginalia-tlisp.test.ts`, `test/unit/tlisp-completion-framework.test.ts`, `test/unit/tlisp-completion-runtime.test.ts`, `test/unit/mx-completion-cache.test.ts`, `test/unit/buffer-completion.test.ts`, `test/unit/file-completion.test.ts`) |
| C-7 | **The room.** A prompt opened through the door shows at most the LESS of `vertico-count` (10) and what the terminal of the frame holds: its rows less two (the input line and the status line), one less when the tab bar is shown; and one row at least. The number is read at the opening and at each change of the input. The tag under the cursor is always visible: when the cursor leaves the window the window follows | the same unit file: the rows of `max-visible` on a terminal of 30 rows (10), of 12 (10), of 11 (9), of 9 (7), of 6 (4), of 4 (2), of 3 (1), with two tabs (one less each time, one row at least), read at the opening and after a change of the size; the rows of the window around the cursor; the real-client rows on a terminal of 11 rows: the input line on the screen, the rows under it, the status line last |
| C-8 | **`t` takes the same list, by the same door.** (Built at the rebase of the piece, by the word of the lead of 2026-12-25 at 08:29: #860 is on main.) The table of the prompt of the tags (`markdown-datatable-tags-table`) answers the two keys. Its list is WHOLE while the last word of the input is a whole tag the view knows — so the list is under the input from the opening of the prompt, which starts with the tags of the task as words — and while the last word is empty after a blank or a hash; an input that is empty offers none, as SPEC-860 lands it (its answer is asked before anything is written). On the whole list every tag is offered with no part matched, no row is under the cursor (Enter takes the answer as typed) and `Tab` ADDS the tag under the cursor as the next word; the list is whole again after the tag is taken. A word being typed narrows the list as SPEC-860 lands it (fuzzy, case-insensitive, the tag under the cursor on the first row) and `Tab` REPLACES that word. The room (C-7) cuts the list of `t` as the list of `/` | `test/unit/markdown-datatable-900.test.ts`: the describe of `t` (the table and its two keys; the opening with every tag and no row, Enter writing nothing; Tab adding a tag, Enter writing it; a word typed narrowing and Tab replacing; the blank; the room); the playbook: `t` shows the same list, Tab adds a tag; the walk: the mutants W1 to W6 of the wiring `(record)` |
| C-9 | **Measured in a real client through the playbook of the datatable.** `tmax-use/tests/datatable-900.tmax-use.ts`: `/` opens the prompt and the list is on the screen BEFORE a key, under the input line and above the status line, in the order of the tags; the arrows move in it; `Tab` puts the tag into the input and the filter is not applied; Enter filters (the rows drawn are compared with the rows the match string keeps, written from the tables of the fixture); a typed term narrows the list and a blank brings it back whole; `C-g` leaves the view as it was | `tmax-use/tests/datatable-900.tmax-use.ts` green |
| C-10 | **The manual.** The section of the filter of the datatable in `docs/tmax/tmax.texinfo` says: the list of tags is under the input from the start (what a line shows: the tag alone; the states first); no row is under the cursor while the list is whole, and the arrows and `C-n` / `C-p` put the cursor in it; `Tab` puts the tag under the cursor into the input and the filter is not applied until Enter; Enter with no row applies the input as typed; the list narrows with the last term and comes back whole when a term begins; the list is cut to the room. The words that said the opposite are gone. Its `.info` is built from it | a row of the unit file that reads the chapter and the `.info`; `test/unit/markdown-datatable-852.test.ts` (its row of the manual) green |
| C-11 | **The inventories.** The four inventories green at the head: `test/unit/editor-api-registry.test.ts`, `test/unit/chore44-baseline-inventory.test.ts`, `test/unit/command-docstrings-429.test.ts`, `test/unit/tlisp-repl-393.test.ts`; and the files that read every docstring: `test/unit/variable-page-425.test.ts`, `test/unit/description-rules-447.test.ts`, `test/unit/special-forms-428.test.ts` | the logs under `GRADE/900/logs/` (the record) |
| C-12 | The rows of the change are SEEN red on the source of main `ce3bf118`, by name `(record)` | the record, "Measured before round 1" |
| C-13 | At 9: the mutation run once (every mutant killed); the full unit suite once and the sweep once under the lock, compared by name with the baseline of main; the three typechecks; the content check `(record)` | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The keys of the prompt of the filter, after this piece

| Key | Does |
|---|---|
| `Down`, `C-n` | the next tag in the list; from no row, the first tag |
| `Up`, `C-p` | the tag before in the list; from the first row of a list shown from the start, no row |
| `Tab` | the tag under the cursor into the input, the words before the term kept; the prompt stays open. With no row under the cursor, nothing |
| `Enter` | with a row under the cursor, the filter of that string; with no row, the input as typed (the empty input clears the filter) |
| `Left`, `Right`, `M-A` | change nothing in the input: the cursor stays where it is, on a whole list as on a narrowed one |
| `Backspace`, `M-p`, `M-n`, `C-g`, `Escape` | as #852 lands them |

No key is bound by this piece: the six are bound in `minibuffer-dispatch-key` (`Enter` is the name
of the key; `RET` is no key).

## The census of each class

The counts are read on main `ce3bf118`; the counts of the piece are read again at the head that
goes to round 1 and at the head that lands (the record).

| Class | Count | Where the list comes from |
|---|---|---|
| The functions of the module of the datatable | 114 on main `ce3bf118`; on main `2dbfee8d` (the landing of #860) the module holds what #860 added; the piece adds ONE at the rebased head: `markdown-datatable-tags-whole-p`, not exported (its other changes are inside `markdown-datatable-filter-candidates`, `markdown-datatable-filter-table`, `markdown-datatable-tags-candidates` and `markdown-datatable-tags-table`). The frozen list `.chore44-baseline/markdown-fns.txt` grows by that one line (read at the head: the record) | `rg -c '^\(defun ' src/tlisp/core/commands/markdown/datatable.tlisp`; `git diff --name-status origin/main..HEAD` names the frozen list |
| The variables of the module of the datatable | 21 on main → 21 at the head | `rg -c '^\(defvar ' src/tlisp/core/commands/markdown/datatable.tlisp` |
| The functions of the module of the minibuffer | 29 on main → 32 at the head: `minibuffer-room`, `minibuffer-whole-p` and `minibuffer-selection-at-input`, none exported (30 at the head of round 1: the fix of F-2 and F-3 added the two that say where the cursor goes when the input changes) | `rg -c '^\(defun ' src/tlisp/core/completion/minibuffer.tlisp` |
| The keys of the metadata of a table that the minibuffer reads | 2 on main (`category`, `preview`) → 4 at the head: `list-from-start`, read ONCE at the opening (the door); `whole-list`, read at each refresh of a session opened through the door | `rg -n 'completion-metadata-get' src/tlisp/core/completion/minibuffer.tlisp` |
| The tables that answer the two keys | 2 at the rebased head: `markdown-datatable-filter-table` (the prompt of `/`) and `markdown-datatable-tags-table` (the prompt of `t`, wired at the rebase) | `rg -n '"list-from-start" t' src/tlisp/core/commands` answers two lines, one by table |
| The sessions that take the door on main → at the head | 0 → 1 prompt: `/` in the datatable | the tables above |
| The candidates of the prompt of `/` on an EMPTY input | 0 on main (measured, M-1: `No match`) → every tag the scan knows: 8 on the fixture of the unit rows (5 states, 3 scope tags), 13 on the fixture of the playbook, 5 on the copy of the file of the user at the measure (its tasks carry no scope tag) | the unit file, the playbook, the record |
| The keys of the prompt the piece binds | 0 new; 6 read by the rows: `Down`, `Up`, `C-n`, `C-p`, `Tab`, `Enter` | `minibuffer-dispatch-key`, `src/tlisp/core/completion/minibuffer.tlisp` |
| The commands that enter M-x from the module | 8 on main → 8 at the head | the `(interactive)` of the module; `COMMANDS_OF_852` in `test/unit/command-docstrings-429.test.ts` |
| The rows of #852 the piece rewrites | two: the row of the candidates whose last term holds no letter (it pinned that they offer none; its title and its comment too), and one sentence of its row of the manual (the Enter of a narrowed list) | `git diff ce3bf118..HEAD -- test/unit/markdown-datatable-852.test.ts` |
| The rows of the piece | 31 in `test/unit/markdown-datatable-900.test.ts` (23 at the head of round 1; the fix of the round added two and an assertion; the wiring of `t` added six; four are guards of what the piece keeps and are green on a main without the door — the three of M-2 and the row of a prompt that requires a match, which always has a row under the cursor: 27 red of 31 on the tree of `c9dde429`, the record, the section of the chain on the rebased heads), and one measure in the playbook `tmax-use/tests/datatable-900.tmax-use.ts`, which reads the list of `t` too | the log of the file under `GRADE/900/logs/` at the rebased head: 31 pass |
| The files of the change | eight beside the spec and the record at the rebased head: the two modules, the manual and its `.info`, the file of rows of the piece, the playbook, the file of the filter (two of its rows) and the frozen list of the markdown functions (one line). Nothing of `src/` that is TypeScript; no primitive; no command enters M-x | `git diff --name-status origin/main..HEAD` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1. The piece goes on at once on the recommended option.

- **Q-1 (asks)** Where the list is drawn. (a) under the input box: measured, the minibuffer draws
  its rows under its input line in the three frontends (`src/client/tui-client.ts`,
  `src/render/capture-frame.ts`, `src/steep/assam.ts`), and its block ends on the line above the
  status line; the minibuffer is never the last line of a screen, so "the list above the prompt"
  does not arise; (b) another place. Recommended: (a), which is the place the user asked for.
  State: the piece goes on on (a); said to the user in a line of the tab.
- **Q-2 (asks)** When no row is under the cursor. (a) each time the list is WHOLE: at the opening,
  after a new term begins and after the last term is erased — one rule; a narrowed list keeps its
  cursor on its first row, as #852 lands it; (b) at the opening alone. Recommended: (a). The piece
  goes on on (a) — C-3.
- **Q-3 (asks)** The room. (a) the less of 10 and the rows of the terminal less two, one less
  with the tab bar, for the prompts opened through the door alone; (b) the same for every prompt.
  Recommended: (a) in this piece: (b) changes M-x and every other prompt on a short terminal and
  is a point to file. The piece goes on on (a) — C-7.
- **Q-4 (asks)** `t` and #860. (a) this piece builds the door and wires `/`; the table of `t` is wired by this tab
  at its rebase when #860 is on main by then; (b) this piece branches from the head of #860 and lands after it.
  Recommended: (a). DECIDED 2026-12-25 at 08:29: the lead, on the `WAITING FOR THE LEAD` of the tab, took (a) for
  the user's decision of 03:09 ("Same list for t (Recommended)"): the table of `t` is wired in this piece, with
  the chain sized to what changed (TAGS900-ORDER.md, the block of 08:29). The two points of the wiring went to
  the user in the line of the tab of 08:24 with their recommended options, and the piece went on on them: the
  list of `t` is whole while the last word is a whole tag or empty after a blank or a hash; `Tab` adds the tag.
  2026-12-25 at 03:4x: its head `12124c47` on `origin/issue-860`, its chain of the end in the
  queue of the lock). (a) this piece builds the door and wires `/`; the table of `t` is wired by
  this tab at its rebase when #860 is on main by then, else by an issue filed from this piece;
  (b) this piece branches from the head of #860 and lands after it. Recommended: (a): the order
  of the tab names main as the base, and the head of #860 can still move. The piece goes on on
  (a) — C-8.
- **Q-5** The order of the tags: the states first, as the list of the state tags names them, then
  the scope tags in the order of first appearance — the order of the completion as #852 lands it.
  Recommended: leave. State: open; the piece goes on so.
- **Q-6** The history of the match strings (`M-p`, `M-n` of #852): untouched; a history walk puts
  a string in the input and the list narrows with it or comes back whole when the string ends
  after a word of the match string. Recommended: leave. State: open; the piece goes on so.
- **Q-7 (asks)** `/` pressed while a filter stands. (a) as #852 lands it: the prompt starts with
  the standing string as its input, and the list under it is narrowed to that string (one tag,
  under the cursor) — the whole list comes back when a blank is typed or the string erased;
  (b) the prompt starts with an empty input and the whole list, the standing filter forgotten
  until Enter. Recommended: (a): Enter at once keeps the filter, as before. The piece goes on
  on (a) — C-5.

## Out of this piece

- The count of rows by a tag on a line of the list: the user chose "Tag only".
- The popup at point in the minibuffer (#848): what this piece shares with it is the keys of a
  list (the arrows, `C-n` / `C-p`, `Tab`) and nothing else. This piece keeps the completion stack
  of the minibuffer (the list of rows of vertico) and changes one table and the door that reads
  it; the popup at a point of the minibuffer, its trigger and what it does for M-x and the other
  prompts are #848's.
- The view of a prompt is ONE for the daemon: a second frame of another size, looking at the same open prompt, sees the list cut to the room of the frame whose key was handled last (the room is read in the scope of the frame whose key is handled: `src/server/frame-terminal.ts`; a frame of its own always gets its own room). On a second frame shorter than the list its input line can be lost. Round 1 named it (F-4). To file.
- The same cut to the room for every prompt of the editor (M-x, find-file, …) on a terminal of
  12 rows or fewer: this piece cuts the prompts opened through the door alone (Q-3). To file.
- The refile (#862), the saved views (#853), the live refresh (#855).
- The prompt of `t` when the task has no tag to share (an input that is empty): SPEC-860 lands that none is offered, so that the empty answer asks before anything is written; the piece keeps it.

## Where the rest is

- The record of the run: `RECORD-900-tag-list-under-prompt.md`.
- The order of the tab: `TAGS900-ORDER.md` (not committed).
- The evidence (logs, measures, verdicts, coaches): `GRADE/900/` (not committed).
- The design: `docs/rfcs/RFC-063-markdown-agenda.md`, section 13.4 (part 1), 16. The spec of the
  filter and its record: `docs/specs/SPEC-852-datatable-filter.md`,
  `docs/specs/RECORD-852-datatable-filter.md`.
- The issue: #900. The issue of the edit of tags: #860.
