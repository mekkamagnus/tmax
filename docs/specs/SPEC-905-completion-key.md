# SPEC-905 — the completion key: `C-/` replaces `M-/` in the insert state (#905)

Status: landed on main `186b71620` on 2026-12-26 at 15:24 (the code at `b2e6656b6`, the last rows at `bf5fe49b8`, the Evidence at
`186b71620`), grade 9 at round 1 (glm-5.4[1m], 10:10; the four findings MINOR, fixed at the bar); the
branch `issue-905` rebased on main `ebe5516d5` before the landing. **#905 CLOSED** at 15:25 by one comment and the
close command (https://github.com/mekkamagnus/tmax/issues/905#issuecomment-8087569438); the user presses `C-/` on
the iPad after the lead rebuilds the binary and reopens the issue if a character arrives. The chains, the walks and
the lighter set are in the record, under "Evidence".

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-905-completion-key.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

The popup of the completion at the point is opened and closed in the insert state by `C-/`, the one
key: a terminal sends ONE control byte for it, `0x1F`, so it needs no setting of the terminal — on an
iPad in Blink, `M-/` types a character (`÷`) because Option is a character key on Apple keyboards, and
the key never arrives. The key handler of the editor names the byte `0x1F` (`C-/`, the name Emacs
gives it); the binding of the popup moves from `M-/` to `C-/`; `M-/` is bound in no state; the popup
names `C-/` among its own keys; the tokenizers of the playbooks and of `tmaxclient --keys` know
`<C-/>`; every text that named `M-/` as the key names `C-/`.

The same byte is sent by Ctrl+_ and by Ctrl+7: they are `C-/` to the editor (read in the source of
xterm.js by the issue, not measured on a keyboard; Open, Q-2). Nothing
is bound for a keyboard without Ctrl (the decision of the user of 2026-12-25, "nothing for a keyboard
without Ctrl"); the manual shows the one line of an init file that gives `M-/` back.

In `src/editor` TypeScript changes one line that names what a key IS (the table of names of the key
handler, beside `C-\` and `C-]`); the binding is in T-Lisp, where it stood. Two tokenizers outside the
editor learn `<C-/>` (the playbooks, `tmaxclient --keys`).

## Decisions of the user

- 2026-12-25, about 18:54 (a dialog of the lead, on #905; the comment of 19:00): **"C-/ only"** — `C-/`
  is the ONE key of the popup in the insert state, and `M-/` stops opening it. The lead had recommended
  keeping `M-/` beside it; the user chose otherwise. The help texts, which-key and the manual name
  `C-/` only.
- 2026-12-25, about 20:04 (a dialog of the lead, on #905; the comment of 20:10): on the iPad whose
  keyboard has no Ctrl, **"nothing for a keyboard without Ctrl"** — no other key is bound by default.
- 2026-12-25, about 20:28 (the word of the user, on #905; the comment of 20:28): **"don't worry about
  the test just go with Ctrl+/"** — the piece is built without waiting for the test on the iPad; no
  test on the iPad gates it. The user presses the key on the iPad after the landing and writes on #905
  what arrived.
- 2026-12-21, about 15:00 (a comment on #807, the standing note of the pieces of the popup): "every
  key is measured in a REAL client before it is bound, never assumed from an Emacs key name". The
  byte `0x1F` was measured through a real client in the insert state before it was bound (the record,
  M-1).

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | The key handler names the byte `0x1F` `C-/` (`Editor.normalizeKey`, the case beside `\x1d`), in every state: `C-/` is a name a press of one key can carry (`(key-press-name-p "C-/")` answers `t`), it is its own one name on a page (`(key-handler-name "C-/")` answers `C-/`), and the raw character `0x1F` is no longer a name; the names of the other control bytes do not change (`0x1C` is `C-\`, `0x1D` is `C-]`, `0x1E` keeps its character, `0x1B` followed by `/` is `M-/`) | `test/unit/completion-key-905.test.ts` (an editor of the process); `test/unit/key-names-448.test.ts` A1 (the raw character was a name there) |
| C-2 | `C-/` is bound to `(completion-at-point)` in the insert state, and in no other state: `(key-binding "C-/" "insert")` answers the form of the completion, and `(key-binding "C-/")` answers nil in the normal, visual, command and mx states; `M-/` is bound in NO state (nil in the five states); no file under `src/tlisp` names `M-/`, `C-_` or `C-7` between quotes, wherever the name stands on its line and whatever the form that would bind it, and no file under `src`, whatever its suffix, names `M-/`; the table of the keys the levels hold (`keymap-all-keys`) holds `C-/` and does not hold `M-/`; in the insert state the byte opens the popup and the byte again closes it; while the popup is drawn its own keys are `C-n`, `C-p`, `Tab` and `C-/`, each with the form of its session (`C-/` closes it) | the same file (the resolver, the table, the press in an editor of the process); `test/unit/completion-at-point-807.test.ts` C-4 (the keys of the popup) |
| C-3 | Through the REAL client, in the insert state: the byte `0x1F` on a word before the cursor opens the popup (its first row selected, in a buffer of each major mode probed: `lisp`, `markdown`, `text` and `lisp-interaction`); the byte again closes it; `ESC` `/` delivered as ONE key does not open it, inserts nothing and says `Unbound key: M-/` on the status line; the REPL answers the byte as the insert state does | the same file (a client in a pseudo-terminal, bytes on the socket); `test/unit/completion-at-point-client-807.test.ts` (the rows that pressed `M-/` press the byte); `test/unit/repl-completion-839.test.ts` C-1 |
| C-4 | The tokenizers name the key: the playbooks cut `<C-/>` as ONE key (the byte `0x1F` to the daemon, `C-/` to tmux); the parser of `tmaxclient --keys` and of `--key` give the byte `0x1F` for `<C-/>` (Q-1) | `test/unit/tmax-use/keys.test.ts`; `test/unit/completion-key-905.test.ts` |
| C-5 | The texts say `C-/`: the table of the keys of the insert state in the manual of the editor has the item `C-/` (it names `completion-at-point`, and says in one line that Ctrl+_ and Ctrl+7 are the same key), the section "Completion at Point" says that `C-/` opens the popup and closes it, the entry of the command in the reference names `C-/` and says that Ctrl+_ and Ctrl+7 are the same key; `M-/` stays in ONE paragraph of the manual and in ONE of the reference — the key it was before, and the line of an init file that gives it back (`(key-bind "M-/" "(completion-at-point)" "insert")`) — and nowhere else in the two sources and their two builds; the two `.info` are built from the two sources; the comment of the module that requires the completion, the head comment and the docstring of `cap-hide` of the module of the completion name `C-/`, and no file under `src` names `M-/`; the two comments of the tests that name the key of the module name `C-/`; the page of `helpgrep` for `key-bind` keeps the record of main in the two rows that pin it, the two matches the sentences add being cut there | `test/unit/completion-key-905.test.ts` (the texts); `test/unit/manual-keys-470.test.ts` (rows 2, 5 and 6); `test/unit/completion-at-point-807.test.ts` C-9; `test/unit/help-text-424.test.ts` H-3 and `test/unit/variable-page-425.test.ts` V-8 |
| C-6 | The byte in the OTHER states is bound to nothing by the piece and changes no buffer: through the real client, `0x1F` in the normal, visual, command and mx states leaves the line of the buffer as it was and the state as it was, and where a state reports an unbound key it names this one (`Unbound key: C-/` in the normal state, `Unbound key in visual mode: C-/` in the visual state, `Unbound key in command mode: C-/` in the command state; the mx state says nothing); a terminal of the editor (the state `terminal`) sends nothing to its program for the byte, as before the piece (`keyToPtyBytes("C-/", "<the byte>")` answers null) | `test/unit/completion-key-905.test.ts` |
| C-7 | The rows of the pieces before that pressed `M-/` press the byte `0x1F`, and the row that pinned the raw character as a name of a press pins `C-/` | `test/unit/completion-at-point-807.test.ts`, `test/unit/completion-at-point-client-807.test.ts`, `test/unit/repl-completion-839.test.ts`, `test/unit/key-names-448.test.ts` |
| C-8 | The new rows of the piece are SEEN red on main `f87d1ea52` before the change, by name `(record)` | the record, "Measured before round 1" |
| C-9 | At 9: the mutation run once (every mutant killed); the full unit suite once and the sweep once under the lock, compared by name with the baseline of main `029398ec` (the nearest ancestor of `f87d1ea52` that has one), or with that of `f87d1ea52` when the one another tab makes stands; the three typechecks `(record)` | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a commit
of its own that says why.

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The lines that name `M-/` on main `f87d1ea52`, outside the specs and the records of landed pieces | 46 in 11 files: `docs/tmax/tmax.texinfo` 3, `docs/tmax/tlisp.texinfo` 1, `docs/tmax/tmax.info` 3 and `docs/tmax/tlisp.info` 1 (the builds), `src/tlisp/core/completion/at-point.tlisp` 5 (the head comment, the key of the popup, a docstring, the comment of the binding, the binding), `src/tlisp/core/bindings/normal.tlisp` 1 (a comment), `test/unit/completion-at-point-807.test.ts` 22, `test/unit/completion-at-point-client-807.test.ts` 6, `test/unit/repl-completion-839.test.ts` 2, `test/unit/help-text-424.test.ts` 1 and `test/unit/variable-page-425.test.ts` 1 (two comments) | `git grep -c 'M-/' f87d1ea52 -- src docs/tmax test tmax-use bin scripts examples website ':!docs/specs'` |
| The lines of the specs and the records of landed pieces that name `M-/` | 31 in 7 files (`SPEC-807-completion-at-point`, `SPEC-807-popup-at-a-point`, `RECORD-807-completion-at-point`, `RECORD-807-popup-at-a-point`, `SPEC-839-repl-completion`, `RECORD-839-repl-completion`, `RECORD-852-datatable-filter`): history, not rewritten | `git grep -c 'M-/' f87d1ea52 -- docs/specs` |
| The bindings on `C-/`, `C-_` and `C-7` in `src` on main | 0 (the resolver answers nil for the three names in the insert, normal, visual, command and mx states; the record, M-1) | `git grep -nE '"(C-/|C-_|C-7)"' f87d1ea52 -- src`; the probe |
| The places that bind `C-/` outside `src` | 2, one example copied: `docs/examples/programming.tlisp:22` and `website/app/docs/configuration/page.tsx:169` bind `C-/` in the NORMAL state to `toggle-line-comment`, a defun of the example. The example could not fire before this piece (the byte had no name); it can after. Nothing is changed in it (Open, Q-3) | `git grep -n 'C-/' f87d1ea52 -- docs website` |
| Who reads the name the handler gives the byte `0x1F` today | Nobody names it: the status line says `Unbound key: <the raw character>` in the insert, visual and command states, and stays as it was in the normal and mx states (the record, M-1). The pages of a mode and the rows of the table of the other modes name a key through `key-handler-name`, the one function (`key-resolution.ts`); the table of the keys the levels hold is `keymap-all-keys` (`keymaps.tlisp`); which-key reads the table of the bindings and names the key in no source | `src/editor/editor.ts` (`normalizeKey`, `keyName`, `deliveredName`), `src/editor/key-resolution.ts`, `src/tlisp/core/keymaps.tlisp`; `rg -n 'M-/' src` |
| The tokenizers that know a Ctrl chord | 2: the playbooks (`tmax-use/src/keys.ts`, `parseSpecial`: `C-[`, `C-m`, `C-i`, then a letter) and `tmaxclient --keys` (`src/client/rpc-client.ts`, `parseKeySequence` and `parseSingleKey`: a letter alone). `<C-/>` is refused by the first and sent as the NAME `C-/` (three characters) by the second, on main (the record, M-1) | `rg -n 'C-\(\[a-zA-Z\]\)' src tmax-use` |
| The rows that pin a page of the help to the record of main and that the two sentences change | 2: `test/unit/help-text-424.test.ts` H-3 and `test/unit/variable-page-425.test.ts` V-8 (the page of `helpgrep` for `key-bind`: 9 matches on main, 11 with the line of the init file in the manual and in the reference) | the two files; `test/fixtures/help-424/pages-of-main.json` |
| The states of the editor | 7: normal, insert, visual, command, mx, replace, terminal. The byte was probed in five through the real client (the record, M-1 and M-2); the state `replace` is read in the code (its handler asks the same table of names); in the state `terminal` a terminal of the editor sends 27 of the 31 control bytes and nothing for four: `0x1C` (the way out of the state), `0x1D`, `0x1E` and `0x1F` (the record, M-7) | `src/editor/api/mode-ops.ts`; `src/editor/handlers/terminal-handler.ts` |
| The names the piece adds | 0 primitives, 0 callables, 0 modules; 1 binding moved (`M-/` to `C-/` in the insert state); 1 name in the table of the key handler | `git diff f87d1ea52..HEAD -- src` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1.

- **Q-1 (asks)** The parser of `tmaxclient --keys` (and `--key`): on main `<C-/>` is sent as the NAME
  `C-/`, three characters, not as the byte a terminal sends. (a) The parser gives the byte `0x1F` for
  `<C-/>`, as the tokenizer of the playbooks does and as `<M-/>` gives `ESC` `/` today; (b) the parser
  is left as it is (the name reaches the registry of the bindings, so the popup opens and closes all
  the same in an editor of the process — the record, M-7 — by a path no terminal takes). Recommended:
  (a) — one key, one byte, on every door. The piece is built on (a). State: open.
- **Q-2** Ctrl+_ and Ctrl+7 send the byte `0x1F` in the terminals that follow xterm (the issue, point 3;
  read in the source of xterm.js, not measured on a keyboard). Recommended (the lead's): they ARE
  `C-/` in the insert state; the item of the key in the manual says so in one line. Built on it.
  State: open.
- **Q-3** The example of the configuration (`docs/examples/programming.tlisp`, copied on the page of
  the website) binds `C-/` in the normal state: it could not fire before this piece. Recommended:
  leave — an example of a binding of the user, in a state where the core binds nothing on the key.
  State: open.
- **Q-4** What `ESC` `/` does in the insert state after the piece. Recommended (the lead's): nothing is
  done on purpose. Measured (the record, M-2): as ONE key it says `Unbound key: M-/` and inserts
  nothing; as TWO keys (a terminal that sends them apart) `ESC` leaves the insert state and `/` starts
  the search — what every unbound Alt key does there. State: open.

## Out of this piece

- Any key for a keyboard without Ctrl (the decision of the user: "nothing for a keyboard without
  Ctrl"); the test on the iPad (the decision of the user: "don't worry about the test"): the user
  presses the key after the landing.
- The popup itself (its list, its faces, its rows: #807); the undo on `C-/` (tmax uses `u` and
  `SPC x u`; the `C-/` of Emacs is not taken here).
- In the state `terminal` of the editor, two control bytes that are not a way out of the state never
  reach the program of the terminal: `0x1D` (`C-]`) and `0x1E`; the byte of this piece (`0x1F`) is a
  third (the record, M-7). The piece changes nothing there (the byte is sent neither before nor after
  it). A finding for another issue, filed by the lead.
- Four rows of the harness of the playbooks are red ALONE on main `f87d1ea52`, outside the unit suite
  (the wrapper lists `test/unit/` one level deep): `test/unit/tmax-use/client.test.ts` (`TmaxClient —
  eval > eval sends --eval flag and trims result`) and `test/unit/tmax-use/instance.test.ts` (three rows
  of `TmaxInstance.launch`); red on the head too, the same four (the record, M-5).
- The headed half of `<C-/>` in the harness of the playbooks: the name the tokenizer hands to tmux (`C-/`) is
  pinned by its own answer alone; whether a tmux takes that name was not measured (the order of the tab forbids
  a command of tmux by hand). For the lead: a headed playbook in a tmux of the test, or a word that the name is
  enough. The headless half, the byte, is measured through a real client (C-3).
- `test/unit/languages.test.ts`, two rows of SPEC-423 F2-3 ("the tokens of the file stay, and the declared
  language adds its own"): `the terminal client` is red ALONE on the new main `ebe5516d5` (three readings), on the
  main before and on the rebased head, and is in no baseline; `the capture` starts four editors under a bound of
  five seconds and went over it alone on the head twice (5001 ms, 5385 ms), green twice after. Neither reads a
  line of the piece. For the lead, to file (the record, "The rebase … and the lighter set").
- The example of the configuration binds `C-/` in the normal state (Open, Q-3).

## Where the rest is

- The record of the run: `RECORD-905-completion-key.md`.
- The order of the tab: `COMP905-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/905/` (not committed).
