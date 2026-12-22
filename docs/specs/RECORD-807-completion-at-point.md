# RECORD-807 — the record of the run of the completion at point (#807, piece 2)

The history of the rounds of `SPEC-807-completion-at-point.md`. A section is added after each round, and a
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
| F-1 | 1 | C-3 | MAJOR | The word is handed to the bulk builtin as a COMPONENT, not as text: `!` alone is the negation sigil (nothing rejected: every callable), `&i` searches the annotations, a word with `+`/`?` is a regexp (`cap-hits-of`, at-point.tlisp:113-114) | fixed after round 1 |
| F-2 | 1 | C-7 | MAJOR | The budget measure names the printable key with the popup open and has no number for it: the row measures the printable key without the popup (the trigger off) and C-n/C-p with it | fixed after round 1 |
| F-3 | 1 | C-6 | MINOR | The second path of the insert handler offers the hook after EVERY command of a mapping: a mapping that only moves or deletes arms the pause (insert-handler.ts:226-228) | fixed after round 1 |
| F-4 | 1 | C-2 | MINOR | The branch of the table that builds again because the generation of the registry moved is read by no row (the row reads the warm table and the reset) | fixed after round 1 |
| F-5 | 1 | C-5 | MINOR | No row of the real client says on which screen row and column the popup stands (every row reads lengths and texts) | fixed after round 1 |
| F-6 | 1 | none | MINOR | M-6 of the record names `green-client-5.log` for the pause of 336/433/457 ms; that log holds 423/555/469; the numbers named are in `green-client-3.log` | fixed after round 1 (the correction below) |
| F-7 | 1 | none | MINOR | The head comment of the listener in server.ts says the popup goes "to every frame" when no frame is named; the code hands it to the frame the scope names alone | fixed after round 1 |
| F-8 | 1 | C-1 | MINOR | The spec's C-1 writes `(cap-run-sources START END TEXT)`; the name of the code is `completion-at-point-run-sources` | fixed after round 1 (the spec commit) |
| F-9 | 1 | C-9 | MINOR | Two `expect` on one line in the row of the errors of the timer (test :523): the one at its end is easy to miss | fixed after round 1 |

## Measured before round 1

Every measure was taken on the branch at its start (from main `db0b8056`) in a daemon of the test's own
process on a private socket, the real terminal client in a pseudo-terminal; a time is the LEAST of the
runs its line names. The logs are under `GRADE/807p2/logs/` (not committed).

- **M-1 — the census of the keys, before one is bound** (`probe-keys.test.ts`, `logs/probe-keys-2.log`;
  the resolver of an editor of the process, then the real client in the insert state, a buffer of each
  major mode the piece touches: `probe.tlisp` (lisp), `probe.md` (markdown), `probe.txt` (text),
  `*scratch*` (lisp-interaction)). The resolver in the insert state: `M-/` bound to nothing; `C-p`
  bound to nothing (in the normal state it is the cursor up); `C-n` the word of the ghost
  (`fikra-ghost-accept-word`; in the normal state the cursor down); `Tab` bound to nothing in the
  resolver (the handler of the insert state owns it). Through the real client, in the insert state, in
  every buffer probed: `M-/` says `Unbound key: M-/` and the buffer does not change; `C-p` says
  `Unbound key in insert mode: C-p` and the buffer does not change; `C-n` runs the word of the ghost
  (an empty status, no change of the text — the ghost inactive); `Tab` inserts a tab. A first run of
  the probe (`logs/probe-keys-1.log`) started the client before any file was open, and its `takeKeys`
  failed for its own setup (the key `l` moved on an empty first line); the run above opens the first
  file before the client starts.
- **M-2 — the timer census** (a search, not a run): no timer primitive answers to T-Lisp
  (`rg -n "run-with-timer|idle-timer|setTimeout" src --glob '*.tlisp'`: nothing); the timers of
  TypeScript are the flash (one span and its TTL, `src/editor/api/flash-ops.ts`), the which-key
  (`src/editor/utils/which-key-state.ts`), the expiry of a confirmation
  (`src/editor/api/confirmation-service.ts`), the auto-save of a workspace
  (`src/server/server.ts`, `scheduleDirtyWorkspaceSave`), and two ticks that evaluate T-Lisp from a
  timer (`src/editor/tlisp-api.ts:226` and `:256`, the fikra spinner and the ADW view: the precedent of
  `ctx.evalTlisp` under `reportCallbackResult`). `run-after` and `cancel-timer` are new.
- **M-3 — the transport of a popup set with no key in flight** (a reading of the code): a popup set in
  the model by a timer reaches no frame today — `frameToEditorState` (`src/server/server.ts:1538`)
  reads `frame.atPointPopup`, written only by `syncEditorToFrame` on an RPC op — and the client's
  snapshot (`src/client/repaint-decision.ts:45`) compares no popup field, so a poll does not repaint
  for one. Which-key rides its status message (in the snapshot); the completion sets no message. The
  piece adds the two hops: the listener of the state of the editor hands the popup to the frame the
  scope of the mutation names (a key press names its frame; a timer names the frame it was armed
  from), and the popup is in the client's snapshot.
- **M-4 — the sources census** (a search): the completion stack answers prompts (M-x, the buffers, the
  files, the skills, the notes of the vault); nothing completes at a point of a buffer; the name
  `completion-at-point` is free (the Markdown module's own completion is `markdown-complete-*`).
- **M-5 — the rows of the piece SEEN red on the code before the change** (2026-12-22; the branch at
  `48dbd95e`, whose `src/` is that of main `db0b8056`; `logs/red-in-1.log`, `logs/red-client-1.log`):
  `test/unit/completion-at-point-807.test.ts` 0 pass, 22 fail and
  `test/unit/completion-at-point-client-807.test.ts` 0 pass, 10 fail. Every row of the first file is
  red for `Module 'editor/completion/at-point' not found` (the require of its beforeEach: the module is
  the absence of the piece); the rows through the real client are red for the same require, then for
  `Undefined symbol: completion-at-point-trigger-set` and its siblings, in the setup of each row.
- **M-6 — the pause and the budget, through the real client** (`logs/green-client-5.log`, the run of
  the client file that went green; the numbers the rows print, read under the load of the tab alone:
  the runs under the lock that judge them come with the chain of the end): the pause of 100 ms showed
  the popup 336 ms after the byte, the pause of 200 ms 433 ms, the pause of 300 ms 457 ms — each
  within its bound (the poll of the client, up to 200 ms, is in every number). The budget: the key
  without the popup, the least of twelve 21 ms; the key with the popup open (`C-n`/`C-p` in turn),
  the least of twelve 21 ms — the key with the popup open adds 0 ms, against the budget of the issue
  (less than 20 ms added) at 500 rows and the warm table. C-7 holds with room.
- **M-7 — what the build taught before round 1** (each seen by a row that was red and is green;
  the names of the logs under `GRADE/807p2/logs/`): the keys of a popup run at the top level of the
  interpreter, so the verbs they name are exported (`completion-at-point-next`, `-prev`, `-accept`;
  `green-in-2.log`); the row selected that the primitive reads is counted WITHIN the rows given, so
  the popup is drawn with the selection relative to its window (`green-in-4.log`); the accept is
  bracketed by `undo-begin` and `undo-commit` (the commit takes its description as a string), or one
  undo does not bring the word back (`green-in-4.log`, `probe-debug-2`); a model popup that changes
  during a pre-operation sync has no scope, so the listener of the transport hands the popup to a
  frame only when the scope NAMES one — the socket-command path is the request's own syncs, and an
  else-branch there clobbered the popup another frame held (`green-client-4.log`); the inventory of
  the docstrings holds its new constants before the list that uses them (`neighbours-1.log`); a
  docstring of the module names no reference (`#…`), by the rule D5 R2 (`neighbours-1.log`); the
  entry of the reference is matched at a line boundary, its arguments after the name
  (`green-in-8.log`); the setters of the module answer `nil`, as their examples in the reference say
  (`green-in-6.log`).
- **M-8 — the rows added before round 1, written from reads and probes of the standing code** (2026-12-22,
  15:25 to 16:05, commit `644d0340`; the green runs `rows-before-r1-6.log` for the piece and
  `neighbours-pre-r1*.log` for the neighbours, then `round-1-piece.log`, `round-1-client.log`,
  `round-1-neighbours.log`, `round-1-repaint-and-p1.log` at the head of round 1): the checks the code held
  that no row saw — each guard of the fire said by its own row (the cursor moved to another line at the same
  column, another buffer, no source, nothing matching), a popup closed by its own key inside the pause, the
  arm after an insert that a mapping made (the second path of the handler), the accept refused in another
  buffer, the stale `M-/` of a session across two frames through the real client, the table read warm and
  rebuilt by the reset, the DISPLAY shown and the VALUE accepted, and the errors of
  `run-after`/`cancel-timer` as the reference describes them. The annotation census: **763 of the 1,721
  callables have no documentation** (`probe-pre-r1-4.log`, the probe `GRADE/807p2/probe-pre-r1.test.ts`,
  not committed) — the annotation of such a row is the empty string, as C-3's "the first line of its
  documentation" says for an empty line. These rows were written against the code that already stands (not
  seen red on it); a check they hold that the code did NOT would have been caught by the mutation run at
  the 9.

**Correction of M-6** (round 1, finding 6): the pause numbers 336, 433 and 457 ms are in
`green-client-3.log`; `green-client-5.log` holds 423, 555 and 469 ms (a later run of the same rows)
and is the log of the BUDGET numbers (21 ms and 21 ms there). The chain of the end re-measures both
under the lock.

**Correction of the round 1 section** (round 2, finding 4): the line "the printable key adds 0 ms"
names `round-1-client.log`; that log prints **1 ms** (22 against 21). The 0 ms is in
`round-1-fix-client-4.log` and `round-2-client.log` (21, 21 and 21). The chains of the end
re-measure under the lock.

## Round 1 — 2026-12-22, the grader at 16:06, the head `98adffcd`

The prompt was 41,255 bytes (10,314 tokens): the spec whole, the measured-before-round-1 section, and
the live-half summary of four logs (`round-1-piece`, `round-1-client`, `round-1-neighbours`,
`round-1-repaint-and-p1`). The verdict `GRADE: 7/10` — C-3 and C-7 NOT MET, the rest MET, C-11/C-12
deferred. The coach (started 16:17:41) answered 9 lines (F-1 to F-9) and 7 members (MEMBER-1 to
MEMBER-7). The fixes of the round, by class:

- **The word is matched as TEXT, never as the syntax of a component** (F-1, MEMBER-1, MEMBER-2,
  MAJOR): `cap-hits-of` hands the word to the bulk builtin glued to `^` (the first group — the `^`
  case of the builtin matches its body as a literal, safe) and RAW in the second group, where a head
  `!`, `&`, `=` is read as a sigil and a word with `+` or `?` as a regexp. The fix: the first group
  is filtered case-SENSITIVELY by `cap-begins` (a new unexported defun; a name that begins with the
  word only in another case belongs to the second group, once), and the second group matches the word
  as a literal with the `=` sigil (`(concat "=" input)`). Rows: the sigil words `!b`, `&b`, `a+b`
  against sources of the contract; the word `!` against the callables (the names that HOLD a `!`,
  e.g. `grep-backend-set!`, and no name without one); the case row (`buffer-y`, `Buffer-x`,
  `xbuffer` — the first group case-sensitive, no name twice).
- **The budget measure was incomplete** (F-2, MAJOR): the printable key WITH the popup open (the
  close, the insert, the arm — the trigger ON) had no number in any log. The row now measures it,
  twelve presses, the cursor back at the word before each, and prints all three numbers: the
  printable key adds 0 ms (`round-1-client.log`, the BUDGET line at the head of the fixes).
- **A session number is never given twice** (MEMBER-3, MAJOR): `cap-clear` reset `cap-live` to -1,
  so a popup opened after one was closed took the closed one's number and the keys of a popup a
  frame still holds passed for the live ones. The fix: `cap-clear` keeps `cap-live`; the next popup
  takes the next number. Row: two clients, A opens, B opens, B closes by `M-/`, B opens again, A
  presses Tab — nothing in the buffer, the popup of A closed, the popup of B stands and accepts.
- **The fire does not replace a popup the user opened** (MEMBER-4): the fire's guard holds while the
  module's popup stands (`(null cap-hits)`; the first fix used `(< cap-live 0)`, which — with
  `cap-clear` keeping `cap-live` — silenced the trigger for the whole session after the first popup
  closed; the pause row of the client caught it, red, and the guard was corrected the same round).
  Row: an arm, `M-/` opens, `C-n` moves, the pause ends — the same session, the selection kept.
- **The hook of the mapping path is offered only when the mapping inserted** (F-3): the handler
  reads the length of the buffer's text before and after the command of the mapping (a fact), and
  offers the hook only when it grew. Rows: a mapping that inserts arms (stays green); a mapping that
  only moves arms nothing.
- **The annotation is the FIRST LINE of the documentation** (MEMBER-7): `cap-doc-of` gives the first
  line (`string-split` on the newline; an empty documentation stays empty). Row: a candidate with a
  two-line documentation shows "first line". The tautological assertion of the annotation-census row
  is gone.
- **Rows for what the code held and no row saw** (F-4, F-5, MEMBER-5): the table is built again when
  the generation of the registry moves (a `defmodule` evaluated in the row; the generation is read
  and the callable of the new module is in the table); the popup's place through the real client
  (the first row of the popup is the row under the line of the cursor, the bar just left of the
  symbol's first character); the BUILT reference carries the entry line ` -- Command:
  completion-at-point` and the manual's node and key (`tmax.info`).
- **Papers** (F-6, F-7, F-8, F-9, MEMBER-6): the comment of the listener says what the code does
  (the frame the scope names alone); the M-6 correction below; the two words of the spec (`C-1`'s
  name `completion-at-point-run-sources`; `C-6`'s pointer to M-6) in a commit of their own; the
  two-`expect` line of the timer row split.

Tokens: prompt 41,255 bytes / 10,314; verdict 4,849 / 1,212; coach prompt 26,708 / 6,677; coach
answer 11,431 / 2,858 (bytes / 4).

## Round 2 — 2026-12-22, the grader at 16:52, the head `f7a416ab`

The prompt was 47,171 bytes (11,793 tokens): the spec whole, the round-1 section, the findings not
closed, and the live-half summary of three logs at the head. The verdict `GRADE: 8/10` — C-6 and
C-9 NOT MET, the rest MET, C-11/C-12 deferred. Every row carried was read closed (F-1 to F-5, F-7,
F-9). The coach was NOT run: one MAJOR was a defect my round-1 fix had introduced (the fire-guard
read the module's `cap-hits`, which goes stale when the editor closes the popup at the model — the
round-1 fix of MEMBER-4 silenced the trigger for the whole session after the first popup closed),
and it was measured by the red-first run of the round before anything was fixed. The fixes of the
round:

- **The fire asks the editor whether a popup stands** (finding 1, MAJOR): a new FACTUAL read
  `popup-at-point-open-p` of the popup primitive (the model's own state: a popup that a key of the
  editor closed makes it answer nil, whatever a module of T-Lisp still holds). The guard of the fire
  reads it (`(null (popup-at-point-open-p))`), not `cap-hits`. Rows: the reader nil/t/nil around an
  insert and a closing key; the two-character walk through the real client (the word `buff`: `e`
  opens the popup on `buffe`, `r` closes it and arms the pause, the fire opens it again on
  `buffer`) — SEEN RED on the head `f7a416ab` (`red-modes-and-walk-2.log`: the popup never opened
  again) before the change, green after. The inventories of the new primitive: the frozen list, the
  count of the registry (495 → 496), the list of the callables (429), the count (393: 1721 → 1722),
  the entry of the reference, the `.info` rebuilt.
- **The reference entry of `completion-at-point-next` said "Gives nil"** (finding 2): the code
  answers the number of the rows drawn when the selection moves, nil at an edge or when the session
  was stale. The entry says what the code answers; the `.info` rebuilt.
- **The cost of the fact the mapping path reads, measured** (finding 3): a mapped key of the insert
  state at 500 rows costs the least of twelve **0-1 ms** with both reads of the buffer's text
  included (`round-3-piece.log`, the `#807 COST` line) — beside the budget of C-7 (less than 20 ms),
  and the reads are twice a `buffer-text`, not a decision.
- **The line of the record that named the wrong log** (finding 4): the correction above.

Tokens: prompt 47,171 / 11,793; verdict 4,281 / 1,070 (bytes / 4); coach none (0).

## Round 3 — the decision of the user on Q-1 (2026-12-22, about 16:59, the answer: "3") and the rest of round 2

The user chose **option 3: a settable list of modes** for the scope of the trigger (Q-1): the trigger
arms only in a buffer whose major mode is in a settable list, default `(lisp lisp-interaction)`; a
variable the init file can change (`completion-at-point-modes`) and one defun to set it
(`completion-at-point-modes-set`), beside `completion-at-point-trigger-set`. Q-2 stands as built
(leave). The rows of the decision — the list answered, the pause armed only in a buffer whose mode is
in it (fundamental arms nothing), the popup fires in a buffer of lisp mode and does not fire in a
buffer of markdown mode, the list set to markdown alone fires there and not in lisp — were **SEEN RED
on the head `f7a416ab`** (`red-modes-and-walk-1.log`: the modes rows red for the absent names, the
markdown row red for a popup that fired where the decision says none does) before the change. The
fix: `cap-modes` (the default of the decision), the arming check
`(member (major-mode-get) cap-modes)` in `completion-at-point-maybe-trigger`, the getter and the
setter exported; the reference entries and the manual's trigger sentence; the inventories (393:
1722 → 1724, the 429 group of the piece +2). The rows red first and green after; the mutants of the
round: the arming unconditional again, the list built empty. The key `M-/` is NOT scoped by the
list: the decision scopes the trigger arming alone.

**Round 3, the verdict (2026-12-22, the grader 17:44:50, the head `f24c3d61`): `GRADE: 9/10` — the
bar.** Every criterion C-1 to C-10 MET, C-11/C-12 deferred; seven findings, all MINOR, none touching
what the code does: the entry of `completion-at-point-next` (the answer at an edge is the number of
the rows, only a stale session answers nil), the entry of `completion-at-point-maybe-trigger` (it did
not name the list of modes), the comment and the titles of 429 (the 1721 → the 1724), the comment of
the frozen list (piece 1's sentence cut), the census of the spec (3 primitives, 22 defuns), the
beforeEach of the client file without a limit of its own (a red of the load is not the piece's), and
the evidence logs taken before the head changed the inventory files. The grader checked standing: the
fire reads `popup-at-point-open-p` (the walk seen red), the list of modes (the rows seen red), C-7 at
the head (21/22/21 ms; C-n adds 1 ms, the printable key 0 ms). The MINORs were fixed in the commit
after the verdict; the inventory readers, the piece rows and the client rows green at the head
`4031c08f` (`round-3-inventories-at-head.log`, `round-3-piece-at-head.log`, `round-3-client-at-head.log`).
Tokens: prompt 51,378 / 12,845; verdict 4,836 / 1,209 (bytes / 4); coach none (0) — the loop stops at
the first 9.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

- (to be written at the end)
