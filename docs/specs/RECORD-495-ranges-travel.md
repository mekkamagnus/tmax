# RECORD-495 — the record of the run of the ranges of a buffer go with its text (#495)

The history of the rounds of `SPEC-495-ranges-travel.md`. One line is added after each round; nothing
that is written is reworded. A correction is a new line that says what it corrects. This file is
never read whole in a round: a round reads the spec, the section of the round before, and the
table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|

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

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines.

- **Full unit suite:** Log: `GRADE/495/…`.
- **Sweep:** Log: `GRADE/495/…`.
- **Mutations:** Log: `GRADE/495/…`.
- **Typechecks:**
- **C-14, the real client:**
- **Landing:** main `<sha>`, grade N at round <k>. The comment on the issue: <link>.
