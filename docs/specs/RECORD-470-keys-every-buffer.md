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

A sentence that a round finds without a measure is measured in that round: its row joins this
table and names the round.

## The commits of the text (by subject: a rebase renames a sha)

1. "the test reads the spelling of texinfo back": `fromTexinfo` in the test.
2. "the test reads an item that is whole between braces, and a key that the code spells with a
   backslash": two limits of the reader, met when the text was written (`green-1.log`).
3. "the chapter Key Bindings names … the 108 keys": `docs/tmax/tmax.texinfo`, `tmax.info`, and
   `MODES_NOT_LANDED` without `man` and `tlisp-repl-mode` (`green-2.log`).

The block files of `GRADE/470/` (`block-*.texinfo`) were the first draft that a script put into
the manual; the manual holds the nine references and the two spellings corrected after the first
build. The manual is the source.
