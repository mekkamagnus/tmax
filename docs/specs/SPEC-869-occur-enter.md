# SPEC-869 — Enter in the `*Occur*` list goes to the line of the match (#869)

Status: landed on main on 2026-12-27 at about 11:40 (the head of the branch at its push; the code at `5678fcc26`, the last rows at `19a3112b8`, the Evidence at `1a0710078`, the record of round 2 at `d3d19f4f6`), grade 9 at round 2 (glm-5.4[1m], 10:01; every criterion met; four findings MINOR fixed at the bar). The branch `issue-869` stood on main `47bc8fb1a` and was rebased on main `9ef7ce59f` before its runs of the end. The loops, the chain, the walks and the runs alone are in the record, under "Evidence".

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-869-occur-enter.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

In the buffer `*Occur*`, in the normal state of the editor, a press of `Enter` on a row of the
listing goes back to the buffer where the search was made, with the cursor on the line of the match
that the row shows. Before the piece the module of occur bound `RET` in the normal state of every
buffer, a name no press gives: the key handler names the key `Enter`, no press reached the row, and
`Enter` in the list only said `Unbound key: Enter`.

The key is now a key of the keymap of `*Occur*` alone (the keymap `occur`, made and attached by
`occur-ensure-keymap`, as the buffers of grep and dired have theirs): no table of the states holds
it, and in any other buffer `Enter` is bound to nothing, as it was. It acts in the normal state
alone; in the insert state of the listing `Enter` makes a new line, as in any buffer. The manual of
the editor tells the key, and the playbook of occur presses it with real keys.

The change was begun by the build engine (its run `ce0355f1`, 2026-12-25); a tab took it on, read
every hunk and finished it. No line of TypeScript changes: all editor logic is T-Lisp.

## Decisions of the user

- 2026-12-25, about 21:44 (a dialog of the lead, on #869; the comment of the lead at 21:46):
  **"1 but we need to iterate on what went wrong with the engine workflow as well"** — the change
  the build engine made for this bug is handed to a tab, which finishes the checks and grades it as
  usual; the faults of the workflow of the engine are iterated on apart.
- 2026-12-17, 13:12 (the word of the user, the rule of the orders): **"Recommended options at
  once"** — a question no longer stops a piece: the tab goes on at once on the recommended option
  and the lead brings the questions to the user.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | In `*Occur*`, in the normal state, a press of `Enter` — the carriage return and the line feed, the two bytes a terminal gives — on a row of the listing switches to the buffer where the search was made and puts the cursor on the line that the row shows, whatever row is under the cursor; on the first line of the listing, which has no number, the status line says `occur-jump: no line number on this line` and the listing is not left; a count typed before the key is not used (the cursor goes to the line of the row) and is not cleared | `test/unit/occur-enter-869.test.ts` rows 1, 2, 8, 9 (an editor of the process; the keys pressed by `handleKey`) |
| C-2 | The key is a key of the keymap of `*Occur*` alone: `key-binding-resolve` answers `("buffer" "occur" "command" "(editor/commands/occur/occur-jump)")` for `Enter` in the listing (and for the old spelling `RET`, asked under the name of the handler); in the buffer where the search was made `Enter` is bound to nothing (the status line says `Unbound key: Enter`, the cursor does not move) and that buffer has no keymap; no table of the states holds a row under `RET` in the sources of the core, and no file under `src` binds `occur-jump` with `key-bind` | the same file, rows 3, 4, 6; `git grep -n '"RET"' -- src`: five lines after the piece — two bindings of fikra (Open, Q-6), a comment and two examples in `src/editor/api/documentation.ts` |
| C-3 | The keymap is there whenever the listing is, and it is made ONCE: `occur` asks for it each time it shows the listing; a second `occur` (from the listing or from the file) leaves what the keymap holds unchanged, and a key added to the keymap of the listing is still there and still acts; when the buffer of the listing is killed and the listing is made again, `Enter` still goes back | the same file, rows 5, 7, 13 |
| C-4 | The other states of the editor do not change: in the insert state of the listing `Enter` makes a new line and moves the cursor exactly as it does in a plain buffer that holds the lines of the listing, and the listing is not left; in the visual state `Enter` is bound to nothing (`Unbound key in visual mode: Enter`) and nothing moves | the same file, rows 10, 11; the record, M-3 (the real client) |
| C-5 | Through the REAL client — the terminal client of the repository in a pseudo-terminal, on a private daemon, a real file, every key written to the terminal — the listing made, `Enter` on the FIRST row of the list shows the file with the cursor on the line of the first match, each time it is pressed after an eval and a wait of another length; and a row of the sweep presses the key with real keys: in the listing it returns to the file on its first line, in the file it says `Unbound key: Enter` and the cursor does not move `(record)` | the record, M-3; `tmax-use/playbooks/eval-33-occur.yaml` (the six steps after "the key Enter on a match line, pressed as a terminal gives it"), run by the sweep |
| C-6 | The readers that pinned the row that left the state follow it: the page of the function `occur-jump` names no key under its title and the list of `M-x` names none in its brackets (the page of a function and the list do not read the keymap of a buffer); the description of `occur-jump` says the key (the rule R3 of #447 holds, and its row says where the key is found); the page of the mode in `*Occur*` lists the key ONCE, spelled as the handler names it, with the name of the command; the keymap `occur` is classed once among the keymaps of the buffers of no major mode; the row of #445 that needed a row under `RET` in the state makes its own witness; the comment of `keymap-local.test.ts` that spoke of the row of occur says that it is gone | `test/unit/description-rules-447.test.ts`, `test/unit/key-names-448.test.ts`, `test/unit/mode-page-445.test.ts` (C5), `test/unit/manual-mode-keys-470.test.ts`, `test/unit/keymap-local.test.ts`; `test/unit/occur-enter-869.test.ts` row 12 |
| C-7 | The manual of the editor: the table of the keys of the normal state has no item for the old spelling; the item of `SPC s o` tells the listing (its first line, a second `occur` in the same buffer, an empty pattern, the cursor on the first match, a pattern that matches nothing, the prompt) and the key — what it does, that it is a key of that buffer in the normal state alone, what `Enter` does in the insert state of the listing, the message of a line without its number and of a listing with no source buffer recorded, and where `Enter` is bound to nothing (in any other buffer where neither a keymap nor a major mode binds it) —; every sentence of that item is held by the code or by a row; `docs/tmax/tmax.info` is the build of `docs/tmax/tmax.texinfo` (`makeinfo --no-split`, byte for byte, its tag table with the rest) | `test/unit/manual-keys-470.test.ts`, `test/unit/manual-mode-keys-470.test.ts`; rows 8, 9, 10, 4, 15 and 14 of `test/unit/occur-enter-869.test.ts`; the steps of `tmax-use/playbooks/eval-33-occur.yaml` that read the first line of the listing, a second `occur` and a pattern that matches nothing; `src/tlisp/core/commands/occur.tlisp` (the prompt carries the last pattern); the record, M-4 (the build compared) |
| C-8 | The new rows of the piece are SEEN red on main `47bc8fb1a`, where the fix is not, by name; the rows that are green there are the guards of the two other states and the row of the keymap of another buffer `(record)` | the record, "Measured before round 1", M-1 and M-13 |
| C-9 | At 9: the mutation run once (every mutant killed, every mutated file parsed before the walk); the full unit suite once and the sweep once under the lock, each failure that is new by name run alone on the branch and on a tree of main before it is called new, compared by name with the baseline of main `f87d1ea52` (the nearest ancestor that has one); the three typechecks `(record)` | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a commit
of its own that says why.

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The bindings written under `RET` or `TAB` in `src` on main `47bc8fb1a` | 4: `commands/occur.tlisp:194` (`key-bind`, the row of this piece), `fikra/chat.tlisp:209` and `:225` and `fikra/threads.tlisp:237` (`keymap-set-key`). After the piece: 3, the three of fikra (Open, Q-6) | `git grep -nE '"(RET\|TAB)"' 47bc8fb1a -- src` (two lines more are a comment and two are examples in `src/editor/api/documentation.ts`) |
| The keymaps made under `src` | 22 calls of `editor/keymaps/keymap-init` in 20 files after the piece (21 in 19 before it): the one that is new is `occur` | `git grep -c 'editor/keymaps/keymap-init "' HEAD -- src`, and the same at `47bc8fb1a` |
| The keymaps of the buffers of no major mode | 9 after the piece (8 before): `occur` is added to `KEYMAPS_OF_NO_MAJOR_MODE` of `test/unit/manual-mode-keys-470.test.ts` | the table of that file |
| The occurrences of `occur-jump`, outside the specs and their records | 40 on main in 15 files; 44 on the head in 16 (the manual and its build name it once less each, `description-rules-447` once more, the new file of rows 5 times). No file of TypeScript changes | `git grep -o 'occur-jump' 47bc8fb1a -- src docs/tmax test tmax-use ':!docs/specs'`, and the same at `HEAD` |
| The rows of `key-bind` in `commands/occur.tlisp` | 1 after the piece (`SPC s o` for `occur-prompt`); 2 before | `git grep -n 'key-bind ' HEAD -- src/tlisp/core/commands/occur.tlisp` |
| The interactive commands of the module | 3 (`occur`, `occur-jump`, `occur-prompt`), before and after: `occur-ensure-keymap` is neither interactive nor exported; the piece adds 0 primitives, 0 callables, 0 modules, 1 defun | `git grep -n '(interactive)' HEAD -- src/tlisp/core/commands/occur.tlisp`; `git diff 47bc8fb1a..HEAD --stat -- src` (one file) |
| The rows of the new file of rows | 15: the six of the engine and nine of the tab; 12 red on main `47bc8fb1a`, 3 green there (the guards of the insert state and of the visual state, and the row of the keymap of another buffer) | the record, M-1 and M-13 |
| The steps the playbook of occur presses with real keys | 6 new steps after the step "cursor landed on the first matching source line"; two of them press `<Enter>` (one in the listing, one in the file); the step that tells the listing was left reads the FILE of the buffer (the listing has none) and the two that read the line compare it whole | `tmax-use/playbooks/eval-33-occur.yaml` |
| The files of the piece | 12 at the head: the change (10 — one module of T-Lisp, six files of rows, one new; the manual and its build; one playbook) and its two papers (the spec and the record) | `git diff --stat 47bc8fb1a..HEAD` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1. The points 1 to 5 and their recommended options are
the lead's (the order of the tab); the piece is built on each recommended option.

- **Q-1 (asks)** Where `Enter` is bound for the list. (a) In the keymap of the buffer `*Occur*`
  alone, as the buffers of grep and dired do; (b) in the table of the normal state, for every
  buffer. Recommended: (a). Built on it (C-2).
- **Q-2 (asks)** The states of that key. (a) The normal state alone: in the insert state of
  `*Occur*` `Enter` is a newline, as in any buffer; (b) the insert state too. Recommended: (a).
  Built on it (C-4), measured through a real client (the record, M-3).
- **Q-3 (asks)** `Enter` in a plain buffer in the normal state. (a) Bound to nothing, as today;
  (b) bound to something. Recommended: (a). A row guards it (C-2).
- **Q-4 (asks)** The name in the binding. (a) `editor/commands/occur/occur-jump`, the name with its
  module, as dired and grep write theirs; (b) `occur-jump`. Recommended: (a). Built on it: the
  page of the mode in `*Occur*` names the command with its module (C-6).
- **Q-5** The other keys of the list (lines of context, the region alone, …): the six follow-ups
  #874 to #879 and the own mode of the list (#863). Recommended: not this piece.
- **Q-6 (asks)** The check the issue asks for (its point 2): a binding written under a name no
  press gives (`RET`, `TAB`, …) is refused, or stored under the name the key handler gives. The
  same fault stands in three places of fikra, measured (the record, M-5): in `*Fikra*` a press of
  `Enter` says `Unbound key: Enter` where the keymap holds `RET` → `fikra-follow-link`, and `Tab`
  the same where it holds `TAB`. (a) A piece of its own: the three names are repaired at once
  (one word in each), and a check at the two doors of every binding (`key-bind`,
  `keymap-set-key`) is built with its rows; (b) the check is part of this piece; (c) the check
  alone, in no piece. Recommended: (a) — the check changes the door of every binding of the
  editor, a blast radius of its own, and the repair of the three names must not wait for it. Not
  built here. State: open.
- **Q-7 (asks)** `occur` asked by name (`M-x occur`) ends in an error: `(occur)` answers `lambda
  expects 1-1 arguments, got 0` (the record, M-6), and `SPC s o`, the key of its prompt, ends in the
  marginalia error
  that #614 names (seen again through the real client, the record, M-3). The issue says "`M-x
  occur` on a pattern". (a) An issue of its own: `occur` asked by name opens the prompt of
  `occur-prompt`; (b) nothing. Recommended: (a). Not built here. State: open.

## Out of this piece

- The own mode of occur and the row engine (#863); the six follow-ups of the list (#874 to #879);
  `q` in `*Occur*`, which begins the record of a macro today (the record, M-2).
- The error of the prompt of occur (`SPC s o`): #614.
- The three bindings of fikra written under a name no press gives (Open, Q-6; the record, M-5).
- `key-binding-resolve` answers nil for the name `Return`, which `src/editor/handlers/text-key.ts`
  lists among the names a key can carry: the handler names `\r` and `\n` `Enter` alone. A binding
  written under `Return` would be dead the same way (the record, M-5).
- In the insert state, `Enter` at the first column of a line leaves the cursor on the line BELOW
  the new empty line, in `*Occur*` and in a plain buffer alike (the record, M-2); the row of C-4
  compares the two buffers and pins neither.
- A row of `test/unit/mode-page-445.test.ts` stands at its own bound of 5 s: `C6` of the key `p`
  takes 4.7 s to 5.0 s under the lock on main and on the head alike, and ends by its bound now on
  one tree, now on the other (the record, M-10). The piece changes one other row of that file (C5)
  and touches neither. For the lead: a bound, or a lighter row.

## Where the rest is

- The record of the run: `RECORD-869-occur-enter.md`.
- The order of the tab: `OCCUR869-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/869/` (not committed).
