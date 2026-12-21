# RECORD-453 — the record of the run of `C-n` and `C-p` in the normal state (#453)

The history of the rounds of `SPEC-453-cn-cp-normal.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and
the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|

## Measured before round 1

Every line of this table is read from a log under `GRADE/453/` (not committed) by the session that
made the run. A test file runs alone through `scripts/run-bounded.ts` with a private `HOME`,
`TMPDIR` and `TMAX_SOCKET`. "A clean export of `main`" is a `git archive` of the commit, the test
file of the piece copied into it, the source of `main` untouched.

| ID | What was measured, by what | Observed | Log |
|---|---|---|---|
| M-1 | The census, by the searches the spec names, on `main` `55152186` (2026-12-12), `b24657ee` (2026-12-13) and `b09bd781` with the change (2026-12-21) | A 15, B 11, C 0, D 8, E 5 members. New on the last read: B11 (the terminal view binds `k`, `shell.tlisp:240`) and D8 (four handlers word their message by the mappings of a key in every state) | `GRADE/453/census.md` |
| M-2 | The red run: `bun test test/unit/cn-cp-normal-453.test.ts` on a clean export of `main` `b09bd781` | 26 rows: 21 fail, 5 pass. The five that pass are the three rows of C-5, the first row of C-6 and C-7: they say "does not change" | `red-on-main-b09bd781-3.log` |
| M-3 | The same file on the branch, head `da4af9f6` | 26 pass, 0 fail | `head-tests-1.log` |
| M-4 | The files beside, twenty files, one process a file, on the tree of `da4af9f6` (the first run before the item of the manual was corrected) | 19 pass and 1 fail: `test/unit/manual-keys-470.test.ts`, row 6 (an `@itemx` line gives `j` an empty body). After the correction, a second run of the five files that read the manual: 5 pass | `beside-branch-2.log`, `beside-branch-2.summary`, `beside-branch-3.log` |
| M-5 | The typechecks: `bunx tsc --noEmit` for the projects src, test, tmax-use, bench | exit 0, exit 0, exit 0, exit 0 (the test project at its fourth run: errors of types in the test file were corrected between the runs, `typecheck-test-1.log` to `-3.log`) | `typecheck-src-2.log`, `typecheck-test-4.log`, `typecheck-tmax-use-2.log`, `typecheck-bench-2.log` |
| M-6 | The probe of the doubts: `GRADE/453/probe-3.test.ts`, `probe-4.test.ts`, on the branch and on a clean export of `main` | In dired `C-n` → line 3 column 0, `C-p` → line 1 column 0, as `Down` and `Up`; `j` → column 2. In the REPL: in the insert state `C-n` changes nothing and says nothing, `C-p` changes nothing; in the normal state, on a buffer of one line, `C-n` and `j` move nothing. In the command, visual, replace and insert states `C-p`: `Unbound key: C-p` on `main`, `Unbound key in <state> mode: C-p` on the branch; the state stays. `: C-n`: `Unbound key in command mode: C-n` on both | `probe-3-rebased-1.log`, `probe-4-main-2.out`, `probe-4-branch-1.out` |
| M-7 | The page of the mode (`describe-mode`), by `probe-3.test.ts`, row `probe-3g` | the rows `  C-n        Unnamed action    -` and `  C-p        Unnamed action    -` stand in the rows of the normal state | `probe-3g-1.log` |
| M-8 | Vim 9.0 (`/usr/bin/vim`), 2026-12-12 | `d<C-n>` = `dj`; `y<C-n>` linewise; `3<C-n>` = `3j`; `G<C-p>`; `gg<C-n>`; `2d<C-n>` = `2dj`; on the last line `<C-n>` stays; `V<C-n>` moved a line | `vim-measure/out.txt` |

The faults of the ROWS found before round 1, and what each became (none is a finding of a round):

- `vim-count-active-p` answers `nil` or `t`: `snap` writes it as a boolean, so that "no count" is one value.
- The insert row of C-5 expected `Zl2`; the cursor is on line 2, column 1, so the text is `lZ2`.
- The command-line row of C-5 expected an empty status line; it accepts the two wordings of the handler (D8).
- The mixed row of C-1 miscounted: down, down, down, up from line 2 is line 4.
- The row of C-3 on the count past the edge expected column 1 on the empty last line; the column there is 0.
- The row of the page of the mode sliced a row without its two leading spaces.
- The row of `describe-key` replaced `\bj\b` in the page of `k`.
- The real path of C-4 waited for `L2 C1`; `d j` from line 1 leaves the cursor on `L1 C1`.
- The item of the manual: `@itemx` under `j` fails row 6 of `test/unit/manual-keys-470.test.ts`; each key has an item of its own (M-4).

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

- **Full unit suite:** not made yet.
- **Sweep:** not made yet.
- **Mutations:** not made yet.
- **Typechecks:** see M-5; made again on the head of the landing.
- **Landing:** not yet.
