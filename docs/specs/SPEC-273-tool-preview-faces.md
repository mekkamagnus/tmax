# SPEC-273 — tool-call preview faces: hop-by-hop verification + regression (#302)

## Goal

The issue's triage protocol: establish where the +/- preview coloring is
lost between event.tlisp's emission and the client frame; fix that
layer; assert end-to-end.

## Hop-by-hop evidence (the inspection the issue demands)

| Hop | Probe | Green (+) | Red (−) |
|---|---|---|---|
| 1. event.tlisp replay render | `fikra-event-replay` output | ✓ | ✓ |
| 2. `*Fikra*` buffer | `bufferText` after rebuild | ✓ | ✓ |
| 3. Daemon frame (`--capture`) | `captureFrame(state)` + a LIVE daemon `tmax --capture` probe | ✓ | ✓ |
| 4. Wire → client render | `editorStateToJson` → `jsonToEditorState` → `captureFrame` (the TUI's exact pipeline) | ✓ | ✓ |

**Verdict: no hop loses the faces on current main** — the reported
defect is not reproducible (the stale-binary class, cf. #299, or already
fixed by a concurrent arc). The live `--capture` probe (clean-built
binary, daemon + fixture events) shows `green=1, red=1, +line, -line`.

## Completion criteria

- [x] Hop-by-hop inspection documented (the table above; recorded in the
      issue with the live probe numbers)
- [x] The replay fixture renders green/red in BOTH `--capture` (live
      daemon probe) and a LIVE TUI frame capture (a real client driven
      in tmux: SPC a a → replay → pane capture shows green/red/±lines;
      recorded in the issue)
- [x] No regression in non-preview faces — the tool row and turn header
      stylings asserted in the same suite
