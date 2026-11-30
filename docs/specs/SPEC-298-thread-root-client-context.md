# SPEC-298 — fikra thread roots resolve from the client's working context

## Goal

A daemon whose process cwd is dir A, serving a client editing in dir B,
must put every thread artifact under B's `.tmax` — never A's. The thread
root resolves against the **client's working context**, and every
consumer reads the root persisted on the thread record (a single source).
Records from before this fix keep the daemon-cwd resolution and are
labelled legacy; old threads are never silently re-targeted.

(The issue is a bug; this spec records the normative contract and the two
round-5 residuals that closed it. The main mechanism landed earlier —
ADR-0292.)

## Normative

### Root resolution

- The client's working context is the current buffer's file directory
  when a file buffer is attached, else the connected client's launch
  directory, else the daemon cwd (embedded editors).
- `fikra-thread-init` detects the root from that context and loads (or
  creates) the main thread; mkdir and the event log follow the RECORD's
  root.

### Records and legacy

- A record's persisted `context-dir` is the authority: present → the
  root re-resolves from it on every load. If that cannot be done — the
  directory no longer exists, or the path is not a directory — the
  record keeps the root it was read from. It is never moved, and the
  load never throws.
- **The context is the authority only while it points at the project the
  record lives in** (the review before landing, 2026-11-29). When it
  resolves to ANOTHER root than the one the record was read from — a
  project folder copied with its `.tmax`, a record an earlier bug left
  behind — the record keeps the root it was read from, exactly like a
  legacy one. Before, the load took that other root, and the thread's
  next save overwrote the other project's own same-named record. The
  persisted context is left as it is: nothing is rewritten that the
  editor does not understand.
- A record **without** `context-dir` is a pre-#298 record: it is flagged
  legacy, its seeded context is cleared so a save can never re-target
  it, and it **keeps the root it was read from**. The pre-fix code filed
  these records under its daemon cwd, so a record under the daemon cwd
  root resolves there — the legacy daemon-cwd resolution. It is never
  re-resolved against the *current* daemon cwd. When that differs (a
  daemon started in A serving a client in B, where B has pre-fix
  threads), the old rule moved B's thread onto A's root, and the next
  save overwrote A's own same-named record — every project has a `main`.
- **The outcomes of reading a file, and what becomes of the file** (the
  review of 2026-11-29, round 9). The load never throws on a record. A
  read that is not certain is never a proof that there is nothing to keep:

  | What was found | What the door answers | The file |
  |---|---|---|
  | no file | — | a fresh record may be written |
  | a text that is not JSON | no record | replaced by the next save |
  | a text that was read and holds no object: empty, a bare value, an array with entries | no record | replaced by the next save |
  | the text could not be obtained: not UTF-8, a file the editor may not read, a directory in its place | unusable | **kept** |
  | JSON, but the reading failed (a value nested deeper than the reader converts) | unusable | **kept** |
  | a known field twice, or of another shape | unusable | **kept** |
  | sound | usable | the editor saves its state there |

  "No record" is the rule of the issue: such a text holds nothing to keep,
  and the thread recovers in place. Everything the editor could not
  inspect is kept as it is. (The JSON reader gives the empty list for `[]`
  and for `{}` alike: both are an object with no fields.)
- **ONE VALIDATOR AT ONE DOOR** (the user's decision of 2026-11-29).
  Every thread record passes through one function when it enters the
  editor, `fikra-thread-record-open` — the loader (`fikra-thread-load`,
  for init and for the lazy load), the row loader
  (`fikra-thread-load-row`, for the thread list and the workflow lookup)
  and the archive lookup (`fikra-thread-archived-p`) — and nothing else
  reads a record. It reads the TEXT of the record with one reader that
  loses nothing (see "a field twice" below) and checks the whole record —
  that one tree — against ONE table, `fikra-thread-field-shape` (the
  check of the tree is `fikra-thread-record-validate`): each field the
  editor knows, with the shapes its value may have.

  | Shape of the value | Fields |
  |---|---|
  | a string | `id`, `context-dir`, `backend`, `session-id`, `runtime-mode`, `worktree`, `worktree-base`, `interaction`, `workflow` |
  | a finite number | `turn-count`, `last-at` |
  | a flag: `true`, `false`, or the string `"true"` / `"false"` | `archived`, `merged-via-patch` |
  | one of the five states of a thread: `idle`, `running`, `error`, `interrupted`, `confirming` | `status` |
  | a list of strings | `trust` |
  | a list of entries, each a hash-map or a list of (key value) pairs, every key and every value a string, no key twice | `approval-allow-list` |

  Absent and JSON null are no value, for every field. A field the editor
  does not know is neither read nor refused. The status is not any string:
  the state machine knows five states and refuses a transition from any
  other, so a record with another status is refused, and the setter does
  not write one.
- **Every accepted value survives the editor's own writer.** A value of a
  field's shape that the writer cannot carry back is not a value of the
  field: a number out of range (`1e400`) reads as infinity and would be
  written back as null, so the row says a finite number. What is held is
  the form the file carries: the two zeros are one zero; an allow-list
  entry is held as the list of (key value) pairs a reload gives, whether
  it came from a record or was made as a hash-map; a flag is held as t or
  nil. One function converts (`fikra-thread-value-normalize`), and the
  door and the setter both call it. The writer (`json-encode`) builds its
  objects without a prototype, so a key such as `__proto__` is written.
- **A field twice is refused.** A field the editor knows that is written
  twice — in the record, or a key twice inside one of its entries — makes
  the record unusable, whatever the two values are: two good ones, a good
  one and a bad one, in either order, a null first. The editor cannot say
  which of two values the file means, so it reads neither. This holds
  whatever form the text has: an object or an array of pairs, at the top
  and inside an entry. A key twice under a field the editor does not know
  is that field's business: the record stands.
- **The door reads the text with one reader and checks one tree.** The
  plain JSON reader parses with `JSON.parse`, which keeps the last member
  of a repeated key; it cannot show the other. The door therefore reads
  with `json-read-keeping-duplicates` (a new primitive): the same reading,
  with every member of an object as its (key value) pair and a repeated
  key as two pairs. That reader has three answers, and the door keeps them
  apart: a reading; nil for a text that is not JSON; and a hash-map with
  the key `reader-failed` for a JSON text the reading failed on — no JSON
  text reads as a hash-map. A byte-order mark at the start of the text is
  the encoding's, not the record's: the door's reader looks past it, so a
  record saved with one is a record. The door stands on that one tree. It does not stand on
  two descriptions of the record at once (the text's keys beside the
  tree's pairs): the two disagree about where a key sits when the record,
  or a value, is an array of pairs — an array is not an object and has no
  key of its own.
- **A record with one field of another shape is unusable as a whole.** No
  reader sees any field of it — not the fields of the right shape either.
  For that session the thread is a fresh one, marked `unusable`, and the
  status line says: "Fikra: the record of thread <id> cannot be read and
  was left as it is; nothing is saved to it". The file is preserved as it
  is: the save and the session-id writer write nothing to it. The record
  is read again the next time the editor loads the thread. A record is
  never moved, whatever its shape.
  (The archive lookup reads the live state of a thread loaded this
  session, focused or not, as the thread list does for its other fields;
  it reads the record only while the thread is not loaded.)
  Six grading rounds before this decision each found the next field of
  the wrong kind that reached a reader and made it throw. Each round
  checked one more field and left the other readers as they were. One
  door closes the class: a reader can no longer meet a value the table
  has not checked.
- **The same table where the editor writes.** A field of a thread's live
  state is written in one way (`fikra-thread-state-set!`), which refuses
  a value of another shape than the field's row. Every write goes through
  it: the loader's, the child creator's, and the callers of
  `fikra-thread-set-field`. So a reader of a live state sees only checked
  values, like a reader of a record. An accepted value is stored in the
  editor's form by the ONE conversion the door uses too
  (`fikra-thread-value-normalize`): a flag set to `false`, to `"false"` or
  to `"true"` in a live state means at once what the same value means in a
  record. A record is written by one function (`fikra-thread-write-record`),
  for the save and for the session-id writer alike, with the fields of the
  table.
- **TOTAL ACCESSORS.** A function that reads a field of a record, of a
  row or of a live state returns no value for a wrong kind instead of
  throwing. `fikra-thread-field-typed` and `fikra-alist-get` are the total
  reads; the status, turn-count, session-id and path accessors, the
  workflow lookup, the trust query, the runtime mode, the thread list's
  row helpers and the allow-list matcher use them or check the kind
  themselves. A wrong kind reads as the field's default. A cell the
  validator missed would degrade; it would never throw.
- **What the T-Lisp JSON reader cannot tell apart**, and what the
  validator does about it (read from `src/editor/tlisp-api.ts`):
  - an empty object and an empty array both read as the empty list. The
    validator cannot refuse one and take the other. The empty list is a
    value of the two list fields, and is refused for every other field.
    The writer writes it back as an empty array, so `{}` becomes `[]`;
  - an object and an array of two-element arrays whose first element is a
    string read the same: a list of pairs. An allow-list entry written as
    an object and one written as such an array are both taken, and the
    writer writes an object;
  - JSON null reads as nil, the same as an absent field: no value, never
    refused;
  - JSON false is a value of its own, not nil. It is refused everywhere
    but the flag fields, where it reads as no (the editor holds a flag as
    t or nil; the strings "true" and "false" are a flag in a record
    written by hand, and read as one);
  - a key that is written twice reads as its last value, because the
    reader parses with `JSON.parse`. The door's own reader
    (`json-read-keeping-duplicates`) reads the text again without that
    loss and gives every member as a pair. If it could not read a text
    that the plain reader reads as an object, the door refuses the record
    rather than replace it.
  A value on disk after a save is what the editor's own JSON writer makes
  of what it read.
- A child thread inherits its parent's project: the parent's context, or
  — for a legacy parent — the legacy flag on the parent's root.

### Residual 1 — the parent exists before its fields are read

`fikra-thread-new` must initialise the parent thread BEFORE reading the
parent's `context-dir` / `legacy` fields. A child created as the **first**
fikra operation of a session is a child of the (implicitly initialised)
main thread exactly like any other: with the client's context when the
parent has one, flagged legacy when the parent is legacy.

Backend inheritance is **unchanged**. A thread that was already focused
passes on its own `backend` field. An implicitly initialised parent never
chose a backend, so a first-operation child takes the session's ambient
selection, exactly as it did before this fix.

### Residual 2 — an unloaded thread is read from where its record lives

When a thread that is not loaded this session is focused, its record is
looked up under, in order:

1. the **current** context's root — the current project's own thread
   wins;
2. failing that, a root this session has already **established** (the
   distinct roots of the threads loaded in the registry, in registry
   order);
3. failing that, the thread is genuinely new and is born in the current
   context, exactly like init.

A thread of the session's earlier project, focused after a mid-session
context change, is therefore loaded from its real record — never minted
fresh under the new context.

**A record's context always resolves to the record's own root.** When the
record is found under another project's root, the load is seeded with a
context that resolves to that root, never the current one. A readable
record carries its own `context-dir`, which wins. One with **no record**
falls back to a fresh default: it recovers in place, under the root it was
found at — and an **unusable** one gets the fresh record the same way,
with that root for its context; nothing is saved to it. Seeding the
default with the current context gave a record whose root and context
belonged to two different projects; one save then stamped the new project
onto the old record and the next load moved the thread there. Under the **current** root the default is seeded with the
current context, as before.

Whatever its shape, a record reached this way is never moved and never
throws: a legacy one stays under the root it was found at, one whose
context directory is gone stays there too, one with no record in its text
recovers in place, and one that is unusable — a field of another shape, a
text that could not be obtained, a reading that failed — is left as it
is. The same holds on the current-root path — the loader
is one function, and its rules do not depend on how the record was found.

## The end: the door takes the path, and one reading tells absence from an unreadable record

THE USER'S DECISION (2026-11-30, at the cap of the second count of rounds), in
the words the lead gave it: "298 WAITS for the door of the gate: the open
question of 298, to tell a record that is not there from one that could not be
read, is the same class the gate is closing with one atomic write." And: "the
validator takes the path itself and one reading tells absence from an
unreadable record".

Why this part exists. Round 10 of the first count found the last open defect
of the issue: `fikra-thread-load` asked `file-exists-p` whether a record was
there before it handed the text to the door. That question answers false for a
record that is not there AND for one the editor cannot see (a folder it may
not search, a file where a folder should be, a dangling link). With a sound
record inside a folder set to mode 0, focusing the thread made fresh state,
and the next save replaced the record. The door was one validator for the
text; the question that stood before it was not asked at the door, and it
collapsed two different answers into one. The coach of that round named the
class: an uncertain answer of the file system is taken for a proof of absence.

### The validator takes the path

- **E1.** `fikra-thread-record-open` takes the PATH of the record, and makes
  the whole decision: what the file system says of that path, the reading of
  the text, the check of the tree against the table. It answers one of five:
  - `(list "usable" <fields>)`: an entry is there, its text was read, and the
    record is sound. `<fields>` is the record as the editor holds it;
  - `(list "unusable")`: an entry is there, the text could not be obtained or
    the reading failed or the record fails the table. Nothing of it is read;
  - nil: an entry is there, its text was read, and it holds no record (it is
    not JSON, or it holds no object). The rule of the issue: the thread
    recovers in place, and the next save replaces the text;
  - `(list "absent")`: the file system says SURELY that nothing is at the path;
  - `(list "unreadable")`: the file system says an entry is there, or the
    editor cannot tell whether one is, and the text could not be read.
- **E2.** No caller asks a question of the file system above the door. Not
  `file-exists-p`, not `read-file-content`, not `file-stat`: the loader
  (`fikra-thread-load`, for init and for the lazy load), the row loader
  (`fikra-thread-load-row`), the archive lookup, the root lookup under the
  current root and under an established root (`fikra-thread-record-p`), and
  `fikra-thread-free-id` use the door's answer and nothing else.
- **E3.** The door stands on ONE reading. The text is read once, inside the
  door, from the path; the tree it checks is the tree of that text; the
  fields it answers are read from that tree. A caller never hands the door a
  text. (Grading rounds 7 and 8 each found the door standing on two
  descriptions of the record that disagreed; with the path as the only thing
  that crosses the door there is one.)

### One reading tells absence from an unreadable record

- **E4. "Surely absent" is an answer of its own**, and only this one permits a
  fresh record: the folder that would hold the record was listed, and the
  name of the record is not one of its entries — or that folder is itself
  surely absent, asked the same way up to the root. Every other answer of the
  file system — a folder that cannot be listed, an entry whose name cannot be
  read, a file where a folder should be, a link that cannot be followed — is
  "the editor cannot tell", and the door answers "unreadable".
- **E5. What follows from each answer:**

  | The door answers | The thread | A writer |
  |---|---|---|
  | usable | is loaded whole | saves there |
  | nil (no record) | recovers in place, a fresh record | replaces the text |
  | absent | is new | writes a fresh record there |
  | unusable, unreadable | is **unusable**: no field, not archived, no workflow match; the root lookup STOPS at that root and does not fall through to another; a new thread is not given that id | neither the save nor the session-id writer writes it; the file is kept byte for byte, and so is whatever stands in the way |

- **E6. A candidate id whose record or event log the editor cannot tell about
  is not free.** `fikra-thread-free-id` skips it; `fikra-thread-new` never
  loads an uncertain record, never wires an event log over an uncertain one,
  and never saves there.
- **E7. The primitive.** The reading that tells absence from an unreadable
  entry is THE DOOR OF THE CLASS the gate builds (one TypeScript primitive
  on main). 298 waits for it: it is used as it is, and nothing of this part is
  built until the lead says the primitive is on main. Until then this branch
  holds the failing tests of this part and nothing else of it.

### The witnesses of this part

`test/unit/fikra-thread-record-path.test.ts`. Each test of the end says in its
title that it is red first; each is seen to fail for its reason before the
primitive is used:

- THE DOOR TAKES THE PATH: a sound record at a path → usable; a record whose
  status is no state of the machine → unusable (the status is not any string:
  round 8 found such a status taken); a repeated key inside an entry of an
  array-of-pairs record → unusable, and a key twice under an unknown field →
  usable (the two descriptions that disagreed in round 8; they must agree at
  the one door that reads the file itself); a text that holds no record → nil.
- ONE READING: surely nothing at the path → absent; a folder that cannot be
  searched → unreadable; a file where a folder should be → unreadable; a
  dangling link at the record's name → unreadable; a file the editor may not
  read → unusable. (One test of this part passes at the commit that writes it, for
  the wrong reason, and says so in its title: a path is no JSON, so the door
  answers nil today where a text that holds no record must answer nil.)
- THE FINDING OF ROUND 10, on the real paths: a sound record in a folder set
  to mode 0, under the current root and under an established root — the thread
  is unusable, the root lookup does not fall through, and after the access is
  restored neither writer has changed the record, byte for byte.
- A CANDIDATE THAT IS NOT FREE: `fikra-thread-new` over a candidate whose
  record, or whose event log, is behind a folder that cannot be searched.

## Completion criteria

- [x] Repro: daemon cwd = A, client context = B → thread root, log and
      diff artifacts land under B; nothing is written into A
- [x] Legacy: a record without `context-dir` under the daemon cwd root
      resolves there and is labelled legacy in the thread list
- [x] Legacy, another project's root: such a record stays where it lives
      on either path — the daemon cwd's own same-named record is never
      overwritten, and a save leaves it legacy
- [x] Buffer-file context: an attached client with a file open in C
      threads against C
- [x] Residual 1: a child created as the first fikra operation carries
      the parent's client context, persists it, and reads back as the
      same non-legacy thread after a restart; with a legacy main on disk
      it inherits the legacy flag; and it still inherits the session's
      ambient backend
- [x] Residual 2: focusing an unloaded thread after a mid-session
      context change loads it from its established root (history intact,
      nothing minted under the new context); a genuinely new thread is
      still born in the current context; the current project's own
      same-named thread takes precedence
- [x] Residual 2, no record: a record whose text holds no object, found
      under an established root, recovers with a context that resolves to
      that root — in memory, after a save, and after a restart; nothing is
      minted under the current context. The same record under the current
      root still recovers in the current context
- [x] The loader never throws on a record and never moves one: a record
      that is not an object, and one whose context directory is gone or is
      not a directory, each recover in place on both paths
- [x] The thread list, the row loader and the workflow lookup survive
      records that are not objects and records that cannot be read as
      text (invalid UTF-8, unreadable, a directory in place of the file),
      on the current root and after a switch to another project's thread —
      and such a file is KEPT: nothing is saved over it
- [x] THE OUTCOMES OF READING A FILE: each one through every door — a
      text that is not JSON and one that holds no object are replaced; a
      file whose text could not be obtained, a JSON text whose reading
      failed (a value nested deeper than the reader converts, under an
      unknown field and under a known one) and a record with a bad field
      are kept byte for byte
- [x] VALUES THE WRITER CANNOT CARRY BACK: a number out of range, in both
      directions, is refused for every field at the door and by the
      setter; the two zeros are one; an entry with a `__proto__` key, a
      lone surrogate, or the empty string for key and value is taken and
      read back as it was held; an entry is held in one form
- [x] ONE DOOR: every field against every shape, through the validator
      alone and through each door (the loader, the lazy load under an
      established root, the row loader, the archive lookup); every reader
      and both writers are then called and none throws; the record files
      are byte for byte as they were and no project file changed, was
      removed or was added
- [x] A FIELD TWICE: every field with five pairs of values, as an object
      and as an array of pairs, is refused at the door; through every door
      the record is left as it is. A key twice inside an allow-list entry
      is refused too, in each form of the record. A key twice under an
      unknown field is not, at any level and in each form
- [x] THE WHOLE MATRIX: every field against every shape, ALONE, through
      every door — 16 fields × 34 shapes; then every reader, the thread
      list and every writer are called; a refused record is byte for byte
      as it was, a taken one reads back as what the editor holds, and no
      other file changed
- [x] THE STATUS IS A STATE: a status outside the five states is refused
      at the door and not written by the setter
- [x] ONE CONVERSION: each flag field set to each of its accepted forms
      means the same live, in the file and after a reload; the setter
      refuses a value of another shape and leaves the field as it was
- [x] TOTAL ACCESSORS: the readers answer no value for a wrong kind, and
      the setter does not write a value of another shape than the field's
      row of the table
- [ ] THE END, E1: `fikra-thread-record-open` takes the path and answers
      usable, unusable, nil, absent or unreadable — each seen at the door
- [ ] THE END, E2: no question of the file system above the door — the
      loader, the row loader, the archive lookup, the root lookup under
      either root and the free id use the door's answer only
- [ ] THE END, E4 and E5: a record behind a folder that cannot be searched is
      unreadable and kept, under either root; the root lookup does not fall
      through; neither writer writes it — byte for byte, after the access
      is restored
- [ ] THE END, E6: a candidate whose record or event log cannot be told
      about is not given to a new thread

## Boundary

IN: `src/tlisp/core/fikra/thread.tlisp` (`fikra-thread-record-open`,
`fikra-thread-record-validate`
and its table, `fikra-thread-load`, `fikra-thread-load-row`,
`fikra-thread-new`, `fikra-thread-state` + the record-root lookup and its
load context, the one setter and the one writer), the total readers in
`workflow.tlisp`, `modes.tlisp`, `threads.tlisp`, `backend-claude.tlisp`
and `backend-pausing.tlisp`; the regressions in
`test/unit/fikra-thread-context.test.ts` (27 tests) and the matrix in
`test/unit/fikra-thread-record-safety.test.ts` (49 tests; about 700
records through every door); the primitive `json-read-keeping-duplicates`
(`src/core/json-keeping-duplicates.ts`,
`test/unit/json-keeping-duplicates.test.ts`; the API inventory is
re-baselined for it, 454 → 455).
OUT: daemon-restart recovery of in-flight turns; moving or upgrading
legacy records to carry a context; the threads-list UI; fields the editor
does not know (they are not read, and the writer does not write them
back).
