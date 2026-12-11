# SPEC-448: One spelling for each key on a help page; the reader of a docstring keeps an escaped backslash

**Status:** Proposed 2026-12-11, with piece 2 of RFC-054. Branch `rfc054-p2`, from `main` `63eb38cd`; rebased onto `main` `db47b631` on 2026-12-11, before grading round 3 (the section "What the rebase onto `main` met").

**Issue:** #448. **Design:** [RFC-054](../rfcs/RFC-054-help-pages-readable.md), sections 1.3 (the records B-key-spellings and B-backslash), 1.7, 1.8, 3.4 (R6 and the reader of a docstring) and 4 (M6, M9).

## Goal

A person reads one name for one key on every help page, the name the key handler gives it; and a key that a docstring names is not lost on the page.

## The rule

### The words of the user

No decision of the user is new in this piece. The names of the keys are a design of the RFC (3.4, R6) and a piece of the order of the lead.

### What was wrong, measured on `main` `63eb38cd`

- **The page of the mode of a help buffer** (`GRADE/448/evidence/probe-1.out`): the row `RET  [occur-jump]` beside the row `Enter  [help-follow]`; `gt` and `gT` beside `g t` and `g T`; the space bar on one row whose column of the key is empty (`editor-handle-space`), beside the row `SPC  Prefix`.
- **The page of a function:** `— Key bindings —` named `RET` for `occur-jump`, `gt` and `g t` for `tab-next`, `<Tab>` for `markdown-tab`. **The list of M-x** annotated `tab-next` with `[gt]`.
- **The reader of a docstring:** `shell.tlisp` writes `Press C-\\ to return to the editor.` and the page of `shell-start` shows `Press C- to return to the editor.` A string is unescaped twice: in the tokenizer (`src/tlisp/tokenizer.ts`, `readString`) and again in the parser (`parseStringLiteral`).
- **On a real client** (`GRADE/448/probe-3.json`): in a buffer of no major mode, `Enter` is `Unbound key: Enter`. No binding held under `RET`, `TAB`, `<Tab>` in a keymap or under `gt` is reached by a press: the handler never asks these names. A binding under `C-i` is reached when the name `C-i` is sent, never by the Tab key.

### One spelling of a key (R6, M6)

**The one function: `handlerKeyName`** (`src/editor/key-resolution.ts`), asked through the primitive `(key-handler-name KEY)`. It answers the name the key handler gives to the key that KEY spells, and nothing (nil, undefined) when no press of one key gives a name of KEY.

| KEY, as a level holds it | The name |
|---|---|
| `Enter`, `Tab`, `Escape`, `S-TAB`, `Up`, `C-a`, `M-x`, `a`, `SPC`, and every sequence of such keys | itself |
| `RET`, `TAB` (the names of Emacs) | `Enter`, `Tab` |
| a name in angle brackets, `<Tab>` | the name in them |
| the space bar alone, one space | `SPC` (the name the handler gives it in a sequence: `SPC h f`) |
| `C-h`, `C-i`, `C-m` (the names of Emacs of three control bytes that the handler names `Backspace`, `Tab`, `Enter`) | themselves: the sources bind them so, and the handler answers when they are asked so |
| `\u0000`, `\u001e`, `\u001f` (control characters the handler keeps as they are) | themselves |
| an escape sequence that a tokenizer delivers as one key under that name, `M-[99~`, `M-é`, `M-OZ`, `M-[1 $p` (the tokenizer of the terminal; no table of it names them) | itself: recognized through the tokenizers, never enumerated |
| `M-[A`, `M-[5~`: the bytes of a sequence a tokenizer delivers as `Up`, as `PageUp` | nil |
| a name no press gives: `gt`, `gT`, `SPCX`; a key that is no key: empty, a space at an end, two spaces beside each other (`M- `, the Alt chord of Escape and the space bar, which the handler asks and no level can hold); a property every object has (`constructor`, `__proto__`) | nil |

**The names the handler gives come from the handler.** The primitive `(key-press-name-p NAME)` answers t when a press of ONE key can be named NAME. The names are derived and never copied (`pressKeyNames`, made once by the editor): every control character, and every escape sequence the tables of the two tokenizers know (`src/core/terminal.ts`, `src/frontend/render/input.ts`; among them the sequence the handler itself names `S-TAB`) — as each tokenizer splits it and as the handler names each key that comes out (`normalizeKey`); and `C-` with each of the twenty-six letters, the name of Emacs of each control byte. The language of the escape sequences is open (the tokenizer of the terminal reads any CSI and SS3 sequence, and Escape and any character): such a name is recognized, never enumerated — the Alt chord `M-x` among them. A name that is not in the set is a name when a tokenizer delivers `Escape` and the rest of it as ONE key, with nothing pending, and the handler names THAT key so: the name of the key as it is delivered is compared, not the count of the keys. A sequence a tokenizer delivers under another name is no name (`ESC [ A` reaches the handler as `Up`, so `M-[A` is no name); one that the tokenizer of the terminal delivers whole and no table of it names (`M-[H`) is a name. A name of one character is a name when the handler keeps it as it is: a control character it renames (`\r` is `Enter`) is not one, a control character it keeps (`\u0000`) is one. The empty name, a name with a space at an end and a name with two spaces beside each other are no names: no level can hold them, as the lookup of `main` always answered.

**The readers of a key on a page that follow ask the one function:**

| The reader | Where the key is spelled |
|---|---|
| the rows of the page of the mode (`keymap-all-keys`, `src/tlisp/core/keymaps.tlisp`) | when the keys of the levels are enumerated: each spelled, once; a name that no press gives is left out |
| the lookup of the handler (`key-binding-resolve`) | asked for `RET` or `<Tab>`, it answers for `Enter` or `Tab`, as for a press of that key; asked for a name no press gives, it answers nil. The space bar alone keeps its name of one space: the handler asks it so. The beginnings of a sequence are those the handler names (`keymap-key-prefixes`): a key that holds a space inside it is cut by its spaces there, and a cut the handler cannot name is no beginning, so that key alone has none and acts |
| the list of the other major modes and its count (`key-table-other-modes`) | in the primitive: a row whose key no press gives is not on the list |
| `— Key bindings —` on the page of a function (`help-key-names`, `describe.tlisp`) | each key once |
| the page of a key (`help-key-text`) | the page is written for the name. A name no press gives keeps the name it was asked for: in the normal state the page says that it is unbound in this mode; in another state the page is what the table of the key mappings answers for that name (`describe-key-data`), as before |
| the annotation of the list of M-x (`callable-command-details`) | in the primitive |
| the popup of which-key and its line in the status (`keymap-prefix-bindings`) | the last key of each candidate, in T-Lisp; the prefix is cut by the handler as it is written |
| the keys on the page of apropos (`apropos-command`, beside the docstring of each command) | in the primitive, each once |

The primitives `key-bindings` and `key-binding` answer the spelling they are asked for: they are not pages of the help (as the cheatsheet is not).

**What the pages say now.** In a help buffer `RET` and `Enter` are one row, `Enter  [help-follow]`; `gt` has no row and `g t` keeps its; the space bar is one row: `SPC  Prefix`, and the row of `editor-handle-space` is gone — a press of the space bar begins the leader. When a level other than the state binds the bare space bar, that press runs the binding, and the row is the binding (`SPC  [name]`), as the row of `main` was: the one function, asked for `SPC`, answers what a press of the space bar reaches when another level than the state binds it. In a buffer of no major mode no row is `Enter` and none is `RET`: the Enter key acts nowhere there.

**Measured, before and after** (`GRADE/448/evidence/before/report.txt` on a binary of `main` `db47b631` — the numbers are those first read on `63eb38cd` — and `GRADE/448/evidence/after/report.txt` on a build of the branch after its rebase; a daemon on a private socket, the text of `*Help*` read through `eval`):

| On the page of the mode of a help buffer | Before | After |
|---|---|---|
| lines, rows | 237, 221 | 233, 217 |
| the keys on more than one row | none | none |
| a second spelling on a row (`RET`, `gT`, `gt`, and the empty key of the space bar) | 4 | 0 |
| the rows of Enter | `Enter  [help-follow]` and `RET  [occur-jump]` | `Enter  [help-follow]` |
| the rows of `gt` and `g t` | `gt  [tab-next]`, `g t  [tab-next]` (and `gT`, `g T`) | `g t  [tab-next]`, `g T  [tab-prev]` |
| the rows of the space bar | `SPC  Prefix` and a row with no key, `[editor-handle-space]` | `SPC  Prefix` |

The list of the other modes (83 rows before and after): `<Tab>  [markdown-tab]` is `Tab  [markdown-tab]`. `— Key bindings —`: `occur-jump` `RET` → `Enter`; `tab-next` `g t, gt` → `g t`; `tab-prev` `g T, gT` → `g T`; `markdown-tab` `<Tab>` → `Tab`. The list of M-x: the bindings of `occur-jump` are `Enter` (were `RET`), of `tab-next` `g t` (were `g t`, `gt`). The page of the key `RET` asked in a help buffer: `Key: RET` → `Key: Enter`. On the page of `shell-start`: `Press C- to return` → `Press C-\ to return`, on the page of apropos too.

### The reader of a docstring (M9)

A string literal is read as before: its escapes are read twice (855 literals under `src/` write a backslash for it; to read every string once would change what they match, and is a change of the interpreter, not of the help). **A docstring is read once.** A literal that a macro hands on to the place of a docstring is a literal of the source: it is read once there, and read as before where the same literal is a value. The docstring of a `defun`, of a `lambda`, of a `defmacro` and of a `defvar` keeps a backslash that is escaped in its source: `C-\\` stays `C-\`. The other escapes read as before: `\"` is a quote, `\n` a line break.

The parser keeps, for every string literal, its text as the tokenizer reads it (`src/tlisp/source-metadata.ts`). The four places that bind a docstring give the function, the macro or the variable that text (`docstringLiteral`, `src/tlisp/evaluator/form-shapes.ts`), when the docstring is a literal of the source; a docstring made at run time is the string it is. So is a docstring of the user: `init.tlisp` is read by the same reader.

In the repository, 89 docstrings hold a backslash in their source and five change their text when they are read once (`GRADE/448/measure-backslash-4.log`): four say what they meant (`shell-start`; `motions.tlisp`, the formfeed `\f`; `insert-entries.tlisp`, the tab `\t`; `fikra/plan.tlisp`, the `\n` of JSON); the fifth (`markdown-toggle-checkbox`) wrote four backslashes where its text shows one: its source now writes two, and its text is the text of `main`.

### What is chosen where the RFC proposes, and what is not this piece

- **The spellings inside the text of a description** (`RET follows references`, `Bound to RET in help-mode`) are the piece of #447: its body says that a test holds R6 by a pattern on every docstring, and that the descriptions that break a rule are corrected. This piece spells the keys of the readers listed above. `GRADE/448/evidence/after/report.txt` gives the number of the lines of the page of the mode of a help buffer that carry `RET` or `TAB` in their text: two.
- **The bindings under a name no press gives** are left as they are in the sources: to bind them under the name of the handler makes a key act that acts not today, which is a change outside the help. They are named under Open.
- **`C-h`, `C-i`, `C-j` and `C-m` stay names of their own.** They are the bytes of `Backspace`, `Tab` and `Enter`, which the handler names so; the sources bind them under the name of Emacs (`C-h f`, `C-i`, `C-m` is bound nowhere) and tests of the dispatch press them by that name. Their rows stay as on `main`. Whether a press of a real keyboard reaches them is a question for the interpreter and the terminal (Open 2).

## Completion Criteria

Each is checked by a row of `test/unit/key-names-448.test.ts` (A) or of `test/unit/docstring-reader-448.test.ts` (B) unless said.

### A. One spelling

1. **A1: the primitive `key-press-name-p`.** t for a character (a letter, a digit, a character outside ASCII, an emoji, the space bar), for `Enter`, `Tab`, `Escape`, `Backspace`, `S-TAB`, `Up`, `Down`, `Left`, `Right`, `PageUp`, `PageDown`, `Home`, `End`, `F1`, `F12`, `Ctrl-Up`, `Shift-Left`, `C-a`, `C-z`, `C-\`, `C-]`, `C-h`, `C-i`, `C-m`, `M-x`, `M-:`, `M-;`, the control characters the handler keeps (`\u0000`, `\u001e`, `\u001f`) and the escape sequences a tokenizer delivers under that name (`M-[99~`, `M-é`, `M-OZ`, `M-[[`, `M-[1 $p`, `M-[H`, `M-OH`, `M-OP`); false for the bytes of a sequence a tokenizer delivers under another name (`M-[A`, `M-[B`, `M-[5~`, `M-[6~`, `M-[Z`), for `RET`, `TAB`, `SPC`, `<Tab>`, `<Enter>`, `<SPC>`, `gt`, `gT`, `C-1`, `M-ab`, `Ctrl`, `S-x`, a sequence, the empty string, a space at an end of the name and two spaces beside each other (`M- `, `M-  x`), a control character the handler renames (`\r`, `\t`, `\x1b`, `\x7f`, `\n`) and a property every object has (`constructor`, `toString`, `__proto__`, `valueOf`, `hasOwnProperty`). One argument, a string: anything else is an error.
2. **A2: M6, the names are the names of the handler.** Raw keys reach the editor as the client delivers them (the tokenizer of the client splits them): every control character, the arrows, Shift-Tab, an Alt chord, letters, the space bar, and the space bar followed by an arrow. The NAME the handler asks the one function for is read at the question. Each is its own name by `key-handler-name`; each that is one key is a name `key-press-name-p` answers t for. The Alt chord of Escape and the space bar is asked as `M- `: the page spells nothing for it and no level can hold it, as on `main`. The same raw input is pressed again as the tokenizer of the TERMINAL delivers it: a sequence no table names (`\x1b[99~`, `\x1bé`, `\x1bOZ`) is one key there, and the handler asks `M-[99~`, `M-é`, `M-OZ`: each is its own name.
3. **A3: `key-handler-name`**: the popup of which-key spells the last key of each candidate as the handler names it (a binding of the test under `C-w RET` is the candidate `C-w Enter`). The table above, a key at a time and in a sequence (`<Tab> x` is `Tab x`; `RET x` is `Enter x`; `SPC <Tab>` is `SPC Tab`; a sequence with a name that is no key is nil; `M- `, `<M- >` and `SPC M- ` are nil; `constructor`, `toString`, `__proto__`, `valueOf`, `hasOwnProperty` are nil alone and in a sequence; `M-foo` and `M-foo x` are nil: the tokenizers cut that input into several keys). An escape sequence is recognized whole: alone (`M-[99~`), as a key of a sequence (`M-é x`), and in brackets (`<M-é>` is `M-é`, and `<M-é> x` is `M-é x`). One that holds a space inside it is one key alone (`M-[1 $p`), as a key of a sequence (`M-[1 $p x`, `SPC M-[1 $p`, `SPC M-[1 $p x`) and in brackets (`<M-[1 $p>`): the longest run of the parts around a space that is one key is read first.
4. **A4: the one function of the lookup answers for the name of the handler.** Asked for `RET`, it answers what it answers for `Enter`, whatever level holds under `RET`; asked for `TAB`, `<Tab>` or `Tab` where no level holds `Tab`, nil; asked for `gt`, nil; asked for `C-i`, its binding.
5. **A5: M6, the page of the mode.** In a help buffer, a markdown buffer, a buffer with a minor mode and a keymap of its own, and a buffer in `fundamental`: no row holds a second spelling or an empty key; each key is on one row; the name of each row is the key of the row. In a help buffer `Enter` has one row and it is `help-follow`, `Tab` one row (`help-next-ref`), `Escape` one row (`help-bury`), `g t` one row (`tab-next`). In `fundamental` no row is `Enter` and none is `RET`. In the buffer of the test, where a keymap holds `RET`, `<Tab>` and `Enter` and a minor mode holds `TAB`, two keys act: `Enter  [t448-enter]` once and `C-i  [t448-ci]`. In a markdown buffer the row of the table is `Tab  [markdown-tab]`.
6. **A6: the space bar.** One row is `SPC`, `Prefix`; no row has an empty key. A press of the space bar through the handler runs `editor-handle-space`, and `h` then `f` then asks for `describe-function-at-point`.
7. **A7: the list of the other modes and its count.** In a help buffer after `v`: the count line is the count of the page hidden; a row of another mode bound under a name no press gives (a binding of the test under `SPC t9` for markdown) is on no list and in no count; the list has that many rows; none holds `<Tab>`, `RET` or `gt`; one is `Tab  [markdown-tab]`; the key of each row is its own name.
8. **A8: the page of a function names each of its keys once.** `occur-jump`: `Enter`. `tab-next`: `g t`. `tab-prev`: `g T`. `markdown-tab`: `Tab`. `help-follow`: `Enter`. `help-next-ref`: `Tab`. For eight functions no `Key bindings` line holds a key that is not its own name.
9. **A9: the page of a key is written for the name of the handler.** In a help buffer `RET` gives `Key: Enter` and `Enter runs the command [(help-follow)]`; `TAB` gives the page of `help-next-ref`; `gt` keeps its name and is unbound in this mode. With the editor in its insert state, the page of `gt` is what the table answers for that name. In a markdown buffer `<Tab>` and `Tab` give the same page, of `markdown-tab`.
10. **A12: the list of M-x names each key of a command as the handler names it**: `tab-next` is bound to `g t`, `tab-prev` to `g T`, `occur-jump` to `Enter`, `markdown-tab` to `Tab`, and the line the list writes begins `[g t] Switch…`. A command of the test bound under `RET` and under `Enter` has `Enter` once (A8 says the same of the page of a function).
11. **A13: the page of apropos names the key of a command as the handler names it, once**: a command of the test bound under `RET`, under `Enter` and under `gt` is shown `(Enter (normal))`. A command the table holds under `(name)` has no key on that page: it matches the bare name only (Open 7).
12. **A10: a real client** (the terminal client in a pseudo-terminal of 100 by 40). `SPC h m` in a plain buffer: the page on the screen has no row `Enter`, `RET`, `Tab`, `TAB` or `gt`. `SPC h m` again, in that help buffer: the rows `Enter`, `Escape` and `Tab` are on the screen with their commands. `Tab` puts the cursor on a reference and `Enter` opens the page of that command. The page of `RET`, opened in that help buffer, is on the screen `Key: Enter`.
13. **A11: the editor outside the help does not change.** In the buffer of the test a press of `Enter` runs the binding held under `Enter`; `Tab` and the byte of `Tab` are unbound (the bindings under `TAB` and `<Tab>` are not reached); `g` then `t` runs `tab-next`, the binding of `g t`, and never the binding held under `gt`. A binding held under a name that is an escape sequence (`M-é`, `M-[99~`) acts when the terminal delivers that key, as on `main`: the lookup answers it. A binding held under a name that holds a space inside it (`M-[1 $p`) acts too: the lookup asks no beginning of it, its row is on the page of the mode, and the cut `M-[1` is on no row. A row of the table that the keymap of the state lost still acts in a buffer of a major mode, and is recorded in a macro whole, as in SPEC-445 (its two rows, with a sequence of three keys). The suites of the dispatch and of the keymaps pass as on `main` (`major-mode-key-precedence`, `keymap-local`, `vim-dispatch`, the macros, the count): the files beside the piece, `GRADE/448/beside-*.summary`.

### B. The reader of a docstring

14. **A14: the space bar bound in a keymap of the buffer.** A press of it runs that binding; asked for the space of one space or for `SPC`, the one function answers it; the page has one row for the space bar and it names the binding; the sequences of the leader are answered as before (`SPC h f`).
15. **B1: M9.** The docstring of `shell-start` is read from its source (`require-module`) and keeps `C-\`; the page of the function shows `Press C-\ to return to the editor.`
16. **B2: the four places.** A `defun`, a `lambda`, a `defmacro` and a `defvar` with an escaped backslash in their docstring keep it.
17. **B3: the other escapes of a docstring read as before**: `\"` is a quote, `\n` a line break.
18. **B4: every other string is read as before.** A literal in a body keeps the two readings: `"a\\b"` has two characters, `"\\("` is an open parenthesis.
19. **B5: a docstring made at run time is the string it is.**
20. **B6: every reader of a docstring shows the backslash**: the page of a function, of a macro, of a variable, of a key, a row of the page of the mode, the page of apropos and the page of apropos-documentation, the list of M-x (`callable-command-details`), `get-command-documentation` and its cut form.
21. **B7: the one docstring whose source changed keeps the text of `main`** (`markdown-toggle-checkbox`: four backslashes in its text).
22. **B8: four other paths that read a docstring keep the backslash**: the init file of the user, a form read by `read-from-string` and evaluated, a literal a macro hands on to the place of a docstring (read once there, twice where it is a value), and the standalone interpreter (`doc`).
23. **No docstring of the change says what the code does not** (SPEC-424, H-10; #429).

### The tests that read a page or a count of `main` change, and why

Every file was read before its record changed.

- `test/unit/mode-page-445.test.ts`: the oracle of the rows (`candidates`) spells every key of the levels with a table written in the test (the second spellings and the two names no press gives that the sources and that file hold) before it asks the one function: the rows are what the one function answers over the names, as the page asks it. The table is not the primitive the page asks; the primitive is held by A1, A2 and A3 of this spec. In a help buffer the oracle had a second row for `RET`, for `gt`, for `gT` and for the bare space bar; each is one key with one row now. C2 and C3 bound a row of the table under `SPC t9`: two letters in one key, a name no press gives, which the one function answers nil since this spec; the row is bound under `SPC t 9`, a sequence that can be typed, and the row claims what it claimed. C5 (the first) recorded that `RET` was on the page of a help buffer for this piece: it claims the opposite now.
- `test/unit/command-docstrings-429.test.ts`: S-3 and S-4 count 1588 callables: the 1586 of `main` `db47b631` and the two primitives of TypeScript (`key-handler-name`, `key-press-name-p`). (Before the rebase: the 1585 of `main` `63eb38cd` and the two.) The functions of T-Lisp that entered (`help-key-names`, `help-key-text-of`, `key-binding-resolve-named`) and the two that were retired (`keymap-named-key-p`, `keymap-second-spelling-p`) have no docstring that the list reads, and were not counted. No command of M-x changes (252). S-7 names `g t` and `g T` where it named `gt` and `gT`.
- `test/fixtures/help-428/pages-of-main.json`: one page, `apropos-documentation-run terminal`, shows the docstring of `shell-start`: `Press C-\ to return` where the record had `Press C- to return`.
- `test/fixtures/help-424/pages-of-main.json`: nothing changes (its two pages with `Press C- to return` are pages of the old page of the mode, which no code composes).
- `src/tlisp/core/commands/markdown/formatting.tlisp`: the source of one docstring (above).

### What the rebase onto `main` `db47b631` met (2026-12-11, before grading round 3)

`main` gained #437 (the twelve idioms in `src/tlisp/library.ts`, a chapter of the T-Lisp manual, three tests). One file met a conflict: `test/unit/command-docstrings-429.test.ts` — the list of the callables and the two titles that count them. Each hunk was resolved as a JOIN: what `main` added stays (`OF_437`, `reduce`; the 1586), what this piece changed stays (`OF_448`, the two primitives): the callables are the 1588. The source of the piece met no conflict. After the rebase: typecheck, the four projects, clean; the two files of the piece and the files `main` touched or this piece changed (ten files, each in its own process) pass — `GRADE/448/rebase-1.summary`. The binary of the "before" of the live proof is a build of a clean export of `db47b631` (`GRADE/448/bin/tmax-main-db47b631`); its numbers are those of `63eb38cd`. The docstrings of #437 hold no escaped backslash: their text does not change.

### The checks

24. Typecheck, the four projects; the tests of the piece and the files beside it; the full unit suite and the sweep once, behind the gate, at the end.
25. **The live proof, recorded** (`GRADE/448/evidence/`): the page of the mode of a help buffer and the page of `shell-start`, before (a binary of a clean export of `main` `db47b631`) and after (a build of the branch after its rebase), with the names of the keys read from them.
26. **The time of a press does not change** (`GRADE/448/latency-before-2.log` on a clean export of `main` `db47b631`, `latency-after-5.log` on the head after the fixes of round 4; the best of three rounds): a press of `j` through the handler 0.350 ms before, 0.368 ms after; `key-binding-resolve` of one key 0.188 ms, 0.182 ms; of a sequence 0.457 ms, 0.485 ms (the lookup asks the name of each beginning of a sequence now). Before the fixes of round 3, on the same `main`: 0.350 ms and 0.342 ms (`latency-after-3.log`).

## Open (proposals, until the user decides)

1. **The bindings under a name no press gives** (`main` `63eb38cd`): `RET` — `commands/occur.tlisp:196` (`occur-jump`), `fikra/threads.tlisp:237`, `fikra/chat.tlisp:209`; `TAB` — `fikra/chat.tlisp:225`; `gt`, `gT` — `commands/tabs.tlisp:8` and `:9` (`g t` and `g T` are bound to the same commands in `commands/motions.tlisp:498`). None of them is reached by a key. The proposal: a piece of its own binds them under the name of the handler, with a test through a real client.
2. **`C-h f`, `C-h m`, `C-h v`, `C-h k` and `C-h A` are asked by a name a real keyboard gives to no other key**: the handler names the byte of Ctrl-H `Backspace`, and the keymap of the normal state binds no `Backspace`. The five rows are reached when a program sends the name `C-h` (the tests of the dispatch do), and by no press of the keyboard. The same holds for `C-i` (`commands/jumplist.tlisp:125`): its byte is the key `Tab`. The proposal: a piece of the interpreter and the terminal says which name a control byte carries.
3. **`SPC h k` opens no page.** `describe-key-at-point` sets `describeKeyPending` and no handler reads it; the next key acts as a key of the buffer. The page of a key is reached by `(describe-key "j")` alone. The proposal: a piece wires the capture of the key; the page of a key is then read through a real client.
4. **Shift-Tab does not reach the editor as one key on the real client.** The tokenizer of the client splits the sequence into `Escape`, `[` and `Z`: on the page of the mode of a help buffer, with the cursor on a reference after `Tab`, the key Shift-Tab leaves the help buffer (`Escape` is `help-bury` there) — `GRADE/448/probe-13.json`, on a pseudo-terminal. The handler names the whole sequence `S-TAB` when a front-end delivers it so; `help-prev-ref` is reached by no key of the keyboard. The proposal: a piece of the client adds the sequence to its table.
5. **One reading for every string.** 855 literals under `src/` are written for the two readings. The proposal stands with the interpreter (`work-l1-tlisp-standalone`): one reading, and the literals rewritten; the docstring then needs no rule of its own.
6. **The page of apropos names no key of a command the table holds under `(name)`**: `apropos-command` matches the bare name of a command, and `key-bind` writes the command with its parentheses. On `main` the page shows a key only for a command bound under its bare name. The proposal: a piece of its own makes the page name the keys of every command.
7. **A key that holds a space inside it is cut by its spaces in the places of `main` this piece does not touch.** The lookup and the page treat `M-[1 $p` as one key (above). `keymap-prefix-own-p` and `keymap-prefix-p` (`keymaps.tlisp`) walk it as two keys; `keymap-set-key` stores the binding whole and also makes `M-[1` an entry of the prefix table; `keymap-sequence-intercepted-p` reads its second key as `$p`; `help-key-less-p` (`describe.tlisp`) counts it as two keys in the order of a list; the handler records the two halves of it as two keys of a macro (`recordSequence`, `normal-handler.ts`). Each is the behaviour of `main`, kept. The proposal: a piece of the keymaps says which functions read a key whole.
