# SPEC-640 — the terminal mode does not erase the screen at each repaint (#640)

Status: built by the lead on `issue-640`, NOT graded by the loop (the word of the user, 2026-12-20 at 02:36: "do
the fix it yourself"); a pull request for the owner.

The fixed part of a piece. The history is in the record file: `RECORD-640-terminal-mode-no-erase.md` beside this
file. Rule: `rules/specs.md`.

## Goal

In the terminal mode the editor repaints every 100 ms, because a program draws while the person types nothing.
Before this piece each repaint erased the whole display (`ESC [ 2 J ESC [ H`) and wrote every row again: a program
that draws often (an agent in a terminal: CodeBuddy, Claude Code) made the whole interface blink. After it a repaint
writes every row in place and erases the end of that row; nothing is written while the frame is the one on the
screen. The two doors by which a person sees a terminal are both changed: the embedded editor and the client of a
daemon. The editor of a person in the other modes draws as before, except that it is not erased before each repaint.

## Decisions of the user

- 2026-12-20 at 02:36: "stop 'work-470...' for now, then do the fix it yourself" (a dialog `/ask-user-question` of
  the lead). So the lead builds this piece; the tab of the keys manual is paused for it.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | In the terminal mode of the embedded editor an idle shell costs no erasure of the display in 1.5 s | `test/unit/terminal-repaint-640.test.ts`, row "an idle shell" (the embedded editor) |
| C-2 | A program that draws five times a second costs none, and what it draws is on the screen | the same file, row "a program that draws five times a second" |
| C-3 | A command typed by keys is shown as before: its line, and its output on the row under | the same file, row "a command typed by keys" |
| C-4 | In the terminal mode of the client of a daemon an idle shell costs no erasure of the display in 1.5 s | the same file, the describe "the client of a daemon" |
| C-5 | The four typechecks pass | `bun run typecheck` (exit 0) |
| C-6 | The full unit suite and the sweep pass as on main, by name `(record)` | the Evidence of the record |

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| A repaint of the embedded editor that erased the display | 1, changed | `src/steep/assam.ts`, `render()`: `screen.clear()` before the rows |
| A frame of the terminal mode of the client that erased the display | 1, changed | `src/client/tui-client.ts`, `render()`, the branch of the terminal: `clearScreen()` |
| A frame of the client in another mode that erases the display | 2, not of this piece | `src/client/tui-client.ts`: `clearScreen()` in the other branches of `render()` (each follows a change of state, not a tick) |
| The tick that repaints the terminal mode | 1, kept | `src/steep/assam.ts`: `setInterval(…, 100)` |

## Open (proposals, until the user decides)

- **Q-1** The tick of the embedded editor writes the frame again once a second even when it did not change, so
  that what anything else printed on the screen is gone then. Recommended: keep. State: open.
- **Q-2** The client in its other modes still erases the display at each change of state. Recommended: leave (no
  tick there: one erasure by key, as before this piece). State: open.

## Out of this piece

- #641: after `C-\` there is no way back to a running terminal; `SPC !` starts a second one.
- A client does not show the terminal mode when the daemon enters it by an evaluation from another session: it
  shows it after a key of its own (seen while the row of the client was written: an evaluation of `(shell-start)`
  by a second `RemoteEditor` left the client on `--NORMAL--`). To be filed.
- In the terminal of the editor the first line a program draws at the home of its screen shares its row with the
  end of the typed command that started it when that command wrapped (seen in the row of the program; the
  emulation of the terminal, not the repaint). To be read.

## Where the rest is

- The record of the run: `RECORD-640-terminal-mode-no-erase.md`.
- The evidence: `tmax-lead-captures/terminal-probe-2026-12-20/` (outside the repository).
