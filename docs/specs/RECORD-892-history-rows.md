# RECORD-892 — the record of the run of the list draws an input of several lines as ONE row (#892)

The history of the rounds of `SPEC-892-history-rows.md`. A section is added after each round, and
a line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This file is
never read whole in a round: a round reads the spec, the section of the round
before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | none (a line of the record) | MINOR | Two rows carried "(as on main)" in their titles while one half of each asserted the future row shape: each was red on main for its right half, but a title that says "(as on main)" is read as a row that passes on main (the convention of #839 item 2, M-15). Both retitled before the red was called | fixed at the bar (round 1): the two titles |

## Measured before round 1

Every line was measured on 2026-12-28 between 14:02 and 14:05 by the tab
`work-892-history-rows` (HIST892), on main `e0a05217f` (the base of the branch, which is the
branch's head too at this hour): NO file of `src/` changed. The probe
`GRADE/892/probes/census.test.ts` ran through `GRADE/892/one.ts` (the runner names the tree, the
head and the private temp folders in the first lines of its log). The logs:
`GRADE/892/logs/census-1.log` (2 rows red — a wrong count of the tab alone, M-5),
`census-2.log` (4 pass, 0 fail), `census-3.log` (4 pass, 0 fail; D2 added).

- **M-1 — one candidate of three lines: what main holds and draws (`census-2.log`, A, B, C, H).**
  The table `tlisp-repl-history-table` answers ONE candidate for the input
  `(defun zz-long (x)` + `C-j` + `  (let ((y (* x 2)))` + `C-j` + `    (+ y 1)))`: its value AND
  its display are the whole input, both hold the newlines. The session of the list holds 1 match;
  the view holds 1 row whose ONE segment (face `candidate`, selected) holds the whole display with
  the newlines; the counter reads `1/1`. The drawn line of the capture holds the newlines: the
  terminal shows so many screen rows for one candidate.
- **M-2 — a candidate that begins with a blank line (`census-2.log`, E).** `C-j` typed first, then
  `(+ 1 2)`, then `RET`: the form evaluates (`=> 3`) and the history holds the value
  `"\n(+ 1 2)"`. Its row's segment text begins with the newline. So the class exists on main, as
  the point 2 of the order says.
- **M-3 — the filter matches any line already (`census-2.log`, D; `census-3.log`, D2).** In the
  open list, the input `zz-long` (the first line) matches with spans `[7,14]`; the input `let`
  (only on the second line) matches the same one candidate with spans `[22,25]`. The match runs
  against the whole display; the spans point into the later line. The piece must keep the match
  and cut only the row.
- **M-4 — the parity of the builders on main (`census-2.log`, F, G).** `vertico-row` and
  `vertico-rows-bulk` answer IDENTICAL rows for the multi-line candidate (the whole display as one
  segment, face `candidate`). A single-line candidate is one row, its display, no mark.
- **M-5 — a slip of the tab, named so that it is not read as a defect of the editor
  (`census-1.log`).** The first run of the probe counted the three draft lines twice: the row
  expected `before + 4` lines after `RET` where `before` already held them — every form adds the
  value and the new prompt, two lines. Corrected; `census-2.log` is green.
- **M-6 — the callers of the list (the search of the census).** `completing-read` and
  `read-from-minibuffer` are called at about 40 places in 25 files under `src/tlisp/core/`
  (`agents/buffer.tlisp`, `agents/list.tlisp`, `commands/buffers.tlisp`, `command-line.tlisp`
  (comments), `commands/describe.tlisp`, `commands/dired.tlisp`, `commands/eval.tlisp`,
  `commands/execute-extended-command.tlisp`, `commands/file-ops.tlisp`, `commands/find-file.tlisp`,
  `commands/man.tlisp`, `commands/markdown/datatable.tlisp`, `commands/markdown/knowledge.tlisp`,
  `commands/markdown/navigation.tlisp`, `commands/occur.tlisp`, `commands/project.tlisp`,
  `commands/replace.tlisp`, `commands/save.tlisp`, `commands/tlisp-repl.tlisp`,
  `fikra/adapter.tlisp`, `fikra/diff.tlisp`, `fikra/modes.tlisp`, `fikra/skills.tlisp`,
  `fikra/threads.tlisp` (comments), `stagehand/log.tlisp`, `stagehand/stash.tlisp`,
  `adws`-door `adw-entry.tlisp`): each prompts over names (buffers, files, commands, functions,
  tags, headings, lines of occur, backends, skills, entries of agents and of stagehand, yes/no
  tables) or takes a raw typed answer, which is one line. None of their candidates can hold a
  newline; `tlisp-repl-history-table` is the ONE table whose candidates can. The cut in the row
  builders changes nothing for them.
- **M-7 — the readers of the rows.** Three doors draw the view, all through
  `renderMinibuffer` (`src/frontend/render/minibuffer.ts`): `src/client/tui-client.ts:114`,
  `src/steep/assam.ts:56`, `src/render/capture-frame.ts:35`. `renderSegments` lays one row into ONE
  screen line and cuts it at the width (#379); a segment text holding a newline is what makes the
  terminal show so many rows. No reader changes.
- **M-8 — the manual pins the old drawing (`docs/tmax/tmax.texinfo:1824`).** The key `M-r` of the
  section of the REPL says "An input of several lines stands on several rows of the list, and an
  input evaluated twice on two." The piece changes the first half of the sentence (C-7).
- **M-9 — the rows and their red (14:07 to 14:09).** The two files of rows ran on the tree of main
  `e0a05217f` (the branch's head; NO tracked file changed — the first line of each log names the
  head and the clean tree). `test/unit/repl-history-rows-892.test.ts` (`GRADE/892/logs/red-inproc-1.log`):
  3 pass, 7 fail. The three passes are the pins that say "(as on main)" (the one-line candidate
  drawn without the mark; the parity of the two builders on a display with newlines and on one
  without — the parity is main's and stays). Each red is the defect's: the row's segment holds the
  newline (`noNewlineInView` false, line 87); the drawn screen line holds the newline (line 98);
  the blank-first candidate drawn as `"\n(+ 1 2)"` instead of `… (+ 1 2)`; a later-line match
  painted `completion-match` into the drawn stream (received `["candidate", "completion-match",
  "candidate"]`, line 145); the two rows whose titles said "(as on main)" and whose failing half
  was the future row shape — retitled before the red was called (the match half is main's, measured
  M-3); the manual row (the old sentence stands). Two rows of the tab were wrong and the editor
  right: the count of the client setup (the draft lines counted twice, M-5's class again) and the
  direction of `Up` written turned around (M-10). `test/unit/repl-history-rows-client-892.test.ts`
  (`GRADE/892/logs/red-client-2.log`): the proof row RED — the screen shows the candidate of three
  lines as so many physical rows (received `(defun zz-long (x)`, `(let ((y (* x 2)))`,
  `(+ y 1)))` where ONE row `(defun zz-long (x)…` is asked); the one-line pin and the removal guard
  pass.
- **M-10 — the slips of the tab, each caught by a run and none by an eye.** (1) The count of the
  census setup counted the draft lines twice (M-5). (2) The same class in the client row: the
  buffer after the defun was expected at 8 lines where 7 is right (`red-client-1.log`). (3) The
  direction of `Up` written turned around in the client row: after Enter the chosen input stands at
  the prompt and `Up` recalls the input BEFORE it (the OLDER one, as the manual says) — the row
  waited for the draft (`client-green-1.log`: received `[7, "TLISP> (+ 1 2)"]`, the editor right).
  (4) `fboundp` of a PRIVATE name as the judge of a module load (`load-cut-1.log`: false for
  `vertico-row-cut`, which no export carries): the exported names are the judge. (5) The `.info`
  read as one line: makeinfo wraps it (`rows-green-1.log`, `-2.log`); the wrap is read as one space.
- **M-11 — the cut, and its greens on the head (14:11 to 14:20).** The cut is in
  `vertico.tlisp` (`vertico-row-cut`, `vertico-row-span-in`, `vertico-candidate-segments` — the
  T-Lisp reference) and in `stdlib.ts` (`verticoRowOf`, the port): identical, the parity row pins
  it. The judge of the edit ran first: the parentheses counted line by line (depth 0 at the end),
  the real parser reads the whole module, `require-module editor/completion/vertico` loads it in an
  editor of the process (`GRADE/892/logs/load-cut-2.log`: 2 pass — the row of `ab\ncd` is
  `a`(match)`b…`, the blank-first row is `… (+ 1 2)`, the bulk equals the reference). Then the rows:
  `rows-green-3.log` 10 pass, 0 fail; `client-green-2.log` 3 pass, 0 fail (the proof of the issue
  through the real client: ONE row, Enter puts the three lines back, `Up` recalls the older input
  and `Down` brings the chosen back). The manual sentence is written
  (`docs/tmax/tmax.texinfo`, "An input of several lines stands on ONE row of the list, shown by its
  first line that has a character and a mark that it continues, and an input evaluated twice on
  two.") and `make info` rebuilt `tmax.info`. The neighbours: 29 files in three batches
  (`GRADE/892/logs/nb-a.log`, `nb-b.log`, `nb-c.log`, 14:15 to 14:18): 29 of 29 files exit 0 — the
  pins of the bulk port (`vertico-bulk-rows`), the renderers (`minibuffer-renderer`,
  `render-minibuffer-wide`, `render-visual`, `daemon-capture-parity`), the lists and their prompts
  (the completion framework, the #807 rows, `buffer-completion`, `file-completion`, `mx-completion-cache`,
  `completion-key-905`, `word-completion-931` and its client file), the REPL and its history (the
  rows of items 1 to 3 of #839, process and client), the counting files (`command-docstrings-429`,
  `tlisp-repl-393`), the rules of the text (`description-rules-447`, `manual-mode-keys-470`),
  `occur-enter-869`. The three typechecks on the working tree: exit 0, 0, 0 (14:20).

## Round 1 — 2026-12-28

(not run yet)

## Evidence (written once, at the end)

(not yet)
