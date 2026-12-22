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

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

- (to be written at the end)
