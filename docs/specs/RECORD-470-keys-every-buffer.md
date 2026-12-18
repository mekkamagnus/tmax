# RECORD-470 — the record of the run of the keys bound in every buffer (#470, piece 1)

The history of the rounds of `SPEC-470-keys-every-buffer.md`. A section is added after each round,
and a line by finding in the table; nothing that is written is reworded, but for the Status of a
finding, which each round brings up to date. A correction is a new line that says what it
corrects. This file is never read whole in a round: a round reads the spec, the section of the
round before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | before round 1 | C-1 | — | The manual of `main` `00075f52` names as an item 33 of the 214 keys bound in every buffer of the normal state, 1 of the 7 of the insert state, 22 of the 34 of the visual state and 3 of the 3 of the command state; the test of the row is red on it | fixed by the text of the piece (the commit "the chapter Key Bindings names … the 108 keys"): `green-3.log`, 4 rows pass |
| F-2 | 1 | C-2 | HIGH | `#` says that the word is reported missing when it is found nowhere else; the backward search goes around the buffer and can find the occurrence under the cursor | fixed after round 1: the item says that the search goes around the buffer (measured: `probe-r1.log`, 1a to 1d) |
| F-3 | 1 | C-2 | HIGH | `~` in the normal state says that the cursor stops on the last character changed; it stops after it, clamped to the last column | fixed after round 1 (measured: 2a to 2c) |
| F-4 | 1 | C-2 | HIGH | `C-t` promises a transposition across a line; the primitive refuses a span with a newline | fixed after round 1: in the first column of a line nothing is transposed (measured: 3a to 3d) |
| F-5 | 1 | C-2 | HIGH | `M-c`, `M-l` and `M-u` say "the word at the cursor"; the rest of the word from the cursor changes, and the next word is sought on the current line only | fixed after round 1 (measured: 4a to 4g) |
| F-6 | 1 | C-2 | HIGH | `s` in the mode `man` says "its next occurrence"; the search takes the first line, from the line of the cursor on, that holds the string, column 0 | fixed after round 1 by a reading of `man--search-accept` |
| F-7 | 1 | C-2 | HIGH | `~` in the visual state says that every selected character changes; a selection made backward on one line changes nothing, and a selection by lines of one line changes one character | fixed after round 1: the item gives the columns that change (measured: 6a to 6i, 12k, 12l) |
| F-8 | 1 | C-2 | HIGH | `C-w =` says that all the windows get the same size; each split is divided in two, so a split inside a split keeps half of the share of its parent | fixed after round 1 by a reading of `window-balance` |
| F-9 | 1 | C-2 | HIGH | `.` does not say what is recorded: text typed in insert mode is absent, some changes are not replayed, `D` and `J` ignore the count | fixed after round 1 (measured: 8a to 8r, 11a to 11d) |
| F-10 | 1 | C-2 | HIGH | The register prefix says that the change that follows writes its text into the register; a change up to a found character writes nothing there | fixed after round 1 (measured: 9a to 9g) |
| F-11 | 1 | C-2 | HIGH | `Up` and `Down` say "the same column"; the column is clamped to the length of the line, and the line to the buffer | fixed after round 1 (measured: 10a to 10e) |
| F-12 | 1 | C-3 | HIGH | Row 2 loses the state of an item before it looks for it: a key bound in two states can lose the item of one, and an item moved to another chapter still names its key | fixed after round 1: the reader looks in the section of the state of the key (`witness-reader-1.sh`: three mutations refused) |
| F-13 | 1 | C-2 | HIGH | C-2 asks for the command and its effect; the tables gave the effect alone | fixed after round 1: each of the 135 items names its command |
| F-14 | 1 | C-2 | MEDIUM | `Up` and `Down` do not say that in insert mode, in the mode `tlisp-repl-mode`, they recall an input | fixed after round 1 |
| F-15 | 1 | C-2 | MEDIUM | `a`, `o` and `~` do not say, in each state, what the key does in the other | fixed after round 1 |
| F-16 | 1 | C-2 | MEDIUM | `a` in the visual state omits the count, the keys of the classes, and the case where no object is found | fixed after round 1 (measured: 11s to 11w, 12a to 12e) |
| F-17 | 1 | C-2 | MEDIUM | `s` in the mode `help` omits the pages for which no text opens | fixed after round 1 by a reading of `help-view-source` |
| F-18 | 1 | C-2 | MEDIUM | `C-c '` omits the language without a mode, the block without a language, and the edit abandoned when another opens | fixed after round 1 by a reading of `markdown-edit-src` |
| F-19 | 1 | C-2 | MEDIUM | The keys of `C-w` omit the limits of a split and of a resize | fixed after round 1 by a reading of `window-ops.ts` |
| F-20 | 1 | C-2 | MEDIUM | `(` and `)` omit the case with no boundary, `@` the empty register and the missing macro, `N` the error | fixed after round 1 (measured for `(`, `)`: 11e to 11g) |
| F-21 | 1 | C-2 | MEDIUM | `m` in the mode `info`, `{` and `}` in the mode `man`, and `C-h A` omit the case with nothing to go to | fixed after round 1 by a reading |
| F-22 | 1 | C-2 | MEDIUM | `M-;` omits the mode without a comment syntax | fixed after round 1 (measured: 12f, 12g) |
| F-23 | 1 | C-2 | MEDIUM | `M-y` omits the case with no paste and the empty entry, and that the place of the paste is read in the buffer that is current | fixed after round 1 by a reading of `yank-pop-ops.ts` |
| F-24 | 1 | C-2 | MEDIUM | `C-n` inserts the first word with the spaces around it | fixed after round 1 (measured: 23a, 23b) |
| F-25 | 1 | C-2 | MEDIUM | `<`, `>` and `~` in the visual state omit the message with no selection, and that the visual mode then stays | fixed after round 1 (measured for `M-;`: 12f) |
| F-26 | 1 | C-3 | MEDIUM | The reader does not know an item between braces followed by a description, nor `@}` between braces; it reads a raw `@` as the key | fixed after round 1 (the third mutation of `witness-reader-1.sh` refused) |
| F-27 | 1 | — | MEDIUM | The record says 476 lines added, without its unit (the lines not empty) nor the commit | corrected by a line under "Measured before round 1" |
| F-28 | 1 | — | LOW | "Out of this piece" of the spec still says that `man` and `tlisp-repl-mode` are not named | fixed in the commit of the spec after round 1 |
| F-29 | 1 | — | LOW | The heading "The commits of the text" of the record is not in the template, and its list stops before the fourth commit | fixed after round 1: the commits are a row of the table of the measures |
| F-30 | 1 | C-2 | LOW | A WORD is delimited by whitespace, not by "no space" | fixed after round 1 |
| F-31 | 1 | C-2 | LOW | The introduction of "The Control Keys" names two prefixes; three tables of a prefix follow | fixed after round 1 |
| F-32 | 2 | C-2 | HIGH | The item `.` lists `C-a` and `C-x` among the changes it repeats; the replay has no branch for them, and both record under the name `C-a` | fixed after round 2 (measured: `probe-r2.log`, 14a to 14c) |
| F-33 | 2 | C-2 | MEDIUM | `d` does not say that in the mode `info` it opens a manual | fixed after round 2 (a reading of `info-open-manual`) |
| F-34 | 2 | C-2 | MEDIUM | `r` does not say that in the mode `adw` it turns the follow on or off | fixed after round 2 (a reading of `adw-toggle-follow`) |
| F-35 | 2 | C-2 | MEDIUM | `j` and `k` of the visual state do not say what the key does in the normal state | fixed after round 2 |
| F-36 | 2 | C-2 | MEDIUM | `p` and `P` of the visual state leave out the empty register | fixed after round 2 (measured: 14y) |
| F-37 | 2 | C-2 | MEDIUM | `r` and `R` leave out four cases (the count cut, the cancel, `Enter`, the end of the line in `R`) | fixed after round 2 (measured: 14n to 14r) |
| F-38 | 2 | C-2 | LOW | `i`, `l`, `p`, `v` and `o` of the visual state do not say what the normal key does in the modes `info`, `help` and `tlisp-repl-mode` | fixed after round 2 |
| F-39 | 2 | C-2 | LOW | "A count typed before it is not used" lets believe the count is gone: it stays for the key that follows, and eight items are silent on it | fixed after round 2 (measured: 14d to 14k, 15a, 15b, 15g) |
| F-40 | 2 | C-2 | LOW | The operator after `t` or `T` leaves the character found; the item `f` says "included" for all | fixed after round 2 (measured: 14s to 14v) |
| F-41 | 2 | C-2 | LOW | `RET` says "nothing happens" where the code gives two messages | fixed after round 2 (a reading of `occur.tlisp`) |
| F-42 | 2 | C-2 | LOW | A capital letter is a register that appends; the status line after the name is not said | fixed after round 2 (measured: 14x) |
| F-43 | 2 | C-2 | LOW | The reference to "What Is One Character" sends to the chapter; the section is the node `Characters` | fixed after round 2 |
| F-44 | 2 | — | LOW | The record says that only the chapters carry `@node`; the manual has 29 nodes, nine of them sections | corrected by a line under "Measured before round 1" |
| F-45 | 2 | — | LOW | The section of round 1 is not in the form of the template (no line Head, Coach, Classes), and its measures are not rows of the table | fixed after round 2: the three lines are added and the measures are rows of the table |
| F-46 | 2 | — | LOW | The first decision of the spec names no number of the word | fixed after round 2 (word 13) |
| F-47 | 2 | — | LOW | "Out of this piece" holds three points on one line | fixed after round 2: one line by point |
| F-48 | 2 | C-3 | LOW | Any `@item` of a section names its first word as a key: a table that is not a table of keys could name a key of the piece | fixed after round 2: the fifth row, seen to refuse (the fourth mutation of `witness-reader-1.sh`) |
| F-49 | 2 | — | LOW | "772 lines added" was true at the commit of the fix of round 1 and not on the head of round 2 | corrected by a line under "Measured before round 1" |

## Measured before round 1

What was measured to write the spec, on the branch at its first commit (`main` `00075f52`). The
scripts are under `GRADE/470/` (not committed).

| What | By what | Observed |
|---|---|---|
| The bindings of the core, a key spelled ANYWHERE in the manual counts as named (the method of the lead, the lines of comment kept) | `bun GRADE/470/census.ts` → `census.md` | 371 calls in 166 files; the states `command` (3 keys), `insert` (13), `mx` (3), `normal` (274), `visual` (34); not spelled: 0, 9 (6 in every buffer, 3 in `tlisp-repl-mode`), 1 (`C-g`), 207 (151 in every buffer, 56 in one major mode only: `go`, `help`, `lisp`, `markdown`, `python`, `typescript`), 5 |
| The modes by the same method | the same | 38 major modes registered, 12 not named; 24 minor modes defined, 20 not named |
| The bindings of the core by the rule of the test (a key is named when it is an ITEM; the lines of comment removed) | `bun GRADE/470/piece1.ts` → `piece1.md` | 370 calls in 39 files; in every buffer: `normal` 214 keys, `insert` 7, `visual` 34, `command` 3; in one major mode only: `normal` 81, `insert` 6 (12 modes name a binding) |
| The keys in every buffer that are not an item, by the test with its three lists empty | `red-1.log` (2026-12-19) | 1 pass, 3 fail: row 2 names 184 keys (199 by state: 181, 6, 12, 0); row 3 names the 12 major modes; row 4 names the 20 minor modes |
| The same, with the lists of the test filled (`KEYS_NOT_LANDED`: the 91 keys that follow a leader; the two lists of the modes) | `red-2.log` (2026-12-19) | 3 pass, 1 fail: row 2 names the 93 keys of this piece |
| The spelling of texinfo for the characters of a key that cannot stand raw in a source file | `probe-quotes.texinfo`, built with `makeinfo --no-split` 7.3 (2026-12-19) | `@@`, `@{` and `@}` build to exactly `@`, `{` and `}` in the `.info`; `"`, `'` and `` ` `` raw on an item build to the same character, alone or between `@kbd{…}` |
| The test after its first reading: an item `@@`, `@{` or `@}` read back as the key; the manual unchanged | `red-3.log` (2026-12-19) | 3 pass, 1 fail: row 2 still names the same 93 keys (no item of the manual is spelled that way for a key of the four states) |
| The text of the piece in 13 new tables and the test of before: the 108 items written | `green-1.log` (2026-12-19) | 3 pass, 1 fail: row 2 names 27 keys: the 26 that hold a space (the reader cut the item at its first space, between the braces of `@kbd{…}` too) and `"` (the code spells it `\"`) |
| The test after its second reading (an item whole between braces; a key read with its backslash off) | `green-2.log` (2026-12-19) | 2 pass, 2 fail: row 2 passes; row 3 names `man` and `tlisp-repl-mode`: the text holds the two names as words, and `MODES_NOT_LANDED` still held them |
| The two names out of `MODES_NOT_LANDED`, and the item of the key `@` spelled `@@` | `green-3.log` (2026-12-19) | 4 pass, 0 fail |
| What the build of the text met: a first build refused | `make info` in `docs/tmax` (2026-12-19) | nine cross-references to sections refused ("nonexistent node": only the chapters of this manual carry `@node`) and `@kbd{@}` ("missing closing brace"); the one warning left was `@item @` ("@ should not occur at end of argument"). The nine references name the chapter and the section; `@kbd{@@}`; `@item @@`: the build is clean |
| `tmax.info` against a fresh build of `tmax.texinfo` | `GRADE/470/again-1/`, `cmp` (2026-12-19) | byte for byte the build (109,363 bytes); no warning of `makeinfo`; 108 item lines added, 476 lines, none removed, none holding `key-bind` or `defun` |
| The 108 items in the built `.info` | a read of `tmax.info` with the marks of `@kbd` shown (2026-12-19) | every key of the piece stands as its item, between the marks of `@kbd`, in the section of its state; the chapter has no new menu |
| Correction (round 1, F-27) of the two rows before | `git log --stat 00075f52..96be0058`, read by the grader of round 1 | the 109,363 bytes are the build at the commit of the text; the 476 lines are the lines ADDED AND NOT EMPTY of `tmax.texinfo` at that commit (the source diff holds 506 added lines there, 507 at the commit of the sentence of `#`); the `.info` at that last commit is 109,398 bytes. A comparison names from here the commit whose `.info` it compares |
| The four typechecks, the 28 test files whose text names the manual each alone | `GRADE/470/typecheck-*-s3a.log`, `GRADE/470/step3-s3a.table` (2026-12-19, 04:20 to 04:55) | the four exit 0; 28 files run, 28 green, 675 tests (the reference file took 1202 s beside the full suite of another tab) |
| The commits of the text, by subject (a rebase renames a sha) | `git log --oneline 00075f52..96be0058` | "the test reads the spelling of texinfo back"; "the test reads an item that is whole between braces, and a key that the code spells with a backslash"; "the chapter Key Bindings names … the 108 keys" (with `MODES_NOT_LANDED` without `man` and `tlisp-repl-mode`); "SPEC-470 and RECORD-470 — the measures of the text of piece 1"; "the item of # says what n and N do after it". The block files of `GRADE/470/` were the first draft that a script put into the manual; the manual is the source |
| Correction (round 2, F-44) of the row "What the build of the text met" | a count of the lines `@node` of `docs/tmax/tmax.texinfo` (`grep -c '^@node '`) | the manual has 29 nodes: its chapters and nine sections (Normal Mode, Insert Mode, Characters, Visual Mode, Command Mode, M-x Mode; Built-in Major Modes, Mode Detection, Minor Modes). The references refused were those to sections with no node. The node of "What Is One Character" is `Characters` |
| Round 1: `#`, `~`, `C-t`, `M-c`, `M-u`, `M-l`, `~` in the visual state | `GRADE/470/probe-r1.log` (2026-12-19) | the search of `#` goes around the buffer; the cursor stops after the character changed by `~`; `C-t` changes nothing in the first column of a line; `M-c`, `M-u`, `M-l` change the rest of the word from the cursor; a selection made backward on one line is left unchanged by `~` |
| Round 1: `.` and the register prefix | `probe-r1.log`, `probe-r1b.log` (2026-12-19) | text typed after `i`, `A` or `S` leaves nothing to repeat; `D` ignores the count; `2x` then `4.` deletes four; `cf` writes nothing to the register of a prefix |
| Round 1: `Up`, `Down`, the find, `a` of the visual state, `M-;`, `C-n`, the 27 keys of the fifth family | `probe-r1.log`, `probe-r1b.log`, `probe-r1c.log`, `probe-r1d.log` (2026-12-19) | the column is clamped to the length of the shorter line; `3vaw` takes three words and digits typed in visual mode are not a count; `M-;` without a comment syntax changes nothing; `C-n` inserts the spaces around the first word; the operators, the keys of the visual state and `q` of the command state as their items say |
| Round 2: `.` after `C-a` or `C-x`; a count before `X`, `^`, `Up`, `Left`, `%`, `'`, `` ` ``, `RET`, `@` | `GRADE/470/probe-r2.log`, `probe-r2b.log` (2026-12-19) | `C-a` then `.` changes nothing, and the change before is no longer repeated; the count stays after each of the keys that do not read it; `3@a` plays the macro three times |
| Round 2: `r`, `R`, the operator after `f`, `t`, `T`, the register in a capital letter, the paste with an empty register | `probe-r2.log` (2026-12-19) | `5r x` on `abc` gives `xxx`; `r` then `Escape` changes nothing; `r` then `Enter` splits the line; in `R` a character at the end of the line is appended; `dt b` leaves the `b` and `df b` does not; `"Ayy` appends; a paste with an empty register changes nothing |
| Correction (round 2, F-49) of "Measured after the fix" of the section of round 1 | `git diff --shortstat 7e69b439..250972ea -- docs/tmax/tmax.texinfo docs/tmax/tmax.info` | 772 was the diff at the commit of the fix of round 1. On the head graded in round 2 the branch adds 807 lines to `tmax.texinfo`, none removed, and 809 to `tmax.info`, where it removes 16 |
| The reader of the test after the fix of round 2 | `GRADE/470/witness-reader-1.sh` (2026-12-19) | four mutations refused: the item of `a` of the visual state removed (`visual a`); the item of `B` moved to the section of the command state (`normal B`, and `command B` by the fifth row); `@item @@` spelled raw (`normal @`); an item that is no key put in a table of the normal state (`normal zzz`) |
| After the fix of round 2 | `GRADE/470/green-9.log`, `again-3/`, `typecheck-test-4.log` (2026-12-19) | the five rows pass; `tmax.info` byte for byte its build (132,019 bytes); the build is clean; typecheck:test exits 0 |

A sentence that a round finds without a measure is measured in that round: its row joins this
table and names the round.

## Round 1 — 2026-12-19, 04:56 to 05:01, the verifier codex (`GRADE: 6/10`)

- **Head:** the commit graded, by subject (a rebase renames its sha): "the item of # says what n and N do after it", on
  `main` `00075f52`.
- **Coach:** none (the lighter loop: no coach after round 1).
- **Classes:** six. (1) Ten sentences the code contradicted. (2) The reader of the test, which lost the state of an
  item. (3) The name of the command, absent from the items (C-2). (4) The 27 keys that the reader of before named by an
  item of another section. (5) The other bindings and the cases with nothing to act on. (6) The record and the spec.
- The measures of this round are rows of the table under "Measured before round 1" (the rows that name round 1), added
  after round 2 (F-45); the table below stands as it was written.

**Tokens (bytes / 4):** the prompt 18,998 (75,995 bytes, 1,062 lines); the spec in it 3,130
(12,521 bytes, 163 lines); the verdict 10,188 (40,754 bytes, 412 lines); no coach after round 1
(the lighter loop).

**The verdict** (`GRADE/470/round-1/grade.md`): 30 findings (12 HIGH, 14 MEDIUM, 4 LOW); C-1 MET;
C-2 NOT MET; C-3 NOT MET (record); C-4 to C-7 MET (record). The points under Open Q-1 to Q-7
read "as built".

**What the verdict claims and what was measured** (`GRADE/470/probe-r1.log`, `probe-r1b.log`,
`probe-r1c.log`, `probe-r1d.log`: keys sent in a fresh editor by `createEditorFixture`, the text
and the cursor read; no assertion, the lines are read):

| What | Observed |
|---|---|
| `#` (1a to 1d) | the search goes around the buffer: on `cat` alone the cursor goes to its start; on the first `cat` of three lines it goes to the last |
| `~` in the normal state (2a to 2c) | the cursor stops after the last character changed, or on the last character of the line |
| `C-t` (3a to 3d) | nothing changes in the first column of a line; at the end of a line its last two characters change |
| `M-c`, `M-u`, `M-l` (4a to 4g) | the rest of the word from the cursor changes; on a space the next word of the line, whole; at the end of a line nothing; the cursor lands after the changed letters |
| `~` in the visual state (6a to 6i, 12k, 12l) | a selection made backward on one line changes nothing; a line-wise selection of one line changes its first character; the selection printed before the key gives the rule: from the column where the selection was begun to the column where it ended |
| `.` (8a to 8r, 11a to 11d) | text typed after `i`, `A` or `S` leaves nothing to repeat; `S` records nothing and `.` repeats the change before; `2x` then `4.` deletes four; `D` ignores the count; `s` repeats as a deletion; `cw` and `C` repeat with the insert mode open; `df` is not replayed |
| The register prefix (9a to 9g) | `"ayy` and `"bdd` write the register; `"cdw` too; `cf` writes nothing (the register becomes empty); `"ap` pastes from the register |
| `Up` and `Down` (10a to 10e) | the column is clamped to the length of the shorter line; nothing moves on the first or the last line |
| The find and the brackets (11k to 11r) | as the items say; the key typed after `f` and its character is not the target of the find (11o: `f c 2` stops on the first `c`) |
| `a` in the visual state (11s to 11w, 12a to 12e) | a count typed before `v` is passed (`3vaw`: three words); digits typed in visual mode are not a count; a class not known leaves the selection as it was |
| `M-;` without a comment syntax (12f, 12g) | no text changes; the visual mode stays |
| `C-n` (23a, 23b) | ` brave ` is inserted with its two spaces; the rest stays as the completion |

**What the reader of the test did not see, measured after the round** (`GRADE/470/census-sections.txt`):
with the rule of C-1 (an item in the section of the state of the key), 27 keys bound in every
buffer more are not an item on the manual of the first draft, by state: in the normal state `*`,
`+`, `C`, `R`, `RET`, `c`, `d`, `r`, `y`; in the visual state `$`, `0`, `G`, `P`, `V`, `b`, `c`,
`e`, `h`, `i`, `j`, `k`, `l`, `p`, `v`, `w`, `x`; in the command state `q` (26 distinct: `c` is
in two states). The reader of before named them by an item of another section (`@item d` of the
visual state named the normal `d`; `w`, `b`, `e`, `0`, `$`, `G` of the normal state named the
visual ones). On the manual of `main` by that rule (`census-sections-on-main.txt`): 135 keys of
the piece by state, 119 distinct.

**The fix, by class** (the lighter loop: no coach after round 1):

1. Ten sentences the code contradicted (F-2 to F-11): written again from the measures above.
2. The reader of the test (F-12, F-26): it tracks the section of the chapter "Key Bindings" and
   looks for the item of a key in the section of its state; an item between braces may be
   followed by its description and may hold `@}`; an at sign that spells no character names no
   key. Seen to refuse on three mutations (`witness-reader-1.sh`, `witness-reader-1.log` to
   `-3.log`): the item of `a` of the visual state removed (named `visual a`), the item of `B`
   moved to the section of the command state (named `normal B`), `@item @@` spelled raw (named
   `normal @`).
3. The name of the command in each item (F-13): the 135 items name it.
4. The 27 keys that the reader of before named by an item of another section: three in "Other
   Single Keys" (`*`, `+`, `RET`), two in "The Capital Letters" (`C`, `R`), four in a new table
   "The Operators and the Replace" (`c`, `d`, `r`, `y`), ten in a new table "Movement in Visual
   Mode", seven more in "Other Keys in Visual Mode", and `q` in the table of the command state.
5. The other bindings and the cases with nothing to act on (F-14 to F-25, F-30, F-31): one
   sentence by case, from the measures or from a reading of the function.
6. The record and the spec (F-27 to F-29): a line of correction under the measures; the commits
   as a row of the table; the census of the spec read by the rule of the sections.

**Measured after the fix:** the build of the manual is clean; `tmax.info` is byte for byte its
build (127,941 bytes; `GRADE/470/again-2/`); 772 lines added since `main`, none removed, none
holding `key-bind` or `defun`; 135 item lines added; the test of the row passes its four rows
(`green-6.log`); the typecheck of the test project exits 0 (`typecheck-test-3.log`); by the rule
of the sections every key bound in every buffer is an item of the section of its state, save the
91 of `KEYS_NOT_LANDED` (`census-sections.txt`).

**The commits of the fix, by subject:** "the fix of round 1 — the 135 items say the command they
run and what it does on this head; the reader of the test looks in the section of the state";
"SPEC-470 and RECORD-470 — the census by the rule of the sections, the findings of round 1".

## Round 2 — 2026-12-19, 05:38 to 05:48, the verifier glm-5.4[1m] (`GRADE: 7/10`)

- **Head:** the commit graded, by subject (a rebase renames its sha): "the item of r says what the key does in the
  modes info and help", on `main` `7e69b439`. **Grader:** glm-5.4[1m] (a change of grader: codex met its usage limit
  47 seconds into its run of this round, after a probe that answered OK, and gave no verdict
  (`GRADE/470/round-2/grade.log.codex-limit`); the step ran from its start with the other verifier, by the rule of the
  order). **The rebase before the round:** `main` moved from `00075f52` to `7e69b439` (the landing of #504); the nine
  commits of the branch were rebased without a conflict; the delta of `main` holds no line of `key-bind` and nothing
  under `docs/tmax`, so the census stands. Measured on the rebased head before the round: the four typechecks exit 0 and
  the fourteen files that read the manual directly are 14 green, 195 tests, each alone (`GRADE/470/step3-s3d.table`).
- **Verdict:** C-1 MET; C-2 NOT MET; C-3 MET (record); C-4 MET (record); C-5 MET (record); C-6 MET (record); C-7 MET
  (record). `GRADE: 7/10`. Eighteen findings: one HIGH, five MEDIUM, twelve LOW (F-32 to F-49). Q-1 to Q-8 read "as built".
- **Coach:** glm-5.4[1m], one line by finding (F-32 to F-49), the rows of the table above; the whole answer is
  `GRADE/470/round-2/COACH.md`. Its lines were read against the code before any was used. Three precisions were taken
  from it (the count of `r` cut at the end of the line; what stays after a paste with an empty register; the whole
  sentence of `j` and `k` in the normal state). Its line for F-48 proposes a list of the tables that are not tables of
  keys; the fix names instead the items of the manual of `main` that are no binding of the core, which the fifth row of
  the test reads as they are.
- **Classes:** four. (1) A sentence the code contradicts: `.` and `C-a`, `C-x` (F-32). (2) The other bindings and the
  cases left out: the modes `info`, `help`, `adw` and `tlisp-repl-mode`, `r` and `R`, the empty register, the operator
  after `t` and `T`, the messages of `RET`, a register in a capital letter (F-33 to F-38, F-40 to F-42). (3) The count
  that is not used and not cleared, in twelve items (F-39). (4) The reader of the test, the record and the spec
  (F-44 to F-49).
- **Fix:** the commit "the fix of round 2 — `.` cannot repeat C-a and C-x; a count not used is not cleared; the keys
  d, r, i, l, p, v, o in the modes info, help, adw and tlisp-repl; the cases of r and R; the fifth row of the test":
  thirty-seven pairs of the manual, each found once; the fifth row of the test (an item of a section of the four
  states names a key bound in that state, save twelve items of the manual of `main`: `dd`, `yy`, `dw`, `cw`, `gg`,
  `Backspace` in the insert and command states, four examples of a count and `SPC`, read from `@item SPC ;`); the
  reader seen to refuse a fourth mutation. `@kbd{@@}` was written `@kbd{@}` once more in the first draft of the fix: the
  build refused it and it was corrected before the commit. **Measured after the fix:** the five rows pass
  (`GRADE/470/green-9.log`); `tmax.info` byte for byte its build (132,019 bytes; `again-3/`); 828 lines added and not
  empty since `main` (863 with the empty ones), none removed, none holding `key-bind` or `defun`; typecheck:test
  exits 0.
- **Tokens (bytes / 4):** prompt 29,394 (117,578 bytes, 1,561 lines), spec 3,579 (14,316 bytes, 180 lines), verdict
  4,020 (16,081 bytes, 125 lines), coach 3,401 (13,604 bytes, 35 lines; its prompt 2,075).
