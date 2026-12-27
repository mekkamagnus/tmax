# RECORD-870 — the record of the run of `keep-lines`, `flush-lines` and `how-many` (#870)

The history of the rounds of `SPEC-870-keep-lines.md`. A section is added after each round, and a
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
| none | | | | no round yet | |

## Measured before round 1

What was measured to write the spec, on main `ab7f61a35` (the probes run in the worktree of the
branch before a line of it changed). Every line is read from a log under `GRADE/870/logs/` (not
committed). Each probe is an editor of the process (`createStartedEditor`), run alone through
`scripts/run-bounded.ts` with a private HOME, TMPDIR and socket typed in its command.

| ID | What was measured | By what | Observed | Log | The load |
|---|---|---|---|---|---|
| M-1 | The three commands on main, and the primitives they will use | `GRADE/870/probes/p1.test.ts` (23:34) | `(fboundp 'keep-lines)` is `nil`; the interactive commands are 311. The final newline of a buffer is an EMPTY LAST LINE (`buffer-line-count` counts it; `buffer-text` ends with the newline). `string-match-spans` answers `((start end) …)` over the whole text: `nil` as its third argument keeps the case, only `false` folds it. An expression that does not parse (`(2026`) is searched LITERALLY by `string-match-spans` (`[[2,7]]`) where `string-match` and `regexp-test` answer the error `Invalid regex: …` / `Invalid regular expression: missing )`. `undo-begin`, ONE `buffer-replace-range`, `undo-commit`: `undo-history-count` grows from 0 to 1; `undo` gives the text AND the cursor back (2, 3). `buffer-set-read-only t`: `buffer-replace-range` answers `ERROR Buffer is read-only`, `undo` says `Buffer is read-only`. `(minibuffer-history-values "occur-history")` answers `()` | `probe-1.log` | 13 |
| M-2 | An accept function that fails, and the history of a refused answer | `GRADE/870/probes/p3.test.ts` (23:40) | An accept function that throws leaves the prompt closed and the status line `[TL4001] "zzq870: Invalid regex: missing )" (seen 1 time)`; the error of `regexp-test` uncaught: `[TL4001] Invalid regular expression: missing ) (seen 1 time)`. In both the refused value STAYS in `occur-history`; `editor/completion/minibuffer/minibuffer-history-drop-last` takes it off | `probe-3.log` | 13 |
| M-3 | The door of `M-x` for a command with `(interactive)` alone that opens its own prompt; the selection through that prompt | `GRADE/870/probes/p5.test.ts` (23:42) and `p6.test.ts` (23:42) | `SPC ;`, the name, Enter: the command opens its prompt (`("Keep lines (match regexp): " "")`, the state M-x); Enter calls the accept with the input, the mode the one before the prompt, no selection, and the cursor where it was. A prompt opened while a selection of lines stands `[1 0 2 0 "line"]`: in the prompt the mode is `mx` and the selection STANDS; at the accept the mode is `visual` and the selection is the same. The same by a KEY the probe bound in the visual state (`(key-bind "K" "(…)" "visual")`: `V j K`). Escape in the prompt: closed, nothing run, the selection stands; the history holds the two answers accepted before and not the one Escape took. A parameter not given to a command asked by name is `nil` (a command declared with ONE required parameter answers `lambda expects 1-1 arguments, got 0` and opens the buffer `*Backtrace:editor*`) | `probe-5.log`, `probe-6.log` | 13 |
| M-4 | No key of the visual state reaches `M-x` | `p3.test.ts` (23:40); the bindings of `src/tlisp/core/bindings/visual.tlisp` read | In the visual state `SPC` then `;`: `Unbound key in visual mode: ;`, no prompt. The handler of the visual state reads ONE key; its table holds no `SPC` | `probe-3.log` | 13 |
| M-5 | What occur matches on main | `GRADE/870/probes/p9.test.ts` (23:46); `search-find-all-matches` in `src/editor/api/search-ops.ts:689` read | A LITERAL string, always with its case: on `TARGET first` / `target second` the header of the listing says `1 matches for "TARGET" in test:`; `(occur "a.ha")` and `(occur "^beta")` say `0 matches`. No symbol of a setting of the case exists: `occur-case-fold-search` and `occur-regexp-p` are both `Undefined symbol`. (The order of the lead says occur has the rule of the upper-case letter on main: it has not.) | `probe-9.log` | 13 |
| M-6 | The flags of a line in the engine of the editor | `/Users/mekael/.bun/bin/bun -e` on the RegExp of bun 1.4.5 (between 23:43 and 23:46); `p2.test.ts` (23:37), `p9.test.ts` | `new RegExp("(?m)^l", "gu")` THROWS (`unrecognized character after (?`), and so do `(?i)ab` and `(?s)a.b`; `(?m:^l)` and `(?i:ab)` parse. So `(?m:…)` around the expression gives `^` and `$` their meaning of a line: `(?m:^$)` on `"a\n\nb\n"` answers `[[2,2],[5,5]]`. `[[:upper:]]` is NOT a class of this engine (the error `unmatched ] or } bracket`). The speed of a walk of T-Lisp over 5,004 newlines: by `cdr` 190 ms, by `nth` 31 ms; the two native calls that give the newlines and the 2,500 spans of a buffer of 5,000 lines take 7 ms | `probe-2.log`, `probe-9.log` | 13 |
| M-7 | The dialect, in the forms the commands use | `p4.test.ts` (23:41), `p7.test.ts`, `p8.test.ts` (23:43), `p9.test.ts` | `let` binds at once (a binding that names one before it is `Undefined symbol`: `let*` binds one after the other); `caar` and `upcase` are not defined (`(car (car …))`, `string-downcase`); `reverse`, `min`, `max`, `last`, `string-join` (the separator, then the list) are; `string-join` of the empty list is `""`; `cursor-move` past the end puts the cursor on the last line; `(condition-case nil … (error (msg) …))` binds `msg` to the message of the error. In a file of a module a backslash is written four times for one in the value (`at-point.tlisp:48`) | `probe-4.log`, `probe-7.log`, `probe-8.log`, `probe-9.log` | 13 |

## The rounds

No round yet.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.
