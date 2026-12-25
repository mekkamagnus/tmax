# RFC-064: a file changed on disk — the editor reloads a clean buffer, marks one with unsaved changes, and looks at the disk in three layers

**Status:** PROPOSED on 2026-12-25 at 18:35. Proposed by the lead at the word of the user ("file it and /ask-user-question for the
other decisions you need so that the issue and rfc are ready to go. I want the perfect mix of all of those options").
**Tracking issue:** #903. **Decided by the user:** the ten points of the table below. **The lead's proposals (not decided):**
§9 (the order and the content of the pieces) and the four open points left in §10, each with its recommended option.

Related: #329 (the primitive of file events), #413 and #692 (two bugs on the same code, folded in by the user's word),
#624 and #504 (what a save does today when the file changed), #581 (a bug of `revert-buffer`), #855 (the task list
rebuilds when a file it reads changes), #880 (the warning for buffers with changes not saved).

## 0. Summary

A buffer keeps a copy of its file. Another program changes the file — an agent, `git`, another editor, the lead
writing a note — and today tmax says nothing: the buffer shows the old text until something reads the disk again.
Neovim calls the answer `checktime`, Emacs `auto-revert`. This RFC brings it to tmax, as **three layers**:

1. **When a buffer is shown**, the editor looks at the file once.
2. **Every two seconds**, it looks at the files of the buffers on screen.
3. **The system tells it** when a file changes; where that works, it replaces the timer.

And **one rule** behind all three:

- **A buffer with no changes of the user's is reloaded**, the cursor where it was, and the status line says so once.
- **A buffer with changes of the user's is never replaced.** The mode line says `changed on disk` until the
  question is settled, and the question is asked **when the user saves**: overwrite, or look at the difference first.

## Decisions of the user (the trail)

| When | The word of the user (a dialog of the lead; the label chosen, quoted) | What it fixes |
|---|---|---|
| 2026-12-25 at about 18:15 | "What is the functionality where if you view a buffer it will tell you if the underlying file has been edited? … Right now when I go back to the tmax editor containing today's daily it doesn't update itself or inform me that the file has been updated" | the problem: the buffer is shown and the disk is not read |
| 2026-12-25 at about 18:24 | "file it and /ask-user-question for the other decisions you need … I want the perfect mix of all of those options" | an issue AND an RFC; every way of looking at the disk is taken |
| 2026-12-25 at 18:25 | **"Reload and say so (Recommended)"** | §2: a clean buffer is reloaded, the cursor kept, one message |
| 2026-12-25 at 18:25 | **"Mark it, ask at save (Recommended)"** | §2 and §5: a buffer with unsaved changes is never replaced; the mark; the question at save |
| 2026-12-25 at 18:25 | **"All three, as layers (Recommended)"** | §3: on show, then the timer, then the events of the system |
| 2026-12-25 at 18:25 | **"Every 2 seconds (Recommended)"** | §3, the second layer |
| 2026-12-25 at 18:27 | **"SPC x R (Recommended)"** | §6: the key of the reload, measured before it is bound |
| 2026-12-25 at 18:27 | **"Mode line and message (Recommended)"** | §2 and §7: how the user is told |
| 2026-12-25 at 18:27 | **"Fold both in (Recommended)"** | #413 and #692 are fixed by this work; the content is compared when two times are equal (§4) |
| 2026-12-25 at 18:27 | **"One watch for both (Recommended)"** | §8: the task list rebuilds through the same mechanism |
| 2026-12-25 at about 18:54 | **"Fold it in (Recommended)"** (on #581: "reload this buffer" can open a second buffer for one file) | §9, piece 1: #581 is fixed where the reload is built |
| 2026-12-25 at about 18:54 | **"1 for now but perhaps later it will use our diff mode functionality"** (on the difference of `d` at save) | §5: a diff in a read-only buffer `*Changes on disk*`; when tmax has a diff mode of its own, `d` opens it (a later piece) |

## 1. What stands today

- **A buffer knows the time of its file.** `save-know-file` (`src/tlisp/core/commands/save.tlisp`) keeps, for each
  path, what `file-modtime` answered when the buffer came to know it: at the open, at a revert, when a saved
  workspace brings it back, after every save.
- **A save is refused while the time of the file differs** (#624): `:w`, `:wq` and `:x` write nothing and the status
  line says that the file changed on disk since the buffer knew it; `:w!` writes the text of the buffer over the
  newer file.
- **`revert-buffer` reads the disk again**, by M-x alone; it has no key.
- **Nothing reads the disk when a buffer is shown.** A switch of buffer, the next and the previous buffer, the
  `tmax <file>` of a client: none compares the time of the file with the time the buffer knows. This is the gap.

Three open issues sit on the same code: **#413** (two times are compared to the millisecond: a change that lands in
the same millisecond as a save is not seen, and `:w` overwrites the other program's text), **#692** (on a buffer with
NO changes whose file changed, `:w` writes nothing and says that the disk holds the newer text — decided by the user
on 2026-12-20, not built), and **#581** (`revert-buffer` on a buffer not named by the path of its file opens the disk
under a second buffer: two buffers for one file).

## 2. The rule (decided by the user)

When a check (§3) finds that the file of a buffer differs from what the buffer knows:

**A buffer with NO changes of the user's** (`buffer-modified-p` is nil):

1. The text of the disk replaces the text of the buffer.
2. The cursor stays on its line and its column; when the line is gone, it goes to the last line.
3. The buffer knows the time of the file it now holds.
4. The status line says, once: `Reloaded: the file changed on disk`. The message is in `*Messages*` once too.
5. The undo list of the buffer starts again: the reload is not a step to undo.

**A buffer WITH changes of the user's**:

1. Nothing in the buffer is touched.
2. The mode line shows `changed on disk` beside the name of the buffer, for as long as it stands (§7).
3. One message: `<buffer>: the file changed on disk; your changes are kept`.
4. The mark goes when the file is read again by the user (`SPC x R`, which asks `y` first, since the changes of the
   buffer are lost), when the buffer is saved after the question of §5, or when the buffer is closed.
5. **The save asks** (§5).

## 3. The three layers (decided by the user: all three, each landing on its own)

**The first layer — when a buffer is shown.** One check each time a buffer with a file comes on screen: the switch
of the buffer list, `next-buffer` and `previous-buffer`, `SPC x f` and `:e`, the open a client asks (`tmax <file>`,
the RPC `open`), and a buffer shown in a second window. The cost is one `stat` of the file by show: a read of a
few kilobytes follows only when the time differs and the buffer is clean.

**The second layer — the timer.** Every **2000 ms**, the files of the buffers SHOWN in a window of a client are
looked at, once each. Nothing wakes while no client is shown: the daemon alone does not poll. An editor run in the
process of a terminal (without a client) is "a client". The interval is one variable, with a function to set it
(`auto-revert-interval-set`; measured before the name is fixed). The first tick stands two seconds after the last
change of what is shown.

**The third layer — the events of the system.** The primitive pair of #329 (`file-watch-start`, `file-watch-stop`):
one watch on the FOLDER of each file shown, not one by file. An event for a folder triggers the check of the buffers
of that folder at once, and the timer no longer looks at those buffers. **The timer stays where the events do not
come**: a watch that ends by an error puts its folder back on the timer and says why in `*Messages*`; a folder that
gave no event in a change measured by a test of the piece is a defect of the piece. What an editor that saves by
renaming does, what a folder on a network disk does, and what two changes in one second do on macOS is MEASURED in
the piece and written in its record.

**Every layer calls one door**, so the rule of §2 is written once (§6).

## 4. How a change is known (the user's word on #413: the content is compared when two times are equal)

The file of a buffer **changed** when:

1. its time (`file-modtime`) differs from the time the buffer knows — the common case, the only one a tick needs; or
2. its time is equal and its size differs; or
3. its time and its size are equal and its CONTENT differs from the text the buffer holds. The content is compared
   at a show and at a save (both rare), never at each tick. This is the fix of #413: a change that lands in the same
   millisecond as a save is seen at the next show or save.

The file is **gone** when it is not on the disk any more: the buffer keeps its text; the mode line says `file gone`;
a save writes the file again and says so.

A file written under its name by a program that renames (many editors) is followed: the path is the same.

## 5. At save, a buffer with changes whose file changed (decided by the user: mark it, ask at save)

`:w`, `:wq`, `:x`, `SPC x s` and `save-some-buffers` ask, on a buffer marked `changed on disk`:

```
<buffer>: the file changed on disk and this buffer has changes.
 o  overwrite the file with this buffer      (what :w! does today)
 d  see the difference first
 q  stop: nothing is written
```

- **`o`** writes the buffer; the buffer knows the time of the file; the mark goes.
- **`d`** shows the difference and the question stands after it. Decided by the user on 2026-12-25: **for now** a diff in a
  buffer `*Changes on disk*` of its own, read-only — the lines the other program removed and the lines the user added —
  with `q` back to the question; **later**, when tmax has a diff mode of its own, `d` opens that mode (the word of the
  user: "1 for now but perhaps later it will use our diff mode functionality").
- **`q`** writes nothing. `:wq` and `:x` do not quit.
- **A script and the RPC** (`save-file`, the RPC `save-buffer`) get no question: they are refused, as today, and
  their answer names the reason; the caller decides (`:w!` is the way to write on purpose).

**A buffer with NO changes whose file changed at save** (#692, decided by the user on 2026-12-20): with the layers
of §3 the buffer was reloaded already; when the change lands between a tick and the save, `:w` **writes nothing**,
reloads the buffer (the rule of §2) and says: `The disk holds the newer text: reloaded, nothing written`. `:w!`
writes the text of the buffer on purpose, as before.

## 6. The doors, the names and the key

| Name | Does | Piece |
|---|---|---|
| `buffer-file-changed-p` | answers `changed`, `gone`, or nil: the state of the file of the current buffer (or of the buffer named) against what the buffer knows | 1 |
| `buffer-file-check` | the ONE door: makes the check and applies the rule of §2; every layer calls it; answers what it did (`reloaded`, `marked`, `gone`, nil) | 1 |
| `revert-buffer` | reads the disk again; on a buffer with changes it asks `y` once; #581 is fixed here (one buffer for one file) | 1 |
| `SPC x R` | the key of `revert-buffer`, beside the keys of the buffers; measured in a real client before it is bound; a key the terminal does not deliver is not bound | 1 |
| `auto-revert-interval` and its setter | the interval of the timer, 2000 ms by default; nil turns the timer off | 2 |
| `file-watch-start`, `file-watch-stop` | the primitive pair of #329 | 3 |
| `markdown-datatable-refresh` on `changed` | the task list rebuilds through the same door (§8) | 4 |

The logic is T-Lisp in a module of its own (`editor/commands/auto-revert`); the timer and the watch are primitives
of the core on the model of the timer of which-key and of `make-process`. The check lives in the daemon: the buffers
are there, and one check informs every client.

## 7. How the user is told (decided by the user: mode line and message)

| What | The mode line | The status line and `*Messages*` |
|---|---|---|
| a clean buffer was reloaded | nothing (it is current) | once: `Reloaded: the file changed on disk` |
| a buffer with changes: the file changed | `changed on disk`, as long as it stands | once: `<buffer>: the file changed on disk; your changes are kept` |
| the file is gone | `file gone` | once: `<buffer>: its file is gone from the disk` |
| a watch failed; the timer took its folder | nothing | once: `Watching <folder> ended (<why>): the timer looks at it` |

The mark is drawn between the name of the buffer and its mode. Its width on a client of few columns is measured in
the piece; the status line is never replaced by it.

## 8. The task list through the same door (decided by the user: one watch for both)

The datatable (#851) reads a set of files and keeps its rows. When a file of its set is found `changed` by any layer,
the view rebuilds once, after the last change of 500 ms (two files changed together rebuild once), only while the
view is shown; the cursor stays on its task when the task is still there. A change made BY the view (`t`, the refile)
writes the file and makes the buffer know the new time at once, so the view does not reload what it just wrote.
`g` reads the files again, as today. The row of #855 lands right after piece 1, on the first layer; the timer and
the events serve it when they land.

## 9. The pieces (each graded, each landing on its own)

1. **The rule and the first layer**: `buffer-file-check`, the reload of a clean buffer (the cursor kept), the mark
   and the messages, the question at save (with its difference, `d`: a diff in `*Changes on disk*`, read-only), `SPC x R`,
   #692, #413 (the content compared at a show and at a save), **#581** (decided by the user at about 18:54: "Fold it
   in"), and the rows SEEN red on main before the piece.
2. **The timer**: the second layer, the variable and its setter; measured: the cost of a tick with 1, 4 and 12
   buffers shown, and that no tick wakes with no client.
3. **The events of the system**: the primitive pair of #329, one watch by folder, the timer stepped aside per
   folder, the measures of §3.
4. **The task list**: the view rebuilds through the door (§8) — it may land after piece 1, before 2 and 3.

Each piece is measured in a real client: a file changed by another program while the buffer is shown, a buffer with
changes, a file gone, two clients on one daemon.

## 10. Open points (the lead's proposals; each with its recommended option; none of O-3 to O-6 is decided)

O-1 (the difference of `d` at save) and O-2 (#581 in this work) were DECIDED by the user at about 18:54 on 2026-12-25:
see §5 and the first piece of §9. They are kept here as names the record of piece 1 may cite.

- **O-3. The mark on a client of few columns.** Recommended: `changed` alone when the line of the client is narrower
  than the measure names, and the whole sentence in the message.
- **O-4. A clean buffer is shown in two clients and reloaded in one.** The daemon holds one buffer: both see the new
  text. No question; written as a row.
- **O-5. A file too large to read at each show.** Recommended: no limit in this RFC; the time of a reload of a file
  of 50,000 lines is measured and written in the record of piece 1.
- **O-6. The prompt of the question at save in a client of few rows.** Recommended: the yes/no door of the minibuffer
  the save of some buffers already uses (`save-some-yes-no-table`), extended by one letter.

## 11. Alternatives considered

- **The events of the system alone.** The most immediate; also the most fragile (a folder that sends no event, an
  editor that saves by renaming, events that come together). The user chose all three layers.
- **Only a message, never a reload.** Quiet, but the user asked that the buffer update itself.
- **Ask each time for a clean buffer.** A question for every file an agent touches; the user chose the reload.
- **Save both, with a copy of the file (`name~`).** No question, and copies pile up; the user chose to be asked.
- **Refuse the save of a marked buffer.** Safe, and a dead end until the user reloads and loses the changes; the user
  chose the question with the difference.
- **A three-way merge at save.** The best answer and the largest piece; out of this RFC (§12).

## 12. Out of scope

A three-way merge of the buffer, the file as it was and the file as it is; files on a remote machine; a tilde copy of
the overwritten file; a mode line configurable by the user; the revert of a buffer with no file.

## 13. Related

#329, #413, #692, #581, #624, #504, #855, #880 (the warning for buffers with changes not saved reads
`buffer-modified-p` today and may read the mark too), #576 (the autosave of the workspace and the flags of the
buffers). In Emacs: `auto-revert-mode`, `global-auto-revert-mode`, `revert-buffer`, `verify-visited-file-modtime`,
`file-notify`. In Neovim: `:checktime`, `autoread`, `FileChangedShell`.
