# SPEC-811 — the list of the agents on `SPC x a`: one list in the style of counsel, the live rows first, the preview, Enter (#811, piece 2)

- **Issue**: [#811](https://github.com/mekkamagnus/tmax/issues/811) — piece 2 of it. The pieces before:
  [SPEC-811-agent-of-terminal.md](SPEC-811-agent-of-terminal.md) (landed `d130172b`) and
  [SPEC-811-agent-state-by-manifest.md](SPEC-811-agent-state-by-manifest.md) (landed `630270e4`), whose contract this
  piece reads. The order of the pieces from 2026-12-23 at 02:34: the list (this piece), the hook by which the agents
  report themselves, the 17 rules dropped ([#884](https://github.com/mekkamagnus/tmax/issues/884)), the `*Agents*` buffer.
- **Status**: planned (2026-12-23, 12:40); measured before round 1 (RECORD-811-the-list-of-the-agents, M-1 to M-13);
  built (13:16); its neighbours read (13:44); its edges read (14:02). In grading, branch `issue-811-c`. C-1 corrected
  at the build (M-7), C-5 at its rows (M-10), C-4 at its rows (M-12, M-13): a commit of their own says why.
- **Branch**: `issue-811-c`, from `origin/main` `a08440b0`.

## Goal

`SPC x a` opens ONE list of the agents that run in the terminals of the editor, the way `SPC x b` lists the buffers:
typing narrows, the row under the cursor shows its terminal behind the prompt, Enter gives the keys to that terminal,
C-g leaves the editor exactly as it was. The rows come from `agent-of-terminal` (piece 1b): the PROGRAM a terminal
runs is the identity, and the state is the one the manifest reads. The table of processes is read once, when the
list opens — never at a key.

## Decisions of the user (the comments of the issue and WHICH713-ORDER.md)

1. 2026-12-21, about 15:57 (the issue): "an agent buffer and/or a minibuffer list that will show the running agents
   with their status" — no sidebar.
2. 2026-12-21, about 15:58 (the first comment of the issue): "sort of like a buffer list but for running agents
   'SPC x b'-like but for agents". **The minibuffer list is the first surface; the key is `SPC x a`** ("The tab
   verifies against the which-key census before it binds").
3. 2026-12-21, about 16:05 (the second comment of the issue): "let's get the yes merge the features" — the design of
   counsel-switch-buffer: one merged list, the live rows first (the most recent activity first), a live preview while
   narrowing, the narrowing across every source at once; built in that style, no sidebar (the order, 13:37 on 2026-12-22).
4. 2026-12-22, about 13:37 (Q-6 of the first piece: "The way herdr does"): "**No 'exited' agent is kept in a list**".
5. 2026-12-23, about 02:34 ("go with the recommendation"): the hook by which the agents report themselves is the
   piece right after the list; **"the key measured in a real client against the which-key census BEFORE it is bound"**.

## Design

- **The command** `agent-list` (`src/tlisp/core/agents/list.tlisp`, the module `editor/agents/list`): asks
  `(agent-of-terminal)` ONCE, builds the rows and opens the prompt through `completing-read` (the prompt `Agent: `,
  the history `agent-list-history`, a match required). With no agent: the message `No agent runs in a terminal` and
  no list. The key is bound in the same module: `(key-bind "SPC x a" "(agent-list)" "normal")`.
- **A row** is one agent. Its VALUE is the id of its terminal (two rows never share one); its DISPLAY is the agent, its
  state and its folder — `claude  working  /the/folder` — so that what is typed narrows across the three at once
  (the styles of the stack: orderless, then basic); its ANNOTATION, in the face of an annotation, is the name of the
  view of the terminal (`*terminal*<2>`): where it is. The category `agent` has an annotator of its own
  (`agent-list-annotation`, marginalia). The rows are those of the list at the opening, most recent activity first:
  by `output-ago` (the milliseconds since the last output of the terminal), the nearest first; a terminal that never
  wrote is last. **The engine of piece 1b answers `output-ago` in each agent** (the facts hold it; the engine dropped
  it): the one change to the contract of piece 1b, additive.
- **Read once, at the opening.** The session of the prompt holds the NAME of the table (`agent-list-table`), and the
  table answers the rows built at the opening on every key: `terminal-facts` is asked once by opening and by no key.
  No timer runs while the list is open (M-4: the read is synchronous and the editor waits for it).
- **The preview.** The table names `agent-list-preview`; the stack asks it with the value of the selected row. It
  shows the view of that terminal behind the prompt (`terminal-view-preview`, the module of the shell: as
  `terminal-view-show` does, but the mode of the editor stays); a
  terminal that has no view shows nothing, and the preview ANSWERS that: the stack gives the place of the opening
  back (M-12). A terminal keeps the name of a view whose buffer is gone: there is no view to show then (M-13). The
  view is live while it is shown: the cursor on its last line, the view
  follows what the program writes. The annotations of the rows are those of the opening: they are re-read when the
  input changes (M-13). *(The first text said "the order of the buffers is not changed": measured, a view
  that is shown is written to and rises in recency whatever the switch does — M-10. The module of the shell is
  required when the list asks it, not at the load of the module of the list — M-11.)*
- **The place of return keeps the BUFFER of the opening** (the stack, `editor/completion/minibuffer.tlisp`): a
  preview may change the buffer shown, so the stack keeps its name in the session (`preview-buffer`) beside the line,
  the column and the top, shows that buffer again first on every return (by the silent switch), and then puts the
  cursor and the top back.
  The list of the headings of #690 changes no buffer: for it the step does nothing.
- **Enter**: the accept function gives the id of the row to `shell-resume`: the editor is in its terminal mode and
  the keys go to that terminal. A terminal that ended while the list was open starts nothing (`shell-resume` says so).
- **The manual**: the entry of each new callable in `tlisp.texinfo`, the key in the table "The Keys SPC x" of
  `tmax.texinfo`, and the entry of `agent-of-terminal` names `output-ago`; both `.info` are rebuilt.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | The key, measured BEFORE it is bound `(record)`: `a` was free under `SPC x` — in the sources, in the popup of the model and on the screen of the real client. After the binding: the popup after `SPC x` lists `a : agent-list`, and `SPC x a` opens the list through the real client at every cut a keyboard makes (`SPC x` then `a`; `SPC`, `x`, `a`). *(The first text of this criterion asked for the three keys in ONE write too: measured, they run as three keys of their own through the client, for the existing ` x b` as for this key — M-7 — which is not of this piece.)* | RECORD, M-1, M-2 and M-7; `test/unit/agent-list-811c.test.ts` rows `C-1` |
| C-2 | The rows: one by agent of `(agent-of-terminal)`, in no other way (a terminal that runs a shell alone is no row); most recent activity first; the value is the id of the terminal; the display is the agent, the state and the folder; the annotation is the name of the view; typing narrows across the three at once, and `&` the annotation. | `test/unit/agent-list-811c.test.ts` rows `C-2` |
| C-3 | With no agent: the message `No agent runs in a terminal`; no prompt opens. | rows `C-3` |
| C-4 | The preview: behind the prompt, the view of the terminal of the selected row, up to date, its last line the last row of the window; through the real client its text is on the screen under the prompt. A terminal with no view shows nothing: the buffer of the opening is back (the preview ANSWERS whether it showed the row; the stack gives the place back on nil). From a row with a view to a row without and back. The view of a terminal killed while the list is open: the row stays, its preview shows the buffer of the opening, nothing throws (the annotations of the rows are those of the opening: they are re-read when the input changes). | rows `C-4` |
| C-5 | C-g leaves the editor as it was: the buffer, the cursor and the top of the opening, and the recency of every buffer but the view is as it was (the return switches without raising the buffer of the opening; the view alone rises: it is written to while it is shown — M-10). With no row selected the buffer of the opening is back. A prompt opened over the list gives the place back first. A preview that changes the buffer shown is returned from in ANY list (the stack), and the list of #690 is as it was. | rows `C-5`; `test/unit/preview-of-a-list-690.test.ts`, `pick-a-heading-690.test.ts`, `narrow-by-a-level-690.test.ts` |
| C-6 | Enter: the editor is in its terminal mode on the terminal of the row, from the buffer of the opening. A word no row holds picks nothing (a match is required). A terminal that ended while the list was open starts nothing. | rows `C-6` |
| C-7 | The cost: the table of processes is read ONCE by opening and by NO key of the prompt; no timer runs while the list is open; the time of one opening is printed by the row and measured alone `(record)`. | rows `C-7`; RECORD, M-4 |
| C-8 | `agent-of-terminal` answers `output-ago` in each agent; the rows of piece 1b stay green. | `test/unit/agent-state-manifest-811b.test.ts`; rows `C-8` |
| C-9 | The four inventories (429, 393, 428, the pages of 424 and 425), the reference (469), the keys (448, 470), the rules of docstrings (447) and the frozen lists tell the six new callables and the key; both `.info` are built from their source. | the files named, each alone |
| C-10 | The suite compared by name with main; every NEW name run alone on the head and read. | `(record)` |

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The keys bound under `SPC x` before the piece | 9: `C-c`, `b`, `f`, `n`, `p`, `r`, `s`, `u`, `z` | `(key-bindings)` and the popup after `SPC x` (M-1); `rg -n '"SPC x' src` |
| `SPC x a` anywhere in the tree before the piece | 0 bindings | `rg -n 'SPC x a' src` (one test of #826 reads the key to say it opens no agenda) |
| Callables added (all T-Lisp) | 6: `agent-list`, `agent-list-table`, `agent-list-preview`, `agent-list-accept`, `agent-list-annotation`, `terminal-view-preview` | the export lists of `editor/agents/list` and `editor/commands/shell`; the callables are the 1750 on main `e78d84f6` and these six (the 1746 of `a08440b0` and these six at the build, before the landing of #499 made main's 1744) |
| Primitives of TypeScript added | 0 | — |
| Modules added | 1: `src/tlisp/core/agents/list.tlisp` | required beside `editor/agents/state` in `bindings/normal.tlisp` |
| A function of another module changed | `agent-fact-of` (one key more); `minibuffer-preview-return` and `completing-read` (the buffer of the opening); `terminal-view-show` (its body in a helper it shares with the preview) | `state.tlisp`, `minibuffer.tlisp`, `shell.tlisp` |
| The lists whose table names a preview (the stack returns from each) | 3 after the piece: the pick-list of #690, the `g O` of a Markdown buffer (the same preview) and the agents | `rg -n '"preview" "' src/tlisp` |
| A preview that changes the BUFFER shown | 1 after the piece: the agents (the two of #690 move the cursor in one buffer) | the preview functions of the three tables |
| Files that read the whole tree (the neighbours before round 1) | 429, 393, the registry, the frozen list, 428, 447, 469, 424, 425, 445, 448, 470, 428-info-nodes | `rg -l 'page\|help\|apropos\|describe\|info\|manual\|reference\|standalone\|inventory\|docstring\|registry' test/unit` |

## Open (proposals, until the user decides)

- **Q-1 (asks)** The VIRTUAL rows of the design of counsel (the terminals whose agents ended this session, marked;
  picking one opens a terminal in the same folder). The user decided on 2026-12-22 that **no exited agent is kept in a
  list**, after the word of 2026-12-21; and nothing keeps the name of a program that ended (SPEC-811-agent-state-by
  -manifest, Q-1). (a) This piece lists the live rows alone; the virtual rows come with the piece of the hook, when a
  report says that an agent ended and what it was; (b) this piece makes the facts of a terminal keep the last agent it
  saw and lists it, marked, until the editor ends. Recommended: (a). State: open — built on (a).
- **Q-2 (asks)** How long a row keeps its state. The table of processes is read by a synchronous call that the editor
  waits for (115 to 170 ms alone — RECORD-811-agent-state-by-manifest, 115.4 and 140 to 170 — and 183 to 481 ms
  under the suite of another tab, in two runs: M-4 and its correction). (a) The rows are read once, at the
  opening: a row shows the state at the opening, the preview behind the prompt is the screen as it is now, and no
  timer runs; reopening the list reads again; (b) the state of each row is read again at every key by the manifest
  alone (no read of the table: the engine costs 2.6 to 8.8 ms by agent, the record of piece 1b), so that a row changes as the user types; (c) a timer while
  the list is open. Recommended: (a) — (c) would stop the editor that long at every tick; the timer of a surface that
  stays is the piece of the `*Agents*` buffer. State: open — built on (a).
- **Q-3 (asks)** What a row reads. Recommended: the display is the agent, the state and the folder (what is typed
  narrows the three), the annotation the name of the view. State: open — as built.

## Out of this piece

- The virtual rows of the ended (Q-1): with the piece of the hook, or the facts keeping the last names.
- A state read again at a key, a timer (Q-2); the `*Agents*` buffer and its slow timer (a later piece).
- Ending a terminal from the list (`k`), and any other act on a row (#702).
- The hook by which the agents report themselves (the next piece of #811).
- **Three keys in ONE write run as three keys of their own through the real client** — ` x a` after this piece as
  the existing ` x b` before it (M-7): the server puts the frame back before each key of a sequence typed without a
  pause. A keyboard makes a pause between two keys; a paste does not. The lead files it.
- **A prompt opened over another leaves the editor in the mode `mx` with no prompt when it closes** (M-8; on main
  `a08440b0` as on the branch): its mode of return is the mode at its opening, which was `mx`. The lead files it.
- The third key of an unbound sequence under a prefix runs as its own key: `SPC x a`, before this piece, ran `a`
  (append: the insert mode) — found at the census (M-2), left as it is.

## Where the rest is

- The record of the run: `RECORD-811-the-list-of-the-agents.md`.
- The order of the tab: `WHICH713-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/811c/` (not committed).
