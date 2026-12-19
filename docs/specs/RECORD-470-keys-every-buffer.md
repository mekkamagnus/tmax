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
| F-50 | 3 | C-2 | HIGH | The item `@` says that with a count typed before it the macro is played that many times; the key does not read the count | fixed after round 3 (measured: `probe-r3-16.log`, `probe-r3-23.log`: on this head `@a` plays the macro twice, and the keys of the second play read the count) |
| F-51 | 3 | C-2 | HIGH | The item `q` of the command state says "Quit the editor": in the command state a key of text is put on the command line before any binding is asked, so `q` types a `q` | fixed after round 3 (measured: `probe-r3-17.log`, 17a to 17c) |
| F-52 | 3 | C-2 | MEDIUM | `RET` says "In any other buffer nothing happens": `Enter` is bound in five major modes | fixed after round 3 (measured: `probe-r3-18.log`, `probe-r3-24.log`, `probe-r3-25.log`; the item says also that no press reaches the binding) |
| F-53 | 3 | C-2 | MEDIUM | The item `q` of the command state does not say what `q` does in the normal state | fixed after round 3 (measured: `probe-r3-17.log`, `probe-r3-29.log`: six major modes bind the key, not seven) |
| F-54 | 3 | C-2 | LOW | `"`: after `cf` the named register receives the text the unnamed register held before | fixed after round 3 (measured: `probe-r3-19.log`) |
| F-55 | 3 | C-2 | LOW | 37 items say no word of a count that stays | fixed after round 3 as the whole class: 76 items say what becomes of a count (43 of the normal state, 27 of the visual state, 6 of the insert state; measured: `probe-r3-20.log` to `probe-r3-22.log`, `probe-r3-28.log`) |
| F-56 | 3 | C-2 | LOW | `i` of the visual state says "inside the cursor" | fixed after round 3 |
| F-57 | 3 | — | LOW | Q-8 of the spec names 22 of the 27 keys | fixed in the commit of the spec after round 3 |
| F-58 | 3 | — | LOW | The third decision of the spec gives no kind of place | fixed in the commit of the spec after round 3 (a dialog of the lead) |
| F-59 | 3 | — | LOW | Five points stand on one line under "Seen in round 2" | fixed in the commit of the spec after round 3 |
| F-60 | 3 | — | LOW | A row of the record says "`3@a` plays the macro three times" | corrected by a line under "Measured before round 1" |
| F-61 | 3 | C-3 | LOW | By the reading of the verdict `@item @` names the key `@`; the log of the third mutation says row 2 refuses it | no change: measured (`witness-reader-3.log`, made again after round 3): the reader gives no key to `@item @`; the reading of the verdict was the wrong one |
| F-62 | 3 | C-3 | LOW | The reader reads no word of a description: an item that names another command, or that stands twice in one section, passes the five rows | fixed after round 3 in part: the sixth row refuses both (`witness-reader-2.sh`, mutations 5 and 6); what an item says of the effect or of a count is read by a reader, not by the test |
| F-63 | 4 | C-2 | MEDIUM | `d`, `r`, `s` and `t` say no word of the count in a buffer of the major mode that binds the key, where the count is discarded | fixed after round 4 (measured: `probe-r3-30.log`, 30c) |
| F-64 | 4 | C-2 | LOW | `r`: "the characters left on the line after the cursor"; the count is cut from the cursor, the character under it counted | fixed after round 4 (measured: `probe-r3-30.log`, 30e, 30f) |
| F-65 | 4 | C-2 | LOW | `C-w +`, `C-w -`, `C-w <` and `C-w >`: "nothing changes" where, with one window, the primitive writes the size stored for the window | fixed after round 4 (a reading of `src/editor/api/window-ops.ts`; the fixture gave no way to read the size of a window) |
| F-66 | 4 | C-2 | LOW | `RET`: "in every buffer" is wider than the code (five modes bind the Enter key) | fixed after round 4 |
| F-67 | 4 | C-2 | LOW | `h` and `l` of the visual state say no word of the count the normal key takes | fixed after round 4 (measured: `probe-r3-30.log`, 30a, 30b) |
| F-68 | 4 | — | LOW | The point of `q` under "Out of this piece" of the spec still says, in the present, that the item says "Quit the editor" | fixed in the commit of the spec after round 4 |
| F-69 | 4 | — | LOW | Q-3 of the spec says "18 keys, each distinct"; the census gives 36 by state (6, 29 and 1) | fixed in the commit of the spec after round 4 |
| F-70 | 4 | — | LOW | The row "After the fix of round 3" names no head: its logs were made on a tree whose fix was not committed | corrected by a line under "Measured before round 1" |
| F-71 | 4 | — | LOW | The same row says "08:52 to 08:54"; the logs are of 08:49 to 08:54 | corrected by a line under "Measured before round 1" |
| F-72 | 4 | C-5 | LOW | Two sets of reader files are named and no line tells them apart | fixed after round 4: a paragraph under the table of the measures names the two sets and the third |
| F-73 | 4 | — | LOW | The line of tokens of round 3 ends with a sentence where the rule asks `coach 0` | corrected by a line in the section of round 3 |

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
| Round 3: `@` and a count typed before it | `GRADE/470/probe-r3-16.log`, `probe-r3-23.log` (2026-12-19) | `@a` with the macro `x` deletes two characters, and with the macro `j` goes down two lines: the macro is played twice; `3@a` deletes four, `2@a` with the macro `j` goes to line 3, and `2@a` with the macro `j` `k` leaves the cursor one line lower: the keys of the second play read the count, and the first that reads it clears it; `(macro-execute "a" 3)` by hand deletes four; with no macro in the register the count stays (`3@a` then `x` deletes three) |
| Round 3: `q` | `probe-r3-17.log`, `probe-r3-29.log` (2026-12-19) | in the command state `q` goes on the command line, and `:`, `q`, `Enter` throws the signal of the quit; in the normal state the status line says `record @register`, then `recording @a`; `q` again ends the recording (`Macros saved to ~/.config/tmax/macros.tlisp`); `Escape` and `C-g` do not end a recording; `q` then `Escape` or `C-g` quits; `q` then a key that is no register cancels; in a buffer of the mode `help`, `help-source`, `info`, `man` or `tlisp-repl-mode` the key leaves the page (the mode `adw` is not registered in a fresh editor: its binding was read in the code) |
| Round 3: `RET` against a press | `probe-r3-18.log`, `probe-r3-24.log`, `probe-r3-25.log`, `probe-r3-28.log` (2026-12-19) | `Enter`, `RET` and CR say `Unbound key: Enter` or `Unbound key: RET` in a plain buffer and in a buffer `*Occur*` made by `(occur "a")`: the binding is reached by no press, and a count typed before it stays; a real press in `help`, `helpgrep`, `info` and `man` runs the command of the mode, and a count typed before it is discarded; `(key-binding-resolve "Enter")` and `("RET")` answer nil |
| Round 3: the named register after a change up to a found character | `probe-r3-19.log` (2026-12-19) | after `yy`, `"bcfa` puts in the register `b` the line that `yy` had put in the unnamed register; in a fresh editor the register becomes the empty string; `"dfa` (a deletion) writes the text deleted |
| Round 3: a count typed before every key of the piece that said no word of it | `probe-r3-20.log`, `probe-r3-21.log`, `probe-r3-22.log`, `probe-r3-28.log` (2026-12-19) | 43 keys of the normal state do not read the count and leave it (`gt`, `gT`, `K`, `N`, `C-i`, `C-o`, `C-t`, `M-:`, `M-;`, `M-c`, `M-l`, `M-u`, `M-y`, `#`, `*`, `{`, `}`, `C-c '`, the nine of `C-h` and the sixteen of `C-w`): `3`, the key, then `x` deletes three; in a buffer of a major mode that binds the key (`m`, `t`, `l`, `s`, `{`, `}`) the count is discarded; in the visual state the count stays through 26 keys measured and through `P` (the binding of `p`), and `G` and the text objects `a` and `i` read it; in insert mode a digit inserts the digit |
| Round 3: every key of the piece against a press in a fresh editor | `probe-r3-27.log` (`probe-r3c.test.ts`; the name the key handler gives, #448) (2026-12-19) | 135 keys read; 128 are reached by a press; `gt` and `gT` have no name the handler gives; `C-h a`, `C-h e`, `C-h s`, `C-h t` and `RET` have a name but no row in a fresh editor; `q` of the command state has a row and is typed on the command line before the bindings are asked |
| Round 3: the four keys of `C-h` and their modules | `probe-r3-25.log`, `probe-r3-26.log` (2026-12-19) | without their module the keys say `Unbound key: C-h …`; no file under `src` requires `editor/commands/observability` or `editor/commands/messages`; after `(require-module …)` each key shows its buffer |
| Correction (round 3, F-60) of the row "Round 2: `.` after `C-a` or `C-x`; …" | `GRADE/470/probe-r2b.log`, read again; `probe-r3-23.log` | the text after `3@a` was `ef`: FOUR characters, not three. The macro is played twice, and the keys of the second play read the count |
| The reader on `@item @` spelled raw (F-61) | `GRADE/470/witness-reader-3.log`, made again after the fix of round 3 | row 2 refuses it and names `normal @`: the reader gives no key to an item whose at sign spells no character. The reading of the verdict was the wrong one; the reader is not changed |
| After the fix of round 3 | `GRADE/470/green-12.log`, `witness-reader-1.log` to `-6.log`, `again-4/`, `typecheck-*-s3f.log`, `step3-s3f.table` (2026-12-19, 08:52 to 08:54) | the six rows pass; six mutations of the manual refused (1: rows 2 and 6, `visual a`; 2: rows 2, 5 and 6, `normal B`; 3: rows 2 and 6, `normal @`; 4: row 5, `normal zzz`; 5 and 6: row 6, `normal B`); `tmax.info` byte for byte its build (145,657 bytes); the build has no warning; 1,071 lines added and not empty since `main` `7e69b439` (1,106 with the empty ones), 32 removed, none holding `key-bind` or `defun`; 135 item lines added; the four typechecks exit 0; the fourteen files that read the manual directly, each alone, 14 green, 197 tests |
| Round 4: `h` and `l` of the normal state; `d`, `r`, `s`, `t` in a buffer of a major mode; `r` and its count | `GRADE/470/probe-r3-30.log` (2026-12-19) | `3h` goes three columns to the left and `3l` three to the right; `3` then `d` in `info`, `r` in `info` or `help`, `s` in `help` or `man`, `t` in `info`: the key runs the command of the mode and a count typed before it is discarded; `5r x` on `abc` gives `xxx`, and `4r x` on `abcdef` from the third column gives `abxxxx`: the count is cut from the cursor; with one window the fixture gave no way to read the size of a window (the sentence of `C-w` is a reading of `window-ops.ts`) |
| Correction (round 4, F-70) of the row "After the fix of round 3" | the first line of `green-12.log`, `witness-reader-1.log` to `-6.log`; `git diff` of the manual and the test between the commit of the fix and the head graded in round 4 (empty) | that row names no head. Its logs were made on the working tree that HELD the fix, before its commit: their first line says `head 95b02d9e`, the commit before the fix. On the committed fix (the commit "the fix of round 3 — …", `475c0d44` before the rebase of the landing) the file ran alone (`step3-s3f.table`), and its manual and its test are those of the head graded in round 4; the mutations are made again on the head that lands (the mutation run of the end) |
| Correction (round 4, F-71) of the time in the same row | the stamp of the first line of the logs (UTC), read again | the logs are of 08:49:58 to 08:50:39 (the six rows, the six mutations, `again-4/`) and of 08:52:05 to 08:54:19 (the four typechecks and the fourteen files): 08:49 to 08:54 |
| After the fix of round 4 | `GRADE/470/green-13.log`, `again-4/`, `typecheck-*-s3h.log`, `step3-s3h.table` (2026-12-19, 09:16 to 09:19) | the six rows pass; `tmax.info` byte for byte its build (146,556 bytes); the build has no warning; 1,084 lines added and not empty since `main` `7e69b439` (1,119 with the empty ones), 32 removed, none holding `key-bind` or `defun`; 135 item lines added; the four typechecks exit 0; the fourteen files that read the manual directly, each alone, 14 green, 197 tests. These logs were made on the working tree that held the fix, before its commit (their first line names the commit before); the commit of the fix changed only the manual and its `.info` |

**The sets of files that read a manual**, named under C-5 (round 4, F-72). Three lists are under `GRADE/470/` (not committed), and
their names are the list. The set of 28 (`readers-1.list`), run before round 1: the test files whose text names the manual, the T-Lisp
reference, helpgrep, the folder of the docs or the reader of Info; 23 of the 28 name `tmax.texinfo`, `tmax.info`, `tlisp.texinfo`,
`tlisp.info` or `docs/tmax` in their own text, and the other five read one of them through a helper or a fixture (counted on the head of
the fix of round 4). The set of 14 (`readers-2.list`), run after each fix: the files that read `docs/tmax` itself; ten name it in their own
text. The set of the landing (`readers-union.list`, 82 files): the 28 and the 81 files that the landing of #473 ran
(`GRADE/473/word28-to-run-6.list`; 27 are in both). One of the 82 is red with the same count on `main` and on the branch:
`test/unit/helpful-rich-help.test.ts` (9 of 10; the row `help-source-location is nil for a TS primitive`), in the tables of #473 on both
trees and in `step3-s3g.table` (the run of the 82 on the head of round 4, stopped by the tab at the 63rd file when the fix of round 4
began: the manual is not edited while a run of the readers goes on).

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

## Round 3 — 2026-12-19, 07:58 to 08:10, the verifier glm-5.4[1m] (`GRADE: 7/10`)

- **Head:** the commit graded, by subject (a rebase renames its sha): "SPEC-470 and RECORD-470 — the findings of round 2 and its coach, the
  section of round 2, the form of the template …", on `main` `7e69b439`. **Grader:** glm-5.4[1m] (`GRADE/470/round-3/FORCE-GLM`: codex is
  at its usage limit until 24 December). A first run, begun at 06:13, was refused by the limit of GLM (a 429) and gave no verdict
  (`grade.log.glm-limit`); the round ran again from its start at 07:58:27 with the same prompt.
- **Verdict:** C-1 MET; C-2 NOT MET; C-3 to C-7 MET (record). `GRADE: 7/10`. Thirteen findings: two HIGH, two MEDIUM, nine LOW (F-50 to
  F-62). Q-1 to Q-8 read "as built".
- **Coach:** none (the last round of the lighter loop).
- **The cap, and the decision:** three rounds gave 6, 7 and 7. The interim decision of the lead of 08:27 (the user rests; the user is told;
  a different answer of the user is a change written in the order): ONE ROUND MORE, an exception for this piece alone, on the fix of the
  thirteen findings, the two HIGH first; at 8 or 9 the piece LANDS (word 23); below 8 the piece stops, with no new question, and the tab
  goes to piece 2.
- **Classes:** six. (1) A sentence the code contradicts: `@` and a count, `q` of the command state (F-50, F-51). (2) A binding of the
  census that NO PRESS reaches on this head, found while the first class was measured: `q` of the command state, `RET`, `gt`, `gT`,
  `C-h a`, `C-h e`, `C-h s`, `C-h t`: eight items. (3) The other bindings and the cases left out: `RET` in five modes, `q` in six, the
  register after `cf` (F-52 to F-54). (4) No item silent on a count, the WHOLE class: 76 items (F-55). (5) The reader of the test: a
  sixth row (F-62, in part) and `@item @` measured, no change (F-61). (6) A word that reads wrong, and the spec and the record
  (F-56 to F-60).
- **What the verdict claims and what was measured** (the rows that name round 3 in the table of the measures): every claim that speaks
  of a behaviour was measured in a fresh editor BEFORE a word was changed (`GRADE/470/probe-r3-*.log`, groups 16 to 29 of
  `probe-r3.test.ts`; `probe-r3-27.log`). The verdict was right on the two HIGH and wrong on one number: `3@a` deletes four
  characters, not three (the measure of round 2, read again, said four: F-60).
- **Found while measuring, not in the verdict:**
  1. Of the 135 keys of the piece, 128 are reached by a press in a fresh editor. Seven are not: `gt` and `gT` (no name the key
     handler gives: two keys spelled as one); `C-h a`, `C-h e`, `C-h s`, `C-h t` (their two modules are loaded by nothing when an
     editor starts); `RET` (the binding is spelled `RET`, the press is named `Enter`: the Enter key says `Unbound key: Enter` in every
     buffer, `*Occur*` included). The eighth item, `q` of the command state, is typed on the command line before its binding is asked.
     The eight items say so. The class is under "Out of this piece" of the spec, for the lead.
  2. A count typed before a key that a major mode also binds is discarded in a buffer of that mode (`normal-handler.ts`).
  3. The 32 items of the tables of today that are keys named no command; the sixth row named them, and each names its command now.
     The item `q` of the normal state said "Quit the editor" where `q` records a macro: it is written again from the measures.
- **Fix:** the commit "the fix of round 3 — the eight items that said a key does what no press does; a count is said in every item of
  the piece; the sixth row of the test" (`GRADE/470/fix-round-3-1.ts`, `-2.ts`, `-3.ts`: every anchor found once). `@samp{record
  @register}` was refused by the build (an at sign before a letter is a command of texinfo): `@@register`. `help-source` and
  `helpgrep` are named by the new text and leave `MODES_NOT_LANDED` (eight names left).
- **Measured after the fix:** the six rows pass (`green-12.log`); six mutations of the manual refused (the four of before and two for
  the sixth row); `tmax.info` byte for byte its build (145,657 bytes); 1,071 lines added and not empty since `main` `7e69b439`, none
  holding `key-bind` or `defun`; the four typechecks exit 0; the fourteen files that read the manual directly, each alone through
  `run-bounded.ts`, 14 green, 197 tests (`step3-s3f.table`). The rule of the machine changed meanwhile (RFC-060, `rules/machine.md` on
  `main` `77012482`): every test command goes through `scripts/run-bounded.ts`, and a list of more than twenty files through
  `scripts/heavy-run.ts take`.
- **Tokens (bytes / 4):** prompt 31,527 (126,108 bytes, 1,614 lines), spec 3,721 (14,886 bytes, 184 lines), verdict 3,221 (12,887 bytes,
  85 lines); no coach (the last round of the lighter loop).
- **Correction (round 4, F-73) of the line of tokens above**, which ends with a sentence where the rule asks a number:
  prompt 31,527, spec 3,721, verdict 3,221, coach 0.

## Round 4 — 2026-12-19, 09:00 to 09:12, the verifier glm-5.4[1m] (`GRADE: 8/10`)

- **Head:** the commit graded, by subject (a rebase renames its sha): "SPEC-470 and RECORD-470 — the findings of round 3 (F-50 to F-62), the
  section of round 3 …", on `main` `7e69b439`. **Grader:** glm-5.4[1m] (`GRADE/470/round-4/FORCE-GLM`: codex is at its usage limit
  until 24 December; the first line of `grade.log` quotes the reason with the time 09:02 where the clock read 09:00:39, a slip of the
  tab). A FOURTH round, by the interim decision of the lead of 08:27, an exception for this piece alone.
- **Verdict:** C-1 MET; C-2 MET; C-3 to C-7 MET (record). `GRADE: 8/10`. Eleven findings: no HIGH, one MEDIUM, ten LOW (F-63 to F-73).
  Q-1 to Q-8 read "as built". "No sentence contradicts the code."
- **Coach:** none.
- **The decision:** at 8 the piece LANDS (word 23 of the order; the interim decision of the lead): the findings are fixed with no new
  round; the note of the landing says that four rounds gave 6, 7, 7 and 8, and what this round named.
- **Classes:** four. (1) The count in a buffer of a major mode, told in four items more (F-63). (2) A word wider or narrower than the
  code: the count cut of `r`, the resize with one window, the Enter key in the five modes, the count of `h` and `l` (F-64 to F-67).
  (3) The spec: two points (F-68, F-69). (4) The record: a head not named, a time, two sets of files, a line of tokens (F-70 to F-73).
- **What the verdict claims and what was measured** (`GRADE/470/probe-r3-30.log`, before a word was changed): `3h`, `3l`, `3` then
  `d`, `r`, `s`, `t` in the mode that binds the key, `5r x`, `4r x`. The sentence on `C-w` is a reading of
  `src/editor/api/window-ops.ts`. The four points of the record were read in the logs: true.
- **Fix:** the commit "the fix of round 4 (the piece lands at 8) …" (`GRADE/470/fix-round-4-1.ts`: seven replacements and four
  sentences, every anchor found once). Also, from "true but hard to use" of the verdict: the status line of `@` (`play @@register`;
  measured in `probe-r3-23.log`).
- **Measured after the fix:** the six rows pass (`green-13.log`); `tmax.info` byte for byte its build (146,556 bytes); the build has
  no warning; 1,084 lines added and not empty since `main` `7e69b439`, none holding `key-bind` or `defun`; the four typechecks exit 0;
  the fourteen files that read the manual directly, each alone through `run-bounded.ts`, 14 green, 197 tests (`step3-s3h.table`).
  The run of the 82 files on the head of this round (`step3-s3g.table`) was stopped at the 63rd file when this fix began; it is made
  again on the head that lands.
- **Tokens (bytes / 4):** prompt 38,481 (153,924 bytes, 1,889 lines), spec 4,152 (16,610 bytes, 202 lines), verdict 3,262 (13,050 bytes,
  105 lines), coach 0.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec (C-3, C-4, C-5, C-6, C-7) are judged from these lines. The piece is at **8 at round 4** (glm-5.4[1m]; round 1 by codex gave 6, rounds 2 and 3 by glm-5.4[1m] gave 7 and 7).

**The rule of this landing: word 23 of the order and the interim decision of the lead (2026-12-19 at 08:27).** A documentation row at 8 lands at 8, with a note. The lighter loop gives three rounds; the lead gave this piece a fourth, an exception for this piece alone ("at 8 or 9 it LANDS; below 8 the piece STOPS"). The full unit suite and the sweep run once before the landing, as for every landing: since RFC-060 (on `main` `77012482`) through `scripts/heavy-run.ts take`, with no line of the lead (the load of the machine is no signal).

**The head that lands.** `d8106c64`, the branch `docs-470` on `main` `77012482` (15 commits). The branch was rebased twice on 2026-12-19: at 05:32 onto `main` `7e69b439` (before round 2) and at 09:21 onto `77012482` (before the runs of the end); no conflict either time. The delta between the two (`git diff --stat 7e69b439 77012482`: 13 files changed, 4622 insertions(+), 403 deletions(-)) holds no line of `key-bind`, nothing under `docs/tmax` and nothing under `src`: the scripts and the rule of RFC-060, three test files, three files under `adws/engine`, the RFC and its index, the spec and the record of #533. Every run below was made on `d8106c64`, save three runs alone (the files `server-test-exit-regression`, `server-observability` and `server-memory-pressure`, the tag `s3m`), made on `4022e440` (a commit that changes `docs/specs/` only: `git diff --stat d8106c64 4022e440`, read from git): the first line of each log of the wrapper, and the third line of each log of the chains that is not a line of waiting, names the head of its run; the four typechecks are named by the log of the first chain, which names the head before it starts them on a clean tree (`end-chain-1.launcher.log`, its second and third lines).

- **C-6, the typechecks:** `09:22:10` to `09:23:06`: `typecheck:src` exit 0, 0 line of error (`typecheck-src-s3i.log`); `typecheck:test` exit 0, 0 line of error (`typecheck-test-s3i.log`); `typecheck:tmax-use` exit 0, 0 line of error (`typecheck-tmax-use-s3i.log`); `typecheck:bench` exit 0, 0 line of error (`typecheck-bench-s3i.log`).
- **C-4, the `.info`:** `docs/tmax/tmax.info` (146556 bytes) is byte for byte the build of its source by the recipe of `docs/tmax/Makefile` (`makeinfo --no-split`), made outside the tree (`GRADE/470/again-5/`): `cmp` exits 0, and the build wrote nothing (`again-5/build.log`, 0 bytes; `end-chain-1.launcher.log`). The branch adds 1084 lines and not empty to `tmax.texinfo` since `main` (1 file changed, 1119 insertions(+), 32 deletions(-)), 135 of them lines of an item, and no line holding `key-bind` or `defun`.
- **C-3, the fence (the mutation run):** two runs were made in the end, e1 in the first chain and e2 in the second; e2 is the run of the record. `GRADE/470/mutations-e2.log` on `d8106c64`: W0 SEEN  (6 pass, 0 fail)  no change: the six rows pass; EVERY MUTATION WAS KILLED, 8 of 8, each named as expected (the witness with no change: (6 pass, 0 fail)). The keys the test names, by mutation: (none) ; normal gT, normal gT: 0 items ; visual a, visual a: 0 items ; normal gT, normal gTT, normal gT: 0 items ; normal @, normal @: 0 items ; normal C-w +, normal C-w, normal C-w +: 0 items ; normal B, visual B: 2 items, normal B: 0 items ; normal SPC g ; normal zzz. The script writes the manual back after each mutation, and after the last it compares the bytes with those of the start and reads `git status` (`mutations-e2.log`, its last line but one). The test is RED BEFORE THE TEXT (the first half of C-3): with the lists of the piece empty, 1 pass, 3 fail (`GRADE/470/red-1.log`: row 2 names the keys, rows 3 and 4 the modes); with the lists filled and before the text, 3 pass, 1 fail, row 2 naming the 93 keys of the first draft (`red-2.log`); the test was committed before the text (the rows under "Measured before round 1" of this record). A first run of the end, `mutations-e1.log`, killed its eight mutations too (8 lines `KILLED`; the line of the log of the first chain says nine: its count takes the last line of the file too) and ended "NOT EVERY MUTATION WAS KILLED OR NAMED: 8 of 8 killed, 1 named otherwise": its script read the names in the lines that begin with a plus, and the seventh mutation is named with a MINUS (the key of `KEYS_NOT_LANDED` that gained its item leaves the list of those without one). The reading of the script was corrected and the run made again, in the second chain: e2 is the run of the record.
- **C-5, the tests that read a manual, each alone:** 82 files (`GRADE/470/readers-union.list`: the 28 of the piece and the 81 of #473, 27 in common), one after the other, through `scripts/run-bounded.ts`, from 09:23:06 to 09:47:43 (the column named `began` of the table holds the hour at which each file ENDED; the start is that of the log of the chain; `step3-s3i.table`; the typechecks of the same label): 80 green, 1689 tests. Not green: (1) `test/unit/helpful-rich-help.test.ts`, 9 of 10, the row "help-source-location is nil for a TS primitive (no .tlisp source)": it is red on `main` too: in the whole suite of `main` `00075f52` kept by the lead (`full-suite-main.log`, its 28 rows) and in the suite of the tree of `cb47fad5` (that of #533) and alone on `main` at `446a6fd7` and `200263b4` (the tables of #473 on both trees); the file has no commit since `3eae59da (2026-08-23)` (its last); the piece changes no file of `src` and no test but its own. (2) `test/unit/tlisp-reference-469.test.ts`: ended BY THE LIMIT of the runner for one file (four minutes; `run-bounded: receipt: limit 4m (one file); the leader ran 4m; ended BY THE LIMIT; exit 124`) under a load of 70.28 (the column of load of its row). It is the file the lessons of this piece call slow (about a minute alone; twenty minutes beside a loaded machine). It was run again on the same head with a limit of thirty minutes: Ran 30 tests across 1 file. [357.24s], 30 pass, 0 fail, exit 0 (`alone-unit_tlisp-reference-469-s3j.log`). No run of the file alone on the tree of `main` was made (the tab has no worktree of `main`); in the whole suites no row of the file is red, neither on the head nor on the tree of `cb47fad5` (0 row of the file red in the two logs).
- **C-7, the checks of the landing:** the full unit suite ONCE and the sweep ONCE, on `d8106c64`, through `scripts/heavy-run.ts take` and `scripts/run-bounded.ts` (`end-chain-2.sh`), each with three short private folders by literal names (the rows of #504 refuse a long socket path). **The full unit suite** (09:47:52 to 10:16:55; a limit of 50 minutes where the rule gives 40, because the suites before took 1769 s and 1813 s): 9139 pass, 10 skip, 1 todo, 27 fail; Ran 9177 tests across 465 files. [1742.59s]; exit 1; limit 50m (a suite); the leader ran 29m3s; ended by itself; exit 1; the command: /Users/mekael/.bun/bin/bun run test:unit. **The comparison by name** (`compare-533.txt` is this comparison, on the rule of the comparison of #504; `compare-summary.md`, made by `GRADE/470/compare-end.ts`, is the second, told after), against the EXACT baseline of the code of `main`: the full unit suite that the tab of #533 ran at 07:59:38 on `cb47fad5` (`tmax.wt-533/GRADE/533/evidence/suite-short.log`: 2 commits before `77012482`, which change `docs/specs/` only; with a temp folder of 55 bytes): 9139 pass, 10 skip, 1 todo, 21 fail; Ran 9171 tests across 464 files. [1412.93s]. ROWS RED ON THE HEAD ALONE (7), in 5 files that the branch does not change (`git diff --stat origin/main d8106c64 -- src test tmax-use bin scripts` names the test of the piece alone): `test/unit/daemon-call-guard-live.test.ts` (Ran 25 tests across 1 file.: 25 pass, 0 fail; Ran 25 tests across 1 file.: 25 pass, 0 fail, in both environments); `test/unit/server-memory-pressure.test.ts` (Ran 3 tests across 1 file.: 3 pass, 0 fail); `test/unit/server-observability.test.ts` (Ran 6 tests across 1 file.: 5 pass, 1 todo, 0 fail); `test/unit/server-test-exit-regression.test.ts` (Ran 2 tests across 1 file.: 2 pass, 0 fail); `test/unit/socket-holders.test.ts` (Ran 26 tests across 1 file.: 26 pass, 0 fail; Ran 26 tests across 1 file.: 26 pass, 0 fail, in both environments). They were red in the whole suite only: the first chain ended at 09:47:43 and the suite began at 09:47:52; the log of the suite holds no line of load, and the column of load of the table of the first chain gives 10.60 to 186.10 over its files (39.27 at its last file), other heavy runs of other tabs going on at the same time. The rows red on that tree alone (1): #497 — the real client: the keys of a row give Neovim's first visible column, cursor colum…. The reruns alone (one file each) were made after the chains or beside the sweep of this tab, none under the lock: the second run of the slow file began at 10:24:42; by file, in the first environment: daemon-call-guard-live at 10:18:45; server-memory-pressure at 10:56:29; server-observability at 10:56:25; server-test-exit-regression at 10:54:49; socket-holders at 10:18:33; the runs of the second environment (the tag `s3l`) hold no hour in their first line. The lock was read twice only, at about 10:25 and about 10:30 (`lock-status-end.txt`): at 10:25 it named the walk of the mutants of #533. A second comparison, against the suite of `main` `00075f52` (the `main` before #504 landed) kept by the lead (`tmax-lead-captures/grading-scripts-of-wt-504-2026-12-19/GRADE/504/end/full-suite-main.log`: 8987 pass, 28 fail; its commit is named by `chain.launcher.log` beside it: the tree of main at `00075f52`): 5 of its rows are red on that `main` alone (`failures-main-only.txt`); every row of the head is among its 28 or among the 7 named above. **The sweep** (to 10:24:20, a limit of 40 minutes): 62 passed, 2 failed (444.38s); exit 1; the playbooks red: eval-27-eval-last-sexp-buffer.yaml and eval-47-tabs-viewport-misc.yaml — the two that the sweep of #473 had too (62 passed, 2 failed (458.32s), `GRADE/473/sweep-end5.log`) and that the sweep of `main` `00075f52` kept by the lead had (61 passed, 3 failed (411.62s), `tmax-lead-captures/grading-scripts-of-wt-504-2026-12-19/GRADE/504/end/sweep-main.log`). **The lock of the machine did not hold these runs alone** (`GRADE/470/lock-status-end.txt`): after the chains the lock named a holder taken at 09:37:19 (the walk of the mutants of #533) and then one taken at 09:44:50 (GUARD2 506), both inside the hours of the two chains (09:21:59 to 10:24:20). Told to the lead; its cause is not known to the tab; the column of load of the table of the first chain gives 10.60 to 186.10, and the log of the suite holds no line of load.
- **The read of the five, once:** (`GRADE/470/read-round-5/grade.md`, by glm-5.4[1m], a separate read-only session): C-3 PASS; C-4 PASS; C-5 PASS; C-6 PASS; C-7 PASS; EVIDENCE: PASS. The reads before this one (1 to 4) gave the five criteria PASS and twenty-seven findings, all true: eight, five, six and eight. The maker of this Evidence was corrected after each, and the Evidence read again. After this read two words of the Evidence were corrected (the line of each log of the chains that names the head; the commit of the suite kept by the lead, named by its `chain.launcher.log`); its three other findings are comments of scripts under `GRADE/`, which is not committed, and the label of the sixth mutation in the log of the mutation run (the mutation is killed all the same). This read is the one of the record.

- **The note of the landing:** at 8 at round 4 by glm-5.4[1m], by word 23 and the interim decision of the lead. Four rounds gave 6, 7, 7 and 8. Round 4 named no HIGH ("no sentence contradicts the code"), one MEDIUM (the count in a buffer of a major mode, not told in four items) and ten LOW; they were fixed after the grade and not graded again. Round 3 named two HIGH and a class the tab found while measuring: eight bindings of the census that no press reaches on this head (`q` of the command state, `RET`, `gt`, `gT`, `C-h a`, `C-h e`, `C-h s`, `C-h t`); the items say so, and the points are under "Out of this piece" of the spec for the lead. The points under Open (Q-1 to Q-8) are built on their recommended options and wait for the user.
