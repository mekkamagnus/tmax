/**
 * @file wire-window-449.test.ts
 * @description #449, M5 of RFC-054: the rows a client receives begin where the window of the client begins.
 *
 * The daemon sends the rows of a window, not the buffer (`editorStateToJson`). The editor keeps a top of the
 * viewport that a command which moves the cursor does not move: every renderer finds the top it draws from on the
 * fly, from the cursor. A window that began at the top the editor kept held lines a client no longer drew, and
 * the rows near the cursor were not on the wire: after `G` the screen of a client was blank.
 *
 * What is read: the frame a client draws from the wire (`jsonToEditorState` then `captureFrame`, the renderer the
 * TUI client mirrors) against the frame the capture draws from the whole state. The two are the same frame, row
 * for row, for the text. The states are built as the editor left them before #912 (the top it keeps at 0 after a command
 * moved the cursor; since #912 a KEY makes it hold the top a renderer draws from, the rows at the end of the file)
 * and as a buffer switch leaves them (the cursor inside the window it keeps).
 *
 * Every row of the buffer area of a client is read, its last row too: the row the client writes a message on is
 * the last row of the window on the wire (#449, O-1). And the rows past the end of a short buffer are the filler
 * of the end of the buffer on a client, as in the capture (#449, O-2).
 */

import { describe, expect, test } from "bun:test";
import type { Editor } from "../../src/editor/editor.ts";
import type { EditorState } from "../../src/core/types.ts";
import { TextBufferImpl } from "../../src/core/buffer.ts";
import { captureFrame } from "../../src/render/capture-frame.ts";
import { DEFAULT_RENDER_HEIGHT, editorStateToJson, jsonToEditorState, wireWindowTop } from "../../src/server/serialize.ts";
import { getWrappedViewportTop, wordWrapActive } from "../../src/frontend/render/buffer-lines.ts";
import { plainText } from "../helpers/ansi-cells.ts";
import { createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";

const D = "editor/commands/describe";

type Kind = "short" | "prose" | "walls" | "mixed" | "wide";

/** A buffer of `n` lines of one kind; its last line carries a mark. */
function content(kind: Kind, n: number): string[] {
  const words = ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel", "india", "juliet"];
  const out: string[] = [];
  for (let i = 0; i < n - 1; i++) {
    if (kind === "short") out.push(`line ${i} of the buffer`);
    else if (kind === "walls") out.push(`L${i} ${"x".repeat(200)}`);
    else if (kind === "mixed") out.push(i % 7 === 3 ? `${"y".repeat(150)} ${i}` : `line ${i} ${words.slice(0, (i % 5) + 1).join(" ")}`);
    else if (kind === "wide") out.push(`L${i} ${"界".repeat(30 + (i % 4) * 10)}`);
    else {
      const parts: string[] = [`L${i}`];
      let w = 0;
      while (w < 88) { parts.push(words[(i + w) % words.length]!); w += 7; }
      out.push(parts.join(" "));
    }
  }
  out.push(`L${n - 1} LAST-LINE-${n} end of buffer`);
  return out;
}

/** A state as the editors leave it: `storedTop` is the top the editor keeps, the cursor is where a command put it. */
function stateOf(lines: string[], wrap: boolean, cursorLine: number, storedTop: number): EditorState {
  return {
    currentBuffer: TextBufferImpl.create(lines.join("\n")),
    cursorPosition: { line: cursorLine, column: 0 },
    mode: "normal",
    statusMessage: "",
    viewportTop: storedTop,
    viewportLeft: 0,
    config: { theme: "dark", tabSize: 2, autoSave: false, keyBindings: {}, maxUndoLevels: 100, showLineNumbers: true, relativeLineNumbers: false, wordWrap: wrap },
    activeMinorModes: wrap ? ["visual-line"] : [],
    commandLine: "",
    mxCommand: "",
    currentFilename: "notes.md",
  } as unknown as EditorState;
}

/**
 * The frame a client draws from the wire, and the frame the capture draws from the whole state: their text, each
 * without the last row of its buffer area (the row of the message, see the head of the file). A frame here is the
 * rows of the buffer area and the status line: no tab bar, no minibuffer.
 */
function frames(state: EditorState, cols: number, rows: number, path: "frame" | "default" = "frame") {
  const wire = path === "frame" ? editorStateToJson(state, rows - 2, cols) : editorStateToJson(state);
  // every row of the frame: the buffer area, its last row included, and the status line
  const read = (s: EditorState): string[] => captureFrame(s, cols, rows).map(plainText);
  return { wire, client: read(jsonToEditorState(wire)), capture: read(state) };
}

const differing = (client: string[], capture: string[]): { client: string; capture: string }[] =>
  client.map((row, i) => ({ client: row, capture: capture[i] ?? "<no row>" })).filter((r) => r.client !== r.capture).slice(0, 3);

describe("#449 (M5): the window on the wire begins where the window of a client begins", () => {
  test("wireWindowTop: the cursor below the window the editor keeps gives the top a client draws from, one line above", () => {
    const lines = content("short", 300);
    // as a command that moves the cursor leaves the editor: the top it keeps is 0
    const afterG = stateOf(lines, false, 299, 0);
    // a client of 30 rows has a buffer area of 29 rows: its window is the lines 271 to 299, and so is the wire's
    expect({ top: wireWindowTop(afterG, 28, 100), first: editorStateToJson(afterG, 28, 100).visibleLines[0] }).toEqual({ top: 271, first: "line 271 of the buffer" });
    const after40j = stateOf(lines, false, 40, 0);
    expect(wireWindowTop(after40j, 28, 100)).toBe(12);
  });

  test("wireWindowTop: the cursor inside the window the editor keeps leaves the window where it is", () => {
    const lines = content("short", 300);
    const inside = stateOf(lines, false, 110, 100);
    const wire = editorStateToJson(inside, 28, 100);
    expect({ top: wire.viewportTop, first: wire.visibleLines[0], rows: wire.visibleLines.length }).toEqual({ top: 100, first: "line 100 of the buffer", rows: 29 }); // the 28 rows and the row of the message (O-1)
  });

  test("O-1: with the cursor inside the window the editor keeps, the wire carries the row of the message of a client too", () => {
    const lines = content("short", 300);
    const wire = editorStateToJson(stateOf(lines, false, 110, 100), 28, 100);
    // the buffer area of a client of 30 rows has 29 rows: the lines 100 to 128
    expect({ top: wire.viewportTop, rows: wire.visibleLines.length, last: wire.visibleLines.at(-1) }).toEqual({ top: 100, rows: 29, last: "line 128 of the buffer" });
  });

  test("wireWindowTop: the cursor above the window the editor keeps begins the window with its line", () => {
    const lines = content("short", 300);
    const above = stateOf(lines, false, 5, 100);
    expect(wireWindowTop(above, 28, 100)).toBe(5);
  });

  test("the first line is never cut: the window never begins above line 0", () => {
    const lines = content("short", 300);
    expect(wireWindowTop(stateOf(lines, false, 0, 0), 28, 100)).toBe(0);
    expect(wireWindowTop(stateOf(lines, false, 3, 0), 28, 100)).toBe(0);
    const tiny = content("short", 4);
    expect(wireWindowTop(stateOf(tiny, false, 3, 0), 28, 100)).toBe(0);
  });

  test("under wrap the top counts the rows of the lines, as a client does", () => {
    // each line is a wall of 204 characters, more rows than one at 100 columns
    const lines = content("walls", 60);
    const state = stateOf(lines, true, 40, 0);
    const wire = editorStateToJson(state, 22, 100);
    // measured (2026-12-14): the top the renderer computes for a window of 23 rows is the line 36, where the rows
    // of the lines 36 to 40 fit. By lines alone the top would be the line 18
    expect({ top: wire.viewportTop, ofTheRenderer: getWrappedViewportTop(state, 23, 100), byLines: wireWindowTop(state, 22, undefined) })
      .toEqual({ top: 36, ofTheRenderer: 36, byLines: 18 });
  });

  test("without wrap the window runs through the line of the cursor", () => {
    const lines = content("short", 300);
    const wire = editorStateToJson(stateOf(lines, false, 299, 0), 28, 100);
    // measured (2026-12-14): the lines 271 to 299 are 29 rows, the buffer area of a client; the row of the
    // message adds none here, the cursor being on the last line of the buffer
    expect({ top: wire.viewportTop, rows: wire.visibleLines.length, last: wire.visibleLines.at(-1) }).toEqual({ top: 271, rows: 29, last: "L299 LAST-LINE-300 end of buffer" });
  });

  test("the cost stays that of a window: the rows on the wire are bounded by the rows of the screen, under wrap and without", () => {
    for (const kind of ["short", "prose", "walls", "mixed", "wide"] as const) {
      for (const wrap of [false, true]) {
        for (const cursor of [0, 1, 30, 199, 299]) {
          const wire = editorStateToJson(stateOf(content(kind, 300), wrap, cursor, 0), 28, 80);
          expect({ kind, wrap, cursor, rows: wire.visibleLines.length <= 6 * 28 + 3 }).toEqual({ kind, wrap, cursor, rows: true });
        }
      }
    }
  });

  test("the frame of a client is the frame of the capture: five kinds of buffer, with and without wrap, five sizes, cursors and tops as the editor leaves them", () => {
    const SIZES: [number, number][] = [[24, 80], [30, 100], [40, 120], [50, 200], [10, 60]];
    const cells: { cell: string; wrong: { client: string; capture: string }[]; ownLines: boolean }[] = [];
    let count = 0;
    for (const kind of ["short", "prose", "walls", "mixed", "wide"] as const) {
      const lines = content(kind, 300);
      const last = 299;
      for (const wrap of [false, true]) {
        for (const [rows, cols] of SIZES) {
          for (const [cursor, storedTop, left] of [[0, 0, "the top it keeps at 0"], [3, 0, "the top it keeps at 0"], [299, 0, "the top it keeps at 0"], [150, 0, "the top it keeps at 0"], [1, 0, "the top it keeps at 0"], [298, 0, "the top it keeps at 0"]] as const) {
            for (const path of ["frame", "default"] as const) {
              if (path === "default" && (rows !== 24 || cols !== 80)) continue; // the path without a terminal has its 22 rows
              count++;
              const { wire, client, capture } = frames(stateOf(lines, wrap, cursor, storedTop), cols, rows, path);
              const wrong = differing(client, capture);
              // every line the wire holds is the line of the buffer at its number
              // (a row past the end of the buffer is empty on the wire)
              const text = wire.visibleLines.map((row, i) => row === (lines[wire.viewportTop + i] ?? ""));
              cells.push({ cell: `${kind} wrap=${wrap} ${rows}x${cols} cursor=${cursor} ${left} ${path}`, wrong, ownLines: text.every(Boolean) });
            }
          }
        }
      }
    }
    // as a buffer switch leaves the editor: the cursor inside the window it keeps, and above and below it
    for (const wrap of [false, true]) {
      for (const [rows, cols] of SIZES) {
        for (const [cursor, storedTop] of [[100, 100], [150, 100], [110, 160], [200, 100], [90, 100]] as const) {
          for (const kind of ["short", "prose"] as const) {
            count++;
            const lines = content(kind, 300);
            const { wire, client, capture } = frames(stateOf(lines, wrap, cursor, storedTop), cols, rows);
            const wrong = differing(client, capture);
            const text = wire.visibleLines.map((row, i) => row === (lines[wire.viewportTop + i] ?? ""));
            cells.push({ cell: `${kind} wrap=${wrap} ${rows}x${cols} cursor=${cursor} top=${storedTop} frame`, wrong, ownLines: text.every(Boolean) });
          }
        }
      }
    }
    // the first block: five kinds, with and without wrap, each six cursors at five sizes on the path of a frame and
    // six cursors at 24 by 80 on the path without a terminal; the second: two kinds, with and without wrap, five
    // cursors and tops at five sizes
    expect(count).toBe(5 * 2 * (6 * 5 + 6) + 2 * 5 * 5 * 2);
    expect(cells.filter((c) => c.wrong.length > 0 || !c.ownLines)).toEqual([]);
  }, 120_000);

  test("the path without a terminal (22 rows): the frame of a client of 24 rows is the frame of the capture, with and without wrap, at two widths", () => {
    for (const wrap of [false, true]) {
      for (const cols of [80, 40]) {
        for (const cursor of [0, 60, 299]) {
          const { client, capture } = frames(stateOf(content("prose", 300), wrap, cursor, 0), cols, 24, "default");
          expect({ wrap, cols, cursor, wrong: differing(client, capture) }).toEqual({ wrap, cols, cursor, wrong: [] });
        }
      }
    }
    expect(DEFAULT_RENDER_HEIGHT).toBe(22);
  });

  test("O-2: a short buffer — the rows past its end are the filler of the end of the buffer on a client, as in the capture", () => {
    for (const wrap of [false, true]) {
      for (const n of [1, 2, 30, 60]) {
        for (const cursor of [0, n - 1]) {
          for (const [cols, rows] of [[100, 30], [80, 24]] as const) {
            const state = stateOf(content("prose", n), wrap, cursor, 0);
            const { client, capture } = frames(state, cols, rows);
            // the wire knows the lines of the buffer, not the rows it carries
            const count = jsonToEditorState(editorStateToJson(state, rows - 2, cols)).currentBuffer!.getLineCount();
            expect(count?._tag === "Right" ? count.right : count).toBe(n);
            // the frame of a client is the frame of the capture, the last row of the buffer area included (O-1)
            // and the filler of the end of the buffer included (O-2)
            expect({ n, wrap, cursor, rows, wrong: differing(client, capture) }).toEqual({ n, wrap, cursor, rows, wrong: [] });
            if (n <= 2) expect(client.some((row) => /~ ~/.test(row))).toBe(true); // the filler is on the screen of a client
          }
        }
      }
    }
  });
});

describe("#449 (M5): on a real editor, the frame a client draws after keys that move the cursor", () => {
  const text = (ed: Editor, form: string): string => String((executeTlisp(ed, form) as { value?: unknown }).value);
  const frameOf = (ed: Editor, cols: number, rows: number): string[] =>
    captureFrame(jsonToEditorState(editorStateToJson(ed.getState(), rows - 2, cols)), cols, rows).map(plainText).map((row) => row.replace(/^ *[~\d]+ *│/, "").trimEnd());

  test("40j in a plain buffer of 300 lines: the frame of a client is the frame of the capture, and it holds the lines around the cursor", async () => {
    const ed = await createStartedEditor(Array.from({ length: 300 }, (_, n) => `line ${n} of the buffer`).join("\n"));
    for (const key of ["4", "0", "j"]) await ed.handleKey(key);
    // #912: after a key the editor holds the top a renderer draws from: 23 rows on the terminal of the fixture (80 by 24), the cursor on the last of them
    expect({ cursor: ed.getState().cursorPosition.line, topTheEditorKeeps: ed.getState().viewportTop }).toEqual({ cursor: 40, topTheEditorKeeps: 18 });
    const { wire, client, capture } = frames(ed.getState(), 100, 30);
    expect({ wrong: differing(client, capture), top: wire.viewportTop }).toEqual({ wrong: [], top: 18 });
    // the buffer area of a client of 30 rows has 29 rows, the lines 18 to 46; the row of its message is the last
    const all = frameOf(ed, 100, 30);
    expect({ first: all[0], aboveTheMessageRow: all[27], onTheMessageRow: all[28], has17: all.includes("line 17 of the buffer"), has47: all.includes("line 47 of the buffer") })
      .toEqual({ first: "line 18 of the buffer", aboveTheMessageRow: "line 45 of the buffer", onTheMessageRow: "line 46 of the buffer", has17: false, has47: false });
    await ed.handleKey("G");
    expect({ cursor: ed.getState().cursorPosition.line, topTheEditorKeeps: ed.getState().viewportTop }).toEqual({ cursor: 299, topTheEditorKeeps: 277 });
    const end = frames(ed.getState(), 100, 30);
    expect({ wrong: differing(end.client, end.capture), top: end.wire.viewportTop, last: frameOf(ed, 100, 30).includes("line 299 of the buffer") })
      .toEqual({ wrong: [], top: 277, last: true });
  });

  test("G on the page of a mode (it wraps): the last rows of the page are on the screen of a client, and its frame is the frame of the capture", async () => {
    const ed = await createStartedEditor("one\ntwo\nthree\n");
    executeTlisp(ed, `(${D}/describe-mode)`);
    const count = Number(text(ed, "(buffer-line-count)"));
    const last = text(ed, "(buffer-line (- (buffer-line-count) 1))");
    const above = text(ed, "(buffer-line (- (buffer-line-count) 2))");
    expect(count).toBeGreaterThan(200);
    expect(last).toMatch(/^Keys of other major modes: \d+\s+\(v shows them\)$/);
    expect(wordWrapActive(ed.getState())).toBe(true);
    await ed.handleKey("G");
    // #912: the top the editor keeps is the top a renderer of its own terminal (80 by 24: 23 rows) draws from under wrap.
    // The top as drawn is found from the FIRST line (a state whose top is 0): the one that leaves the rows of the
    // cursor's line on the last rows — asked of the top the editor keeps, the rule would answer that top itself
    expect({ cursor: ed.getState().cursorPosition.line, topTheEditorKeeps: ed.getState().viewportTop })
      .toEqual({ cursor: count - 1, topTheEditorKeeps: getWrappedViewportTop({ ...ed.getState(), viewportTop: 0 }, 23, 80) });
    expect(ed.getState().viewportTop).toBeGreaterThan(0);
    const { wire, client, capture } = frames(ed.getState(), 100, 30);
    expect({ wrong: differing(client, capture), top: wire.viewportTop, rows: wire.visibleLines.length <= 6 * 28 + 3 }).toEqual({ wrong: [], top: expect.any(Number), rows: true });
    // the last row of the page and the row above it are on the screen; a row of the page that wraps is found by
    // the first words of its row
    const all = frameOf(ed, 100, 30);
    expect({ last: all.some((row) => row.startsWith(last.slice(0, 24))), above: all.some((row) => row.startsWith(above.slice(0, 24))) })
      .toEqual({ last: true, above: true });
  });
});
