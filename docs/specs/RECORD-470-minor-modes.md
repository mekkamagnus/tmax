# RECORD-470 — the record of the run of the minor modes (#470, piece 5)

The history of the rounds of `SPEC-470-minor-modes.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This file
is never read whole in a round: a round reads the spec, the section of the round before, and the
table of findings. Rule: `rules/specs.md`. The records of pieces 1 to 4 are
`RECORD-470-keys-every-buffer.md`, `RECORD-470-keys-after-a-leader.md`,
`RECORD-470-modes-of-the-tools.md` and `RECORD-470-modes-that-bind-their-own-keys.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| | | | | | |

## Measured before round 1

Measured on 2026-12-21 between 11:05 and 11:28, on `main` `730030b7` (the head of every log of
`GRADE/470-p5/`). An editor "in the fixture" is one started by `createEditorFixture` with the real
bindings of the core, in a private folder, through `GRADE/common/private-run.sh` (a private socket,
a private temp folder and a private HOME, typed in the command line). "The real editor" is the
binary of the user, built at 10:26 from `main` `e20d7ab5`: `git diff --stat e20d7ab5 730030b7 --
src` is empty; it was run by `scripts/run-tmax-private.ts`, once by form. The probes are
`GRADE/470-p5/probe-*.test.ts` on the library `probe-lib.ts`; they assert nothing: their lines are
read here. The four modes that a fresh editor has on in every buffer are written `E4`
(`electric-indent`, `wiki-link-display`, `wiki-link-complete`, `line-numbers`).

### The census

| ID | What was measured | How | Observed | Log |
|---|---|---|---|---|
| C-0 | Every class of the spec | `HEAD=730030b7 bun GRADE/470-p5/census.ts` | The numbers of "The census of each class" of the spec; four modes named in the manual and the 20 of `MINOR_MODES_NOT_LANDED` not | `GRADE/470-p5/census.md` |
| R-0 | The new test against the manual of `main`, before any text | `private-run.sh GRADE/470-p5/red-1.log scripts/run-bounded.ts --limit 4m -- bun test test/unit/manual-minor-modes-470.test.ts test/unit/manual-keys-470.test.ts` | SEEN RED: 6 pass, 4 fail — rows 2, 3 and 4 of the new test, and row 4 of the other test (20 names). Row 1 of the new test passes: the search finds 24 modes, 3 keys, 22 keymaps | `red-1.log` |

### What a fresh editor holds, and the commands

| ID | What was measured | How | Observed | Log |
|---|---|---|---|---|
| M-1 | A fresh editor | A0: `(minor-mode-list-all)`, `minor-mode-lighter`, `minor-mode-global-p`, `minor-mode-keymap` of each of the 24; the modes on in `*scratch*` and in a buffer of no file; its status line and its screen | 23 modes registered: `which-key` is absent (its lighter reads as the empty string). The keymap of each is `""`. On in every buffer: `E4`; the lighters `[Indent Wiki WikiC Ln]`. The status line: `--NORMAL--  test  L1 C1 [fundamental] (Indent Wiki WikiC Ln)`; the gutter shows the number of the line | `probe-a-2.log` (A0) |
| M-2 | The real editor, a fresh daemon | `run-tmax-private.ts -e …`, eleven forms | The same 23 modes, the same four on, the same lighters. `(which-key-mode)` → `Undefined symbol: which-key-mode`; `(minor-mode-toggle "which-key")` → `minor-mode-toggle: unknown mode 'which-key'`; `(global-relative-line-numbers-mode t)` → `Undefined symbol`; `(minor-mode-toggle "no-such-mode")` → `minor-mode-toggle: unknown mode 'no-such-mode'` | `real-1.log` |
| M-3 | The command of each of the 23 registered modes, by a form | A1: for each mode in a fresh editor of its own: `(NAME-mode)`, again, with `t`, `0`, `1`, `-1`, `nil`; `(minor-mode-toggle "NAME")` twice; `(minor-mode-set "NAME" t)` and `nil` | With no argument the command turns the mode on or off in the current buffer and answers `true` when it comes on, `false` when it goes off. With `t` or a positive number it comes on, with `0`, a negative number or `nil` it goes off, and the command answers `nil`. `minor-mode-toggle` answers like the command. The lighter of each is that of its definition (the census). No status message is written, save by `fikra-mode` (M-13) | `probe-a-2.log` (A1) |
| M-4 | `which-key` | The same forms | `(which-key-mode)`, `(global-which-key-mode)` → `Undefined symbol`; `minor-mode-toggle`, `minor-mode-set` → `unknown mode 'which-key'`; the modes on do not change | `probe-a-2.log` (A1 which-key); `real-1.log` |
| M-5 | A mode that is not registered | `(minor-mode-toggle "no-such-mode")` in each editor of A1 | A `ConstraintViolation`: `minor-mode-toggle: unknown mode 'no-such-mode'` | `probe-a-2.log`; `real-1.log` |
| M-6 | The command for every buffer, across buffers | A1, for the 21 modes that have one: in `b.txt` `(global-NAME-mode)`; `(NAME-mode)` there; back in `test`; `(NAME-mode)`; the global again; `b.txt`; `test`; a third buffer `c.txt` made after | (Model: `abbrev`; the same in `auto-fill`, `truncate-lines`, `visual-line` and the others off at start.) Turned on in `b.txt`, it sets the mode on in `b.txt`. The command in `b.txt` turns it off THERE. In `test`, where the mode had been turned off by hand in M-3, the global does not bring it: the buffer keeps its refusal; the command turns it on there. The global turned off: `test` keeps the mode (it was turned on by hand), `b.txt` loses it. A buffer made after the global was turned off has it not. For the three on at start (`electric-indent`, `wiki-link-complete`, `wiki-link-display`): the global turned off takes the mode from `b.txt`, the command keeps it on in a buffer by hand, the global turned on again brings a buffer made after | `probe-a-2.log` (A1) |
| M-7 | The hooks of a mode | D4: `(add-hook "minor-mode-overwrite-activate-hook" (lambda () (editor-set-status …)))` and the hook of deactivation; `(overwrite-mode)` twice; the mode set on while it is on | The hook of activation runs when the mode comes on and that of deactivation when it goes off (the status line holds their note); a mode set on while it is on runs no hook | `probe-d2-4.log` (D4) |
| M-8 | The status line with a mode on | D7, C7c: `statusLine` (a frame of 100 columns) | The lighters of the modes on stand in one pair of parentheses after the major mode, in the order they came on: `(Indent Wiki WikiC Ln Ovwrt Pair)`; a mode turned off in the buffer leaves them. A buffer made read-only by `read-only-mode` shows no lighter; the mode `read-only` set by the primitive shows `RO` | `probe-d-1.log` (D7); `probe-c2-1.log` (C7c) |

### The keys and the ways to a command

| ID | What was measured | How | Observed | Log |
|---|---|---|---|---|
| M-9 | `SPC v` | D1: pressed once, again, with a count; in the insert state | It turns `visual-line` on in the buffer and off again (M-19). `2 SPC v` turns the wrap once and the count stays (the status line says `Count: 2`): the next `j` moves two lines. The binding names the normal state alone (read in the code): in the insert state the key named `SPC` of the fixture writes `SPC`; a space typed as a space and `v` write ` v` | `probe-d-1.log` (D1); `probe-c2-1.log` (C1c) |
| M-10 | Which functions M-x lists | D2b: the names of `callable-command-details` that declared `interactive`, against the 48 names of the files of the modes; the same in the real editor | The table of M-x holds 273 commands; of the functions of the files of the modes it lists 12: `edge-marks-mode`, `global-edge-marks-mode`, `fikra-mode`, `fikra-start`, `fikra-stop`, `global-truncate-lines-mode`, `visual-line-mode`, `global-visual-line-mode`, `wiki-link-complete-mode`, `global-wiki-link-complete-mode`, `wiki-link-display-mode`, `global-wiki-link-display-mode`. The real editor gives the same 12 | `probe-d2-4.log` (D2b); `real-3.log` |
| M-11 | A command typed at M-x | D2c, D11: `SPC ;`, the characters of `visual-line-mode`, `Enter`; then those of `overwrite-mode`; then `over`, `line-num` | `visual-line-mode` typed gives two candidates (`global-visual-line-mode` and `visual-line-mode`, annotated `[SPC v]`) and Enter turns the mode on. `overwrite-mode` typed gives no candidate: Enter leaves the prompt open with the input, the mode stays off, and no note is written. `over` and `line-num` give no candidate | `probe-d2-4.log` (D2c); `probe-d3-1.log` (D11) |
| M-12 | The popup of which-key in a fresh editor | D5b: `g`, then a wait until `whichKeyActive` | The popup opens: its label is `g — goto` and it lists 20 keys; the registry holds no mode `which-key` | `probe-d2-4.log` (D5b) |
| M-13 | Fikra by its keys and by its command | D3a: `SPC a a`, then `SPC a q`; D3b: `SPC a q` alone; D3c: `(fikra-mode)` twice, `(fikra-start)`, `(minor-mode-lighter "fikra")`, `(fikra-stop)` | `SPC a a`: the status line says `Fikra mode started (claude)`; the buffer `*Fikra*` is made and shown, in the mode `markdown` with `auto-fill` on; `fikra` is on; the lighters are `Indent Wiki WikiC Ln Fill fikra:claude●:approval-required:L2:th:main`. `SPC a q`: `Fikra mode stopped`; `fikra` is off; the buffer `*Fikra*` stays. `SPC a q` in an editor where Fikra was never started says `Fikra mode stopped` and makes nothing. `(fikra-mode)` turns the mode on and off without opening `*Fikra*`; the lighter read by the primitive stays `fikra` | `probe-d-1.log` (D3a, D3b, D3c) |
| M-14 | The command line and the numbers of the lines | D8: `:set nu`, `:set nonu`, `:set rnu`, `:set number`, `:set nornu`, typed by keys, in a buffer where `line-numbers` had been turned off by hand | `:set nu` and `:set nonu` change nothing in that buffer (it keeps its refusal, M-6); the forms they run are read in the code: `(global-line-numbers-mode t)` and `(global-line-numbers-mode nil)`. `:set rnu` says `[TL1001] Undefined symbol: global-relative-line-numbers-mode`; `:set number` and `:set nornu` write no new note | `probe-d3-1.log` (D8) |

### The modes that change how a line is drawn

| ID | What was measured | How | Observed | Log |
|---|---|---|---|---|
| M-19 | `visual-line` | B1a, B1b: on, `$`, `j`, `j`, `k`, `k`, `$`, `0`; off, `$`, `0`, `z l`; on, `z l`, `z h`; the line count | With the mode on a long line is drawn in rows that break at a word (the second begins with `~`); the text is not changed and the line count is the same. `j` and `k` move by line of the buffer, not by row. `$` goes to the last character and `0` to the first. `z l` and `z h` move nothing. With the mode off the line is cut at the edge; `$` brings its end into the window; `z l` scrolls one column | `probe-b-2.log` (B1a, B1b) |
| M-20 | `truncate-lines` | B2: with `visual-line` on, `truncate-lines` on, then off; both globals; alone; `visual-line` on again | Turned on, it turns `visual-line` off in the buffer and the lines are cut at the edge; turned off, `visual-line` does not come back. Alone in a buffer that does not wrap, the screen is the same with it on and off. `global-truncate-lines-mode` turned on turns `global-visual-line-mode` off; `visual-line` turned on turns `truncate-lines` off | `probe-b-2.log` (B2) |
| M-21 | `auto-fill` | B3: on; 45 characters typed at the end of a line; off; `visual-line` on, `auto-fill` on, `visual-line` off | With the mode on the screen wraps like `visual-line`; the typed characters make ONE line of 51 characters: the text is never broken. With the mode off the line is cut. After `visual-line` is turned off, the screen still wraps while `auto-fill` is on | `probe-b-2.log` (B3) |
| M-22 | `line-numbers` | B4: the command twice; a second buffer; the global off, on; D8 | The command turns the numbers off in the buffer (no gutter there) and on again; another buffer keeps its numbers. `global-line-numbers-mode` turned off takes them from every buffer that had them from the start; turned on puts them back | `probe-b-2.log` (B4) |
| M-23 | `relative-line-numbers` | B5: on; `j` twice; off; `line-numbers` off then the mode on; the mode off; the command with no argument twice | With the mode on the gutter shows the distance from the line of the cursor (`1` for the line under, `2` for the next) and its own number on the line of the cursor; `j` moves the cursor and the numbers change. Off, the numbers are absolute again. Turned on while `line-numbers` is off, it turns `line-numbers` on; turned off it leaves the numbers on, absolute. The command answers `nil` with or without an argument | `probe-b-2.log` (B5) |
| M-24 | `edge-marks` | B6: a line of 70 characters in a frame of 30: off, `$`; on, `$`, the cursor at the column 30, `j`; off; `edge-marks-set` with `t` and with `nil` | With the mode off the row is cut and says nothing. With it on a row that goes on ends with `..>`; when the beginning of the line is hidden the first cell is `<`: `<7890123456789`, and `<678901234567890123456789>` with both ends hidden. `edge-marks-set` with `t` turns the mode on in every buffer but in a buffer that refused it by hand; with `nil` off | `probe-b-2.log` (B6) |
| M-25 | `wiki-link-display` | B7a: in a buffer of markdown, on (the start); `$`; `w` seven times; off; `$`; B7b: a file `.txt` in the mode markdown; B7c: a file `.markdown` | With the mode on the screen draws `see Other Note and label here` for `see [[Other Note]] and [label](target) here`; the buffer keeps its text (the cursor on `$` is at the column 42). Off, the brackets are drawn. The transform needs the major mode `markdown` and a file `.md`, `.markdown` or `.mdx` (or no file): a file `.txt` in the mode is drawn raw | `probe-b-2.log` (B7a, B7b, B7c) |

### The modes that change what typing does

| ID | What was measured | How | Observed | Log |
|---|---|---|---|---|
| M-31 | `overwrite` | C1a: on `abc`, `i` on `b`, `X`, `Y`; on `c`, `Z`; at the end `a Q`; `a Enter x`; `a Tab`; in the normal state `x`, `dd`; off `i N`. C1b: an empty line; `yy`, `p`; `o` | A typed character replaces the one under the cursor: `abc` gives `aXY`, then `aXZ`; at the end of the line it is appended (`aXZQ`). Enter inserts a line break and Tab a tab as with the mode off. `x`, `dd` and `p` in the normal state act as with the mode off. On an empty line the characters are written one after the other | `probe-c-2.log` (C1a, C1b) |
| M-32 | `electric-pair` | C2: on `abc`, `i` on the first character, `(`, `[`, `]`, `)`, `"`, `'`; off; on with `overwrite` on; `r [` in the normal state | `(` gives `()` with the cursor between; `[` gives `([])`; a closing delimiter typed (`]`, `)`) is inserted again, not skipped: `([]])`, `([])])`; `"` gives `""` and `'` gives `''`. With the mode off `(` and `[` are typed alone. With `overwrite` on too, `(` on `a` gives `()bc`. The replace of the normal state (`r [`) pairs nothing | `probe-c-2.log` (C2) |
| M-33 | `electric-indent` | C3d, C3d′: in a buffer of Go, the end of the line of the `func`, `a`, `Enter`, `x`, `Escape`, key by key, with the mode on and off; C3d‴: `o` and `O`; C3e, C3c: a list of markdown, the mode on and off; the real editor: `(insert-newline)`, `(post-newline-hook)`, then `(insert-char "z")` in a file of Go and one of TypeScript | On this head, measured: with the mode on, Enter puts the indent on the new line and leaves the cursor on its first column; the next character typed stands BEFORE the indent. In the real editor: the new line holds four spaces and the cursor is at the column 0; `z` typed gives `z    ` (Go and TypeScript). With the mode off the new line is empty and `x` is written at the column 0. The key `o`, with the mode on, opens a line under with no indent (`z` is written at the column 0), and `O` with the mode off likewise (C3d‴). In markdown, Enter at the end of an item of a list begins a new item with the mode off (measured) and with it on (measured): `- ` | `real-2.log`; `probe-c2-1.log` (C3d, C3d′, C3d‴, C3e); `probe-c-2.log` (C3c) |
| M-34 | `indent-tabs` | C4a, C4b: Tab at the end of a line, with `expand-tabs` nil and with it on (`(set-expand-tabs t)`, the width of a tab 8) | With `expand-tabs` nil, Tab inserts a tab character with the mode off and on. With `expand-tabs` on, Tab inserts spaces up to the next multiple of the width with the mode off (the cursor goes from the column 1 to the column 8) and a tab character with the mode on | `probe-c-2.log` (C4a, C4b) |
| M-35 | `snippet` | C5: a snippet `lorem` under `~/.config/tmax/snippets/text-mode/`, a buffer of the mode `fundamental`, the mode on and off; C5b: the buffer in the mode `text`; `(snippet-list …)`, `(snippet-lookup …)`; `(snippet-expand "Lorem ${1:ipsum} dolor $0")` called by itself, then Tab in the insert state | With the mode on, `lorem` then Tab does not expand: a tab is inserted and the status line says `[TL1001] Undefined symbol: word-before-cursor`; Tab again inserts another tab; no field is active. The real editor: `(word-before-cursor)` is undefined. In the mode `text` the snippet is found (`snippet-lookup` gives its template). Called by itself, `snippet-expand` writes `Lorem ipsum dolor `, puts the cursor at the column 6 and a field is active; Tab moves the cursor to the column 18, the end of the template, and Tab again moves nothing | `probe-c-2.log` (C5); `probe-c2-1.log` (C5b); `real-3.log` |
| M-36 | `wiki-link-complete` | C6a: in a buffer of markdown with a sibling `Other Note.md`, `i`, `[`, `[`, `Escape`, `Escape`; `[`, `x`, `[`; C6b: `[[`, `o`, `t`, `h`, `Enter`; C6c: off; on with `electric-pair` on; C6d: a buffer that is not markdown; D10: `[[`, `z`, `z`, `z`, `Enter` | With the mode on, the second `[` opens a prompt `Link to: `; the buffer holds `[[`; Escape returns to the insert state and leaves `[[`. `[x[` opens nothing. `oth` then Enter writes `[Other Note](Other Note.md)` and the status line says `Linked: Other Note`. `zzz` then Enter writes `[zzz](zzz.md)`, makes the file `zzz.md` and says `Created note: zzz` (the one candidate is `+ Create: zzz`). With the mode off `[[` is typed and no prompt opens. With `electric-pair` on too, `[[` gives `[[]]` and no prompt. In a buffer that is not markdown no prompt opens | `probe-c-2.log` (C6a, C6b, C6c, C6d); `probe-d3-1.log` (D10) |
| M-37 | `read-only` | C7: the command; `i X`, `x`, `dd`, `S`, `u`; `(buffer-insert "q")`; a form that deletes; the command off; the primitive `(minor-mode-toggle "read-only")`; `i Y` | With the buffer read-only nothing changes: `i X` writes nothing and the status line says `Buffer is read-only`; so for `x`, `dd` and `u`; `S` shows the note between double quotes. A form that inserts or deletes gives the error `Buffer is read-only` (`BufferError`, `ReadOnly`). The command turned off, typing writes. The primitive turns the MODE on (the lighter `RO`), the buffer is not read-only and typing writes | `probe-c-2.log` (C7); `probe-c2-1.log` (C7b, C7c) |

### The modes that change nothing on this head

| ID | What was measured | How | Observed | Log |
|---|---|---|---|---|
| M-41 | `subword` | E1: `w` on `CamelCaseWord end`, the mode off and on; `b`, `e` | `w` goes from the column 0 to the column 14 with the mode off and with it on: the whole word | `probe-e-1.log` (E1) |
| M-42 | `abbrev` | E2: `hello`, a space, `world`, typed with the mode on | The text is `hello world`, as typed | `probe-e-1.log` (E2) |
| M-43 | `auto-save` | E3: the mode on, `x` (the buffer `abc` gives `bc`), then 2.5 seconds; the file on the disk; the folder of the case; the private folder of the temp files | The buffer is modified; the file on the disk still holds `abc`; no file was made for it | `probe-e-2.log` (E3) |
| M-44 | The screen with the mode on against off | E4 to E8 and again `subword`, `abbrev`, `auto-save`: two fresh editors with the same opening and the same act, the rows of the buffer as drawn with their colours | Equal for `font-lock` (a buffer of Lisp with its colours, and one of markdown), `highlight-changes` (a changed line), `show-paren` (the cursor after an open parenthesis), `whitespace` (tabs and trailing spaces), `flymake` (a buffer of Python), `subword`, `abbrev`, `auto-save` | `probe-e-2.log` |
| M-45 | The eight on at once | E9: `w`; `(` typed at the end; the lighters | `w` goes to the end of the word as in E1; the lighters are `Indent Wiki WikiC Ln Abbr AS Flym Font Chg Paren SubW WS` | `probe-e-2.log` (E9) |

### The measures that were not read

- `probe-a-1.log`: its "second buffer" was never made (`buffer-create` takes its name alone, and the probe gave it two arguments): read again in `probe-a-2.log`.
- `probe-c-1.log`: the probe called three commands by the name of their mode and one step had a key list that was no list; it failed before its end. Read again in `probe-c-2.log`.
- `probe-c-2.log`, C3: the steps after the first Enter ran on a buffer that Enter had changed; and the case of the fixture in TypeScript (C3d″ of `probe-c2-1.log`) garbled the line of the `if`. Neither is read: the case is measured key by key in C3d and in the real editor (`real-2.log`).
- `probe-c-2.log`, C4b, its last step: the cursor on a line that holds a tab; not read.
- `probe-d-1.log`, D2: the probe printed no input of the prompt and read the end wrongly; read again in `probe-d2-4.log` (D2c) and `probe-d3-1.log` (D11). D4 of that log: the form of the hook was not a form (a quote inside a string); read again in `probe-d2-4.log`.
- `probe-d2-1.log`: the file did not build (a quote that closed a string). `probe-d2-2.log`, D2b: the candidates of M-x were read from a name the interpreter does not know, and a `Left` was read as "listed" for every name: a measure that passed for nothing; corrected in `probe-d2-4.log`. `probe-d2-3.log`: the file did not build (a parenthesis).
- `probe-e-1.log`: its comparison ran the act twice in one editor, once with the mode off and once with it on, so a changed buffer made the screens differ by their text. Its E1 and E2 are read; the comparison was made again on two editors in `probe-e-2.log`.
- `probe-d-1.log`, D1: `SPC` in the insert state is the key name of the fixture: a space typed as a space is measured in C1c.
- `probe-d3-1.log`, D9: `(describe-key "SPC v")` opened no page in the fixture; nothing is said of the buffers of help.

### A correction before round 1

- The first commit of the text (`f5d39b0b`) held, in the introduction, an example with a line `(key-bind …)`. Three files of `test/` compare the page of helpgrep for that word with what `main` records (`help-text-424`, `variable-page-425`, `special-forms-428`): two rows went red (`GRADE/470-p5/readers-quick-3.log`: SPEC-424 H-3 and SPEC-425 V-8). The example was replaced by the form to evaluate; with the three files the tests of the piece give 95 pass (`green-2.log`). No new line of the manual holds `key-bind` or `defun`.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.
