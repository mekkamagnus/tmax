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
- **Typechecks:** `bun run typecheck` exit 0 on the final head `8ebd4a73` too (`typecheck-641-final.log`).
- **The files that pin the docstrings, the command lists and the manuals, each ALONE on the branch:**
  `command-docstrings-429` 22 pass, 0 fail; `special-forms-428` 19 pass, 0 fail; `tlisp-repl-393` 25 pass, 0 fail;
  `variable-page-425` 32 pass, 0 fail; `docstring-reader-448` 10 pass, 0 fail; `description-rules-447` 15 pass, 0
  fail; `key-names-448` 14 pass, 0 fail; `manual-keys-670` 6 pass, 0 fail; `shell-integration` 9 pass, 0 fail;
  `shell-resume-641` 6 pass, 0 fail; `terminal-repaint-640` 4 pass, 0 fail; `daemon-call-guard-scripts` 11 pass,
  0 fail; `helpful-rich-help` 9 pass, 1 fail (that row is red on main: #566). A first run of four of those files
  beside a suite of another tab (a load of 80) was ended by its limits: not a verdict.
- **The sweep:** on `76e59c7f` 62 passed, 2 failed; on `8ebd4a73` 62 passed, 2 failed (`sweep-641-on-76e59c7f.log`,
  `sweep-641.log`): the two are `eval-27-eval-last-sexp-buffer` and `eval-47-tabs-viewport-misc`, red on main too.
- **Full unit suite, first chain, on `76e59c7f`** (`suite-641-on-76e59c7f.log`): 9330 pass, 30 fail. By name: 21 as
  on main, 9 new. Five of the nine were the pins of the inventory, which named one command fewer; they are changed
  in `8ebd4a73` and pass alone (above). The other four are the three rows of the real client of #497 and one row of
  #500, read below.
- **Full unit suite, final chain, on `8ebd4a73`** (`suite-641.log`; 06:07 to 06:34, under the lock, at a load of
  38 to 126): 9330 pass, 10 skip, 30 fail. By name against the baseline of `1ddbdbde` (`compare-suite-641-final.log`):
  22 as on main, 8 new, 2 gone. Each of the eight was read:
  - `#208 make-process … a filter that throws` (`process-ops.test.ts`): its file alone on the branch, 5 pass,
    0 fail (`alone-final-process-ops.log`). Its command waits 50 ms between two writes: under the load the two
    writes came as one.
  - `#361 … copy-file: two prompts copy`: "destination exists — not overwriting ~/tmax-u2-copy-dest.txt", a file a
    former run left in the home of the run.
  - `#393 — 3b … moved to another workspace by the RPC workspace-move-window`: "-32010: Workspace
    "prefix-moved-to" already exists", a workspace made twice when a call was slow. The file alone is the same on
    main and on the branch: the row `piece 1a — 2` ends by its limit of 5 s on both, and the file needs eleven
    minutes (`alone-final-fixed-lines-393.log`, cut at its limit of 10 min; on main `c4e17774`:
    `alone-final-main-fixed-lines-393.log`, 38 pass, 1 fail, that row).
  - `#497 … tab-follow-cut` and `tab-ts4-zl`: the real client of #497, "timed out waiting for the cursor back" and
    "the client of the test never took a key": red and green from one whole run to the next on main (one of them is
    in the baseline). The file alone on a head of this branch: 24 pass, 0 fail (`alone-hscroll-497-client.log`).
  - `SPEC-495 C-6` and `C-7`: "Workspace "ranges-495-moved-to" already exists"; red ALONE on main `c4e17774` too
    (`alone-ranges-travel-495-on-main.log`: 16 pass, 2 fail), since the landing of #496: the baseline is older.
  - `the suite of make > a make ended by a signal …` (`main-baseline.test.ts`): the file alone on the branch gave
    29 pass, 2 fail, and alone on main `c4e17774` one minute later 31 pass, 0 fail. Read in its two errors: the
    rows count every folder `mb-*` of the real base of the temp files, and two folders of other makes of the
    machine went and one came in the seconds of the row. Filed as #654; the piece changes no script.
  - The two gone: `#497 … tab-ts4-g$` (green in this suite) and `SPEC-448 A5 M6` (in the baseline, green here).
- **Not made:** the mutation run and a grading round. The piece was built by the lead by the word of the user, not
  through the loop.

## After the rebase on main `20ee7ab9` (2026-12-20, 11:27 to 12:08)

Main gained #634, #564 and #624 between the chain above and the pull request. #624 adds two callables and changed
the two pins of the inventory that this piece had changed too. The branch was rebased on `issue-640` rebased on
main: `issue-640` is `591f7c69`, this branch `75cb8dd3` (four commits, the same code as before). One conflict in
`tmax.info` (a built file: taken from main and built again by `makeinfo --no-split tmax.texinfo -o tmax.info` from
the merged source); four in `test/unit/command-docstrings-429.test.ts` and `test/unit/tlisp-repl-393.test.ts`, where
the callables are now the 1650 (the 1649 of #624 and `shell-resume`) and the commands the 271.

- **Typechecks:** `bun run typecheck` exit 0 (`typecheck-641-rebase.log`).
- **Nine files ALONE on `75cb8dd3`** (`alone-rebase-641.log`): `daemon-call-guard-scripts` 11 pass, 0 fail;
  `command-docstrings-429` 22 pass, 0 fail; `tlisp-repl-393` 25 pass, 0 fail; `special-forms-428` 19 pass, 0 fail;
  `variable-page-425` 32 pass, 0 fail; `shell-resume-641` 6 pass, 0 fail; `terminal-repaint-640` 4 pass, 0 fail;
  `docstring-reader-448` 10 pass, 0 fail; `description-rules-447` 15 pass, 0 fail.
- **The runs below were made on `75cb8dd3`.** The commits after it change `docs/specs/` only (this record and the
  record of #640): the code and the tests measured are those of the head of the pull request.
- **The sweep** (`sweep-641b.log`): 62 passed, 2 failed: `eval-27-eval-last-sexp-buffer` and
  `eval-47-tabs-viewport-misc`, as on main.
- **Full unit suite** (`suite-641b.log`; 11:34 to 11:57, under the lock, on `75cb8dd3`): 9375 pass, 10 skip, 23
  fail. By name against the baseline of `4645678b` (`compare-suite-641b.log`; no baseline of `20ee7ab9` is made
  yet): 18 as on main, 5 new, 4 gone. Each of the five was read:
  - `socket-holders … so a refused socket with such a path is decided by the lock` and `… measured: a listener on
    such a path takes a connection` (`test/unit/socket-holders.test.ts`, of #380): the file ALONE passes on the
    branch and on main `20ee7ab9` with the private folder alone (26 pass, 0 fail on both) and gives the same 2 fail
    on BOTH when the temp folder is the one the suite makes (a folder of a run under the private folder: 24 pass,
    2 fail on both; `alone-socket-641.log`). Measured (`socket-room.ts`): the row makes a path of 104 bytes out of
    nested folders `d`; under a folder of 75 bytes there is no room, so the path it builds is read by `lsof` where
    the row expects that it is not. Measured (`socket-room.ts`, `socket-room.log`): the row fills the path to 104
    bytes with nested folders `d`; when ONE byte is missing it builds the path with an empty name, which the join
    folds, and the path has 103 bytes. That is when the folder of the test has 96 bytes, and the folder of the suite
    put this run there (a private folder of 54 bytes and the folder of its run of 21). Filed as #678. A row that
    depends on the
    length of the folder of the run, on main as here: not of this piece.
  - `#497 … tab-g$-cut`, `tab-ts4-gM` and `tab-ts4-zs`: the real client of #497; its file alone on `75cb8dd3`:
    24 pass, 0 fail (`alone-socket-branch-497.log`).
  - The four gone (`#428 … SPC h f, deftest`, `#497 … tab-follow-cut`, `#497 … tab-ts4-zl`, `Server observability >
    status returns daemon metadata`) are green in this suite.
