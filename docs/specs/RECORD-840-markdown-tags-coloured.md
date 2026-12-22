# RECORD-840 — the record of the run of markdown-mode colours #tags inline (#840)

The history of the rounds of `SPEC-840-markdown-tags-coloured.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and
the table of findings. Rule: `rules/specs.md`.

The branch is `issue-840`. It was built on main `202b0631` and rebased on main `2a4df20a` on
2026-12-23 at 00:48, before the first round: the commits of the branch are named below by their
subject (a rebase changes a sha).

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | The finding | Status |
|---|---|---|---|---|---|

## Measured before round 1

What was measured to write the spec. One line by measure: what was measured, by what command, what
was observed. Every number comes from the log the line names. A time read while another tab held
the lock of the machine is no time of the record: it is said so where it stands.

- **M-1. The rows on the tree of main `2a4df20a`, each file alone.** By `ONE_TREE=/tmp/l840m/m bun
  GRADE/840/one.ts round-1-red-on-main-2 …` at 00:52–00:54 (a clone of the repository at that sha,
  with the four files of rows copied in; `git -C /tmp/l840m/m rev-parse HEAD` answered `2a4df20a`):
  `markdown-code-840` 0 pass, 1 fail (the file does not load: `src/editor/api/markdown-code.ts` is
  not on main); `buffer-fontify-840` 0 pass, 1 fail (does not load: `buffer-fontify.ts` is not on
  main); `face-line-840` 0 pass, 14 fail; `markdown-tags-840` 0 pass, 44 fail. END RED: 0 of 4
  files exit 0. Log: `GRADE/840/logs/round-1-red-on-main-2.log`.
- **M-1b. A correction of a first reading.** The same four files on the base of the branch
  `202b0631`, at 00:00–00:01 (`round-1-red-on-main.log`): `markdown-tags-840` 1 pass, 42 fail. The
  row green there was "a buffer whose major mode has no fontifier is left as it is": it read no
  line and no colour, which is true with no fontifier at all. The row proves its witness since (the
  commit "test(markdown): #840 — the row of a mode without a fontifier proves its witness"): it
  shows a buffer of markdown with a tag right after and reads it whole. Red on main with that text:
  `round-1-red-on-main-tags-3.log` (0 pass, 43 fail) and `-4.log` (0 pass, 43 fail), on `202b0631`.
- **M-2. The pass on a line of the synthetic buffer.** By `GRADE/840/probes/measure-5.test.ts` at
  23:38 on 2026-12-22, the lock of the machine free (`heavy-run.ts status`: holder none): the pass
  the frame runs (`beforeFrame` on the buffer an edit left; the plan and the fontifier), the median
  of 30: **0.754 ms** on a line without a tag, **0.744 ms** on a tagged line; the insert by the
  primitive: 0.492 ms and 0.485 ms; the plan of a clean buffer (5,000 lines read, 2,000 ranges
  compared): 0.327 ms; the states of code of the 5,000 lines from the top: 0.972 ms. Log:
  `GRADE/840/logs/measure-5.log`. The time of the record for C-17 is the run of
  `GRADE/840/measure-piece.test.ts` under the lock of the tab (M-12).
- **M-3. THE BUDGET (C-10).** The same probe: the recolour of the edited line is **0.754 ms**
  without a tag and **0.744 ms** on a tagged line, against the 5 ms of the issue: about a seventh.
  The row of the budget at four runs of its file on the branch (under the lock of another tab): the
  pass 0.743 to 0.834 ms on a line without a tag and 0.829 to 1.229 ms on a tagged line, an edit and
  its frame 3.369 to 12.659 ms, a frame alone 0.410 to 0.445 ms. Logs:
  `round-1-rows-2.log` (0.769 and 1.229 ms; 12.659 ms; 0.433 ms), `round-1-rows-3.log` (0.806 and
  0.829 ms; 3.568 ms; 0.445 ms), `markdown-tags-840-9.log` (0.834 and 0.996 ms; 3.562 ms; 0.410
  ms), `markdown-tags-840-10.log` (0.743 and 0.929 ms; 3.369 ms; 1.603 ms).
- **M-4. The first frame of a buffer (the whole pass).** The same probe at 23:38, the lock free:
  **575 ms** on the synthetic buffer of the issue (5,000 lines, 1,000 tagged, 2,000 ranges). Under
  the lock of another tab (`measure-dry-2.log`, 01:00): 3,833 ms there; a journal of 300 lines and
  30 headings 25.8 ms; a journal of 2,000 lines and 200 headings 240 ms — times under load.
- **M-5. The frame and the wire with 2,000 ranges on the buffer.** The same probe: a frame of the
  unchanged buffer **0.525 ms**; the frame after an edit (a new buffer: its spans made again) 2.87
  ms; the spans with a face on the state: 2,000; their JSON on the wire **142,379 bytes**; the whole
  state 1,893,032 bytes (`measure-dry-2.log`).
- **M-6. The real client (C-12).** The measure of tmax-use (`bun tmax-use/test/cli.ts
  ./tmax-use/tags-840.tmax-use.ts`, the daemon started by the runner on a private socket from the
  tree of the worktree): 1 passed, 2.33 s. Log: `GRADE/840/logs/e2e-11.log`; the two captures it
  prints are these:
  `ESC[1mESC[38;2;97;175;239m#nextESC[0m` on the heading (the colour of help-link and the bold of
  the heading) and `ESC[1mESC[38;2;198;120;221m#doingESC[0m` on the line typed (help-mode-name).
  THE REAL PATH (the daemon of the process on a socket of its own, the real terminal client in a
  pseudo-terminal of 80 by 24): 1 pass, 7.0 s under the lock of another tab. Log:
  `GRADE/840/logs/round-1-real-path-4.log`.
- **M-7. What the real client found.** The first run of the measure (`e2e-2.log`, 23:35 on
  2026-12-22) drew the heading `ESC[1mESC[38;2;224;108;117m## call the bank #nextESC[0m`: the tag
  in the colour of the heading, one token of the theme, the face under it by the rule F1-6 of
  SPEC-423. The rows of the piece read the spans of the state and were green. That is Q-7 of the
  spec, built on its recommended option: a face over a token, property by property.
- **M-8. The rows of the rule of Q-7 (C-15).** Before the merge was changed: `faces.test.ts` 49
  pass, 2 fail (`round-q7-red-1.log`); after: `faces.test.ts` 51 pass, 0 fail (`round-q7-rows-3.log`);
  `languages.test.ts` 37 pass, 0 fail (`round-q7-rows-2.log`); the files of the help and of the
  capture (`round-q7-rows-4.log`, under the lock of another tab): help-capture-446 9, help-faces-446
  10, help-page-faces 16, help-page-languages 16, daemon-capture-parity 3, render-visual 37, all 0
  fail; in that run three rows of timing of F1-4 were red (5.2 to 6.2 s a row): rows of time under
  load.
- **M-9. The neighbours before round 1.** Thirty-four files that name the faces, the help, the
  manual, the markdown, the inventories and the reference, each alone, before anything was written
  (`pre-r1-neighbours-1.log`, `pre-r1-neighbours-2.log`, 23:36–23:43): END RED 14 of 17 and 14 of
  17. Red: `chore44-baseline-inventory` (2 rows), `command-docstrings-429` (2), `editor-api-registry`
  (1), `tlisp-reference-469` (1), `tlisp-repl-393` (1), and `markdown-module-boundaries` (2 rows: 3
  pass, 2 fail on the branch and on main `2a4df20a` too — `round-1-red-on-main.log`).
- **M-10. The same neighbours after the inventories and the reference were written.**
  `editor-api-registry` 12 pass, `chore44-baseline-inventory` 7, `tlisp-repl-393` 25
  (`pre-r1-inventories-1.log`); `command-docstrings-429` 23 and `tlisp-reference-469` 30
  (`pre-r1-inventories-2.log`): END GREEN. After the rebase on `2a4df20a`: the four files of the
  inventories again, END GREEN (`rebase-1-inventories.log`, 00:49–00:50, under the lock of another
  tab).
- **M-11. The rows of the piece on the branch, each file alone.** `markdown-tags-840` 45 pass,
  `buffer-fontify-840` 28 pass (`round-1-rows-mutants-1.log`), `face-line-840` 14 pass
  (`face-line-840-14.log`), `markdown-code-840` 28 pass (`code-6.log`): 115 rows, 0 fail.
- **M-12. The run under the lock of the tab (`s1`): the measures of the record, the full unit suite
  once, the three typechecks, and the compare by name with the baseline of main `2a4df20a`.**
  Started detached at 00:59:33 on `86c517e6`, queued behind two takes of other tabs. Its logs are
  under `GRADE/840/landing/` (`s1-measure.log`, `s1-suite.log`, `s1-compare.log`,
  `s1-typecheck-*.log`). What it says is written here, in a row that joins this table, when it has
  ended: nothing of it is known at the writing of this line.

- **M-13. The names of five logs changed.** Before round 1 was started, the logs of the readings on
  the base of the branch (`202b0631`) left the names a round reads (`round-1-…`) for names of their
  own: `round-1-red-on-main.log` is `pre-r1-red-on-main-202b0631.log`;
  `round-1-red-on-main-b.log` is `pre-r1-red-on-main-b-202b0631.log`;
  `round-1-red-on-main-tags-2.log`, `-3.log` and `-4.log` are
  `pre-r1-red-on-main-tags-2.log`, `-3.log` and `-4.log`. M-1b and M-9 name them as they were
  written. Their content is not changed. The log of M-1 keeps its name (`round-1-red-on-main-2.log`).

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.
