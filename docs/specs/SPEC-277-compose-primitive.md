# SPEC-277 — compose-then-commit primitive

## Goal

Extract capture (#285)'s hardened compose interaction into a
reusable `compose.tlisp` primitive. Capture becomes the first caller
(its 27 tests pass unmodified except module paths); #268's fikra
inline draft is the second consumer.

## Normative

### The API

```lisp
(compose-open (hashmap "prompt" <string>
                       "skeleton" <string>
                       "keymap" <alist>
                       "on-commit" (lambda (text) ...)
                       "on-abort"  (lambda () ...)
                       "history" <symbol-or-nil>))
```

Returns `t`. A compose already active → `compose-error` (nested
opens REFUSED, not queued). `on-commit` receives the FULL compose
text (stripping is the caller's concern).

### Commit-as-abort

`on-commit` returning the symbol `compose-abort` = aborted commit —
NO history insertion, restore proceeds, status stays the caller's.
Any other return (incl. nil) = success → history insertion.

### Callback ordering

- `on-commit` BEFORE restore; an `on-commit` error does NOT skip
  restore (restore runs, then the error re-raises).
- `on-abort` AFTER restore; its errors are swallowed to `*Messages*`.

### Keymap conflict rule

Caller `keymap` entries for the RESERVED keys (`C-c C-c`, `C-c C-k`,
`C-g`, `M-p`, `M-n`) are REFUSED at open — `compose-error` listing
the reserved key. Non-reserved keys bind normally and unbind at close.

### History

A per-symbol ring, newest first, cap 100. Stores the FULL compose
text on successful commits only (`compose-abort` returns and aborted
drafts never enter). Consecutive duplicates collapse. `M-p`/`M-n`
recall replaces the ENTIRE compose text, cursor at end; `M-p` at
oldest stays; `M-n` at newest restores the pre-recall text (saved
on first recall).

### Restore

The #285 restore, parameterized: origin pane (buffer-anchored),
popup-close by buffer location, conservative hidden-popup policy,
kill-rebind snapshot; the origin buffer killed mid-compose →
`*scratch*`.

## Completion criteria

- [ ] Capture suite green post-refactor; a second minimal caller exercises: commit ordering, commit-as-abort (no history insert), abort swallow, callback-error-then-restore, nested refusal, reserved-key refusal, history (nav/cap/dedupe/full-text), origin-killed fallback
- [ ] Non-reserved `keymap` extras bind and unbind cleanly

## Boundary

IN: the extraction into `compose.tlisp`; capture as first caller.
OUT: #268's inline front-end; capture's skeleton/strip logic; new
rendering.
