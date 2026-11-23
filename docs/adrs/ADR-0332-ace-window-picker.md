# ADR-0332: The ace-window picker (#272)

## Status

Accepted

## Context

Window-heavy layouts make `C-w h/j/k/l` and cycling slow for jumps. The
user's Emacs muscle memory is `ace-window`: label every window with a
key, jump on the keypress. The design questions: where the frozen
assignment lives, how the picker consumes exactly one key (without
swallowing anything else), and how labels render on both frontends.

## Decision

- **T-Lisp owns the picker** (`editor/commands/ace-window`): entry
  (`C-w a`) assigns 26 labels in `window-list` order (home row, top
  row, bottom row); ids — not indices — anchor the assignment (indices
  shift; ids are stable). Focus-by-id cycles `window-next` (the #285
  compose-refocus pattern).
- **The normal handler intercepts** while `(ace-pending-p)` (the
  vim-find pending pattern). The T-Lisp consumer returns t when the key
  is consumed (label / retired / Escape) and nil when it is NOT — the
  handler then falls through so the key redispatches normally. Never
  swallowed.
- **Retirement, not reassignment**: the frozen map holds ids; a label
  whose window closed mid-picker reads as `window gone` when pressed.
  A fresh invocation reassigns from the live list — freezing is per
  invocation, never repaired mid-flight.
- **Render**: a `windowLabels` model field (the which-key model-field →
  render path) flows model → EditorState → serialized frames → the
  multi-window painter, which composes each label at its window's
  top-left cell ANSI-aware; the focused window's label renders
  inverse; gone windows' labels drop out. TUI v1 fallback: the status
  line carries `label:buffer` pairs.

## Consequences

- `K` keeps up-navigation; `k` on the threads list remains kill-shaped
  for other screens (#266's collision, not ours).
- >26 windows: first 26 labeled (the alphabet cap; `ace-alphabet-length`
  pins it); the rest are unlabeled and their keys fall into the
  other-key cancel path.

## Lessons

- `split-window-below/right` halves the FOCUSED pane — building >7
  real panes fights the min-size rules; the 27-window overflow is
  instead pinned by MODEL-INJECTED windows (`applyUpdate SetWindows`
  with fabricated records).
- Module defvars are not name-qualified cross-module — export a helper
  fn when a test needs the constant.
