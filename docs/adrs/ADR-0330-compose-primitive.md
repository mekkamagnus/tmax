# ADR-0330: The compose-then-commit primitive (#277)

## Status

Accepted

## Context

Issue #285's capture interaction was hardened through ten codex review
rounds: popup geometry (50/50 bottom split, pane reuse), buffer-anchored
restore, focus tracking, duplicate-pane cleanup, kill-rebind snapshots,
and the commit/abort callback dance. Issue #268 (fikra inline draft)
needs the exact same machinery. Duplicating it per-caller would fork the
hardening — every future fix would have to be applied N times, and the
forks would drift (the classic pattern this repo's issue board is full
of).

## Decision

Extract the interaction into `src/tlisp/core/commands/compose.tlisp`
as a reusable primitive with a hashmap-based API (no keyword-arg
runtime is assumed):

```lisp
(compose-open (hashmap "prompt" <buffer-name>
                       "skeleton" <string>
                       "keymap" <alist>       ; non-reserved extras only
                       "on-commit" (lambda (text) ...)
                       "on-abort"  (lambda () ...)
                       "history" <symbol-or-nil>))
```

Normative contract (SPEC-277):

- **Nested opens are refused** (`compose-error`), never queued.
- **`on-commit` receives the FULL compose text BEFORE restore.** An
  error does not skip restore — restore runs, then the error re-raises.
  Returning the `compose-abort` sentinel (symbol or string — the spec
  text says symbol; both are honored) = aborted commit: no history
  insertion, restore proceeds. `on-commit` is validated at open
  (`functionp`); malformed keymap entries are refused loudly, not
  silently ignored.
- **`on-abort` runs AFTER restore; its errors are swallowed** to
  `*Messages*`.
- **Reserved keys** (`C-c C-c`, `C-c C-k`, `C-g`, `M-p`, `M-n`) cannot
  be overridden by caller keymaps — refused at open with the key named.
  Non-reserved extras bind at open; the buffer-local keymap registry
  entry is cleared at close so extras never leak into a later compose
  on the same buffer name.
- **History** is a per-symbol ring (newest first, cap 100, consecutive
  duplicates collapse) storing the FULL compose text on successful
  commits only. Since hashmap keys are strings, symbols are normalized
  via `symbol-name` at the ring boundary (`compose-ring-key`).
- **Restore** is #285's, parameterized: popup-close by buffer location,
  origin refocus by buffer-anchored window, conservative hidden-popup
  recovery, kill-rebind snapshot.

Capture becomes the first caller: its geometry/restore/keymap layer was
deleted (~150 lines); it now owns only capture semantics (skeleton,
strip, entry shaping, filing, alias sync) and delegates the interaction.
All 27 capture tests pass unmodified.

### Nil-safe restore (found by the second-caller suite)

When the origin buffer is killed mid-compose, the editor's recency
chain can leave **no current buffer at all** (`buffer-current` → nil),
which made the original restore's `string=` comparisons throw. The
parameterized restore is nil-safe end to end and lands on `*scratch*`
when the origin is dead (SPEC-277's origin-killed fallback).

## Consequences

- #268's inline draft rides `compose-open` with its own
  prompt/skeleton/callbacks instead of re-hardening the interaction.
- Callers own text shaping: the primitive passes FULL text and never
  interprets skeletons (capture's strip stays in capture).
- Capture gains no history (passes `nil`); callers opt in per symbol.
- The buffer-local keymap's lifetime is the compose buffer's — cleanup
  is by registry-entry clear, not by unbinding individual keys.

## Lessons

- `buffer-kill` hijacks the CURRENT pane to a recency survivor even
  when the killed buffer is displayed elsewhere — and when the whole
  recency chain is dead, `buffer-current` returns nil. Restore paths
  that compare buffer names must guard nil on both sides.
- Paren-balance debugging: a char-faithful scanner that tracks the
  OPEN-FORM STACK (line + head) beats depth arithmetic — it names the
  exact unclosed defuns and exposes `provide` nested inside a defun
  (which would silently seal the module at EOF).
- T-Lisp hashmap keys are strings; symbol-typed API values need a
  `symbol-name` normalization seam.
