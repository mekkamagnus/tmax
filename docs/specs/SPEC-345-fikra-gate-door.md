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
call on one open file: the operating system hands back the object that was
opened, and the bytes go into that object. **That is why the class has one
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
  bit it asks for (420 = 100644 takes it, 493 = 100755 gives it) is set
  through the open file; every other bit stays as the file has it.

**One call.** The path is opened without following a link in its last
segment. The identity is read from that open file. It is compared with the
identity asked for. Only when they are the same is the file truncated and
every byte written — through that open file.

**The three things the door never does:**

1. **It never follows a link.** A link in the last segment is `not-written`
   with the reason `link` (the open itself refuses it), whatever the
   identity. With `"new"`, a link that is there — a dangling one included —
   is `exists`.
2. **It never writes a file that is not the one checked.** Another object at
   the path is `not-written` with `not-the-same-file`, and nothing is
   truncated. The check and the write are one act on one open file. The NAME
   can still be replaced after the open; the bytes then go to the file that
   was opened — never to the replacement. That is the difference from a
   check followed by a write, in which the replacement was written.
3. **It never leaves a half-written file reported as written.** A write that
   writes fewer bytes than asked is continued until every byte is in; one
   that writes nothing is an error. A write that fails after the truncation
   is `failed` with `write-failed` — and the file may hold part of the
   change. This is how the third is read: the decision's own words are
   "write through that same open file", and what was written through an open
   file cannot be taken back; what the door guarantees is that such a file
   is never answered `written`.

**The answers.** `written`: every byte is in the file asked for, and its mode
is as asked. `not-written`: nothing of the file was changed, and the reason
says why (`no-such-file`, `link`, `exists`, `not-the-same-file`, `not-a-file`,
`cannot-open`). `failed`: the change BEGAN and did not end (`write-failed`,
`mode-failed`, `remove-failed`) — the file may hold part of the change; with
`"new"` the file was made, and may stand there empty; a removal's entry may
stand under the private name the words give. Once a `"new"` open has made the
file, whatever fails after it is `failed`, never `not-written`; the door does
not unlink it as a clean-up, because the name may be someone else's by then.

A wrong ARGUMENT is not an answer: it is an error of the evaluation. Every
argument is checked — the count, the path, the shape of the change, the
identity, the mode, and what they ask of each other — before any file is read
for the change.

**A removal — and its limit.** A NAME is removed, not a file, and no system
call removes a name through the file it names: `unlink` and `rename` take a
path. So a removal cannot be one act on an open file, and this spec does not
say it is. What the door does, in `removeThrough`:

1. The object is read through the open file — of a link, before the move,
   since a link cannot be opened without following it.
2. The entry is MOVED, in one `rename`, to a name in its own folder made of
   16 random bytes drawn in the same call. **The move cannot land on anyone's
   entry:** before the move makes that name, nothing stands at it — there is
   no placeholder and no folder whose name could be taken. The door asks the
   system that nothing is there; any other answer (a folder it may not ask
   about) moves nothing and is `failed`. Whatever stood at the path at the
   moment of the move goes.
3. What was moved is read at the new name and compared with the object asked
   for. If it is another object, or cannot be read, it goes back by an
   exclusive link — so only if nothing stands at the path now — and the
   door's own name is then unlinked. Its change time and its folder's were
   touched by the move; the answer says so.
4. Only if it is the object asked for, the entry is deleted: one `unlink` at
   the door's name.

**What this does not close.** The reading of step 3 and the delete of step 4
are two calls on a name. A process of the same user that finds the door's
name in a listing of the folder and replaces the entry at it between those
two calls has its own entry deleted. After a put-back the same holds twice:
the link back takes whatever stands at the door's name at that moment, and
whatever stands there when the door's name is unlinked is deleted. There is
no implementation from Node, on macOS or Linux, that makes a delete one act
on the open file. Two witnesses show this limit (`THE LIMIT of a removal,
shown`; `THE LIMIT after a put-back, shown`); the spec claims no more than
they pin.

Every failure of every call is an answer that says where THE DOOR left the
entry. What another process does with it after that is not the door's to
know.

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
- A removal's reading and its delete are calls on a name (above, "A removal
  — and its limit"). If the editor dies between the move and the delete, the
  entry stays beside its path under `.tmax-door-<pid>-<random>` — unless
  another process moves or removes it; the door itself removes nothing by
  force.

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
- The mode (seven cases); a write that fails, writes short, is refused; a
  mode that cannot be set; a close that fails.
- **The removal**: the name of the move (nothing stands at it before the
  move makes it; another removal draws another name; nothing is left after);
  another object — a REAL one, put at the path before the move — goes back
  and nothing is deleted; a moved entry that cannot be read — put back and
  said; a name that cannot be asked about — nothing moves; every call
  failing (six steps: each spy is shown to have thrown, each answer is
  checked, the path an answer names is the one on disk and holds the entry,
  and nothing else is left); a folder that may not be written (skipped, not
  passed, as root); **THE LIMIT of a removal, shown**, and **THE LIMIT after
  a put-back, shown**.
- `file-stat` with `t`.

`test/unit/tlisp-async.test.ts`: the door in asynchronous mode.

`test/unit/fikra-backend-ollama.test.ts`, piece 1: the edit at the door's
steps — the anchor read, the file or a folder of it replaced, the door asked.

Piece 2 adds: THE RACE on the real command, for an edit's pair and for a
command's (a file replaced during the revert's stash-patch step, after its
checks and before its write-back); the steps of a revert probed; every kind of
path written back; the stated limit of the read-only file.
