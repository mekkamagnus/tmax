# SPEC-805 — the scratch buffer follows the Emacs model: a T-Lisp interaction mode, the initial message, a command that opens it (#805)

Status: landed on main `a239d689` on 2026-12-22 at 08:50, grade 9 at round 5 (glm-5.4[1m])

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-805-scratch-buffer-emacs-model.md` beside this file. This file changes only
when the goal, a criterion, a decision, the census, a point under Open, a point under "Out of this
piece" or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

`*scratch*` works like the scratch of Emacs 30.1: a command opens it (and makes it when it is
gone), an empty `*scratch*` carries a two-line comment message instead of the vim-style splash,
and the buffer sits in a T-Lisp interaction major mode whose `C-j` evaluates the form before the
cursor and prints its value INTO the buffer and whose `C-M-x` evaluates the top-level form at the
cursor. All the logic is T-Lisp (the layer decided by the user); the TypeScript core keeps only its
invariant that a buffer named `*scratch*` exists. The text of `*scratch*` is not saved at exit.
The `SPC e` prefix is freed from `markdown-edit-src` (which keeps `C-c '`), so the evaluation
family lives under `SPC e` with no Meta key required for any new key.

## Decisions of the user

- 2026-12-21 (about 13:45): "the layer is T-Lisp" — a person's command is editor behaviour; the core
  keeps only the invariant that a buffer exists (issue #805 body).
- 2026-12-21 (about 13:55): "follow the emacs model for the scratch buffer" — the mode, the message,
  the keys, the open-by-name, the not-saved-at-exit (comment 1 on #805; read in the Emacs 30.1 of the
  user).
- 2026-12-21 (about 14:00): "let's address the gaps as well. The goal is to get a proper lisp
  developing environment less the debugger" — the gaps that #805 does not hold are filed as their own
  issues, one by gap, "proper lisp env" in the title (comment 2 on #805).
- 2026-12-21 (about 14:07): "Let's still keep things under the SPC key. at least don't have the meta
  key" — no Meta key is required; the keys of the T-Lisp development live in the SPC tree; `M-:`
  keeps working (comment 3 on #805).
- 2026-12-21 (about 14:14): the correction — `markdown-edit-src` is already bound to `C-c '`
  (`src-blocks.tlisp:480`); the `SPC e` binding is deleted, no new key is made, `C-c '` stays
  (comment 4 on #805).
- 2026-12-21 (about 17:08, through the lead): "since the engine is waiting can't we work some other
  issues?" — this tab starts (SCRATCH805-ORDER.md).
- 2026-12-22 (about 02:27, a dialog of the lead, written in `SCRATCH805-ORDER.md` at 02:33): "Under the message
  (Recommended)" — Q-6: at a bare start the cursor stands on the empty line under the two-line message, as Emacs
  does.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | `scratch-buffer` is an interactive T-Lisp command in `src/tlisp/core/commands/scratch.tlisp`: it switches to `*scratch*`, creates the buffer when it is gone, and puts the initial message in a buffer that holds no text (made or not — an empty `*scratch*` is also made by a restore, by a new workspace and by the fallback of a kill); a buffer that holds text keeps it | `test/unit/scratch-buffer-805.test.ts` |
| C-2 | `scratch-buffer` puts `*scratch*` in the `lisp-interaction` major mode when the buffer is empty or newly created, and changes no mode when the buffer holds text | same file |
| C-3 | The initial message is two comment lines (";; This buffer is for text that is not saved, and for T-Lisp evaluation." / ";; To create a file, visit it with :e FILE and enter text in its buffer."), is the text of an empty `*scratch*` at a bare start, is editable, is never cleared by a key, and leaves the cursor on the empty line UNDER it, as Emacs does (Q-6): the splash (`TextBufferImpl.SPLASH_TEXT`, `clear-splash-if-present`, the read-only seeding, the client dim) is removed | same file; `rg` finds no `SPLASH_TEXT`/`clear-splash` |
| C-4 | The `lisp-interaction` major mode is registered beside the lisp mode (`src/tlisp/core/modes/lisp-mode.tlisp`) with the lisp syntax language and the lisp indent rules; `C-j` and `C-M-x` are bound in it in the normal state, local to the mode | same file |
| C-5 | In `lisp-interaction`, `C-j` evaluates the balanced form before the cursor and inserts its value into the buffer at point (value only, one line; the cursor moves after it); on an error the buffer is unchanged and the status line says the error; with no form before the point the status line says so | same file |
| C-6 | `eval-defun` (new, `(interactive)`) evaluates the top-level form at the point with the file of the buffer as its source name; `C-M-x` in `lisp-interaction` and `SPC e f` everywhere run it; with no form the status line says so | same file |
| C-7 | `SPC e e` and `SPC e b` work by key for the first time (#343, #611); `SPC e j` runs the `C-j` command anywhere; `SPC e E` runs `eval-expression`; `M-:` keeps working; `SPC e z` opens the REPL; `markdown-edit-src` is on `C-c '` and no longer on `SPC e` | same file |
| C-8 | The text of `*scratch*` is not saved at exit: a workspace written while `*scratch*` holds text carries no `*scratch*` buffer row, and the restore still leaves the editor with a `*scratch*` (the core invariant). A buffer named `*scratch*` that gained a file (`:w PATH`) is a file buffer: it is written, its unsaved edits come back after a restart, and save-some-buffers offers it | same file |
| C-9 | The manual carries the command, its key, the mode, its keys and the message, and the rows agree with the live editor; the Info files are rebuilt | `manual-mode-keys-470` + the manual checks; `makeinfo --no-split` |
| C-10 | Every key the piece binds is measured in a real client (a daemon of the test's own process on a private socket, a private HOME made before the editor) and the measure names the key that arrived | `(record)` — the measures of GRADE/805 |
| C-11 | The inventories a new command turns red are updated by class (the places of the #681 lesson), and the neighbour rows agree: `command-docstrings-429`, `mode-page-445`, `tlisp-repl-393`, `variable-page-425`, `daemon-call-guard-scripts`, `description-rules-447`, `docstring-reader-448`, `special-forms-428` as far as each is touched | the runs of those files in the record |
| C-12 | The gaps of the environment that #805 does not hold are filed, one issue by gap, with "proper lisp env" in the title | the issue numbers in the record |

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| `*scratch*` references in src | 132 (measured 2026-12-21 17:2x on `709dbb18`) | `rg -c '\*scratch\*' src` — the fallback invariant is untouched; the piece touches only the seeding/saving spots |
| The splash machinery | 4 places | `TextBufferImpl.SPLASH_TEXT` (`src/core/buffer.ts:145`), the two seedings (`src/editor/editor.ts:4109`, `:4132`), `clear-splash-if-present` (`src/tlisp/core/commands/buffers.tlisp:105`) with its two handler calls (`normal-handler.ts:111`, `insert-handler.ts:91`), the client dim (`src/client/tui-client.ts:141`) |
| `SPC e` bindings today | 1 command + 2 unreachable | `(key-bind "SPC e" …)` `src-blocks.tlisp:479` (deleted); `SPC e e`/`SPC e b` `eval.tlisp:103-104` (become reachable) |
| Evaluation defuns | 3 | `eval-expression`, `eval-last-sexp`, `eval-buffer` (`src/tlisp/core/commands/eval.tlisp`) — `eval-defun` and `eval-print-last-sexp` join them |
| The evaluation primitives | 4, all present | `editor-eval-tlisp`, `buffer-sexp-before-point`, `buffer-top-level-form-at-point`, `tlisp-form-complete-p` (`src/editor/api/eval-ops.ts`) — no new TypeScript primitive |
| Tests pinned on the splash | 3 files by the search of the record; the whole class is found by the suite of the branch against a suite of main, by name (round 1, F-1) | `test/unit/show-splash.test.ts`, `test/unit/undo-per-buffer-452.test.ts:558`, the fixture `callables-of-main.json` (`clear-splash-if-present` at line 439); round 1: `markdown-src-block`, `server-start-editor`, `buffer-index-691`, `help-text-424`, `workspace-manager`, `eval-435`, `symbols-436`, `special-forms-428`, `description-rules-447`, `manual-mode-keys-470`, `chore44-baseline-inventory` (the method renamed), the comments of six files, and three playbooks (`eval-23`, the two `_smoke`) |
| The state-page rows on `SPC e` | 4 rows | `test/unit/mode-page-445.test.ts:404-410` |

## Open (proposals, until the user decides)

- **Q-1 (asks)** On `C-j`, what of an erroring form? (a) The buffer is unchanged; the status line and
  `*Messages*` carry the error, as Emacs does; (b) the error is printed into the buffer like a value,
  as the REPL prints into its transcript. Recommended: (a) — "follow the emacs model". State: DECIDED
  2026-12-21: built on (a), the recommended option (the questions line of the tab).
- **Q-2 (asks)** Do `SPC e f` and `SPC e j` refuse outside a buffer of T-Lisp? (a) No guard: the family
  `SPC e e`/`SPC e b` has none today, and the primitives answer "no form"/"no sexp" in any buffer;
  (b) a guard like `SPC l l` (decisions 15/16), which refuses outside the lisp modes. Recommended:
  (a). State: DECIDED 2026-12-21: built on (a), the recommended option.
- **Q-3 (asks)** The key of `scratch-buffer`. (a) `SPC b s` — `SPC b` is free (measured), it starts the
  buffer family the issue points at; (b) another free key under SPC. Recommended: (a), if the measure
  on the real client confirms `SPC b` free. State: DECIDED 2026-12-21: built on (a), confirmed by the
  measure (the record).
- **Q-4 (asks)** The mode at a bare start, before any command. (a) The seeding path (the editor's start
  with an empty current `*scratch*` and no file) runs a small T-Lisp adopter that inserts the message
  and sets `lisp-interaction` — Emacs's `initial-major-mode`; (b) the buffer stays in the fundamental
  mode until `scratch-buffer` runs. Recommended: (a). State: DECIDED 2026-12-21: built on (a), the
  recommended option.
- **Q-5** The `C-M-x` key of Emacs may not get through the terminal client (no `C-M-` name exists in the
  client's names today). Recommended: bind `C-M-x` in the mode anyway, measure what arrives, and say in the
  manual that `SPC e f` is the reachable key. State: built on the recommended option; the measure (the
  record, M-3) says no byte sequence arrives as `C-M-x`, and the manual, the reference and the doc of the
  mode name `SPC e f` beside it.
- **Q-6 (asks)** Where the cursor stands at a bare start, after the message. (a) After the message, on the
  empty line under it, as Emacs does (`initial-scratch-message` leaves its point under the message); (b) at
  (0, 0), on the first comment line, as built at round 2: a form typed there lands on that line
  (`(+ 1 2);; This buffer is for…`). State: DECIDED 2026-12-22 (about 02:27): "Under the message
  (Recommended)". Built as a follow-up on the branch before the push, by the word of the lead (the order of the
  tab, 02:33): the row seen red on the head before the change, then the change (`feat(scratch): #805 Q-6 — the
  cursor stands on the empty line under the message, as in Emacs`).

## Out of this piece

- The gaps of the environment, one issue each (filed by C-12): a form of several lines at the point
  (#818); the indent of the lisp mode (#819); the colour of a form while it is written (#820); the
  completion of symbols (#821); the help at a point (#822).
- The debugger: left out by the user (comment 2 on #805).
- `C-j` (`eval-print-last-sexp`) and `SPC e e` read the line of the cursor alone: with the cursor at column 0 of the empty line after a form the status says that no sexp is before the point, where Emacs evaluates the form there (round 2, F-9); with #818 (a form of several lines at the point).
- "The value only, one line" of `C-j` is not held for a value that holds a newline (`valueToString` prints it raw; read by the grader of round 2).
- Rows of timing that go red under a heavy run on the tree of main as well (measured on both trees under the same load, 2026-12-22): `special-forms-428-real` (its two rows wait for a page by fixed sleeps), the rows S-6 of `command-docstrings-429` read under load, `reconnect-tui` (its hook of setup), and the two rows C6 of `mode-page-445` (4.2 s of a limit of 5 s). CORRECTED after round 3: this line first named `alt-chord-399` and the row of `yank-pop` among them; those 21 rows were of the class of F-14 (the cursor copied into a buffer made), closed by the piece.
- Two tests leave files in the working folder of the tree they run in: `daily/<date>.md` (a row of #374, the daily note) and `test-markdown-full.tex` (a row of the sweep). Seen in the worktree of this tab after its chains (untracked; removed at the clean).
- One line of measure names "Escape" where three keys were typed (`i`, `X`, Escape; `test/unit/scratch-buffer-805.test.ts`, the first line `KEY805` of the row of the keys): the bytes and the count say what arrived; the label alone is wrong (round 5, F-22).
- Both Info files (`docs/tmax/tmax.info`, `docs/tmax/tlisp.info`) hold two raw NUL bytes each; main `88d4d03b` holds the same (read by the grader of round 2): a built file of the repository, not of this piece.
- The argument string of `(interactive)` (#805 body; `form-shapes.ts:353`).
- The hard-coded `TS_COMMAND_NAMES` (`src/editor/editor.ts:55`).
- Fikra's own scratch use, the REPL polish beyond `SPC e z`.

## Where the rest is

- The record of the run: `RECORD-805-scratch-buffer-emacs-model.md`.
- The order of the tab: `SCRATCH805-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches, measures): `GRADE/805/` (not committed).
