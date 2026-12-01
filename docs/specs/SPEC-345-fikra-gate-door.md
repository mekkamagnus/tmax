# SPEC-345 — The door of the fikra gate: a file is changed only through the file its identity was read from

## Goal

The fikra gate (round 163 of `fikra-ollama`, the interactive gate of the
ollama backend) checkpoints the working tree before and after an edit and
`SPC a C-r` writes the pre tree's files back. The decision of the user
(2026-11-30, verbatim):

> CLOSE THE RACE FIRST. The gate does not land while a revert can write back
> a file the edit did not change.

And, on how:

> close the CLASS, in one step: (1) add ONE TypeScript primitive that checks
> the identity of a file and writes it through the SAME open file, in one
> call: open without following a link, read the identity from that open file,
> compare it with the identity that was asked for, and write through that
> open file only if they are the same; say no when they are not. (2) Use
> that primitive at every place where the gate checks an identity and then
> writes: the edit, the anchored write, and the revert. No other write of the
> gate remains. (3) The witnesses: one that replaces the file between the
> moment of the check and the moment of the write, which with the one
> primitive can no longer succeed, and the matrix of every field against
> every wrong shape at that one door. (4) Write it in the spec as the door of
> the class.

This spec is (4).

## The class, and why narrowing it failed

The class is **"who a file is read in one step, and the file is written in
another"**. Ten grading rounds gave 6, 6, 7, 6, 8, 6, 6, 4, 6, 6. Rounds 6, 7
and 10 named this one class. Each fix narrowed one place — the edit's write
(`backend-ollama.tlisp:1855`, then `:1856`), the revert's object check
(`:2942`) — and another place remained. The last verdict: "The revert checks
the object, then later restores by path at line 2972. A replacement between
those two acts can be overwritten even though the edit did not change it."

A reading of a name can never settle it: between two readings another hand
can replace the file, or a folder of it, and put it back. Every caller that
reads, then writes, keeps the gap — however many readings are added. What
removes the gap is a primitive in which the reading and the write are one
call of the door on one open file — not one call of the operating system, but
one call that nothing can come between: the operating system hands back the
object that was opened, and the bytes go into that object. **That is why the class has one
door: a caller can no longer write "after a check"; it can only ask the door,
and the door checks.**

## The door: `file-write-as`

```
(file-write-as <path> <change> <identity> [<mode>])
  → ("written" <identity>)
  | ("not-written" <reason> [<the system's words>])
  | ("failed" <reason> <the system's words>)
```

- `<identity>` — `"<dev>:<ino>"`, the object the path must name, as
  `file-stat` gives it (`"id"`, its fifth pair); `""`, when the file system
  gives its files no identity (nothing is compared, and the caller records
  nothing for such a write); or `"new"`, when nothing may be at the path.
- `<change>` — a string (its bytes replace the file's); `(list "file" <path>)`
  (the bytes of that file replace them — they may be anything a T-Lisp string
  cannot hold); `(list "remove")` (the file is removed; never with `"new"`).
- `<mode>` — a whole number from 0 to 511, of a write alone: the executable
  bit it asks for (420 = 100644 takes it, 493 = 100755 gives it where the
  file may be read) is set through the open file.

**The permission bits.** Every other permission bit — read, write,
set-user-ID, set-group-ID, sticky — is the file's own. A system takes the
set-user-ID and set-group-ID bits from a file it saw written, and the write
may change others. So after the last byte the door reads the bits again
THROUGH THE OPEN FILE, compares them with what the file must have (the bits
it had before the write, with the executable bit asked for), sets back what
differs through the same open file, and reads once more. If they are still
not as they must be, or the reading or the setting fails, the answer is
`failed` with `mode-failed` (the write calls reported taking every byte; the
bits were not made as they must be). The door does this whether a mode is
asked or not.

**One call.** The path is opened without following a link in its last
segment. The identity is read from that open file. It is compared with the
identity asked for. Only when they are the same is the file truncated and
every byte written — through that open file.

**The three things the door never does:**

1. **It never follows a link.** For a write, a link in the last segment is
   `not-written` with the reason `link` (the open itself refuses it),
   whatever the identity. With `"new"`, a link that is there — a dangling
   one included — is `exists`. (A removal does not open through a link
   either: it reads the link's OWN identity, and removes the link itself
   when that is the identity asked for.)
2. **It never writes a file that is not the one checked.** Another object at
   the path is `not-written` with `not-the-same-file`, and nothing is
   truncated. The check and the write are one act on one open file. The NAME
   can still be replaced after the open; the bytes then go to the file that
   was opened — never to the replacement. That is the difference from a
   check followed by a write, in which the replacement was written.
3. **It never answers `written` for a file that is not completely written.**
   The decision of the user (2026-12-01): a short write or an error is said
   as an error, and the file can then be shorter; the write goes through the
   same open file. In the door: a write call that reports fewer bytes than
   asked is continued until every byte was taken, and one that reports none
   is an error. A write that fails is `failed` with `write-failed` — the
   file can then hold part of the change, or be empty, because the
   truncation comes before the write. And `written` is said only when the
   last reading through the open file reports the change's length.

**The answers.**

- `written`, for a write: the truncate and write calls succeeded; the write
  calls reported taking every byte of the change; and the last reading of the
  open file after the write — the same reading that gives the permission
  bits — reported the change's length and the permission bits the file must
  have. **The door does not read the content back.** Another process may
  change the open file during or after these calls, including without
  changing its length: the answer does not establish its content at the end
  of the call. For a removal, `written` establishes this and no more: the
  entry at the door's name was read as the object asked for, and the
  `unlink` at that name succeeded (the windows above stay).
- `not-written`: nothing of the file's bytes or identity was changed. The
  reason says why: `no-such-file`, `link`, `exists`, `not-the-same-file`,
  `not-a-file`, `cannot-open`, or `not-done` — a call the door needed
  failed, or could not be read, before anything was changed (its words ride
  along). When a removal moved an entry away and linked it back, the detail
  says so: the entry's change time, and its folder's, were touched.
- `failed` (`write-failed`, `mode-failed`, `remove-failed`): the door BEGAN a
  change on the entry — it wrote, made, moved, linked or unlinked — and could
  not end it as asked, or could not establish the end. The answer says which
  call failed and, for a removal, the name the door used; what stands at that
  name when the caller looks is not the door's to know. With `"new"` the file
  was made, and may stand there empty. Once a `"new"` open has made the
  file, whatever fails after it is `failed`, never `not-written`; the door
  does not unlink it as a clean-up, because the name may be someone else's by
  then.

**The table of the door's answers.** Every call that fails is said by name,
with what the system answered — with the two exceptions the table gives: a
close of a written file that fails after another answer leaves that answer,
and the close of a removal's read handle is not reported. A reading of an
identity is told from a failed one by its shape, never by a value a call
can throw: a reading that throws `null`, `undefined` or anything else is a
failed reading. For each call of the door, the answer is:

| The call, and what happened | The answer |
|---|---|
| The open fails: nothing is at the path; a link is at the last segment; with `"new"`, something is there; the path is a folder or a pipe | `not-written`: `no-such-file`, `link`, `exists`, `not-a-file` |
| The open fails for any other reason | `not-written`: `cannot-open`, with the system's words |
| A write: the reading of the open file fails, or it is another object or not a file | `not-written`: `not-done`, or `not-the-same-file`, or `not-a-file`. With `"new"` the file was made: `failed`, `write-failed` |
| A write: the truncation or a write call fails | `failed`, `write-failed` — which call, and the system's words |
| A write: the reading after the write, or the setting of the bits, fails | `failed`, `mode-failed` — which call, and the system's words |
| A write: the bits are still not as they must be, or the length is not the change's | `failed`, `mode-failed` or `write-failed` — what was read, and what was wanted |
| A write: the open file is closed, and the close fails | After `written`: `failed`, `write-failed`. After any other answer: that answer stands |
| A removal: the entry is another object, or not a file | `not-written`: `not-the-same-file`, or `not-a-file` |
| A removal: the reading of the link, of the open file, of the name of the move, or the drawing of the name fails; a name that is taken gets another | `not-written`: `not-done`, with the system's words |
| A removal: the move fails — `ENOENT` too, which does not say which part of the path is absent | `not-written`: `not-done`, with the system's words |
| A removal: what was moved is another object; the link back fails | `failed`, `remove-failed`: the door's name, and the system's words |
| A removal: what was moved cannot be read | It goes back. Linked back: `failed`, `remove-failed` — the door's name and the reading's error. The link back, or the removal of the door's own name, fails: `failed` with that call too |
| A removal: the delete at the door's name fails | `failed`, `remove-failed` — the door's name, and the system's words |
| A change that names a file: its open, its reading, its close fails | an error of the evaluation, before anything is asked of the path; when its read and its close both fail, the read's error is the one said |
| The handle a removal only read with is closed, and the close fails | not reported: nothing of the entry depends on it |

When several calls fail on one way, every failure is said; the first is
never hidden by the last. Three closes are the exception, as the table
says: a written file's close that fails after another answer leaves that
answer; a named file's close never hides the read's own error; a removal's
read handle is not reported at all.

A wrong ARGUMENT is not an answer: it is an error of the evaluation. Every
argument is checked — the count, the path, the shape of the change, the
identity, the mode, and what they ask of each other — before any file is read
for the change. No failure of a call of the door escapes as an exception: a
call that throws anything (an error, `null`, a bare word) is one of the three
answers, or an error of the evaluation for a change that names a file that
cannot be read or closed.

**A removal — a stated limit.** Decided by the user on 2026-12-01: the gate
lands with this limit written down. A NAME is removed, not a file, and the
system has no way to check a file and remove it in one step. To remove a file
the edit made, the revert moves it to a name nobody can know beforehand and
deletes that. A short window stays between the check and the move, and
between the other steps, and the tests show them. What the door does, in
`removeThrough`:

1. The object is read through the open file — of a link, before the move,
   since a link cannot be opened without following it.
2. The door checks that nothing stands at a name in the entry's own folder,
   made of 16 random bytes drawn in this call, then MOVES the entry to it.
   These are two calls: an entry made at that name between them is
   overwritten. A name that is taken gets another; any other answer than
   "nothing is there" (a folder it may not ask about) moves nothing and is
   `not-written` with `not-done`. Whatever stood at the path at the moment of
   the move goes.
3. What was moved is read at the new name and compared with the object asked
   for. If it is another object, or cannot be read, it goes back by an
   exclusive link — so only if nothing stands at the path now — and the
   door's own name is then unlinked. Its change time and its folder's were
   touched by the move; the answer says so.
4. Only if it is the object asked for, the entry is deleted: one `unlink` at
   the door's name.

**The limits, in plain words.** Every step is a call on a name, and a short
window stays between any two:

- between the check of step 2 and the move: an entry made at the door's name
  is overwritten;
- between the reading of step 3 and the delete of step 4: an entry that
  replaces the moved one is deleted;
- after a put-back: the link takes whatever stands at the door's name at that
  moment, and whatever stands there when the door's name is unlinked is
  deleted.

The name is one nobody can know beforehand, so finding it in time is hard —
not impossible. The system has no way to check a file and remove it in one
step. Witnesses show each window (`THE LIMIT BEFORE THE MOVE, shown`; `THE
LIMIT of a removal, shown`; `THE LIMIT after a put-back, shown`; `THE LIMIT
AT THE LINK OF A PUT-BACK, shown`); the spec claims no more than they pin.

Every failure of a call is an answer, as the table above says. While nothing
has moved it is `not-written` — `not-done` for a call that fails, nothing of
the entry having been changed (the open keeps its own reasons). After the
move it is `failed`: the answer says which call failed, what the system
answered, and the name the door used. What stands at that name when the
caller looks is not the door's to know.

**`file-stat` with a second argument `t`** reads the entry itself — a link is
not followed, and the identity is the link's own. Without it `file-stat` is
as it always was (it follows a link: dired and file completion read a folder
through one).

The door is synchronous on every path: one implementation, one answer.

## Where the gate uses it

**The edit** (`fikra-ollama-run-edit`). The identity names the file. The
anchor is the object at the target as it is read right before the write, or
`"new"`. The door is asked with that anchor (`fikra-ollama-edit-perform`).
An edit without an identity goes through the same door, at the model's path:
a link there is not written through any more.

**The revert** (`fikra-ollama-revert-latest-action`).

1. The identity of every path is read BEFORE the checks
   (`fikra-ollama-restore-identities`): the object the pair recorded for the
   file an edit wrote; else the object at the path as it stands then, the
   entry itself; `"new"` when the path is surely not there; `nil` when
   neither can be had.
2. The checks run as before — the recorded object, and the divergence of the
   working tree. The first is kept for its message; the door enforces it.
3. Each path is changed through the door, asked for that identity
   (`fikra-ollama-restore-paths`): the bytes of the pre tree, the executable
   bit, a removal, a link made only into an empty place.

**No other write of a user's file remains in the gate.** `git restore`,
`rm -f` of a path and `chmod +x` of a path are gone from the revert. What
remains is the gate's own bookkeeping, where no identity is checked because
none is at stake: the folder of a target or of a restored path is made
(`mkdir -p`); the stash patch and a private copy of a blob are written under
`.tmax/fikra/`; the pair's line, the tombstone and the transcript are
appended to the thread's files.

A path the door did not change is a failure: the revert says which path and
why, in the status line and in the transcript, and the action stays
revertable. A path the pre tree holds as something that is not a file (a
folder, a submodule) is such a failure; nothing is fallen back to.

## Pieces

The work lands in two pieces, each graded whole with its own count of ten
rounds (the rule of the user of 2026-11-30):

1. **The door, and the edit through it** — this file's sections up to "Where
   the gate uses it", the paragraph "The edit", the matrices. The revert is
   as it was; its disclosed limit stays until the next piece.
2. **The revert through it** — the rest.

## What is not claimed

- The identity and the anchor are readings of a name. A file, or a folder of
  it, replaced BEFORE the anchor is read is the edit's file: the anchor reads
  the replacement. The reading after the write, the verdict after the capture
  and the door at the revert each refuse once the original is back.
- A file system that gives every file the inode number 0 gives no identity:
  nothing is compared there, and nothing is recorded for such an edit.
- An inode number can be used again once its file is gone.
- A hard link to the written object is the same object.
- The blob is read by path right after the write, and the capture is made by
  path: a change by another hand to the same file between the write and the
  post capture is not held.
- A file changed IN PLACE by another hand after the revert's checks is the
  same object; the door cannot tell. The checks read its content, in another
  step.
- A file made read-only cannot be written back: the system refuses the open.
  It is said like every failure, and the action stays revertable.
- A folder of the path that is itself a link is followed: the object opened
  is then another one, and it is refused by its identity.
- A removal's windows between its steps stay (above, "A removal — a stated
  limit"; decided by the user on 2026-12-01). If the editor dies between the
  move and the delete, the entry stays beside its path under
  `.tmax-door-<pid>-<random>` — unless another process moves or removes it;
  the door itself removes nothing by force.

## What changes for a user

- A file replaced after a revert's checks — an editor that saves by rename,
  for example — is no longer written over. The revert says which path and
  why; the action stays revertable.
- A command's action that removed a folder, changed a link into a file or the
  reverse, or changed the executable bit is put back as before, through the
  door.
- A file the action made read-only is not written back until it may be
  written again.
- An edit whose file cannot be named is no longer written through a link.

## Witnesses

`test/unit/file-primitives.test.ts`, the describe `file-write-as — the door
(SPEC-345)` — piece 1:

- **MATRIX 1**: 43 wrong shapes over the count, the path, the change, the
  identity and the mode — each an error, and the file asked about as it was.
- **MATRIX 1 with a change that names a file**: 28 of those shapes with a
  file-valued change — each an error, and the named file not read (a spy).
  A pipe as the named file is an error, asked in a child process that is
  ended if the door ever waits for it; the child's exit code, the absence of
  a signal and its printed word are asserted.
- **MATRIX 2a** (18 rows) and **2b** (10 rows): a write and a removal against
  the answers of the file system — a file by its identity, by `"new"`, by
  another file's identity, replaced after its identity was read (THE RACE in
  each), not there, a link (five kinds), a folder, a pipe, `""` on a file
  system that gives identities, a folder that is a link, a folder replaced by
  a link. Each row reads what stands after, and that nothing is left beside.
- **THE OPEN FILE**: the name replaced after the open and before the write —
  the bytes go to the file that was opened, the replacement is untouched.
- **With `new`**: a failure after the file was made is `failed`, the empty
  file stands, and nothing is unlinked; for a file that was there the same
  failure is `not-written`.
- **The permission bits** (sixteen cases on disk: set-user-ID, set-group-ID
  and sticky bits, alone and together, each with a mode asked and without;
  a made file; an empty write; a mode the file already has, where nothing is
  set); and the bits that cannot be made as they must be — the reading after
  the write fails, the setting changes nothing, the system does not give a
  bit back: each `failed` with `mode-failed`.
- **What `written` establishes, for a write**: the length read at the last
  reading through the open file — a file truncated by another hand before
  that reading is `failed` with `write-failed` (with a mode to set and
  without); a change of content without a change of length before that
  reading is not seen: `written`, and the disk holds the other bytes (the
  door does not read the content back).
- A write that fails, writes short, writes nothing, fails after some bytes
  (the file holds exactly those), is refused; a close that fails.
- **A change that names a file**: a close that fails is an error of the
  evaluation, and it never hides the read's own error.
- **An error thrown as `null`, `undefined` or a bare word** by a call of the
  door is an answer of the door — never an exception of it: at the open, at
  the move, at the reading of a link's own identity, and at the reading of
  the moved entry (with a link back that succeeds, and with one that fails).
- **The removal**: the name of the move (nobody can know it beforehand;
  nothing stood at it when the door looked; nothing is left after); a name
  that is REALLY taken — an entry is put under the first name the door
  draws — gets another, and the entry under the first is never touched;
  another object — a REAL one, put at the path before the move — goes back
  and nothing is deleted; a moved entry that cannot be read — put back and
  said; a name that cannot be asked about — nothing moves; every call
  failing (eight steps: before anything moved the answer is `not-done`,
  after it `failed`; each spy is shown to have thrown; the name an answer
  gives is the one on disk and holds what the row says; nothing else is
  left); the same for a link (the drawing of its name, its own identity
  that cannot be read: `not-done`, never another object); a folder that may
  not be written (skipped, not passed, as root).
- **THE TABLE** (`THE TABLE, a write` — seven rows; `THE TABLE, a removal` —
  four before the move, three readings that throw `null`, `undefined` and a
  bare word at each of the two identity readings, and four after the move):
  each row drives one branch with a spy that throws at one call, is shown to
  have thrown, asserts the answer the table above gives word for word —
  which call failed, what the system answered, the door's name — and the
  WHOLE disk result: the file's bytes, its permission bits, that it is the
  same object, and that its folder holds exactly the entries it should (by
  `lstat`, so a dangling link is seen). Covered there and nowhere else: the
  truncation failing; the reading after the setting failing; a close that
  fails after a change that ended, and after a refusal; a made file whose
  reading fails; a move that fails with `ENOENT`; a moved entry that cannot
  be read AND whose link back fails, or whose door name cannot be removed
  (both failures said, and under the door's name the same object — a hard
  link — or its only copy); the read handle's close failing after a refusal
  and after a change (not reported).
- **The matrices** check the whole folder afterwards, entry by entry with
  its identity: after `not-written` nothing changed — not a byte, not a
  link's target, not which object stands at a name; after `written` only the
  path asked about changed.
- **The limits, shown** (each witness asserts that its intervention
  happened, where it happened, and what stands after): **THE LIMIT BEFORE
  THE MOVE, shown**; **THE LIMIT of a removal, shown**; **THE LIMIT after a
  put-back, shown**; **THE LIMIT AT THE LINK OF A PUT-BACK, shown**.
- `file-stat` with `t`.

`test/unit/tlisp-async.test.ts`: the door in asynchronous mode.

`test/unit/fikra-backend-ollama.test.ts`, piece 1: the edit at the door's
steps — the anchor read, the file or a folder of it replaced, the door asked.

Piece 2 adds: THE RACE on the real command, for an edit's pair and for a
command's (a file replaced during the revert's stash-patch step, after its
checks and before its write-back); the steps of a revert probed; every kind of
path written back; the stated limit of the read-only file.
