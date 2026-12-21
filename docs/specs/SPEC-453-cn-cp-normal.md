# SPEC-453 — `C-n` and `C-p` in the normal state are `j` and `k` (#453)

Status: landed on main `7f56a745` on 2026-12-21 at 18:2x, grade 9 at round 1 (`glm-5.4[1m]`); the branch `rfc054-u2`

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-453-cn-cp-normal.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

Begun 2026-12-12, parked twice by the word of the user, taken again on 2026-12-21 ("do rfc 054
after 690"; "Now, as a fourth tab"), on `main` `b09bd781`.

## Goal

In the normal state, `C-n` moves the cursor down a line and `C-p` moves it up a line, exactly as
`j` and `k` do: with a count, at the edges of the buffer, and under an operator. The keys of the
insert state and of the minibuffer do not change, and the next match of a search stays on `n`.
The manual, the README and the roadmap say what the two keys do.

## Decisions of the user

- 2026-12-11: "C-n and C-p as in Vim" (a dialog of the lead: the label of the option the user chose).
- 2026-12-11: `C-n` does NOT go to the next match of a search; that key is `n`. The user did not choose the other option (the issue #453, "Decided by the user").

The report that opened the issue (2026-12-11, quoted): "What's more / search worked but C-n didn't
jump to the next instance typical of vim motions".

Nothing else is a decision of the user. The design below is a proposal of this tab; Vim is the
model (what Vim 9.0 does with the two keys was measured on the machine, `GRADE/453/vim-measure/`).

## The change

- `src/tlisp/core/bindings/normal.tlisp`: `C-n` and `C-p` are bound in the normal state to the
  same two strings as `j` and `k`. So the count, the edges and the column are those of `j` and `k`
  because it is the same command.
- `src/tlisp/core/commands/operators.tlisp` (`vim-dispatch-operator-key`): `C-n` is given to the
  operator as `j` and `C-p` as `k` (Open 1): the region is linewise, and the undo, the repeat and
  the flash know the edit as `dj`, `dk`.
- The words: `README.md`, `docs/tmax/tmax.texinfo` (an item a key in the table of the normal
  state, as `test/unit/manual-keys-470.test.ts` asks) with `docs/tmax/tmax.info` rebuilt, and
  `docs/ROADMAP.md`.

## Criteria

The tests are in `test/unit/cn-cp-normal-453.test.ts` (26 rows). A row of C-1 to C-10 compares the
keys `C-n` / `C-p` with `j` / `k` from the same buffer and cursor: the same cursor, text, state,
status line, and nothing left pending.

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | In the normal state `C-n` moves the cursor down a line and `C-p` up a line, as `j` and `k`; the status line does not say `Unbound key`. | the rows "C-1 TABLE", "C-1 a row that mixes the two spellings" |
| C-2 | A count before the key is the count of the move (`3 C-n` = `3j`), and no count stays active after it. | the two rows of "C-2" |
| C-3 | On the last line `C-n` stays, on the first line `C-p` stays; a count past the edge ends where the edge is; the column is that of `j` and `k`. | the three rows of "C-3" |
| C-4 | `d`, `y` and `c` take `C-n` as `j` and `C-p` as `k`, with a count before or after the operator; `d C-n` takes two lines and `u` brings them back saying `Undid: dj`; `.` and a macro repeat the edit. | the five rows of "C-4", the row of the macro in "C-8" |
| C-5 | The keys that do not change: in the insert state the two keys add nothing and keep the state; in the command line (`:`) they keep the line open and move nothing; in the M-x line `C-n` selects the next row and `C-p` the row before. | the three rows of "C-5" (they pass on `main`) |
| C-6 | After `/ word Enter`: `n` goes to the next match; `C-n` moves one line, goes to no match, and the next `n` goes to the match after the cursor. | the two rows of "C-6" |
| C-7 | In the visual state the two keys move nothing; `g C-n`, `f C-n`, `" C-n` say what they say on `main`. | the row of "C-7" (it passes on `main`) |
| C-8 | A macro that holds `C-n` or `C-p` replays the move. | the row of "C-8" |
| C-9 | The readers of a binding say of `C-n` and `C-p` what they say of `j` and `k`: `key-binding-resolve`, the page of the mode (`SPC h m`), `describe-key`; and in the command, visual, replace and insert states, which do not bind them, the two keys are known as keys of another state. | the four rows of "C-9" |
| C-10 | In a dired buffer `C-n` and `C-p` move a line where `Down` and `Up` do; `j` and `k` still go to the column of an entry. | the row of "C-10" |
| C-11 | The words: `README.md`, `docs/tmax/tmax.texinfo` (and its `.info`) and `docs/ROADMAP.md` say that the two keys are `j` and `k` in the normal state; no sentence says that they do nothing. | `git diff b09bd781..HEAD -- README.md docs/ROADMAP.md docs/tmax/tmax.texinfo`; `test/unit/manual-keys-470.test.ts` |
| C-12 | The real path: through the terminal client in a pseudo-terminal of 80 by 24, `C-n` puts the cursor on `L2 C1`, `C-p` on `L1 C1`, `3 C-n` on `L4 C1`, `2 C-p` on `L2 C1`; `d C-n` takes two lines off the screen and `u` brings them back. | the two rows of "the real path" |
| C-13 | The red run: every row that states the change is red on a clean export of `main` `b09bd781`, and the rows that say "does not change" pass there. `(record)` | the record, "Measured before round 1", M-2 |
| C-14 | The typechecks of the four projects and the tests of the piece and of the files beside it are green on the head of the landing. `(record)` | the record, "Evidence" |
| C-15 | The attack: each line changed is broken in each way its class allows, and a row fails. `(record)` | the record, "Evidence" |
| C-16 | The full unit suite once and the sweep once, under the lock, compared by name with the baseline of `main`. `(record)` | the record, "Evidence" |

## The census of each class

Made by a search of the code on `main` `55152186` (2026-12-12), read again on `b24657ee` (2026-12-13)
and on `b09bd781` with the change (2026-12-21). The lines are those of the branch. The same list,
with the searches that made it, is `GRADE/453/census.md`.

| Class | Count | Where the list comes from |
|---|---|---|
| A. Every binding and every handler of `C-n` and `C-p` | 15 | `rg -n 'C-n\|C-p' src`; the bytes `\x0e`, `\x10` |
| B. Every way the normal state moves a line, and every place that binds `j` or `k` to its own command | 11 | `rg -n '^\s*\(?key-bind\s+"(j\|k\|Down\|Up)"' src/tlisp`; `rg -n 'keymap-set-key kmap "(j\|k\|Down\|Up)"' src/tlisp` |
| C. Every reader of the last search, and every binding of `C-n` to a command of a search | 0 | the search of A: no command of the search reads the key |
| D. Every reader of the new binding | 8 | `rg -n 'getKeyMappings\(\).get\(normalizedKey\)' src/editor/handlers`; `key-binding-resolve`; `describe-mode`, `describe-key`; the tests of the pages of help |
| E. Every place where a sentence says what the keys do | 5 | `rg -n 'C-n\|C-p' README.md docs/ROADMAP.md docs/tmax/tmax.texinfo` |

**A.**

| # | Where | What it does with the key | With the change | Row |
|---|---|---|---|---|
| A1 | `src/tlisp/core/bindings/normal.tlisp:148-149` | `j` and `k` with a count | CHANGED: lines 150-152 bind `C-n` and `C-p` to the same two strings | C-1, C-2, C-3 |
| A2 | `normal.tlisp:156-157` | `Down`, `Up`: one line, no count | no change (not asked) | — |
| A3 | `src/tlisp/core/bindings/insert.tlisp:25` | `C-n` in the insert state: the ghost of fikra accepts a word | no change (the decision) | C-5; `test/unit/fikra-ghost.test.ts` |
| A4 | `src/tlisp/core/fikra/ghost.tlisp:110-111, 406, 442` | the hint of the ghost | no change: the hint names the insert state | — |
| A5 | `src/tlisp/core/completion/minibuffer.tlisp:302-303` | `C-n` / `Down` → `vertico-next`; `C-p` / `Up` → `vertico-previous` | no change (the decision) | C-5; `test/unit/minibuffer-input.test.ts` |
| A6 | `src/editor/handlers/terminal-handler.ts:52-53`; `src/editor/editor.ts:2880, 2882` | the name `C-n` ⇄ the byte `\x0e` | no change | C-12 writes the byte |
| A7 | `src/editor/handlers/normal-handler.ts:268` | an operator pending: the key goes to `vim-dispatch-operator-key` BEFORE any lookup | the door of Open 1 | C-4 |
| A8 | `normal-handler.ts:63` (`key-binding-resolve`) | the lookup with nothing pending | where the new binding is found | C-1 |
| A9 | `normal-handler.ts:118-124` | a search in progress takes every key first (`isearch-dispatch-key`) | no change (#431) | C-6; `test/unit/search-keys-431.test.ts` |
| A10 | `src/tlisp/core/commands/isearch.tlisp:36` (a comment), `:53` (`n`) | the search does not know `C-n`; `n` is the next match | no change | C-6 |
| A11 | `src/editor/runtime/binding-runtime.ts:57` (`FALLBACK_BINDINGS`), `:192` | the baseline of the constructor | no change: the core bindings replace it and a failed load throws (`:160`, `:169`). Q-7 | — |
| A12 | `src/tlisp/core-bindings.tlisp:25, 28` | the old file of bindings | no change: nothing in `src` loads it (`src/editor/editor.ts` names it in a comment; three test files read it) | — |
| A13 | `examples/`, `tmax-use/`, `bin/`, `scripts/`, `adws/` | no mention of the two keys | no change | — |
| A14 | the file of configuration of the user | NOT READ (private). A binding of `C-n` there shadows the new one | — | — |
| A15 | `src/tlisp/core/commands/tlisp-repl.tlisp:276-287` | the mode `tlisp-repl-mode` binds neither key (`Up`, `Down`, `M-p`, `M-n` in insert) | no change: measured (M-6). Q-5 | — |

**B.**

| # | Where | What it does | With the change | Row |
|---|---|---|---|---|
| B1 | `normal.tlisp:148-149` | `j`, `k` (`vim-count-consume`, `src/tlisp/core/commands/vim-counts.tlisp:53`) | the reference | C-1, C-2, C-3 |
| B2 | `normal.tlisp:156-157` | `Down`, `Up` | no change | — |
| B3 | `src/tlisp/core/commands/operators.tlisp:391` (`vim-motion-region`; `j`, `k` at 415-416), `:529` (`vim-dispatch-operator-key`; the change at 555-558) | the motion `j` / `k` is linewise; another key gives `Unsupported operator` | CHANGED (Open 1): `C-n` is given as `j`, `C-p` as `k` | C-4 |
| B4 | `operators.tlisp:568` (`vim-valid-register-p`), `src/tlisp/core/commands/macros.tlisp:71` | `j`, `k` name registers | no change: not motions | C-7 |
| B5 | `src/tlisp/core/commands/dired.tlisp:760-761`, `src/tlisp/core/commands/debugger.tlisp:403-404`, `src/tlisp/core/stagehand/stash.tlisp:425` (`k` alone), `src/tlisp/core/fikra/threads.tlisp:233-240` | four buffers whose mode binds `j` / `k` to its own commands | Open 2: `C-n` is the binding of the state there, as `Down` is (measured in dired, M-6). Q-2 | C-10 |
| B6 | `src/tlisp/core/bindings/visual.tlisp:25-26` | `j`, `k` of the visual state | no change (the decision says the normal state). Q-6 | C-7, C-9 |
| B7 | `binding-runtime.ts:62-65` | `j`, `k` of the fallback | no change. Q-7 | — |
| B8 | the column that was wanted, the rows of the screen | `j` keeps neither today: the same for `C-n` | no change here; the census of #455 must hold them. Q-4 | C-3 |
| B9 | `operators.tlisp:391` | `d Down`, `d Up` are `Unsupported operator` on `main` (measured: `d Down` → `Unsupported operator: dDown`) | not this piece: "Out of this piece" | — |
| B10 | `tlisp-repl.tlisp:280-281` | `Up`, `Down` in the insert state of the REPL | no change | — |
| B11 | `src/tlisp/core/commands/shell.tlisp:240` | the terminal view (#681): its mode binds `k` to `terminal-view-up` in the normal state | Open 2 holds for this fifth buffer: `C-p` is the binding of the state there | — (Q-2) |

**C.** No member: the search of the keys in `src` finds A3, A4, A5, A6, the change (A1, B3) and two
comments (A10, `normal.tlisp:325`). The next match stays on `n` (`isearch.tlisp:53`). Row: C-6.

**D.**

| # | Where | What it shows | Row |
|---|---|---|---|
| D1 | `src/tlisp/core/keymaps.tlisp:272` (`key-binding-resolve`, the ONE function) | `("state" "normal" "command" <string>`) | C-9 |
| D2 | `normal-handler.ts:63` | runs the command | C-1 |
| D3 | `src/tlisp/core/commands/describe.tlisp:1076` (`describe-mode`, bound `:2521`, `:2532`), `:1253` (`describe-key`) | the page of the mode and the page of a key | C-9 |
| D4 | `src/editor/keymap-sync.ts`, `src/editor/api/keymap-ops.ts` | documentation of a primitive that names `j` in an example | no change |
| D5 | `test/fixtures/help-424/pages-of-main.json`, `test/fixtures/help-428/pages-of-main.json` | pages of `main`, frozen, with one page of the mode each | no change: those pages are not compared with the code (`test/unit/help-text-424.test.ts:281-284`, `test/unit/special-forms-428.test.ts:723-730`) |
| D6 | `test/unit/mode-page-445.test.ts:723-740` | rows of the page of the mode | no list and no count of the keys is frozen: no change (M-4) |
| D7 | which-key (`normal-handler.ts:106, 349, 478`) | a popup for a PREFIX: the two keys are commands | no change |
| D8 | `src/editor/handlers/command-handler.ts:138`, `visual-handler.ts:51`, `replace-handler.ts:54`, `insert-handler.ts:205` | each reads the mappings of a key in EVERY state before it words its message: a key bound in no state is `Unbound key: X`, a key bound in another state is `Unbound key in <state> mode: X` | `C-p` is bound in no state on `main`: its message changes in the four states (measured, M-6). The state stays and nothing moves. C-9 |

**E.**

| # | Where | The sentence | With the change |
|---|---|---|---|
| E1 | `README.md:141-142` | the keys of the normal state | CHANGED: one line for the two keys |
| E2 | `docs/tmax/tmax.texinfo:1920-1931` (and `tmax.info`) | the table "Navigation" of the normal state | CHANGED: an item a key |
| E3 | `docs/ROADMAP.md:67` | "Emacs Navigation (C-n, C-p, …) — Use Vim motions instead" | CHANGED: the two keys left the row |
| E4 | `docs/tmax/tmax.texinfo:4273` (dired) | `j` Move down an entry | true after the change too (Open 2) |
| E5 | `docs/tmax/tmax.texinfo:3530` (insert), `src/tlisp/core/fikra/ghost.tlisp:406, 442`; `isearch.tlisp:36` | `C-n` in the insert state is the ghost; a comment on the search | still true: no change |

**Vim 9.0, measured (`GRADE/453/vim-measure/out.txt`):** `d<C-n>` = `dj`; `y<C-n>` linewise; `3<C-n>` = `3j`;
`G<C-p>`; `gg<C-n>`; `2d<C-n>` = `2dj`; on the last line `<C-n>` stays; `V<C-n>` moved a line in this
Vim (not followed: the decision says the normal state).

## Open (proposals, until the user decides)

A point under Open is not a finding. The seven points were posted on 2026-12-13 and again on
2026-12-21 as `RFC054: QUESTIONS FOR THE USER 453` with the recommended option of each; by the
rule of the user of 2026-12-17 ("Recommended options at once") the piece is built on the
recommended option and goes on.

- **Q-1 (asks)** An operator takes the key as the motion of a line: `d C-n` deletes as `dj`, with `y`, `c` and a count. (a) yes, as in Vim; (b) an operator refuses the key (`Unsupported operator`, as on `main`). Recommended: (a). State: open. Built: (a).
- **Q-2 (asks)** The buffers whose mode binds `j` or `k` to its own command: dired, the backtrace, the stash, the fikra threads, the terminal view. `C-n` moves a line there as `Down` does; it does not run the command of the mode. (a) the binding of the state; (b) the command of the mode where there is one. Recommended: (a). State: open. Built: (a).
- **Q-3 (asks, for the lead)** `d Down` and `d Up` say `Unsupported operator` on `main`; Vim takes them as `dj`, `dk`. (a) another issue; (b) nothing. Recommended: (a). State: open. Not built: not this piece.
- **Q-4** #455 changes `j`; its census must hold `C-n`, `C-p` and the line of the operator. A proposal: one named command for `j` and `C-n` (and `k`, `C-p`). Recommended: that proposal. State: open. Changes nothing here.
- **Q-5** The REPL (#393): its mode binds neither key. In its insert state `C-n` and `C-p` do nothing (its history is on `M-n` and `M-p`); in its normal state `C-n` moves a line. Recommended: no change. State: open.
- **Q-6** The visual state does not change (the decision says the normal state). Recommended: no change. State: open.
- **Q-7** The fallback bindings (`binding-runtime.ts:57`) get neither key. Recommended: no change. State: open.

## Out of this piece

- `d Down` and `d Up` are `Unsupported operator` on `main` (Q-3): for the lead, an issue or not.
- `r C-n` writes the three letters `C-n` over the character under the cursor (`src/tlisp/core/commands/vim-replace.tlisp:80-87`); it does the same on `main` (seen by the grader of round 1, not of this piece).
- The message of a key a state does not bind is worded by a rule of four handlers (D8). It is not of this piece: the piece only makes `C-p` known to it.
- The column that was wanted and the rows of the screen for `j`, `k`, `C-n`, `C-p`: #455 (Q-4).
- The mode of a buffer that binds `j` or `k` does not bind `C-n` or `C-p` (Q-2): if the user chooses the other option, each of the five modes gains a binding.

## Where the rest is

- The record of the run: `RECORD-453-cn-cp-normal.md`.
- The order of the tab: `RFC054-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/453/` (not committed).
