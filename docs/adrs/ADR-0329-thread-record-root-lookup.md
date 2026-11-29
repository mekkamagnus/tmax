# ADR-0329 — fikra thread records: where an unloaded thread is read from, and what the loader may do to a record

**Issue:** #298 (round-5 residuals) · **Spec:** [SPEC-298](../specs/SPEC-298-thread-root-client-context.md)
**Status:** accepted · **Date:** 2026-11-24 · Extends ADR-0292, and amends one of its rules

## Context

ADR-0292 moved the thread root from the daemon cwd to the client's
working context. Two defects survived it (the round-5 grading of the
original arc), both reproducible on main:

1. **A child created as the first fikra operation lost its project.**
   `fikra-thread-new` read the parent's `context-dir` and `legacy`
   fields in `let*` bindings that ran BEFORE the binding that
   initialises the parent. With no thread focused yet, both read as
   nil; the child was saved with a null context and, on its next load,
   met the "no `context-dir` means pre-#298" rule: flagged legacy —
   filed as an old thread.
2. **Focusing an unloaded thread after a mid-session context change
   minted a fresh record.** `fikra-thread-state`'s lazy path resolved
   an unloaded id from the *current* context only. The session's
   earlier project's thread did not exist under the new root, so a new,
   empty thread was created there, shadowing the real one.

Two adversarial verify-gate rounds on the first version of this change
then found three more defects, each reproduced by execution:

3. **The loader moved records.** The new lookup hands the loader a record
   from another project. The loader's legacy branch resolved every
   record without a `context-dir` against the *current* daemon cwd, so
   that record was re-filed there — and its next save overwrote the
   daemon cwd project's own same-named record. The same branch did the
   same on the current-root path. That hazard predates this change, and
   the ordinary case needs no rare id: every project has a `main`.
4. **Two record shapes made the load throw.** A `state.json` holding a
   bare number, and a persisted context directory that no longer
   exists. A throwing load left the focused id stuck. Both weaknesses
   predates this change on the current-root path; the lookup made them
   reachable for other projects' records.
5. **A "dead" fallback was not dead.** Initialising the parent first
   made the ambient-backend fallback in `fikra-thread-new` unreachable
   *in the new code*, and it was removed. On main it was reachable, and
   a first-operation child stopped persisting the session's backend.

## Decision

- **The parent exists before any of its fields is read.** In
  `fikra-thread-new` the (conditional) parent init comes before the
  `parent-*` reads. **Backend inheritance is unchanged**: a thread that
  was already focused passes on its own `backend`; an implicitly
  initialised parent never chose one, so the child takes the session's
  ambient selection, as before.
- **An unloaded thread is read from where its record lives**, in a fixed
  order:
  1. the current context's root — the current project's own thread wins
     (thread ids are per-project short names such as `fix-2`);
  2. else a root this session has already established — the distinct
     roots of the threads in the in-memory registry, in registry order;
  3. else the thread is genuinely new and is born in the current
     context (unchanged behaviour).

  The record's own root remains the single source for mkdir and the
  event log.
- **A record's context resolves to the record's own root.** The loader
  takes a root and a context separately, so the context it is seeded
  with must agree with the root it was given. When the lookup finds the
  record under a root other than the current one, the load is seeded
  with a context that resolves to the found root.
- **A legacy record keeps the root it is read from.** This amends
  ADR-0292, which re-resolved a record without a `context-dir` against
  the current daemon cwd. The pre-fix code filed those records under its
  daemon cwd, so "where the record lives" already is the legacy
  daemon-cwd resolution for every record under that root — the answer is
  the same. Wherever the daemon cwd has since changed, the old rule was
  wrong twice: it moved another project's thread, and its save destroyed
  the daemon cwd project's same-named record. The record is still
  flagged legacy and still never receives a context, so it can never be
  re-targeted.
- **Readable means parsed to an object.** Anything else — absent, empty,
  not JSON, a bare number, an array with entries, or not text at all
  (invalid UTF-8, unreadable, a directory in its place) — is an
  unreadable record and becomes a fresh default in place.
- **A context directory that cannot be re-resolved does not move a
  record.** When the persisted `context-dir` no longer exists, or is not
  a directory, the record keeps the root it was read from. T-Lisp has
  `file-exists-p` and no directory predicate, so the re-resolution is
  guarded as well as checked.
- **The loader never throws on a record.** These rules do not depend on
  how the record was found: the same answers on the current-root path
  and through the lookup. The thread list and the workflow lookup read
  records through a second loader, `fikra-thread-load-row`; it follows
  the readable rule too and answers nil for anything that is not an
  object — including a file it cannot read as text, which it must
  never hand to the JSON reader. After a switch to another project's thread the list is rooted
  in that project, so the lookup widened what that loader is handed.

## Consequences

- A first-operation child is a normal child: it carries the client's
  context (or the legacy flag when the implicit main is a legacy record)
  and survives a restart as the same thread.
- The implicit-init path (no thread focused, id `main`) is unchanged:
  with an empty registry step 2 has nothing to consult and step 1 is
  the previous lookup.
- **A behaviour change versus main, deliberate:** a legacy-shaped record
  that is not under the daemon cwd root now stays where it is. Main
  re-filed it under the daemon cwd root, where its next save overwrote
  that project's own record.
- `fikra-thread-root`, the daemon-cwd resolver, has no caller left. It
  is removed from the module and its exports.
- **Known limit:** step 2 only knows the projects whose threads are
  still loaded. Once no thread of the earlier project is in the
  registry, its unloaded threads are not reachable by id alone. With
  several established projects sharing an id, registry order decides.
  The current root is checked first even when the id is also known under
  an established root, and the list and workflow paths pass a bare id —
  they cannot name the root a thread was discovered under.
- An unreadable record under an established root recovers as an empty
  thread of that project. A user now working in another project who asks
  for that id gets the other project's thread, not a new local one — the
  same answer a readable record gives.
- Cost: one `file-exists-p` per established root, only on the lazy
  path — once per thread per session.

## Lessons

- **Red before green, per test.** Two regression tests were corrected
  after the fix went in (one asserted a legacy parent that the setup
  never produced; one expected a fresh thread's state file, which is
  only written on its first save). The re-run that matters is the
  mutation probe: each fix reverted in turn must fail exactly its own
  tests.
- **A mutation that breaks the file is not a mutation.** Replacing a
  call with `nil` dropped three closing parens; the module failed to
  load and every test went red — which proves nothing about the fix.
  A neutralising mutation must keep the structure and still parse.
- **A "control" that fails before the fix is a second facet of the
  bug.** It stays — renamed.
- **A default seeded from two sources can disagree with itself.** The
  first version of this lookup passed the loader the found root together
  with the *current* context. Every readable record masked it, because a
  record's own `context-dir` overrides the seed. Only an unreadable
  record exposed it: root B, context C. When a function takes a root and
  a context separately, pin the invariant — context resolves to root —
  with a test that reaches the fallback path, not only the happy one.
- **New reachability is a new input class.** The lookup made other
  projects' records reach code that had only ever seen the current
  project's. Every shape that code mishandled became a defect here. When
  a change widens what reaches a function, enumerate what that function
  can be handed — a legacy record, a torn write, a number, a path that
  is gone — and probe each.
- **Probe the unchanged path with the same scenario.** The gate showed
  the lookup re-filing a legacy record. Running that scenario through
  the current-root path, which this change did not touch, showed the
  same overwrite there. The defect was in the loader's rule, not in the
  lookup; fixing it at the source fixed both.
- **Compare a "dead" branch against main, not against the intermediate
  version.** In the new code the fallback had no caller; against main it
  had one, and removing it changed a persisted field. Removing a branch
  is a behaviour change unless main cannot reach it either.
- **A comment is not a measurement.** The registry scan was written with
  nested `if`s on the belief that `and` does not short-circuit. It does:
  `(and nil (length nil))` is nil. Measure before encoding a belief in a
  comment.
- **A test is inside a `describe` only if it sits before the closer.**
  Seven tests were appended after it, indented as if inside, and their
  seventeen temp git repositories were never cleaned up. Check the
  structure with a depth scan and a contained `TMPDIR`, not the
  indentation.
- **"The loader" was two loaders.** The rule "the load never throws on a
  record" was written and tested for `fikra-thread-load`. The thread list
  and the workflow lookup read records through `fikra-thread-load-row`,
  which handed back whatever parsed. When a rule is stated about "the
  loader", find every function that reads the same file.
- **Probe the final tree before the last round, not during it.** The
  final gate round was launched with a list of edge cases for the
  reviewer to try. Running that list first found the two defects above;
  the round was stopped and relaunched on the probed tree. A last
  allowed round is for confirmation, not for discovery.
- **A guard without a test can be removed unseen.** The final gate made
  thirteen mutations in a scratch copy. Twelve were caught by a test. The
  thirteenth removed the main loader's nil guard, and every test stayed
  green: `read-file-content` answers nil for text it cannot read, and no
  test used such a file. A mutation run is the standard for a change of
  this kind — each guard needs a test that goes red without it.
- **A tick is earned by a test, not by the code.** "The row loader
  survives records that are not objects" was ticked after a bare number
  and an array were tested. The neighbouring shape — a file that cannot be
  read as text — threw. When a criterion says "survives records that are
  not X", list the ways a record can fail to be X and test each.
- **A reviewer that crashes is not a pass.** One round of this gate
  reported PASS with an empty gaps list while its reviewer had died on an
  overloaded API. The template turned "no result" into "no gaps". The
  round was discarded and re-run; the re-run found the two defects above.
  Read the notification's failures before its verdict.

## Amendment (the review before landing, 2026-11-29)

What the grading of the replayed branch changed, in its final form. The
second bullet replaces the per-field rules that the earlier grading
rounds of this review had added one at a time; the code they describe is
gone.

- **A context that points at another project does not move the record.**
  A readable record read under project A whose `context-dir` resolved to
  project B took B as its root, and its next save overwrote B's own
  same-named record — what the legacy rule above forbids. The context is
  now the authority only while it resolves to the root the record was
  read from; otherwise the record keeps that root. The persisted context
  is left as it is. This holds for any record, whatever its shape: it is
  never moved.
- **One validator at one door** (the user's decision of 2026-11-29,
  after six grading rounds at 5 of 10). Every thread record passes
  through one function when it enters the editor,
  `fikra-thread-record-open`: the loader, the row loader and the
  archive lookup come there, and nothing else reads a record. It takes
  the text of the record and checks the whole of it against one table,
  `fikra-thread-field-shape` — each field the editor knows, with the
  shapes its value may have: strings, numbers, flags, a list of strings,
  a list of entries whose keys and values are all strings (SPEC-298 has
  the table). A record with one field of another shape is **unusable as
  a whole**: no reader sees any field of it. The thread is a fresh one
  for that session, the file is left as it is, and nothing is saved to
  it. A record that is not an object at all is still replaced in place,
  as before: it holds nothing to keep.
- **The door reads one tree, and a field twice is refused** (rounds 7 and
  8 of the grading, on the door itself). The door first asked a getter for
  each field, so it saw one value of a field that was written twice, took
  the record, and the next save dropped the other value. The first fix
  checked two things: the keys of the text, then the pairs of the tree.
  Round 8 found the two disagreeing. A record — and a value of a field —
  can be an object or an array of pairs; a key of the text belongs to an
  object only, so an array of pairs gave the repeated key no field, and
  the two checks answered differently: a repeated key inside an entry of
  an array-of-pairs record was missed, and the same under an unknown field
  was refused.
  One record has to have one description. The plain reader cannot give
  it: it parses with `JSON.parse`, which keeps the last member of a
  repeated key. So the door reads with a second reader,
  `json-read-keeping-duplicates` — the same reading, with every member of
  an object as its pair and a repeated key as two pairs — and the whole
  check stands on that tree: the walk meets the field twice and refuses
  the record, at the top or inside an entry, in either form; a field the
  editor does not know is skipped with its whole value. The reader is
  tested against `JSON.parse` on a corpus and on five hundred generated
  texts. If it could not read a text that the plain reader reads as an
  object, the door refuses the record; it never replaces it on a guess.
  The getter (`fikra-alist-get`) is total and stops at the first pair
  whose key matches, whatever its value: a later pair is never read.
- **A field with a set of values is not a string** (the matrix of round
  8). The table called `status` a string. The state machine knows five
  states and refuses a transition from any other, so a thread loaded with
  the status "true" could never start a turn: a throw for the user, from
  a value the door had "checked". The table says what the readers need:
  the status is one of the five states, a record with another is refused,
  and the setter writes none.
- **Total accessors.** A function that reads a field returns no value for
  a wrong kind instead of throwing. The readers use `fikra-thread-field-typed`
  and the total `fikra-alist-get`, or check the kind themselves. The reader
  of one allow-list entry (`fikra-pausing-pair-field`) is total on any
  value: a hash-map is asked, a list is read with the total getter, and
  anything else is no entry.
- **The same table where the editor writes.** The one setter of a live
  state (`fikra-thread-state-set!`) refuses a value of another shape than
  the field's row, and one function writes a record
  (`fikra-thread-write-record`). A reader of a live state sees only
  checked values too. Every write of a field of a thread's state goes
  through the setter — the loader's and the child creator's included.
- **One conversion.** A flag has more than one accepted form, and round 7
  found the loader converting it while the setter stored it as it came: a
  flag set to the string "false" in a live state read as yes until the
  next load. `fikra-thread-value-normalize` is the one conversion, and the
  door and the setter both call it. Two paths that accept the same forms
  hand them on through the same function.
- **A loaded thread is read from its live state.** The archive lookup
  used the live flag only while the thread was focused, and read the
  record otherwise. A thread loaded this session is known by its live
  state, focused or not — as the thread list reads every other field of
  its row. The record is read only while the thread is not loaded.
- **An uncertain read is not a proof that there is nothing to keep**
  (round 9 of the grading). The reader answers nil both for a text that
  is not JSON and for a JSON text its conversion failed on — a value
  nested a hundred thousand deep, which `JSON.parse` accepts. The door
  took nil for "no record", and the next save replaced a sound record.
  The same answer was given for a file that exists and whose text could
  not be obtained. Reading a file now has named outcomes, and only two
  of them may replace it: a text that is not JSON, and a text that holds
  no object. The reader has three answers (a reading; nil; a hash-map
  with the key `reader-failed`, which no JSON text reads as), the door
  keeps them apart, and it no longer asks a second reader for evidence.
  The rule of the issue — a text with no object recovers in place — stands
  for what the editor could read and found empty; everything it could not
  inspect is kept. Of the same kind: a byte-order mark at the start of a
  text makes it "not JSON" to the parser, though the record under it is
  sound; the door's reader looks past it.
- **Every accepted value survives the editor's own writer** (round 9). A
  number out of range passed the door and came back as null. A value of a
  field's shape that the writer cannot carry back is not a value of the
  field: the number row says finite. What is held is the form the file
  carries — one zero, an entry as the pairs a reload gives — through the
  one conversion both paths use. And the writer was losing a key such as
  `__proto__` (an object with a prototype swallows it): it builds its
  objects without one now.
- **The matrix as a test, before the grader.**
  `test/unit/fikra-thread-record-safety.test.ts` runs about 700 records,
  each with ONE thing wrong in it, through every door. Every field against
  every shape — null, the two booleans and their strings, three numbers,
  ten strings (the five states among them), and fifteen lists and
  objects: 16 fields × 34 shapes,
  ALONE (the coach of round 8 pointed out that the end-to-end cases set
  every wrong field at once, so one refusal could hide a missed field).
  Every field written twice, as an object and as an array of pairs,
  against five pairs of values, each duplicate isolated. A key twice
  inside a value: in an entry in each form, under an unknown field at
  each level in each form, under a known field. For each record: the door
  on the text; the row loader; the lazy load under the client's root and
  under an established one; 17 reader calls; the thread list; 6 writer
  calls. Then a refused record is byte for byte as it was, a taken one
  reads back from the file as what the editor holds, and no other file
  changed, is gone or was added. At the commit before the door, 45 of the
  first 50 tests fail. At the commit round 7 graded, the 12 of that round.
  At the commit round 8 graded, 20 of the 49 — the two findings of that
  round at the door itself. Round 9 added its own rows: every outcome of
  reading a file through every door (kept or replaced), the values the
  writer cannot carry back, nesting on both sides of the conversion
  limit, and the archive lookup while a thread is still unloaded.
- **Why per-field filtering was dropped.** The six rounds applied a kind
  check per field, at the load: a value of another kind was dropped, the
  default stood in, and the value was kept on the record and written back
  on a save. Each round's grader then found the next reader that threw on
  a value the table let through — a list whose entries were of the wrong
  kind, a missing value that read as an empty string, an archive flag read
  off the file with `jq`. The design needed a rule for every field AND a
  guard in every reader, and each new reader was a new way in. Whole-record
  refusal needs one rule: what comes out of the door was checked. The cost
  is stated plainly: one field of the wrong shape makes the editor
  ignore a record whose other fields are sound, until the file is
  corrected. The alternative was a reader that throws on the user.
- **What the reader cannot tell apart, the validator cannot either.** An
  empty object and an empty array read the same, and so do an object and
  an array of pairs. The first is a value of the list fields and refused
  for every other field; the second is taken for both forms of an
  allow-list entry. JSON null is no value, like an absent field. JSON
  false is a value: refused everywhere but the flags, where it reads as
  no. These limits are written in the test file's header, with the
  behaviours of the Lisp they rest on (`string=` throws unless both
  arguments are strings; `car`, `cdr` and `length` throw on a non-list;
  `dolist` throws on nil), and the limit of the plain TypeScript reader: a
  key written twice reads as its last value — which is why the door has a
  reader of its own.
