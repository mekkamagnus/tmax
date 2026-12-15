/**
 * @file viewport-scroll-wrap.test.ts
 * @description Tests for horizontal scrolling and word wrap display (SPEC-037)
 */

import { describe, test, expect } from "bun:test";
import { captureFrame } from "../../src/render/capture-frame.ts";
import {
  renderBufferLines,
  getVisibleViewportTop,
  getVisibleViewportLeft,
  getCursorScreenOffset,
} from "../../src/frontend/render/buffer-lines.ts";
import { TextBufferImpl } from "../../src/core/buffer.ts";
import type { EditorState } from "../../src/core/types.ts";

function makeState(content: string, opts?: Partial<EditorState>): EditorState {
  const buf = TextBufferImpl.create(content);
  // #334: wrapping derives from the per-buffer visual-line mode; these tests
  // express "this buffer wraps" as config.wordWrap — convert at the seam.
  if (opts?.config?.wordWrap) {
    opts.activeMinorModes = [...(opts.activeMinorModes ?? []), "visual-line"];
  }
  return {
    currentBuffer: buf as any,
    cursorPosition: { line: 0, column: 0 },
    mode: "normal",
    statusMessage: "",
    viewportTop: 0,
    viewportLeft: 0,
    config: { theme: "dark", tabSize: 2, autoSave: false, keyBindings: {}, maxUndoLevels: 100, showLineNumbers: false, relativeLineNumbers: false, wordWrap: false },
    commandLine: "",
    mxCommand: "",
    currentFilename: "test.txt",
    ...opts,
  };
}

// Helper to strip ANSI escape sequences for assertions
function stripAnsi(s: string): string {
  return s.replace(/\x1b\[[0-9;]*m/g, "");
}

// #497: a row that does not fit its window is cut without dots, and a scrolled row carries no mark at its
// edges while the edge marks are off (`«` and `»` were drawn before). A cursor outside the window makes the
// window follow it (Neovim's curs_columns), so the cursor is put inside the window in these rows.
describe("Horizontal scroll: rendering", () => {
  test("viewportLeft=0: a long line fills the row, without dots", () => {
    const longLine = "a".repeat(200);
    const state = makeState(longLine, { viewportLeft: 0 });
    const lines = renderBufferLines(state, 80, 24);
    expect(lines.length).toBe(24);
    const first = stripAnsi(lines[0]!);
    expect(first).toBe("a".repeat(80));
  });

  test("viewportLeft > 0 slices line from offset, with no mark at the edge", () => {
    const longLine = "abcdefghij".repeat(20); // 200 chars
    const state = makeState(longLine, { viewportLeft: 10, cursorPosition: { line: 0, column: 50 } });
    const lines = renderBufferLines(state, 80, 24);
    const first = stripAnsi(lines[0]!);
    expect(first.startsWith("«")).toBe(false);
    // Offset 10 should skip the first "abcdefghij" and show from the second repetition
    expect(first).toBe(longLine.slice(10, 90));
  });

  test("the edge marks off: neither < nor > is drawn on a scrolled row", () => {
    const longLine = "x".repeat(200);
    const state = makeState(longLine, { viewportLeft: 40, cursorPosition: { line: 0, column: 60 } });
    const first = stripAnsi(renderBufferLines(state, 80, 24)[0]!);
    expect(first).toBe("x".repeat(80));
  });

  test("the edge marks on: < over the first character of a scrolled row and > in the last cell", () => {
    const state = makeState("x".repeat(200), { viewportLeft: 40, cursorPosition: { line: 0, column: 60 }, activeMinorModes: ["edge-marks"] });
    const first = stripAnsi(renderBufferLines(state, 80, 24)[0]!);
    expect(first).toBe("<" + "x".repeat(78) + ">");
  });

  test("CJK characters offset correctly with viewportLeft", () => {
    // CJK chars are width 2
    const line = "你好世界" + "a".repeat(100);
    // "世界" starts at visual offset 4
    const whole = stripAnsi(renderBufferLines(makeState(line, { viewportLeft: 4, cursorPosition: { line: 0, column: 4 } }), 80, 24)[0]!);
    expect(whole.startsWith("世界")).toBe(true);
    // a cut that falls inside the wide character 好 (cells 2 and 3) drops it: a `<` stands on the cell it leaves
    const cut = stripAnsi(renderBufferLines(makeState(line, { viewportLeft: 3, cursorPosition: { line: 0, column: 4 } }), 80, 24)[0]!);
    expect(cut.startsWith("<世界")).toBe(true);
  });

  test("a short line with the cursor at its start: the window comes back to the cursor", () => {
    const shortLine = "hi";
    const state = makeState(shortLine, { viewportLeft: 50 });
    const lines = renderBufferLines(state, 80, 24);
    const first = stripAnsi(lines[0]!);
    expect(first.trim()).toBe("hi");
  });
});

describe("Horizontal scroll: auto-scroll", () => {
  test("getVisibleViewportLeft clamps when cursor is left of viewport", () => {
    const state = makeState("test", {
      cursorPosition: { line: 0, column: 0 },
      viewportLeft: 20,
    });
    const result = getVisibleViewportLeft(state, 80);
    expect(result).toBe(0);
  });

  test("getVisibleViewportLeft clamps when cursor is right of viewport", () => {
    const state = makeState("test", {
      cursorPosition: { line: 0, column: 100 },
      viewportLeft: 0,
    });
    const result = getVisibleViewportLeft(state, 80);
    expect(result).toBe(21); // 100 - 80 + 1
  });

  test("getVisibleViewportLeft returns unchanged when cursor is visible", () => {
    const state = makeState("test", {
      cursorPosition: { line: 0, column: 40 },
      viewportLeft: 10,
    });
    const result = getVisibleViewportLeft(state, 80);
    expect(result).toBe(10);
  });
});

describe("Horizontal scroll: cursor screen offset", () => {
  test("getCursorScreenOffset accounts for viewportLeft", () => {
    const state = makeState("test", {
      cursorPosition: { line: 0, column: 25 },
      viewportLeft: 20,
    });
    const offset = getCursorScreenOffset(state, 24, 80);
    // 25 - 20 for the scroll; no mark before the text (#497: before, a `«` took the first cell, #382).
    expect(offset.col).toBe(5);
    expect(offset.row).toBe(0);
  });

  test("a cursor left of the window brings the window back to it: the hardware cursor is on the first cell", () => {
    const state = makeState("test", {
      cursorPosition: { line: 0, column: 5 },
      viewportLeft: 20,
    });
    const offset = getCursorScreenOffset(state, 24, 80);
    // #497: the window scrolls back by the fifteen cells between them: the first visible column is the
    // cursor's (before, the block was clamped to the `«` of a row that showed nothing of the line).
    expect(getVisibleViewportLeft(state, 80)).toBe(5);
    expect(offset.col).toBe(0);
  });
});

describe("Word wrap: rendering", () => {
  test("long line wraps across multiple screen rows", () => {
    const longLine = "a".repeat(200);
    const state = makeState(longLine, {
      config: { theme: "dark", tabSize: 2, autoSave: false, keyBindings: {}, maxUndoLevels: 100, showLineNumbers: false, relativeLineNumbers: false, wordWrap: true },
    });
    const lines = renderBufferLines(state, 80, 24);
    // 200 chars in 80-wide terminal = 3 rows (80+80+40)
    const first3 = [stripAnsi(lines[0]!), stripAnsi(lines[1]!), stripAnsi(lines[2]!)];
    // All three should be 'a' characters (possibly with padding)
    expect(first3[0]!.trim().length).toBeGreaterThan(0);
    expect(first3[1]!.trim().length).toBeGreaterThan(0);
    expect(first3[2]!.trim().length).toBeGreaterThan(0);
  });

  test("short line does not wrap", () => {
    const shortLine = "hello";
    const state = makeState(shortLine, {
      config: { theme: "dark", tabSize: 2, autoSave: false, keyBindings: {}, maxUndoLevels: 100, showLineNumbers: false, relativeLineNumbers: false, wordWrap: true },
    });
    const lines = renderBufferLines(state, 80, 24);
    const first = stripAnsi(lines[0]!);
    expect(first.trim()).toContain("hello");
  });

  test("word wrap forces viewportLeft to 0", () => {
    const longLine = "a".repeat(200);
    const state = makeState(longLine, {
      viewportLeft: 50,
      config: { theme: "dark", tabSize: 2, autoSave: false, keyBindings: {}, maxUndoLevels: 100, showLineNumbers: false, relativeLineNumbers: false, wordWrap: true },
    });
    const lines = renderBufferLines(state, 80, 24);
    const first = stripAnsi(lines[0]!);
    // Should NOT have « indicator — wrap mode ignores viewportLeft
    expect(first).not.toContain("\u00AB");
  });

  test("CJK characters wrap correctly without splitting", () => {
    // 40 CJK chars = 80 visual width, fills exactly one row
    const line = "你".repeat(41); // 41 * 2 = 82 visual width
    const state = makeState(line, {
      config: { theme: "dark", tabSize: 2, autoSave: false, keyBindings: {}, maxUndoLevels: 100, showLineNumbers: false, relativeLineNumbers: false, wordWrap: true },
    });
    const lines = renderBufferLines(state, 80, 24);
    const first = stripAnsi(lines[0]!);
    const second = stripAnsi(lines[1]!);
    expect(first).toContain("你");
    expect(second.trim()).toContain("你");
  });

  test("toggling wordWrap off restores the cut without wrap", () => {
    const longLine = "a".repeat(200);
    const state = makeState(longLine, {
      config: { theme: "dark", tabSize: 2, autoSave: false, keyBindings: {}, maxUndoLevels: 100, showLineNumbers: false, relativeLineNumbers: false, wordWrap: false },
    });
    const lines = renderBufferLines(state, 80, 24);
    const first = stripAnsi(lines[0]!);
    // Truncation mode: the row is the first 80 characters, without dots (#497: before, 77 and `...`)
    expect(first).toBe("a".repeat(80));
    // Should only occupy one screen row for this line
    const second = stripAnsi(lines[1]!);
    expect(second.trim()).toBe("~");
  });
});

describe("Word wrap: cursor placement", () => {
  test("cursor on wrapped line appears at correct screen row", () => {
    const longLine = "a".repeat(200);
    // Cursor at column 100 (second wrapped row)
    const state = makeState(longLine, {
      cursorPosition: { line: 0, column: 100 },
      config: { theme: "dark", tabSize: 2, autoSave: false, keyBindings: {}, maxUndoLevels: 100, showLineNumbers: false, relativeLineNumbers: false, wordWrap: true },
    });
    const lines = renderBufferLines(state, 80, 24);
    // The block cursor should be on the second screen row (lines[1])
    const secondRow = lines[1]!;
    // Block cursor adds ANSI escapes, so check for the inverted character
    expect(secondRow).toContain("\x1b[");
  });

  test("getCursorScreenOffset with wrap mode uses no horizontal offset", () => {
    const longLine = "a".repeat(200);
    const state = makeState(longLine, {
      cursorPosition: { line: 0, column: 40 },
      config: { theme: "dark", tabSize: 2, autoSave: false, keyBindings: {}, maxUndoLevels: 100, showLineNumbers: false, relativeLineNumbers: false, wordWrap: true },
    });
    const offset = getCursorScreenOffset(state, 24, 80);
    expect(offset.row).toBe(0);
    // cursor column 40, viewportLeft 0 → screen col 40
    expect(offset.col).toBe(40);
  });
});

describe("captureFrame integration", () => {
  test("captureFrame with viewportLeft produces output", () => {
    const longLine = "a".repeat(200);
    const state = makeState(longLine, { viewportLeft: 40 });
    const frame = captureFrame(state, 80, 24);
    expect(frame.length).toBeGreaterThan(0);
  });

  test("captureFrame with wordWrap produces output", () => {
    const longLine = "a".repeat(200);
    const state = makeState(longLine, {
      config: { theme: "dark", tabSize: 2, autoSave: false, keyBindings: {}, maxUndoLevels: 100, showLineNumbers: false, relativeLineNumbers: false, wordWrap: true },
    });
    const frame = captureFrame(state, 80, 24);
    expect(frame.length).toBeGreaterThan(0);
  });
});
