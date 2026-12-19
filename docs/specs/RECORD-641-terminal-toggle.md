# RECORD-641 — the record of the run of the toggle between a terminal and the keys of the editor (#641)

The history of `SPEC-641-terminal-toggle.md`. This piece was NOT graded by the loop: the user asked the lead to build
it itself (2026-12-20 at 03:20), so there is no round and no finding. What is written here is what was measured.
Rule: `rules/specs.md`.

## Findings

No round ran. The table is empty.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| — | — | — | — | none | — |

## Measured before the change (2026-12-20)

- **The editor of the user:** "How do I toggle access to tmax keybindings when I want to work outside of the coding
  agent?" (02:14), with an agent in a terminal of the editor. Read in the code: `shell-start` calls `(shell)` (a new
  pseudo-terminal at each call); `shell-exit` sets the active terminal to `nil`; no command attaches again.
- **A backslash in a string of T-Lisp** (`probe-backslash.ts`, run as a test then removed): `(length "C-\\")` gives 3
  and `(length "C-\\\\")` gives 3; `(string-char-at "C-\\\\" 2)` is a backslash. One written is a string without end.
- **The rows of the piece on the code of `c3194092`, before the change** (`red-641-on-c3194092.log`): 6 fail. **With
  the change** (`green-641.log`): 6 pass, 27 assertions.
- **The faults of the rows themselves** (four runs): a list value unwrapped row by row; a wait without its condition;
  a call through the socket that did not answer when it was made from the process that holds the pseudo-terminal of the
  editor (twice: 8 seconds in a probe, 90 seconds here): the row of the real path reads the screen now.

## Evidence

- **Typechecks:** `bun run typecheck` exit 0 (`typecheck-641.log`).
- **The files that pin the docstrings and the manuals, the full unit suite and the sweep:** none yet; they run under
  the lock of the machine before the pull request is opened, and their lines are written here. A first run of four of
  those files beside a suite of another tab (a load of 80) was ended by its limits: not a verdict.
