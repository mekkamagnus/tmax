import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { captureFrame } from "../../src/render/capture-frame.ts";
import { getCursorScreenOffset } from "../../src/frontend/render/buffer-lines.ts";
import { Either } from "../../src/utils/task-either.ts";
import type { Editor } from "../../src/editor/editor.ts";

/**
 * #807, piece 1 — the popup AT A POINT OF A BUFFER: the display primitive and the rule of its keys, in an
 * editor of the process, and what the capture paints of it.
 *
 * Before the piece nothing drew a popup over a buffer: T-Lisp had no primitive to show one, a popup could
 * not be tied to a line and a column of the buffer, and the one overlay that existed (which-key) was a box of
 * the whole width at the bottom of the buffer area.
 *
 * `popup-at-point-show` hands the popup its rows (a text and an annotation apart), the row that is selected,
 * the keys that are its own and an optional last row of its own; WHERE it goes is worked out by the frontends
 * at every frame. The capture (`captureFrame`, the string twin of the terminal client) is read here with its
 * colour codes taken off: the place of the popup is read from the cells of its rows, never from the code.
 */

const strip = (row: string): string => row.replace(/\x1b\[[0-9;]*m/g, "");
const WIDTH = 60, HEIGHT = 12;
/** The rows of a capture of WIDTH by HEIGHT, without their colour codes; the last is the status line. */
const capture = (editor: Editor, width: number = WIDTH, height: number = HEIGHT): string[] =>
  captureFrame(editor.getState(), width, height).map(strip);

/** The popup in a capture: the rows (of the whole capture) on which its bar stands between the columns FROM
 *  and TO, the column of that bar on the first of them, and what each of its rows holds from its bar. The
 *  gutter ends with its own bar (` 1 │`) and the divider of two panes is one too: by default the popup is
 *  looked for right of the gutter of a single pane. */
function popupIn(rows: string[], between: { from?: number; to?: number } = {}): { rows: number[]; col: number; texts: string[] } {
  const from = between.from ?? (rows[0] ?? "").indexOf("│") + 1;
  const to = between.to ?? Infinity;
  const found: { rows: number[]; col: number; texts: string[] } = { rows: [], col: -1, texts: [] };
  rows.slice(0, -1).forEach((row, index) => {
    const at = row.indexOf("│", from);
    if (at < 0 || at >= to) return;
    if (found.rows.length === 0) found.col = at;
    found.rows.push(index);
    found.texts.push(row.slice(at).trimEnd());
  });
  return found;
}

/** A T-Lisp string literal. */
const q = (text: string): string => JSON.stringify(text);
/** A buffer of four lines whose lines are `line <n>`: the column 4 is right after `line`. */
const FOUR = "line zero\nline one\nline two\nline three\n";
/** The call of the primitive; LINE, COLUMN and CURRENT may be given as any T-Lisp value, for the rows of a wrong shape. */
const SHOW = (line: number | string, column: number | string, rows: string, current: number | string, keys: string, count?: string): string =>
  `(popup-at-point-show ${line} ${column} ${rows} ${current} ${keys}${count === undefined ? "" : ` ${q(count)}`})`;
const NO_KEYS = "(list)";
/** Two keys of a popup, C-n and Tab, each with the form that says its name on the status line. */
const OWN = `(list (list "C-n" ${q('(editor-set-status "OWN C-n")')}) (list "Tab" ${q('(editor-set-status "OWN Tab")')}))`;

describe("#807 — the popup at a point: the primitive", () => {
  let fixture: EditorFixture;
  let editor: Editor;

  beforeEach(async () => {
    fixture = await createEditorFixture({ initialContent: FOUR });
    editor = fixture.editor;
  });
  afterEach(async () => {
    await fixture?.dispose();
  });

  test("show: the popup is tied to the line and the column given, holds its rows (a text and an annotation apart), the row selected and its keys; it answers its number of rows", async () => {
    const shown = executeTlisp(editor, SHOW(2, 4, '(list "alpha" (list "beta" "the second"))', 1, OWN));
    expect(shown.value).toBe(2);
    expect(editor.getState().atPointPopup).toEqual({
      buffer: "test",
      line: 2, column: 4,
      rows: [{ text: "alpha" }, { text: "beta", annotation: "the second" }],
      current: 1,
      keys: [["C-n", "(editor-set-status \"OWN C-n\")"], ["Tab", "(editor-set-status \"OWN Tab\")"]],
    });
  });

  test("a count given is kept apart from the rows: it is not a row and the row selected is a row of ROWS", () => {
    executeTlisp(editor, SHOW(2, 4, '(list "alpha" "beta")', 1, NO_KEYS, "11 of 141"));
    expect(editor.getState().atPointPopup).toMatchObject({ rows: [{ text: "alpha" }, { text: "beta" }], current: 1, count: "11 of 141", keys: [] });
  });

  test("a count is one row too: it keeps its first line alone, and a count whose first line is empty is no count", () => {
    executeTlisp(editor, SHOW(3, 4, '(list "alpha")', 0, NO_KEYS, "2 of\n9"));
    expect(editor.getState().atPointPopup?.count).toBe("2 of");
    executeTlisp(editor, SHOW(3, 4, '(list "alpha")', 0, NO_KEYS, "\n"));
    expect(editor.getState().atPointPopup?.count).toBeUndefined();
  });

  test("a text that holds several lines keeps its first line alone (a row of the popup is one row of the terminal)", () => {
    executeTlisp(editor, `(popup-at-point-show 2 4 (list (list ${q("a\nb")} ${q("one\ntwo")}) ${q("c\n")}) 0 (list))`);
    expect(editor.getState().atPointPopup?.rows).toEqual([{ text: "a", annotation: "one" }, { text: "c" }]);
  });

  test("hide closes it; hide with no popup open is not an error", () => {
    executeTlisp(editor, SHOW(2, 4, '(list "alpha")', 0, NO_KEYS));
    executeTlisp(editor, "(popup-at-point-hide)");
    expect(editor.getState().atPointPopup ?? null).toBeNull();
    executeTlisp(editor, "(popup-at-point-hide)");
    expect(editor.getState().atPointPopup ?? null).toBeNull();
  });

  test("an argument of another shape is the error of the primitive, and the popup that stood stands", () => {
    executeTlisp(editor, SHOW(2, 4, '(list "alpha" "beta")', 1, OWN));
    const before = editor.getState().atPointPopup;
    const wrong: [string, string][] = [
      ["a line that is no number", SHOW('"2"', 4, '(list "alpha")', 0, NO_KEYS)],
      ["a column that is no number", SHOW(2, '"4"', '(list "alpha")', 0, NO_KEYS)],
      ["no rows", "(popup-at-point-show 2 4)"],
      ["rows that are no list", SHOW(2, 4, '"alpha"', 0, NO_KEYS)],
      ["no row", SHOW(2, 4, "(list)", 0, NO_KEYS)],
      ["a row that is no string and no pair", SHOW(2, 4, "(list 5)", 0, NO_KEYS)],
      ["a text that is no string", SHOW(2, 4, "(list (list 5 \"x\"))", 0, NO_KEYS)],
      ["an annotation that is no string", SHOW(2, 4, "(list (list \"a\" 5))", 0, NO_KEYS)],
      ["a row selected past its rows", SHOW(2, 4, '(list "alpha" "beta")', 2, NO_KEYS)],
      ["a row selected under zero", SHOW(2, 4, '(list "alpha")', -1, NO_KEYS)],
      ["a row selected that is no number", SHOW(2, 4, '(list "alpha")', '"0"', NO_KEYS)],
      ["keys that are no list", SHOW(2, 4, '(list "alpha")', 0, '"C-n"')],
      ["a key with one element", SHOW(2, 4, '(list "alpha")', 0, '(list (list "C-n"))')],
      ["a key with three elements", SHOW(2, 4, '(list "alpha")', 0, '(list (list "C-n" "(x)" "y"))')],
      ["a key whose form is no string", SHOW(2, 4, '(list "alpha")', 0, "(list (list \"C-n\" 5))")],
      ["a key that is no string", SHOW(2, 4, '(list "alpha")', 0, "(list (list 5 \"(x)\"))")],
      ["a key that is no list", SHOW(2, 4, '(list "alpha")', 0, "(list nil)")],
      ["a key that is a number", SHOW(2, 4, '(list "alpha")', 0, "(list 5)")],
      ["a count that is no string", "(popup-at-point-show 2 4 (list \"alpha\") 0 (list) 5)"],
      ["a line under zero", SHOW(-1, 4, '(list "alpha")', 0, NO_KEYS)],
      ["a column under zero", SHOW(2, -4, '(list "alpha")', 0, NO_KEYS)],
      ["a line that is not a whole number", SHOW(1.5, 4, '(list "alpha")', 0, NO_KEYS)],
      ["a column that is not a whole number", SHOW(2, 4.5, '(list "alpha")', 0, NO_KEYS)],
      ["an argument past the count", "(popup-at-point-show 2 4 (list \"alpha\") 0 (list) \"5 of 9\" \"more\")"],
    ];
    for (const [what, form] of wrong) {
      const result = editor.getInterpreter().execute(form);
      // the error is the error of the primitive: its message names it (never a failure of the code behind it)
      expect([what, Either.isLeft(result), Either.isLeft(result) ? String((result.left as { message?: string }).message).startsWith("popup-at-point-show") : false]).toEqual([what, true, true]);
      expect([what, editor.getState().atPointPopup]).toEqual([what, before]);
    }
  });
});

describe("#807 — the popup at a point: the rule of its keys", () => {
  let fixture: EditorFixture;
  let editor: Editor;

  beforeEach(async () => {
    fixture = await createEditorFixture({ initialContent: FOUR });
    editor = fixture.editor;
  });
  afterEach(async () => {
    await fixture?.dispose();
  });

  test("a key the popup names runs the form it holds for that key, the popup stays open and the key does nothing else", async () => {
    executeTlisp(editor, "(cursor-move 2 1)");
    executeTlisp(editor, SHOW(1, 4, '(list "alpha" "beta")', 0, OWN));
    const before = editor.getState().atPointPopup;
    await editor.handleKey("C-n");
    expect(editor.getState().statusMessage).toBe("OWN C-n");
    expect(editor.getState().atPointPopup).toEqual(before);
    // C-n in the normal state moves the cursor down a line: it did not
    expect(editor.getState().cursorPosition).toEqual({ line: 2, column: 1 });
    expect(executeTlisp(editor, "(buffer-text)").value).toBe(FOUR);
  });

  test("the key is read under the name the editor gives it: the byte of Tab and the byte of C-n are the keys Tab and C-n", async () => {
    executeTlisp(editor, SHOW(1, 4, '(list "alpha" "beta")', 0, OWN));
    await editor.handleKey(String.fromCharCode(14));
    expect(editor.getState().statusMessage).toBe("OWN C-n");
    await editor.handleKey("\t");
    expect(editor.getState().statusMessage).toBe("OWN Tab");
  });

  test("in the insert state Tab, which the handler of that state takes, is the popup's when the popup names it: no tab goes into the buffer", async () => {
    executeTlisp(editor, '(progn (cursor-move 1 1) (editor-set-mode "insert"))');
    executeTlisp(editor, SHOW(1, 4, '(list "alpha" "beta")', 0, OWN));
    await editor.handleKey("\t");
    expect(editor.getState().statusMessage).toBe("OWN Tab");
    expect(executeTlisp(editor, "(buffer-text)").value).toBe(FOUR);
    expect(editor.getState().mode).toBe("insert");
    expect(editor.getState().atPointPopup?.rows.map((row) => row.text)).toEqual(["alpha", "beta"]);
    // the popup closed, the same key is what it was: a tab in the buffer
    await editor.handleKey("x");
    await editor.handleKey("\t");
    expect(executeTlisp(editor, "(buffer-text)").value).toBe("line zero\nlx\tine one\nline two\nline three\n");
  });

  test("any OTHER key closes the popup before it runs, and then runs as it would have run", async () => {
    executeTlisp(editor, '(progn (cursor-move 1 1) (editor-set-mode "insert"))');
    executeTlisp(editor, SHOW(1, 1, '(list "alpha")', 0, OWN));
    await editor.handleKey("x");
    expect(editor.getState().atPointPopup ?? null).toBeNull();
    expect(executeTlisp(editor, "(buffer-text)").value).toBe("line zero\nlxine one\nline two\nline three\n");
    expect(editor.getState().statusMessage).not.toBe("OWN C-n");
  });

  test("a key that is not the popup's and that the state does not bind closes it too; Escape in the insert state closes it and leaves the state", async () => {
    executeTlisp(editor, '(editor-set-mode "insert")');
    executeTlisp(editor, SHOW(1, 1, '(list "alpha")', 0, OWN));
    await editor.handleKey("C-p");
    expect(editor.getState().atPointPopup ?? null).toBeNull();
    executeTlisp(editor, SHOW(1, 1, '(list "alpha")', 0, OWN));
    await editor.handleKey("Escape");
    expect(editor.getState().atPointPopup ?? null).toBeNull();
    expect(editor.getState().mode).toBe("normal");
  });

  test("the command of the key that closed a popup may open one again: what the model holds after the key is the popup of THAT command", async () => {
    executeTlisp(editor, '(editor-set-mode "insert")');
    executeTlisp(editor, SHOW(1, 1, '(list "the old one")', 0, NO_KEYS));
    // C-p is bound to nothing in the insert state: a key of a command, never a character of the text
    executeTlisp(editor, `(key-bind "C-p" "${SHOW(3, 2, '(list "the new one")', 0, NO_KEYS).replace(/"/g, '\\"')}" "insert")`);
    await editor.handleKey("C-p");
    expect(editor.getState().atPointPopup).toMatchObject({ line: 3, column: 2, rows: [{ text: "the new one" }] });
  });

  test("a form of the popup may close it, and a form that fails says its error and leaves the popup as it was", async () => {
    executeTlisp(editor, SHOW(1, 1, '(list "alpha")', 0, '(list (list "C-p" "(error \\"it failed\\")") (list "Escape" "(popup-at-point-hide)"))'));
    await editor.handleKey("C-p");
    expect(String(editor.getState().statusMessage)).toContain("it failed");
    expect(editor.getState().atPointPopup?.rows.map((row) => row.text)).toEqual(["alpha"]);
    await editor.handleKey("Escape");
    expect(editor.getState().atPointPopup ?? null).toBeNull();
  });

  test("a popup that is not drawn is no popup to the keys: its line left the window, or another buffer is shown, and a key it names runs as any other key", async () => {
    // a buffer of sixty lines
    await fixture.dispose();
    fixture = await createEditorFixture({ initialContent: Array.from({ length: 60 }, (_, i) => `line ${i + 1}`).join("\n") });
    editor = fixture.editor;
    executeTlisp(editor, '(editor-set-status "")');
    executeTlisp(editor, SHOW(1, 4, '(list "alpha")', 0, OWN));
    // the line 1 leaves the window by a command (the cursor with it: the renderer keeps the line of the cursor in view)
    executeTlisp(editor, "(progn (cursor-move 40 0) (viewport-top-set 10))");
    await editor.handleKey("C-n");
    // C-n in the normal state moves the cursor down a line, as it would have without a popup; nothing is said
    expect([editor.getState().cursorPosition.line, editor.getState().statusMessage, editor.getState().atPointPopup ?? null]).toEqual([41, "", null]);
    // another buffer is shown by a command
    executeTlisp(editor, '(progn (buffer-create "other") (switch-to-buffer "test") (cursor-move 1 0) (popup-at-point-show 1 4 (list "alpha") 0 (list (list "Tab" "(editor-set-status \\"OWN Tab\\")"))) (switch-to-buffer "other"))');
    expect(editor.getState().atPointPopup?.rows[0]?.text).toBe("alpha");
    await editor.handleKey("Tab");
    // Tab is bound to nothing in the normal state: it says so, as it would have without a popup
    expect([String(editor.getState().statusMessage), editor.getState().atPointPopup ?? null]).toEqual([expect.stringContaining("Unbound key"), null]);
  });
});

describe("#807 — the popup at a point: what the capture paints", () => {
  let fixture: EditorFixture;
  let editor: Editor;

  beforeEach(async () => {
    fixture = await createEditorFixture({ initialContent: FOUR });
    editor = fixture.editor;
    // the message of the start of the editor is drawn on the last row of the buffer, as any message is: none here
    executeTlisp(editor, '(editor-set-status "")');
  });
  afterEach(async () => {
    await fixture?.dispose();
  });

  test("under the line of its point: its bar and a blank stand left of the point, so its text begins under the column of the point; the line of the point is not covered", () => {
    const without = capture(editor);
    executeTlisp(editor, SHOW(1, 4, '(list "one" (list "two" "the second"))', 0, NO_KEYS));
    const with_ = capture(editor);
    const popup = popupIn(with_);
    // the gutter ` 1 │` is four cells, the column 4 of the buffer is the cell 8: the bar at 6, the text at 8
    expect(popup).toEqual({ rows: [2, 3], col: 6, texts: ["│ one", "│ two  the second"] });
    // every row but the two of the popup is the frame without the popup
    expect(with_.filter((_, index) => !popup.rows.includes(index))).toEqual(without.filter((_, index) => !popup.rows.includes(index)));
  });

  test("the row selected has the bar of the accent and a bright text; the others the bar of blue and the text of a row", () => {
    executeTlisp(editor, SHOW(1, 4, '(list "one" "two")', 1, NO_KEYS));
    const rows = captureFrame(editor.getState(), WIDTH, HEIGHT);
    const accent = "38;2;240;136;62", blue = "38;2;88;166;255", bright = "38;2;255;255;255", text = "38;2;199;209;217";
    expect(rows[2]!.includes(blue)).toBe(true);
    expect([rows[2]!.includes(accent), rows[2]!.includes(bright)]).toEqual([false, false]);
    expect([rows[3]!.includes(accent), rows[3]!.includes(bright)]).toEqual([true, true]);
    expect([rows[3]!.includes(blue), rows[3]!.includes(text)]).toEqual([false, false]);
  });

  test("over the line of its point when no row is free under it: its last row is right above the line, and the line is not covered", () => {
    // the buffer area has 11 rows (0 to 10): the line 10 is the last of them; the popup takes the rows 7, 8 and 9
    const without = capture(editor);
    executeTlisp(editor, SHOW(10, 4, '(list "one" "two" "three")', 0, NO_KEYS));
    const with_ = capture(editor);
    expect(popupIn(with_)).toEqual({ rows: [7, 8, 9], col: 6, texts: ["│ one", "│ two", "│ three"] });
    // every row but the three of the popup, and the left of those three, is the frame without the popup
    const others = (rows: string[]): string[] => rows.filter((row, index) => ![7, 8, 9].includes(index));
    expect(others(with_)).toEqual(others(without));
    expect([7, 8, 9].map((index) => with_[index]!.slice(0, 6))).toEqual([7, 8, 9].map((index) => without[index]!.slice(0, 6)));
  });

  test("with one row too few under the line the popup goes over it whole; with room under it, it stays under", () => {
    executeTlisp(editor, SHOW(9, 4, '(list "one" "two" "three")', 0, NO_KEYS));
    // the rows 10 is the only one under the line 9: two rows too few
    expect(popupIn(capture(editor)).rows).toEqual([6, 7, 8]);
    // the line 7 has the three rows 8, 9 and 10 under it
    executeTlisp(editor, SHOW(7, 4, '(list "one" "two" "three")', 0, NO_KEYS));
    expect(popupIn(capture(editor)).rows).toEqual([8, 9, 10]);
  });

  test("nothing is drawn when the line of its point is not in the window", () => {
    const without = capture(editor);
    executeTlisp(editor, SHOW(40, 4, '(list "one" "two")', 0, NO_KEYS));
    expect(capture(editor)).toEqual(without);
    expect(editor.getState().atPointPopup?.line).toBe(40);
  });

  test("nothing is drawn over a buffer that is not the one the popup was opened in", () => {
    executeTlisp(editor, SHOW(1, 4, '(list "one" "two")', 0, NO_KEYS));
    expect(popupIn(capture(editor)).rows).toEqual([2, 3]);
    executeTlisp(editor, '(progn (buffer-create "other") (switch-to-buffer "other"))');
    expect(popupIn(capture(editor)).rows).toEqual([]);
    // and the popup is there again over its own buffer
    executeTlisp(editor, '(switch-to-buffer "test")');
    expect(popupIn(capture(editor)).rows).toEqual([2, 3]);
  });

  test("the annotation is cut at the right edge of the pane, the text and the bar keep their place", () => {
    // 30 columns; the point is the cell 8, so 24 cells are left from the bar: the bar and its blank take 2, the text 3 and the gap 2: 17 stay for the annotation of 18
    executeTlisp(editor, SHOW(1, 4, '(list (list "abc" "documentation here"))', 0, NO_KEYS));
    const popup = popupIn(capture(editor, 30));
    expect(popup).toEqual({ rows: [2], col: 6, texts: ["│ abc  documentation her"] });
    expect(capture(editor, 30)[2]!.length).toBe(30);
  });

  test("the whole popup is moved left when even its text does not fit right of the point; its last cell is the last cell of the pane", () => {
    // 30 columns; the point is the cell 26; a box of 10 cells cannot stand right of it: its bar goes to the column 20
    executeTlisp(editor, SHOW(1, 22, '(list "abcdefgh")', 0, NO_KEYS));
    const rows = capture(editor, 30);
    expect(popupIn(rows)).toEqual({ rows: [2], col: 20, texts: ["│ abcdefgh"] });
    expect(rows[2]!.length).toBe(30);
  });

  test("a popup wider than its pane takes the whole width of the pane and each of its rows is cut; the bar stays the first cell", () => {
    executeTlisp(editor, SHOW(1, 4, `(list "${"x".repeat(40)}" (list "${"y".repeat(40)}" "${"z".repeat(40)}"))`, 0, NO_KEYS));
    const rows = capture(editor, 30);
    // the popup takes its two rows from their first cell: the gutter itself is under it
    expect([rows[2], rows[3]]).toEqual([`│ ${"x".repeat(28)}`, `│ ${"y".repeat(28)}`]);
    // the annotation is not in them: the text alone fills the pane
    expect(rows[2]!.includes("z")).toBe(false);
  });

  test("the count is the last row of the popup, at its right edge, in the colour of an annotation; it is never the row selected", () => {
    // the point is on the last line of the buffer: the rows under it are empty
    executeTlisp(editor, SHOW(3, 4, '(list "one" "two")', 1, NO_KEYS, "11 of 141"));
    const rows = captureFrame(editor.getState(), WIDTH, HEIGHT);
    const popup = popupIn(rows.map(strip));
    // the popup is as wide as its count needs: the bar, a blank and the nine cells of the count
    expect(popup).toEqual({ rows: [4, 5, 6], col: 6, texts: ["│ one", "│ two", "│ 11 of 141"] });
    // the row of the count: no accent (a row not selected), the gray of an annotation
    const annotation = "38;2;139;148;158", accent = "38;2;240;136;62";
    expect([rows[6]!.includes(annotation), rows[6]!.includes(accent), rows[5]!.includes(accent), rows[4]!.includes(accent)]).toEqual([true, false, true, false]);
    // a count narrower than the box stands at the RIGHT edge of the popup: the box is 20 cells (a text of 18), the count 6
    executeTlisp(editor, SHOW(3, 4, '(list "one-two-three-four" "two")', 0, NO_KEYS, "2 of 9"));
    const narrow = captureFrame(editor.getState(), WIDTH, HEIGHT).map(strip);
    // the point is on the row 3: the popup takes the rows 4, 5 and 6
    expect(narrow.slice(4, 7).map((row) => row.slice(6, 26))).toEqual([`│ one-two-three-four`, `│ two               `, `│ ${" ".repeat(12)}2 of 9`]);
    // an empty count is no count: the popup holds none and has its rows alone
    executeTlisp(editor, SHOW(3, 4, '(list "one" "two")', 1, NO_KEYS, ""));
    expect(editor.getState().atPointPopup?.count).toBeUndefined();
    expect(popupIn(capture(editor))).toEqual({ rows: [4, 5], col: 6, texts: ["│ one", "│ two"] });
  });

  test("in two panes side by side the popup stays in the pane of its point: nothing of it covers the divider or the pane beside it", () => {
    executeTlisp(editor, "(split-window-right)");
    const without = capture(editor, 100, 12);
    // the divider is the column 49 and the second pane begins at the column 50 (computeLayout: 100 = 49 + 1 + 50)
    expect(without.slice(0, -1).every((row) => row[49] === "│")).toBe(true);
    // the pane beside and the divider, on the rows of the popup, for a popup of one text and one row with an annotation
    const besideIsIntact = (shown: string[], rows: number[]): void => {
      for (const index of rows) {
        // right of the divider: the pane beside, exactly as it was
        expect(shown[index]!.slice(49)).toEqual(without[index]!.slice(49));
        // the divider itself
        expect(shown[index]![49]).toBe("│");
        expect(shown[index]!.length).toBe(100);
      }
    };
    // what the LEFT pane holds on a row, from the popup's bar to the divider (the row of the buffer behind it
    // is right of the popup when the popup ends before the divider)
    const leftPane = (shown: string[], index: number): string => {
      const found = popupIn([shown[index]!, "x"], { to: 49 });
      return shown[index]!.slice(found.col, 49).trimEnd();
    };
    // a text of 20 cells right of its point: its bar at the column 6, the text under the point
    executeTlisp(editor, SHOW(1, 4, `(list "${"x".repeat(20)}")`, 0, NO_KEYS));
    let shown = capture(editor, 100, 12);
    expect(popupIn(shown, { to: 49 })).toMatchObject({ rows: [2], col: 6 });
    expect(leftPane(shown, 2)).toBe(`│ ${"x".repeat(20)}`);
    besideIsIntact(shown, [2]);
    // the popup ends at the column 28: what the pane has right of it is the row of the buffer, as it was
    expect(shown[2]!.slice(28, 49)).toBe(without[2]!.slice(28, 49));
    // the annotation is cut to what the pane has left: 43 cells right of the bar, less the bar, the text of 30 and the gap: 9
    executeTlisp(editor, SHOW(1, 4, `(list (list "${"y".repeat(30)}" "${"z".repeat(30)}"))`, 0, NO_KEYS));
    shown = capture(editor, 100, 12);
    expect(popupIn(shown, { to: 49 })).toMatchObject({ rows: [2], col: 6 });
    expect(leftPane(shown, 2)).toBe(`│ ${"y".repeat(30)}  ${"z".repeat(9)}`);
    besideIsIntact(shown, [2]);
    // a text of 60 cells is wider than the pane: the whole pane is its, from its first cell to the divider
    executeTlisp(editor, SHOW(1, 4, `(list "${"x".repeat(60)}")`, 0, NO_KEYS));
    shown = capture(editor, 100, 12);
    expect(popupIn([shown[2]!, "x"], { from: 0, to: 49 })).toMatchObject({ rows: [0], col: 0 });
    expect(shown[2]!.slice(0, 49)).toBe(`│ ${"x".repeat(47)}`);
    besideIsIntact(shown, [2]);
  });

  test("in the pane that is focused when it is the second one: the popup begins in THAT pane, at its own column", () => {
    executeTlisp(editor, "(progn (split-window-right) (window-next))");
    expect(editor.getState().currentWindowIndex).toBe(1);
    // the point is on the last line of the buffer: the rows under it are empty
    executeTlisp(editor, SHOW(3, 4, '(list "one" "two")', 0, NO_KEYS));
    // right of the gutter of the second pane (the columns 50 to 53) the popup alone is drawn
    const popup = popupIn(capture(editor, 100, 12), { from: 54 });
    // the second pane begins at the column 50: the point is the cell 50 + 8, the bar two cells left
    expect(popup).toEqual({ rows: [4, 5], col: 56, texts: ["│ one", "│ two"] });
  });

  test("every row of the popup is as wide as its box: a count wider than its rows makes a whole rectangle, and the text of the buffer right of it stays where it was", () => {
    // the box is eleven cells (its count); the rows behind hold text
    executeTlisp(editor, SHOW(1, 4, '(list "one" "two")', 0, NO_KEYS, "11 of 141"));
    const rows = capture(editor);
    expect([rows[2]!.slice(0, 17), rows[3]!.slice(0, 17), rows[4]!.slice(0, 17)]).toEqual([" 3 │li│ one      ", " 4 │li│ two      ", " 5 │  │ 11 of 141"]);
    // nothing of the two rows is dropped: each is as long as the frame
    expect([rows[2]!.length, rows[3]!.length, rows[4]!.length]).toEqual([WIDTH, WIDTH, WIDTH]);
  });

  test("over the row of a message, which is shorter than a row of the frame: the popup begins at its column in the capture, and the message goes on right of it", () => {
    // a message of thirty cells; a popup of eleven rows on the line 6 is drawn from the first row of the buffer area,
    // so its last row (the box is eight cells: the longest text is six) is drawn over the row of the message
    executeTlisp(editor, '(editor-set-status "012345678901234567890123456789")');
    executeTlisp(editor, SHOW(5, 4, '(list "one" "two" "three" "four" "five" "six" "seven" "eight" "nine" "ten" "eleven")', 0, NO_KEYS));
    const row = capture(editor)[10]!;
    expect([row.slice(0, 30), row.length]).toEqual(["012345│ eleven4567890123456789", WIDTH]);
  });

  test("under wrap, a popup whose point is below the window draws nothing, wherever on its line the point is; a point in the window is drawn", async () => {
    // twenty words on each of forty lines: on sixty columns every line takes two rows, and the window shows eleven
    await fixture.dispose();
    fixture = await createEditorFixture({ initialContent: Array.from({ length: 40 }, (_, i) => `${i + 1} ${"word ".repeat(19)}end`).join("\n") });
    editor = fixture.editor;
    executeTlisp(editor, '(minor-mode-toggle "visual-line")');
    expect(executeTlisp(editor, '(minor-mode-active-p "visual-line")').value).toBe(true);
    const without = capture(editor);
    // a line below the window
    executeTlisp(editor, SHOW(30, 2, '(list "one" "two")', 0, NO_KEYS));
    expect(capture(editor)).toEqual(without);
    // the line 6 begins on the last row of the window and its second row is below it: a point on that second row
    // (the column 70 is past the fifty-six cells of the first) is on no row of the screen
    executeTlisp(editor, SHOW(5, 70, '(list "one" "two")', 0, NO_KEYS));
    expect(capture(editor)).toEqual(without);
    // a point on the first row of that line is on the screen: the popup goes over the line
    executeTlisp(editor, SHOW(5, 2, '(list "one" "two" "three")', 0, NO_KEYS));
    expect(popupIn(capture(editor))).toMatchObject({ rows: [7, 8, 9], col: 4 });
  });

  test("in two panes stacked one over the other the popup reads the window of ITS pane, as the renderer draws it, with wrap off and with wrap on", async () => {
    // sixty lines; the cursor on the line 27; the pane of the cursor (the upper one) has fourteen rows and is drawn from the line 15
    await fixture.dispose();
    fixture = await createEditorFixture({ initialContent: Array.from({ length: 60 }, (_, i) => `line ${i + 1}`).join("\n") });
    editor = fixture.editor;
    executeTlisp(editor, "(progn (cursor-move 26 0) (split-window-below))");
    expect(editor.getState().windows?.length).toBe(2);
    for (const wrap of [false, true]) {
      if (wrap) executeTlisp(editor, '(minor-mode-toggle "visual-line")');
      expect(executeTlisp(editor, '(minor-mode-active-p "visual-line")').value).toBe(wrap);
      const without = capture(editor, 100, 30);
      // the line of the cursor is on the last row of the upper pane: the divider is the row under it
      const anchorRow = without.findIndex((row) => row.startsWith("27 │"));
      expect([anchorRow, without[anchorRow + 1]!.includes("─")]).toEqual([13, true]);
      // a popup under its line, which is the last row of its pane: it goes over the line
      executeTlisp(editor, SHOW(26, 4, '(list "one" "two" "three")', 0, NO_KEYS));
      expect(popupIn(capture(editor, 100, 30))).toMatchObject({ rows: [10, 11, 12], col: 6 });
      // a line that is not in the window of the pane (it is in the window of the pane below) draws nothing
      executeTlisp(editor, SHOW(5, 4, '(list "one" "two")', 0, NO_KEYS));
      expect(capture(editor, 100, 30)).toEqual(without);
    }
  });

  test("a line hidden in a fold is on no row: a popup tied to it draws nothing, and one under the fold is drawn where its line is", async () => {
    await fixture.dispose();
    fixture = await createEditorFixture({ initialContent: Array.from({ length: 60 }, (_, i) => `line ${i + 1}`).join("\n") });
    editor = fixture.editor;
    executeTlisp(editor, "(fold-close 9 19)");
    const without = capture(editor, 100, 30);
    // ten lines are hidden: the line 26 is the sixteenth row
    expect(without[15]!.startsWith("26 │")).toBe(true);
    executeTlisp(editor, SHOW(25, 4, '(list "one" "two")', 0, NO_KEYS));
    expect(popupIn(capture(editor, 100, 30))).toMatchObject({ rows: [16, 17], col: 6 });
    executeTlisp(editor, SHOW(15, 4, '(list "one" "two")', 0, NO_KEYS));
    expect(capture(editor, 100, 30)).toEqual(without);
    // the first line of the fold keeps its row (`... [10 lines]`, the row 9): a popup tied to it is drawn under it
    executeTlisp(editor, SHOW(9, 4, '(list "one" "two")', 0, NO_KEYS));
    expect(popupIn(capture(editor, 100, 30))).toMatchObject({ rows: [10, 11], col: 6 });
    // the cursor is on its line too: the cell of the line 26 is the row 15 (the renderer gives the hidden lines no row)
    executeTlisp(editor, "(cursor-move 25 4)");
    expect(getCursorScreenOffset(editor.getState(), 29, 100)).toEqual({ row: 15, col: 8 });
    // under wrap the same: a hidden line is on no row, a line under the fold is where its row is
    executeTlisp(editor, "(popup-at-point-hide)");
    executeTlisp(editor, '(minor-mode-toggle "visual-line")');
    expect(executeTlisp(editor, '(minor-mode-active-p "visual-line")').value).toBe(true);
    const wrapped = capture(editor, 100, 30);
    expect(wrapped[15]!.startsWith("26 │")).toBe(true);
    executeTlisp(editor, SHOW(15, 4, '(list "one" "two")', 0, NO_KEYS));
    expect(capture(editor, 100, 30)).toEqual(wrapped);
    executeTlisp(editor, SHOW(25, 4, '(list "one" "two")', 0, NO_KEYS));
    expect(popupIn(capture(editor, 100, 30))).toMatchObject({ rows: [16, 17], col: 6 });
    expect(getCursorScreenOffset(editor.getState(), 29, 100)).toEqual({ row: 15, col: 8 });
  });

  test("in a frame of several windows the renderer of a pane is given no fold: every line takes a row there, and the popup and the cursor follow that", async () => {
    // sixty lines with the lines 10 to 20 hidden in a fold; two panes side by side, with wrap off and with wrap on
    await fixture.dispose();
    fixture = await createEditorFixture({ initialContent: Array.from({ length: 60 }, (_, i) => `line ${i + 1}`).join("\n") });
    editor = fixture.editor;
    executeTlisp(editor, "(progn (fold-close 9 19) (split-window-right))");
    for (const wrap of [false, true]) {
      if (wrap) executeTlisp(editor, '(minor-mode-toggle "visual-line")');
      expect(executeTlisp(editor, '(minor-mode-active-p "visual-line")').value).toBe(wrap);
      // the frame without a popup: the one the round before left open is closed
      executeTlisp(editor, "(popup-at-point-hide)");
      const without = capture(editor, 100, 30);
      // no fold is drawn in a pane: the line 26 is the twenty-sixth row, as the line 16 is the sixteenth
      expect([without[25]!.startsWith("26 │"), without[15]!.startsWith("16 │")]).toEqual([true, true]);
      executeTlisp(editor, SHOW(25, 4, '(list "one" "two")', 0, NO_KEYS));
      expect(popupIn(capture(editor, 100, 30), { to: 49 })).toMatchObject({ rows: [26, 27], col: 6 });
      // a line the fold would hide in one pane is on the screen here
      executeTlisp(editor, SHOW(15, 4, '(list "one" "two")', 0, NO_KEYS));
      expect(popupIn(capture(editor, 100, 30), { to: 49 })).toMatchObject({ rows: [16, 17], col: 6 });
      executeTlisp(editor, "(cursor-move 25 4)");
      expect(getCursorScreenOffset(editor.getState(), 29, 100)).toEqual({ row: 25, col: 8 });
      if (wrap) {
        // a point below the window of the pane is refused by the rows of that pane with NO fold taken out: the
        // line 31 is the thirty-first row (the fold would make it the twenty-first). It is refused for the
        // screen of the capture (twenty-nine rows) and for the keys, which the editor reads on the twenty-three
        // rows of its own terminal: with the fold kept the point would be on the row 21 there, and its key taken
        executeTlisp(editor, SHOW(30, 4, '(list "one" "two")', 0, OWN));
        expect(capture(editor, 100, 30)).toEqual(without);
        // it is no popup to the keys either: C-n moves the cursor, as it would have with no popup
        await editor.handleKey("C-n");
        expect([editor.getState().cursorPosition.line, editor.getState().statusMessage, editor.getState().atPointPopup ?? null]).toEqual([26, "", null]);
      }
    }
  });

  test("under wrap, a popup whose line is above the window draws nothing", async () => {
    // forty lines that take two rows each on sixty columns
    await fixture.dispose();
    fixture = await createEditorFixture({ initialContent: Array.from({ length: 40 }, (_, i) => `${i + 1} ${"word ".repeat(19)}end`).join("\n") });
    editor = fixture.editor;
    executeTlisp(editor, '(progn (minor-mode-toggle "visual-line") (cursor-move 30 2))');
    expect(executeTlisp(editor, '(minor-mode-active-p "visual-line")').value).toBe(true);
    const without = capture(editor);
    // the cursor is on the line 31: the window begins past its first lines
    expect(without.some((row) => row.startsWith(" 1 │"))).toBe(false);
    executeTlisp(editor, SHOW(1, 2, '(list "one" "two")', 0, NO_KEYS));
    expect(capture(editor)).toEqual(without);
    // a line in the window is drawn
    executeTlisp(editor, SHOW(30, 2, '(list "one" "two")', 0, NO_KEYS));
    expect(popupIn(capture(editor)).rows.length).toBe(2);
  });

  test("a popup that fits neither under nor over its line is drawn against the last row of the pane, over its line", () => {
    // seven rows on the line 6 of eleven: three rows under it, five over it
    executeTlisp(editor, SHOW(5, 4, '(list "one" "two" "three" "four" "five" "six" "seven")', 0, NO_KEYS));
    expect(popupIn(capture(editor))).toMatchObject({ rows: [4, 5, 6, 7, 8, 9, 10], col: 6 });
  });

  test("an annotation that could keep less than four cells right of the point is cut to what is left: the popup is never moved left while its text fits", () => {
    // thirty columns; the point is the cell 23: nine cells are left from the bar; the bar, its blank, a text of two and the gap leave three
    executeTlisp(editor, SHOW(1, 19, '(list (list "ab" "abcdef"))', 0, NO_KEYS));
    expect(popupIn(capture(editor, 30))).toEqual({ rows: [2], col: 21, texts: ["│ ab  abc"] });
    // when nothing is left after the text the annotation is left out and the popup keeps its place
    executeTlisp(editor, SHOW(1, 4, `(list (list "${"x".repeat(20)}" "${"z".repeat(40)}"))`, 0, NO_KEYS));
    expect(popupIn(capture(editor, 30))).toEqual({ rows: [2], col: 6, texts: [`│ ${"x".repeat(20)}`] });
  });
});

describe("#807 — the two primitives in the reference", () => {
  const REPO = join(import.meta.dir, "../..");
  const REFERENCE = readFileSync(join(REPO, "docs/tmax/tlisp.texinfo"), "utf8");
  const INFO = readFileSync(join(REPO, "docs/tmax/tlisp.info"), "utf8");
  const NAMES = ["popup-at-point-show", "popup-at-point-hide"];

  /** The checked lines of the example of the entry of NAME: each its form and what the entry says it gives. */
  function examplesOf(name: string): [string, string][] {
    // the name alone at the head of a line: an entry whose name BEGINS with it is another entry
    const start = REFERENCE.split("\n").findIndex((line) => line === `@deffn Function ${name}` || line.startsWith(`@deffn Function ${name} `));
    if (start < 0) throw new Error(`the reference has no entry for ${name}`);
    const lines = REFERENCE.split("\n");
    const end = lines.findIndex((line, index) => index > start && line === "@end deffn");
    const entry = lines.slice(start, end).join("\n");
    return entry.split("\n").filter((line) => line.includes("; =>")).map((line): [string, string] => {
      const at = line.indexOf("; =>");
      return [line.slice(0, at).trim(), line.slice(at + 4).trim()];
    });
  }

  /** What a form gives in the editor, as the lines of a reference write it. */
  const answerOf = (editor: Editor, form: string): string => {
    const result = editor.getInterpreter().execute(form);
    if (Either.isLeft(result)) {
      const left = result.left as { message?: string };
      return `error "${left.message}"`;
    }
    return result.right.type === "nil" ? "nil" : String(result.right.value);
  };

  test("every checked line of their entries gives what the entry says, run in an editor", async () => {
    const fixture = await createEditorFixture({ initialContent: FOUR });
    try {
      const lines = NAMES.flatMap((name) => examplesOf(name).map(([form, said]) => [name, form, said] as const));
      // the rows read the examples of the reference, never a list of their own: there are lines to read
      expect(lines.length).toBeGreaterThanOrEqual(10);
      expect(lines.map(([name, form, said]) => [name, form, answerOf(fixture.editor, form), said]).filter(([, , given, said]) => given !== said)).toEqual([]);
    } finally {
      await fixture.dispose();
    }
  });

  test("tlisp.info names each of them once, and the frozen list of the API holds them", () => {
    // a line of the .info that names the function and no more (` -- Function: NAME`, then a space or the end of the line)
    const counts = NAMES.map((name) => [name, INFO.split("\n").filter((line) => new RegExp(`^ -- Function: ${name}( |$)`).test(line)).length] as const);
    expect(counts).toEqual(NAMES.map((name) => [name, 1] as const));
    const frozen = readFileSync(join(REPO, ".chore44-baseline/api-names-static.txt"), "utf8").split("\n");
    expect(NAMES.filter((name) => !frozen.includes(name))).toEqual([]);
  });
});
