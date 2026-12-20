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
| F-3 | 1 | C-2, C-3 | MINOR | the same file, rows 3 and 4: the command and the key are held with `*project-ignore-extra*` empty only; no row sees the extra names reach the search | out of this piece since round 1: measured in round 2 (the variable cannot be set) |
| F-4 | 1 | C-5 | MINOR | `docs/tmax/tlisp.texinfo`: three example lines of the entry do not stand in the column of `; =>` of their neighbours (lines 9972, 9982, 9986 at the head of round 1) | open, and it cannot be closed (round 4): the line cannot stand in the column; MINOR, left as it is |
| F-5 | 2 | C-5 | MINOR | `docs/tmax/tlisp.texinfo`, the entry `project-search`: no example line showed what the third argument does (the line that named a list gave the same list as the call without it; the other searched a folder with no file); no line of the reference would change if the names were not read | fixed after round 2 |
| F-6 | 2 | none: the file that is the evidence of C-1 to C-4 | MINOR | `test/unit/project-search-564.test.ts`: the helper `readText` was defined and called nowhere (`readFileSync` served it only) | fixed after round 2 |
| F-7 | 3 | C-4 | MINOR | `test/unit/project-search-564.test.ts`, row 2: no row held that the count is checked BEFORE the strings (both calls had two arguments); a call refused by both would hold it | fixed after round 3 |
| F-8 | 4 | C-5 | MINOR | `docs/tmax/tlisp.texinfo:9967`: the last line of the paragraph of the entry ran past the width of the lines above it (81 columns where the others hold 71) | fixed after round 4 (no grader has read that fix) |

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

## Round 2 — 2026-12-20

A CONFIRMATION: the fixes made after the 9 of round 1, read by the grader.

- **Head:** `7c0afd9d`, "fix(project): #564 — after the 9 of round 1: the refusal keeps what it replaces carried; the rows hold the whole of C-1; the examples stand in their column" (the last third of that subject was NOT so at that head: see F-4 below). The spec before it: `83452e9d`, "docs(specs): SPEC-564 — after round 1 …". **Grader:** glm-5.4[1m].
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET — findings 1, 2; C-6 MET; C-7 DEFERRED; C-8 DEFERRED. `GRADE: 9/10` — three findings, all MINOR (`GRADE/564/round-2/grade.md`). The rows carried: F-1 closed; F-2 closed; F-4 NOT closed (finding 1).
- **Coach:** none (a round at the bar has no coach). `coach 0`.
- **Classes:** the column of `; =>` in the examples (F-4 again: four lines stood apart; I had taken the form of the manual for a call too long — two spaces — for an answer where the entry asked for one column); an example that shows what the argument does (F-5); a helper nobody calls (F-6).
- **The measure of F-3** (out of this piece): `(setq *project-ignore-extra* (list "skipme"))` from outside the module is refused — `EvalError/RuntimeError: set!: variable '*project-ignore-extra*' is not defined` (`logs/green-4.log`, 02:32); the name is not exported (`(export project-root project-root-set …)` of `src/tlisp/core/commands/project.tlisp`) and `module-lookup` exposes exported symbols only (`test/unit/module-system.test.ts`, "module-lookup only exposes exported symbols"). No row of this piece can give the extra names.
- **Fix:** made after the 9 of round 2; the commit is named in the section of round 3. The examples of the entry are written again with short names (`w`, `s`, `d`): every line that holds an expectation stands with its `;` as the 40th character, save the witness line, which binds the three words of the signature and is 97 characters at the least — the form of the manual for a call too long for the column is two spaces (as `buffer-set-fixed-lines`, `scan-visible-column`, `text-object-region` and `shell-resize` do in the same file). The calls that show the argument: a folder of the list (a line that gives one file where the call without the list gives two) and a file of the list (a line that gives the empty list).
- **Tokens (bytes / 4):** prompt 8300, spec 1933, verdict 650, coach 0.
- **Apart, by the grader, each taken up here:** the record had no section for round 2 and no measure of F-3 while the spec and the table pointed to it (this section holds both); the subject of `7c0afd9d` said the examples stand in their column (they did not: said above); the section "Seen red on the code of main" named `red-on-head-r2.log` as the witness of the file as committed and quoted the title of row 2 before its change.
- **Correction of the section "Seen red on the code of main":** the witness of the file as it is after the fixes of round 1 is `red-on-head-r4.log` (0 pass, 4 fail, the four titles of the head; the file of `main` `3e221b75` written in, the fix put back, `cmp` equal). A witness `r3`, made at 02:44, took the file from `HEAD`, which was no longer `main` (3 pass, 1 fail): it measured the fix of round 1, not the code of `main`; the script names `3e221b75` since. The title of row 2 at the head is "two or three arguments are taken, and a third that is not a list ignores nothing; one and four are refused as the count was refused before, with a message that says how many are taken", red on the code of `main` on its first assertion (`toMatchObject`: received the refusal of `main`, without its field, its value and its constraint).

## Round 3 — 2026-12-20

A CONFIRMATION: the fixes made after the 9 of round 2, read by the grader.

- **Head:** `d06841a5`, "fix(project): #564 — round 2: the examples show what the argument does and stand in one column; the helper nobody calls is gone". **Grader:** glm-5.4[1m].
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET — finding 1; C-5 MET; C-6 MET; C-7 DEFERRED; C-8 DEFERRED. `GRADE: 9/10` — one finding, MINOR (`GRADE/564/round-3/grade.md`). The rows carried: F-1, F-2, F-5 and F-6 closed. **F-4 was NOT put to the grader:** its Status did not end as the script of the prompt reads a row not closed ("fixed after round N"), so the prompt of this round did not carry it; the grader found nothing to say of the column under C-5, but that is not a closure. Its Status is `fixed after round 2` since, and the note that round 2 found it not closed after round 1 is here.
- **Coach:** none (a round at the bar has no coach). `coach 0`.
- **Classes:** a row that holds the order of two checks (F-7: the count before the strings).
- **Fix:** made after the 9 of round 3; the commit is named in the section of round 4. Row 2 gains a call refused by both — `(project-search 1)` — and reads the refusal of the count; the mutation run gains a mutant that moves the strings before the count (thirteen in all).
- **Tokens (bytes / 4):** prompt 9225, spec 1933, verdict 793, coach 0.
- **Apart, by the grader (about the spec and the record), each taken up:** the census said 12 example lines after the piece: the entry holds 14 at the head (the spec says 14 since, in a commit of its own); the section "Seen red on the code of main" names `r2` and the titles of before round 1 — its correction of round 2 stands, and the witness of the file as committed after round 2 is `red-on-head-r5.log` (0 pass, 4 fail, the four titles of the head); no validate of the manual had read the examples of round 2 (`make -C docs/tmax validate`: exit 0 on the final text, `logs/make-validate-2.log`, 03:15:30).

## Round 4 — 2026-12-20

The LAST CONFIRMATION (said in its prompt): the fix made after round 3 and the rows not closed, read by the grader.

- **Head:** `945c0189`, "fix(project): #564 — round 3: a row holds that the count is checked before the strings" (the spec before it: `1f2207c7`, "docs(specs): SPEC-564 — after round 3 …"). **Grader:** glm-5.4[1m].
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET — two findings, both MINOR, "fails no word of the criterion"; C-6 MET; C-7 DEFERRED; C-8 DEFERRED. `GRADE: 9/10` (`GRADE/564/round-4/grade.md`). The rows carried: F-1, F-2, F-5, F-6 and F-7 closed; F-4 NOT closed by its finding 1.
- **Coach:** none. `coach 0`.
- **F-4 stays open, and it cannot be closed:** the witness line of the entry (`tlisp.texinfo:9972`) binds the three words of the signature; the grader measured that it cannot be brought into the column ("even with the call on a second line under the bindings it is 40 characters") and that it has the form the manual gives a line too long for its column (two blanks before `; =>`). The other thirteen lines of the entry stand in one column. It is MINOR, it fails no word of a criterion, and it is left as it is: a finding for the lead, with the issue of the form of the manual itself (one column, or two blanks for a long line).
- **Classes:** the width of the lines of a paragraph (F-8: a line of 81 columns where its neighbours hold 71).
- **Fix after the 9 of round 4:** the paragraph of the entry is filled again, no line past the width of its neighbours (`tlisp.info` rebuilt; `make -C docs/tmax validate` exit 0 on that text, `logs/make-validate-3.log`). No grader has read that fix: the loop stopped at its fourth 9, as the prompt of round 4 said it would.
- **Tokens (bytes / 4):** prompt 9365, spec 1946, verdict 757, coach 0.
- **Apart, by the grader (about the record):** the section "Seen red on the code of main" names `r2` with the titles of before round 1. Its corrections stand (rounds 2 and 3); for the file as committed at the head the witness is the one named under Evidence.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec (C-7 and C-8) are judged from these lines. The logs are under `GRADE/564/` (not
committed); the heavy runs were made once, at the 9, under the lock of the machine (`rules/machine.md`).

- **Seen red on the code of main (C-7):** the test file as it is committed after round 3 — 0 pass, 4 fail on the code of `main`
  `3e221b75` (the file of the primitive of `main` written in, the fix put back, `cmp` equal): `logs/red-on-head-r6.log`; green on
  the fix: 4 pass (`logs/green-7.log`). The first witness of the file before round 1: `logs/red-on-head-r2.log` (4 of 4).
- **Full unit suite (C-8):** on `64027ab1` (the piece on `main` `c3194092`): "Ran 9349 tests across 471 files" (1460 s), 9315 pass,
  23 fail. Against the baseline of `c3194092` (24 fail of 9345 rows, `GRADE/564/landing/baseline.log`) BY NAME: 20 AS ON MAIN, 4
  GONE, 3 NEW (`GRADE/564/landing/compare.log`); the three NEW, each green alone on the tree of `main` (`alone.log`). Told apart
  on the HEAD, alone, under the lock (`GRADE/564/landing/apart-b.out`): `hscroll-497-client.test.ts` 24 of 24;
  `main-baseline.test.ts` 31 of 31; `stagehand-log.test.ts` 20 of 21 once, then 21 of 21 three times out of three
  (`apart-s290-head-1..3.log`), while the same file on the tree of `main` `c3194092`, alone under the same lock, was red two
  times out of three — once on `#290 … refs/tags precedence`, once on `#290 … refs/remotes` (`apart-s290-main-1..3.log`). So the
  three names are rows of chance of files that `main` holds as they are; none is of the piece. (Those six logs are under
  `GRADE/056/trial-stop/` of the tab, beside the suite's log.) Log: `GRADE/564/landing/suite-unit.log`.
- **Sweep:** 62 passed, 2 failed — `eval-27-eval-last-sexp-buffer.yaml` and `eval-47-tabs-viewport-misc.yaml`, the two playbooks
  red on `main` in every sweep of the tab since 2026-12-17. Log: `GRADE/056/landing/chain-b.out`.
- **Mutations:** 13 of 13 killed, the control green (the head `64027ab1` copied into a disposable folder). Log:
  `GRADE/564/logs/mutations.log`, by mutant `GRADE/564/logs/mutation-M<n>.log`.
- **Typechecks:** `bun run typecheck` (src, test, tmax-use, bench): exit 0 (`logs/typecheck-3.log`); `typecheck:test` after the
  row of round 3: exit 0 (`logs/typecheck-test-4.log`). `make -C docs/tmax validate`: exit 0 on the final text of the manual
  (`logs/make-validate-3.log`). The reader of the reference: `tlisp-reference-469.test.ts` 30 of 30 on the examples of round 2
  (`logs/ref-7.log`).
- **Landing:** main `907c007b` (the piece rebased on `78cd482d`: three commits rebuilt `tlisp.info` from the merged `.texinfo`; on that head the file of the piece 4 of 4, the reader of the reference 30 of 30, `make -C docs/tmax validate` exit 0, the four typechecks exit 0, the commit check exit 0), grade 9 at rounds 1, 2, 3
  and 4 (9, 9, 9, 9). The comment on the issue: https://github.com/mekkamagnus/tmax/issues/564#issuecomment-7878449501. Left open for the lead: F-4 (MINOR, the witness line of the entry cannot stand in the column); the extra
  names that can never be given (`*project-ignore-extra*`, under "Out of this piece" of the spec); the two rows of chance of
  `stagehand-log.test.ts` on `main`.
