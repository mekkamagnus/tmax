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
| F-1 | 1 | C-9 | MINOR | The half of the row of the page of the mode that compares the description compares two rows that both read `Unnamed action    -` (M-7): it passes for nothing. The wrong code it lets through: a `C-n` bound in the normal state to a command other than `j`'s would still show `Unnamed action    -` beside `j`. The page of the mode shows the name of a command only when it is a named function; the two bindings run the same string as `j` and `k`, and the other row of C-9 (key-binding-resolve) pins the command. | open (the bar is reached; a fix after the 9 is not graded again) |
| F-2 | 1 | none (a line of the record) | MINOR | M-4 does not name the second list of twenty files beside (`beside2-branch-1.log`, 20 pass on the tree of the head). | corrected after round 1 (a new line in the table below) |

A correction to M-4 (round 1, F-2): the files beside are TWO lists of twenty on the tree of the head. List 1: 19 pass and 1 fail before the item of the manual was corrected, then the five files that read the manual again: 5 pass. List 2: 20 pass (`which-key`, `terminal-view`, `count-prefix`, `vim-dispatch`, `vim-bindings-smoke`, `describe-key` and twelve more). Logs: `beside-branch-2.summary`, `beside-branch-3.summary`, `beside2-branch-1.summary`.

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

## Round 1 — 2026-12-21

- **Head:** `4f03a507`, `docs(specs): SPEC-453 and RECORD-453 — C-n and C-p in the normal state are j and k (#453)`. **Grader:** `glm-5.4[1m]` (the order of the lead, rule 8; the probe of codex was not made: codex is at its usage limit until Dec 17 4:04 PM by the record of 2026-12-12, and the verifier of the round is named by the order).
- **Verdict:** C-1 to C-12 MET; C-13 to C-16 DEFERRED (they ask for the record of a run, judged once at the end). `GRADE: 9/10`. No MAJOR finding.
- **Coach:** none (the coach runs in every round below the bar; the bar was reached in round 1).
- **Findings:** F-1, F-2 (the table above). Seen by the grader and not of this piece: `r C-n` writes the three letters `C-n` over the character under the cursor (`src/tlisp/core/commands/vim-replace.tlisp:80-87`); it does the same on `main`, and C-7 does not name it (in the spec, "Out of this piece").
- **Fix:** none. The bar is reached in round 1; a fix made after the 9 is not graded again (the order of the lead, rule 8).
- **Tokens (bytes / 4):** prompt 39405 → 9851, spec 16922 → 4231, verdict 2494 → 624, coach 0.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause. All logs are under `GRADE/453/` (not committed).

- **Full unit suite (C-16):** 9638 tests across 488 files: 14 skip, 1 todo, **23 fail** (1584 s), on the head `8815d92a` under the machine lock, with a private `HOME`, `TMPDIR` and `TMAX_SOCKET` under a folder of 22 bytes. Log: `chain-1-suite.log`. Compared BY NAME with the baseline of the main the branch was cut from (`b09bd781`, 17 red of 9612, `baselines/b09bd781….json`): **15 AS ON MAIN; 8 ran ALONE on the tree of main and 0 of them is red there** — red only in a full-suite run under load, none caused by the branch; **2 GONE** (red on main, green on the branch). The reason the compare names the baseline of `b09bd781` while main's head is `709dbb18`: main landed two files of `docs/rfcs` only (RFC-059 rewritten), nothing of `src` or `test`. Logs: `chain-1-compare.log`, `chain-1-alone.log`.
- **Sweep (C-16):** **62 passed, 2 failed**: `eval-27` and `eval-47` — the pair known on `main` (the record of #452 names the same two). Log: `chain-1-sweep.log`.
- **Mutations (C-15):** **14 of 14 killed by an expected test; the copy verified whole after the walk.** Log: `mutations/attack-4.log`, table `mutations/attack-4.json`. The walk ran in a `git archive` copy of the head `8815d92a`, under the machine lock. A correction on the run itself: attack-1 (0 of 14, every mutation MALFORMED) died on a fault of the tab's walk — the depth check tested the end of a summary that ends with a newline; attack-2 found its copy swept by another tab's cleanup while it waited for the lock; attack-3 killed 13 of 14, the fourteenth (O1) MALFORMED on a two-paren difference between the mutation's `to` text and the original line (measured: the original has 8 closes, the `to` had 10); attack-4 is the clean run whose verdict stands. Each earlier run is in `mutations/attack-<n>.log`.
- **Typechecks (C-14):** `src`, `test`, `tmax-use`, `bench`: exit 0 on the final head (`typecheck-src-3.log`, `typecheck-test-5.log`, `typecheck-tmax-use-3.log`, `typecheck-bench-3.log`). A correction: `typecheck-test-3.log` refused with an error at line 232 while the same line passes on the head — that run started while the rebase of `709dbb18` was mid-flight and read a mixed tree; the run on the settled head is `-5`. A second correction: after the second rebase the four typechecks ran again on the final head, exit 0 each (`typecheck-src-4.log`, `typecheck-test-4.log`, `typecheck-tmax-use-4.log`, `typecheck-bench-4.log`).
- **The live proof (C-12's recording):** `GRADE/453/evidence/before/` (a build of a clean export of `main` `b09bd781`) and `after/` (a build of the branch): on main `Unbound key: C-n` and `Unsupported operator: dC-n`; on the branch the move with the count (`3 C-n` → line 5), `d C-n` takes two lines and `u` says `Undid: dj`, the register holds `l1\nl2\n` after `y C-p`, `2 d C-p` leaves `l2…l8`, and the page of the mode (captured at 80x24, 120x40, 200x50) has the two rows. The keys go through the keypress RPC as raw bytes.
- **A correction on the head (2026-12-21, evening):** while the chain stood finished, `main` landed twice: `709dbb18` (two files of `docs/rfcs`, RFC-059 rewritten) and `32e9b275` (#690 piece 2: the preview of a list — `src/tlisp/core/completion/minibuffer.tlisp`, the inventories, a new test file, the manual). The branch was rebased on `32e9b275` (the conflict of the built `tmax.info` settled by a rebuild of the merged source; the first settle took the stale side and `make` skipped — `make -B` rebuilt, a commit of its own). The suite and its compare above stand for the head `8815d92a`: the delta of the second rebase is a graded landing with its own chain of the end, and the lighter set ran on the final head: **the 26 rows green** (`head-tests-4.log`); **seven files that can see both green** (the minibuffer, the inventories of docstrings, the REPL, `markdown-spec-039`, the new `preview-of-a-list-690`, which-key, the mode page — `beside-rebase-1.summary`); **the four typechecks exit 0**; **the sweep once: 62 passed, 2 failed** (`eval-27`, `eval-47`, the pair known on `main`) (`sweep-2.log`).
- **Landing:** the push of the head of this branch to `main`; grade **9 at round 1** by `glm-5.4[1m]`. The comment on the issue is written from this record.
