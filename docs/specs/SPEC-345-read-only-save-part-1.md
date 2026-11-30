# SPEC-345 — `:w` on a read-only buffer refuses and names `:w!` (#388, part 1 of 2)

## Goal

`:w` writes a read-only buffer to disk: the buffer is marked read-only and
the save does not ask. Measured on 2026-11-29 during #341; seen again on
main `e54a1f93` on 2026-12-01: the row "red first: :w on a read-only buffer
…" finds the new text in the file.

## Decision of the user (2026-11-29, in the issue)

As in Vim: `:w` refuses, and `:w!` writes.

## The piece

The issue has more doors than one reading holds. By the rule of the user of
2026-11-30 (smaller pieces: a part too large for one reading is landed in
pieces that each mean something on their own, each graded whole with its own
ten rounds), it is landed in two parts:

- **Part 1 (this spec): the current buffer through the one door.**
  `save-buffer` (`src/tlisp/core/commands/save.tlisp`) and the commands that
  go through it for the current buffer: `:w`, `:w!`, `:wq`, `:x`, `:wq!`,
  `:x!` (`command-line.tlisp`), SPC x s (`quick-save`) and save-as
  (`save-file`, `write-file`).
- **Part 2 (its own spec): the other doors.** `save-some-buffers`, `:wa`
  (`save-all-buffers`), the save prompt of `kill-buffer`, the window-close
  checks, and the TypeScript door `editor.saveFile` (the RPC `save-buffer`
  and the fallback bindings).

## Rule

1. `save-buffer` refuses to write a read-only buffer to its own file: it
   says `Buffer is read-only — not saved; use :w! to write it`. The buffer
   is read-only whether or not it was changed (Vim's E45 does not ask).
   The flag is a fact of the buffer: it follows the buffer when that is
   renamed (`buffer-rename` moves it; before, a renamed buffer was
   writable again and `:w` wrote it).
2. `force` (the second argument, `:w!`) lifts the flag for that one save.
   The flag stays: the next `:w` refuses again. It lifts the check of a
   file that changed on disk too, as it did.
3. A save-as (a FILENAME given) writes that other file and is not concerned
   by the flag — as in Vim, where `:w <other>` is not `:w`. A FILENAME
   that is the file the buffer already has IS `:w`, and it is refused the
   same way. "Is" is read as the place a write would reach, not as a
   spelling: a new primitive, `file-target-relation (path path)`, answers
   `same`, `different` or `unknown` —
   - both on disk (links followed): the file decides (device and inode):
     a hard link, a symbolic link, a `..` behind a link and a difference
     of case on a disk that ignores case are one file;
   - otherwise the place the write would make: the path is read name by
     name, in the order the system reads it, and nothing is folded by
     hand — a link is read where it stands and `..` comes after it; a
     link that leads nowhere is followed to the name a write would make;
   - `unknown` when the write reaches nothing (a missing folder, a slash
     after a missing name, a file where a folder is needed, an empty
     name), when a name cannot be read (a slash after a file, no
     permission, a link to itself, too many links), when a fact changes
     while it is read — or when two names in one folder differ only by
     case, on any disk.
   `save-buffer` refuses on `same` AND on `unknown`: what cannot be told
   apart is not written without force. Only `different` is another file.
4. `save-buffer` answers whether it wrote: `t` when the file was written,
   `nil` when the save was refused or the buffer has no file. Before this
   change it answered its last message.
5. `:wq` and `:x` (and `:wq!`, `:x!`) quit only when the save happened. A
   save that was refused — a read-only buffer, a file that changed on disk,
   no file — says why and the editor stays, as in Vim. Before this change
   `:wq` quit after a refused save: the changes were lost without a word.

## Completion criteria

- [x] `:w` on a read-only buffer does not write the file, says why and
      names `:w!` (changed and unchanged buffer).
- [x] `:w!` writes the file; the buffer is read-only still; the next `:w`
      refuses again.
- [x] `:wq` and `:x` on a read-only buffer do not write and do not quit.
- [x] `:wq!` and `:x!` write the file and quit.
- [x] SPC x s (`quick-save`) refuses the same way.
- [x] `save-buffer` answers whether it wrote.
- [x] `:wq` does not quit when the save is refused for the other two
      reasons (a file that changed on disk; no file). `:wq!` and `:x!` do
      not quit when there is no file.
- [x] A save-as from a read-only buffer writes the other file.
- [x] A save-as that names the buffer's own file is refused like `:w`;
      with force it writes — by any spelling: a `.` folder, a symbolic
      link, `..` behind a link, a HARD link, a relative path; and when the
      file is not on disk yet: by a `.` folder, through a link to its
      folder, through a dangling link to it, by a relative spelling, by a
      difference of case.
- [x] A name that cannot be told from the buffer's own file is refused the
      same way: a slash after the file's name, a link to itself.
- [x] A link that leads nowhere is read where it stands — also behind
      `link/..` and with a relative target: the place a write would make
      is the buffer's own file, and the save-as is refused.
- [x] A write that reaches nothing (a missing folder, `missing/..`, a slash
      after a missing name, a file where a folder is needed) is `unknown`,
      not a place.
- [x] Each path is read once: a second read that fails cannot escape the
      primitive, in either evaluation.
- [x] The read-only flag follows a renamed buffer; the flag of the renamed
      buffer wins over a flag left under the new name; a rename onto
      another buffer's name changes nothing.
- [x] `file-target-relation` answers `same`, `different` or `unknown` as
      rule 3 says, the same in the asynchronous evaluation.
- [x] A read-only buffer that has no file may save-as; after a save-as the
      buffer is read-only still and its new file is its own file.
- [x] What stays as it was: `:w` on a writable buffer writes; `:w!` lifts
      the check of a changed file.
- [x] Seen to fail first: every row named "red first" fails on main
      `e54a1f93`; the rows of grading round 1 are seen red on the code of
      that round (`3278cc3c`) as well — for their own reason each.
- [x] Typecheck passes for the four projects.
- [ ] Full unit suite: the failures are exactly the known set of #345
      (16 tests); `tmax-use`: 60 passed, 2 failed (#343, #344). Run once
      at the end, behind the gate that counts the sweep as a heavy run.

## Tests

`test/unit/read-only-save-388.test.ts` (48 rows). A row that names two
cases is two rows: a combined row is red on old code only at its first
assertion, and so proves nothing about the second. The two rows that change a file on disk after a save
wait two milliseconds first: the check of the
editor compares modification times to the millisecond, and a change in
the same millisecond as the save is not seen — a limit of that check
(from #65), there before this change and not touched by it (#413). Every row reads the file
on disk. `editor-quit` is replaced in the test's own editor by a counter, so
"does not quit" is a fact. The files are made under the private temp folder
of the test.

## How the criteria changed (grading round 1)

The grader of round 1 (5/10) found three things, and the coach named the
class of each:

1. **A flag of a buffer must travel with the buffer.** The flag was kept
   under the name only, and `buffer-rename` left it behind: after a rename,
   `:w` wrote. `buffer-rename` moves the flag now, on both of its paths.
   The flag is still kept under a name: a killed buffer leaves it to the
   next buffer of that name (#414, measured, filed) — that is the design of
   the read-only state of #341 and not of this door.
2. **Two paths are the same file by what they name, not by how they are
   spelled.** The first rule compared canonical names: a hard link was
   "another file" (and the write truncated the buffer's file), and a file
   not on disk yet was compared as a raw string. The primitive
   `file-target-relation` (rule 3) replaced that; it is one new name in the
   editor API (the frozen inventory of CHORE-44 goes from 454 to 455).
3. **A row must prove that its second case is a second case.** The
   own-file row built its "other spelling" with `path.join`, which folds the
   `.` away: it had tested one spelling twice. Such paths are written as
   strings now, and the row asserts that the two differ.

## How the criteria changed (grading round 2)

The grader of round 2 (5/10) found three things; the coach named the class
of each:

1. **A path is read in the order the system reads it, or not at all.** The
   resolver of round 1 peeled a path from its back and folded by hand: a
   link that leads nowhere, reached behind `link/..` and with a relative
   target, was placed in the wrong folder, and a save-as was allowed that
   made the buffer's own file. `walkPlace` reads a path name by name from
   the root (or the working folder); no `resolve`, `join` or `dirname`
   touches a part that is not read yet.
2. **A fact is read once.** Each path was read with `stat` and then read
   again; a file that vanished between the two made the primitive throw.
   The facts of the one read are kept.
3. **A row asserts what the spec says wherever it runs, and a combined
   row proves only its first case on old code.** The case row of the
   primitive asserted `different` on a disk that tells case apart; the
   rows that named two cases were split.

## Not in this part

The doors of part 2. Until part 2 lands, `:wa`, `save-some-buffers`, the
save prompt of `kill-buffer`, the window-close checks and `editor.saveFile`
(the RPC, the fallback bindings) still write a read-only buffer.
The life of the read-only flag under a name beyond the rename (#414) is
the state of #341, not this door.

## For the user

- A new primitive: `file-target-relation`.
- On a disk that ignores case, a save-as to a name that differs from the
  buffer's own file only by case, in one folder, where that file is not on
  disk yet, is refused as "cannot be told apart" (the force writes it).
  On a disk that tells case apart the same two names could be two files;
  the primitive does not ask the disk which it is.
