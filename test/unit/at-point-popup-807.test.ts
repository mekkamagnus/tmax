import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { captureFrame } from "../../src/render/capture-frame.ts";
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

/** The popup in a capture: the rows (of the whole capture) on which its bar stands right of the gutter, the
 *  column of that bar on the first of them, and what each of its rows holds from its bar. */
function popupIn(rows: string[]): { rows: number[]; col: number; texts: string[] } {
  // the gutter ends with its own bar: ` 1 │`; the popup's bar is the first bar AFTER it
  const gutter = (rows[0] ?? "").indexOf("│") + 1;
  const found: { rows: number[]; col: number; texts: string[] } = { rows: [], col: -1, texts: [] };
  rows.slice(0, -1).forEach((row, index) => {
    const at = row.indexOf("│", gutter);
    if (at < 0) return;
    if (found.rows.length === 0) found.col = at;
    found.rows.push(index);
    found.texts.push(row.slice(at).trimEnd());
  });
  return found;
}

/** A buffer of four lines whose lines are `line <n>`: the column 4 is right after `line`. */
const FOUR = "line zero\nline one\nline two\nline three\n";
const SHOW = (line: number, column: number, rows: string, current: number, keys: string, count?: string): string =>
  `(popup-at-point-show ${line} ${column} ${rows} ${current} ${keys}${count === undefined ? "" : ` ${count}`})`;
const NO_KEYS = "(list)";
const OWN = `(list (list "C-n" "(editor-set-status \"OWN C-n\")") (list "Tab" "(editor-set-status \"OWN Tab\")"))`;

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

  test("a text that holds several lines keeps its first line alone (a row of the popup is one row of the terminal)", () => {
    executeTlisp(editor, SHOW(2, 4, '(list (list "a\\nb" "one\\ntwo") "c\\n")', 0, NO_KEYS));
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
      ["a row selected past its rows", SHOW(2, 4, '(list "alpha" "beta")', 2, NO_KEYS)],
      ["a row selected under zero", SHOW(2, 4, '(list "alpha")', -1, NO_KEYS)],
      ["a row selected that is no number", SHOW(2, 4, '(list "alpha")', '"0"', NO_KEYS)],
      ["keys that are no list", SHOW(2, 4, '(list "alpha")', 0, '"C-n"')],
      ["a key with one element", SHOW(2, 4, '(list "alpha")', 0, '(list (list "C-n"))')],
      ["a key with three elements", SHOW(2, 4, '(list "alpha")', 0, '(list (list "C-n" "(x)" "y"))')],
      ["a key whose form is no string", SHOW(2, 4, '(list "alpha")', 0, "(list (list \"C-n\" 5))")],
      ["a key that is no string", SHOW(2, 4, '(list "alpha")', 0, "(list (list 5 \"(x)\"))")],
      ["a count that is no string", SHOW(2, 4, '(list "alpha")', 0, NO_KEYS, "5")],
      ["an argument past the count", `${SHOW(2, 4, '(list "alpha")', 0, NO_KEYS, "5 of 9")} "more"`],
    ];
    for (const [what, form] of wrong) {
      const result = editor.getInterpreter().execute(form);
      expect([what, Either.isLeft(result)]).toEqual([what, true]);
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
    executeTlisp(editor, SHOW(10, 4, '(list "one" "two" "three")', 0, NO_KEYS));
    // the buffer area has 11 rows (0 to 10): the line 10 is the last of them; the popup takes the rows 7, 8 and 9
    expect(popupIn(capture(editor))).toEqual({ rows: [7, 8, 9], col: 6, texts: ["│ one", "│ two", "│ three"] });
    expect(capture(editor)[10]!.startsWith(" 11 │")).toBe(true);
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
    // 30 columns; the point is the cell 8: the room right of the bar is 22 cells; the bar and its blank take 2, the text 3 and the gap 2: 15 stay for the annotation of 18
    executeTlisp(editor, SHOW(1, 4, '(list (list "abc" "documentation here"))', 0, NO_KEYS));
    const popup = popupIn(capture(editor, 30));
    expect(popup).toEqual({ rows: [2], col: 6, texts: ["│ abc  documentation h"] });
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
    const popup = popupIn(rows);
    expect(popup.col).toBe(0);
    expect(popup.texts).toEqual([`│ ${"x".repeat(28)}`, `│ ${"y".repeat(28)}`]);
    expect([rows[2]!.length, rows[3]!.length]).toEqual([30, 30]);
  });

  test("the count is the last row of the popup, at its right edge, in the colour of an annotation; it is never the row selected", () => {
    executeTlisp(editor, SHOW(1, 4, '(list "one" "two")', 1, NO_KEYS, "11 of 141"));
    const rows = captureFrame(editor.getState(), WIDTH, HEIGHT);
    const popup = popupIn(rows.map(strip));
    // the popup is as wide as its count needs: the bar, a blank and the ten cells of the count
    expect(popup).toEqual({ rows: [2, 3, 4], col: 6, texts: ["│ one", "│ two", "│ 11 of 141"] });
    // the row of the count: no accent (a row not selected), the gray of an annotation
    const annotation = "38;2;139;148;158", accent = "38;2;240;136;62";
    expect([rows[4]!.includes(annotation), rows[4]!.includes(accent), rows[3]!.includes(accent), rows[2]!.includes(accent)]).toEqual([true, false, true, false]);
    // without the count the popup has its rows alone
    executeTlisp(editor, SHOW(1, 4, '(list "one" "two")', 1, NO_KEYS, ""));
    expect(popupIn(capture(editor))).toEqual({ rows: [2, 3], col: 6, texts: ["│ one", "│ two"] });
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
    // a text of 20 cells right of its point: its bar at the column 6, the text under the point
    executeTlisp(editor, SHOW(1, 4, `(list "${"x".repeat(20)}")`, 0, NO_KEYS));
    let shown = capture(editor, 100, 12);
    expect(popupIn(shown)).toEqual({ rows: [2], col: 6, texts: [`│ ${"x".repeat(20)}`] });
    besideIsIntact(shown, [2]);
    // the popup ends at the column 28: what the pane has right of it is the row of the buffer, as it was
    expect(shown[2]!.slice(28, 49)).toBe(without[2]!.slice(28, 49));
    // the annotation is cut to what the pane has left: 43 cells right of the bar, less the bar, the text of 30 and the gap: 9
    executeTlisp(editor, SHOW(1, 4, `(list (list "${"y".repeat(30)}" "${"z".repeat(30)}"))`, 0, NO_KEYS));
    shown = capture(editor, 100, 12);
    expect(popupIn(shown)).toEqual({ rows: [2], col: 6, texts: [`│ ${"y".repeat(30)}  ${"z".repeat(9)}`] });
    besideIsIntact(shown, [2]);
    // a text of 60 cells is wider than the pane: the whole pane is its, from its first cell to the divider
    executeTlisp(editor, SHOW(1, 4, `(list "${"x".repeat(60)}")`, 0, NO_KEYS));
    shown = capture(editor, 100, 12);
    expect(popupIn(shown)).toEqual({ rows: [2], col: 0, texts: [`│ ${"x".repeat(47)}`] });
    besideIsIntact(shown, [2]);
  });

  test("in the pane that is focused when it is the second one: the popup begins in THAT pane, at its own column", () => {
    executeTlisp(editor, "(progn (split-window-right) (window-next))");
    expect(editor.getState().currentWindowIndex).toBe(1);
    executeTlisp(editor, SHOW(1, 4, '(list "one" "two")', 0, NO_KEYS));
    const popup = popupIn(capture(editor, 100, 12));
    // the second pane begins at the column 50: the point is the cell 50 + 8, the bar two cells left
    expect(popup).toEqual({ rows: [2, 3], col: 56, texts: ["│ one", "│ two"] });
  });
});
