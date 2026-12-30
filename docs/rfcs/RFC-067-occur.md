# RFC-067: occur as a whole — the full power of the occur of Emacs, on the row engine

**Status:** PROPOSED on 2026-12-29 at about 13:45. Written by a T3 Code session at the word of the user, after
occur was tried by hand in the editor of the user the same day (§2). **Decided by the user:** the goal ("tmax
occur should have the full power of emacs occur"), the trail in the next section, and two of the twelve open points of §7 (O-1 and O-6, on 2026-12-29). **Everything
else is a proposal:** the design (§4), the releases (§5), their order and the ten other open points of §7, each with ONE
recommended option. **Nothing is built:** this RFC comes with no code and no test.

**Tracking issue** [#970](https://github.com/mekkamagnus/tmax/issues/970) covers all seven releases in §5.

Related: #863 and SPEC-863 (the row engine; occur is its second face), #869 (Enter did not jump: landed),
#870 (`keep-lines`, `flush-lines`, `how-many`: landed), #874 to #879 (the six follow-ups of occur),
#941 (`M-x occur` asks for no pattern), #944 (`q` in the list), #947 (thirteen keys of a list are no commands of
`M-x`), #936 (a list in a narrow window), #307 #309 #310 #311 #723 #864 (the grep mode and its keys),
RFC-063 (the datatable: §13.1, §13.5 the line format, §16 a mode of its own), RFC-031 (the grep subsystem:
proposed, never committed), RFC-064 (the form of this RFC).

## 0. Summary

`SPC s o` in tmax lists the lines of one buffer that hold a pattern. Since 2026-12-28 the list stands on the row
engine (SPEC-863, piece 2): one row by line, its own mode, three keys to jump, marks, `g` to run the search again.
Tried by hand on 2026-12-29 it works, and it is fast: 191 rows in a 4607-line file are drawn again in about 0.13 s.

The proposed releases in §5 let users find and revisit lines in one buffer, refine a search, edit results,
compare open buffers, search a project, and finally replace across files. Each release can ship on its own.
The release numbers belong to this RFC. SPEC-863 keeps its existing piece numbers.

## Decisions of the user (the trail)

| When (local time) | The word of the user | What it fixes |
|---|---|---|
| 2026-12-17 at 13:12 | "Recommended options at once" | a question no longer stops a piece: the tab goes on on the recommended option and the lead brings the question to the user |
| 2026-12-23, the small hours (RFC-063, §13.6) | "let each piece land separately so that I can use it as things land" | each piece is graded and lands on its own |
| 2026-12-23, 03:30 to 03:56 | "What about occur?"; "do occur and datatable concepts converge? … create a better third option"; "can't occur results also be edited? or acted on across multiple files? Check the code"; "rewrite accordingly" | one row engine, three faces; the edit mode, the marks and the replace are in #863 |
| 2026-12-23 at 03:58 | "tmax occur should have the full power of emacs occur. What does that entail?" | the goal of this RFC |
| 2026-12-23 at 09:20 | "Add them as follow-ups (Recommended)" | #874 to #879 are filed; #863 stays the engine, the mode, the edit, the marks and the replace |
| 2026-12-27 at 16:43 | "Edit its buffer, not saved (Recommended)" (Q-4 of the row engine) | an edit or a replace through the list changes the BUFFER of a file that is open, never the disk behind the back of the user |
| 2026-12-29, about 13:15 and 13:40 | "Open an editor in tmax-main and test out occur"; then "Create an rfc for occur as a whole including all that we talked about" | the test of §2 and this RFC; no point of §7 is decided by it |
| 2026-12-29, about 18:15 (a dialog `/ask-user-question` of a T3 Code session; the labels quoted) | "Always, like Emacs (Recommended)" (O-1) | the pattern of occur is a regular expression |
| 2026-12-29, about 18:15 (the same dialog) | "Keep the grep list" (O-6) | the `*grep*` list stays its own list with its keys; RFC-031 stays open; it is NOT absorbed by the row engine |
| 2026-12-29, about 18:15 (the same dialog) | "Decide the two big ones (Recommended)" | of the twelve points of §7, two are decided (O-1, O-6); the other ten stay proposals on their recommended options |

No other sentence of this RFC is a decision of the user.

**Brought up to date on 2026-12-29 at 18:50, after the dialog:** §7 holds the two decisions. **And on 2026-12-31:** the
places that still proposed the other option of O-1 or of O-6 (R3, §4.5, R6, §6 point 2, §9) are rewritten on the
decisions. The page `RFC-067-occur.html` (made from this RFC on 2026-12-29 at 14:05) was corrected the same day; the
page `RFC-067-occur-screens.html` holds the screenshots of the test of §2 and no sentence on the twelve points.

## 1. The problem, in plain words

You want every line that calls a function, in the file you have open. `SPC s o`, the name, Enter: the list is
there, and Enter takes you to a line. So far so good. Then:

- You look for the call in a long row, and the word is not marked: nothing tells the eye where the match is.
- You type a name that is not in the file. An empty list opens and takes the window of your file.
- You press Enter, read the line, and want the next match. You type `SPC x b`, `*Occur*`, Enter, `j`, Enter.
  There is no key for "next match" from the file.
- You look for `grep-rg-run` OR `grep-rg-handle`. The pattern is plain text: two searches.
- You see three lines that should say `handle`, not `handler`. The list cannot be edited: you open each line.
- You want the lines of ten files. Occur knows one buffer. The grep mode could, but no key calls it (#723).

Each of these is one thing the occur of Emacs does.

## 2. What stands today

Measured on 2026-12-29 between 13:18 and 13:29, in the editor of the user (the binary built from `c6173db6a`),
with real keys in the pane of the tab, the screen read after each key. The files were `grep.tlisp` (895 lines) and
`evaluator.ts` (4607 lines), both tracked and clean.

### 2.1 What works

| Key or command | What it does | Measured |
|---|---|---|
| `SPC s o`, a pattern, Enter | Makes `*Occur*`, one row by line, in the mode `occur` | 135 rows for 135 lines; 191 rows in the file of 4607 lines |
| Enter | The line of the row, on the column of the FIRST match | line 878, column 35 |
| Tab | Splits the window; the line in the other window; the cursor goes there | two windows |
| SPC | The line in the other window; the cursor stays in the list | the right window moved with each `j` |
| `j` `k` `n` `N`, `G` | One row by key; `G` to the last row | one row by key |
| `x` / `X` | Mark and unmark a row (`*` in the first cell) | "Marked: 2 rows" |
| `g` | The search again, with the pattern of the list | 135 rows became 134 after one letter of a match was deleted; about 0.13 s for 191 rows |
| `?` | `*Help*` with the table of the 22 keys | |
| `q` | Closes the list; the cursor returns to where the search began | |

The other keys of the list: `l`, `C-d`, `C-u`, `C-f`, `C-b`, `H`, `L`, Home, End. Every other key answers that it
is no key of the list. The name of the file is drawn grey; the line of the cursor is the line of the cursor of the
editor. The prompt has a history (`occur-history`). `keep-lines`, `flush-lines` and `how-many` are on main (#870).

### 2.2 What is rough

| # | What was seen | In Emacs 30.1 |
|---|---|---|
| a | The matched word has no colour in the list | every match has the face `match` (`list-matching-lines-face`) |
| b | A pattern with no match opens an EMPTY `*Occur*` (its one line: `0 matches for …`); the message `Pattern '…' not found` is on the message line only | "No matches for …" on the message line; no buffer opens |
| c | A number typed before `j` `k` `n` `N` does nothing: `3 N` moves one row. The engine drops it on purpose, so that it leaks into no buffer | `3 n` moves three occurrences; digits are `digit-argument` |
| d | `M-x occur` answers `lambda expects 1-1 arguments, got 0` and opens `*Backtrace:editor*` (#941) | `M-x occur` asks for the pattern |
| e | After Tab and then `q`, the split stays, with the same file in both windows | `q` is `quit-window`: the window the list made is closed |
| f | Enter lands the match on the LAST row of the window: nothing below it is seen | not measured |
| g | No key goes from the file to the next match, or back to the list. `:b` is no command; the way is `SPC x b` | `M-g n`, `M-g p` from any buffer; `C-x \`` |
| h | The header counts LINES and says "matches": "191 matches" for 235 occurrences | "N lines matching …", then the count of matches |
| i | In the split (a terminal of about 80 cells) the list has about 40 cells; its rows wrap to two or three letters a line (#936) | the split is where you put it |
| j | The list is plain text to the eye: no way to search inside it or to copy a row | the list is a read-only text buffer: isearch and copy work |

Not tested that day: the rule of the case (by its code the pattern is exact today, `indexOf`: `grep-rg` and
`Grep-rg` do not match alike), the highlight of the match in the file, a match in a buffer with no file.

### 2.3 The code and the documents

- `src/tlisp/core/commands/occur.tlisp` on main: the face. Its finder makes ONE record by line: the buffer, the
  line, the column of the first match, the text. The matches come from `search-find-all-matches`
  (`src/editor/api/search-ops.ts`), which is `indexOf`: a plain string.
- `src/tlisp/core/commands/rows.tlisp`: the engine. `rows-enter` drops the count at each key.
- SPEC-863: pieces 1 and 2 landed; piece 3 (the search results of the project) graded 9, on one machine only;
  pieces 4 (the edit mode) and 5 (the replace across files) not started.
- No RFC describes occur. RFC-063 holds the two parts occur shares with the datatable (the line format, the mode)
  and does not name occur. RFC-031 (the grep subsystem) is proposed and was never committed.
- #944 says `q` begins the recording of a macro. Since piece 2, `q` closes the list: the issue is to be checked
  and closed.

## 3. The model: the occur of Emacs 30.1

Read on 2026-12-29 in the source of the Emacs installed on the machine of the user
(`lisp/replace.el`, GNU Emacs 30.1), not from memory.

### 3.1 The keys of its list

| Key | Command | What it does |
|---|---|---|
| `RET` | `occur-mode-goto-occurrence` | The occurrence, in a window chosen by `pop-to-buffer`; the match is highlighted in the file |
| `o` | `occur-mode-goto-occurrence-other-window` | The same, in the other window; the list stays |
| `C-o` | `occur-mode-display-occurrence` | The line in the other window, the cursor stays in the list; the match is highlighted |
| `n` / `p` | `next-error-no-select` / `previous-error-no-select` | The NEXT or PREVIOUS occurrence is shown and highlighted in the file; the cursor stays in the list; a count moves several |
| `M-n` / `M-p` | `occur-next` / `occur-prev` | The next or previous line of the list |
| `C-c C-f` | `next-error-follow-minor-mode` | On and off: the occurrence is shown each time the cursor moves in the list |
| `l` | `recenter-current-error` | The line in the middle of the window |
| `g` | `revert-buffer` | The search again |
| `e` | `occur-edit-mode` | The list becomes writable; each change is written into its buffer |
| `C-c C-c` | in the edit mode, `occur-cease-edit`; in the list, the same as `RET` | |
| `r` / `c` | `occur-rename-buffer` / `clone-buffer` | The list is renamed (`*Occur: name*`) or copied |
| `q` | `quit-window` (from `special-mode`) | The list is buried; the window it made is closed |
| `SPC`, digits, `<`, `>` | scrolling, a count, the first and the last line (from `special-mode`) | |

### 3.2 The rest of it

- **The pattern is a regular expression.** A match that runs over several lines shows all its lines.
- **A number before the command** (`M-s o`) gives that many lines of context around each match; a negative number:
  before only. **The region alone** is searched when a region is given. **`C-u` alone** collects the matched parts
  into the list (a pattern with a group and its replacement: every name of a `defun`).
- **Upper-case letters in the pattern make the search case-sensitive** (`search-upper-case`).
- **The current line of the buffer is shown in the list**, highlighted, with the cursor on it
  (`list-matching-lines-jump-to-current-line`).
- **Four faces**: `match` (the matched text), the face of the name of the buffer, the face of the line number, the
  face of the current line.
- **Many buffers**: `multi-occur` over the buffers chosen; `multi-occur-in-matching-buffers` over every buffer whose
  name matches a pattern. The name of the buffer stands on each line.
- **The edit mode**: a change to the text of a row is written at once into its buffer, the part that changed alone;
  a read-only buffer refuses with a message; a newline typed in a row is discarded.
- **The next-error protocol**: the list is known to `next-error` (`C-x \``, `M-g n`) and `previous-error` (`M-g p`),
  so the next match is one key from ANY buffer. occur, grep, compile and xref all feed that one protocol.
- **Two hooks**: `occur-hook` (after the list is made) and `occur-mode-find-occurrence-hook` (after each jump).
- **Three commands of one buffer**: `keep-lines`, `flush-lines`, `how-many`.

### 3.3 Where tmax differs on purpose, and stays

- The keys are those of the row engine, one press each (RFC-063, §16): `j` and `k` where Emacs has `M-n` and `M-p`;
  Tab and SPC where Emacs has `o` and `C-o`.
- Marks (`x`, `X`) are of tmax: the occur of Emacs has none.
- Enter takes the window, as `RET` in Emacs does (`pop-to-buffer`); Tab is the key that keeps the list.
- `?` shows the table of the keys inside the editor.

## 4. The design

### 4.1 One engine, one more record in it

Nothing here is a second engine. Each piece is one of three things:

- **A finder**: a function that makes records. Occur has one today (a plain string in one buffer). This RFC gives it
  two more: a regular expression, and "the buffers chosen" or "the files of a folder". A record stays what it is
  (`target`, `line`, `col`, `text`) and grows one field: `matches`, the begin and the end of EVERY match of the line
  (today `col` alone, the first). The colours (O-2) and the replace (R7) read `matches`.
- **A key or a command of the engine**: next and previous place (R2), the count (O-3), `/` and `y` (O-8).
- **A face**: the edit mode and the replace are the face of occur as SPEC-863 wrote them, and they serve the three
  faces.

### 4.2 The regular expression (R3)

The finder of occur takes a regular expression. The matches come from the engine of regular expressions of
T-Lisp (`string-match`, `string-match-spans-all`), not from `indexOf`. Before the piece is built, three things are
MEASURED and written in its spec, because they decide the cost:

1. the time of a search of a regular expression against `indexOf` on the file of 4607 lines (the budget: the list on
   screen in under 0.3 s, the double of today);
2. the mode Unicode: #934 says `string-match-spans-all` builds its pattern without it (a letter with an accent, an
   emoji, in a row);
3. the characters of the alphabet of the patterns (does `\\(…\\)` of Emacs work, or `(…)`), so that a pattern
   copied from an Emacs configuration behaves the same.

### 4.3 The arguments of the search (R3)

| Argument | How it is given | What it does |
|---|---|---|
| Lines of context | a number before `SPC s o` | that many lines before and after each match are shown, drawn dimmer, with no line number of their own; a jump lands on the match, not on a line of context |
| The region alone | a selection stands when `SPC s o` is typed | only the lines of the selection are searched; the header says so |
| The matched parts collected | `SPC u` before `SPC s o` (the universal argument of tmax, if it has one; else a command `occur-collect` of `M-x`) | each row is the text of a GROUP of the pattern, not the line; the record keeps the place of the group |
| Upper-case letters | nothing to type | a pattern with an upper-case letter is case-sensitive; a pattern in lower-case matches both; an exact search stays reachable by one setting (`isearch-case-fold` or its equal in tmax) |

#874 to #877 hold these four; the table only says how they are reached. The rows of context are NOT records: the
cursor skips them, `x` cannot mark them, the replace never touches them.

### 4.4 From the file, without the list (R2)

The engine keeps **the last list a jump was made from** (one variable of the module `rows`: the buffer of the list
and its face). Three commands read it and work in any buffer:

| Command | What it does |
|---|---|
| `rows-next-place` | The next row of the last list: its place is shown as Enter shows it |
| `rows-previous-place` | The row before |
| `rows-return` | Back to the list, on the row that was jumped from |

With no list behind, each says so on the message line. When the list is in its own window (after Tab), `j` and `k`
in the list also **mark the match in the other window** (O-5), as `n` and `p` of Emacs do.

This is the next-error protocol of Emacs, on the row engine: when piece 3 of SPEC-863 lands, the same three
commands serve the search results, and later every list that holds places.

### 4.5 Many buffers and many files (R5 and R6)

- **The buffers chosen** (`multi-occur`): a prompt with the names of the open buffers; one record by line; the
  name of the buffer on every row (Q-14 of the row engine: built on "the name of the buffer on every row").
- **The files of a folder** (`multi-occur-in-matching-buffers` is over buffers that are OPEN; files on the disk are
  the ground of the grep mode): the finder asks for a folder and a pattern, and reads the files that are not open
  with the backend of grep that is on main (`grep-rg-run`, asynchronous ripgrep), the files that are open in their
  buffer (a buffer with changes not saved is searched as it stands: the word of 2026-12-27). The rows of the files
  not open show the path of the file in the band of the file; a jump opens the file.
- **The key**: `SPC s o` is the buffer; the project is `SPC p s` (the project search, piece 3 of SPEC-863, a face of
  the row engine); any folder is the `*grep*` list of the grep mode, on a new `SPC s g` (#310). The `*grep*` list stays
  its own list with its own keys (O-6, decided by the user on 2026-12-29: "Keep the grep list"): it is not a face of
  the row engine, and RFC-031 stays open.

### 4.6 The edit mode and the replace (R4, R6 and R7)

They are pieces 4 and 5 of SPEC-863, written there with the model of `occur-edit-mode`. This RFC repeats the three
rules a reader needs, and changes none:

1. `e` makes the list writable. A change to the text of a row is written at once into its buffer, the part that
   changed alone. `C-c C-c` and `e` again return to the read-only list.
2. A file that is open is changed in its BUFFER, never on the disk behind the back of the user (Q-4, decided).
3. `S` asks for the replacement once, then goes from marked row to marked row: act, skip, act and show, `Y` for all
   the rest. Before a row is written the plan is shown and `y` is asked (the rule of dired).

A row of context is never edited. With a regular expression, the replacement understands a group (`\1`): this is
why R3 precedes R7.

### 4.7 The list for other code (R2 and R5)

- `r` renames the list (`*Occur: <the pattern>*`), `c` copies it: several lists can stay open (#879).
- `/` searches the rows of the list (the cursor goes to the next row that holds a text); `y` copies the text of the
  row, or with its file and line (O-8; #899 asks `y` for the datatable: it becomes a key of the engine).
- Two hooks, on the model of Emacs: `occur-hook` after the list is made, `occur-find-occurrence-hook` after each
  jump. They are how the Lisp of a user changes what a jump does.

### 4.8 The doors, the names and the keys

New commands of T-Lisp, each with its `(interactive)` (#947 names thirteen keys of a list that have none):
`occur-collect`, `multi-occur`, `occur-find-occurrence` (the hook door), `rows-next-place`,
`rows-previous-place`, `rows-return`, `occur-rename-buffer`, `occur-clone-buffer`, `rows-search`,
`rows-copy-row`. TypeScript grows nothing, unless the measure of §4.2 shows that the regular expressions of T-Lisp
are too slow: then ONE primitive, and its own spec.

The keys of the list that change: none is taken away. Added: `e`, `C-c C-c`, `S`, `r`, `c`, `/`, `y`. The keys of
O-7 are chosen by a census of the keys that are free in the normal mode; until then the three commands of
§4.4 are commands of `M-x`.

## 5. Usable releases

Each release gets its own review, tests, updated key help and real-client demonstration. The examples below
use the recommended options in §7. Record any different decision in the release spec before grading it.
Keep earlier workflows working and leave unfinished commands out of the menus. R1–R5 can use the landed
Occur engine. Only project integration in R6 requires SPEC-863 piece 3.

### R1. Find a line and jump to it — [#963](https://github.com/mekkamagnus/tmax/issues/963)

Ship literal search through both `SPC s o` and `M-x occur` (#941). Include prompt defaults, all match spans,
highlighting, line and match totals, counts, refresh, jump positioning and split cleanup (O-2 to O-4, O-9,
O-10, O-12). Keep the previous list when a search finds nothing.

**Ship when** both entry points find five hits on four lines, highlight all five and jump to the right column.
Verify `3 j`, refresh after an edit, a failed search and quitting with both existing and Occur-created splits.

### R2. Follow results while reading code — [#964](https://github.com/mekkamagnus/tmax/issues/964)

Build on R1. Add next, previous and return from the source, preview highlighting, list search and row copy
(§4.4, O-5, O-7, O-8, #899). Remember the list and last visited row per frame. Invoke both hooks in §4.7.

**Ship when** a user can visit three rows without reopening the list, return to the last visited row,
find and copy a row, and close the list without leaving a dangling jump target. Verify hook calls and
independent navigation in two clients. Apply the 50 ms preview budget in O-5.

### R3. Refine a search and extract matches — [#965](https://github.com/mekkamagnus/tmax/issues/965)

Build on R1. From this release the pattern is a regular expression, always (O-1, decided by the user on
2026-12-29: "Always, like Emacs"); a pattern with no special character finds what a plain text search finds. Ship
smart case, context, selection scope and capture collection (§§4.2–4.3, #874–#877). Document the dialect, capture
offsets and zero-width behavior. Context and collected fragments remain read-only.

**Ship when** a grouped pattern finds both `grep-rg-run` and `grep-rg-handle`, collection yields the two
suffixes, and an invalid pattern preserves the list. Test a partial-line selection, overlapping context,
case overrides and emoji before a hit. Meet the 0.3 s budget in §4.2.

### R4. Edit one buffer through its results — [#966](https://github.com/mekkamagnus/tmax/issues/966)

Use R1 full-line rows for the first part of SPEC-863 piece 4. Enable `e` on a single open buffer.
Apply edits immediately, update affected positions and group undo in the source. Validate the source
revision before writing. Refuse stale or read-only rows and offer refresh. Keep edits unsaved.

**Ship when** editing two rows changes only the intended source text, exiting and undoing restores it,
and inserting a line above a result before editing cannot change the wrong line. Verify disk bytes stay unchanged.

### R5. Compare several open buffers — [#967](https://github.com/mekkamagnus/tmax/issues/967)

Combine R2 navigation and R3 queries with `multi-occur`, rename and clone (#878, #879). Give each list
its own query, marks and cursor. Extend R4 editing to validated full-line rows in open buffers.

**Ship when** a search across three buffers includes unsaved text, two named lists can be refreshed
independently, and closing one source leaves the other rows usable. Verify edits reach only their owning buffer.

### R6. Search a project or folder — [#968](https://github.com/mekkamagnus/tmax/issues/968)

Combine R5 with SPEC-863 piece 3. Connect `SPC p s` to the folder finder of the row engine (§4.5), and `SPC s g`
to the `*grep*` list of the grep mode, which stays its own list (O-6; RFC-031, #307, #309, #310, #723). Prefer open buffers over disk results for the same path. Ignore late
results from superseded searches. Finish SPEC-863 piece 4 for closed files with a fresh content check
before writing. Keep the `*grep*` list and its keys working (O-6: "Keep the grep list").

**Ship when** identical saved text yields identical hits and columns whether open or closed. Test unsaved
changes, Unicode, missing ripgrep, cancellation and a second search started during the first. Verify a
closed-file edit reaches disk and an external change blocks the edit without overwriting it.

### R7. Replace across marked files — [#969](https://github.com/mekkamagnus/tmax/issues/969)

Combine R3 captures with R6 targets and write checks (SPEC-863 piece 5). Preview the diff and validate
all targets before confirmation. Recheck each before applying even after `Y`. Keep undo for open buffers
and recoverable originals for disk writes. Report applied, skipped, conflicted and failed files on every exit.

**Ship when** a capture-based replacement over 20 marked rows in five files leaves unmarked rows intact.
Exercise skip, cancel, a stale target and a write failure midway. Demonstrate recovery of completed writes
without overwriting later user changes.

## 6. Alternatives considered

1. **Grow `occur.tlisp` alone, without the engine.** Rejected: the engine is on main, the datatable and occur
   stand on it, and the edit mode and the replace are written for the three faces.
2. **Fold the grep mode into the row engine and retire its `*grep*` list.** It was the option (a) of O-6, the one
   recommended here. For it: one list of rows, one keymap, one look. The user did not take it: O-6 is DECIDED (b)
   ("Keep the grep list"), so the `*grep*` list stays its own list with its keys beside the project search.
3. **A live list that narrows while the pattern is typed, with a preview.** It is the consult-style layer of #311.
   It is not in the occur of Emacs; it is out of this RFC (§8).
4. **Do nothing more.** The list works. Rejected by the word of the user: "the full power of emacs occur".

## 7. Open points (each with its options and ONE recommended option; O-1 and O-6 are decided, the other ten are not)

The rule of 2026-12-17 holds: a tab that meets one of these goes on on the recommended option, and the lead
brings the question to the user.

- **O-1. Regular expressions: always, or by a switch?** (a) `SPC s o` takes a regular expression, as Emacs does;
  a pattern that is not a valid expression changes nothing and says why on the message line. (b) Plain text by
  default; a prefix makes it an expression. (c) Plain text only.
  **Recommended: (a).** It is the power that was asked for, and one rule for the buffer and for the folder. To
  KNOW before building: today `SPC s o` with `(` finds the parentheses; with (a) the same typing is refused. A
  pattern with no special character behaves the same under both.
  **DECIDED on 2026-12-29: (a)** — "Always, like Emacs (Recommended)".
- **O-2. What is coloured in the list?** (a) Every match of a line, the name of the file or the buffer, the number
  of the line, and the line where the search began (four faces, as Emacs). (b) The match alone.
  **Recommended: (a).**
- **O-3. A number before a key.** (a) A count for `j` `k` `n` `N` `x` `X` and the half pages, as `3 n` in Emacs;
  the key of the list consumes it, so that it still leaks into no buffer. (b) Dropped, as today.
  **Recommended: (a).**
- **O-4. A pattern with no match.** (a) Nothing opens; the message line says `No matches for: <the pattern>`;
  a list already open stays as it was. (b) The empty list of today.
  **Recommended: (a)** — the same answer as Q-21 of the search results.
- **O-5. The match marked in the file as you move.** (a) When the list has its own window, `j` and `k` mark the
  match in the other window. (b) No mark; SPC shows the line.
  **Recommended: (a)**, if its cost measured in a real client is under 50 ms a key; else (b).
- **O-6. The `*grep*` list.** (a) It retires: "a pattern across the files of a folder" is a finder of the engine
  (§4.5), with the keys of the engine; RFC-031 is closed as superseded. (b) It stays its own list, with the keys
  the engine has.
  **Recommended: (a). DECIDED on 2026-12-29: (b)** — "Keep the grep list": the recommendation was not taken.
- **O-7. The keys of the next, the previous and the return** (§4.4). (a) The keys of Emacs, `M-g n`, `M-g p`, where
  the terminal gives them. (b) Other keys, from a census of those free in the normal mode.
  **Recommended: (b)**, with a census first: `M-` keys are little used in tmax today (`M-y` alone in
  `bindings/normal.tlisp`), and two of them may not pass through every terminal.
- **O-8. A text buffer inside the list.** (a) The list keeps its own keys, plus `/` to search its rows and `y` to
  copy a row. (b) The list stays closed to every other key.
  **Recommended: (a).**
- **O-9. `q` and the split.** (a) `q` closes also the window the list made (after Tab); a split made before the
  search stays. (b) The split stays, as today.
  **Recommended: (a)**, as `quit-window` does.
- **O-10. The landing and the header.** (a) A jump puts the line in the middle of the window; the header says
  `<n> lines, <m> matches`. (b) Today: the last row of the window; `<n> matches` for lines.
  **Recommended: (a)** for the header. For the landing, first MEASURE what the command that goes to a line
  (`:<n>`) does today: if it also lands on the last row, the middle is a choice of the editor, not of occur, and
  it is asked apart.
- **O-11. Release order** (§5). (a) Ship R1 through R7 in order. (b) Move single-buffer editing (R4)
  immediately after R1. (c) Ship project search read-only after R2, R3 and multi-buffer navigation,
  deferring all editing to a later release.
  **Recommended choice (a).** Users can verify navigation and matching before editing. Every order
  requires capture support and validated writes before cross-file replacement.

- **O-12. The default of the prompt.** (a) The word under the cursor, or the text of the selection, is offered as
  the default and shown in the prompt. (b) The prompt starts empty.
  **Recommended: (a).**

## 8. Out of this RFC

- A list that narrows while the pattern is typed, with a preview (#311).
- The list in a narrow window (#936), and `L` and `M` that count the rows of the whole terminal (#946): they are
  of the datatable and of the engine.
- A free-text term in the match string of the datatable (RFC-063, §13.7).
- The scanner of the datatable on ripgrep (#864).
- `M-x` unbound in the visual state (#956), which is in the way of a search of the selection when the selection
  stands.

## 9. Related

- SPEC-863 and RECORD-863: the row engine; the decisions of the user, among them Q-4 (§4.6) and Q-14 (§4.5).
- RFC-063, §13.1, §13.5, §16: the line format and a mode of its own.
- RFC-031: the grep subsystem, proposed and never committed; its §2.1 (a `*grep*` list with its own keys) STANDS by O-6 (b), decided by the user on 2026-12-29 ("Keep the grep list").
- `docs/learnings.md`: the lesson that a binding is written under a name no key gives (RET, TAB) was the cause of
  #869; #942 is the check that refuses it.
