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
     a link is a NAME, so a target that ends in a slash says "a folder"
     when the link is the last name, and the write would make none;
   - two places that are not both on disk are compared by what can be
     KNOWN, never by imitating the disk's comparison of names. Whether
     two spellings are one name is the disk's decision (case, and
     Unicode form: `Σ` and `ς`, `S` and `ſ`, `café` in two forms are one
     name on the disk of the development machine) and no comparison
     written in the program equals it. So: in one folder — by device and
     inode, not by spelling — the same name is `same`, and two names are
     `unknown`, for the disk may read them as one; in two folders,
     `different`; one place there and one to be made, `different`;
   - `unknown` when the write reaches nothing (a missing folder, a slash
     after a missing name, a file where a folder is needed, an empty
     name), when a name cannot be read (a slash after a file, no
     permission, a link to itself, too many links), and when a fact
     changes while it is read (a path read as missing that the walk finds
     there; a place missing on one side and there on the other).
   Each path is read once; the facts of that read are kept.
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
      difference of case — and by any other name in that folder, for the
      disk may read two names as one (`Σ` and `ς`, `S` and `ſ`, `café` in
      two Unicode forms): nothing is written, and the buffer keeps its
      file and its flag.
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
- [x] A link whose target ends in a slash, when the link is the last
      name: `unknown` (the write would make a folder). A link to a folder
      written with a slash, followed by a name: that name's place.
- [x] A path read as missing that the walk finds there, and a place read
      as missing on one side and as there on the other: `unknown`.
- [x] Two places that are not both on disk: the same name in one folder
      (by device and inode) `same`; two names in one folder `unknown`;
      one name in two folders `different`; a place there and a place to
      be made `different`.
- [x] An unchanged read-only buffer is refused without any call of the
      write; a save-as from a fileless read-only buffer gives the buffer
      its new file, and the next unforced save to it is refused without
      any call of the write.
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

`test/unit/read-only-save-388.test.ts` (97 rows). One row proves one
claim: every case of the primitive is its own row, with its own editor and
its own private folders, because a row that names two cases is red on old
code only at its first assertion. A write that must NOT happen is proved
by a counter on the write primitive in the test's own editor, never by a
message or by the text on disk. Facts the disk of the test cannot give
(two folders whose names differ only by case; one folder under two
spellings) are given by stubs on the reads of the file system, registered
under the real name of the folder. The two rows that change a file on disk after a save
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

## How the criteria changed (grading round 3)

The grader of round 3 (5/10) found six things; the coach named the class
of each:

1. **Whether two names are one name is decided by the disk, and a program
   does not imitate it.** Round 2 compared the two places with a
   lower-casing: on the disk of the development machine `Σ.txt` and
   `ς.txt` are one name, and a save-as with the second spelling made the
   read-only buffer's own file. And the rule was applied to the whole
   path, so two missing files in two distinct folders were refused on a
   disk that tells case apart. The rule is now the one rule 3 states:
   no comparison of names; the folder by what it is; two names in one
   folder are `unknown`.
2. **What a link says about its target is part of the target.** A link to
   `a/` lost the slash; the write through it would fail, and the answer
   was `same`. It is `unknown`.
3. **A fact that changed while it was read is not a fact.** A path read
   as missing, which the walk then found at every name, was answered as a
   place. It is `unknown`.
4. **A row proves its claim, and one row proves one claim.** The row of
   the unchanged buffer checked only the message: an implementation that
   wrote the unchanged text and then showed the message passed it. The
   row of the fileless buffer could pass for the wrong reason. Both
   prove their claim now (a counter on the write primitive; the new file
   name). Every case of the primitive is its own row.

## Not in this part

The doors of part 2. Until part 2 lands, `:wa`, `save-some-buffers`, the
save prompt of `kill-buffer`, the window-close checks and `editor.saveFile`
(the RPC, the fallback bindings) still write a read-only buffer.
The life of the read-only flag under a name beyond the rename (#414) is
the state of #341, not this door.

## For the user

- A new primitive: `file-target-relation`.
- The cost of not imitating the disk: a read-only buffer whose own file
  is NOT on disk cannot save as to a different new name in the same
  folder without force (`new.txt` against `newer.txt` is `unknown`, as
  `Σ.txt` against `ς.txt` is). A name in another folder is another file.
  `:w!` writes.
- A write that reaches nothing (a missing folder, `missing/..`, a slash
  after a missing name) is refused as "cannot be told apart", with the
  read-only message. `:w!` then goes on and fails at the write itself.
- The primitive does not make a write safe against a change of the name
  after its answer: it tells two names apart at the moment it reads them.
