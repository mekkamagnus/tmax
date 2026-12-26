# RECORD-905 — the record of the run of the completion key (#905)

The history of the rounds of `SPEC-905-completion-key.md`. A section is added after each round, and a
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
| F-1 | 1 | C-2 | MINOR | The row that searches the sources is narrower than the words of its criterion: it saw a binding at the head of a line alone, and read the files of T-Lisp and of TypeScript alone, not the pages of Markdown under `src` (`test/unit/completion-key-905.test.ts:112-117` at the head of the round) | fixed after round 1 |
| F-2 | 1 | C-4 | MINOR | The name the tokenizer hands to tmux (`C-/`) is pinned by the tokenizer's own answer alone: no row sends it through a real tmux, so the headed half is not measured (`tmax-use/src/keys.ts:220`) | answered in the spec after round 1 |
| F-3 | 1 | none | MINOR | M-8 says that the three mutants M12, M13 and M14 are killed by the row that changed after the walks; the row of C-2 that searches the sources kills them, and it did not change | fixed after round 1 (the correction below) |
| F-4 | 1 | C-8 | MINOR | M-3 says "the final rows" of a run made before the commit `20899e22a` re-worded one row: the final form of that row was not seen red on main | fixed after round 1 (the correction below) |

## Measured before round 1

Every measure was taken on the branch at its start (from main `f87d1ea52`), before one line of the piece
was written: the probe `GRADE/905/probe-keys.test.ts` (not committed), run alone through
`scripts/run-bounded.ts` with a private HOME, TMPDIR and socket (`GRADE/905/one-here.ts`), in a daemon of
the test's own process and the real terminal client in a pseudo-terminal. The logs are under
`GRADE/905/logs/` (not committed).

- **M-1 — the byte and the key, through the real client and in an editor of the process, BEFORE the
  piece** (`logs/measure-2-before.log`, on `f87d1ea52`; the first run, `logs/measure-1-before.log`, ended
  at its own setup: it waited for the word `buffer-line` on a screen that holds `(buffer-lin 0)`; the
  wait was corrected and nothing else changed).
  - **The name the handler gives.** In an editor of the process, `normalizeKey` keeps the byte `0x1F`
    as the raw character (code point `1f`), as it keeps `0x1E`; `0x1C` is `C-\`, `0x1D` is `C-]`, `ESC`
    `/` is `M-/`.
  - **The resolver** (`(key-binding KEY STATE)`, an editor of the process): `M-/` answers
    `("(completion-at-point)" "source" "insert")` in the insert state and nil in the normal, visual,
    command and mx states; `C-/`, `C-_` and `C-7` answer nil in the five states.
  - **A terminal of the editor:** `keyToPtyBytes` answers null for the byte (nothing is sent to the
    program of a terminal for it).
  - **The tokenizers.** The playbooks: `parseKeys("<C-/>")` is refused (`unsupported special key <C-/>
    at offset 0`). `tmaxclient --keys`: `parseKeySequence("<C-/>")` gives the NAME `C-/` (the codes
    `43 2d 2f`), and `parseSingleKey("<C-/>")` gives `<C-/>` with its brackets.
  - **The real client, the insert state**, on the word `(buffer-lin` at its end (the column 11), in
    four buffers: `probe.tlisp` (lisp), `probe.md` (markdown), `probe.txt` (text) and `*scratch*`
    (lisp-interaction). The byte `0x1F`: the status line says `Unbound key: ` and the RAW CHARACTER;
    the state stays `insert`; no popup stands (`popup-at-point-open-p` is nil); the line is the same,
    code point by code point — in the four buffers. `ESC` `/` written as one key: the popup opens
    (`popup-at-point-open-p` is `t`), the status line stays empty, the line is the same — in the four
    buffers. `ESC` `/` twice: the popup opens, then closes.
  - **`ESC` and `/` as two keys** in the insert state: `ESC` alone leaves for the normal state (the
    status line empty); `/` then says `I-search: ` in the normal state; the line is the same.
  - **The character of the report of the user:** `÷` written in the insert state is inserted — the
    line reads `(buffer-lin÷ 0)` (the code point `f7`): what the iPad sent instead of the key.
  - **The byte in the other states** (`probe.tlisp`): the normal state — the status line stays empty,
    the state stays `normal`; the visual state — `Unbound key: ` and the raw character, the state stays
    `visual`; the command state — the same message, the state stays `command`; the mx state — the
    status line stays empty, the state stays `mx`. The line is the same in each.
  - A line of the probe that is NO measure for the two raw bytes: `(key-press-name-p …)` answered false
    for `0x1F` and for `0x1E`, because the probe wrote each raw byte into its literal as the six
    characters `\u001f` and `\u001e`; for the three names (`C-\`, `C-]`, `M-/`) it answered true. The
    names of a press are read by the rows of `test/unit/key-names-448.test.ts`: A1 holds the raw character
    `0x1F` today among the names a press can carry.
- **M-4 — the searches of the census of the spec** (2026-12-26, on `f87d1ea52`):
  `git grep -c 'M-/' f87d1ea52 -- src docs/tmax test tmax-use bin scripts examples website ':!docs/specs'`
  gives 46 lines in 11 files (the two sources of the manuals 3 and 1, their two builds 3 and 1,
  `at-point.tlisp` 5, `normal.tlisp` 1, `completion-at-point-807.test.ts` 22,
  `completion-at-point-client-807.test.ts` 6, `repl-completion-839.test.ts` 2, `help-text-424.test.ts` 1,
  `variable-page-425.test.ts` 1); `git grep -c 'M-/' f87d1ea52 -- docs/specs` gives 31 lines in 7 files;
  `git grep -nE '"(C-/|C-_|C-7)"' f87d1ea52 -- src` gives nothing; `git grep -n 'C-/' f87d1ea52 -- docs
  website` gives the two copies of the example (the normal state); `rg -n 'C-\(\[a-zA-Z\]\)' src tmax-use`
  gives the two tokenizers (`tmax-use/src/keys.ts:230`, `src/client/rpc-client.ts:319`).
- **M-2 — the same probe AFTER the change** (`logs/measure-3-after.log`, 07:51; the worktree at `f87d1ea52`
  with the files of the piece changed in it; the probe is the one of M-1, with the word `after`):
  - **The name the handler gives.** `normalizeKey` names the byte `0x1F` `C-/`; `(key-press-name-p "C-/")`
    answers true. `0x1E` keeps its character, `0x1C` is `C-\`, `0x1D` is `C-]`, `ESC` `/` is `M-/`: as before.
    A terminal of the editor still sends nothing for the byte (`keyToPtyBytes` answers null).
  - **The resolver:** `C-/` answers `("(completion-at-point)" "source" "insert")` in the insert state and nil
    in the normal, visual, command and mx states; `M-/` answers nil in the five states; `C-_` and `C-7` answer
    nil in the five states.
  - **The tokenizers.** The playbooks: `<C-/>a<C-/> ` is four keys — `<C-/>` is the byte `0x1F` (its name for
    tmux `C-/`), `a`, the byte again, the space. `tmaxclient --keys`: `parseKeySequence("<C-/>")` gives the byte
    (the code `1f`); `parseSingleKey("<C-/>")` gives the byte.
  - **The real client, the insert state**, in the four buffers of M-1: the byte `0x1F` opens the popup
    (`popup-at-point-open-p` is `t`), the status line stays empty, the line is the same — in the four buffers;
    the byte twice: the popup opens, then closes. `ESC` `/` written as one key: no popup stands, the status line
    says `Unbound key: M-/`, the state stays `insert`, the line is the same — in the four buffers.
  - **`ESC` and `/` as two keys:** as before the piece — `ESC` leaves for the normal state, `/` says
    `I-search: `. **The character `÷`:** inserted, as before.
  - **The byte in the other states** (`probe.tlisp`): the visual state says `Unbound key in visual mode: C-/`;
    the command state `Unbound key in command mode: C-/`; the mx state says nothing; in each the line is the
    same and the state stays. **The normal state** says `Unbound key: C-/` — on main the status line stayed
    empty there. The probe read an empty status line in its own iteration of the normal state because the
    popup of the iteration before stood and the byte closed it (a reading); `logs/probe-normal-1.log` (07:55)
    measured the normal state alone, fresh, in four setups (the trigger on with the frame named, no frame
    named, the trigger off, after a character typed): `Unbound key: C-/` at 60 ms, 200 ms, 500 ms and 1200 ms
    after the byte, in the four.
- **M-3 — the rows of the piece SEEN red on main, by name** (the final rows, run alone on a disposable copy of
  main `f87d1ea52` made by `git archive`, the files of rows copied in: `logs/red-on-main-2.log`, 08:13:51 to
  08:25:27, under the load of the heavy runs of two other tabs — the lock was taken by another tab and the
  load average read 97 at the end; the names are in `GRADE/905/red-on-main-2.txt`, written from the log by
  `GRADE/905/red-rows.ts`):
  - `test/unit/completion-key-905.test.ts`: 2 pass, 16 fail. The two that pass are the rows that pin what the
    piece must NOT change (the names of the other control bytes; a terminal of the editor sends nothing for the
    byte) — green on main by their purpose. The sixteen red: C-1 (the name of the byte), C-2 (the resolver for
    `C-/`; `M-/` in no state; the search of the sources; the byte in an editor of the process; the table of the
    keys), C-4 (`tmaxclient`), the five rows of C-5 (the texts), and through the real client C-3 (the byte opens
    and closes the popup; the four buffers; `ESC` `/` as one key) and C-6 (the byte in the other states).
  - `test/unit/completion-at-point-807.test.ts`: 34 pass, 12 fail — nine rows that press the byte (read by
    `GRADE/905/presses.ts` from the log and the file), the row of the keys of the popup, and the two rows of C-9
    that read the item of the manual and its build. `test/unit/completion-at-point-client-807.test.ts`:
    5 pass, 8 fail: the eight rows that open the popup by the key all press the byte (the same reader); the
    five that pass are the trigger, its pause and its guards, which type. `test/unit/repl-completion-839.test.ts`:
    17 pass, 1 fail (C-1, its one press is the byte).
    `test/unit/tmax-use/keys.test.ts`: 51 pass, 2 fail (the two rows of `<C-/>`).
  - `test/unit/key-names-448.test.ts`: A1 is red (the raw character is a name on main, `C-/` is not). In this
    run A5 and A6 were red too: `this test timed out after 30000ms` and `after 5000ms` — their own bound, under
    the load. The first run of the same file on the same copy of main (`logs/red-on-main-1.log`, 07:45 to 07:48,
    the load average 6) gives 13 pass, 1 fail: A1 alone.
  - `test/unit/help-text-424.test.ts` (28 pass) and `test/unit/variable-page-425.test.ts` (32 pass) are green on
    main with their rows of this piece: the cut of the two matches of `key-bind` names nothing there (the page
    of helpgrep is the record on main), and is the record on the head too (M-5).
  - The first run of all the rows on main (`logs/red-on-main-1.log`) was made before six rows of the new file
    were corrected (M-6, 1, 2 and 5): its counts for the files that did not change after it are the same.
- **M-5 — the neighbours green on the head, each file ALONE** (`GRADE/905/one-here.ts`, the worktree with the
  files of the piece changed in it):
  - `logs/green-1.log` (07:52): `keys.test.ts` 53 pass; `key-names-448.test.ts` 14 pass;
    `completion-at-point-807.test.ts` 46 pass; `repl-completion-839.test.ts` 18 pass (the new file had five
    red there: the rows corrected in M-6).
  - `logs/green-2.log` (07:57): `completion-key-905.test.ts` 18 pass; `completion-at-point-client-807.test.ts`
    13 pass. `logs/green-3.log` (07:59 to 08:07), nineteen files, 19 of 19 exit 0: `help-text-424` 28 pass,
    `variable-page-425` 32 pass, `manual-keys-470` 6, `manual-mode-keys-470` 6, `special-forms-428` 19,
    `special-forms-428-real` 2, `tlisp-reference-469` 30, `tlisp-reference-473` 3, `command-docstrings-429`
    23, `description-rules-447` 15, `interactive` 9, `architecture-boundaries` 7, `chore44-baseline-inventory`
    7, `editor-api-registry` 12, `tlisp-repl-393` 25, `helpgrep` 5, `terminal-view-681` 21,
    `terminal-view-manuals-681` 8, `at-point-popup-807` 37. `logs/green-4.log` (08:07 to 08:10), eighteen
    files, 16 of 18 exit 0: `alt-chord-399` 40, `edit-units-typing` 68, `find-definition-839` 52,
    `scratch-buffer-805` 8, `at-point-popup-client-807` 9, `repl-completion-client-839` 10, and the harness of
    the playbooks; the two files red are `test/unit/tmax-use/client.test.ts` (9 pass, 1 fail) and
    `test/unit/tmax-use/instance.test.ts` (16 pass, 3 fail).
  - Those two files on a disposable copy of main `f87d1ea52` (`logs/neighbours-on-main-1.log`, 08:11): the same
    four rows red (`TmaxClient — eval > eval sends --eval flag and trims result`; three rows of
    `TmaxInstance.launch`): failures of main, outside the unit suite (the wrapper lists `test/unit/` one level
    deep). Said under "Out of this piece" of the spec.
  - **The typechecks** on the worktree with the files of the piece changed in it (`logs/typecheck-1-*.log`,
    08:12 to 08:13): `typecheck:src` exit 0, `typecheck:test` exit 0, `typecheck` exit 0.
- **M-6 — what the building taught before round 1** (each seen by a row that was red and is green; `logs/green-1.log`,
  `logs/green-2.log`):
  1. `(key-handler-name KEY)` names a key AS A LEVEL HOLDS IT (the one spelling of a key on a page): a control
     character the handler renames is no name, and it answers nothing for the raw byte. The row asks the name
     `C-/`.
  2. The page of a mode (`help-mode-text`) in the insert state answers 14 lines and 4 rows of keys
     (`logs/probe-page-1.log`, 07:56): it is no table of the keys of the state. The table is read by
     `(editor/keymaps/keymap-all-keys)`.
  3. In the normal state the byte was silent on main; it says `Unbound key: C-/` after the piece (M-2).
  4. Two rows pin the page of `helpgrep` for `key-bind` to the record of main (`help-text-424` H-3,
     `variable-page-425` V-8). The sentence of the manual and the sentence of the reference add two matches of
     the word (9 on main, 11). They are cut in the two rows, and the count is read again without them: the
     header is the record's only when exactly two lines were cut.
  5. A file that is not on the disk: `find-file` of a name with no file opens a question, and the popup did not
     open in the row of the four buffers. The three files of the rows are written before the client starts.
  6. The rows of the reference RUN the lines of the `@example` of each entry (`test/unit/tlisp-reference-469.test.ts`,
     `runEntry`): a line that binds a key is not put in an example of the reference. In the reference the line
     of the init file is in the sentence (`@code`); in the manual it is an example, as the section "Custom Key
     Bindings" shows its lines.
  7. A script of edits typed a range of control bytes into a regular expression: raw NUL bytes came out, and the
     tool of edits refused the file. It was removed by its exact name and written again, a control byte made by
     its code; `GRADE/905/raw-bytes.sh` reads the bytes of every file the tab writes.
  8. A probe was started once by hand, without `bun test` and without the private trio typed in front. Bun
     refuses `test(` outside its runner ("Cannot use test outside of the test runner": measured on a file of
     one line, in a private folder removed by its exact name), so nothing ran. The dates of the folder of the
     configuration of the user were read (names and dates only): nothing of today.
- **M-7 — two facts the spec says, measured in an editor of the process** (`logs/probe-facts-1.log`, 08:27): the
  NAME `C-/`, three characters, handed to the handler in the insert state on a word, opens the popup (4 rows,
  the keys `C-n`, `C-p`, `Tab`, `C-/`) and closes it — the option (b) of Q-1. A terminal of the editor sends 27
  of the 31 control bytes to its program and nothing for four: `0x1C` (the way out of the state, taken by the
  caller), `0x1D`, `0x1E` and `0x1F`.
- **M-8 — the mutation walks before round 1** (`GRADE/905/mutations.ts`, fourteen mutants; each by
  `walk-one.sh`, which refuses a tree with a tracked change, saves the file BEFORE the mutant, runs the rows under
  `scripts/run-bounded.ts`, puts the saved file back and proves that it is at HEAD again; the head `d09a39f3b`):
  - `walk-w1.log` (08:32:54 to 08:59:41): **twelve killed** — M3 (`Ran 77 tests across 3 files`, 57 pass, 20 fail),
    M4 (31 tests, 26 pass, 5 fail), M5 (53, 51, 2), M6 (18, 16, 2), M7 (18, 16, 2), M8 (70, 63, 7), M9 (18, 15, 3),
    M10 (18, 16, 2), M11 (18, 15, 3), M12 (18, 16, 2), M13 (18, 16, 2), M14 (18, 16, 2). **M1 and M2 were not
    judged**: each run was ended by the limit of the runner (8 minutes; exit 124, no line `Ran N tests`) under the
    load of the heavy runs of the other tabs (the load average read 97 at 08:25 and 47 at 08:32) — a fault of the
    run, neither a kill nor a stand. Their logs are kept as `logs/walk1-ended-by-the-limit-M1.log` and
    `logs/walk1-ended-by-the-limit-M2.log`.
  - `walk-w2.log` (09:00:12 to 09:04:22, the load average 7): **M1 killed** (`Ran 78 tests across 3 files`, 56 pass,
    22 fail). `walk-w3.log` (09:04:42 to 09:08:57): **M2 killed** (`Ran 77 tests across 3 files`, 56 pass, 21 fail).
  - So fourteen of fourteen killed on `d09a39f3b`. One row of the file of rows changed after the walks (the commit
    `20899e22a`, "one row of the sources reads the comment of the key": the row of C-5 that reads the sources and the
    two comments). No file a mutant touches changed; the three mutants that row alone helps to kill (M12, M13, M14)
    are walked again on the head that lands, under Evidence.
- **M-9 — the evidence of round 1, each file ALONE through `GRADE/905/one-here.ts`** (the head `20899e22a`):
  - `logs/building-1-piece.log` (09:09, on `d09a39f3b`): the nine files of the piece, 8 of 9 exit 0. The red is the
    row of C-5 that reads the two comments of the tests: it said that neither file names `M-/` anywhere, and the cut
    of the page of helpgrep (M-6, 4) names the line of the init file by its text. The row was corrected (it says that
    the comment names `C-/` and that no comment binds `M-/` there), the commit `20899e22a`.
  - `logs/round-1-piece.log` (09:09 to 09:13): the nine files, 9 of 9 exit 0 — `completion-key-905` 18 pass,
    `completion-at-point-807` 46, `completion-at-point-client-807` 13, `repl-completion-839` 18, `key-names-448` 14,
    `tmax-use/keys` 53, `help-text-424` 28, `variable-page-425` 32, `manual-keys-470` 6.
  - `logs/round-1-neighbours.log` and `logs/round-1-neighbours-2.log` (09:13 to 09:37): thirty-two neighbouring
    files, 29 of 32 exit 0. Three files were red there: `special-forms-428-real` (0 pass, 2 fail: two waits of a page
    timed out), `alt-chord-399` (39 pass, 1 fail) and `at-point-popup-client-807` (8 pass, 1 fail: a popup belongs
    to the frame that opened it). The two lists ran partly at the same time, beside the heavy chain of another tab:
    the load average read 86 at the end of the second list and 24 at the end of the first; `tlisp-reference-469`
    alone took 1389 s there against 291 s at 08:00.
  - `logs/round-1-the-three-alone.log` (09:38, nothing else of this tab running, the load average 24): the three
    files green alone — `special-forms-428-real` 2 pass (12.8 s), `alt-chord-399` 40 pass, `at-point-popup-client-807`
    9 pass. The same three were green alone at 08:00 and 08:07 (`logs/green-3.log`, `logs/green-4.log`). Their red
    was the red of a bound under a load; no source of the piece is read by them but the one line of the name.
- **The correction of M-8 (after round 1; F-3).** M-8 says "the three mutants that row alone helps to kill (M12, M13,
  M14)". That is wrong: each of the three is killed by the row of C-2 that searches the sources (`walk-w1.log`: 2
  fail for each), and that row did not change between the walks and the commit `20899e22a`. The re-walk was not
  needed for that reason. It was made all the same, with the two mutants of the class of F-1 (M-10).
- **The correction of M-3 (after round 1; F-4).** The run `logs/red-on-main-2.log` was made with the rows as they
  stood at 08:13; the commit `20899e22a` re-worded one row after it, and the commit `86b98dc8c` another. So the
  sentence "the final rows" is true of the rows of that hour only. `logs/red-on-main-3.log` (10:16; the load average
  30) runs `test/unit/completion-key-905.test.ts` alone, with the rows as they stand at `86b98dc8c`, on a disposable
  copy of main `f87d1ea52`: 2 pass, 16 fail — the same sixteen by name, the two rows re-worded among them (the search
  of the sources; the comments of the tests); the names are in `GRADE/905/red-on-main-3.txt`. The other seven files
  of rows did not change after `red-on-main-2`.
- **M-10 — the fix of F-1, and the walks on the head that lands** (the head `86b98dc8c`):
  - The row of C-2 reads now any quoted `"M-/"`, `"C-_"` or `"C-7"` wherever it stands on a line of a file under
    `src/tlisp`, whatever the form that would bind it, and every file under `src` for `M-/`, whatever its suffix; it
    proves that its search sees the three kinds of file it claims. Green: `logs/bar-1-key.log` (the file 18 pass),
    `typecheck:test` exit 0 (`logs/typecheck-2-typecheck:test.log`).
  - Two mutants stand for the class: M15 (`C-_` bound mid-line, inside a `progn`) and M16 (a page of Markdown under
    `src` that names `M-/`). `logs/old-row-stands.txt` (`GRADE/905/old-row-stands.ts a931654aa`) proves that both
    STAND under the searches of the old row (0 binding and 0 name found for each) and are seen by the new (1 and 1).
  - `walk-w4.log` (10:18:36 to 10:57:45, the load average 30 at the start), sixteen mutants, the limit of a run 8
    minutes: **thirteen killed** — M4 (31 tests, 21 pass, 10 fail), M5 (53, 51, 2), M6 (18, 17, 1), M7 (18, 17, 1),
    M8 (70, 55, 15), M9 (18, 16, 2), M10 (18, 17, 1), M11 (18, 16, 2), M12 (18, 16, 2), M13 (18, 16, 2), M14 (18, 17,
    1), M15 (18, 17, 1), M16 (18, 17, 1). M1, M2 and M3 were not judged: ended by the limit (exit 124) under the load
    — `logs/walk4-ended-by-the-limit-M1.log`, `-M2.log`, `-M3.log`.
  - `walk-w5.log` (10:58:03 to 11:18:09): **M1 killed** (`Ran 78 tests across 3 files`, 59 pass, 19 fail). M2 and M3
    ended by the limit again, under the full unit suite of another tab (`logs/walk5-ended-by-the-limit-M2.log`,
    `-M3.log`).
  - `walk-w6.log` (11:19:02 to 11:43:08), M2 and M3 with the limit of the run at 25 minutes (`WALK_LIMIT`, a setting of
    the kit, not the bound of a test; the load average 30 at the start of M2 and 70 at the end of M3): **M2 killed**
    (`Ran 77 tests across 3 files`, 22 pass, 55 fail), **M3 killed** (77 tests, 26 pass, 51 fail). Under that load
    rows that pass at a quiet machine time out, which adds to the red; a kill asks a run that ended whole, and each
    did.
  - So sixteen of sixteen killed on `86b98dc8c`. No file a mutant touches and no file of rows changed after the walks.

## The rounds

### Round 1 — 2026-12-26

- **Head:** `a931654aa`, "docs(specs): RECORD-905 — the three walks (14 of 14 killed) and the evidence of round 1;
  SPEC-905 — the Goal says where TypeScript changes". **Grader:** glm-5.4[1m].
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 MET; C-9 NOT YET (the runs of the
  end). `GRADE: 9/10` (10:05:29 to 10:10:53; `GRADE/905/round-1/grade.md`). The loop stops at the first 9: there is
  no round 2. The four findings are MINOR; they were fixed at the bar.
- **Coach:** `none` (a round at the bar has no coach).
- **Classes:** the words of a row narrower than the words of its criterion (F-1); a measure named by a criterion and
  not made (F-2); two lines of the record read against their own logs (F-3, F-4).
- **Fix:** F-1 — the row reads the whole class and the criterion says what it reads; two mutants stand for the class
    (M-10): the commits `8d3e609ed` ("docs(specs): SPEC-905 — C-2 says what the search of the sources reads, and the
  headed name for tmux is said not measured") and `86b98dc8c` ("test: the search of the sources reads a quoted name
  anywhere on its line, and every file under src (the bar of round 1)"). F-2 — nothing in the code: the order of the
  tab forbids a command of tmux by hand, so the headed half is said not measured under "Out of this piece" of the
  spec (`8d3e609ed`), for the lead. F-3 and F-4 — the two corrections above, and the run `red-on-main-3`.
- **Tokens (bytes / 4):** prompt 14369, spec 3936, verdict 1091, coach 0.

## The chains of the end, the red row of the first, and the rebase

### The chain c1 (2026-12-26, under the lock 12:02:52 to 13:06:32)

On `d4d422e57` (before the rebase: `d03b5d20b`); it waited in the queue from 11:45:30 behind two other tabs; the
load average 8 under the lock. The launcher is `GRADE/905/heavy-chain.sh`: ONE take, and under it
`GRADE/905/suite-in.ts` (the suite through `scripts/run-bounded.ts --kind suite --limit 3h`; a longer bound than
the forty minutes of a baseline because the suites of this day took 45 to 75 minutes), `GRADE/905/sweep-in.sh`, the
three typechecks and the compare by name. Nothing under the take takes the lock.

- **Suite:** 10570 pass, 38 fail, 10 skip, 1 todo (54m19s; `landing/c1-chain-suite.log`).
- **Sweep:** 69 passed, 1 failed (`eval-47-tabs-viewport-misc.yaml`, the failure known on main).
- **Typechecks:** `typecheck:src` exit 0 at 13:04:26; `typecheck:test` exit 0 at 13:04:49; `typecheck` exit 0 at
  13:05:33.
- **Compare by name** with the baseline of main `f87d1ea52` (made by another tab, its json at 10:58):
  22 as on main, 16 new, 10 gone. The compare ran the sixteen alone on its clone of main: fifteen green there; one
  was not run ("the row is not on the tree").

### The row of the piece that was red in the suite of c1, and its fix (13:07 to 13:33)

- The sixteenth new name: `#905 — the key through the real client > C-3 the byte 0x1F opens the popup in a buffer
  of each major mode probed: lisp, markdown, text and lisp-interaction`. It was red in its SETUP: the helper's
  `takeKeys` waited ten seconds for `h` to bring the cursor back to the first column, and the screen still read
  `L1 C2` (`landing/c1-chain-suite.log`: `timed out waiting for the cursor back on line 1, column 1`). The row needs
  not the cursor there: every row moves it through the socket.
- **The fix** (`bf5fe49b8`; before the rebase `6446ae678`, "test: the four rows of the real client wait on what they
  read, not on fixed sleeps; the setup no longer waits for a key to come back"): the setup proves that the client
  takes a key (`l`, read on the mode line) and waits for nothing else; the four rows wait on what they read — the
  mode line of the state on the client's screen, the frame the client writes after a key, a word on the status line —
  where they slept 250, 500 and 700 ms. The assertions are the same.
- **Measured for it** (`logs/probe-mx-1.log`, 13:0x): the client writes 12 to 16 kB after the byte in each of the
  five states. Green alone (`logs/bar-2-key.log`: 18 pass) and under a temp folder as long as the one of the wrapper
  of the suite (`logs/bar-2-key-long.log`, `LONG_TMP=1`: 18 pass); red on a copy of main `f87d1ea52` with these
  rows (`logs/red-on-main-4.log`: 2 pass, 16 fail, the three rows by name; `GRADE/905/red-on-main-4.txt`);
  `typecheck:test` exit 0 (`logs/typecheck-3-typecheck:test.log`).
- **The sixteen new names alone on the head** (`logs/landing-c1-alone-head.log`, 13:12 to 13:19, on the head before
  the rebase): the eleven files, 11 of 11 exit 0 (209 pass).
- **The walk `w7`** (13:20:15 to 13:33:08, the load average 10, `WALK_LIMIT=20m`): the four mutants whose kill
  involves a row of the real client are killed on that head — M1 (78 tests across 3 files, 59 pass, 19 fail), M2 (77
  tests, 55 pass, 22 fail), M3 (77 tests, 62 pass, 15 fail), M4 (31 tests, 27 pass, 4 fail).

### The chain c2 (2026-12-26, under the lock 13:33:47 to 14:34:26)

On the head before the rebase (`6446ae678`), the tree clean; the load average 5 at the start.

- **Suite:** 10573 pass, 35 fail, 10 skip, 1 todo (52m49s). **No row of the piece is red in it**: the row fixed
  above held.
- **Sweep:** 69 passed, 1 failed (the same playbook).
- **Typechecks:** `typecheck:src` exit 0 at 14:33:35; `typecheck:test` exit 0 at 14:33:54; `typecheck` exit 0 at
  14:34:25.
- **Compare by name** with the baseline of `f87d1ea52`: 22 as on main, 13 new, 10 gone. **The compare made no run
  alone**: its clone of main stood on the new main (`ebe5516d5`, landed by another tab at 13:23), not on the sha of
  the baseline. The runs alone were made by the tab, below.

### The rebase on main `ebe5516d5` (2026-12-26, 14:35 to 14:38), and the lighter set

- **Main moved** by two landings, #862 (the refile of the datatable) and #839 piece 3 item 7: 78 commits.
  `git diff --name-only f87d1ea52 ebe5516d5` against the files of the piece (`logs/delta-of-main.txt`,
  `logs/files-of-the-piece.txt`): four files in both, all of the manuals — `docs/tmax/tmax.texinfo`,
  `docs/tmax/tlisp.texinfo` and their two builds; **no file of code**. So the LIGHTER SET of the order applied
  ("yours without asking when the delta of main shares no file of CODE with the piece").
- **The rebase.** The two sources merged by themselves (no marker; both sides' text is there: the item `C-/`, the
  section, the entry, and the item `Z` of #839). The two builds conflicted: the builds of main were taken, then both
  were BUILT AGAIN from the merged sources (makeinfo 7.3, no warning: `logs/makeinfo-rebase-*.err`), and each build
  is the same byte for byte as a build of the same sources in a private folder (`cmp`).
- **The commits were renamed.** The shas of this record before this section are the names before the rebase:

| Before | After | The subject of the commit |
|---|---|---|
| `337ddaae7` | `5f62a3697` | docs(specs): SPEC-905 and RECORD-905 — the completion key: the spec, the census and the measures before round 1 |
| `cb2bdf945` | `20e9f2e17` | test: the rows of the completion key — the byte 0x1F in the place of M-/ (seen red on main f87d1ea52, by name) |
| `b445fb3cf` | `b2e6656b6` | feat(editor): the completion key — the handler names the byte 0x1F C-/, the popup is bound to it in the insert state and M-/ is bound in no state |
| `d09a39f3b` | `9f8e010de` | docs: the manual of the editor and the reference say C-/ |
| `20899e22a` | `1ab01da2b` | test: one row of the sources reads the comment of the key, not the whole file |
| `a931654aa` | `88d7de466` | docs(specs): RECORD-905 — the three walks (14 of 14 killed) and the evidence of round 1 |
| `8d3e609ed` | `59413d780` | docs(specs): SPEC-905 — C-2 says what the search of the sources reads |
| `86b98dc8c` | `d41cdafa4` | test: the search of the sources reads a quoted name anywhere on its line, and every file under src |
| `d03b5d20b` | `d4d422e57` | docs(specs): RECORD-905 — round 1 (grade 9 at 10:10) |
| `6446ae678` | `bf5fe49b8` | test: the four rows of the real client wait on what they read, not on fixed sleeps |

- **The typechecks on the rebased head** `bf5fe49b8`: `typecheck:src` exit 0 at 14:37:35; `typecheck:test` exit 0 at
  14:37:57; `typecheck` exit 0 at 14:38:33.
- **The lighter set** (`GRADE/905/lighter.sh`, 14:39:02 to 15:04:35, the load average 8; the lists ran one after
  the other):
  - (a) the ten test files the delta of main touched (`git diff --name-only f87d1ea52 ebe5516d5 -- test`):
    `logs/rebase-1-a.log`, 10 of 10 exit 0.
  - (b) the twenty files that read what the piece changes: `logs/rebase-1-b.log`, 20 of 20 exit 0 (the file of the
    piece 18 pass; its two files through the real client of #807 13 pass; `help-text-424` 28; `variable-page-425`
    32; `manual-keys-470` 6; …).
  - (c) seventeen more, the files that hold the thirteen new names of c2 among them: `logs/rebase-1-c.log`, 14 of 17
    exit 0.
  - **The thirteen new names of c2:** their nine files are green alone on the rebased head (`alt-chord-399` 40 pass,
    `definition-source-426-real` 2, `hscroll-497-client` 24, `completion-at-point-client-807` 13,
    `agent-state-manifest-811b` 39, `repl-history-client-839` 9, `remote-editor` 2, `cn-cp-normal-453` 26,
    `confirm-empty-answer` 14). On a disposable copy of the main before (`logs/rebase-1-newnames-main.log`): 8 of 9
    exit 0; `repl-history-client-839` had one row red there (8 pass, 1 fail), green at its second reading on the same
    copy (`logs/red-alone-on-old-main.log`: 9 pass).
  - **The three files red alone on the rebased head**, each run alone on a copy of the main before and of the new
    main (`logs/red-alone-on-old-main.log`, `logs/red-alone-on-new-main.log`):
    - `confirmation-mediate.test.ts` (2 pass, 8 fail) and `markdown-module-boundaries.test.ts` (3 pass, 2 fail): the
      same rows on both trees of main; the eight names of #210 and the two of CHORE-44 Change 11 are in the
      baseline. Failures of main.
    - `languages.test.ts`: on the rebased head 35 pass, 2 fail twice (`logs/rebase-1-c.log`,
      `logs/rebase-2-languages.log`), then 36 pass, 1 fail twice (`logs/rebase-3-languages.log`,
      `logs/rebase-4-languages.log`); on the new main 36 pass, 1 fail three times (`logs/red-alone-on-new-main.log`,
      `logs/main-3-languages.log`, `logs/main-4-languages.log`); on the main before 36 pass, 1 fail. The row red
      everywhere is `F2-3 the terminal client: the tokens of the file stay, and the declared language adds its own`
      (`this test timed out after 5000ms`): a failure of main, in no baseline. The row red on the head alone in its
      first two readings is `F2-3 the capture: …` (5001 ms and 5385 ms): the row starts four editors under a bound of
      five seconds, and main's delta added 861 lines to a module every editor loads; a row at its bound. Neither row
      reads a line of the piece. Said under "Out of this piece" of the spec, for the lead.
- **The sweep on the rebased head** (`landing/s1-chain-sweep.log`, under the lock 15:11:50 to 15:18:52):
  **70 passed, 1 failed** — the same playbook. (Seventy: the landing of #862 added one.)
- **The walk `w8`** (15:19:23 to 15:21:04), the four mutants of the two sources of the manuals, which the delta of
  main edited after the walks before: M8 killed (70 tests across 3 files, 64 pass, 6 fail), M9 (18, 16, 2), M10 (18,
  17, 1), M11 (18, 16, 2).

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause. The logs are under `GRADE/905/` (not committed).

- **C-8 — the rows SEEN red on main, by name:** M-3 (the first run, `logs/red-on-main-1.log` and `-2.log`), its
  correction (M-3 after round 1, `logs/red-on-main-3.log`) and the last reading after the rows of the real client
  were changed (`logs/red-on-main-4.log`: the file of the piece 2 pass, 16 fail, the names in
  `GRADE/905/red-on-main-4.txt`; the other seven files did not change after `red-on-main-2`).
- **Full unit suite:** twice under the lock, each on the head of its hour, before the rebase — c1 on `d4d422e57`:
  10570 pass, 38 fail; c2 on `bf5fe49b8`: 10573 pass, 35 fail, **no row of the piece red**. Compared by name with
  the baseline of main `f87d1ea52` (32 names): c1 22 as on main, 16 new, 10 gone; c2 22 as on main, 13 new, 10 gone.
  Every new name ran alone on the branch and on a tree of main: green, save the rows that are red on main too
  (the section of the lighter set). **A whole suite was NOT run on the rebased head `bf5fe49b8`:** the lighter set of
  the order stands in its place, because the delta of main (78 commits) shares no file of code with the piece — the
  forty-seven files alone (44 green; the three red are failures of main, read above), the three typechecks, the sweep
  once.
- **Sweep:** three times under the lock, each once: c1 69 passed, 1 failed; c2 69 passed, 1 failed; on the rebased
  head 70 passed, 1 failed. The failure each time: `tmax-use/playbooks/eval-47-tabs-viewport-misc.yaml`
  (`when run inside the tmax repo the github remote resolves`), the failure known on main (the records of #839 item
  5, #900, #811 piece 5 and #862 say so of their sweeps).
- **Mutations:** sixteen of sixteen killed, on the head that lands `bf5fe49b8` and on the heads before it whose
  files are the same byte for byte where the mutants and their rows are: w4 (thirteen: M4 to M16, on `d41cdafa4`),
  w5 (M1), w6 (M2, M3), w7 (M1 to M4, on the head of the fixed rows), w8 (M8 to M11, on the rebased head). The
  twelve not walked again after w7 (M5 to M7, M12 to M16) are killed by rows that did not change after it, in files
  the delta of main did not touch. The walks w1 to w3 are told in M-8. Every kill is a red row in a run that ended
  whole, with the file of the mutant at HEAD again.
- **Typechecks:** on the rebased head `bf5fe49b8` (14:37 to 14:38): typecheck:src exit 0; typecheck:test exit 0;
  typecheck exit 0. Clean too under the lock in c1 and in c2.
- **Landing:** `186b71620` is the head that landed. **Landed on main `186b71620` on 2026-12-26 at 15:24:55**: the push
  `issue-905:main` without force, a fast-forward over `ebe5516d5`; the content check of the commits at exit 0 just
  before the push (`logs/check-content-2.log`, 15:24:39); no subject names the issue after a closing keyword. The
  remote branch, stale after the rebase, was deleted with a lease (at `6446ae67853de79dbea93642212da7d09c12e561`) and pushed
  again by its own name before the landing. **#905 OPEN after the push; CLOSED after the comment and the close
  command**: one comment (15:25:27, https://github.com/mekkamagnus/tmax/issues/905#issuecomment-8087569438: what
  changed, what asks the user — to press `C-/` on the iPad and to reopen the issue if a character arrives —, the
  open points and what is out of the piece), then `gh issue close 905` (15:25:42; the state read after each:
  `CLOSED 2026-12-26T07:25:41Z`). The binary of the user is not rebuilt by the tab and the tab is not closed by the tab: the lead's.
