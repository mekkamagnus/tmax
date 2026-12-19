# RECORD-564 — the record of the run of the project search takes the ignores list its command passes (#564)

The history of the rounds of `SPEC-564-project-search-takes-its-ignores.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and the
table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-4, C-6 | MINOR | `src/editor/api/project-ops.ts:89`: the refusal of the count lost three details the old one carried (`field: 'args'`, `value: args.length`, `constraint`); no row would see it (`refusal` reads the variant and the message only); the line writes single quotes where the file writes double | fixed after round 1 |
| F-2 | 1 | C-1 | MINOR | `test/unit/project-search-564.test.ts`, row 1: "a file of one is not searched" and "on top of the names already ignored" are held by no row (a folder alone is named; no file under a default name is made) | fixed after round 1 |
| F-3 | 1 | C-2, C-3 | MINOR | the same file, rows 3 and 4: the command and the key are held with `*project-ignore-extra*` empty only; no row sees the extra names reach the search | out of this piece since round 1: measured, the variable cannot be set (the record, round 2) |
| F-4 | 1 | C-5 | MINOR | `docs/tmax/tlisp.texinfo`: three example lines of the entry do not stand in the column of `; =>` of their neighbours (lines 9972, 9982, 9986 at the head of round 1) | fixed after round 1 |

## Measured before round 1

What was measured to write the spec, on the branch `issue-564` from main `3e221b75`. One line by measure: what was
measured, by what command, what was observed. The logs are under `GRADE/564/logs/` (not committed).

| # | What was measured | By what | What was observed |
|---|---|---|---|
| 1 | The two places of the defect on `main` | `sed -n 62,68p src/tlisp/core/commands/project.tlisp`; `sed -n 86,99p src/editor/api/project-ops.ts` at `3e221b75` | The command calls `(project-search *project-root* pattern *project-ignore-extra*)` (line 68); the primitive validates "exactly 2" (lines 86-88) and reads a third argument at lines 96-98 |
| 2 | The history of the two places | `git log --no-patch -L86,87:src/editor/api/project-ops.ts`; `git log --no-patch -L68,68:src/tlisp/core/commands/project.tlisp` | Both were written so by #164 (`5a5fedd8` and `b0b240e8`): the search from its command never ran |
| 3 | The members of the class in `src/editor/api/project-ops.ts` | `rg -n 'validateArgsCount' src/editor/api/project-ops.ts`, read beside the lines that read `args[1]` / `args[2]` | 2: `project-files-walk` (exactly 1; its body reads a second, line 65) and `project-search` (exactly 2; its body reads a third) |
| 4 | The calls of the primitive | `rg -n '\(project-search ' src`; `git grep -n project-search 3e221b75 -- test/unit` | In the sources: 1 (`project.tlisp:68`). In the tests on `main`: `project-ops.test.ts:79` (two arguments) and the rows of the reference (`tlisp-reference-469.test.ts:841, 858`) |
| 5 | The rows that hold what `SPC p s` does on `main` | `git grep -n "SPC p s" 3e221b75 -- test/unit` | One file names the key in a list of keys it does not press (`manual-keys-470.test.ts:99`, `KEYS_NOT_LANDED`); no row holds what the key does |
| 6 | What the manual says | `git grep -n 'fails on this head' 3e221b75 -- docs/tmax/tlisp.texinfo` | One sentence (line 9828): both commands "fail on this head" because the two names refuse the ignores list |
| 7 | The other issues of the same keys | `gh issue view 614`; `gh issue view 310` | #614 is open: `SPC p f` and `SPC p s` end in an arity error, `SPC s o` in a marginalia error. #310 is open and blocked: `SPC p s` is to be rerouted through the grep subsystem |
| 8 | The typechecks and the manual | `bun run typecheck`; `make -C docs/tmax validate` | exit 0; exit 0 (`logs/typecheck-1.log`, `logs/make-validate-1.log`) |

## Seen red on the code of main

The test file of the piece, as it is committed, on the code of `main` `3e221b75`: the file of the primitive as HEAD holds it is
written in the tree (the fix copied aside first), the file runs alone through `scripts/run-bounded.ts`, and the fix is put
back (`cmp` equal). Command: `sh GRADE/564/red-on-head.sh r2` (the file of the piece as it is committed; a first witness, `r1`, was made before the row of the refusals held the variant). Log: `GRADE/564/logs/red-on-head-r2.log`.

| Row | Title | Red on `main`, on its assertion |
|---|---|---|
| 1 | the third argument is the list of names to ignore on top of the defaults | `executeTlisp`: `ValidationError/ConstraintViolation: project-search requires exactly 2 arguments` |
| 2 | two or three arguments are taken, and a third that is not a list ignores nothing; one and four are refused, and the refusal says how many are taken | the first assertion: received `ConstraintViolation: project-search requires exactly 2 arguments` |
| 3 | `project-search-cmd`, with a root and a pattern, puts the matches in `*Search Results*` and shows that buffer | `executeTlisp`: `T-Lisp failed: (project-search-cmd "has")`: `project-search requires exactly 2 arguments` |
| 4 | `SPC p s` ends in `*Search Results*`, shown, with the lines of the project | the first assertion: received `["a.txt", false]` for `["*Search Results*", true]` |

0 pass, 4 fail. On the fix, the same file: 4 pass, 0 fail (`logs/green-3.log`).

## Round 1 — 2026-12-20

- **Head:** `731274b8`, "fix(project): #564 — project-search takes the ignores list its command passes: a third, optional, argument". **Grader:** glm-5.4[1m].
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET; C-7 DEFERRED; C-8 DEFERRED. `GRADE: 9/10` — four findings, all MINOR (`GRADE/564/round-1/grade.md`). The loop stops at its first 9.
- **Coach:** none (a round at the bar has no coach). `coach 0`.
- **Classes:** the refusal of the count lost the details of the refusal it replaces (F-1); the rows hold less than the words of the criteria (F-2: a file named, the names already ignored; F-3: the extra names through the command and the key); the column of `; =>` in the examples (F-4).
- **Fix:** made after the 9, by class; the commit is named in the section of round 2.
- **Tokens (bytes / 4):** prompt 6271, spec 1698, verdict 981, coach 0.
- **Apart, by the grader (not findings about the fix), each taken up:**
  - The record had no word on a red of row 4 on the fix (`logs/green-1.log`, 1 fail): the files of the helper ended with an end of line, and the empty pattern found the line after it; the helper writes files without one since (`green-2`, `green-3`: 4 pass). The line after an end of line in a real file is the point Q-2 of the spec.
  - The green of the reader of the reference was had under a limit of 40 minutes (`ref-5.log`: 30 of 30 in 12 min 23 s); under the limit of the runner for one file (10 minutes) the same reader was ended by the limit (`ref-4.log`, exit 124) while the suite of `main` held the lock. The failures of `ref-1` to `ref-3` name lines of earlier drafts of the entry, which the head no longer holds.
  - The census of the spec said 2 names whose count is "exactly N" while the body reads one more: that is `main`; at the head one is left (`project-files-walk`). The row is corrected in the spec.
  - The prompt of the round named the binding of `SPC p s` with no line number (the pattern of the script did not match the line): the script is corrected.
