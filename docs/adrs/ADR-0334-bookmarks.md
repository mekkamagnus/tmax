# ADR-0334: File-backed bookmarks (bookmark.el shape) (#273)

## Status

Accepted

## Context

Named bookmarks on the user's Emacs prefix (`SPC b j/m/l/d/r`), persisted
at `~/.config/tmax/bookmarks`. The design questions: how prompts work
without a sync `read-string`, how to store a location whose file does
not exist yet, and how a destructive action stays safe when the
minibuffer preselects its first candidate.

## Decision

- **All prompts are the async `completing-read`** (SPEC-116 shape) with a
  NAMED completion table. Tables return a `(hashmap "category" …)` on
  the metadata action and **hashmap candidates** (`value`/`display`/
  `annotation`/`metadata`) otherwise — a bare string list is rejected
  by the minibuffer. Because the prompt is async, state that must cross
  it (the rename's old name, the delete's name) rides a pending defvar
  that the accept handler consumes.
- **The state var and its accessor have different names**
  (`bookmark-state` / `(bookmark-records)`): a defvar and a defun of the
  same name collide, and `nil` is never a valid state — an empty set is
  `(list)` (nil poisons `length`/`reverse` callers). Every accept
  handler calls `bookmark-load-once` itself, so direct entry after a
  reset cannot observe an unloaded set.
- **Realpath is graded.** `file-realpath` collapses every failure to
  `""`, making ENOENT indistinguishable from EACCES/ELOOP. A new
  `file-realpath-graded` returns `(path nil)` or `("" CODE)`:
  ENOENT → the ABSOLUTE LEXICAL path (resolved against the editor's
  cwd via a new `editor-working-directory` builtin — never HOME, never
  left relative); any other code → the set is refused, no record.
- **Writes are synchronous.** `write-file-content` returns a promise in
  async mode whose rejection escapes `condition-case`, so the SPEC's
  named failure message could not be set. A `write-file-sync` builtin
  makes the failure a catchable `Left`.
- **The save's own verdict decides the status.** `bookmark-commit`
  runs the write and returns the resulting status; a mutator's success
  message must not clobber a save failure. (An earlier attempt sniffed
  the status line and mistook a PREVIOUS failure for the current one.)
- **One confirmed delete path.** `SPC b d` and the bmenu's `d` both
  funnel through `bookmark-delete-confirm` → `bookmark-delete-yes`.
  The y/n table lists **n first**, so the preselected bare Enter
  cancels — never deletes (the stagehand rule).
- **Free-form prompts offer a candidate only for an exact name.**
  `minibuffer-accept` returns the SELECTED candidate's value whenever one
  exists and ignores the typed input. A table that offered prefix matches
  on the set and rename-to prompts therefore replaced what the user
  typed: a bare Enter on the pre-filled default `a.txt` (with `a.txt2`
  bookmarked) repointed `a.txt2`, and typing `note` overwrote `notes`.
  The free-form `bookmark-name-table` yields a candidate only when the
  input IS an existing name, so the typed input always wins.
- **Empty input cancels on every pick prompt.** The same rule bit the
  jump, delete and rename-from prompts from the other side: with
  require-match on, the minibuffer preselected the first bookmark and a
  bare Enter acted on it (it jumped; it advanced to the next prompt), so
  the spec's "empty input → cancel" was unreachable by keys. Those
  prompts now run with require-match OFF over `bookmark-pick-table`,
  which yields nothing until a prefix is typed: a bare Enter delivers
  the empty input to the accept handler, which cancels; a typed prefix
  offers its matches and Enter takes the selected one; a typed unknown
  name closes the prompt with "no bookmark named". The shared
  minibuffer preselection is untouched (the y/n confirm relies on it).
- **The trailing row is addressable.** A newline-terminated file has a
  trailing empty row, and `G` lands on it; a bookmark set there records
  `line = buffer-line-count`. The jump clamps only when `line >
  buffer-line-count` (a row that does not exist), so that bookmark
  round-trips silently instead of reporting "file shorter" on an
  unchanged file.
- **The list is a snapshot.** `*Bookmark List*` draws a copy of the
  records (`bookmark-bmenu-rows`) and `d`/`r`/Enter read that copy, so an
  action always targets the row the user sees. Mapping the cursor row
  onto the live set acted on a different record whenever bookmarks
  changed after the last render. A row whose bookmark is already gone
  only refreshes the list. The list text does not live-update while
  bookmarks change elsewhere; it refreshes on open, after every action,
  and on `g` (there is no buffer-switch hook, and adding one to a hot
  path is out of scope).
- **An action runs only if the row on screen still shows its record.**
  The buffer's read-only flag guards a handful of primitives: `D`, `J`,
  `p`, `cw`, `dd` edit a flagged buffer regardless (a pre-existing,
  editor-wide gap — every read-only buffer is exposed; filed as #341).
  An edited list
  could therefore show one record and act on another. `d`/`r`/Enter now
  compare the cursor row's text with the record's rendered row; on a
  mismatch the list is redrawn and nothing is acted on. For feedback
  rather than correctness, the editing keys that ignore the flag are
  bound in the list to a refusal.
- **The jump key is bound as `Enter`.** The editor normalises CR and LF
  to the key name `Enter`; a binding spelled `RET` can never fire.
- **`bookmark-set` refuses before prompting** when the buffer has
  nothing to bookmark (no file, or an ambiguous path).
- A rename collision sets the status and reopens the prompt with the
  reason (the issue's "collision → status, retry"). Updated and renamed
  records keep their list position, and the cursor keeps its row after
  `d` (clamped), so the list does not reshuffle under the user. Paths
  under the home directory are shown as `~/…`.
- **The phantom trailing line** counts in `buffer-line-count`; the
  jump's "file shorter" clamp targets the last REAL line.

## Consequences

- Four small T-Lisp-visible primitives were added: `user-config-dir`,
  `editor-working-directory`, `write-file-sync`, `file-realpath-graded`.
  Adding API surface means refreezing the CHORE-44 static inventory in the
  same branch (ADR-0319): `.chore44-baseline/api-names-static.txt` went
  440 → 444, and the AC7.1 count anchor with it. The full `test:unit` run
  is what surfaced this — the targeted suites cannot see an inventory
  guard.
- The accept handlers RETURN the resulting status (both tmax-use legs
  read it) — pinned by a test after a refactor briefly returned the
  verdict instead.
- The daemon-restart criterion is a `*.tmax-use.ts` test (two
  `TmaxInstance.launch`es over one isolated HOME): the YAML playbook
  schema has no restart action. Mutation-proven — disabling the write
  fails it, and an injected failure leaks no daemon.
- **That test must pass a private `socketPath` to every launch.** Without
  one, `TmaxInstance.launch` uses the default daemon socket and its
  pre-cleanup unlinks it, detaching whatever editor owns it — the first
  version of the test did this to a live editor (see `docs/learnings.md`).
- **Both tmax-use legs drive the bookmark flow with real keys**
  (`rules/testing.md`: a tmax-use e2e test sends real keys). The first
  versions called the accept handlers through eval — the same blind spot
  the unit tests had. The restart test closes its daemons and removes its
  temp dirs from one `finally`, so a failure anywhere (before, between or
  after the two launches) leaves nothing behind — verified by injecting
  failures at each point.
- Out of scope, recorded: a bookmark whose path is a directory still
  jumps (it opens a "new file" buffer on the directory).

## Lessons

- **An export block's closing `))` seals the module silently.** Every
  later defun becomes top-level; unqualified calls still work through
  the unique-export fallback, so nothing fails — until a name is
  referenced that the fallback cannot resolve. The fix is a STRUCTURAL
  check (every defun at depth 1), not a balance count.
- Test helpers that switch buffers (`*Messages*`) must restore the
  original buffer, or later steps act on the wrong one.
- On macOS `/var` → `/private/var`: compare paths against the value the
  system under test itself reports (the editor's cwd), not `realpath` of
  a fixture.
- **Handler-level tests cannot see live-path bugs.** Every test called
  the accept handlers and list commands directly, so a dead `RET`
  binding, a prompt that discarded the typed input, and rows that acted
  on the wrong record all passed. Drive prompts and list keys with real
  `handleKey` calls, then prove each new test bites by reverting the fix
  (a mutation probe) — all five reverted fixes here turned their tests
  red.
- **A balance check cannot see a mis-nested form.** Two wrong closers
  cancelled out and the parser accepted the file while a `cond` ended
  early. The check that matters is structural: every defun at module
  depth 1. And when counting closers by hand, the `)` after a final
  call's last argument closes the CALL — the enclosing forms need their
  own.
- **A check that cannot fail is not a check.** The row-integrity check
  shipped mirrored (`(reverse state)` as a "copy" pairs row 0 with the
  last record); only running it against real keys showed every action
  being refused. And a cleanup-finally "verified" by an injection script
  that silently injected nothing proves only the pass path — read the
  run's exit status and the injected message, not just the before/after
  snapshot.
