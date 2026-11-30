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
2. `force` (the second argument, `:w!`) lifts the flag for that one save.
   The flag stays: the next `:w` refuses again. It lifts the check of a
   file that changed on disk too, as it did.
3. A save-as (a FILENAME given) writes that other file and is not concerned
   by the flag — as in Vim, where `:w <other>` is not `:w`. A FILENAME that
   names the file the buffer already has, by any spelling (a `.` folder, a
   link), IS `:w`: it is refused the same way.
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
      with force it writes.
- [x] What stays as it was: `:w` on a writable buffer writes; `:w!` lifts
      the check of a changed file.
- [x] Seen to fail first: every row named "red first" fails on main
      `e54a1f93` (11 of the 16 rows; the five that pass there are named
      "guard"). The own-file row was written after the first change and
      seen red on that change (`a55de1af`).
- [x] Typecheck passes for the four projects.
- [ ] Full unit suite: the failures are exactly the known set of #345
      (16 tests); `tmax-use`: 60 passed, 2 failed (#343, #344). Run once
      at the end, behind the gate that counts the sweep as a heavy run.

## Tests

`test/unit/read-only-save-388.test.ts` (16 rows: 11 named "red first",
5 named "guard"). The two rows that change a file on disk after a save
wait two milliseconds first: the check of the
editor compares modification times to the millisecond, and a change in
the same millisecond as the save is not seen — a limit of that check
(from #65), there before this change and not touched by it (#413). Every row reads the file
on disk. `editor-quit` is replaced in the test's own editor by a counter, so
"does not quit" is a fact. The files are made under the private temp folder
of the test.

## Not in this part

The doors of part 2. Until part 2 lands, `:wa`, `save-some-buffers`, the
save prompt of `kill-buffer`, the window-close checks and `editor.saveFile`
(the RPC, the fallback bindings) still write a read-only buffer.
