/**
 * @file command-docstrings-429.test.ts
 * @description #429 / SPEC-429 (RFC-052, phase 6): every command has a docstring in the list that M-x is
 * built from. The eleven commands of TypeScript without one (twelve since #839) have an entry in the hand-written table, and
 * `callable-command-details` takes the description of the table when the function has no docstring of its
 * own, as the page does. The names that a command of T-Lisp and a function of TypeScript share are left
 * to #419 (decision 9 of RFC-052).
 *
 * S-1 to S-9 of the spec, each one test. The facts of `main` are in `test/fixtures/help-429/callables-of-main.json`.
 */

import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Editor } from "../../src/editor/editor.ts";
import { createEditorFixture, executeTlisp, minibufferRowText, moveCursor, type EditorFixture } from "../helpers/editor-fixture.ts";
import { getDocumentation } from "../../src/editor/api/documentation.ts";

const MAIN =JSON.parse(readFileSync(join(import.meta.dir, "../fixtures/help-429/callables-of-main.json"), "utf8")) as { commands: string[]; all: string[]; categories: string[] };
const NONE = "No documentation available";
/** The names that a command of T-Lisp and a function of TypeScript share (#419, decision 9). */
const OF_419 = ["split-window-below", "split-window-right"];
/** The names that came after the record was made: #431 added a function of T-Lisp (`isearch-dispatch-key`) and
 *  a primitive of TypeScript (`search-incremental-active-p`); neither is a command, so the 250 commands are
 *  those of the record. After #431, the callables were the 1559 of the record and these two, in the order of the list. */
const OF_431 = ["isearch-dispatch-key", "search-incremental-active-p"];
/** The names of piece 2 of #423 (brought onto the main of #432): `buffer-set-languages` and `buffer-languages`. */
const OF_423_P2 = ["buffer-languages", "buffer-set-languages"];
/** The names of #426 (SPEC-426): the primitive `help-definition-source` and the two commands of the help
 *  buffer, `help-view-source` (the key s) and `help-source-bury`. The commands of this source: the 252, the
 *  250 of the record and the two, in the order of the list. After #426, the callables were the 1563 and these three. */
const OF_426 = ["help-definition-source", "help-source-bury", "help-view-source"];
/** The names of #435 (SPEC-435): the primitives `eval`, `read-from-string` and `expand-macro-call` and the two functions of
 *  the library written in T-Lisp, `macroexpand-1` and `macroexpand`. None is a command, so the 252 commands are those
 *  above. With #435, the callables are the 1571: the 1566 of main and these five, in the order of the list. */
const OF_435 = ["eval", "expand-macro-call", "macroexpand", "macroexpand-1", "read-from-string"];
/** The names of #436 (SPEC-436): the primitives `intern`, `boundp`, `fboundp`, `symbol-value` and
 *  `symbol-function`, and `gensym` of the library written in T-Lisp. None is a command, so the 252 commands are those
 *  above. With #436, the callables are the 1577: the 1571 and these six, in the order of the list. */
const OF_436 = ["boundp", "fboundp", "gensym", "intern", "symbol-function", "symbol-value"];
/** The name of #437 (SPEC-437): `reduce`, the one function of the library written in T-Lisp; its eleven macros are
 *  not callables, so the list leaves them out. None is a command, so the 252 commands are those above. With #437,
 *  the callables are the 1586: the 1585 of main with #445 and this one, in the order of the list. */
const OF_437 = ["reduce"];
/** The names of #438 (SPEC-438): the six functions of the list library written in T-Lisp, `assoc`, `count`,
 *  `copy-list`, `memq`, `position` and `remove`. None is a command, so the 252 commands are those above.
 *  With #438, the callables are the 1594: the 1588 and these six, in the order of the list. */
const OF_438 = ["assoc", "count", "copy-list", "memq", "position", "remove"];
/** The names of #393 (the REPL buffer): its two commands, `tlisp-repl` (M-x) and `tlisp-repl-eval-at-point`
 *  (SPC l l); the functions its keys are bound to and the one that sets its mode; and five primitives of
 *  TypeScript: the fixed lines of a buffer, the two of the reader, and the one that begins the history of
 *  the undo of a buffer anew. With #393, the commands are the 254 and the callables the 1608: those of
 *  #452 and these thirteen, in the order of the list. */
const REPL_COMMANDS = ["tlisp-repl", "tlisp-repl-eval-at-point"];
const OF_393 = [
  ...REPL_COMMANDS, "tlisp-repl-mode", "tlisp-repl-enter", "tlisp-repl-arrow",
  "tlisp-repl-recall", "tlisp-repl-resume", "tlisp-repl-quit", "buffer-fixed-lines",
  "buffer-set-fixed-lines", "buffer-top-level-form-at-point", "tlisp-form-complete-p",
  "undo-history-forget",
];
/** The names of #406 (a changed module loaded again): its two commands, `reload-module` (M-x) and
 *  `reload-module-of-file` (SPC l r), and the primitive `module-reload`, whose docstring is in the table. With
 *  #406, the commands are the 256 and the callables the 1611: those of #393 and these three, in the order of the list. */
const RELOAD_COMMANDS = ["reload-module", "reload-module-of-file"];
const OF_406 = [...RELOAD_COMMANDS, "module-reload"];
/** The names of #407 (RFC-049, the ADW view): the two commands of its way in, `adw` and `adw-add-project-root`;
 *  the six other functions of that module and the two primitives of its timer of follow enter the callables. The
 *  commands of this source: the 254, the 252 above and these two. With #407, the callables are the 1605: the 1595
 *  and these ten, in the order of the list. The module of the view itself is loaded at its first opening. */
const OF_407_COMMANDS = ["adw", "adw-add-project-root"];
const OF_407 = ["adw", "adw--root-accept", "adw-add-project-root", "adw-follow-p", "adw-roots", "adw-roots-named-p", "adw-set-follow", "adw-set-project-roots", "editor-adw-timer-start", "editor-adw-timer-stop"];
/** #497 (the side-to-side scrolling of Neovim): nine commands enter M-x, and eight functions that are not commands
 *  enter the callables (`edge-marks-set` and the facts of the scroll). With #497 and #407, the commands are the 269 and the
 *  callables the 1643: those of RFC-054, those of #407 and these, in the order of the list (measured in an editor: the names of the
 *  branch that an editor of main has not). */
const COMMANDS_OF_497 = ["edge-marks-mode", "global-edge-marks-mode", "scroll-half-left", "scroll-half-right", "vim-g-caret", "vim-g-dollar", "vim-g-middle", "vim-g-text-middle", "vim-g-zero"];
/** The commands of the list: those of main after RFC-054 (the 258), the two of #407 and the nine of #497: the 269. */
/** #641 (the toggle with the keys of the editor): `shell-exit` becomes a command and `shell-resume` is one: two commands enter M-x,
 *  and one function that was not a callable enters the callables (shell-resume). With #641 the commands are the 271 and the
 *  callables the 1650 (measured in an editor on the head of #641 after its rebase on main `20ee7ab9`). */
const COMMANDS_OF_641 = ["shell-exit", "shell-resume"];
const OF_641 = ["shell-resume"];
/** #681 (the view of a terminal): two commands enter M-x (terminal-view-attach, terminal-view-up) and fifteen callables
 *  enter the list (those two, the six functions of the view of the module of the shell and its seven primitives). With #681
 *  the commands are the 273 and the callables the 1665 (measured in the suite of the branch of #681 on 2026-12-20). */
const COMMANDS_OF_681 = ["terminal-view-attach", "terminal-view-up"];
const OF_681 = [
  ...COMMANDS_OF_681,
  "terminal-view-p", "terminal-view-terminal", "terminal-view-refresh", "terminal-view-sync-if-behind",
  "terminal-view-set-scroll-keys", "terminal-view-set-history-limit",
  "terminal-view-register", "terminal-view-current-terminal", "terminal-view-name", "terminal-view-sync",
  "terminal-view-behind-p", "terminal-view-kept-count", "terminal-view-scroll-bytes",
];
/** #691 (the index of a buffer): no command enters M-x and twelve callables enter the list: `buffer-index`, the
 *  seven functions `MODE-index`, the three helpers of the headings of the Markdown and the two primitives. With
 *  #691 the commands are the 273 and the callables the 1677 (read in the run of the branch of #691 on 2026-12-21). */
const OF_691 = [
  "ast-definitions", "buffer-index", "c-index", "go-index", "lisp-index", "markdown-heading-at", "markdown-heading-level",
  "markdown-headings", "markdown-headings-flat", "markdown-index", "python-index", "typescript-index",
];
/** #826 (the agenda of the headings that carry a state tag, RFC-063 piece 1): four commands entered M-x and with them four
 *  functions that were not commands (the two setters and the two scans). With #826, the commands were the 278 and the callables
 *  the 1692: the 278 and the 1684 of main after #690 (its piece 3 adds `buffer-index-style`) and these eight (read in the run of
 *  the branch on 2026-12-21). #851 renamed the module and its eight names with the datatable (markdown/agenda.tlisp became
 *  markdown/datatable.tlisp): the lists hold the names of today; `markdown-agenda` stays as the alias of the old name
 *  (COMMANDS_OF_851, below). */
const COMMANDS_OF_826 = ["markdown-datatable", "markdown-datatable-jump", "markdown-datatable-quit", "markdown-datatable-refresh"];
const OF_826 = [...COMMANDS_OF_826, "markdown-datatable-folders-set", "markdown-datatable-scan-folders", "markdown-datatable-scan-text", "markdown-datatable-state-tags-set"];
/** #805 (the scratch buffer follows the Emacs model): three commands enter M-x — `scratch-buffer` opens
 *  *scratch* and makes it when it is gone, `eval-defun` evaluates the top-level form at the point,
 *  `eval-print-last-sexp` prints the value of the form before the point into the buffer — and two functions
 *  that are not commands enter the callables (`scratch-adopt`, `scratch-fresh-p`). `clear-splash-if-present`
 *  leaves with the splash: the initial message replaces it. With #805 and #826 the commands are the 281, with #839
 *  the 282 (its one: `delete-other-windows`, a command since the primitive declares itself), and the
 *  callables those of main after #805 (the 1693 after #826 and #811, and these five, less the one). */
const COMMANDS_OF_805 = ["eval-defun", "eval-print-last-sexp", "scratch-buffer"];
const OF_805 = [...COMMANDS_OF_805, "scratch-adopt", "scratch-fresh-p"];
const GONE_OF_805 = ["clear-splash-if-present"];
/** #839 (a command of TypeScript declares itself): one command enters M-x — `delete-other-windows`, the
 *  primitive that is the live implementation of the command since #261 and whose name was in no list. No
 *  callable enters with it: the commands and the callables of the list change by its one command and by
 *  what the pieces after it add (piece 2 of #839 adds two callables: OF_839_P2, below). */
const COMMANDS_OF_839 = ["delete-other-windows"];
/** #807 (piece 2, the completion at point) adds its twenty-four: the command `completion-at-point`, the nineteen other
 *  functions of its module, and the two primitives of the timer (`run-after`, `cancel-timer`). With it the callables
 *  are the 1721 (the 1697 of main and these twenty-four) and the commands the 283. */const OF_807P2 = ["cap-candidate-of", "cap-hide", "cap-source-callables", "cap-timer-fire", "cancel-timer",
  "completion-at-point", "completion-at-point-accept", "completion-at-point-delay", "completion-at-point-delay-set",
  "completion-at-point-functions", "completion-at-point-hide", "completion-at-point-hits",
  "completion-at-point-maybe-trigger", "completion-at-point-modes", "completion-at-point-modes-set",
  "completion-at-point-next", "completion-at-point-prefix",
  "completion-at-point-prev", "completion-at-point-run-sources", "completion-at-point-sources-set",
  "completion-at-point-table", "completion-at-point-table-reset", "completion-at-point-trigger-set", "run-after"];
const COMMANDS_OF_807P2 = ["completion-at-point"];
/** #840 (the tags of a Markdown buffer coloured): one command enters M-x — `markdown-tags-fontify-buffer`
 *  (markdown/tags.tlisp) — and with it seven functions that are not commands: the two other exports of its module (`markdown-tag-faces-set`, `markdown-tags-fontify`), the word rule of a tag
 *  of the scanner of the headings (exported for the tags: the word rule is read there alone; it took the name of the
 *  datatable with the rename of #851), and the four primitives of TypeScript
 *  (`buffer-set-face-line`, `buffer-fontify-request`, `major-mode-fontify-set`, `markdown-code-spans`). With #840 the
 *  commands were the 284 and the callables the 1735 (the 284 and the 1727 after piece 3 of #839, and these eight; read in
 *  the run of the branch rebased on main `c3afc0b6`, on 2026-12-23). */
const COMMANDS_OF_840 = ["markdown-tags-fontify-buffer"];
const OF_840 = [...COMMANDS_OF_840, "markdown-datatable-spans-of", "buffer-fontify-request", "buffer-set-face-line", "major-mode-fontify-set", "markdown-code-spans", "markdown-tag-faces-set", "markdown-tags-fontify"];
/** #851 (the datatable, piece 1: the rename of the agenda and the flat view, RFC-063 sections 13 to 16): two commands enter
 *  M-x — `markdown-agenda`, the alias of the old name of the view (one release of grace), and
 *  `markdown-datatable-ellipsis-toggle` — and with them twenty-three functions that are not commands: the twenty-two
 *  other exports of the module (the reader of the state tags, the order of the view, the line format, the rows under the
 *  keys and the keys) and `markdown-tag-face-of` of the colours (exported for the face of a state word in the view). The
 *  four commands and the four functions of #826 are renamed (OF_826), and the export of #840 with them: the commands are
 *  the 286 (the 284, less the three renamed that are counted in the list of #826, and these five) and the callables the
 *  1769 at the rebased head (the 1744 of main after #499, and these twenty-five; read in the run of the branch rebased
 *  on main e78d84f6, on 2026-12-23). */
const COMMANDS_OF_851 = ["markdown-agenda", "markdown-datatable-ellipsis-toggle"];
/** #852 (the filter of the datatable): the two commands of the filter, and the doors the prompt and a caller in code
 *  read (the table of the completion, the parse and the matcher, the accept). */
const COMMANDS_OF_852 = ["markdown-datatable-filter-ask", "markdown-datatable-filter-clear"];
const OF_852 = [...COMMANDS_OF_852, "markdown-datatable-filter-accept", "markdown-datatable-filter-table",
  "markdown-datatable-parse-matcher", "markdown-datatable-make-matcher"];
/** #852, after round 1: the fix of the history of the filter exports one function of the minibuffer. */
const OF_852B = ["minibuffer-history-drop-last"];
/** #860 (the edit of the tags of a row): the three commands of the edit and the marks, and the doors a caller in code
 *  reads (the parse of an answer, the line written, the table of the completion, the marked tasks, the shared tags, the
 *  two accepts). markdown-datatable-marks was an exported variable and no callable until the row engine (SPEC-863) made it a function: OF_863_P1 counts it. */
const COMMANDS_OF_860 = ["markdown-datatable-edit-tags", "markdown-datatable-mark", "markdown-datatable-unmark"];
const OF_860 = [...COMMANDS_OF_860, "markdown-datatable-parse-tags", "markdown-datatable-heading-line", "markdown-datatable-tags-table",
  "markdown-datatable-marked-tasks", "markdown-datatable-shared-tags", "markdown-datatable-tags-accept", "markdown-datatable-confirm-accept"];
/** The refile of a task (the datatable, piece 2c): its one command, and the doors a caller in code reads (the table of
 *  the completion, the parse of an answer, the accept, the annotation of the files in the list). The functions of the
 *  move itself are not exported. The exported variables of the module are no callables. */
const COMMANDS_OF_862 = ["markdown-datatable-refile"];
const OF_862 = [...COMMANDS_OF_862, "markdown-datatable-refile-table", "markdown-datatable-parse-refile", "markdown-datatable-refile-accept", "markdown-datatable-refile-annotation"];
/** The prompt of the tags of the datatable (an empty input shows the whole list, the row none, Tab toggles): its ONE
 *  exported name, the annotator of its category, which the prompt calls by name. Its helpers are not exported; no
 *  command enters M-x. */
const OF_907 = ["markdown-datatable-tags-annotation"];
/** The names of #908 (SPEC-908), the prompt buffer of a program: its one command, comint-mode (the buffer that is
 *  current is put in the major mode), and the three functions its doors are called by: comint-copy-input (Enter in
 *  the normal state), comint-buffer-open and comint-output (the two the primitive comint-run calls). With #908 the
 *  callables are the 1834 (the command among them) and the commands the 308. */
const COMMANDS_OF_908 = ["comint-mode"];
const OF_908 = [...COMMANDS_OF_908, "comint-buffer-open", "comint-copy-input", "comint-output"];
/** The word completion outside the buffers of T-Lisp: the source of the words of the buffer (a function of the module of the
 *  completion at point, which the list of the sources names) and the primitive of the interpreter that reads the distinct matches
 *  of a pattern in one pass. No command enters M-x. */
const OF_931 = ["cap-source-words", "string-match-unique"];
/** The names of the GitHub console over gh (SPEC-909): its one command, gh; comint-at-input, which the module of comint
 *  exports since that piece (the console shows its buffer with the cursor on the input line); and the primitive
 *  comint-console (a buffer of comint whose program is run once by each input line). With it the callables are the
 *  1849 and the commands the 311. */
const COMMANDS_OF_909 = ["gh"];
const OF_909 = [...COMMANDS_OF_909, "comint-at-input", "comint-console"];
/** The empty line of a prompt buffer (SPEC-948): the primitive comint-sends-empty-line-p (what Enter does on an empty
 *  input line of a buffer of comint: the program's). No command enters M-x. With it the callables are the 1850 and the
 *  commands the 311. */
const OF_948 = ["comint-sends-empty-line-p"];
/** The end of the input of a program (SPEC-523): the primitive comint-send-eof (closes the pipe the program reads); since round 2 of that piece
 *  `comint-eof` declares `(interactive)`: one command enters M-x by it. With the piece the callables are the 1858 and the commands the 315. */
const COMMANDS_OF_523 = ["comint-eof"];
const OF_523 = ["comint-send-eof"];
/** The three commands around occur (SPEC-870): `keep-lines`, `flush-lines` and `how-many` are commands, and their
 *  three accept functions and `replace-regexp-case-sensitive-p` (the rule of the case of their match) are the four
 *  callables that are not commands. With them the callables are the 1857 and the commands the 314. */
const COMMANDS_OF_870 = ["flush-lines", "how-many", "keep-lines"];
const OF_870 = [...COMMANDS_OF_870, "flush-lines-accept", "how-many-accept", "keep-lines-accept", "replace-regexp-case-sensitive-p"];
/** The row engine (SPEC-863, piece 1): ONE module holds what the lists of rows share and the datatable stands on it.
 *  The forty-three functions the module of the engine exports (sixteen are commands: a list of rows binds them on its
 *  buffer alone; the datatable keeps the names of the commands of its keys) and the six names of the datatable that
 *  are functions now or exported for the engine (its rows and its marks were variables; the four the engine calls by
 *  name are exported: the drawing again of a split view since its round 1, the count of a text since its round 1-1).
 *  The twenty-four functions that left the datatable were not exported: they were no callables. With them the
 *  callables are the 1906 (the 1857 of main `fb6a7e321`) and the commands the 330 (the 314). */
/** The occur face (SPEC-863, piece 2): occur is a face on the engine of the rows. Seven names of its module are
 *  callables now — `occur-refresh`, a command; `occur-accept`, which the prompt calls by its name and which was not
 *  exported; `occur-help`, `occur-keys`, `occur-redraw`, `occur-ensure-keymap` and `occur-forget` — and four of the
 *  engine: `rows-line-band` (the band of the number of the line), `rows-help-text` (the text of a page of keys),
 *  `rows-marks-kept` (the marks whose record is still there) and `rows-not-a-key`, a command (every key the list
 *  does not bind answers it), and `rows-enter` since its round 2-1 (the door every key of a list passes, exported for
 *  the commands of a face). With them the callables are the 1928 and the commands the 335. */
const COMMANDS_OF_863_P2 = ["occur-refresh", "rows-not-a-key"];
const OF_863_P2 = [...COMMANDS_OF_863_P2, "occur-accept", "occur-ensure-keymap", "occur-forget", "occur-help", "occur-keys", "occur-redraw", "rows-enter", "rows-help-text", "rows-line-band", "rows-marks-kept"];
// SPEC-863, piece 3: the search results of the project are a face on the engine of the rows.
const COMMANDS_OF_863_P3 = ["search-results", "search-results-refresh"];
const OF_863_P3 = [...COMMANDS_OF_863_P3, "project-search-at", "search-results-ensure-keymap", "search-results-forget", "search-results-help", "search-results-keys", "search-results-redraw", "search-results-run"];
const COMMANDS_OF_863_P1 = ["rows-display-other-window", "rows-first-column", "rows-first-row", "rows-half-page-down", "rows-half-page-up", "rows-jump", "rows-last-column", "rows-last-row", "rows-mark", "rows-next-row", "rows-page-left", "rows-page-right", "rows-previous-row", "rows-recentre", "rows-show", "rows-unmark"];
const OF_863_P1 = ["rows-count-text", "markdown-datatable-refit", "markdown-datatable-ensure-keymap", "markdown-datatable-forget", "markdown-datatable-marks", "markdown-datatable-redraw", "markdown-datatable-rows", "rows-buffers-holding", "rows-close", "rows-col", "rows-cut", "rows-draw", "rows-ellipsis-toggle", "rows-file-band", "rows-index-of-line", "rows-line", "rows-list", "rows-mark-key", "rows-marked-p", "rows-marks", "rows-marks-set", "rows-open", "rows-open-record", "rows-pad", "rows-row-faces", "rows-row-lines", "rows-row-of-line", "rows-rows", "rows-same-record-p", "rows-state-band", "rows-take-over", "rows-target", "rows-top-line", ...COMMANDS_OF_863_P1];
const OF_851 = [...COMMANDS_OF_851, "markdown-tag-face-of",
  "markdown-datatable-states", "markdown-datatable-ordered", "markdown-datatable-row-lines", "markdown-datatable-fields-of",
  "markdown-datatable-first-lines", "markdown-datatable-keys", "markdown-datatable-row-of-line",
  "markdown-datatable-next-row", "markdown-datatable-previous-row", "markdown-datatable-display-other-window", "markdown-datatable-show",
  "markdown-datatable-first-row", "markdown-datatable-last-row", "markdown-datatable-half-page-down", "markdown-datatable-half-page-up",
  "markdown-datatable-page-right", "markdown-datatable-page-left", "markdown-datatable-first-column", "markdown-datatable-last-column",
  "markdown-datatable-recentre", "markdown-datatable-help", "markdown-datatable-not-a-key", ...OF_852];
/** #499 (a question of `read-string` reaches the accept function the caller names): the three commands of the markdown
 *  that asked with no accept function named are each an opener and its accept function now. Four functions which are not
 *  commands enter the callables — `markdown-insert-link-accept-url` and `markdown-insert-link-accept-text` (the two
 *  answers of a link), `markdown-insert-link-to-file-accept` and `markdown-rename-note-accept`. No command of M-x changes.
 *  With #499 the callables are four more than main after #840 (the number is in the rows below, measured in an editor). */
const OF_499 = ["markdown-insert-link-accept-text", "markdown-insert-link-accept-url", "markdown-insert-link-to-file-accept", "markdown-rename-note-accept"];
/** #811 piece 2 (the list of the agents on `SPC x a`) adds its six, functions of T-Lisp: the command `agent-list`, its
 *  table, its preview, its accept and its annotator, and `terminal-view-preview` (the view of a terminal shown behind
 *  a prompt). With them the callables are those of main plus six; the commands one more (`agent-list`). */
const COMMANDS_OF_811C = ["agent-list"];
const OF_811C = [...COMMANDS_OF_811C, "agent-list-accept", "agent-list-annotation", "agent-list-preview", "agent-list-table", "terminal-view-preview"];
/** #811 piece 3 (the hook by which the agents report themselves) adds its four: the command `agent-hooks-install`
 *  and the three primitives `agent-reports` (the reports the hooks delivered), `tmax-agent-hook-path` (the place
 *  of the hook script) and `json-edit-file` (a JSON file edited by structural edits, at round 2). With them the
 *  callables are those of the piece 2 plus four; the commands one more. */
const COMMANDS_OF_811D = ["agent-hooks-install"];
const OF_811D = [...COMMANDS_OF_811D, "agent-reports", "tmax-agent-hook-path", "json-edit-file"];
/** #811 piece 5 (the buffer of the agents on `SPC x A` and its slow timer) adds its fifteen, functions of T-Lisp: the
 *  seven commands of its module (`agent-buffer`, `agent-buffer-end`, `agent-buffer-enter`, `agent-buffer-next`,
 *  `agent-buffer-prev`, `agent-buffer-quit`, `agent-buffer-refresh`), its five other exports (`agent-buffer-end-accept`,
 *  `agent-tick`, `agent-timer-stop`, `agent-tick-ms-set`, `agent-read-ms-set`), `agents-of-facts` of the engine of the agents
 *  and the two primitives `terminal-facts-last` and `terminal-facts-refresh` (the table of processes read in the background).
 *  With them the callables are those of main plus fifteen (the 1825) and the commands seven more (the 306). */
const COMMANDS_OF_811F = ["agent-buffer", "agent-buffer-end", "agent-buffer-enter", "agent-buffer-next", "agent-buffer-prev", "agent-buffer-quit", "agent-buffer-refresh"];
const OF_811F = [...COMMANDS_OF_811F, "agent-buffer-end-accept", "agent-tick", "agent-timer-stop", "agent-tick-ms-set", "agent-read-ms-set", "agents-of-facts", "terminal-facts-last", "terminal-facts-refresh"];

/** The three commands of #839 p3, item 6, in their alphabetical order (the list of the commands is sorted). */
const COMMANDS_OF_839_P3I6 = ["find-definition", "find-definition-other-window", "macroexpand-at-point"];
/** #839 p3, item 7 (evaluate a region, and load a file that is not open): two commands, `eval-region` and `load-file`. */
const COMMANDS_OF_839_P3I7 = ["eval-region", "load-file"];
const COMMANDS = [...COMMANDS_OF_863_P1, ...COMMANDS_OF_863_P2, ...COMMANDS_OF_863_P3, ...MAIN.commands, "help-source-bury", "help-view-source", ...REPL_COMMANDS, "tlisp-repl-history-search", "tlisp-repl-clear", "tlisp-repl-pretty-print-toggle", ...RELOAD_COMMANDS, "help-filter", "help-escape", ...OF_407_COMMANDS, ...COMMANDS_OF_497, ...COMMANDS_OF_641, ...COMMANDS_OF_681, "buffer-index-pick", ...COMMANDS_OF_826, ...COMMANDS_OF_805, ...COMMANDS_OF_839, ...COMMANDS_OF_807P2, ...COMMANDS_OF_840, ...COMMANDS_OF_811C, ...COMMANDS_OF_851, ...COMMANDS_OF_852, ...COMMANDS_OF_860, ...COMMANDS_OF_811D, ...COMMANDS_OF_839_P3I6, ...COMMANDS_OF_811F, ...COMMANDS_OF_862, ...COMMANDS_OF_839_P3I7, ...COMMANDS_OF_908, ...COMMANDS_OF_909, ...COMMANDS_OF_870, ...COMMANDS_OF_523].sort();/** SPEC-445 (#445): the page of the mode lists the keys that act, so `describe-binding-line` leaves the
 *  callables, and nine names enter: the one function of the lookup, the two primitives of the table of the
 *  key mappings, the functions of the levels and the list of the references of a page. No command of M-x
 *  changes (the 252). */
const GONE_OF_445 = ["describe-binding-line"];
const OF_445 = ["help-references-list", "key-binding-resolve", "key-table-lookup", "key-table-other-modes", "keymap-all-keys", "keymap-bindings-local", "keymap-first-level", "keymap-inner-levels", "minor-mode-levels"];
/** SPEC-448 (#448): one spelling for each key on a help page. Two primitives of TypeScript enter the
 *  callables: the name the key handler gives to a key, and whether a press of one key can be named so. No
 *  command of M-x changes (the 252). */
const OF_448 = ["key-handler-name", "key-press-name-p"];
/** SPEC-452 (#452): the visit of the insert mode is one edit of the history of the undo. One primitive of
 *  TypeScript enters the callables: the one the handler of the insert mode calls when it leaves the mode
 *  without `editor-set-mode`. No command of M-x changes (the 252). With #452, the callables are the 1595:
 *  the 1594 and this one, in the order of the list. */
const OF_452 = ["undo-visit-end"];
/** RFC-054 (#446, #451): the style of a theme for a face (two primitives of TypeScript), and the search
 *  of a help page: its command `help-filter` (the key `/` of the help buffer, in M-x too) and the accept
 *  function of its prompt; and `help-escape` (O-6). Two commands enter M-x: the commands are the 258, the 256 of
 *  main and these two. With RFC-054, the callables are the 1616: the 1611 of main and these five, in the order of
 *  the list. */
const OF_497 = ["column-at-display-column", "cursor-display-columns", "edge-marks-mode", "edge-marks-set", "global-edge-marks-mode", "line-display-width", "scroll-half-left", "scroll-half-right", "sidescroll-get", "sidescroll-set", "sidescrolloff-get", "sidescrolloff-set", "vim-g-caret", "vim-g-dollar", "vim-g-middle", "vim-g-text-middle", "vim-g-zero"];
const OF_RFC054 = ["face-set-style", "face-style", "help-filter", "help-filter-run", "help-escape"];
/** SPEC-504 (#504, round 7): the kept open of a file is made once, in T-Lisp — `find-file-show-kept` makes it and
 *  `kept-open-sentence` builds its sentence — and the server of a daemon calls both by name. Two functions which are
 *  not commands enter the callables; no command of M-x changes (the 269). */
const OF_504 = ["find-file-show-kept", "kept-open-sentence"];
/** #503 (a tab counts to the next tab stop): two functions that are not commands enter the callables, the setting of the
 *  width of a tab. */
const OF_503 = ["tab-width-get", "tab-width-set"];
/** #624 (a save over a file changed on the disk since its buffer knew it): two functions which are not commands
 *  enter the callables — `save-know-file` makes a buffer know the time of its file, `save-know-buffers` the buffers
 *  of the editor at a start or at a load — and the server of a daemon and `find-file-open` call them by name. No
 *  command of M-x changes (the 269). */
const OF_624 = ["save-know-buffers", "save-know-file"];
/** #713 (the popup of which-key after a prefix of the major mode): one function that is not a command enters the
 *  callables, the rows of that popup (`major-mode-prefix-bindings`, keymaps.tlisp). No command of M-x changes (the 273).
 *  With #713, the callables are the 1678: the 1677 of main after #691 and this one. */
const OF_713 = ["major-mode-prefix-bindings"];
/** #690 (`g O` picks a heading from a list over the index of the buffer): one command enters M-x, `buffer-index-pick`
 *  (buffers.tlisp), and with it two functions that are not commands enter the callables — the table of its prompt
 *  (`buffer-index-table`) and the function that accepts a row (`buffer-index-accept`). The commands are the 274 and
 *  the callables the 1683 (the 1678 after #713 and these five: piece 2 of #690 adds `buffer-index-preview` and
 *  `markdown-tag-table`, the table of the list of the tags; piece 3 adds `buffer-index-style`, the completion
 *  style of the list: the 1684). */
const OF_690 = ["buffer-index-accept", "buffer-index-pick", "buffer-index-preview", "buffer-index-style", "buffer-index-table", "markdown-tag-table"];
/** #811 adds its one (agent-of-terminal: the agents in the terminals): the 1693 with the eight of #826.
 *  #811 piece 1b makes it T-Lisp, with the engine and its setter beside it (agent-state-of, agent-manifest-for,
 *  agent-manifests-set), and adds two primitives of TypeScript: terminal-facts (the facts of a terminal) and
 *  regexp-test (a pattern with its flags). */
const OF_811 = ["agent-manifest-for", "agent-manifests-set", "agent-of-terminal", "agent-state-of", "regexp-test", "terminal-facts"];
/** #807 (piece 1) adds its two, primitives of TypeScript which are not commands: the popup at a point of the buffer
 *  (`popup-at-point-show`, `popup-at-point-hide`). With it the callables are the 1699: the 1697 of main after #805
 *  and these two. */
const OF_807 = ["popup-at-point-hide", "popup-at-point-open-p", "popup-at-point-show"];
/** #839 p2 (the argument string of `(interactive)`): two callables — `function-interactive-spec`, the fact
 *  primitive that answers a function's spec (it declares itself no command, so the commands do not change), and
 *  `interactive-spec-accept`, the exported accept of the prompts. With them the callables are main's plus two. */
const OF_839_P2 = ["function-interactive-spec", "interactive-spec-accept"];
/** #839 p3 (completion at the prompt of the REPL): one callable — `session-defined-names`, the fact primitive that
 *  answers the names bound at the top level of the session's global environment (it declares itself no command, so the
 *  commands do not change). With it the callables are main's plus three. */
const OF_839_P3 = ["session-defined-names"];
/** #839 p3, item 2 (the search of the history at the prompt of the REPL): three callables — the command
 *  `tlisp-repl-history-search`, the table of its list `tlisp-repl-history-table` and its accept
 *  `tlisp-repl-history-accept`, which the module of the REPL exports because the prompt calls the table and the
 *  accept by name. With them the callables are 1778 (the 1775 after #851 and these three) and the commands 288. */
const OF_839_P3I2 = ["tlisp-repl-history-accept", "tlisp-repl-history-search", "tlisp-repl-history-table"];
/** #839 p3, item 3 (a history of the REPL kept across sessions): two callables — the functions that set the file of
 *  the history and its length, which the module of the REPL exports because a person calls them from an init file by
 *  their qualified names (they declare themselves no command, so the commands do not change). With them the callables
 *  are 1780 (the 1778 after item 2 and these two) and the commands 288. */
const OF_839_P3I3 = ["tlisp-repl-set-history-file", "tlisp-repl-set-history-size"];
/** #839 p3, item 4 (a command that clears the REPL): one callable, the command `tlisp-repl-clear`, which the key C-l
 *  runs in the insert state of the mode of the REPL. With it the callables are 1785 (the 1784 of main `29449c88`) and
 *  the commands 290 (the 289). */
const OF_839_P3I4 = ["tlisp-repl-clear"];
/** #839 p3, item 5 (a long value printed over several lines): one callable, the command `tlisp-repl-pretty-print-toggle`, which
 *  turns the switch of the REPL from any buffer. With it the callables are 1803 (the 1802 of main `2dbfee8d`) and the commands 296
 *  (the 295). */
const OF_839_P3I5 = ["tlisp-repl-pretty-print-toggle"];
/** #839 p3, item 6 (going to the definition of a name at point, and what a macro becomes): seven callables — the two primitives
 *  `definition-location` and `list-around-position`, the function of the REPL `tlisp-repl-form-at-point`, the reader of the buffers
 *  that hold a file that the datatable exports since the piece (`markdown-datatable-buffers-holding`), and the three commands
 *  `find-definition`, `find-definition-other-window` and `macroexpand-at-point`. With them the callables are 1810 (the 1803 of
 *  main `029398ec`) and the commands 299 (the 296). */
const OF_839_P3I6 = ["definition-location", "list-around-position", "tlisp-repl-form-at-point", "markdown-datatable-buffers-holding", "find-definition", "find-definition-other-window", "macroexpand-at-point"];
/** #839 p3, item 7 (evaluate a region, and load a file that is not open): three callables — the two commands `eval-region` and `load-file`,
 *  and the accept of the prompt of the file, `load-file-accept`. The four helpers of the piece (`load-file-do`, `load-file--held-p`,
 *  `eval-region--source`, `eval--failure-line`) are not exported: they are not in the list. With them the callables are 1813 (the 1810 of main `34904728`) and the
 *  commands 301 (the 299). */
const OF_839_P3I7 = ["eval-region", "load-file", "load-file-accept"];
/** The saved views (the datatable, piece 3): no command enters M-x — markdown-datatable, a command already, declares
 *  the spec that asks the view; markdown-datatable-define-view is a function of the init file, as the setters are. The
 *  doors a caller in code reads: the definition of a view, the view by its name, the names, the table of the prompt,
 *  the buffer of a name; and, for the code t of the spec of M-x, the parse of a spec, which the module of M-x exports
 *  now. The exported variables of the module are no callables. */
const OF_853 = ["markdown-datatable-define-view", "markdown-datatable-view-of", "markdown-datatable-view-names", "markdown-datatable-view-table",
  "markdown-datatable-buffer-name-of", "interactive-spec-parse"];
/** The callables of the list: those of main after RFC-054 (the 1616), the ten of #407, the seventeen of #497, the two
 *  of #503, the two of #504, the two of #624 and the one of #641: the 1650 (the 1647 measured in an editor at the rebase of #504 onto
 *  main `446a6fd7`, and the two of #624; measured in the suite of the branch of #624 on 2026-12-20: 1649) and the one of #641 (shell-resume): the 1650. */
const ALL = [...OF_863_P1, ...OF_863_P2, ...OF_863_P3, ...OF_931, ...MAIN.all.filter((name) => !GONE_OF_445.includes(name) && !GONE_OF_805.includes(name)), ...OF_839_P2, ...OF_839_P3, ...OF_839_P3I2, ...OF_839_P3I3, ...OF_839_P3I4, ...OF_839_P3I5, ...OF_839_P3I6, ...OF_839_P3I7, ...OF_431, ...OF_423_P2, ...OF_426, ...OF_435, ...OF_436, ...OF_445, ...OF_437, ...OF_448, ...OF_438, ...OF_452, ...OF_393, ...OF_406, ...OF_RFC054, ...OF_407, ...OF_497, ...OF_503, ...OF_504, ...OF_624, ...OF_641, ...OF_681, ...OF_691, ...OF_713, ...OF_690, ...OF_826, ...OF_811, ...OF_811C, ...OF_805, ...OF_807, ...OF_807P2, ...OF_840, ...OF_499, ...OF_851, ...OF_852B, ...OF_860, ...OF_811D, ...OF_811F, ...OF_862, ...OF_907, ...OF_908, ...OF_853, ...OF_909, ...OF_948, ...OF_870, ...OF_523].sort();
/** A T-Lisp form evaluated as a program evaluates it: in the global scope. Its answer as a plain value (a list
 *  of lists of strings becomes an array of arrays of strings), or `ERROR …` when it fails. */
const evalRaw = (ed: Editor, form: string): unknown => {
  const r = ed.getInterpreter().execute(form) as { _tag: "Left" | "Right"; left?: { variant: string; message: string }; right?: { type: string; value?: unknown } };
  if (r._tag === "Left") return `ERROR ${r.left?.variant}: ${r.left?.message}`;
  const plain = (v: unknown): unknown => {
    if (v === null || v === undefined || typeof v !== "object") return v;
    const x = v as { type?: string; value?: unknown };
    if (x.type === "list" && Array.isArray(x.value)) return x.value.map(plain);
    if (x.type === "hashmap" && x.value instanceof Map) return Object.fromEntries([...x.value.entries()].map(([k, v]) => [k, plain(v)]));
    if (x.type === "nil") return null;
    if ("value" in x) return x.value;
    return v;
  };
  return plain(r.right);
};
type Entry = { name: string; documentation: string; bindings: string[]; interactive: boolean; module?: string };
const table = (ed: Editor, interactiveOnly: boolean): Entry[] => evalRaw(ed, `(callable-command-details ${interactiveOnly ? "t" : ""})`) as Entry[];
const text = (ed: Editor): string => evalRaw(ed, "(buffer-text)") as string;
const cursor = (ed: Editor): string => { const c = ed.getState().cursorPosition; return `${c.line}:${c.column}`; };
const status = (ed: Editor): string => String(ed.getState().statusMessage ?? "");
const rows = (ed: Editor): string[] => (ed.getState().minibufferView?.rows ?? []).map(minibufferRowText);

/** The eleven commands (and, since #839, `delete-other-windows`: twelve) and the description the table holds for each (the words are pinned here: a change of
 *  the table is a change of this file). KEY is a key bound to the bare cell `(name)` that the rows of S-7 ask
 *  for: `u` alone is `info-up` first in the table of the keys, and `$` is bound to a form, not to a cell. */
const TS_COMMANDS = [
  { name: "line-first-non-blank", category: "cursor", key: "^", description: "Move the cursor to the first non-blank character of the current line. Takes no argument." },
  { name: "line-last-column", category: "cursor", key: "g _", description: "Move the cursor to the last non-blank character of the current line; to column 0 on a line that has none. Takes no argument." },
  { name: "undo", category: "editing", key: "SPC x u", description: 'Undo the last edit of the current buffer: put the buffer back as it was before that edit and the cursor where it was before it, and say what was undone. Each call steps one edit further back; when there is nothing to undo the status line says "Already at oldest change". The history is one a buffer: an edit of another buffer is never undone here. What is typed in one visit of the insert mode is one edit, and a change that enters the insert mode (cw, S, o) is one edit with what is typed after it. Takes no argument.' },
  { name: "redo", category: "editing", key: "C-r", description: 'Redo the edit of the current buffer that was undone last: put the buffer back as it was after that edit and the cursor where it was after it, and say what was redone. Each call steps one edit further; when there is nothing to redo the status line says "Already at newest change". Takes no argument.' },
  { name: "search-next", category: "search", key: "n", description: "Repeat the last search with the same pattern, forwards when the last search was forward and backwards when it was backward. An error when there was no search yet. Takes no argument." },
  { name: "search-previous", category: "search", key: "N", description: "Repeat the last search with the same pattern, backwards when the last search was forward and forwards when it was backward. An error when there was no search yet. Takes no argument." },
  { name: "word-under-cursor-next", category: "search", key: "*", description: "Search forward, as plain text, for the word under the cursor: the first occurrence after the cursor, wrapping at the end of the buffer. The word becomes the pattern of search-next and search-previous. An error when the cursor is not on a word. Takes no argument." },
  { name: "word-under-cursor-previous", category: "search", key: "#", description: "Search backward, as plain text, for the word under the cursor: the nearest occurrence before it (on the line of the cursor, an occurrence that begins in the column just left of the cursor is passed over), wrapping at the start of the buffer. The word becomes the pattern of search-next and search-previous. An error when the cursor is not on a word. Takes no argument." },
  // since SPEC-448 (#448) the list keeps a binding under a name a press gives only: `gt` and `gT` are left
  // out (two keys spelled as one); `g t` and `g T` are the bindings of the state that were always there
  { name: "tab-next", category: "editor", key: "g t", description: "Switch to the tab after the current one; after the last tab, the first. Does nothing when the editor has no tab." },
  { name: "tab-prev", category: "editor", key: "g T", description: "Switch to the tab before the current one; before the first tab, the last. Does nothing when the editor has no tab." },
  { name: "yank-pop", category: "editing", key: "M-y", description: "Replace the text pasted last with the next entry of the kill ring; each call takes the next entry, around the ring. Refuses a read-only buffer. Takes no argument." },
  { name: "delete-other-windows", category: "editor", key: "C-w o", description: "Close every window but the focused one: the focused window takes the whole frame again. Does nothing when the editor has one window. Takes no argument." },
] as const;
const descriptionOf = (name: string): string => getDocumentation(name)?.description ?? "";

describe("SPEC-429 S-1: the table has an entry for each of the twelve commands", () => {
  test("S-1 name, a category of main, the signature (name), one line that ends with a period, a call of the name as every example, at least one related name, the type function", () => {
    for (const { name, category } of TS_COMMANDS) {
      const entry = getDocumentation(name);
      expect({ name, entry: entry !== null }).toEqual({ name, entry: true });
      expect({ name, name_: entry!.name }).toEqual({ name, name_: name });
      expect({ name, category: entry!.category }).toEqual({ name, category });
      expect({ name, signature: entry!.signature }).toEqual({ name, signature: `(${name})` });
      expect({ name, lines: entry!.description.split("\n").length, end: entry!.description.endsWith(".") }).toEqual({ name, lines: 1, end: true });
      expect({ name, examples: entry!.examples, every: entry!.examples.length > 0 && entry!.examples.every((e) => e.trim() === `(${name})`) }).toEqual({ name, examples: entry!.examples, every: true });
      expect({ name, related: entry!.related.length > 0 }).toEqual({ name, related: true });
      expect({ name, type: entry!.type }).toEqual({ name, type: "function" });
    }
  });

  test("S-1 every name of related is a callable of the editor, is not the name of its own entry and is written once; documentation-categories answers the twelve names of main", async () => {
    const fixture = await createEditorFixture({ initialContent: "" });
    try {
      const callables = new Set(table(fixture.editor, false).map((entry) => entry.name));
      for (const { name } of TS_COMMANDS) {
        const related = getDocumentation(name)!.related;
        expect({ name, notCallable: related.filter((r) => !callables.has(r)), itself: related.includes(name), twice: new Set(related).size !== related.length }).toEqual({ name, notCallable: [], itself: false, twice: false });
      }
      expect({ count: MAIN.categories.length }).toEqual({ count: 12 });
      expect(evalRaw(fixture.editor, "(documentation-categories)")).toEqual(MAIN.categories);
    } finally { fixture.dispose(); }
  });
});

describe("SPEC-429 S-2, S-3, S-9: the list of the commands", () => {
  let fixture: EditorFixture | undefined;
  afterEach(() => { fixture?.dispose(); fixture = undefined; });

  test("S-2 M1: the commands whose documentation is empty are the two names of #419, and no other", async () => {
    fixture = await createEditorFixture({ initialContent: "" });
    const commands = table(fixture.editor, true);
    expect(commands.filter((entry) => entry.documentation === "").map((entry) => entry.name).sort()).toEqual(OF_419);
    for (const { name, description } of TS_COMMANDS) expect({ name, documentation: commands.find((entry) => entry.name === name)?.documentation }).toEqual({ name, documentation: description });
  });

  test("S-3 the list answers the names of main, in the same order, with the names that came after: the 335 commands (the 292 of main `ce3bf118`, as its list holds them, the three of #860, the one of #839 p3 item 5, the three of #839 p3 item 6 and the two of #839 p3 item 7, the one of the refile, the one of #908, the three of SPEC-870, the sixteen of the row engine (SPEC-863, piece 1), its two of piece 2 (`occur-refresh`, `rows-not-a-key`) and its two of piece 3 (`search-results`, `search-results-refresh`); the 250 of the record, the two of #426, the two of the REPL (#393), the two of #406, the two of RFC-054, the two of #407, the nine of #497, the one of #690 and the four of #826, the three of #805 and the one of #839 and the one of piece 2 of #807 and the one of piece 2 of #811 and the two of #851 and the three of #860) and the 1928 callables (the 1792 of main `ce3bf118`, as its list holds them — #839 p3 item 4 adds its one among them, the command tlisp-repl-clear — the ten of #860, the one of #839 p3 item 5 and the five of the refile and the four of #908; main `e78d84f6`: the 1744 after #499, the six of piece 2 of #811, the twenty-five of #851 and the four of piece 3 of #811; #805 adds its five — the commands scratch-buffer, eval-defun and eval-print-last-sexp, the functions scratch-adopt and scratch-fresh-p — and takes the one of the splash, clear-splash-if-present; #826 adds its eight; #690 adds its six: buffer-index-pick, buffer-index-table, buffer-index-accept, in its piece 2 buffer-index-preview and markdown-tag-table and in its piece 3 buffer-index-style; #713 adds its one: major-mode-prefix-bindings; #851 adds its twenty-five (the alias markdown-agenda, the command markdown-datatable-ellipsis-toggle, the twenty-two other exports of the module, and markdown-tag-face-of of the colours): the four commands and the four functions of #826 under their new names, and agenda-spans-of with them; the 1677 of #691, the 1559 of the record less describe-binding-line, the two of #431, the two of piece 2 of #423, the three of #426, the five of #435, the six of #436, the nine of SPEC-445, the one of #437, the two of SPEC-448, the six of #438, the one of #452, the thirteen of #393, the three of #406, the five of RFC-054, the ten of #407, the seventeen of #497, the two of #503, the two of #504, the two of #624, the twelve of #691, the one of #839 (delete-other-windows), the one of piece 2 of #807 (completion-at-point) the one of #840: markdown-tags-fontify-buffer, and the six of piece 2 of #811: agent-list, its table, its preview, its accept and its annotator, and terminal-view-preview, and the twenty-five of #851: the alias markdown-agenda, the command markdown-datatable-ellipsis-toggle, the twenty-two other exports of its module and markdown-tag-face-of, and the four of piece 3 of #811: agent-hooks-install, and the three primitives agent-reports, tmax-agent-hook-path and json-edit-file, and the fifteen of piece 5 of #811: its seven commands, agent-buffer-end-accept, agent-tick, agent-timer-stop, agent-tick-ms-set, agent-read-ms-set, agents-of-facts, terminal-facts-last and terminal-facts-refresh; and the seventy of the row engine (SPEC-863, pieces 1 to 3): its eighteen commands, the thirty-three names of `OF_863_P1`, the ten of `OF_863_P2` and the nine of its piece 3 (`OF_863_P3`: the eight exports of the module of the search results and `project-search-at` of the door)", async () => {    fixture = await createEditorFixture({ initialContent: "" });    expect(table(fixture.editor, true).map((entry) => entry.name)).toEqual(COMMANDS);
    expect(table(fixture.editor, true).map((entry) => entry.name)).toEqual(COMMANDS);
    expect(table(fixture.editor, false).map((entry) => entry.name)).toEqual(ALL);
  });

  test("S-9 the page of each of the two names of #419 says that there is no documentation, as on main", async () => {
    fixture = await createEditorFixture({ initialContent: "" });
    for (const name of OF_419) {
      expect({ name, page: evalRaw(fixture.editor, `(hashmap-get (describe-function-data "${name}") "docstring")`) }).toEqual({ name, page: NONE });
      expect({ name, doc: evalRaw(fixture.editor, `(documentation '${name})`) }).toEqual({ name, doc: null });
    }
  });
});

describe("SPEC-429 S-4, S-5: the list and the page agree", () => {
  let fixture: EditorFixture | undefined;
  afterEach(() => { fixture?.dispose(); fixture = undefined; });

  test("S-4 for each of the 1928 names the line of the list is the first line of the page, or empty when the page says there is no documentation", async () => {    fixture = await createEditorFixture({ initialContent: "" });
    const callables = table(fixture.editor, false);
    expect(callables.length).toBe(ALL.length);
    const wrong: string[] = [];
    for (const entry of callables) {
      const page = evalRaw(fixture.editor, `(hashmap-get (describe-function-data "${entry.name}") "docstring")`);
      expect({ name: entry.name, page: typeof page }).toEqual({ name: entry.name, page: "string" }); // every callable of the list has a page
      const expected = page === NONE ? "" : String(page).split("\n")[0];
      if (entry.documentation !== expected) wrong.push(`${entry.name}: list ${JSON.stringify(entry.documentation)} / page ${JSON.stringify(expected)}`);
    }
    expect(wrong).toEqual([]);
    expect(callables.filter((entry) => entry.documentation === "").length).toBeGreaterThan(0); // the witness: pages without documentation are in the list, and their line is empty
  }, 60_000);

  test("S-5 a function with a docstring of its own under a name of the table keeps it, in the list (its first line) and on the page (whole); without one, both show the description of the table", async () => {
    fixture = await createEditorFixture({ initialContent: "" });
    const lineOf = (name: string): string | undefined => table(fixture!.editor, false).find((entry) => entry.name === name)?.documentation;
    const TABLE = getDocumentation("editor-quit")!.description;
    /** A definition evaluated in the global scope; the row fails when it is refused. */
    const define = (form: string): void => { expect({ form, refused: String(evalRaw(fixture!.editor, form)).startsWith("ERROR") }).toEqual({ form, refused: false }); };
    expect(lineOf("editor-quit")).toBe(TABLE); // a function of TypeScript: the table speaks for it
    define('(defun editor-quit () "first line\\nsecond line" nil)');
    expect(lineOf("editor-quit")).toBe("first line");
    define("(defun editor-quit () nil)");
    expect(lineOf("editor-quit")).toBe(TABLE); // the same function, without a docstring
    define('(defun editor-quit () "" nil)');
    expect(lineOf("editor-quit")).toBe(TABLE); // an empty docstring is none
    define("(defun no-such-entry-429 () \"its own\" nil)");
    expect(lineOf("no-such-entry-429")).toBe("its own");
    define("(defun no-such-entry-429 () nil)");
    expect(lineOf("no-such-entry-429")).toBe(""); // no docstring and no entry: an empty line, never the placeholder of the page
    // the page of the same functions: the same precedence
    const pageOf = (name: string): unknown => evalRaw(fixture!.editor, `(hashmap-get (describe-function-data "${name}") "docstring")`);
    define('(defun editor-quit () "first line\\nsecond line" nil)');
    expect(pageOf("editor-quit")).toBe("first line\nsecond line"); // whole, where the list keeps its first line
    define("(defun editor-quit () nil)");
    expect(pageOf("editor-quit")).toBe(TABLE);
    define("(defun editor-quit () \"\" nil)");
    expect(pageOf("editor-quit")).toBe(TABLE); // an empty docstring is none, on the page too
    define('(defun no-such-entry-429 () "its own" nil)');
    expect(pageOf("no-such-entry-429")).toBe("its own");
    define("(defun no-such-entry-429 () nil)");
    expect(pageOf("no-such-entry-429")).toBe(NONE); // the page has a placeholder where the list has an empty line
  });
});

describe("SPEC-429 S-6: each description says what the code does", () => {
  let fixture: EditorFixture | undefined;
  afterEach(() => { fixture?.dispose(); fixture = undefined; });
  const open = async (content: string): Promise<Editor> => { fixture = await createEditorFixture({ initialContent: content }); return fixture.editor; };
  const at = (ed: Editor, line: number, column: number): void => moveCursor(ed, line, column);
  const current = (ed: Editor): unknown => evalRaw(ed, "(buffer-current)");

  test(`S-6 ${TS_COMMANDS[0].name}: ${TS_COMMANDS[0].description}`, async () => {
    const ed = await open("    four\n  two\nlast");
    at(ed, 0, 6); evalRaw(ed, "(line-first-non-blank)"); expect(cursor(ed)).toBe("0:4");
    at(ed, 1, 2); evalRaw(ed, "(line-first-non-blank)"); expect(cursor(ed)).toBe("1:2"); // already there: stays
    at(ed, 2, 2); evalRaw(ed, "(line-first-non-blank)"); expect(cursor(ed)).toBe("2:0"); // no blank before the first character
    expect(String(evalRaw(ed, "(line-first-non-blank 1)"))).toMatch(/^ERROR/);
  });

  test(`S-6 ${TS_COMMANDS[1].name}: ${TS_COMMANDS[1].description}`, async () => {
    const ed = await open("one two  \n   \n\nlast");
    at(ed, 0, 1); evalRaw(ed, "(line-last-column)"); expect(cursor(ed)).toBe("0:6"); // on the last non-blank character
    at(ed, 1, 0); evalRaw(ed, "(line-last-column)"); expect(cursor(ed)).toBe("1:0"); // a line of blanks only
    at(ed, 2, 0); evalRaw(ed, "(line-last-column)"); expect(cursor(ed)).toBe("2:0"); // an empty line
    expect(String(evalRaw(ed, "(line-last-column 1)"))).toMatch(/^ERROR/);
  });

  test(`S-6 ${TS_COMMANDS[2].name}: ${TS_COMMANDS[2].description}`, async () => {
    const ed = await open("one\ntwo\nthree");
    // each edit moves the cursor to another line after the insert, before it is committed: where the cursor was
    // before the edit, where it was after it and where it is when undo is called are three different places
    at(ed, 0, 1); evalRaw(ed, '(progn (undo-begin) (buffer-insert "X") (cursor-move 2 2) (undo-commit "edit one"))');
    at(ed, 1, 0); evalRaw(ed, '(progn (undo-begin) (buffer-insert "Y") (cursor-move 2 3) (undo-commit "edit two"))');
    expect([text(ed), cursor(ed)]).toEqual(["oXne\nYtwo\nthree", "2:3"]);
    expect(evalRaw(ed, "(undo)")).toBe("Undid: edit two"); // what was undone (#452: the message of an undo is true)
    expect([text(ed), cursor(ed)]).toEqual(["oXne\ntwo\nthree", "1:0"]); // the text before the edit, the cursor before the edit
    expect(evalRaw(ed, "(undo)")).toBe("Undid: edit one"); // the first edit: the text before it comes back
    expect([text(ed), cursor(ed), status(ed)]).toEqual(["one\ntwo\nthree", "0:1", "Undid: edit one"]);
    expect(evalRaw(ed, "(undo)")).toBe("Already at oldest change"); // one more: nothing to undo, the same words
    expect(String(evalRaw(ed, "(undo 1)"))).toMatch(/^ERROR/);
  });

  test(`S-6 ${TS_COMMANDS[3].name}: ${TS_COMMANDS[3].description}`, async () => {
    const ed = await open("one\ntwo\nthree");
    expect(evalRaw(ed, "(redo)")).toBe("Already at newest change"); // nothing was undone
    // as in the row of undo: the cursor is on another line before the edit, after it, and when redo is called
    at(ed, 0, 1); evalRaw(ed, '(progn (undo-begin) (buffer-insert "X") (cursor-move 2 2) (undo-commit "edit one"))');
    at(ed, 1, 0); evalRaw(ed, '(progn (undo-begin) (buffer-insert "Y") (cursor-move 2 3) (undo-commit "edit two"))');
    evalRaw(ed, "(undo)"); evalRaw(ed, "(undo)");
    expect([text(ed), cursor(ed)]).toEqual(["one\ntwo\nthree", "0:1"]);
    expect(evalRaw(ed, "(redo)")).toBe("Redid: edit one"); // what was redone (#452)
    expect([text(ed), cursor(ed)]).toEqual(["oXne\ntwo\nthree", "2:2"]); // the text after the edit, the cursor after the edit
    expect(evalRaw(ed, "(redo)")).toBe("Redid: edit two");
    expect([text(ed), cursor(ed)]).toEqual(["oXne\nYtwo\nthree", "2:3"]);
    expect(evalRaw(ed, "(redo)")).toBe("Already at newest change");
    expect(status(ed)).toBe("Already at newest change");
    expect(String(evalRaw(ed, "(redo 1)"))).toMatch(/^ERROR/);
  });

  test(`S-6 ${TS_COMMANDS[4].name}: ${TS_COMMANDS[4].description}`, async () => {
    const fresh = await open("ab ab ab\nab");
    expect(String(evalRaw(fresh, "(search-next)"))).toMatch(/^ERROR/); // no search yet
    fixture!.dispose();
    const ed = await open("ab ab ab\nab");
    at(ed, 0, 0); evalRaw(ed, '(search-forward "ab")'); expect(cursor(ed)).toBe("0:3");
    evalRaw(ed, "(search-next)"); expect(cursor(ed)).toBe("0:6");
    evalRaw(ed, "(search-next)"); expect(cursor(ed)).toBe("1:0");
    evalRaw(ed, "(search-next)"); expect(cursor(ed)).toBe("0:0"); // the last pattern, forward again, around the end of the buffer
    at(ed, 0, 0); evalRaw(ed, '(search-backward "ab")'); expect(cursor(ed)).toBe("1:0"); // backwards, around the start of the buffer
    evalRaw(ed, "(search-next)"); expect(cursor(ed)).toBe("0:6"); // the last search was backward: backwards again
    expect(String(evalRaw(ed, "(search-next 1)"))).toMatch(/^ERROR/);
  });

  test(`S-6 ${TS_COMMANDS[5].name}: ${TS_COMMANDS[5].description}`, async () => {
    const fresh = await open("ab ab ab\nab");
    expect(String(evalRaw(fresh, "(search-previous)"))).toMatch(/^ERROR/); // no search yet
    fixture!.dispose();
    const ed = await open("ab ab ab\nab");
    at(ed, 0, 0); evalRaw(ed, '(search-forward "ab")'); expect(cursor(ed)).toBe("0:3");
    evalRaw(ed, "(search-previous)"); expect(cursor(ed)).toBe("0:0"); // the last search was forward: backwards
    at(ed, 0, 0); evalRaw(ed, '(search-backward "ab")'); expect(cursor(ed)).toBe("1:0");
    evalRaw(ed, "(search-previous)"); expect(cursor(ed)).toBe("0:0"); // the last search was backward: forwards, around the end of the buffer
    at(ed, 0, 6); evalRaw(ed, '(search-backward "ab")'); expect(cursor(ed)).toBe("0:3");
    evalRaw(ed, "(search-previous)"); expect(cursor(ed)).toBe("0:6");
    // NOT here: a second search-previous right after one. On main it goes the other way (search-ops.ts:387 gives the
    // last pattern to search-forward, which sets the direction again). The spec says so under Open; it is not of #429.
    expect(String(evalRaw(ed, "(search-previous 1)"))).toMatch(/^ERROR/);
  });

  test(`S-6 ${TS_COMMANDS[6].name}: ${TS_COMMANDS[6].description}`, async () => {
    const ed = await open("ab cd ab\nab");
    at(ed, 0, 1);
    evalRaw(ed, "(word-under-cursor-next)"); expect(cursor(ed)).toBe("0:6"); // the first occurrence after the cursor
    evalRaw(ed, "(word-under-cursor-next)"); expect(cursor(ed)).toBe("1:0");
    evalRaw(ed, "(word-under-cursor-next)"); expect(cursor(ed)).toBe("0:0"); // after the last one: from the start of the buffer
    evalRaw(ed, "(search-next)"); expect(cursor(ed)).toBe("0:6"); // the word is the pattern of search-next
    evalRaw(ed, "(search-previous)"); expect(cursor(ed)).toBe("0:0"); // and of search-previous
    at(ed, 0, 2); expect(evalRaw(ed, "(word-under-cursor-next)")).toMatch(/^ERROR/); // a space is no word
    at(ed, 0, 9); expect(evalRaw(ed, "(word-under-cursor-next)")).toMatch(/^ERROR/); // past the end of the line
    at(ed, 0, 1); expect(String(evalRaw(ed, "(word-under-cursor-next 1)"))).toMatch(/^ERROR/);
    fixture!.dispose();
    const plain = await open("cat concat"); // plain text, not a whole word: the next `cat` is inside `concat`
    at(plain, 0, 1);
    evalRaw(plain, "(word-under-cursor-next)"); expect(cursor(plain)).toBe("0:7");
  });

  test(`S-6 ${TS_COMMANDS[7].name}: ${TS_COMMANDS[7].description}`, async () => {
    const ed = await open("ab cd ab\nab");
    at(ed, 1, 1);
    // the nearest occurrence before the cursor. The word under the cursor begins at 1:0, one column left of it:
    // on the line of the cursor that occurrence is passed over (search-ops.ts, findPreviousMatch starts one
    // column left of the cursor and keeps a match only when it begins before that), and the search goes on
    evalRaw(ed, "(word-under-cursor-previous)"); expect(cursor(ed)).toBe("0:6");
    evalRaw(ed, "(word-under-cursor-previous)"); expect(cursor(ed)).toBe("0:0");
    evalRaw(ed, "(word-under-cursor-previous)"); expect(cursor(ed)).toBe("1:0"); // before the first one: from the end of the buffer
    evalRaw(ed, "(search-next)"); expect(cursor(ed)).toBe("0:6"); // the word is the pattern of search-next
    evalRaw(ed, "(search-previous)"); expect(cursor(ed)).toBe("1:0"); // and of search-previous
    at(ed, 0, 2); expect(evalRaw(ed, "(word-under-cursor-previous)")).toMatch(/^ERROR/); // a space is no word
    at(ed, 0, 1); expect(String(evalRaw(ed, "(word-under-cursor-previous 1)"))).toMatch(/^ERROR/);
    fixture!.dispose();
    const plain = await open("concat cat"); // plain text, not a whole word: the previous `cat` is inside `concat`
    at(plain, 0, 8);
    evalRaw(plain, "(word-under-cursor-previous)"); expect(cursor(plain)).toBe("0:3");
  });

  test(`S-6 ${TS_COMMANDS[8].name}: ${TS_COMMANDS[8].description}`, async () => {
    const none = await open("x");
    expect(evalRaw(none, "(tab-list)")).toEqual([]);
    evalRaw(none, "(tab-next)"); expect(current(none)).toBe("test"); // no tab: nothing happens
    fixture!.dispose();
    const ed = await open("x");
    evalRaw(ed, '(tab-new "b")'); evalRaw(ed, '(tab-new "c")'); evalRaw(ed, '(tab-new "d")');
    expect(current(ed)).toBe("d");
    evalRaw(ed, "(tab-next)"); expect(current(ed)).toBe("b"); // after the last tab, the first
    evalRaw(ed, "(tab-next)"); expect(current(ed)).toBe("c"); // the tab after the current one
  });

  test(`S-6 ${TS_COMMANDS[9].name}: ${TS_COMMANDS[9].description}`, async () => {
    const none = await open("x");
    evalRaw(none, "(tab-prev)"); expect(current(none)).toBe("test"); // no tab: nothing happens
    fixture!.dispose();
    const ed = await open("x");
    evalRaw(ed, '(tab-new "b")'); evalRaw(ed, '(tab-new "c")'); evalRaw(ed, '(tab-new "d")');
    evalRaw(ed, "(tab-next)"); expect(current(ed)).toBe("b");
    evalRaw(ed, "(tab-prev)"); expect(current(ed)).toBe("d"); // before the first tab, the last
    evalRaw(ed, "(tab-prev)"); expect(current(ed)).toBe("c"); // the tab before the current one
  });

  test(`S-6 ${TS_COMMANDS[10].name}: ${TS_COMMANDS[10].description}`, async () => {
    const none = await open("x");
    expect(evalRaw(none, "(yank-pop)")).toBe(""); // nothing was pasted
    expect(text(none)).toBe("x");
    fixture!.dispose();
    const ed = await open("one\ntwo\nthree\nfour"); // the keys: three lines yanked, the last one pasted
    for (const key of ["y", "y", "j", "y", "y", "j", "y", "y", "p"]) await ed.handleKey(key);
    expect(text(ed)).toBe("one\ntwo\nthree\nthree\nfour");
    expect(evalRaw(ed, "(yank-pop)")).toBe("two\n");
    expect(text(ed)).toBe("one\ntwo\nthree\ntwo\nfour"); // the text pasted last is replaced by the entry before it in the ring
    expect(evalRaw(ed, "(yank-pop)")).toBe("one\n");
    expect(text(ed)).toBe("one\ntwo\nthree\none\nfour");
    expect(evalRaw(ed, "(yank-pop)")).toBe("three\n"); // around the ring: the entry pasted at first
    expect(text(ed)).toBe("one\ntwo\nthree\nthree\nfour");
    evalRaw(ed, "(buffer-set-read-only t)");
    expect(evalRaw(ed, "(yank-pop)")).toMatch(/^ERROR/); // a read-only buffer refuses
    expect(text(ed)).toBe("one\ntwo\nthree\nthree\nfour");
    evalRaw(ed, "(buffer-set-read-only nil)");
    expect(String(evalRaw(ed, "(yank-pop 1)"))).toMatch(/^ERROR/);
  });

  test(`S-6 ${TS_COMMANDS[11].name}: ${TS_COMMANDS[11].description}`, async () => {
    const one = await open("x");
    expect(evalRaw(one, "(window-count)")).toBe(1);
    evalRaw(one, "(delete-other-windows)");
    expect({ windows: evalRaw(one, "(window-count)"), text: text(one) }).toEqual({ windows: 1, text: "x" }); // one window: nothing happens
    fixture!.dispose();
    const ed = await open("x");
    evalRaw(ed, '(split-window "horizontal")');
    expect(evalRaw(ed, "(window-count)")).toBe(2);
    evalRaw(ed, "(delete-other-windows)");
    expect({ windows: evalRaw(ed, "(window-count)"), text: text(ed) }).toEqual({ windows: 1, text: "x" }); // every window but the focused one is closed
    expect(String(evalRaw(ed, "(delete-other-windows 1)"))).toMatch(/^ERROR/);
  });
});

describe("SPEC-429 S-7: the other readers of the table, for each of the twelve", () => {
  test("S-7 documentation, the page, describe-key-data, documentation-get, documentation-search, documentation-by-category, documentation-list; and the page of the mode shows the first sentence beside each key, without asking describe-mode-data (SPEC-445)", async () => {
    const fixture = await createEditorFixture({ initialContent: "" });
    try {
      const ed = fixture.editor;
      for (const { name, key, category, description } of TS_COMMANDS) {
        expect({ name, key, bound: table(ed, true).find((entry) => entry.name === name)?.bindings.includes(key) }).toEqual({ name, key, bound: true });
        expect({ name, documentation: evalRaw(ed, `(documentation '${name})`) }).toEqual({ name, documentation: description });
        expect({ name, page: evalRaw(ed, `(hashmap-get (describe-function-data "${name}") "docstring")`) }).toEqual({ name, page: description });
        const byKey = evalRaw(ed, `(describe-key-data "${key}" "normal")`) as { command: string; docstring: string };
        expect({ name, key, command: byKey?.command }).toEqual({ name, key, command: `(${name})` });
        expect({ name, key, docstring: byKey?.docstring }).toEqual({ name, key, docstring: description });
        expect({ name, get: String(evalRaw(ed, `(documentation-get "${name}")`)).includes(description) }).toEqual({ name, get: true });
        const bySearch = evalRaw(ed, `(documentation-search "${name}")`) as string[][];
        expect({ name, search: bySearch.some(([n]) => n === name) }).toEqual({ name, search: true });
        const byCategory = evalRaw(ed, `(documentation-by-category "${category}")`) as string[][];
        expect({ name, byCategory: byCategory.some(([n]) => n === name) }).toEqual({ name, byCategory: true });
        const listed = evalRaw(ed, "(documentation-list)") as string[][];
        expect({ name, listed: listed.some(([n]) => n === name) }).toEqual({ name, listed: true });
      }
      // The page of the mode (SPEC-445): one row for each key that acts in the buffer, with the name of the
      // command in brackets and the first sentence of its description. The twelve keys all act in this
      // buffer, under the state of the editor. The page asks `documentation` and the primitive of the table
      // of the keys; it does not ask describe-mode-data any more: that primitive is replaced by one that
      // counts its calls, and the page is the same.
      const escaped = (key: string): string => key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const firstSentence = (text: string): string => { const at = text.search(/[.!?]( |$)/); return at < 0 ? text : text.slice(0, at + 1); };
      const lines = (): string[] => String(evalRaw(ed, "(editor/commands/describe/help-mode-text)")).split("\n");
      const page = lines();
      expect(page.length).toBeGreaterThan(20); // the witness: the page has its rows
      for (const { name, key, description } of TS_COMMANDS) {
        const row = new RegExp(`^  ${escaped(key)} +\\[${name}\\] {4}${escaped(firstSentence(description))}$`);
        expect({ name, key, rows: page.filter((l) => row.test(l)).length }).toEqual({ name, key, rows: 1 });
      }
      const interp = ed.getInterpreter() as unknown as { defineBuiltin: (name: string, f: (args: unknown[]) => unknown) => void };
      const counted = (name: string): { calls: () => number } => { let calls = 0; interp.defineBuiltin(name, () => { calls++; return null; }); return { calls: () => calls }; };
      // the page is composed first, then its calls are read (the order of the two matters: a count read
      // before the call is always zero)
      const asked = (name: string): { calls: number; same: boolean } => {
        const counter = counted(name);
        const text = lines().join("\n");
        return { calls: counter.calls(), same: text === page.join("\n") };
      };
      expect(asked("describe-mode-data")).toEqual({ calls: 0, same: true });
      expect(asked("key-table-other-modes")).toEqual({ calls: 1, same: false }); // the witness of the replacement: a primitive the page does ask
    } finally { fixture.dispose(); }
  }, 60_000);
});

describe("SPEC-429 S-8: by the keys", () => {
  let fixture: EditorFixture | undefined;
  afterEach(() => { fixture?.dispose(); fixture = undefined; });
  const open = async (): Promise<Editor> => { fixture = await createEditorFixture({ initialContent: "one" }); return fixture.editor; };

  test("S-8 SPC ; then undo: a row of the prompt of M-x holds [u] and the description of undo", async () => {
    const ed = await open();
    for (const key of [" ", ";"]) await ed.handleKey(key);
    expect(ed.getState().minibufferView?.prompt).toBe("M-x ");
    for (const ch of "undo") await ed.handleKey(ch);
    const description = descriptionOf("undo");
    expect(description.length).toBeGreaterThan(0); // the witness: an empty description is in every row
    const shown = rows(ed).filter((row) => row.includes("undo"));
    expect(shown.filter((row) => row.includes("[u] ")).map((row) => row.includes(description))).toEqual([true]);
  }, 30_000);

  test("S-8 SPC h f, undo, Enter: the *Help* buffer shows the description and does not say that there is no documentation", async () => {
    const ed = await open();
    for (const key of [" ", "h", "f"]) await ed.handleKey(key);
    for (const ch of "undo") await ed.handleKey(ch);
    await ed.handleKey("\r");
    expect(evalRaw(ed, "(buffer-current)")).toBe("*Help*");
    const page = executeTlisp(ed, '(buffer-text)') as { value?: unknown };
    const pageText = String(page.value);
    expect(pageText.includes(descriptionOf("undo"))).toBe(true);
    expect(pageText.includes(NONE)).toBe(false);
  }, 30_000);

  test("the cache of M-x: a function defined again after the prompt was closed shows ITS line in the prompt at the next opening — as the list read again and its page do (before #872 the prompt kept the line of the cache until a module was registered)", async () => {
    const ed = await open();
    /** `SPC ;`, `undo`, the rows of the prompt that name undo, then Escape. */
    const promptOf = async (): Promise<string[]> => {
      for (const key of [" ", ";"]) await ed.handleKey(key);
      for (const ch of "undo") await ed.handleKey(ch);
      const found = rows(ed).filter((row) => row.includes("[u] "));
      await ed.handleKey("\x1b");
      expect(evalRaw(ed, "(editor-mode)")).toBe("normal");
      return found;
    };
    expect((await promptOf()).map((row) => row.includes(descriptionOf("undo")))).toEqual([true]);
    // a function of the user under the name of a command: its own docstring, in the list read again and on its page
    // #839: a function under the name of a command is a command by ITS (interactive), as every defun is
    evalRaw(ed, '(defun undo () "the words of the user for undo" (interactive) nil)');
    expect(evalRaw(ed, '(hashmap-get (car (filter (lambda (d) (string= (hashmap-get d "name") "undo")) (callable-command-details t))) "documentation")')).toBe("the words of the user for undo");
    expect(evalRaw(ed, '(hashmap-get (describe-function-data "undo") "docstring")')).toBe("the words of the user for undo");
    // the cache of M-x is keyed on the names of the session too (#872; before, a function defined again kept the
    // line of the cache until a module was registered): the prompt shows the words of the user at once
    const afterDefinition = (await promptOf()).map((row) => row.includes("the words of the user for undo"));
    expect(afterDefinition).toEqual([true]);
    // a module registered changes nothing shown: the prompt still shows the words of the user (that a module load
    // builds the cache again is proven by the rows "C-2 a module load …" of mx-session-command-872.test.ts)
    evalRaw(ed, "(defmodule zz-429-cache-429 (export zz-429-nothing) (defun zz-429-nothing () nil))");
    expect((await promptOf()).map((row) => row.includes("the words of the user for undo"))).toEqual([true]);
  }, 30_000);
});
