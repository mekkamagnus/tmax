# SPEC-564 — the project search takes the ignores list its command passes (#564)

Status: landed `907c007b`, grade 9 at rounds 1, 2, 3 and 4 (9, 9, 9, 9)

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-564-project-search-takes-its-ignores.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

`project-search-cmd` calls the primitive `project-search` with three arguments: the root, the
pattern and the list of extra names to ignore. The primitive refused the third ("requires exactly 2
arguments") while its body already read it, so every search from the command failed, and `SPC p s`
with it. The primitive takes the third argument now. With a project root, `project-search-cmd`
puts the matches in `*Search Results*` and shows that buffer, and the key `SPC p s` ends there.
The prompt that takes a pattern typed is #499 (`read-string` opens no prompt on this head): what
this piece holds of the key is its end, not its prompt.

## Decisions of the user

- 2026-12-20 at about 01:05: "Make it self-healing first (Recommended)" (a dialog `/ask-user-question` of the lead, after the
  failed pilot of the ADW engine): "the blocking bug (#564) is fixed first", by hand in the tab, before the engine is changed.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | The primitive `project-search` takes a third, optional, argument: a list of names. A folder of one of these names is not entered and a file of one is not searched, on top of the names already ignored. With two arguments every file is searched, as before. | `test/unit/project-search-564.test.ts`, rows 1 and 2 |
| C-2 | The call and the primitive agree on the number of arguments: with a project root and a pattern, `project-search-cmd` puts the matches in `*Search Results*` (path, number, text), that buffer is read-only and is the buffer shown; a second search writes it anew. | the same file, row 3 |
| C-3 | The key `SPC p s`, pressed in a normal-mode editor with a project root, ends in `*Search Results*`, shown, with the lines of the project. The pattern is what `read-string` gives on this head (the empty string): the prompt is #499. | the same file, row 4 |
| C-4 | One argument and four are refused, with the variant the refusal had (`ConstraintViolation`) and a message that says how many are taken: "project-search requires 2 or 3 arguments: root, pattern, [ignores]". The two strings are checked as before, after the count; a third argument that is not a list ignores nothing more. | the same file, row 2 |
| C-5 | The entry of the reference names the optional argument and says what it does; its examples give what the code gives; the sentence of the introduction that said both commands fail says what is true now; `tlisp.info` is rebuilt by the recipe of its Makefile. | `test/unit/tlisp-reference-469.test.ts` (30 of 30); `docs/tmax/tlisp.texinfo`, the entry `project-search` |
| C-6 | The change is the least that holds: in the sources, the count of arguments of `project-search` and nothing else; no line is reformatted or rewritten around it. `bun run typecheck` exits 0. | `git diff 3e221b75..HEAD -- src`; the four typechecks |
| C-7 | The rows of the piece are SEEN red on the code of main and green on the fix. `(record)` | the record, "Seen red on the code of main" |
| C-8 | The rows and the typechecks hold on the whole suite, and the sweep is as on `main`. `(record)` | the record, "Evidence" |

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| Calls of the primitive `project-search` in the sources | 1 | `rg -n '\(project-search ' src`: `src/tlisp/core/commands/project.tlisp`, `project-search-cmd` (three arguments) |
| Calls of the primitive in the tests on `main` | 2: `test/unit/project-ops.test.ts` (two arguments, through `createProjectOps`) and the rows of the reference, which run the lines of the entry (`test/unit/tlisp-reference-469.test.ts`) | `git grep -n project-search 3e221b75 -- test/unit` |
| Example lines of the entry in the manual | 14 after the piece (8 on `main`; round 2 added two that show what the argument does) | `docs/tmax/tlisp.texinfo`, the entry `project-search`: its lines that hold `; =>` |
| Names of the project (`src/editor/api/project-ops.ts`) whose count is "exactly N" while their body reads one argument more | 2 on `main`: `project-files-walk` (1; its body reads a second) and `project-search`; 1 after the piece (`project-files-walk`) | `rg -n 'validateArgsCount' src/editor/api/project-ops.ts`, read beside the lines that read `args[1]` / `args[2]`, on `3e221b75` and on the head |
| Places that give the extra names to ignore (`*project-ignore-extra*`) a value | 0: the variable is private to its module, it is not exported, and no command, no key and no file sets it | `rg -n 'project-ignore-extra' src docs` (three lines: its `defvar` and the two calls that pass it); `module-lookup` exposes exported symbols only (`test/unit/module-system.test.ts`, "module-lookup only exposes exported symbols") |
| Rows that hold what the key `SPC p s` does on `main` | 0 (one file names the key in the list of the keys it does not press: `test/unit/manual-keys-470.test.ts`, `KEYS_NOT_LANDED`) | `git grep -n "SPC p s" 3e221b75 -- test/unit` |
| Sentences of the manual that say a command of the project fails on this head | 1 on `main` (both commands); 1 after the piece (`project-find-file` alone) | `rg -n 'fails on this head' docs/tmax/tlisp.texinfo`, on the head and on `3e221b75` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1.

- **Q-1 (asks)** The class has two members: `project-find-file` passes `project-files-walk` a second argument that the
  name refuses (#614), as `project-search-cmd` passed `project-search` a third. (a) This piece closes the search alone,
  the one the issue and #499 name, and `project-find-file` stays with #614; (b) the piece closes the class: the count
  of `project-files-walk` changes too. Recommended: (a) — the word of the lead was "the least change", and #614 is
  open for the other member. State: open (built on (a)).
- **Q-2** With an empty pattern the search reports the empty line after the last end of line of a file (the file is cut
  on its ends of line). The key reaches it today because `read-string` gives the empty string; with #499 an empty
  answer is a question of its own (#310 says: an empty input cancels). Recommended: leave; for #499. State: open.

## Out of this piece

- `SPC p f` ends in `project-files-walk requires exactly 1 argument`: the other member of the class (#614).
- `SPC s o` ends in a marginalia error (#614).
- `SPC p s` rerouted through the grep subsystem, its prompt and its results buffer (#310).
- The prompt that takes a pattern typed for `SPC p s` (#499).
- The extra names to ignore can never be given: `*project-ignore-extra*` (`src/tlisp/core/commands/project.tlisp`) is private to its module, is not exported, and nothing sets it, so the third argument of the command is always the empty list. A way to give the names (a command, a file of the project) is a piece of its own; no issue is open for it at round 2 — named to the lead (the finding F-3 of round 1, measured in the record).

## Where the rest is

- The record of the run: `RECORD-564-project-search-takes-its-ignores.md`.
- The order of the tab: `ADW056-ORDER.md` in the worktree `tmax.wt-adw-056` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/564/` (not committed).
