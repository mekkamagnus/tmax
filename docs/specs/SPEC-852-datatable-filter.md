# SPEC-852 — the datatable, piece 2: the filter in the minibuffer (org's match string over the tags, with completion) (#852)

Status: grade 9 at round 1 (glm-5.4[1m]); the chain of the end (e2) on `3bf34c53`, on main `b7bafeb7` (unmoved under the piece); landing on main on 2026-12-24, a fast-forward of `issue-852`.

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-852-datatable-filter.md` beside this file. This file changes only when the
goal, a criterion, a decision, the census, a point under Open, a point under "Out of this piece"
or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

In the datatable view, `/` opens the minibuffer asking a MATCH STRING over the tags, in the style
of org's `org-make-tags-matcher`: `tmax` (has the tag), `-tmax` (does not), `a|b` (one of the two).
The prompt completes while you type: the state tags and every scope tag the view scanned are
offered against the LAST term of the string, fuzzy and case-insensitive; the words of the match
string (`|`, `+`, `-`, blanks) are kept and not completed. Enter applies the filter to the rows
already in memory — no second scan of the disk — and the view is drawn again in place: the rows
that do not match are not drawn, and the first line of the view says what filter stands, with the
count of what it keeps. `g` reads the files again and re-applies the filter; `\` clears it (an
empty string on Enter clears too); `q` closes the view and clears the filter with it. A match
string the grammar refuses is refused with a message naming the part; the view stays as it was and
the prompt opens again for another try.

The matcher is `(markdown-datatable-make-matcher "<string>")` → a predicate over a row
(`(row) → nil | t`); a row's tags for the matcher carry the state tag first. The grammar, the
completion and the keys are those of RFC-063 §13.4 part 1 (the issue #852), on the view piece 1
landed (`src/tlisp/core/commands/markdown/datatable.tlisp`). The logic is T-Lisp; nothing of
TypeScript is added.

## Decisions of the user

- 2026-12-22, at about 19:10 to 19:24: "The minibuffer and global todo view is most valuable
  right now." (message; RFC-063, section 13 — why this piece is the one after piece 1).
- 2026-12-22, at about 19:10 to 19:24: "Really any view can be built just form the tags."
  (message; the filter is over the tags: no free-text term over the title in this piece).
- 2026-12-22, at about 19:10 to 19:24: "let each piece land separately so that I can use it as
  things land" (message; this piece lands alone).
- 2026-12-24: the row of this piece marked `#next` in the task file of the user
  (`~/Documents/md-journal/tmax-task.md`; it is the row that starts when a tab frees).

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | **The keys.** `/` and `\` are keys of the view, bound in the keymap of the buffer under the names a press gives (measured by pressing, both in an editor of the process and through the client of the playbook): `/` opens the prompt of the filter, `\` clears. The keymap of the view holds twenty keys of its own, each to ONE command; the take-over leaves them (every other key of one press the lookup holds still answers that it is no key of the datatable); the page of the help has one line by key, the two new ones among them; the doc of the mode names them | `test/unit/markdown-datatable-852.test.ts`: the rows of the keymap (twenty, each a name a press gives; the take-over leaves `/` and `\`), the rows of each key pressed; the five rows of `test/unit/markdown-datatable-851.test.ts` that pinned the eighteen keys or the eighteen entries of the table of the manual are rewritten to twenty (the keymap row, the take-over row's bound, the candidates row, the help-page row and the row of the manual); `tmax-use/tests/datatable-852.tmax-use.ts` presses both |
| C-2 | **The prompt.** `/` opens the minibuffer: the editor goes to the mode `mx` with the focus `command`, the buffer of the view stays shown behind with its mode, and the prompt reads `Match: `. The input the prompt starts with is the filter standing, and the empty string when none stands. `C-g` and `Escape` cancel: the view keeps its rows and its filter (when one stood), and the editor is back in the state it came from | the same unit file: the rows of the open, of the initial input, of the cancel |
| C-3 | **The grammar.** The match string is read left to right: blanks are separators and are ignored around the rest; `|` splits the string into OR GROUPS; a group is one or more TERMS AND-ed. A term is an optional sign (`+` means has, `-` means has not; no sign means has) and a NAME of letters, digits, hyphens or underscores. THE SPLIT OF A RUN of name characters: when the whole run (sign left out) is a tag the view's scan carries, the run is ONE tag (the sign applies to it); otherwise the run is read org's way, at its hyphens: the first piece carries the term's sign and every piece after a hyphen is NEGATED (`tmax-work` is `tmax` AND NOT `work`; `well-being` names the one tag when the scan carries it). REFUSED, each refusal a message that names the part and its place in the string: `&`, `(`, `)`, `{`, `}`, `/`, `=`, `!`, the backslash and every other character no term can spell; a group with no terms (`|` at either end, `||`); a sign with no name after it (`-` alone) | the same unit file: the rows of the parse through `markdown-datatable-parse-matcher` and `markdown-datatable-make-matcher` (each accepted shape, each refusal with the part named), and the rows of the two readings of a hyphenated run |
| C-4 | **The matcher.** `(markdown-datatable-make-matcher "<string>")` answers a predicate over a row (a task: the hashmap the scan builds), `nil | t`. A row's tags for the matcher are its scope tags with the state tag FIRST, so a state name matches by tag. A positive term matches a tag by its exact name — the state answers to its name: a row that draws `TODO` is selected by `todo` (a row pins it); the names are read case-sensitively, as the files spell them (`todo` does not select a scope tag named `TODO`). A negated term refuses the tag. The groups are OR-ed, the terms of a group AND-ed. A term that no row can match is harmless: it selects nothing | the same unit file: the rows of the predicate (a state by its name and by its drawn word; a scope tag by its name; the case of `TODO`; negation; two groups; a term that matches nothing) |
| C-5 | **Applied in place, no second scan.** Enter applies the filter to the rows the view already holds: the redraw is built from the scan the view kept (`markdown-datatable-scanned`), and no file is read. A heading saved to the disk after the view was built is not in a filtered view (it would be, if a scan ran); it is there after `g` | the same unit file: the row that appends a heading to a file of the fixture after the build, applies a filter, reads the view (no new row), then presses `g` and reads it again (the row is there, under the filter) |
| C-6 | **The first line names the filter.** When a filter stands, the first drawn line of the view is `Filter: <string> (N of M tasks)`, N the rows the filter keeps, M the rows the scan found. Without a filter the view opens exactly as piece 1 drew it (no filter line). When the filter keeps nothing of M > 0, the view says `No task matches the filter.` under its first lines; the line piece 1 draws for a scan with no task at all stays for M = 0 | the same unit file: the rows of the first line (a filter standing; none standing; zero kept; the line of a scan with no task still there) |
| C-7 | **`g`, `\`, the empty string, `q`.** `g` reads the files of the set again from the disk and re-applies the filter standing. `\` clears the filter and draws the view again FROM MEMORY (the row proves it: a change on the disk appears only after `g`). `/` with an empty string on Enter clears the filter, as `\` does. `q` closes the view and clears the filter with it: the view opened again has no filter | the same unit file: the rows of each |
| C-8 | **The completion.** The prompt offers, as candidates: the state tags, in the order of the list, then every scope tag of the last scan, in the order of first appearance. The match is against the LAST term of the input only: the words of the match string before it (`|`, `+`, `-`, blanks) are kept word for word and are not completed; a candidate's value is the input with its last term replaced by the tag. The match of the term against a tag is fuzzy and case-insensitive (the flex matcher of the editor; the matched part is highlighted). A raw string is accepted (no require-match): `Tab` inserts the selected candidate, Enter takes the candidate under the selection or the input as typed | the same unit file: the rows of the candidates (the order; the last term only, the words kept; fuzzy; case-insensitive), the row of `Tab` through the minibuffer, the row of a raw string accepted |
| C-9 | **The history.** The strings the prompt accepts are kept under `markdown-datatable-filter-history` (the door `completing-read` already has): `M-p` and `M-n` walk them in a later prompt | the same unit file: the row that applies a string, opens the prompt again and walks the history; the row that reads `minibuffer-history-values` |
| C-10 | **A wrong string is refused at the door.** Enter on a string the grammar refuses: a message that names the part; the view keeps its rows and its filter exactly as they were; the prompt opens again with the refused string as the input, for another try | the same unit file: the rows of the refusal through the minibuffer (the message on the status, the view unchanged, the prompt open again with the string), and the playbook step |
| C-11 | **The logic is T-Lisp.** Nothing of TypeScript is added: the primitives the module asks are those the editor had. The commands that enter M-x are eight: the six of piece 1, and `markdown-datatable-filter-ask` with `markdown-datatable-filter-clear`; each of the two has the docstring a command must have. The inventories of the callables name the functions of the module the piece adds | the four inventories green at the head (`GRADE/852/logs/e2-docstrings.log`): `test/unit/editor-api-registry.test.ts`, `test/unit/chore44-baseline-inventory.test.ts`, `test/unit/command-docstrings-429.test.ts`, `test/unit/tlisp-repl-393.test.ts`; and the rows that read every docstring: `test/unit/variable-page-425.test.ts`, `test/unit/description-rules-447.test.ts`, `test/unit/special-forms-428.test.ts` |
| C-12 | **The manual.** The chapter of the datatable gains: the two keys in its table of keys, the grammar of the match string (what it takes, what it refuses), the completion (the tags and the states, the last term, fuzzy and case-insensitive), the filter line, and `\`; its examples name no path of a user's journal; its `.info` is built from it | the row of the manual in `test/unit/markdown-datatable-852.test.ts` (written after round 1, F-5) and the row C-19 of #851 in `test/unit/markdown-datatable-851.test.ts`, which reads the table of the keys of the chapter; `test/unit/manual-mode-keys-470.test.ts`, `test/unit/manual-keys-470.test.ts`, `test/unit/major-mode-docs.test.ts` green |
| C-13 | **Measured in a real client through the playbook.** `tmax-use/tests/datatable-852.tmax-use.ts`: `/` opens the prompt; a string typed with the candidates shown; Enter filters the rows — the rows drawn are compared against the rows the view drew before the filter, kept line for line (a list is proven against the list it replaces); `\` clears; a wrong match string is refused with the view unchanged and the prompt back | `tmax-use/tests/datatable-852.tmax-use.ts` green |
| C-14 | **The proof of the filter is the rows.** On the fixture of the unit file, for every match string the rows try, the rows drawn are exactly the tasks the matcher keeps: the expected values are written in the row from the table of the fixture, never read from the code of the view. And on a COPY of the file of the user (read and copied, never written), the same, line for line, for a set of strings over its tags, with the counts the first line names `(record)` | `test/unit/markdown-datatable-852.test.ts`: the rows of the proof; the record, the measure of the file of the user |
| C-15 | The rows of the change are SEEN red on the source of main `b7bafeb7`, by name `(record)` | the record, "Measured before round 1" |
| C-16 | At 9: the mutation run once (every mutant killed); the full unit suite once and the sweep once under the lock, compared by name with the baseline of main; the three typechecks; the content check `(record)` | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The keys of the view, after this piece

| Key | The command | Does |
|---|---|---|
| `/` | `markdown-datatable-filter-ask` | the prompt of the filter, with completion |
| `\` | `markdown-datatable-filter-clear` | the filter cleared, the view drawn from memory |
| the eighteen of piece 1 | unchanged | SPEC-851, "The keys of the view" |

## The census of each class

The counts of the module are read on main `b7bafeb7` (piece 1 landed); the piece's own counts are
read again at the head that goes to round 1, and at the head that lands (the record).

| Class | Count | Where the list comes from |
|---|---|---|
| The functions of the module | 97 as landed → 114 at the head: the 17 of the piece (`markdown-datatable-draw`, which splits the build from the drawing the keys of the filter share, and 16 of the filter) | `rg -c '^\(defun ' src/tlisp/core/commands/markdown/datatable.tlisp`; the seventeen names are the lines the regenerated `.chore44-baseline/markdown-fns.txt` adds (271 → 282) |
| The variables of the module | 17 as landed → 21 at the head: the filter standing, the scan the view kept, the folders of that scan, and the name of the history (the census as first written said three; the round-1 grader read four at the head, F-4) | `rg -c '^\(defvar ' src/tlisp/core/commands/markdown/datatable.tlisp` |
| The keys the keymap of the view holds | 18 written in the module as landed → 20 (`/`, `\`), each to ONE command | `rg -o 'keymap-set-key kmap "[^"]*"' src/tlisp/core/commands/markdown/datatable.tlisp` answers 20 |
| The commands that enter M-x | 6 as landed → 8 (`markdown-datatable-filter-ask`, `markdown-datatable-filter-clear`); the eight `(interactive)` of the module. The callables of the editor: the 1784 after #839 p3 item 3 → 1791 at the head (the seven exports of the piece and `minibuffer-history-drop-last`, which the fix of round 1 exports) | the `(interactive)` of the module; `COMMANDS_OF_852` and `OF_852` in `test/unit/command-docstrings-429.test.ts`; the count in `test/unit/tlisp-repl-393.test.ts` (both green at the head) |
| The rows of #851 the piece rewrites | five: the keymap row, the take-over row's bound, the candidates row (`/` leaves the list of the not-keys: it is a key now), the help-page row, and the row of the manual (its table of the keys) — all green at the head (49 pass) | `git diff b7bafeb7..HEAD -- test/unit/markdown-datatable-851.test.ts` |
| The histories of the minibuffer | 43 names of a history on main → 44 at the head (`markdown-datatable-filter-history`). The census as first written said two, from one file read by eye: wrong; the count is the search's | `rg -o --no-filename '"[a-z0-9-]+-history"' src/tlisp | sort -u | wc -l`, on main by `git grep -o -h` at `b7bafeb7` |
| The categories that have a list of styles of their own | 2 as landed (`file`, `buffer-index`) → 3: `markdown-datatable-filter`, whose list is EMPTY (the table filters by its last term itself; the styles of the editor would filter by the whole input). The other categories take the styles of the editor and are not counted by this search. The census as first written named `command` among them: it has no list of its own | `rg -n 'completion-set-category-styles' src/tlisp` at the head and on main |
| The tags of the file of the user | 6 distinct at the copy of 2026-12-24 16:4x: `tmax`, `next` (state), `todo` (state), `parked`, `doing` (state), `landed`; none with a hyphen; 44 headings carry a state tag under the default list | the record, M-1 |
| The functions of the piece outside the module of the datatable | 1, in `src/tlisp/core/completion/minibuffer.tlisp`: `minibuffer-history-drop-last` (exported; the fix of F-2) | `git diff b7bafeb7..HEAD -- src/tlisp/core/completion/minibuffer.tlisp` (13 lines added, 1 changed) |
| The rows of the piece | 31 in `test/unit/markdown-datatable-852.test.ts` (23 written one by one and 8 made by the table `KEPT` of the proof), and one measure in the harness of tmax-use (`tmax-use/tests/datatable-852.tmax-use.ts`) | the log of the file under `GRADE/852/logs/e2-docstrings.log`: 31 pass |
| The files of the change | 13 beside the spec and the record: the module, the module of the minibuffer, the frozen inventory of the markdown functions, the manual and its `.info`, the file of rows of the piece, the playbook, the five-row change in the rows of #851, and three files of the inventories (`command-docstrings-429`, `tlisp-repl-393`, `special-forms-428`) | `git diff --name-status b7bafeb7..HEAD` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1. The piece goes on at once on the recommended option.

- **Q-1 (asks)** The grammar of the match string. (a) `tag`, `-tag`, `a|b` as the issue names
  them, `+tag` with it, `&` and parentheses refused with a message that names the part (org takes
  them; a later piece may); (b) the whole grammar of org now. Recommended: (a). The piece goes on
  on (a) — C-3.
- **Q-2 (asks)** A state word as a tag. (a) `todo` matches the state `#todo` AND the state word
  TODO (the rows draw `TODO`, not `#todo`); the names are read case-sensitively, as the files
  spell them; (b) matching case-insensitive everywhere. Recommended: (a). The piece goes on on
  (a) — C-4.
- **Q-3 (asks)** Where the known tags come from. (a) from the files the view scanned at its last
  rebuild, in the order of first appearance, with the state tags first; no second scan of the
  disk; (b) a scan of its own for the prompt. Recommended: (a). The piece goes on on (a) — C-8.
- **Q-4 (asks)** The history of the match strings. (a) kept, the door the agenda prompt already
  has (`completing-read`'s history); (b) none. Recommended: (a). The piece goes on on (a) — C-9.
- **Q-5 (asks)** A wrong match string. (a) refused with a message that names the part; the view
  stays as it was; the prompt stays open for another try, with the string as input; (b) refused,
  the prompt closed, nothing applied. Recommended: (a). The piece goes on on (a) — C-10.

## Out of this piece

- The digits `1`–`9` narrowing by a level, the saved views and the menu `v`: #853.
- The marks `x` / `X` and the edit of tags: #860. The refile: #862. The live refresh: #855.
- A key that opens the view from the normal mode: #856. The wrap inside tables: #842.
- `&`, parentheses, `{regexp}`, the state syntax after `/`, `LEVEL=` and `FILE=` in the match
  string: org takes them; this piece refuses each with a message, and the grammar door
  (`markdown-datatable-parse-matcher`) is where a later piece takes them.
- The `&` of the order's open point 1 is refused in this piece; the issue's `{regexp}` with it.
  A hyphen tag the scan carries is spelled as itself (`well-being`); the split rule of C-3 is
  what keeps that and org's `tmax-work` true at once.

- **A defvar whose docstring holds a backslash escape** is held by the environment of its module under another text
  than the parser reads its literal: V-3 of #425 (`test/unit/variable-page-425.test.ts`) goes red for it. Observed on
  the two defvars of this piece that held one (the record, "After round 1"); the readers were not read. To file.
- `test/unit/markdown-module-boundaries.test.ts` is red on main `b7bafeb7` (AC11.1 pins a count of 131 where main holds
  271; AC11.2 wants seven modules where the aggregator loads `datatable` too): two of the 23 names of the baseline.
- The playbook `tmax-use/playbooks/eval-47-tabs-viewport-misc.yaml` is red on main `b7bafeb7` alone too (the record of
  #851 names it on `7e3f8379`): its step "when run inside the tmax repo the github remote resolves". The one failure of
  the sweep of each chain of this piece. To file.
- The baseline of a head of main was ended ONCE by the limit of a suite in the runner (40 minutes): the first `make`
  of `b7bafeb7` was ended at the limit and wrote nothing; the second took 33 minutes
  under the lock and wrote it. The load of the machine was read in neither run. For the lead (RFC-060).
- The budget row of #807 (`test/unit/completion-at-point-client-807.test.ts`: "a key with the popup open adds less
  than 20 ms … at 500 rows") was red ALONE ONCE on the branch, at a load of 16 falling (the record, Evidence); green in
  the six runs after on the branch and in the six on the tree of main. The piece touches nothing of the completion at
  point.

## Where the rest is

- The record of the run: `RECORD-852-datatable-filter.md`.
- The order of the tab: `DT852-ORDER.md` (not committed).
- The evidence (logs, measures, verdicts, coaches): `GRADE/852/` (not committed).
- The design: `docs/rfcs/RFC-063-markdown-agenda.md`, section 13.4 (part 1), 13.5, 16.
- The issue: #852. The spec of piece 1 and its record: `docs/specs/SPEC-851-*.md`,
  `docs/specs/RECORD-851-*.md`.
