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

- **Typechecks:** `bun run typecheck` exit 0, on `8dcf88d7` and on `9d41e480` (`typecheck-640.log`).
- **The sweep:** on `8dcf88d7` 62 passed, 2 failed; on `9d41e480` 62 passed, 2 failed (`sweep-640-on-8dcf88d7.log`,
  `sweep-640.log`): the two are `eval-27-eval-last-sexp-buffer` and `eval-47-tabs-viewport-misc`, red on main too.
- **Full unit suite, first chain, on `8dcf88d7`** (`suite-640-on-8dcf88d7.log`): 9318 pass, 20 fail. By name against
  the baseline of `1ddbdbde`: 19 as on main, 1 new. The new one was the guard of #502 (C-14): the test file of the
  piece was not classed in its table. It is classed in `9d41e480`, with its private TMPDIR.
- **Full unit suite, second chain, on `9d41e480`** (`suite-640.log`; 04:24 to 04:47, under the lock, while
  `suite-of-tree.ts` of the engine tab ran beside it): 9327 pass, 27 fail. By name: 20 as on main, 7 new, 4 gone.
  Each of the seven was read:
  - `#497 … tab-follow-cut` and `tab-ts4-zl`: green in the unit suite of #641, run alone under the lock on a branch
    that holds every line of this piece (`76e59c7f`, 05:01 to 05:28).
  - `#497 … tab-wrap-after-g$`: red in that suite too, by a timeout waiting for its case file; its file alone on that
    branch: 24 pass, 0 fail (`alone-hscroll-497-client.log`). The rows of the real client of #497 are red and green
    from one whole run to the next on main (two of them are in the baseline).
  - `#361 … copy-file: two prompts copy`: red alone with "destination exists — not overwriting
    ~/tmax-u2-copy-dest.txt", a file that a former run left in the home of the run; green in the suite of #641.
  - `#393 3b …`: green in the suite of #641.
  - `SPEC-495 C-6` and `C-7`: red ALONE on main `c4e17774` too (`alone-ranges-travel-495-on-main.log`: 16 pass,
    2 fail): they are as on main since the landing of #496; the baseline `1ddbdbde` is older than that landing.
- **The eight neighbouring files run together** (the first chain): 18 rows failed there and pass alone, on main as
  on the branch (`capture-tab-bar-411` alone: 12 pass, 2 fail on both): a list of files run together is no verdict,
  and is not one of the Evidence.
- **Not made:** the mutation run and a grading round. The piece was built by the lead by the word of the user, not
  through the loop.

## After the rebase on main `20ee7ab9` (2026-12-20, 11:27)

The branch was rebased on main `20ee7ab9` without a conflict: its head is `591f7c69`, the same code as in
`9d41e480`. On the head of #641 rebased on it (`75cb8dd3`, which holds every line of this piece): the four rows of
the piece alone, 4 pass, 0 fail; `bun run typecheck` exit 0; the full unit suite (9375 pass, 23 fail: 18 as on
main, 5 new, each read in `RECORD-641-terminal-toggle.md`) and the sweep (62 passed, 2 failed, the two of main).
