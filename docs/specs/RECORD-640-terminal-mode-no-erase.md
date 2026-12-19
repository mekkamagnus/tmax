# RECORD-640 — the record of the run of the terminal mode that does not erase the screen (#640)

The history of `SPEC-640-terminal-mode-no-erase.md`. This piece was NOT graded by the loop: the user asked the
lead to build it itself (2026-12-20 at 02:36), so there is no round and no finding. What is written here is what
was measured. Rule: `rules/specs.md`.

## Findings

No round ran. The table is empty.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| — | — | — | — | none | — |

## Measured before the change (2026-12-20)

- **The editor of the user:** "the codebuddy ui is blinking" (02:14).
- **A private editor on the binary `1ddbdbde`** (100 by 30; the output of the editor read in its pseudo-terminal;
  `tmax-lead-captures/terminal-probe-2026-12-20/probe.ts`): erasures of the display (`ESC [ 2 J ESC [ H`) in 5 s:
  0 in the normal mode idle; 49 in the terminal mode with an idle shell; 50 with a program that draws ten times a
  second. A command typed by keys ("echo hi", Enter): 38; a line of 74 characters by keys: 199.
- **The rows of the piece on the code of `c3194092`, before the change** (`red-640-on-c3194092.log`): 4 fail; the
  erasures counted in 1.5 s: 14, 15, 8, 8. **With the change** (`green-640.log`): 4 pass, 8 assertions.

## Evidence

- **Typechecks:** `bun run typecheck` exit 0 (`typecheck-640.log`).
- **Neighbours:** see the lines below once the run has ended.
- **Full unit suite and sweep:** none yet; they run under the lock of the machine before the pull request is
  opened, and their lines are written here.
