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

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines.

- **Full unit suite:** Log: `GRADE/495/…`.
- **Sweep:** Log: `GRADE/495/…`.
- **Mutations:** Log: `GRADE/495/…`.
- **Typechecks:**
- **C-14, the real client:**
- **Landing:** main `<sha>`, grade N at round <k>. The comment on the issue: <link>.
