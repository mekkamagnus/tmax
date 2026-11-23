# ADR-0333: Printable keys through the buffer-local keymap (#340)

## Status

Accepted

## Context

#277's codex-valve residual: caller-provided keymap extras bound to
PRINTABLE keys never fired — insert-handler.ts inserted the character
before consulting the buffer-local tier. Chord extras (C-c t) worked
via the keymap chain; only single printable keys bypassed it.

## Decision

One routing block ahead of the printable-insert path: consult
`keymap-ref (buffer-keymap (buffer-name)) <key>` — a string-command
binding executes (with the standard error-to-status handling) and
returns; otherwise insertion proceeds untouched. The check is a single
eval against ONE tier — a LOCAL-ONLY lookup (`keymap-ref-local`, no
parent walk; the buffer-local map's parent is state-dependently linked
to the minor/mode tiers by `keymap-link-chain`, so `keymap-ref` would
leak the chain), a measured
~7% per-key cost (uncached eval) — behavior verified unchanged by the
insert-lifecycle e2e playbook and the Unicode insertion test.

## Consequences

- #277's compose printable extras now bind "normally"; its regrade can
  add the printable-extra pin.
- Buffer-local printable bindings are now LIVE in insert mode for any
  caller — a deliberate capability (Emacs-style local overrides), not
  compose-specific.

## Lessons

- The pending-prefix block already held the exact dispatch shape
  (interp.execute + Right-check + executeCommandAsync) — the fix
  reused it against the buffer tier instead of the current-keymap
  chain.
