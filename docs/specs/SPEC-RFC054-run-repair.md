# SPEC-RFC054-run-repair: The repair of the run of RFC-054: the help pages, their descriptions, and the wire of a real client

**Status:** Proposed 2026-12-14. Branch `rfc054-run-repair`, from `main` `fbee7efa`. Under the order of the lead of 2026-12-14 ("Lead takes it over"): graded to 9, then it lands.

**Issues:** #446 (the faces), #447 (the text of a description), #449 (the text at the edges of a window), #450 (the other pages), #451 (the search). **Design:** [RFC-054](../rfcs/RFC-054-help-pages-readable.md), sections 3.3 to 3.7 and 4. **Not an issue, found and repaired here:** three defects of the daemon and of its client.

## Goal

A person who opens a help page of tmax reads it: its descriptions are written for the one who presses the key, a key, a mode, a description and a note are told apart, no word is lost at the edge of the window, and the page a real client shows is the page the capture shows.

## What the branch holds

Three commits on `main`, each verified at its own tree (its tests, `typecheck:src` and `typecheck:test`):

1. `1885b389` — the descriptions and the rules that hold them (#447): 53 files.
2. `bfe9eeb8` — the help pages, their faces, their text and the search (#446, #450, #451): 23 files.
3. `11f39dff` — the window on the wire, the order of the keys of a client, the terminal of a frame: 18 files.

`src/tlisp/core/commands/describe.tlisp` is in two steps: its descriptions in the first commit (55 hunks), the repairs of its pages in the second.

## Criteria

Each criterion is checked by the rows named beside it. The state is the one read at `11f39dff` on 2026-12-14. A verdict has one line by criterion (`D-1 MET`) and `GRADE: N/10` last. The criteria X-1 and X-2 ask for the record of a run: they are judged once, in the chain of the end.

### D. The text of a description (#447, RFC-054 3.4 and M3) — `test/unit/description-rules-447.test.ts`

- **D-1 R2** is held on every description a page can show: no name of a spec, an RFC, an issue, an audit or a decision (each reference is a comment above its definition). Open only in the 11 files of fikra, a subsystem whose work is parked: 42 lines, held by a ratchet. Rows "D5 R2 …" (two).
- **D-2 R3** is held everywhere: no line says where a command is bound, or that M-x finds it — the 26 descriptions corrected, and for each the key is on the page, or in the description, or M-x lists the command. Rows "D2 …" (four).
- **D-3 R6** is held on every module and on every mode: one spelling of a key, that of the key handler — the 13 descriptions and the 5 mode docs, and the key still runs the command where the description says. Rows "D3 …" (two).
- **D-4 R4** is held everywhere: no file of TypeScript, no sync stub, no known limitation. Row "D5 R4 …".
- **D-5 R5** is held on every command: no value returned, unless a person uses the value (the commands named with their reason in the row). Row "D5 R5 …".
- **D-6 R1**, a first check: every command has a first sentence and it begins with an act; no act is kept for nothing. Row "D5 R1 …". The sense of each sentence is a reader's (Open, O-14).
- **D-7** the test reads every description: the table of the documentation, the functions the list of M-x is built from, the functions of the loaded modules (exported or not), the variables and the major modes. Row D1.

### F. The faces on the pages (#446, RFC-054 3.3 and M4)

- **F-1** five faces in the table, beside the face of a link: `help-heading`, `help-mode-name`, `help-key`, `help-text`, `help-note` (`src/syntax/faces.ts`); `face-set-style` and `face-style` let a theme change a style. Rows `help-faces-446` (9), `editor-api-registry` (the inventory: 469 names).
- **F-2** each kind of page sets them: the page of a mode, of a function, of a key, of apropos (`help-set-kind-faces`). Rows `help-faces-446`.
- **F-3** the lines of a definition a page shows have no face of a kind. Rows `help-faces-446`, `help-capture-446`.
- **F-4 (M4)** a capture in HTML: every range that has a face is on the page with the style of its face; a theme is on the page. Rows `help-capture-446` (9).
- **F-5 (O-12, first option)** on the page of a variable the name of the variable has the face of a mode, on its title and on the line of its value. Rows `help-faces-446` ("O-12 …"), `help-page-faces` (F1-10).

### T. The text at the edges of a window (#449, RFC-054 3.5 and M5)

- **T-1** `*Help*` keeps the whole text of its page and wraps (visual-line on, auto-fill off; each window at its own width). Rows `help-wrap-449` (7).
- **T-2 (M5)** for seven kinds of page at 80, 120 and 200 columns, a capture at every line the window can begin with gives each line of the buffer as the text of its rows; nothing is replaced by an ellipsis. Rows `help-scroll-449` ("M5 … every line of the buffer is the text of its rows on the screen").
- **T-3** the page of a variable in its line of one piece gives its whole line to the side, character for character. Row `help-scroll-449` ("… the captures that scroll to the side give the whole line").

### G. The window on the wire (found through #449; RFC-054, row 5)

- **G-1** the window on the wire begins where the window of a client begins, found from the cursor and not from the top the editor keeps (`wireWindowTop`, `src/server/serialize.ts`). Rows `wire-window-449` (the first five).
- **G-2** the frame a client draws from the wire is the frame the capture draws from the whole state, on every row — the row of the message of a client included (O-1) — : five kinds of buffer, with and without wrap, five sizes, 460 cells; a short buffer with the filler of its end (O-2); and on a real editor after `40j` and after `G`. Rows `wire-window-449` (the matrix, the row of a short buffer and the two on a real editor).
- **G-3** the cost stays that of a window. Row `wire-window-449` ("the cost stays that of a window").
- **G-4** the path without a terminal carries the tail of the buffer at every size. Row `render-blank-tails-matrix` ("… the no-frame default path carries the tail at every size").

### K. The keys of a client keep their order (found through #449)

- **K-1** the chunks of the terminal are sent one after the other (`sendInOrder`, `src/client/input-order.ts`). Rows `client-input-order` (the two pure rows).
- **K-2** through a real terminal: a name written in one write and Enter that arrives while the name is still being sent — the page opens whole and no key of the name reaches it. Row `client-input-order` (the real terminal).

### Z. The terminal of a frame (found through #449)

- **Z-1** the terminal of the core can stand in for the terminal of a frame; a terminal that cannot is left alone. Rows `frame-terminal-size` (the first four).
- **Z-2** through a real client of 100 by 30: `z l` scrolls 50 columns, `z z` centres for 30 rows, an evaluation asked for by a frame sees 100 by 30; after the command the editor answers for its own terminal. Rows `frame-terminal-size` (the three through a real client).

### P. The other pages (#450, RFC-054 3.6 and M10)

- **P-1 (M10, half)** the module is said once on the page of a function, in the line of its signature. Rows `function-page-once-rfc054` (two), `help-page-faces`, `definition-source-426`.
- **P-2** a recorded page is tested by asserting its new content and keeping the comparison for all that did not change (`test/helpers/help-pages-rfc054.ts`). Rows `help-text-424` (28), `special-forms-428` (21), `variable-page-425` (32).

### S. The search in a help page (#451, RFC-054 3.7 and M8)

- **S-1** `/` asks for a word and keeps the rows that hold it, on the page of a mode, of apropos and of apropos-documentation; the titles stay. Rows `help-search-451` (16).
- **S-2** `/` with no word shows every row; Escape at the prompt leaves the search with every row on the page. Rows `help-search-451`.
- **S-3** `v` keeps its two uses. Rows `help-search-451`, `variable-page-425`.
- **S-4 (M8)** through a real client. The describe "the real path" of `help-search-451`.
- **S-5 (O-6, first option)** Escape on a filtered page shows every row and stays in the help buffer; a second Escape leaves the help. Row `help-search-451` ("O-6 Escape …").

### R. Through a real client (the rows that need one)

- **R-1** `G` on the page of the mode: the last rows are on the screen, not blank. Row `help-scroll-449`.
- **R-2** the page of a variable in its line of one piece, scrolled to the side with `z l`: the whole line of the page. Row `help-scroll-449`.
- **R-3** the page of a mode in a terminal of 220 by 300. The describe "the real path" of `mode-page-445`.

### X. The records of runs

- **X-1** the full unit suite, once, behind the gate. Judged in the chain of the end.
- **X-2** the sweep of tmax-use, once, behind the gate. Judged in the chain of the end.
- **X-3** `typecheck:src`, `typecheck:test` and `typecheck` exit 0 on the head. MET at `11f39dff`.
- **X-4** the focused files at the head, one at a time: 30 files, 491 pass, 0 fail; and the two tests `main` added that read the descriptions: `format-434` (27), `tlisp-reference-469` (11). MET at `11f39dff`.
- **X-4b** the broader check after the rebase, with the first options built: the 234 files that read a page, a description, the wire, a client or a server, one at a time (2026-12-14, the tree of `e769f61d`) — 4727 pass, 12 fail in 10 files. Two rows pinned the size of the window and are read again in `058288a5` (`reconnect-ladder`: 49 rows served; `search-face-422` S-7: the matches of 13 rows), each file green alone after. The other eight files fail on `main` `fbee7efa` itself, with the same rows (below). MET at `058288a5`.
- **X-5** no run touched the sockets of the user. MET: every run of this repair under a private socket, home and temp folder; `/tmp/tmax-501` was empty and last changed on 2026-12-10 before the runs and after them.

## The census of each class (a search of the code at `11f39dff`)

1. **Descriptions by rule** — 1455 docstrings, read by the row D4: R2 1 (the exemption named), R3 0, R4 0, R5 64 (15 in the scope held, counted), R6 0; in the files of fikra, outside the scope held, 42 lines in 11 files.
2. **Modules whose every description holds R2** — the 39 of `R2_DONE` in the rule test; 7 descriptions corrected name by name (`R2_CORRECTED`); one exemption (`browse--issue-pattern`).
3. **Descriptions that said where a command is bound** — the 26 of the table `SAID`: where each key is found now.
4. **Keys spelled as Emacs does** — the tables `CORRECTED` of rows D3: 13 descriptions, 5 mode docs.
5. **Faces** — `FACE_STYLES` in `src/syntax/faces.ts`: eight names, six of this RFC (the five faces and the face of a link) beside `help-path` and `help-count` of #423; two primitives (`face-set-style`, `face-style`).
6. **Pages that set the faces of a kind** — `help-set-mode-faces`, `help-set-key-page-faces`, `help-set-apropos-faces`, `help-set-prose-faces` (the page of a function, of a variable, of a macro).
7. **Builders of the window on the wire** — six: `keypress` with a frame (two paths), `keypress` without a frame (two), `render-state` with and without a frame.
8. **Readers of the top of the window on the wire** — `ViewportBuffer` (`jsonToEditorState`), the client (`getVisibleViewportTop`, `getWrappedViewportTop` in `src/client/tui-client.ts`), `repaint-decision.ts`.
9. **Readers of the size of the terminal** — `editor.ts` (the primitive `terminal-size`; the ops of windows; the switch of a buffer), `tlisp-api.ts` (`terminal-height-get`, `terminal-width-get`), `motions.tlisp` (eight uses, in eight commands: `scroll-cursor-center`, `scroll-cursor-bottom`, `scroll-column-left`, `scroll-column-right`, `scroll-cursor-end`, `vim-window-middle`, `vim-window-bottom`, `vim-scroll-line-up`).
10. **Paths that run a command in the scope of a frame** — `keypress` (the branch of a frame) and the four handlers under `withWorkspaceOverride`: `open`, `eval`, `insert`, `command`. `save-file` and `query` are not under it: they run no command of T-Lisp.
11. **Handlers of the input of a terminal** — the TUI client: one (`process.stdin.on("data")`); the embedded frontend has its own, serialized since #195 (`dispatchSerialized`, `src/steep/input.ts`).
12. **Tests through a real client** — five describes: `help-scroll-449` (two rows), `help-search-451`, `mode-page-445`, `client-input-order`, `frame-terminal-size`.

## Baseline failures (not chased)

Proved on the unchanged base `3d76ccf5`; and on `main` `fbee7efa` itself, on 2026-12-14 in a detached worktree since removed, for: `save-chain`, `stop-embedded`, `wq-save-gate`, `editor-fixture-isolation`, `helpful-rich-help`, `save-as-mode-detect`, `tmax-use/client`, `tmax-use/instance`, `chore44-baseline-inventory` — each with the rows named here.

- `confirmation-mediate` 8 rows (#210); `markdown-module-boundaries` 2 (AC11.1, AC11.2; confirmed by the user).
- `helpful-rich-help` 1; `save-as-mode-detect` 1; `editor-fixture-isolation` 1; `tmax-use/client` 1.
- `chore44-baseline-inventory` 2 (the public methods of the editor; the inventory of the commands of markdown).
- `tmax-use/instance` 3 (rows that launch an editor and time out); `stop-embedded` (it waits for the standard socket while its child binds the private one the standing rule requires).
- `buffer-default-directory` 1 between midnight and eight here (the test takes the date in UTC): a flake of the hour.
- `fixed-lines-393` passes alone (39 rows, 181 s) and meets a watchdog of 240 s under load.

## Open (proposals, until the user decides)

A point under Open is not a finding. "Asks" marks a point whose answer changes what the code or the text must be: it is put to the user before round 1 (`RFC054: QUESTIONS FOR THE USER 1`, 2026-12-14 21:52 CST). While the answer waits, each of them is BUILT AS ITS FIRST OPTION on this branch; if the user chooses otherwise, what was built is put back. Built so: O-1 and O-2 (`wire-window-449`: the frame of a client is the frame of the capture on every row; the filler of a short buffer), O-3 and O-4 (the rows M7 and M10 of the RFC), O-5 (nothing to change), O-6 (`help-escape`, a row in `help-search-451`), O-12 (a row in `help-faces-446`, `help-page-faces`). Not built here, by their own first option: O-16 and O-20 (a piece apart).

- **O-1 (asks) The row of the message of a client is not on the wire.** The wire carries `renderHeight` rows and the buffer area of a client is one row taller, so that row is empty where no message covers it; a cursor on the last row of the window stands on it. (a) The wire carries that row too, as the capture draws it; (b) leave it. Recommended: (a).
- **O-2 (asks) The rows past the end of a short buffer** are numbered and empty on a client, where the capture draws the filler `~` (`ViewportBuffer` counts the rows of the wire as lines). (a) Count the lines of the buffer; (b) leave it. Recommended: (a).
- **O-3 (asks) M7 and the bindings** (the decision stands from SPEC-445): the page of a mode has 237 lines against the 80 proposed. (a) Keep every key that acts on the page and set the measure of M7 to what the page is; (b) hide the keys of the state behind the count (`v` shows them) and keep under 80; (c) fold each list. Recommended: (a): D7 names the state and D1 says only the keys that act.
- **O-4 (asks) The docstring twice on the page of a function** (M10, half open): under the title and in the definition shown, which SPEC-426 gives whole. (a) Keep the definition whole and record M10 met for the module; (b) leave the docstring out of the definition (RFC-054 3.6) and amend SPEC-426; (c) fold it in the definition. Recommended: (a).
- **O-5 (asks) The page when the window changes its width.** Today the buffer keeps its text and each window lays it out; 3.5 proposes to write the page again. (a) Keep; (b) write it again. Recommended: (a).
- **O-6 (asks) Escape on a page that is filtered** leaves the help; 3.7 says it leaves the search and shows every row. (a) Show every row first, then leave on a second Escape; (b) leave the help. Recommended: (a).
- **O-7** The list of M-x is not a page of the help: not searched, no face of a key. Leave (recommended).
- **O-8** A page of a function is not searched: its lines of definition are counted when the page is composed. Leave (recommended).
- **O-9** #444: the readers of a documentation it covers are neither named nor checked. A piece apart (recommended).
- **O-10** The default colour of each face: the proposals of 3.3. Keep (recommended).
- **O-11** The order of a list of keys: the proposal of 3.1. Keep (recommended).
- **O-12 (asks)** The page of a variable has no face of a key or of a mode. (a) The name of the variable takes the face of a mode; (b) leave. Recommended: (a).
- **O-13** A name in brackets quoted inside a description is painted like a link while Enter does not follow it. Leave (recommended).
- **O-14** R1: the sense of each first sentence is a reader's; two commands have no description (#419, decision 9). A reader in a piece apart (recommended).
- **O-15** R2 stays open in the 11 files of fikra. Parked with its ratchet (recommended).
- **O-16 (asks)** Three messages to a person name an issue (two refusals of a hunk of stagehand-diff, one status of grep). (a) Correct them in a piece apart; (b) leave. Recommended: (a).
- **O-17** Where piece 3 stands against the pieces of #430. Before the next piece (recommended).
- **O-18, O-19** The states beyond normal (SPEC-445) and the names of keys of SPEC-448. As those specs record (recommended).
- **O-20 (asks)** The wrapper of the unit suite lists `test/unit/` one level deep and not `test/integration/`: 45 files of the tree are not in `bun run test:unit`. (a) A chore apart lists them; (b) leave. Recommended: (a).
