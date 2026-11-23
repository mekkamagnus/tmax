# SPEC-340 — insert-mode: printable keys through the buffer-local keymap

## Goal

A buffer-local keymap binding on a PRINTABLE key fires in insert mode
instead of inserting the character — the #277 compose keymap contract
("extras bind normally"). Unblocks #277's valve residual.

## Normative

- On each printable keystroke, insert mode first consults the buffer's
  LOCAL keymap tier via `keymap-ref-local` (own bindings ONLY — never
  the parent chain that `keymap-link-chain` state-dependently links to
  the minor/mode tiers): a string-command binding executes and the
  character is NOT inserted.
- Buffers without a printable binding insert exactly as before,
  including Unicode (#142) — verified unchanged.
- Chord bindings (C-c t etc.) were already routed via the keymap chain;
  this change covers single printable keys only.

## Completion criteria

- [x] A buffer-local printable binding fires in insert mode (command
      runs, no insertion)
- [x] Buffers WITHOUT a printable binding insert identically (incl.
      Unicode); the common path adds one cheap eval, no chain walk
- [x] test:unit: no new failures vs the pre-existing-on-main set
- [ ] The #277 compose second-caller suite gains a printable-extra pin
      (lands with #277's regrade — compose lives on that branch)

## Boundary

IN: the insert-handler routing + tests. OUT: compose itself (#277),
which-key, normal-mode dispatch.
