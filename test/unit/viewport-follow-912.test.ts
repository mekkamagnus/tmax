/**
 * @file viewport-follow-912.test.ts
 * @description #912: moving back up with k does not scroll the page under the cursor.
 *
 * The cause: a key that moved the cursor wrote no top, so the top the editor held stayed behind after j had pushed
 * the view down; each k then found the cursor below the window the editor held, and every renderer moved the page
 * under it, the cursor staying on the last row.
 *
 * What is read: the top a client draws from (what `tui-client.ts` asks: the clamp over the buffer area of a frame of
 * 24 rows — 23 rows, its status line taken out — and the wrapped top where a line takes several rows), before a key
 * and after it, on editors of the process whose terminal is the mock one (80 by 24). The numbers of the plain buffer,
 * of the wrap and of the split are written here; the task list and the view of a terminal are read by what their view
 * answers (their rows and their lines). The last describe sends the keys to the real client in a pseudo-terminal and
 * reads its screen.
 */

import { afterAll, afterEach, beforeAll, describe, expect, spyOn, test } from "bun:test";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Editor } from "../../src/editor/editor.ts";
import type { TerminalManager } from "../../src/core/terminal-manager.ts";
import { getVisibleViewportTop } from "../../src/core/viewport.ts";
import { getWrappedViewportTop, wordWrapActive } from "../../src/frontend/render/buffer-lines.ts";
import { captureFrame } from "../../src/render/capture-frame.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { plainText } from "../helpers/ansi-cells.ts";
import { createEditorFixture, executeTlisp } from "../helpers/editor-fixture.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { restoreClientEnv, startTuiInPty, type PtyTuiClient, type ScreenFrame } from "../helpers/tui-client-pty.ts";

/** The mock terminal, and the buffer area a client draws in a frame of that size: the status line taken out. */
const COLS = 80;
const ROWS = 24;
const AREA = ROWS - 1;

const lines = (count: number, text: (n: number) => string): string => Array.from({ length: count }, (_, n) => text(n)).join("\n");
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function press(ed: Editor, ...keys: string[]): Promise<void> {
  for (const key of keys) await ed.handleKey(key);
}

/** The top a client draws from: the clamp over the rows of its buffer area, the wrapped one when the buffer wraps. */
const drawnTop = (ed: Editor): number => {
  const state = ed.getState();
  return wordWrapActive(state) ? getWrappedViewportTop(state, AREA, COLS) : getVisibleViewportTop(state, AREA);
};
const place = (ed: Editor): { cursor: number; top: number } => {
  const state = ed.getState();
  return { cursor: state.cursorPosition.line, top: state.viewportTop };
};
/** A frame as a client of 80 by 24 draws it, its rows as text. */
const frame = (ed: Editor): string[] => captureFrame(ed.getState(), COLS, ROWS).map(plainText);

// Each row names its bound: bun's is five seconds, and a row of many keys went past it under a load of 229 — red by
// time and not by what it received. Two minutes is what the rows of the real path of the other pieces take.
describe("#912: k does not scroll the page under the cursor", () => {
  test("in a plain buffer: after j pushed the view down, k walks the cursor up the rows and the view stays", { timeout: 120_000 }, async () => {
    const fixture = await createEditorFixture({ initialContent: lines(300, (n) => `line ${n}`) });
    try {
      const ed = fixture.editor;
      await press(ed, "3", "0", "j");
      // the cursor (the line 30) is on the last row of the 23 rows of the buffer area: the view followed to the line 8
      expect({ ...place(ed), drawn: drawnTop(ed) }).toEqual({ cursor: 30, top: 8, drawn: 8 });
      for (let n = 29; n >= 8; n--) {
        await press(ed, "k");
        expect({ ...place(ed), drawn: drawnTop(ed) }, `k to the line ${n}`).toEqual({ cursor: n, top: 8, drawn: 8 });
      }
      // the cursor is on the first row: the frame has the lines 8 to 30
      expect(frame(ed).slice(0, AREA).map((row) => /\bline (\d+)\b/.exec(row)?.[1])).toEqual(Array.from({ length: AREA }, (_, n) => String(n + 8)));
      // one more k: the cursor would leave the window, the view moves by a line
      await press(ed, "k");
      expect({ ...place(ed), drawn: drawnTop(ed) }).toEqual({ cursor: 7, top: 7, drawn: 7 });
      // and j from the last row scrolls by a line, as it does from the first view of the buffer
      await press(ed, "2", "4", "j");
      expect({ ...place(ed), drawn: drawnTop(ed) }).toEqual({ cursor: 31, top: 9, drawn: 9 });
    } finally {
      fixture.dispose();
    }
  });

  test("under wrap, where a line takes two rows: the top as drawn is kept, the page does not jump when k comes", { timeout: 120_000 }, async () => {
    // sixty walls of 120 characters: two rows each in the 80 columns of the terminal
    const fixture = await createEditorFixture({ initialContent: lines(60, () => "w".repeat(120)) });
    try {
      const ed = fixture.editor;
      executeTlisp(ed, "(require-module editor/modes/visual-line)");
      executeTlisp(ed, "(visual-line-mode 1)");
      expect(wordWrapActive(ed.getState())).toBe(true); // the witness
      await press(ed, "2", "0", "j");
      // the lines 10 to 20 are twenty-two rows: they fit the twenty-three rows of the buffer area, the lines 9 to 20 do not
      expect({ ...place(ed), drawn: drawnTop(ed) }).toEqual({ cursor: 20, top: 10, drawn: 10 });
      await press(ed, "k");
      expect({ ...place(ed), drawn: drawnTop(ed) }).toEqual({ cursor: 19, top: 10, drawn: 10 });
      await press(ed, "k");
      expect({ ...place(ed), drawn: drawnTop(ed) }).toEqual({ cursor: 18, top: 10, drawn: 10 });
      await press(ed, "7", "k"); // a count: seven lines up, to the line 11
      expect({ ...place(ed), drawn: drawnTop(ed) }).toEqual({ cursor: 11, top: 10, drawn: 10 });
      await press(ed, "k");
      // the cursor is on the first row of the view and has not left it
      expect({ ...place(ed), drawn: drawnTop(ed) }).toEqual({ cursor: 10, top: 10, drawn: 10 });
      await press(ed, "k");
      // above the first row: the view moves
      expect({ ...place(ed), drawn: drawnTop(ed) }).toEqual({ cursor: 9, top: 9, drawn: 9 });
    } finally {
      fixture.dispose();
    }
  });

  test("under wrap, side by side: the rows of a line are counted in the columns of the pane of the focused window", { timeout: 120_000 }, async () => {
    const fixture = await createEditorFixture({ initialContent: lines(60, () => "w".repeat(120)) });
    try {
      const ed = fixture.editor;
      executeTlisp(ed, "(require-module editor/modes/visual-line)");
      executeTlisp(ed, "(visual-line-mode 1)");
      executeTlisp(ed, '(split-window "vertical")');
      expect(ed.getState().windows?.length).toBe(2); // the witness: two panes side by side
      expect(ed.getModel().currentWindowIndex).toBe(0); // the witness: the left pane has the focus
      // in the thirty-nine columns of the left pane a line of 120 characters takes four rows (thirty-five of text
      // under its gutter): the lines 16 to 20 are twenty rows and the lines 15 to 20 are twenty-four
      await press(ed, "2", "0", "j");
      expect(place(ed)).toEqual({ cursor: 20, top: 16 });
      // the frame as a client draws it: the first row of the left pane is the first row of the line 16 (the gutter
      // numbers the lines from 1: it shows "17")
      expect(frame(ed)[0]).toMatch(/^17 │w+/);
      for (let n = 19; n >= 16; n--) {
        await press(ed, "k");
        expect(place(ed), `k to the line ${n}`).toEqual({ cursor: n, top: 16 });
      }
      // the cursor is on the first row: one more k moves the view to its line
      await press(ed, "k");
      expect(place(ed)).toEqual({ cursor: 15, top: 15 });
    } finally {
      fixture.dispose();
    }
  });

  test("with a fold under wrap: the rule reads the folds the focused pane draws — those of the frame in one window, none in a split", { timeout: 120_000 }, async () => {
    const fixture = await createEditorFixture({ initialContent: lines(60, () => "w".repeat(120)) });
    try {
      const ed = fixture.editor;
      executeTlisp(ed, "(require-module editor/modes/visual-line)");
      executeTlisp(ed, "(visual-line-mode 1)");
      executeTlisp(ed, "(fold-close 5 10)");
      expect([...(ed.getState().foldRanges ?? new Map()).entries()]).toEqual([[5, 10]]); // the witness: the lines 6 to 10 are in a fold
      // one window: the renderer draws the fold — its heading is one row and the five lines under it none. Five lines
      // of two rows (the rows 0 to 9), the heading of the fold (the row 10), then the lines 12
      // and 13 of the buffer (index 11 and 12) on two rows each: fifteen rows, and the view has not moved
      await press(ed, "1", "2", "j");
      expect(place(ed)).toEqual({ cursor: 12, top: 0 });
      expect(frame(ed)[8]).toMatch(/^ ?5 │w/);
      expect(frame(ed)[10]).toContain("[5 lines]");
      expect(frame(ed)[11]).toMatch(/^12 │w/);
      expect(frame(ed)[12]).toMatch(/^ {2,3}~ w/);
      expect(frame(ed)[13]).toMatch(/^13 │w/);
      expect(frame(ed)[14]).toMatch(/^ {2,3}~ w/);
      // a split stacked: the renderer of a pane is given no fold and every line takes its two rows there. The top is
      // held before the first key in the pane: the top 8 leaves eight lines (sixteen rows) above the line of the cursor
      // for its eleven rows. The gutter of the pane numbers the lines from 1: its first row shows "9"
      executeTlisp(ed, '(split-window "horizontal")');
      expect(ed.getState().windows?.length).toBe(2); // the witness
      const firstRow = (): string => (frame(ed)[0] ?? "").slice(0, 5);
      await press(ed, "k");
      expect({ ...place(ed), firstRow: firstRow() }).toEqual({ cursor: 11, top: 8, firstRow: " 9 │w" });
      await press(ed, "j");
      expect({ ...place(ed), firstRow: firstRow() }).toEqual({ cursor: 12, top: 8, firstRow: " 9 │w" });
      for (let n = 11; n >= 8; n--) {
        await press(ed, "k");
        expect({ ...place(ed), firstRow: firstRow() }, `k to the line ${n}`).toEqual({ cursor: n, top: 8, firstRow: " 9 │w" });
      }
      // the cursor (the line 8) is on the first row of the pane: one more k moves the view to its line
      await press(ed, "k");
      expect({ ...place(ed), firstRow: firstRow() }).toEqual({ cursor: 7, top: 7, firstRow: " 8 │w" });
    } finally {
      fixture.dispose();
    }
  });

  test("written only on a change: keys that leave the window where it is apply no top", { timeout: 120_000 }, async () => {
    const fixture = await createEditorFixture({ initialContent: lines(300, (n) => `line ${n}`) });
    try {
      const ed = fixture.editor;
      await press(ed, "3", "0", "j");
      expect(place(ed)).toEqual({ cursor: 30, top: 8 });
      // every message the editor applies from now on, by its type
      const applied = spyOn(ed, "applyUpdate");
      try {
        await press(ed, "k", "k", "l", "h");
        const types = applied.mock.calls.map(([message]) => message.type);
        expect(types).toContain("SetLastCommand"); // the witness: the keys were read (the cursor itself is written by the primitive, not here)
        expect(types).not.toContain("SetViewportTop");
      } finally {
        applied.mockRestore();
      }
      expect(place(ed)).toEqual({ cursor: 28, top: 8 });
    } finally {
      fixture.dispose();
    }
  });

  test("in a split: the rows of the pane of the focused window are the window, and k keeps it", { timeout: 120_000 }, async () => {
    const fixture = await createEditorFixture({ initialContent: lines(300, (n) => `line ${n}`) });
    try {
      const ed = fixture.editor;
      executeTlisp(ed, '(split-window "horizontal")');
      expect(ed.getState().windows?.length).toBe(2); // the witness
      // two panes stacked in the 23 rows of the buffer area: 11 rows, the row of the separator, 11 rows
      await press(ed, "1", "2", "j");
      expect({ ...place(ed), drawn: getVisibleViewportTop(ed.getState(), 11) }).toEqual({ cursor: 12, top: 2, drawn: 2 });
      // the frame as a client draws it: the focused pane (the first eleven rows) holds the lines 2 to 12
      const paneRows = (ed: Editor): Array<string | undefined> => frame(ed).slice(0, 11).map((row) => /\bline (\d+)\b/.exec(row)?.[1]);
      expect(paneRows(ed)).toEqual(Array.from({ length: 11 }, (_, n) => String(n + 2)));
      await press(ed, "k");
      expect({ ...place(ed), drawn: getVisibleViewportTop(ed.getState(), 11) }).toEqual({ cursor: 11, top: 2, drawn: 2 });
      expect(paneRows(ed)).toEqual(Array.from({ length: 11 }, (_, n) => String(n + 2)));
      await press(ed, "k", "k", "k", "k", "k", "k", "k", "k", "k");
      expect({ ...place(ed), drawn: getVisibleViewportTop(ed.getState(), 11) }).toEqual({ cursor: 2, top: 2, drawn: 2 });
      await press(ed, "k");
      expect({ ...place(ed), drawn: getVisibleViewportTop(ed.getState(), 11) }).toEqual({ cursor: 1, top: 1, drawn: 1 });
    } finally {
      fixture.dispose();
    }
  });

  test("a switch of window and back keeps the first visible row the keys left", { timeout: 120_000 }, async () => {
    const fixture = await createEditorFixture({ initialContent: lines(300, (n) => `line ${n}`), bufferName: "long" });
    try {
      const ed = fixture.editor;
      // both panes show the buffer of the rows: the second is made by the split
      executeTlisp(ed, '(split-window "horizontal")');
      expect(ed.getState().windows?.map((window) => window.bufferName)).toEqual(["long", "long"]); // the witness
      const inPane = (): unknown => ({ ...place(ed), drawn: getVisibleViewportTop(ed.getState(), 11) });
      await press(ed, "1", "2", "j");
      // three lines up: the cursor is NOT on the last row of the pane, so the top it comes back to can only be the
      // one the pane kept (from the cursor alone the rule would find another)
      await press(ed, "k", "k", "k");
      const left = inPane();
      expect(left).toEqual({ cursor: 9, top: 2, drawn: 2 });
      await press(ed, "C-w", "w");
      expect(ed.getModel().currentWindowIndex).toBe(1); // the witness: the other pane has the focus
      // in the lower pane the window is ITS eleven rows too: twelve j put the cursor on its last row
      await press(ed, "1", "2", "j");
      expect({ ...place(ed), drawn: getVisibleViewportTop(ed.getState(), 11) }).toEqual({ cursor: 12, top: 2, drawn: 2 });
      // the frame: the row of the separator, then the eleven rows of the lower pane, the lines 3 to 13
      const lower = frame(ed);
      expect(lower.slice(12, 23).map((row) => /\bline (\d+)\b/.exec(row)?.[1])).toEqual(Array.from({ length: 11 }, (_, n) => String(n + 2)));
      expect(place(ed).top).toBe(2);
      // the lower pane goes elsewhere, so that the two panes hold two different views
      await press(ed, "2", "8", "j");
      expect(inPane()).toEqual({ cursor: 40, top: 30, drawn: 30 });
      await press(ed, "C-w", "w");
      expect(ed.getModel().currentWindowIndex).toBe(0); // the witness: the first pane has the focus again
      expect(inPane()).toEqual(left);
      // and k there walks the cursor up: the view is the one the keys left, not an older one
      await press(ed, "k", "k");
      expect(inPane()).toEqual({ cursor: 7, top: 2, drawn: 2 });
      // back in the lower pane: its own view is the one its keys left
      await press(ed, "C-w", "w");
      expect(inPane()).toEqual({ cursor: 40, top: 30, drawn: 30 });
    } finally {
      fixture.dispose();
    }
  });

  test("H, L and M go to the rows of the window the keys left, and the view does not move", { timeout: 120_000 }, async () => {
    const fixture = await createEditorFixture({ initialContent: lines(300, (n) => `line ${n}`) });
    try {
      const ed = fixture.editor;
      await press(ed, "3", "0", "j");
      // the window is the lines 8 to 30: H its first row, L its last, M the row between them. (A frame of one
      // window, without the bar of the tabs and without a prompt: L and M count the rows of the whole terminal)
      const at = (): unknown => ({ ...place(ed), drawn: drawnTop(ed) });
      await press(ed, "H");
      expect(at()).toEqual({ cursor: 8, top: 8, drawn: 8 });
      await press(ed, "L");
      expect(at()).toEqual({ cursor: 30, top: 8, drawn: 8 });
      await press(ed, "M");
      expect(at()).toEqual({ cursor: 20, top: 8, drawn: 8 });
      await press(ed, "H");
      expect(at()).toEqual({ cursor: 8, top: 8, drawn: 8 });
      // a cursor moved by a command (not by a key) sits outside the window until a key comes: the follow before the
      // key holds the top of the window that follows the cursor, and the key reads that one
      executeTlisp(ed, "(cursor-move 60 0)");
      expect(place(ed).top).toBe(8);
      await press(ed, "H");
      expect(at()).toEqual({ cursor: 38, top: 38, drawn: 38 });
    } finally {
      fixture.dispose();
    }
  });

  test("the bar of the tabs takes a row: the window is the twenty-two rows under it", { timeout: 120_000 }, async () => {
    const fixture = await createEditorFixture({ initialContent: lines(300, (n) => `line ${n}`) });
    try {
      const ed = fixture.editor;
      // the editor of the test opens with no tab: two are made, and the buffer of the rows is shown again
      executeTlisp(ed, '(progn (tab-new "one-912") (tab-new "two-912") (switch-to-buffer "test"))');
      expect(ed.getState().tabs?.length).toBe(2); // the witness: the bar is drawn
      expect(place(ed).cursor).toBe(0); // the witness: the buffer of the rows is the one shown
      await press(ed, "3", "0", "j");
      // the cursor (the line 30) is on the last row of the 22 rows of the buffer area: the view followed to the line 9
      expect({ ...place(ed), drawn: drawnTop(ed) }).toEqual({ cursor: 30, top: 9, drawn: 9 });
      // the frame as a client draws it: its first row is the bar, the next twenty-two hold the lines 9 to 30
      const drawn = frame(ed);
      expect(drawn.slice(1, 23).map((row) => /\bline (\d+)\b/.exec(row)?.[1])).toEqual(Array.from({ length: 22 }, (_, n) => String(n + 9)));
      expect(drawn[23]).toMatch(/NORMAL/);
      await press(ed, "k");
      expect({ ...place(ed), drawn: drawnTop(ed) }).toEqual({ cursor: 29, top: 9, drawn: 9 });
    } finally {
      fixture.dispose();
    }
  });

  test("a prompt of `:` takes a row: the window is the smaller one while the prompt is open, and it stays after", { timeout: 120_000 }, async () => {
    const fixture = await createEditorFixture({ initialContent: lines(300, (n) => `line ${n}`) });
    try {
      const ed = fixture.editor;
      await press(ed, "3", "0", "j");
      expect({ ...place(ed), drawn: drawnTop(ed) }).toEqual({ cursor: 30, top: 8, drawn: 8 });
      // `:` opens its prompt: a row of the buffer area is taken from the window, and the cursor is on the last row of the 22 left
      await press(ed, ":");
      expect(ed.getState().mode).toBe("command"); // the witness
      expect(place(ed).top).toBe(9);
      // the frame: twenty-two rows of the buffer, the line of the prompt, the line of the mode
      const drawn = frame(ed);
      expect(drawn.slice(0, 22).map((row) => /\bline (\d+)\b/.exec(row)?.[1])).toEqual(Array.from({ length: 22 }, (_, n) => String(n + 9)));
      expect(drawn[22]).toContain(":");
      expect(drawn[23]).toMatch(/COMMAND/);
      // the prompt closes: the window has its twenty-three rows again, and the view stays where it went
      await press(ed, "\x1b");
      expect(ed.getState().mode).toBe("normal"); // the witness
      expect({ ...place(ed), drawn: drawnTop(ed) }).toEqual({ cursor: 30, top: 9, drawn: 9 });
      // the prompt of M-x takes a row too: with the cursor on the last of the twenty-three rows, it moves the view by a
      // line. (The frame of M-x shows the list of its candidates under the prompt: its buffer area is smaller still, and
      // begins at the top held or below it: not read here.)
      await press(ed, "j");
      expect(place(ed)).toEqual({ cursor: 31, top: 9 });
      await press(ed, " ", ";");
      expect(ed.getState().mode).toBe("mx"); // the witness
      expect(place(ed)).toEqual({ cursor: 31, top: 10 });
      await press(ed, "\x1b");
      expect(ed.getState().mode).toBe("normal"); // the witness
      expect(place(ed)).toEqual({ cursor: 31, top: 10 });
    } finally {
      fixture.dispose();
    }
  });

  describe("in the view of a terminal, where a line takes several rows", () => {
    let shellWas: string | undefined;

    afterEach(() => {
      if (shellWas === undefined) delete process.env.SHELL;
      else process.env.SHELL = shellWas;
      shellWas = undefined;
    });

    test("the top held is the top as drawn, and k walks the cursor up the rows: the view moves at its first row only", { timeout: 60_000 }, async () => {
      shellWas = process.env.SHELL;
      process.env.SHELL = "/bin/sh";
      const fixture = await createEditorFixture({ initialContent: "a note\n" });
      try {
        const ed = fixture.editor;
        await press(ed, " ", "!");
        const manager = (ed as unknown as { apiContext?: { terminalManager?: TerminalManager } }).apiContext?.terminalManager;
        expect(manager).toBeDefined(); // the witness
        const id = String(executeTlisp(ed, "(shell-active-terminal-id)").value);
        expect(id.startsWith("term-")).toBe(true); // the witness
        // forty lines of 150 characters on a terminal of 100 columns: two rows each on the terminal (a break at 100),
        // and three in the frame of 80 columns of the editor
        manager!.resize(id, 100, 30);
        manager!.get(id)!.feed(Array.from({ length: 40 }, (_, n) => `${String(n).padStart(3, "0")}${"w".repeat(147)}\r\n`).join(""));
        const shown = (): string => manager!.getViewText(id);
        const start = Date.now();
        while (!shown().includes("039www")) {
          if (Date.now() - start > 10_000) throw new Error("the program did not write its forty lines");
          await sleep(20);
        }
        await press(ed, "\x1c"); // C-\ leaves the terminal: the editor is on its view
        const name = (): string | undefined => ed.getState().currentBufferName;
        const opened = Date.now();
        while (name() !== "*terminal*") {
          if (Date.now() - opened > 5_000) throw new Error(`the view did not open: the buffer is ${name()}`);
          await sleep(20);
        }
        const text = (): string[] => String(executeTlisp(ed, "(buffer-text)").value).split("\n");
        // the view opens with the cursor on its last line (the line of the prompt of the shell), the line above is a wall
        const last = place(ed).cursor;
        expect(last).toBeGreaterThan(30); // the witness: the forty lines are in the view
        expect(text()[last - 1]).toHaveLength(150);
        expect(ed.getState().terminalView?.lines.find((line) => line.text.startsWith("039"))?.breaks).toEqual([100]);
        // the top the editor holds is the top as drawn: seven lines and the line of the cursor are twenty-two rows
        const bottom = drawnTop(ed);
        expect(bottom).toBe(last - 7);
        expect(place(ed)).toEqual({ cursor: last, top: bottom });
        // k walks the cursor up the rows and the view stays, to its first row
        for (let n = last - 1; n >= bottom; n--) {
          await press(ed, "k");
          expect({ ...place(ed), drawn: drawnTop(ed) }, `k to the line ${n}`).toEqual({ cursor: n, top: bottom, drawn: bottom });
        }
        // one more k: the cursor would leave the window, the view moves to its line
        await press(ed, "k");
        const first = bottom - 1;
        expect({ ...place(ed), drawn: drawnTop(ed) }).toEqual({ cursor: first, top: first, drawn: first });
        // j walks the cursor down the rows: the view stays while seven lines and the line of the cursor fit
        for (let n = first + 1; n <= first + 6; n++) {
          await press(ed, "j");
          expect({ ...place(ed), drawn: drawnTop(ed) }, `j to the line ${n}`).toEqual({ cursor: n, top: first, drawn: first });
        }
        // then the cursor is on the last row: the j moves the view by a line
        await press(ed, "j");
        expect({ ...place(ed), drawn: drawnTop(ed) }).toEqual({ cursor: first + 7, top: first + 1, drawn: first + 1 });
        // the last line is the one row of the prompt of the shell: it fits under the seven walls, the view does not move
        await press(ed, "j");
        expect({ ...place(ed), drawn: drawnTop(ed) }).toEqual({ cursor: last, top: first + 1, drawn: first + 1 });
        // and k from the last row walks the cursor up the rows: the view stays where j left it
        for (let n = last - 1; n >= first + 1; n--) {
          await press(ed, "k");
          expect({ ...place(ed), drawn: drawnTop(ed) }, `k back to the line ${n}`).toEqual({ cursor: n, top: first + 1, drawn: first + 1 });
        }
        // the cursor is on the first row: one more k moves the view to its line
        await press(ed, "k");
        expect({ ...place(ed), drawn: drawnTop(ed) }).toEqual({ cursor: first, top: first, drawn: first });
      } finally {
        fixture.dispose();
      }
    });
  });
});

describe("#912: in the task list, where a task takes several rows", () => {
  const M = "editor/commands/markdown/datatable";
  /** The folder of the fixture, canonical (the path the system answers: on macOS `/var` is `/private/var`). */
  let folder = "";

  /** Removes the folder of the fixture. The operand is read and compared with what it is expected to be, first. */
  const removeFixture = (path: string): void => {
    if (!path.startsWith(join(realpathSync(tmpdir()), "tmax-viewport912-"))) throw new Error(`refused to remove "${path}"`);
    rmSync(path, { recursive: true, force: true });
  };

  beforeAll(() => {
    folder = realpathSync(mkdtempSync(join(tmpdir(), "tmax-viewport912-")));
  });
  afterAll(() => removeFixture(folder));

  test("after End put the last task on the last row, k goes to the task above and the view does not move", { timeout: 120_000 }, async () => {
    // thirty tasks whose title takes three lines in the row format of the view (a word wider than its room is cut)
    const file = join(folder, "tasks.md");
    writeFileSync(file, `${Array.from({ length: 30 }, (_, n) => `## task number ${n} of thirty ${"w".repeat(60)} end #todo`).join("\n")}\n`, "utf-8");
    const fixture = await createEditorFixture();
    try {
      const ed = fixture.editor;
      executeTlisp(ed, '(require-module "editor/commands/markdown")');
      executeTlisp(ed, `(${M}/markdown-datatable-folders-set (list "${folder}"))`);
      executeTlisp(ed, `(${M}/markdown-datatable)`);
      const text = (): string[] => String((executeTlisp(ed, "(buffer-text)") as { value?: unknown }).value).split("\n");
      await press(ed, "End");
      const last = place(ed).cursor;
      // the witness: the last task is on the last row of the view, on the first line of its row (the bands of a row)
      expect(text()[last]).toMatch(/^ {2}TODO/);
      const followed = drawnTop(ed);
      expect(followed).toBeGreaterThan(0);
      expect(place(ed).top).toBe(followed);
      await press(ed, "k");
      const above = place(ed).cursor;
      expect(text()[above]).toMatch(/^ {2}TODO/); // the first line of the task above, not a line of the wrap of the last
      expect(above).toBeLessThan(last - 1);
      expect({ ...place(ed), drawn: drawnTop(ed) }).toEqual({ cursor: above, top: followed, drawn: followed });
      await press(ed, "k");
      // the third task from the end is still inside the window: the view has not moved
      expect(place(ed).cursor).toBeLessThan(above);
      expect({ top: place(ed).top, drawn: drawnTop(ed) }).toEqual({ top: followed, drawn: followed });
      await press(ed, "End");
      expect({ ...place(ed), drawn: drawnTop(ed) }).toEqual({ cursor: last, top: followed, drawn: followed });
    } finally {
      fixture.dispose();
    }
  });
});

describe("#912 THE REAL PATH: the terminal client in a pseudo-terminal", () => {
  let server: TmaxServer | undefined;
  let isoHome: string;
  let folder: string;
  let previousHome: string | undefined;
  let previousAutosave: string | undefined;
  let client: PtyTuiClient | undefined;

  /** Removes a private folder of the row. The operand is read and compared with what it is expected to be, first. */
  const removeUnder = (prefix: string) => (path: string): void => {
    if (!path.startsWith(join(realpathSync(tmpdir()), prefix))) throw new Error(`refused to remove "${path}"`);
    rmSync(path, { recursive: true, force: true });
  };
  /** The line of the cursor as the line of the mode shows it (from 1). */
  const lineShown = (frame: ScreenFrame): number => Number(/L(\d+) C/.exec(frame.text)?.[1] ?? -1);
  /** The first row of the screen after its gutter of the numbers of the lines, as a user reads it. */
  const firstRow = (frame: ScreenFrame): string => (frame.text.split("\n")[0] ?? "").slice(frame.text.split("\n")[0]!.lastIndexOf("│") + 1).trimEnd();

  test("j past the last row, then k: the first row of the window does not move; k to the first row of the window, then once more: the window moves to the line of the cursor", { timeout: 120_000 }, async () => {
    isoHome = realpathSync(mkdtempSync(join(tmpdir(), "t912-home-")));
    folder = realpathSync(mkdtempSync(join(tmpdir(), "t912-real-")));
    previousHome = process.env.HOME;
    previousAutosave = process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
    process.env.HOME = isoHome;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    const file = join(folder, "hundred.txt");
    writeFileSync(file, `${Array.from({ length: 100 }, (_, n) => `line ${n + 1}`).join("\n")}\n`, "utf-8");
    // a daemon of the process of the test, on a socket of its own (never the default socket of the machine)
    server = new TmaxServer(testSocketPath("t912-real"), true);
    await server.start();
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    executeTlisp((server as unknown as { editor: Editor }).editor, `(progn (find-file-open "${file}") (cursor-move 0 0) t)`);
    // a terminal of 24 rows: 23 rows of the buffer, one of the mode
    client = startTuiInPty(sockPath, isoHome, COLS, ROWS);
    try {
      await client.waitForFrame((f) => f.text.includes("--NORMAL--"), "the first frame of the client", client.mark());
      await client.takeKeys(); // no key of the test is written before the client takes one
      const press = async (key: string, line: number): Promise<ScreenFrame> => {
        const mark = client!.mark();
        client!.write(key);
        return client!.waitForFrame((f) => lineShown(f) === line, `the cursor on the line ${line}`, mark);
      };
      // the first view of the buffer: the lines 1 to 23
      expect(firstRow(await press("l", 1))).toBe("line 1");
      for (let line = 2; line <= AREA; line++) await press("j", line);
      expect(firstRow(client.frame())).toBe("line 1"); // the cursor is on the last row of the window (the line 23): the first row is still the line 1
      expect(firstRow(await press("j", AREA + 1))).toBe("line 2"); // the view moved by a line
      for (let line = AREA + 2; line <= 36; line++) await press("j", line);
      // the lines 14 to 36
      expect(firstRow(await press("k", 35))).toBe("line 14"); // k once: the first visible row is the same, the cursor one row higher
      for (let line = 34; line >= 14; line--) {
        const shown = await press("k", line);
        expect(firstRow(shown), `k to the line ${line}`).toBe("line 14"); // the cursor walks up the rows: the first row is still the line 14
      }
      // the cursor is on the first row of the window (the line 14)
      expect(firstRow(await press("k", 13))).toBe("line 13"); // then once more: the cursor would leave the window, which moves to its line
    } finally {
      await client.stop();
      await (server as unknown as { shutdown: () => Promise<void> }).shutdown?.();
      restoreClientEnv(previousHome, previousAutosave);
      removeUnder("t912-home-")(isoHome);
      removeUnder("t912-real-")(folder);
    }
  });
});
