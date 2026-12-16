# RECORD-495 — the record of the run of the ranges of a buffer go with its text (#495)

The history of the rounds of `SPEC-495-ranges-travel.md`. One line is added after each round; nothing
that is written is reworded. A correction is a new line that says what it corrects. This file is
never read whole in a round: a round reads the spec, the section of the round before, and the
table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-2 | HIGH | `rangesWithin` (`src/core/buffer-faces.ts:61-62`): an end on a NEGATIVE line is not refused; `lines[-1]` is undefined and the buffer throws. By the load of a workspace (`WorkspaceManager.dataToWorkspace`) the whole workspace answers Left. No row has a negative end line. | fixed `1d0eddee`, closed round 2 
| F-2 | 1 | C-12 | MEDIUM | The new sentence of the manual (`docs/tmax/tlisp.texinfo:244-248`) says the colours are kept when a buffer is KILLED and made again (false: a killed buffer is a new one), and that they are made again at Enter, A, o or Up in a buffer a workspace brought back (false: it has them). The row reads two phrases only. | fixed `3f391226` and `1d0eddee`, closed round 2 
| F-3 | 1 | — | LOW | The comment above `tlisp-repl--colour-again` (`src/tlisp/core/commands/tlisp-repl.tlisp:44-47`) still says the ranges do not go with the text when a workspace brings the buffer back. | fixed `3f391226`, closed round 2 
| F-4 | 1 | — | LOW | The comment inside the rewritten row of `repl-colour-490.test.ts` (`:629-630`) says the print runs on a plain buffer; the buffer has its ranges there. | fixed `3f391226`, closed round 2 |
| F-5 | 2 | C-5 | MEDIUM | A log buffer is a ring: when it lets its oldest lines go (more than 1000 entries, `set-message-log-max`, the load of a former session), the render loses its first lines and every other line goes up; `again` (`src/editor/editor.ts:465`, `src/editor/runtime/workspace-runtime.ts:74`) keeps the ranges at their old line numbers, under other entries. A colour on other text than the one it was declared for (Q-3). No row reads a render whose first line is gone. | fixed `9b071475` after the 9, not graded again |
| F-6 | 2 | C-12 | LOW | The manual says "a buffer brought back by a workspace has its colours as soon as it is shown"; a workspace saved before the piece has no `faces` and no `languages`: its REPL comes back plain once. The spec says it (design, point 3); the manual does not. | fixed `ecddd937` after the 9, not graded again |

## Measured before round 1

Every fact is from the head `3641eae9` (`main` at the start of the branch), with no change of the
source. The folder is `GRADE/495/` (not committed).

- **M1, step a: the defect through a real client** (`GRADE/495/proof/PROOF.md`, `report.txt`,
  `proof-2.log`; `proof.test.ts`, run by `run.sh` behind `GRADE/495/private-run.sh`). The real client
  in a pseudo-terminal of 110 by 32 opened the REPL by its keys and typed three forms: the buffer has
  3 languages, 7 faces and 8 fixed lines; by `tmax --capture` 100 cells of the 551 of its nine rows
  are drawn with a colour, on the screen of the client 99 of 132.
  - **Road A** (the workspace saved; a new daemon brings it back; reached by `SPC x b` and its name
    only): 0 languages, 0 faces, 0 cell with a colour on the 990 of the capture and on the 132 of
    the client. The major mode of the buffer is `fundamental`: `A` went to the insert mode at L1 C15
    and gave no colour. At `SPC ; tlisp-repl`: 3, 7, and 100 of 551 again.
  - **Road B** (one daemon; another workspace, then back; a new client; reached by its name only):
    the major mode is kept, 0 languages, 0 faces, 0 cell with a colour. At `A`: 3, 7, and 100 of
    551 again.
  - The places in the code are in `PROOF.md`. Two runs before the third are not evidence: one
    stopped on a reason of the test (a helper read the cursor on the mode line of an M-x prompt,
    which says L1 C1), one on a `)` too few in a probe of the script. The second over wrote the log
    of the first.
  - **A finding beside the issue:** the file the save wrote has no `majorMode` for the REPL (the
    spec, "Out of this piece").
- **M2, step c: the rows shown red on `main`** (`GRADE/495/red-on-main-6.log`;
  `test/unit/ranges-travel-495.test.ts`). 17 rows: 17 fail, each on the assertion of its criterion, read
  where each stops. Five runs before (`red-on-main-1` to `-5`) had rows red for a reason of the TEST, each
  repaired before it was called red: a helper that read the cursor on the mode line of an M-x prompt (which
  says L1 C1); a list with a bracket too few; the answer of a save read as a value and not as a result; the
  eval request read as a text and not as a JSON value; `buffer-line` asked with the name of a buffer; the
  premise of the real path, which left out the form of the second entry and a token the tokenizer does not
  give. `typecheck:test` on that file and the source of `main`: 37 errors at first
  (`typecheck-test-red-1.log`), 25 of them the typing of the rows themselves, repaired; 12 left
  (`typecheck-test-red-2.log`), each naming the fourth argument of `create` or the fields `faces` and
  `languages` of the data. The file is committed with the change.
- **M3, step e: the change in place** (`4f4ca67b`, `7ced9326`, `5d3bfffc`). The 17 rows: 17 pass
  (`GRADE/495/green-4.log`), after 17 red. The three typechecks on the whole tree: 0 errors
  (`typecheck-e-3.log`). `repl-colour-490.test.ts` with its two rewritten rows: 38 pass
  (`alone-e-repl-colour-490.log`). The manual: ONE file of 317,956 bytes, byte for byte a build of
  `/usr/local/bin/makeinfo --no-split` to its own name.
  - Three green runs before the fourth (`green-1` to `green-3`), each read where its rows stopped. ONE
    defect of the change, found by its row and closed before any commit: an end of a range on a line the
    new text no longer has kept its column (`first("abc")` of C-2); it is now the last cell of the last
    line, as the spec says. The rest were reasons of the TEST: a helper of the rows that lost the half
    which declares the languages; the order of the faces (the order they were given in); the render of a
    log that prefixes a timestamp; a text argument of a reading helper; the tokens past the prompt; the
    terminal cursor left where an eval put it, pinned by `cursor-move 4 7` before each capture.
  - **The neighbouring files, one at a time** (`alone-e-*.log`, under the load of another tab's full
    suite, about 103): six pass whole (`repl-colour-490`, `buffer-faces`, `faces`,
    `help-page-languages`, `workspace-serialization`, `tlisp-repl-393`); `fixed-lines-393` had one row
    and `languages` two rows that timed out after 5 s.
  - **The discriminator** (`alone-e3-*.log`, 03:24 on 2026-12-16, the load about 29, no other test
    running; the script `GRADE/495/discriminate.sh`, the six files of the piece put back after and
    compared): `fixed-lines-393` 39 pass on the tree AND 39 on the source of `main`; `languages` 35 pass
    and 2 fail on the tree AND the same two rows (`F2-3 the capture`, `F2-3 the terminal client`, each
    with two editors) by the same 5 s timeouts on the source of `main`. So they are not of this piece;
    they are read again behind the gate at the end.

- **M4, step f: the evidence before round 1** (`e3b66ca2`): `GRADE/495/rows-r1b.log` (17 files, one at a time, behind
  the gate: 16 PASS, `chore44-baseline-inventory` 5 pass 2 fail, the same two rows on the source of `main`:
  `alone-main-chore44.log`); `typecheck-r1b.log` (three exits 0, 0 errors); `mutations-r1b.log` (17 of 17 killed, the
  seven files as they were). One mutation lived in the run before (`mutations-r1b.first.log`: m03, a first cell past its
  line dropped by a second rule only): its row is `e3b66ca2`. Runs of the scripts stopped on the scripts before (a
  runner that refused the absolute path of a script; a mutation with a bracket too many, called SURVIVED by a script
  that read no summary): `rows-r1.log`, `rows-r1a.log`, `mutations-r1.log`, `mutations-r1a.log`.

## Round 1 — 2026-12-16

- **Head:** `e3b66ca2`. **Grader:** glm-5.4[1m] (codex at its limit: its probe answered with the usage limit).
- **Verdict:** C-1, C-3 to C-12 MET; C-2 NOT MET; C-13 and C-14 DEFERRED. `GRADE: 6/10`. Four findings (one HIGH,
  one MEDIUM, two LOW), `GRADE/495/round-1/grade.md`. What it attacked and found holding: the 13 members of the
  census of class 1; the log buffer cut by a shorter render; the help page cleared in place before a new page; the hash
  of the last save in the memory of the daemon; the rows of #393, #406, #423, #452 and #490.
- **F-1 by a run** (`GRADE/495/round-1/probe-f1.log`; the grader starts nothing): `rangesWithin` with an end on
  the line -1, and `create` with one, and one with the line -5: three throws (`lines[-1]` is undefined).
- **Coach:** glm-5.4[1m], read whole against the code before any fix (its whole answer is
  `GRADE/495/round-1/COACH.md`; the lines of the table above are its lines). It found no wrong finding.
  - F-1, C-2, HIGH, `src/core/buffer-faces.ts:59-62`: add `to.line < 0` to the one `if` that drops a range; the row
    gets a negative end line. Members: `rangesOfData` says "a field that is not an array is none" and no row writes
    one; the criterion says "a string for a position" and the row gives a number only.
  - F-2, C-12, MEDIUM, `docs/tmax/tlisp.texinfo:244-248`: the sentence said of a killed buffer and of the keys in a
    buffer that has its colours; replace it, build the `.info` again. Member: the title of the block at
    `repl-colour-490.test.ts:597`.
  - F-3, LOW, `src/tlisp/core/commands/tlisp-repl.tlisp:44-47`: the comment says what was true before; replace it,
    the function does not change.
  - F-4, LOW, `test/unit/repl-colour-490.test.ts:629-630`: the comment of the row; no assertion changes.
- **Classes:** (1) a door of "nothing is thrown" that the guard left open, and doors of the same rule that no row
  read (F-1); (2) a sentence wider than the code, in the manual and in a title (F-2); (3) a comment that says what
  was true before the piece (F-3, F-4).
- **Fix:** `4c1c0d8a` (the spec: C-3 and C-12 said more precisely), `3f391226` (the classes 2 and 3) and
  `1d0eddee` (the class 1: the code and the rows). One departure from the coach: it wrote "no row changes" for C-12;
  the finding of the grader was that the row reads two phrases only, so the row reads the section BY SENTENCES (three
  rules), and two mutations more are written (m18, m19). A first row of mine read the neighbourhood of a sentence (400
  characters after "brought back by a workspace") and would have flagged a true sentence: replaced before any commit.
  On the tree after the fix: the 17 rows pass (`green-7.log`), `repl-colour-490` 38 pass
  (`alone-r2-repl-colour-490.log`), the three typechecks 0 errors (`typecheck-pre-r2.log`).
- **Tokens (bytes / 4):** prompt 1630, spec 4812, verdict 1278, coach 1774.

## Round 2 — 2026-12-16

- **Head:** `399601a3`. **Grader:** glm-5.4[1m] (codex at its limit again).
- **Verdict:** C-1 to C-12 MET; C-13 and C-14 DEFERRED. `GRADE: 9/10`. Two findings (one MEDIUM, one LOW),
  `GRADE/495/round-2/grade.md`. The four findings of round 1 are CLOSED by this verdict, each with its place: the
  guard and its three rows (m19 killed); the section read by sentences (m18 killed); the two comments.
- **Coach:** none: the round gave 9. The loop stops at the first 9 (the order, step f).
- **The evidence before the round** (`399601a3`): `rows-r2.log` (16 files PASS, `chore44-baseline-inventory` with the
  two rows of `main`), `mutations-r2.log` (19 of 19 killed; two were not applied in the run before, their old text
  being the text before the fix of round 1: `mutations-r2.first.log`), `typecheck-r2.log` (three exits 0).
- **Tokens (bytes / 4):** prompt 2728, spec 4882, verdict 1025, coach none.
- **Fix, after the 9 and not graded again** (the lessons 10 of ADR-0334: a change made after the 9 is shown
  red and mutated again): `44ae993e` (the spec: point 2b, C-5, C-12, a limit), `ecddd937` (the manual and its
  `.info`) and `9b071475` (the code and the rows). `TextBufferImpl.fromRender` keeps the ranges of a log buffer as
  far as its render begins with the same lines; a render whose first line is gone gives none; the three places that
  write a log again go through it.
  - Shown red first on the head of the round (`green-8.log`: 3 of 18 fail). Four runs between (`green-9` to
    `green-12`) stopped on reasons of the TEST, each repaired: the render keeps its NEWEST entry, not the third line;
    the first line of the log is the welcome of the editor; a pattern that did not match the words of the sentence;
    a log rendered again while it is the current buffer leaves no name to the current buffer until a switch; a ring
    of one entry that turns at the next message (the size is raised again for the other half of the rule); a count.
  - On the tree after the fix: the 18 rows pass (`green-13.log`); the five files that read a log buffer pass one at a
    time (`alone-r3-neighbours.log`: `fixed-lines-393` 39, `messages-readonly` 4, `workspace-special-buffer-restore`
    4, `repl-colour-490` 38, `observability-gaps` 15); the three typechecks 0 errors (`typecheck-pre-r3.log`).
  - Four mutations more (m20 to m24); they run on the head that lands (the Evidence).

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. The chain of the end (`GRADE/495/end.sh`)
ran twice whole: `end1` on `6ccad9c3` and `end4` on `cbb8056d`, the same tree rebased on `main` `9a2ec15e` (the
difference between the two heads is one commit of `main`, ADR-0335). The numbers are those of `end4`, with `end1`
beside them. Every run went through `GRADE/495/private-run.sh` (a private socket, a temp folder and a HOME), and each
heavy step began behind an open gate (`gate-end-end4.log`, `gate-end-end1.log`). The lists by name:
`failures-end4.txt`, `failures-end1.txt` (`failures.ts`); the known set: `known-set-end.txt` (`tools/known-set.ts`).

- **Typechecks (C-13):** on `cbb8056d` the three exit 0 and hold no line `error TS`: `typecheck:src`,
  `typecheck:test` and `typecheck` (four projects) (`typecheck-typecheck-src-end4.log`,
  `typecheck-typecheck-test-end4.log`, `typecheck-typecheck-end4.log`). The same three on `6ccad9c3`: exit 0, 0
  error (the logs `…-end1.log`).
- **Mutations (C-13):** on `cbb8056d` 24 of 24 killed, m01 to m24 (`mutations-end4.log`; the nine files as they
  were after the run; the 24 logs in `mutations-end4/`). On `6ccad9c3` 23 of 24 (`mutations-end1.log`): m18 was
  NOT APPLIED, its old text being the text before the fix of round 1; it was written again for the next run
  (`mutations-r2.log`: killed).
- **The rows of the piece, 20 files one at a time:** on `cbb8056d` 19 pass (`rows-end4.log`);
  `chore44-baseline-inventory.test.ts` fails its two rows of the known set (5 pass, 2 fail). The same on `6ccad9c3`
  (`rows-end1.log`).
- **Full unit suite (C-13):** on `cbb8056d` 8352 pass, 1 todo, 31 fail; 8384 tests in 446 files; 2127 s; the gate
  open at a load of 9.21 (`full-unit-end4.log`). On `6ccad9c3` 8355 pass, 1 todo, 28 fail; 8384 tests in 446 files;
  2115 s; load 8.33 (`full-unit-end1.log`).
  - **The known set: twenty rows by name, in both runs** (`known-set-end.txt`). #210 confirmation/mediate (8 rows),
    CHORE-44 Step 0 (2), Change 11 (2), Change 12 (1), the loading of the bindings of the normal mode (1), BUG-77
    (1), the help of a primitive of TypeScript (1), the proof M10 of #426 (1), #428 the real client in a
    pseudo-terminal (2 rows), the 150 s guard of BUG-16 (1). Eighteen are named in the full run of `main`'s own
    source `ec0f9ec9` that the tab of #490 kept (`tmax.wt-repl-color/GRADE/490/failures-main-ec0f9ec9.txt`: its
    nineteen lines that are not a row of #490, less the order of the keys of a client, which fails in no run here).
    Two are in no full run of `main` that can be read: the deftest row of #428 and the guard of BUG-16 (RECORD-490,
    the Evidence, items 2 and 3).
  - **The rows OUTSIDE the set: no row of the piece.** In `end1`, 8 rows in 7 files: `debugger-sites` (check 23),
    `vim-dispatch` (one row, timed out), `key-names-448` (A5 M6, timed out), `definition-source-426-real` (the row
    of a function of TypeScript), `languages` (F2-3, the terminal client, timed out), `buffer-default-directory`
    (the daily note of #374), `reconnect-tui` (two rows). In `end4`, 11 rows in 8 files: `debugger-sites`
    (check 21), `key-names-448` (A5 M6, timed out), the same row of #426, `languages` (F2-3, the terminal client, timed out),
    `tlisp-reference-469` (piece 2, the line of an entry, timed out), `server-memory-pressure` (timed out),
    `server-observability` (four rows), `reconnect-tui` (the banner over a minibuffer).
  - **Each of the ten files, run alone.** Behind a gate that was open (the load is that of the gate):
    `definition-source-426-real` 2 pass (6.11), `languages` 37 pass (5.73), `tlisp-reference-469` 16 pass (9.37),
    `reconnect-tui` 19 pass (5.26) — the quiet run `alone-quiet.sh end5`, on `cbb8056d` (the logs
    `alone-end5-<file>.log`, `alone-end5.launcher`; 302 looks at the gate from 10:25, 285 closed by the load, which
    went up to 267.52, and 13 by a heavy run of another tab: `gate-alone-end5.log`). With no gate:
    `debugger-sites` 14 pass, `vim-dispatch` 24 pass, `key-names-448` 14 pass, `reconnect-tui` 19 pass, `languages`
    37 pass (`alone-end1-outside.log`, on `6ccad9c3`); `definition-source-426-real` 2 pass and the file of the
    guard of BUG-16 2 pass (`alone-end3-rest.log`); `debugger-sites` 14 pass, `key-names-448` 14 pass,
    `server-memory-pressure` 3 pass, `server-observability` 5 pass (`alone-end4-outside.log`, on `cbb8056d`, from
    09:53: in it four files failed or did not end, so they were run again behind the gate, and those four results
    are not a reading; the load of that run is in no log). The row of the daily note
    of #374 (`buffer-default-directory`): 47 pass 1 fail on the tree at 07:52 (`alone-end1-outside.log`), 48 pass
    at 08:00:22 (`alone-end2-after8-buffer-default-directory.log`); it fails at 07:57 with the ten source files of
    `main` `3641eae9` in place of those of the piece, 47 pass 1 fail, the tree restored byte for byte
    (`alone-main-end2.log`): a row of the hour, on `main` too.
  - **C-13 is NOT MET by the letter.** The criterion asks for "the failures of `main` by name and no other". The
    twenty are. The 8, then the 11 others are in no full run of `main` this tab can read, so they are not shown to
    be failures of `main`. What is measured: every file passes alone, four of them behind an open gate. The
    decision of the user (2026-12-16 at 13:15, brought by the lead): "Land with a note".
- **Sweep (C-13):** on `cbb8056d` 62 passed, 2 failed in 2381 s: `eval-27-eval-last-sexp-buffer`,
  `eval-47-tabs-viewport-misc`, the two of `main` (RECORD-490, the Evidence); the gate open at a load of 9.38
  (`sweep-end4.log`). On `6ccad9c3` the same two, 62 passed, 2 failed in 506 s; load 9.71 (`sweep-end1.log`). No
  other.
- **C-14, the real client:** the script of step a on `cbb8056d`, behind the gate (load 9.01): after the workspace
  is saved and brought back by a new daemon (A) and in one daemon (B), and the REPL is reached by a switch to its
  name only (A2, B2), 100 cells of the 551 of its nine rows are drawn with a colour by `tmax --capture`, and 99 of
  the 132 on the screen of the client (`proof-end4.log`, `GRADE/495/proof-end/`). Step a had measured 0 of the 990
  of the capture and 0 of the 132 there. The same numbers on `6ccad9c3` (`proof-end1.log`).
- **Not evidence, kept by name:** `alone-main-end1.invalid.body` and `alone-main-buffer-default-directory.log` (a
  run where six files of `main` were put under the callers of the ninth: 0 pass, 48 fail, no reading);
  `mutations-end2-gate-closed.log` (a run chained after a gate that was closed); the four results named
  above in `alone-end4-outside.log`.
- **After the rebase on `main` `82a6f857`** (head `4e03c417`, the seventeen commits on `main`; no conflict; the six
  commits of `main` touch scripts, the commit check, CI, docs and one test file, none in common with the piece: the
  difference between `cbb8056d` and `4e03c417` is that between `9a2ec15e` and `82a6f857`, twelve files): the three
  typechecks exit 0 and hold no line `error TS` (`typecheck-land.log`); the rows of the piece, 20 files: 19 pass,
  `chore44-baseline-inventory.test.ts` its two rows of the known set (`rows-land.log`); four files alone behind a
  gate that was open: `debugger-sites` 14 pass (load 5.65), `key-names-448` 14 pass (6.00), `server-memory-pressure`
  3 pass (5.02), `server-observability` 5 pass (5.02) (`alone-land-<file>.log`, `gate-alone-land.log`,
  `land-checks.launcher`). The commit check of `main` `82a6f857`, `bun scripts/git-hooks/check-content.ts --from
  origin/main --to HEAD`, run through `private-run.sh` (which writes none of its arguments): exit 0 on `4e03c417`
  (`commit-check-1.log`) and on `5388126d`, the record with its Evidence before the second rebase
  (`commit-check-final.log`). The full
  unit suite, the sweep and the proof of step a were NOT run again on this head: by the word of the lead of 13:22,
  after the decision of the user. Not evidence, kept by name: `land-failed/` (a first run of `land-checks.sh` that
  failed on its own script, before any file ran).
- **The read of the evidence** (glm-5.4[1m], a separate headless session, read only; the prompt
  `GRADE/495/end/read-prompt.txt`, its answer `GRADE/495/end/read.md`): no number of the Evidence is without a log
  line; `C-13 NOT MET`, `C-14 MET`, `EVIDENCE: GAPS`, seven gaps, none in a number of C-13 or C-14: the row of
  `languages` in `end4` (the terminal client, not the capture); two numbers under one log, and an hour that no log
  holds; a file named that is not there; a load that is in no log of the run it was given for; a log that holds an
  exit and not its command; one omission (the proof of step a was not run again either); and one count in the
  section of round 2. Six are corrected above; the seventh is a correction by a new line, as the rule of this file
  asks: in the section of round 2, "Four mutations more (m20 to m24)" is to read "Five mutations more" (19 + 5 =
  24). The corrections were not read a second time.
- **A second rebase, on `main` `28a5ee35`**, just before the push: sixteen commits of `main` more (piece 5 of #469),
  two files in common with the piece, the manual and its `.info`. `docs/tmax/tlisp.texinfo` merged by itself in the
  three commits of the piece that touch it; `docs/tmax/tlisp.info` was built again by hand after each
  (`/usr/local/bin/makeinfo --no-split`, in `docs/tmax`): one file, two builds alike, and the file committed is
  byte for byte the build of the source committed (built once more on the head: no difference). No file under
  `src/` differs between the two heads. On the head `4399f9b6` (nineteen commits on `main`), the same light
  checks (`land-checks2.launcher`): the three typechecks exit 0 and hold no line `error TS` (`typecheck-land2.log`);
  the 20 files of the piece and the 12 files that read the manual, one at a time: 31 pass,
  `chore44-baseline-inventory.test.ts` its two rows of the known set (`rows-land2.log`); the four files alone behind
  an open gate pass (`alone-land2-<file>.log`: loads 5.03, 5.11, 7.72, 7.72); the commit check exits 0 on the head
  pushed (`commit-check-final2.log`; and once more on the record that says so, `commit-check-final3.log`). This
  bullet was not read by a second session. The full unit suite, the
  sweep and the proof of step a were not run again on this head either.
- **Landing:** by the word of the user (2026-12-16 at 13:15, brought by the lead at 13:22), "Land with a note":
  C-13 is not met by the letter, and the comment that closes the issue says so in plain words. Pushed
  `issue-495:main` without force after two rebases, on `main` `82a6f857` then on `28a5ee35`, the commit check
  exiting 0 just before.
  Grade 9 at round 2; the two rounds and the coach of round 1 were given by glm-5.4[1m] (codex at its limit at
  each probe). Under Open after the landing: Q-4 (a line in ADR-0334).
