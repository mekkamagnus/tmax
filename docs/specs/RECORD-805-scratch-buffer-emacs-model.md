# RECORD-805 — the record of the run of the scratch buffer follows the Emacs model (#805)

The history of the rounds of `SPEC-805-scratch-buffer-emacs-model.md`. A section is added after each
round, and a line by finding in the table; nothing that is written is reworded, but for the Status of
a finding, which each round brings up to date. A correction is a new line that says what it corrects.
This file is never read whole in a round: a round reads the spec, the section of the round before, and
the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-11 | MAJOR | Four neighbours the piece turns red were not searched for: `markdown-src-block.test.ts:144` presses `SPC e` and expects `*Src-Edit:js*`; `server-start-editor.test.ts:101-107` expects the splash and its read-only; `buffer-index-691.test.ts:722` expects `*scratch*` in `fundamental`; the playbook `eval-23-save-some-buffers.yaml:100` calls `clear-splash-if-present` | fixed after round 1 |
| F-2 | 1 | C-10 | MAJOR | The measure of the keys has no log (`GRADE/805/measure/` holds two probes and no output); `SPC b s` is never typed in a client; `C-M-x` was measured on the tree before the piece only | fixed after round 1 |
| F-3 | 1 | C-8 | MAJOR | `workspaceToData` skips `*scratch*` by name alone: after `:w PATH` in `*scratch*` the buffer keeps its name and gains a file, and its edits made after the last save are lost at the exit | fixed after round 1 |
| F-4 | 1 | record | MINOR | "Exit 0 each" is false for two logs named in the summary (`final-command-docstrings-429.log` is 1 fail / 1 error; `final-symbols-436.log` is 1 fail): most `final-*` logs predate the last edits of the tree | fixed after round 1 |
| F-5 | 1 | C-9 | MINOR | `tmax.texinfo:913-919` and `:4258`, and the doc of the mode (`lisp-mode.tlisp:23`), name `C-M-x` without naming `SPC e f`, which Q-5 asked for | fixed after round 1 |
| F-6 | 1 | C-3 | MINOR | Stale names of the splash: the orphan comment `buffers.tlisp:98-104`, the comment `keymaps.tlisp:380`, the comment `server.ts:1640`, the method `showSplashIfEmpty` (`editor.ts:4122`) | fixed after round 1 |
| F-7 | 1 | C-3 | MINOR | The initial message marks `*scratch*` modified (`buffer-ops.ts:417`; no `set-buffer-modified-p` in `scratch.tlisp`) | fixed after round 1 |
| F-8 | 1 | C-4 | MINOR | The indent rules of the lisp mode are the same literal twice (`lisp-mode.tlisp:7` and `:19`) | fixed after round 1 |

## Measured before round 1

- `rg -c '\*scratch\*' src` on `709dbb18`: 132 references in src (the fallback invariant; untouched).
- `rg -n "SPLASH_TEXT" src test`: `src/core/buffer.ts:145` (the constant), `src/editor/editor.ts:4109`
  and `:4132` (the seedings), `test/unit/show-splash.test.ts:19,66`, `test/unit/undo-per-buffer-452.test.ts:558`.
- `rg -n "clear-splash" src test`: the defun and its export (`buffers.tlisp:2,105`), the two handler
  calls (`normal-handler.ts:111`, `insert-handler.ts:91`), `show-splash.test.ts` (three rows, one of
  them the body of the defun), `callables-of-main.json:439`.
- The client dim: `src/client/tui-client.ts:141-152`, keyed on the line-0 sentinel `"  tmax"`.
- `(key-bind "SPC e" "(markdown-edit-src)" "normal")`: `src/tlisp/core/commands/markdown/src-blocks.tlisp:479`;
  `C-c '` on `:480`. The state page rows on it: `test/unit/mode-page-445.test.ts:404-410`.
- `eval.tlisp` binds `M-:`, `SPC e e`, `SPC e b` (`src/tlisp/core/commands/eval.tlisp:102-104`); the
  state prefix handling that makes `SPC e` a command over a prefix is read at
  `src/tlisp/core/keymaps.tlisp:380` (the comment names `SPC e` itself as the example).
- The evaluation primitives exist: `editor-eval-tlisp` (form [filename]) → `{ok, value, error,
  diagnostic}`, `buffer-sexp-before-point` → `{ok, start, sexp}`, `buffer-top-level-form-at-point` →
  `{ok, text, start-line, start-column, end-line, end-column, source}` or `{ok:false, error}`,
  `tlisp-form-complete-p` (`src/editor/api/eval-ops.ts`). `buffer-insert` inserts at the cursor and
  advances it (`src/editor/api/buffer-ops.ts:386`).
- The fallback of `C-j`: with no mapping for the current mode and major mode the editor turns it into
  a newline (`src/editor/editor.ts:2965-2967`). A mode binding of `C-j` is found by `resolveMapping`
  and keeps the key.
- No `C-M-` key name exists in the source today (`rg -o '"C-[^"]+"|"M-[^"]+"' src` names `M-:` and no
  `C-M-…`): the Q-5 measure decides what the manual says.
- The workspace save carries every buffer, `*scratch*` included (`workspaceToData`,
  `src/core/workspace.ts:1017-1061`); the restore ensures `*scratch*` exists when it is gone
  (`src/core/workspace.ts:808-818`), and so do the other fallbacks.
- The mode registry is per-editor state; `major-mode-set` activates a registered mode for the current
  buffer (syntax language, indent rules, activate hook); the current major mode is keyed by the buffer
  (`getCurrentBufferKey`: filename, else the buffer's name — `src/editor/editor.ts:3553-3560`).
  Precedent of a mode with keys and no extensions: `tlisp-repl-mode` (`tlisp-repl.tlisp`).
- **M-1 (real client, which-key):** after `(require-module editor/modes/which-key)` and
  `(which-key-mode)`, pressing `SPC` shows the leader menu with the first keys
  `x d e r s p ! h a g l ; v` — **no `b`**; `e` is shown as a prefix. The WK lighter is on. The
  which-key module is NOT loaded at a fresh start (the eval of `(which-key-mode)` without the require
  says "Undefined symbol: which-key-mode"). Log: `GRADE/805/measure/` (the probe run).
- **M-5 (real client, keymap reads):** `(keymap-ref-own normal-keymap "SPC b")` is nil and
  `(keymap-prefix-own-p normal-keymap "SPC b")` is false — **`SPC b` is free**; `(keymap-ref-own
  normal-keymap "SPC e")` is `(markdown-edit-src)` while `(keymap-prefix-own-p …)` is true — the
  conflict measured (a command over a prefix).
- **M-3 (real client, bytes):** no candidate byte string arrives as `C-M-x`: ESC+C-x lands as plain
  `C-x` (the decrement ran: "No number on line"), a raw 0x98 arrives unnamed ("Unbound key"). **The
  `C-M-x` of Emacs does not get through the terminal client today**; Q-5 is answered by the measure.
- **M-2 (real client):** after the pending `SPC-` marker, Escape cancels the prefix (the following
  `e` ran the end-of-word motion, L1 C5 on "hello"). The screen proof of the `SPC e` command today
  stands on M-5's machine read.
- **M-4 (real client):** the read after the C-j byte was polluted by the leftover state of the M-3
  attempts (a character was lost); no clean before-read. The newline fallback is read in the source
  (`src/editor/editor.ts:2965-2967`), and the red rows of the test show the before-behaviour of `C-j`.
- **RED, seen (2026-12-21, on `issue-805` before the piece, on the tree of `6fc67dd2`):** the four
  rows of `test/unit/scratch-buffer-805.test.ts` run 0 pass / 4 fail. Row 2 waits for the message on
  the screen and times out (the splash shows today); row 3 reads `(key-binding "C-j" "normal")` as
  null; row 4 cannot insert into `*scratch*` ("Buffer is read-only" — today's splash is seeded
  read-only). Log: `GRADE/805/red/round-0-red.log` (copied to the papers of the tab).

## Round 1 — 2026-12-21

- **Head:** `83438a52`, `docs(specs): SPEC-805 — the numbers of the gap issues filed from the piece (#818 to #822)`. **Grader:** glm-5.4[1m].
- A first launch at 18:21:01 is VOID: the script of the round named the verifier at the wrong path (exit 127, no answer); the same grader ran again from 18:21:22 to 18:27:17.
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 MET as written (finding 3); C-9 MET; C-10 NOT MET (MAJOR); C-11 NOT MET (MAJOR); C-12 MET. `GRADE: 6/10`.
- **Coach:** glm-5.4[1m], read only, from 18:32:34 to 18:46:57, BEFORE the fix. Its whole answer is `GRADE/805/round-1/COACH.md` (16,895 bytes). One line by finding, as the coach wrote it, condensed:
  - F-1 — CLASS: every row, playbook, manual line and reader that sees one of the five changes; the census of the spec stopped at a third of the class. Door: the suite of the branch read name by name against a suite of main, and the playbooks. Members the grader did not name: `help-text-424.test.ts:301-304`, `workspace-manager.test.ts:220, 280, 299`, `markdown-src-block.test.ts:197-205, 222-229`, `manual-keys-470`, `definition-source-426`, `eval-435`, the two `_smoke.yaml`, `docs/ROADMAP.md:882, 889, 1083`, RFC-051 F6 and F7.
  - F-2 — CLASS: a measure that is not a file a reader can judge. Door: one printed line by key typed, under a log of the runner of the kit (the bytes, the buffer and the mode, the binding, the status, the effect). Keys with no row that typed them: `SPC b s`, `C-M-x`, `SPC e` alone, the which-key menu after the piece.
  - F-3 — CLASS: a buffer named `*scratch*` told from a file buffer by its name alone, at every door. Door: the condition name AND no file, written once. Members: the second `workspaceToData` (`src/server/serialize.ts:550-579`, no guard), `save-some-candidate-p` (a `*scratch*` with a file never offered), `scratch-buffer` (a buffer made empty took no message), the comments of `isOfTheEditor` and of the hash.
  - F-4 — CLASS: a summary typed by hand from logs that name no tree. Door: every run through the runner of the kit on a committed head; a summary line only for a log whose first line names the head.
  - F-5 — CLASS: a text that names a key of the piece without the key that reaches it. Members: the docstrings of the two modes' comment, `docs/tmax/tlisp.texinfo:9984-9986`, `examples/init.tlisp.example:181-184`, `README.md:208-211`.
  - F-6 — CLASS: a name that says splash for what is now the adopter. Members: `.chore44-baseline/editor-methods.txt`, the file `show-splash.test.ts`, `editor.ts:3296`, the comments of `vim-dispatch`, `save-as-mode-detect`, `workspace-major-mode-live-496`, `capture-size-411`.
  - F-7 — CLASS: an insert the editor makes leaves the mark modified; two places (`scratch-adopt`, `scratch-buffer`). Door: one function that seeds the message.
  - F-8 — CLASS: the literal of the indent rules written more than once: three copies, the third `src/tlisp/core/indent/lisp.tlisp:6-9`. Door: one `defvar` in the mode, read by the two registers and by the indent of the state.
- **Classes:** the blast radius of five changes; a measure that is no file; a file buffer told by its name; a summary of logs that name no tree; a key named without the key that reaches it; a name that says splash; an insert that leaves a mark; a literal written three times.
- **Fix:** `a735c6f5` `fix(scratch): #805 round 1 — close the classes of the eight findings` (the code, the rows and the texts by class); `6c30b7b4` `docs(specs): SPEC-805 — C-1, C-8, Q-5 and the census after round 1` (two criteria changed, with the reason). What the fix measured on the way, in a real client: `M-:` arrives only when ESC and its key are written in ONE read (written 25 ms apart, Escape and then `:` arrive: the command line opens, not the minibuffer); ESC and `q` in one read arrive as `M-q` (`Unbound key: M-q`); the one byte of `C-j` is named `C-j` where the mode binds it and `Enter` where no mode does (`Unbound key: Enter` in the fundamental mode).
- **Left to another piece, named by the coach and not changed here:** the two conversions of a workspace to its data are two functions that differ in how a failed read is handled (`src/core/workspace.ts`, `src/server/serialize.ts`) — the one predicate is asked by both, the functions stay two; `docs/ROADMAP.md:882, 889` plan a key (`SPC e`, embark-act) that the piece gave to evaluation, and `:1083` lists as a todo what the piece did; RFC-051 (F6, F7) stays as written, and its F7 and #343 are closed by #805.
- **Tokens (bytes / 4):** prompt 5649, spec 2528, verdict 1190, coach 4224 (the prompt of the coach 1210).
- **Correction (2026-12-21, about 19:45): the branch was rebased on main `88d4d03b` before the evidence of round 2 (the suite and the sweep run once, on the head that lands; the lesson of #691, point 5). A rebase renames the commits: `ced5096a` is `a36dfb9b`, `a735c6f5` is `8c841fe8`, `6c30b7b4` is `9295735f`, `1d86d5ab` is `b4b7fc5c` (the subjects are those named above). Main had moved with #690 piece 2 (the callables are the 1683 there) and #453: the counts of the piece are the 277 commands and the 1687 callables now (`test/unit/command-docstrings-429.test.ts`, `test/unit/tlisp-repl-393.test.ts`). The two Info files are rebuilt from the merged sources (`035aa8d7`).
- **MY SLIP, in that rebase (found before any push, test or grade):** the script that resolved a conflicted file kept the wrong lines — main's side of each block, and NONE of the lines both sides shared — so five commits of the first rebase held `test/unit/tlisp-repl-393.test.ts` as ONE line, `test/unit/command-docstrings-429.test.ts` as three, and a `buffers.tlisp` without `buffer-index-preview` (the piece 2 of #690). Seen by `git diff origin/main --numstat` (three files that lost 550 lines) and by the line counts of each commit against main's. The branch went back to its tip before the rebase (kept under a name until the second rebase was verified, then dropped), and the rebase was made again with a resolver PROVEN on two small copies first (`GRADE/805/measure/resolver/`). After it: no file of the branch holds a conflict marker at any commit, and the three files differ from main by 17, 17 and 2 lines. Lesson: a tool written to get through a conflict is proven on a copy BEFORE it touches the tree, and the diff of the whole branch against main is read BY NUMBERS (files that lost lines) before the rebase is called done.
- **MY SLIP, the second (2026-12-21, from 17:25 to 21:26; found at 21:28 by an error of a row):** most by-hand runs of one test file of this tab were typed as `TMAX_HEAVY_LOCK_DIR=<folder> bun scripts/run-bounded.ts -- bun test <file>` — the runner gives NO private HOME, TMPDIR or socket, and none was typed in front of it. So those daemons of tests ran under the HOME of the account, against the standing rule (CLAUDE.md, the rule table; learnings, #380: "Every test command carries a private TMAX_SOCKET, TMPDIR and HOME"). MEASURED, read only, in `~/.config/tmax/`: ONE entry was written, `workspaces/prefix-moved-to.json` at 21:26:37 (5,412 bytes; a workspace a row of #393 makes; its content of 2026-12-20 is beside it as `prefix-moved-to.json~`). Nothing of the person changed: `default.json` (2026-12-20 05:45), `init.tlisp`, `macros.tlisp` and `last-workspace` keep their dates; the lines of `messages.log` of 19:13 are the daemon of the user (a file of RFC-063 opened by the lead), not this tab. Nothing was removed or written there by the tab after the reading. Since 21:29 every test of the tab goes through `GRADE/805/one.ts` or the chain under the lock (both make the private trio); `GRADE/805/playbooks.test.ts` REFUSES an environment that is not private. Lesson: `run-bounded.ts` bounds a run, it does not privatize it; a lock folder typed in front of a test is not the trio.

## Evidence (written once, at the end)

- **Full unit suite:** pending.
- **Sweep:** pending.
- **Mutations:** pending.
- **Typechecks:** pending.
- **Landing:** pending.
