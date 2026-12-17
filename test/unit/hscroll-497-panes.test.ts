/**
 * @file hscroll-497-panes.test.ts
 * @description #497 — the marks of each pane come from the buffer IT shows, as the wrap of each pane does (the audit
 * of #334): two side-by-side panes, the buffer of the first with the edge-marks mode and the buffer of the second
 * without it, read with either pane focused. The pane of the buffer with the mode ends in `..>` (a long line that is
 * not scrolled) and the other pane draws no mark.
 *
 * Round 1 of the grading loop found the opposite before this row (finding 3): every pane was drawn with the modes
 * of the focused buffer.
 *
 * And the first visible column is measured in the columns of the pane of the FOCUSED window (round 2, finding 5):
 * in a side-by-side split, after `$` each `h` moves the cursor one cell on the screen and the first column the
 * editor holds does not change. Before, the editor measured with the width of the whole terminal and the renderer
 * with the width of the pane: the editor held 0 and the renderer brought the cursor back into its pane at every
 * key, so the text slid under the cursor.
 */

import { describe, expect, test } from "bun:test";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { MockTerminal } from "../mocks/terminal.ts";
import { getCursorScreenOffset, renderBufferLines } from "../../src/frontend/render/buffer-lines.ts";
import { gutterConfigFromState, gutterDisplayWidth } from "../../src/frontend/render/gutter.ts";
import { plainText } from "../helpers/terminal-screen.ts";
import { readTable } from "../helpers/hscroll-497.ts";

const LONG = "the quick brown fox jumps over the lazy dog and keeps running far beyond";
const WIDTH = 80;
const HEIGHT = 24;
/** An editor is started for each row; under the load of the machine that can take more than the default. */
const TIMEOUT = 120_000;

/** A terminal of the fixture whose size the test sets (the fixture's own is 80 by 24). */
class SizedTerminal extends MockTerminal {
  size = { width: WIDTH, height: HEIGHT };
  override getSize(): { width: number; height: number } {
    return this.size;
  }
}

/** The text of the two panes on the row of the cursor: the row is `gutter │ pane │ gutter │ pane`. */
const panesOf = (fixture: EditorFixture): [string, string] => {
  const rows = renderBufferLines(fixture.editor.getState(), WIDTH, HEIGHT).map(plainText);
  const row = rows[0] ?? "";
  const bars = [...row.matchAll(/│/g)].map((match) => match.index);
  if (bars.length !== 3) throw new Error(`the first row is not two panes with their gutters (3 separators): ${JSON.stringify(row)}`);
  return [row.slice(bars[0]! + 1, bars[1]), row.slice(bars[2]! + 1)];
};

/** The marks a pane draws: `<`, `>` and `..>`. */
const marksOf = (text: string): string[] => text.match(/\.\.>|[<>]/g) ?? [];

const setup = async (): Promise<EditorFixture> => {
  const fixture: EditorFixture = await createEditorFixture({ initialContent: "", terminal: new SizedTerminal() });
  try {
    const { editor } = fixture;
    for (const name of ["a", "b"]) {
      executeTlisp(editor, `(buffer-create "${name}")`);
      executeTlisp(editor, `(switch-to-buffer "${name}")`);
      executeTlisp(editor, `(buffer-insert-at-position 0 0 ${JSON.stringify(LONG)})`);
      executeTlisp(editor, "(cursor-move 0 0)");
    }
    // the first pane keeps buffer "a" (no pane yet); the mode of the marks is on in "a" only
    executeTlisp(editor, '(switch-to-buffer "a")');
    executeTlisp(editor, "(edge-marks-mode)");
    executeTlisp(editor, '(split-window "vertical")');
    // the second pane (on the right) shows buffer "b", and it is the focused pane
    executeTlisp(editor, "(window-next)");
    executeTlisp(editor, '(switch-to-buffer "b")');
    return fixture;
  } catch (error) {
    fixture.dispose();
    throw error;
  }
};

const says = (focus: string): string => `two side-by-side panes, the marks on in the buffer of the first and off in the buffer of the second, the ${focus} pane focused: the first ends in ..> and the second draws no mark`;

describe("#497 — in a side-by-side split the first visible column is measured in the columns of the focused pane", () => {
  // Round 4 of the grading loop, finding 2: `zL` and `zH` move by half of the WHOLE pane of the focused window,
  // its gutter counted (Neovim halves `w_width_inner`). The key reads that width by `(window-width (window-current))`,
  // in the scope of the frame the keys run in.
  test("zL in the focused pane moves the first column by half of THAT pane, the gutter counted", async () => {
    const fixture = await setup();
    try {
      const { editor } = fixture;
      expect(editor.getState().currentWindowIndex).toBe(1);
      const number = (expression: string): number => Number((executeTlisp(editor, expression) as { value: number }).value);
      const pane = number("(window-width (window-current))");
      const text = number("(window-text-width)");
      // the pane of a side-by-side split is narrower than the terminal, and its text narrower than the pane
      expect(pane).toBeLessThan(WIDTH);
      expect(text).toBeLessThan(pane);
      await editor.handleKey("z");
      await editor.handleKey("L");
      expect(number("(viewport-left-get)")).toBe(Math.floor(pane / 2));
    } finally {
      fixture.dispose();
    }
  }, TIMEOUT);

  // Round 5 of the grading loop, finding 4: two measures of one width stand behind the scroll. The follow after a
  // key (and `viewport-left-set`) measure the focused pane by `focusedPaneWidth`; the keys measure it through
  // `window-text-width` (the function of RFC-052). In the focused pane of a split they must give the same number of
  // columns. A cursor that leaves the pane by less than half of it makes the view follow by the missing cells (the
  // character's cell plus one, less the width the follow measured); `ze` then asks the column the KEY measures with
  // its own width (the same sum) — the first column must not change. (`$` would not do: its cursor is half the
  // pane outside, and the view follows by the middle rule.)
  test("in the focused pane, ze after a move out of the pane keeps the first column: the width the key reads is the width the follow measured with", async () => {
    const fixture = await setup();
    try {
      const { editor } = fixture;
      expect(editor.getState().currentWindowIndex).toBe(1);
      const left = (): number => Number((executeTlisp(editor, "(viewport-left-get)") as { value: number }).value);
      // `40l`: the cursor goes to character 40, past the end of a pane of fewer than 41 columns of text
      for (const key of ["4", "0", "l"]) await editor.handleKey(key);
      const afterMove = left();
      expect(afterMove).toBeGreaterThan(0);
      await editor.handleKey("z");
      await editor.handleKey("e");
      expect(left()).toBe(afterMove);
    } finally {
      fixture.dispose();
    }
  }, TIMEOUT);

  test("after $ in the focused pane, each h moves the cursor one cell on the screen and the first column the editor holds stays", async () => {
    const fixture = await setup();
    try {
      const { editor } = fixture;
      // the focused pane is the second; its line is LONG (72 characters), longer than the pane
      expect(editor.getState().currentWindowIndex).toBe(1);
      const left = (): number => Number((executeTlisp(editor, "(viewport-left-get)") as { value: number }).value);
      const column = (): number => getCursorScreenOffset(editor.getState(), HEIGHT, WIDTH).col;
      await editor.handleKey("$");
      const afterEnd = { left: left(), column: column() };
      // the cursor is at the last character, inside its pane: the editor holds a first column past 0
      expect(afterEnd.left).toBeGreaterThan(0);
      await editor.handleKey("h");
      const afterOne = { left: left(), column: column() };
      await editor.handleKey("h");
      const afterTwo = { left: left(), column: column() };
      expect(afterOne.left).toBe(afterEnd.left);
      expect(afterTwo.left).toBe(afterEnd.left);
      expect(afterOne.column).toBe(afterEnd.column - 1);
      expect(afterTwo.column).toBe(afterEnd.column - 2);
    } finally {
      fixture.dispose();
    }
  }, TIMEOUT);
});

describe("#497 — the marks of each pane come from the buffer it shows (two side-by-side panes)", () => {
  test(says("second"), async () => {
    const fixture = await setup();
    try {
      expect(fixture.editor.getState().currentWindowIndex).toBe(1);
      const [first, second] = panesOf(fixture);
      expect(first.trimEnd().endsWith("..>")).toBe(true);
      expect(marksOf(first)).toEqual(["..>"]);
      expect(marksOf(second)).toEqual([]);
    } finally {
      fixture.dispose();
    }
  }, TIMEOUT);

  test(says("first"), async () => {
    const fixture = await setup();
    try {
      executeTlisp(fixture.editor, "(window-prev)");
      expect(fixture.editor.getState().currentWindowIndex).toBe(0);
      const [first, second] = panesOf(fixture);
      expect(first.trimEnd().endsWith("..>")).toBe(true);
      expect(marksOf(first)).toEqual(["..>"]);
      expect(marksOf(second)).toEqual([]);
    } finally {
      fixture.dispose();
    }
  }, TIMEOUT);
});

describe("#497 — the keys and the follow read the same width after a restored workspace and set nonu (round 6, finding 1)", () => {
  // MEASURED before the fix (GRADE/497/r6-two-measures-red.log; this row itself red in GRADE/497/r6-sixth-row-red.log,
  // `window-text-width` answering 76 in a pane of 80): a restored workspace writes the list of modes of the MODEL once. When the mode of the line numbers
  // is then turned off by its command, the list in force and the renderer have no gutter, but `window-text-width`
  // (RFC-052) read the list of the model and still took four cells off: `g$` put the cursor on character 75 of the
  // pane and `gm` on 38.
  test("g$ and gm put the cursor where Neovim puts it without line numbers: the answers of the rows nonumber-g$ and nonumber-gm", async () => {
    const line = Array.from({ length: 6 }, () => LONG).join(" ").slice(0, 200).trimEnd();
    const fixture: EditorFixture = await createEditorFixture({ initialContent: line, terminal: new SizedTerminal() });
    try {
      const { editor } = fixture;
      const rowOf = (id: string) => {
        const row = readTable().find((r) => r.id === id);
        if (!row) throw new Error(`no row ${id} in the table`);
        return row;
      };
      const number = (expression: string): number => Number((executeTlisp(editor, expression) as { value: number }).value);
      executeTlisp(editor, "(global-line-numbers-mode t)");
      const inForce = editor.getState().activeMinorModes ?? [];
      // what a restored workspace writes (runtime/workspace-runtime.ts): the list of the model, from the list in force
      editor.applyUpdate({ type: "SetActiveMinorModes", modes: [...inForce] });
      executeTlisp(editor, "(global-line-numbers-mode nil)");
      // the renderer draws no gutter now: the pane is the whole terminal
      const firstRow = plainText(renderBufferLines(editor.getState(), WIDTH, HEIGHT)[0] ?? "");
      expect({ beginsWithTheText: firstRow.startsWith("the quick"), width: number("(window-text-width)") }).toEqual({ beginsWithTheText: true, width: WIDTH });
      await editor.handleKey("g");
      await editor.handleKey("$");
      const afterG$ = number("(cursor-column)");
      executeTlisp(editor, "(cursor-move 0 0)");
      await editor.handleKey("g");
      await editor.handleKey("m");
      expect({ afterG$, afterGm: number("(cursor-column)") })
        .toEqual({ afterG$: Number(rowOf("nonumber-g$").answer.cursorChar), afterGm: Number(rowOf("nonumber-gm").answer.cursorChar) });
    } finally {
      fixture.dispose();
    }
  }, TIMEOUT);
});

describe("#497 — in a split, the cursor of the terminal and the block of the focused pane are on one cell, in a frame drawn before any key (round 7, finding 1)", () => {
  // MEASURED (GRADE/497/cursor-pane.log): the pane of the focused window is drawn with the width of ITS text, and
  // the place of the terminal's cursor was computed with the width of the WHOLE terminal. After a key the column
  // the editor holds is stable for both; in a frame drawn before any key after a change that is not a key (a resize,
  // a command of the daemon) they parted: the cursor on character 60, the pane drawn from column 42 and the block on
  // its cell 18, the terminal's cursor computed as if the pane were drawn from column 0.
  // What is NOT read here and is not of this piece: the function answers a column counted from the start of the
  // terminal, not from the edge of the focused pane (it did so before the piece).
  test("after a command moved the cursor and before any key: the cell of the block in the pane is the cell the cursor of the terminal is computed for", async () => {
    const fixture = await setup();
    try {
      const { editor } = fixture;
      expect(editor.getState().currentWindowIndex).toBe(1);
      executeTlisp(editor, "(cursor-move 0 60)");
      const state = editor.getState();
      const row = renderBufferLines(state, WIDTH, HEIGHT)[0] ?? "";
      const face = row.search(/\x1b\[38;5;16m\x1b\[48;5;231m/);
      expect(face).toBeGreaterThanOrEqual(0);
      const bars = [...plainText(row).matchAll(/│/g)].map((match) => match.index);
      if (bars.length !== 3) throw new Error(`the first row is not two panes with their gutters (3 separators): ${JSON.stringify(plainText(row))}`);
      const gutter = gutterDisplayWidth(1, gutterConfigFromState(state.activeMinorModes, state.config));
      // the block's cell in the text of the focused pane (its text begins right after the third separator)
      const block = plainText(row.slice(0, face)).length - (bars[2]! + 1);
      // the cell the function computes for that pane: its column, less the gutter of the pane
      const computed = getCursorScreenOffset(state, HEIGHT, WIDTH).col - gutter;
      // the pane is scrolled: the cursor is not on the first cell
      expect(block).toBeGreaterThan(0);
      expect(computed).toBe(block);
    } finally {
      fixture.dispose();
    }
  }, TIMEOUT);
});

describe("#503 — a tab has the cells of its tab stop for the cursor (the rule the scroll reads, #381)", () => {
  // A tab counts to the next multiple of the width of a tab (8): the row of #497 that read a tab as ONE cell
  // for the cursor is rewritten to the rule of #503. The mutation "a tab has no cells of its own" is killed by
  // this row alone (as "a tab is not one cell" was by the row before).
  test("on a line with tabs the cursor after a tab is on the cell of its character, a tab gives its first and its last cell, and a cell inside a tab is the tab", async () => {
    const fixture = await createEditorFixture({ initialContent: "col1\tcol2\tcol3" });
    try {
      const { editor } = fixture;
      const number = (expression: string): number => Number((executeTlisp(editor, expression) as { value: number }).value);
      // the second tab: the character 9, the cells 12 to 15 (as Neovim's `tab-zs`); `col2` (the character 5) is on
      // the cells 8 to 11; the character at a cell inside the first tab (the cells 4 to 7) is the tab
      executeTlisp(editor, "(cursor-move 0 9)");
      expect([number("(nth 0 (cursor-display-columns))"), number("(nth 1 (cursor-display-columns))"), number("(column-at-display-column 5)")]).toEqual([12, 15, 4]);
      executeTlisp(editor, "(cursor-move 0 6)");
      expect([number("(nth 0 (cursor-display-columns))"), number("(nth 1 (cursor-display-columns))")]).toEqual([9, 9]);
      // the width of the line in cells: three words of four and two tabs of four (a tab goes to the next multiple
      // of 8), as Neovim draws `tab-rows`
      expect(number("(line-display-width)")).toBe(20);
    } finally {
      fixture.dispose();
    }
  }, TIMEOUT);
});
