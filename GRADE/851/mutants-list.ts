// mutants-list.ts — the mutants of the piece #851 (the datatable, piece 1: the flat tasks view in the line format, the
// wrap, the keys of the list, the rename from the agenda): ONE change of the piece is taken out at a time, and the files
// of rows that can see it run ALONE against it. A mutant is KILLED when a file of rows is red by its rows (a fail, not a
// timeout alone). Read by mutations.ts (the walk). Untracked.
//
//   T  the rows of the piece       test/unit/markdown-datatable-851.test.ts (the real path included)
//   K  the rows of #826 renamed    test/unit/markdown-datatable-826.test.ts (Enter, g, what is not saved, the first lines)
//
// The module under src: src/tlisp/core/commands/markdown/datatable.tlisp. The scanner of the headings (the rows of
// #826 on the rule of a heading and of a tag) was graded under #826: its mutants are not made again here; the mutants
// here are of what #851 adds (the line format, the wrap, the order, the rows under the keys, the take-over, the mode).
// Check every text: bun GRADE/851/mutations.ts --check

/** The file of the piece under src (the walk refuses a copy that does not hold it). */
export const MODULE = "src/tlisp/core/commands/markdown/datatable.tlisp";
const TL = MODULE;
/** The files of rows of the piece: every mutant runs with EACH of the two, alone. */
export const T = "test/unit/markdown-datatable-851.test.ts";
export const K = "test/unit/markdown-datatable-826.test.ts";
/** Every file of rows: the control runs each ALONE, alone in the shape a mutant is run. */
export const ALL_ROWS = [T, K];
/** The name of the environment variable that limits a trial (control alone, or mutants by id). */
export const ENV_ONLY = "MUT851_ONLY";

interface Mutant { id: string; file: string; from: string; to: string; rows: string[]; what: string }

const of = (id: string, from: string, to: string, what: string, rows: string[] = [T]): Mutant => ({ id, file: TL, from, to, rows, what });

export const MUTANTS: Mutant[] = [
  // ── the line format (C-5) ──────────────────────────────────────────────────────────────────────────────────
  of("R1", `(make-string (max 0 (- cells (string-display-width text))) 32)`, `(make-string (max 0 (- cells (length text))) 32)`, "the bands are padded by the units of their text, not by its cells"),
  of("R2", `(markdown-datatable-pad word markdown-datatable-state-width)`, `(markdown-datatable-pad word (- markdown-datatable-state-width 1))`, "the band of the state is eight cells"),
  of("R3", `(markdown-datatable-pad file markdown-datatable-file-width)`, `(markdown-datatable-pad file (- markdown-datatable-file-width 1))`, "the band of the file is fourteen cells"),
  of("R4", `(markdown-datatable-cut (string-upcase (hashmap-get task "state")) markdown-datatable-state-width)`, `(markdown-datatable-cut (hashmap-get task "state") markdown-datatable-state-width)`, "the state is not a word in capitals"),
  of("R5", `                                  (- markdown-datatable-file-width 1))`, `                                  markdown-datatable-file-width)`, "a file cut to the band keeps no cell for its colon"),
  of("R6", `          ":"))`, `          ""))`, "the band of the file has no colon"),
  of("R7", `(concat ":" (string-join ":" tags) ":")`, `(string-join ":" tags)`, "the tags stand without their colons"),
  of("R8", `(room (- width markdown-datatable-right markdown-datatable-title-column tag-cells`, `(room (- width markdown-datatable-title-column tag-cells)`, "no cells are kept free at the right: the tags end on the last column"),
  of("R9", `                 (if (> (length tags) 0) 1 0)))`, `                 0))`, "no blank is kept between the title and its tags"),
  of("R10", `(concat (markdown-datatable-pad (car lines) (+ room 1)) tag-text)`, `(concat (car lines) tag-text)`, "the tags follow the title: they are not flush right"),
  of("R11", `(mapcar (lambda (line) (concat indent line)) (cdr lines))))`, `(mapcar (lambda (line) line) (cdr lines))))`, "the lines of a wrap are not indented under the title column"),
  of("R12", `(if (>= room 1)`, `(if t)`, "with no cell of room the title is still put before the tags"),
  of("R13", `(if (<= (+ (string-display-width current) 1 (string-display-width piece)) cells)`, `(if (< (+ (string-display-width current) 1 (string-display-width piece)) cells)`, "a line that fits its room exactly is broken"),
  of("R14", `                    (<= (+ used (string-display-width (string-char-at text i))) cells))`, `                    (<= (+ i 1) cells))`, "the cut counts characters, not cells: a character two cells wide passes the band"),
  of("R15", `(string-replace (hashmap-get task "text") (make-string 1 9) " ")`, `(hashmap-get task "text")`, "a tab in a title is not drawn as a space"),
  // ── the ellipsis (C-7) ─────────────────────────────────────────────────────────────────────────────────────
  of("E1", `(concat (markdown-datatable-cut title (- room 1)) "…"))`, `(concat (markdown-datatable-cut title room) "…"))`, "the ellipsis is added after a title cut to the whole room: the line passes it by one"),
  of("E2", `(defvar markdown-datatable-ellipsis nil`, `(defvar markdown-datatable-ellipsis t`, "the ellipsis is on by default"),
  of("E3", `(setq markdown-datatable-ellipsis (null markdown-datatable-ellipsis))`, `(setq markdown-datatable-ellipsis t)`, "the toggle never turns the ellipsis off"),
  of("E4", `    (markdown-datatable-render t)
    t))`, `    t))`, "the toggle does not draw the view again"),
  // ── the order of the view (C-4) ───────────────────────────────────────────────────────────────────────────
  of("O1", `(or (< rank-a rank-b)`, `(or (> rank-a rank-b)`, "the states stand in the reverse order"),
  of("O2", `(or (string< file-a file-b)`, `(or (string> file-a file-b)`, "the files stand in the reverse order"),
  of("O3", `(< (hashmap-get a "line") (hashmap-get b "line")`, `(< (hashmap-get b "line") (hashmap-get a "line")`, "the lines of a file stand in the reverse order"),
  of("O4", `(hashmap-set task "rank" (markdown-datatable-place (hashmap-get task "state") states 0))`, `(hashmap-set task "rank" 0)`, "no order by state: the rows keep the order of the scan"),
  of("O5", `(if (string= (car states) state)`, `(if nil)`, "the place of a state in the list is never found"),
  of("O6", `  markdown-datatable-state-tags)`, `  (list "todo" "next" "doing" "completed" "cancelled"))`, "the reader of the states answers the default list: the list of the user is ignored"),
  of("O7", `(and (markdown-datatable-strings-p tags) (markdown-datatable-tag-names-p tags) (markdown-datatable-once-p tags))`, `(and (markdown-datatable-strings-p tags) (markdown-datatable-tag-names-p tags))`, "the setter takes a name twice"),
  of("O8", `(null (string-match "^[A-Za-z0-9_-]+$" (nth i tags)))`, `nil`, "the setter takes any name for a tag"),
  // ── the lines over the rows and the rows (C-4, C-8) ───────────────────────────────────────────────────────
  of("L1", `(concat "Datatable: " (string-join ", " (reverse folders)))`, `(concat "Datatable: " (string-join ", " folders))`, "the title names the folders in the reverse order"),
  of("L2", `    (if (> (length unsaved) 0)`, `    (if nil)`, "the line of what is not saved is never written", [T, K]),
  of("L3", `(lines (append (reverse over) (car task-lines)))`, `(lines (append over (car task-lines)))`, "the blank line stands before the title of the view"),
  of("L4", `    (if (= (length tasks) 0)`, `    (if nil)`, "the line that says there is no task is never written"),
  of("L5", `(while (<= line (car (cdr (nth i rows))))`, `(while (= line (car (nth i rows)))`, "only the first line of a row is mapped: a line of a wrap is no task"),
  // ── the buffer and the build (C-10, C-13, C-17) ───────────────────────────────────────────────────────────
  of("B1", `    (minor-mode-set "line-numbers" nil)`, `    (minor-mode-set "line-numbers" t)`, "the view shows the numbers of its lines"),
  of("B2", `    (setq markdown-datatable-width (window-text-width))`, `    (setq markdown-datatable-width 80)`, "the view is always drawn for eighty columns"),
  of("B3", `    (major-mode-set "datatable")`, `    (major-mode-set "fundamental")`, "the buffer is not put in the mode datatable"),
  of("B4", `      (buffer-set-read-only t)`, `      (buffer-set-read-only nil)`, "the view can be edited"),
  of("B5", `      (set-buffer-modified-p false)
`, ``, "the buffer of the view is left modified"),
  of("B6", `      (setq markdown-datatable-return-buffer (buffer-current))
`, ``, "the buffer the user came from is not kept: q does not show it again"),
  of("B7", `(editor/commands/markdown/tags/markdown-tag-face-of (hashmap-get task "state")))`, `"help-key"))`, "every state word has the face of todo: the list of the faces is not read"),
  of("B8", `                "help-note"))))`, `                "help-key"))))`, "the band of the file is not grey"),
  // B9 (`buffer-face-clear` removed from the render) is GONE from the list, measured 2026-12-23 (w3: it survived with
  // the row "a view built again has the faces of its lines alone" green): the erase of a build drops every range by
  // itself — src/core/buffer-faces.ts moveFaces drops a range whose whole text the edit replaced, and the erase of
  // clear-buffer covers the whole buffer — so `buffer-face-clear` before a full erase adds nothing any row can see.
  // The guarantee "a build leaves the faces of its rows alone" is pinned by that row against the erase, not by the
  // primitive before it.
  of("B10", `(let ((kept (markdown-datatable-row-of-task task 0)))`, `(let ((kept nil))`, "g does not keep the cursor on its task", [T, K]),
  // ── the file of a task and the other window (C-13) ─────────────────────────────────────────────────────────
  of("J1", `(jump-to-line (+ (hashmap-get task "line") 1))`, `(jump-to-line (hashmap-get task "line"))`, "Enter opens the file one line above the heading", [T, K]),
  of("J2", `    (if (> (length holding) 0)
      (buffer-switch (car (car holding)))`, `    (if nil
      (buffer-switch (car (car holding)))`, "a file open under another spelling gets a second buffer", [T, K]),
  of("J3", `      (split-window-right)
        ;; the window of the list is narrower now: its rows are drawn again for it, while the view is the buffer current
        (markdown-datatable-render t))`, `      t)`, "Tab does not split the window"),
  of("J4", `            (markdown-datatable-window-at from)
`, ``, "the space bar leaves the cursor in the other window"),
  // ── the rows under the keys (C-8, C-12, C-14) ──────────────────────────────────────────────────────────────
  of("K1", `      ((< (cursor-line) (markdown-datatable-top-line)) (markdown-datatable-goto-row 0))`, `      (nil)`, "j over the rows does nothing"),
  of("K2", `        (if (> line (car row))`, `        (if nil)`, "k from a line of a wrap goes to the task before, not to the first line of the task"),
  of("K3", `        ((> line (markdown-datatable-top-line))
          (markdown-datatable-goto-row (- (length markdown-datatable-rows) 1)))`, `        (nil)`, "k after the last row does nothing"),
  of("K4", `  (editor/commands/vim-counts/vim-count-reset)
  t)`, `  t)`, "the count a digit fed is not dropped by the keys of the view"),
  of("K5", `        (or (markdown-datatable-row-from line 0)`, `        (markdown-datatable-row-from line 0)`, "after a half page the cursor does not fall back to the nearest task"),
  of("K6", `(viewport-left-set (min (markdown-datatable-room)`, `(viewport-left-set (max 0`, "C-f passes the last column of the widest row"),
  of("K7", `(max 0 (- (markdown-datatable-widest-line) (window-text-width)))`, `(max 0 (- (markdown-datatable-widest-line) 0))`, "the room to the right is the whole width of the widest row"),
  of("K8", `      (let ((line (car (nth i markdown-datatable-rows))))`, `      (let ((line 0))`, "the lines over the rows are counted for the widest row"),
  of("K9", `    (viewport-left-set 0)
    (cursor-move (cursor-line) 0)`, `    (viewport-left-set 0)`, "H does not put the cursor back on its column"),
  // ── the keys and the take-over (C-10, C-11, C-12, C-15) ────────────────────────────────────────────────────
  of("T1", `(not (member key (markdown-datatable-own-keys)))`, `t`, "the take-over binds the keys of the view too: none of them acts"),
  of("T2", `(not (member key markdown-datatable-handlers-keys))`, `t`, "the take-over binds C-g and Escape, the keys of the handler"),
  of("T3", `        (markdown-datatable-take-over kmap)
`, ``, "no take-over: the keys of the normal state fire inside the view"),
  of("T4", `(markdown-datatable-pad (nth 0 key) 13)`, `(markdown-datatable-pad (nth 0 key) 12)`, "the page of the help writes its keys in twelve cells"),
  of("T5", `        (list "C-l" "the row under the cursor in the middle of the window" "markdown-datatable-recentre")
`, ``, "the table of the keys has no line for C-l: the help lacks it"),
  of("T6", `  (interactive)
  (markdown-datatable))`, `  (interactive)
  (message "gone"))`, "the alias markdown-agenda no longer opens the view"),
  of("T7", `    (viewport-left-set 0)
    (cursor-move (cursor-line) 0)`, `    (viewport-left-set 1)`, "H shows the second column, not the first"),
];
