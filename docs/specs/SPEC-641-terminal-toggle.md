# SPEC-641 — the toggle between a running terminal and the keys of the editor (#641)

Status: built by the lead on `issue-641`, NOT graded by the loop (the word of the user, 2026-12-20 at 03:20: "do the
toggle issue next"); a pull request for the owner.

The fixed part of a piece. The record: `RECORD-641-terminal-toggle.md` beside this file. Rule: `rules/specs.md`.

## Goal

In the terminal mode `C-\` gives the keys back to the editor and the terminal keeps running. Before this piece nothing
returned to that terminal: it ran out of sight, and `SPC !` started a second one. After it `C-\` in the normal state
returns to the terminal last left, with what its program wrote still on its screen; `C-\` again leaves it. `SPC !`
still starts a terminal of its own. With no terminal running `C-\` starts none and says so on the status line.

## Decisions of the user

- 2026-12-20 at 03:20: "do the toggle issue next" (a message to the lead), after the question of 02:14: "How do I
  toggle access to tmax keybindings when I want to work outside of the coding agent?"

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | `C-\` leaves a terminal and `C-\` returns to the SAME terminal: its number, what its program wrote, no second terminal made | `test/unit/shell-resume-641.test.ts`, row "THE TOGGLE" |
| C-2 | `SPC !` starts a terminal of its own; `C-\` returns to the one last left; a number given to `shell-resume` returns to that one | the same file, row "SPC ! still starts a terminal of its own" |
| C-3 | With no terminal running `C-\` makes none, the editor stays in its mode and the status line says so | the same file, row "with no terminal running" |
| C-4 | On the real path (the embedded editor in a pseudo-terminal, by the bytes of a terminal) `C-\` shows the editor and `C-\` shows the terminal again with what the program wrote | the same file, the describe "the real path" |
| C-5 | The reference has an entry for `shell-resume` that names `C-\`; the manual of the editor names `C-\` as a key of the normal state | the same file, the describe "the manuals" |
| C-6 | The four typechecks pass | `bun run typecheck` (exit 0) |
| C-7 | The full unit suite, the sweep and the files that pin the docstrings and the manuals pass as on main, by name `(record)` | the Evidence of the record |

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The keys that leave or return to a terminal | 2, one kept and one new | `src/editor/handlers/terminal-handler.ts` (in the terminal mode `C-\` runs `shell-exit`); `src/tlisp/core/commands/shell.tlisp` (in the normal state `C-\` is bound to `shell-resume`, new) |
| The commands of the shell | 3 | `shell-start`, `shell-exit`, `shell-resume` in `shell.tlisp` |
| The keys of the terminal in the manual of the editor | 1 named here | `docs/tmax/tmax.texinfo`, the table "Mode Switching": `C-\`. `SPC !` is a key the piece 2 of #470 names (the tab of the manuals) |

## Open (proposals, until the user decides)

- **Q-1 (asks)** With several terminals running `C-\` returns to the one last left, without a prompt; another one is
  reached by its number, `(shell-resume "<number>")`. (a) no prompt (built); (b) a prompt among the running terminals
  when several run. Recommended: (a). State: open.
- **Q-2** When a terminal is left, the status line says "The terminal keeps running: C-\ returns to it" until the
  next message. Recommended: keep. State: open.
- **Q-3** `C-\` is bound in the normal state only. Recommended: leave. State: open.

## Out of this piece

- A client does not show the terminal mode when the daemon enters it by an evaluation from another session; it shows
  it after a key of its own (seen in the test of #640). Filed as #642.
- The message of the shell mode loses its backslash on the screen of the status line in some builds (`C-\` shows as
  `C-`): seen by test/unit/alt-chord-399.test.ts; not read here. Related: #527.
- In T-Lisp a backslash in a string reads as one from two written in the source (measured: `(length "C-\\")` gives
  3), where #527 says four: to be read under #527.

## Where the rest is

- The record of the run: `RECORD-641-terminal-toggle.md`.
- The evidence: `tmax-lead-captures/terminal-probe-2026-12-20/issue-641/` (outside the repository).
