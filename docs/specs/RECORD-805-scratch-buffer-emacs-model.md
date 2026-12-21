# RECORD-805 — the record of the run of the scratch buffer follows the Emacs model (#805)

The history of the rounds of `SPEC-805-scratch-buffer-emacs-model.md`. A section is added after each
round, and a line by finding in the table; nothing that is written is reworded, but for the Status of
a finding, which each round brings up to date. A correction is a new line that says what it corrects.
This file is never read whole in a round: a round reads the spec, the section of the round before, and
the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|

## Measured before round 1

- `rg -c '\*scratch\*' src` on `709dbb18`: 132 references in src (the fallback invariant; untouched).
- `rg -n "SPLASH_TEXT" src test`: `src/core/buffer.ts:145` (the constant), `src/editor/editor.ts:4109`
  and `:4132` (the seedings), `test/unit/show-splash.test.ts:19,66`, `test/unit/undo-per-buffer-452.test.ts:558`.
- `rg -n "clear-splash" src test`: the defun and its export (`buffers.tlisp:2,105`), the two handler
  calls (`normal-handler.ts:111`, `insert-handler.ts:91`), `show-splash.test.ts` (three rows, one of
  them the body of the defun), `callables-of-main.json:439`.
- The client dim: `src/client/tui-client.ts:141-152`, keyed on the line-0 sentinel `"  tmax"`.
- `(key-bind "SPC e" "(markdown-edit-src)" "normal")`: `src/tlisp/core/commands/markdown/src-blocks.tlisp:479`;
  `C-c '` on `:480`. The state page rows on it: `test/unit/mode-page-445.test.ts:404-410`.
- `eval.tlisp` binds `M-:`, `SPC e e`, `SPC e b` (`src/tlisp/core/commands/eval.tlisp:102-104`); the
  state prefix handling that makes `SPC e` a command over a prefix is read at
  `src/tlisp/core/keymaps.tlisp:380` (the comment names `SPC e` itself as the example).
- The evaluation primitives exist: `editor-eval-tlisp` (form [filename]) → `{ok, value, error,
  diagnostic}`, `buffer-sexp-before-point` → `{ok, start, sexp}`, `buffer-top-level-form-at-point` →
  `{ok, text, start-line, start-column, end-line, end-column, source}` or `{ok:false, error}`,
  `tlisp-form-complete-p` (`src/editor/api/eval-ops.ts`). `buffer-insert` inserts at the cursor and
  advances it (`src/editor/api/buffer-ops.ts:386`).
- The fallback of `C-j`: with no mapping for the current mode and major mode the editor turns it into
  a newline (`src/editor/editor.ts:2965-2967`). A mode binding of `C-j` is found by `resolveMapping`
  and keeps the key.
- No `C-M-` key name exists in the source today (`rg -o '"C-[^"]+"|"M-[^"]+"' src` names `M-:` and no
  `C-M-…`): the Q-5 measure decides what the manual says.
- The workspace save carries every buffer, `*scratch*` included (`workspaceToData`,
  `src/core/workspace.ts:1017-1061`); the restore ensures `*scratch*` exists when it is gone
  (`src/core/workspace.ts:808-818`), and so do the other fallbacks.
- The mode registry is per-editor state; `major-mode-set` activates a registered mode for the current
  buffer (syntax language, indent rules, activate hook); the current major mode is keyed by the buffer
  (`getCurrentBufferKey`: filename, else the buffer's name — `src/editor/editor.ts:3553-3560`).
  Precedent of a mode with keys and no extensions: `tlisp-repl-mode` (`tlisp-repl.tlisp`).

## Round 1 — 2026-12-21

- **Head:** pending. **Grader:** glm-5.4[1m].
- **Verdict:** pending.
- **Coach:** pending.
- **Classes:** pending.
- **Fix:** pending.
- **Tokens (bytes / 4):** pending.

## Evidence (written once, at the end)

- **Full unit suite:** pending.
- **Sweep:** pending.
- **Mutations:** pending.
- **Typechecks:** pending.
- **Landing:** pending.
