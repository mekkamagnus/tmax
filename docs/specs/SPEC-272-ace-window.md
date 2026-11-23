# SPEC-272 — ace-window-style window picker (`C-w a`)

## Goal

The Emacs `ace-window` equivalent: `C-w a` labels every window with a
key, the next keypress jumps. Assignment frozen per invocation; labels
render in the window rects (embedded) or the status line (TUI v1).

## Normative

### Labels (frozen per invocation)

- Alphabet (26): home `a s d f g h j k l`, top `q w e r t y u i o p`,
  bottom `z x c v b n m` — assigned in `window-list` order at picker
  entry; the assignment is FROZEN for the invocation.
- The CURRENT window gets a label too (jumping to self = no-op, status
  `already there`); the focused window's label renders highlighted.
- Window closes mid-picker: its label RETIRES (struck/removed), never
  reassigned; pressing a retired label → cancel + status `window gone`.
  New window mid-picker: unlabeled; its keys fall into the other-key
  cancel path.
- Overflow: >26 windows → first 26 labeled, status
  `N windows unlabeled — Esc to cancel`.

### State machine

- Entry `C-w a`; the picker consumes the NEXT key.
- Valid label → focus that window; key consumed; picker ends.
- `Escape` → cancel; key consumed.
- Any other key → cancel; the key is NOT consumed — redispatches
  normally (never swallowed).
- Single window → status `only one window`, no picker.

### Rendering

- **Embedded Steep**: a `windowLabels` model field (frozen
  `{label, windowId, retired}[]` + active flag); `captureFrame` renders
  each label in its window's top-left cell (the which-key model-field →
  render path; the gutter is NOT used). The split tree owns the rects.
- **Daemon/TUI v1**: status line shows `label:bufferName` pairs; when
  they exceed the width, the fitting prefix + `… +N more`; when even
  that cannot fit, only `…` (labels remain enterable blind).

## Completion criteria

- [ ] Assignment (order, alphabet, current-window, overflow at 27)
      deterministic-tested
- [ ] Frozen assignment: window-close mid-picker retires the label, no
      reassignment; retired-label press = `window gone` (tested)
- [ ] State machine: valid/Esc/other-key redispatch/single-window
- [ ] Embedded render test (labels in window rects); TUI fallback
      truncation incl. the `…`-only boundary

## Boundary

IN: the picker (T-Lisp command + keymap), the model field + render,
TUI status fallback. OUT: window management itself (#260's split tree),
new which-key features.
