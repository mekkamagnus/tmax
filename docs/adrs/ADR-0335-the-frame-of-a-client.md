# ADR-0335 — The frame of a client: the window on the wire, the order of the keys, the terminal of a frame

**Issue:** the repair of the ADW run of RFC-054 (the help pages a person can read) · **Spec:**
[SPEC-RFC054-run-repair](../specs/SPEC-RFC054-run-repair.md), criteria G, K and Z
**Status:** accepted · **Date:** 2026-12-15

## Context

An ADW run built the seven pieces of RFC-054 in a worktree. Its build did not load: two
parentheses were misplaced in `src/tlisp/core/commands/describe.tlisp`, and the module closed
early, so every definition after it was undefined. A working tab repaired that build on top of
it, piece by piece, and measured each page through a real client. The measuring found three
defects of the editor itself, which the pieces of RFC-054 had brought to light but do not own:

1. **A blank end in a real client.** After `40j`, or `G`, on a long buffer, a client drew
   blank rows. `editorStateToJson` (`src/server/serialize.ts`) began the window it sends at
   the top the editor keeps. That top stays at 0 when a command moves the cursor. The client
   then drew rows near the cursor that were not on the wire. The capture of the daemon was
   right: the text was in the editor and not on the screen.
2. **A name written in one write lost its order.** The TUI client had a loop of its own for
   every chunk of the terminal. An Enter that arrived in a later chunk overtook the rest of a
   name that was still being sent, so the keys of the name did not reach their page in the
   order in which they were typed (K-2 of the spec).
3. **A client of 100 columns was answered as one of 80.** The editor of a daemon answered
   80 by 24 to the commands of a frame: the size of its own terminal, not the one of the
   client that asked. `zl` scrolled by the wrong half, and the popup of which-key was laid
   out for the wrong frame.

## Decision

**The frame of a client is drawn by three rules, each in the code once.**

1. **The window on the wire begins where the window of the client begins.**
   `wireWindowTop` (`src/server/serialize.ts`) computes the top as the renderer does
   (`getWrappedViewportTop`) for the rows of the buffer area of the client, found from the
   cursor. Without a wrap the window runs through the line of the cursor. The wire carries
   the row of the message too, as the capture draws it, and a short buffer ends with its
   filler `~` and not with numbered empty rows. The frame a client draws from the wire is the
   frame the capture draws from the whole state, on every row. The cost stays that of a
   window.

2. **The keys of a client keep their order.** The chunks of the terminal are sent one after
   the other (`sendInOrder`, `src/client/input-order.ts`). A name written in one write and an
   Enter that arrives while the name is still being sent: the page opens whole and no key of
   the name reaches it.

3. **For the time of a command, the terminal of the editor is the terminal of the frame that
   asked.** `editorTerminalOfFrame` (`src/server/frame-terminal.ts`) stands the size of the
   frame in for the size of the editor's own terminal. The size is the one of the command
   that asks: it holds across what the command awaits, while a command of another frame runs,
   and the work the command starts keeps it. A terminal that cannot stand in is left alone.
   After each command the editor answers for its own terminal again.

What is NOT decided here:

- the price of rule 2: a chunk now waits for the round trip of every key of the chunks
  before it, so keys held down on a slow daemon queue. The user chose to leave it (O-21 of
  the spec). To change it, the render of a key is not awaited while a chunk waits.
- the rest of RFC-054: the seven pieces stand as their issues record them. #446, #447 and
  #450 stay open, each with a criterion not met by its letter.

## Consequences

- A client shows the rows near the cursor on a long buffer. The tests that compare the frame
  of a client with the frame of a capture now hold on every row
  (`test/unit/wire-window-449.test.ts`).
- A paste is one input. The TUI client has one place that orders the keys
  (`test/unit/client-input-order.test.ts`, one row through a real terminal).
- Two clients of different sizes on one editor each scroll by half the width of their own
  frame (`test/unit/frame-terminal-size.test.ts`). `TerminalIO` has an optional
  `setSizeOverride`; `TerminalIOImpl` has it. One slot for the whole process, held across an
  `await`, does NOT hold: each command keeps its own size.
- The help pages lost no text at the edge of the window (#449) and the search in a page
  works (#451): both are closed.

## Lessons

Written on 2026-12-15, before the worktree of the tab was removed. Its order, its record and
its evidence (`GRADE/r054/`) were never in the repository. The record of the rounds is
[SPEC-RFC054-run-repair](../specs/SPEC-RFC054-run-repair.md) and
[RECORD-RFC054-run-repair](../specs/RECORD-RFC054-run-repair.md).

### Of the code

1. **A pattern narrower than its rule passes while the descriptions break it.** Widen the
   pattern, then keep a list of the phrases that speak of the thing in another sense, and
   assert that each phrase is still found.
2. **One slot for the whole process held across an `await` is a class of defect, and a list
   of sizes does not close it.** `AsyncLocalStorage.run(size, fn)` gives each command its own
   size. `enterWith` leaks into the synchronous context of the caller.
3. **A build that does not load hides every test.** Read the first error of the load before
   any test: the module that closes early makes every name after it undefined.

### Of the evidence

4. **A criterion that carries a number needs the log of that number kept with it.** A number
   whose log is gone is withdrawn, not repeated.
5. **A script that writes a number into a document can write it wrong.** Read every number
   the script printed before the commit. Four numbers of the record were wrong.
6. **The suite of a piece is proved on the source of `main` itself** when a failure must be
   named as main's: run the suite once with the source files of the piece put back to what
   `main` has.
7. **A rebase before the landing moves every commit a record cites.** Write the mapping in
   the record, and do not push the rebased branch over the old one.
8. **A piece of 3,000 changed lines does not fit one reading of a grader.** Round 2 said what
   it did not read. A piece is split by meaning before round 1.

### Of the work

9. **One heavy run at a time needs a gate that sees a chain of single-file tests.** Between
   two files of a chain there are seconds with no test process: a gate that looks once calls
   such a gap open, and two heavy runs overlap (the load reached 167 on 8 CPUs on
   2026-12-15 at 04:48). Look a second time before the gate is called open.
10. **`typecheck:test` before each commit, also after the last edit of a test file.** A
    commit went in without it and was caught at the head of the next round.
11. **Set a variable on its own line.** `python3 … && W=…; sh one.sh $W …` shifts the
    arguments of the command after `;` when the first command fails.
12. **Never `sh` a Python file**: the shell runs its docstring.
13. **A reading plan is built from anchors in the order of the file, each found once**, and
    it is read before the round.
14. **Read the screen with `tmax --capture`**: the frame as ANSI with its colours, through
    the daemon. The HTML page is for a person.
