import { describe, test, expect } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createTerminalScreen, DEFAULT_HISTORY_LIMIT, type TerminalScreen } from "../../src/core/terminal-screen.ts";

/**
 * #681 — the lines a terminal keeps: each row that leaves the top of the primary screen is kept as it was drawn,
 * and the view is drawn from what is kept and from the live screen.
 *
 * What is proved, on the captures of `test/fixtures/terminal-681/` (the raw bytes of a pseudo-terminal; no agent
 * runs in a row):
 * 1. THE CAPTURE: the raw bytes of one session of a coding agent, and what that agent does.
 * 2. What is kept: a row as it was drawn (its text, its runs of style, the flag of the width, its width); nothing
 *    on the alternate screen; the width each row was drawn at after a change of the size of the terminal.
 * 3. The line the program wrote: rows the width wrapped are one line, with the places where the rows ended.
 * 4. The limit.
 */

const FIXTURES = join(import.meta.dir, "../fixtures/terminal-681");
const rawOf = (name: string): string => readFileSync(join(FIXTURES, `${name}.raw`), "utf8");
/** The colours a frame starts from when a program reverses video on cells of the default colours. */
const DEFAULTS = { fg: "#abb2bf", bg: "#282c34" };
const plain = (cells: { char: string }[]): string => cells.map((c) => c.char).join("").trimEnd();
/** The text of each line of the view, and where its rows ended. */
const shapeOf = (t: TerminalScreen, from = 0, count = t.lineCount()): { text: string; breaks: number[] }[] =>
  t.viewLines(from, count).map((line) => ({ text: line.text, breaks: line.breaks }));
const textsOf = (t: TerminalScreen): string[] => shapeOf(t).map((line) => line.text);

describe("#681 — the capture of a session of a coding agent", () => {
  test("THE CAPTURE: the raw bytes are in the tree, whole and without a token; the agent draws on the alternate screen and repaints in place", () => {
    expect(existsSync(join(FIXTURES, "agent-claude-code.raw"))).toBe(true);
    const raw = rawOf("agent-claude-code");
    // more than 30,000 bytes of one session; the one place where the program printed a part of a key is neutral
    expect(Buffer.byteLength(raw, "utf8")).toBeGreaterThan(30_000);
    expect(raw.split("REDACTED-TERM681-XXX").length - 1).toBe(1);
    expect(raw).not.toContain("sk-ant-");
    // what the agent does: the alternate screen is switched on after its pages of a first run and off at its end
    const on = raw.indexOf("\x1b[?1049h");
    const off = raw.indexOf("\x1b[?1049l");
    expect(on).toBeGreaterThan(7_000);
    expect(on).toBeLessThan(9_000);
    expect(off).toBeGreaterThan(30_000);
    expect(off).toBeGreaterThan(on);
    // it repaints in place: it moves its cursor up and down far more often than it feeds a line
    expect((raw.match(/\x1b\[\d*A/g) ?? []).length).toBeGreaterThan(20);
    expect((raw.match(/\x1b\[\d*B/g) ?? []).length).toBeGreaterThan(300);
  });

  test("THE CAPTURE replayed: 8 rows left the top of the primary screen (the pages of a first run) and none of the alternate screen", () => {
    const raw = rawOf("agent-claude-code");
    const t = createTerminalScreen(30, 100, DEFAULT_HISTORY_LIMIT, DEFAULTS);
    const on = raw.indexOf("\x1b[?1049h");
    const off = raw.indexOf("\x1b[?1049l");
    t.feed(raw.slice(0, on));
    const beforeTheAgent = t.keptCount();
    t.feed(raw.slice(on, off));
    // while the agent drew its whole conversation nothing was kept: the alternate screen has no lines above
    expect(t.keptCount()).toBe(beforeTheAgent);
    t.feed(raw.slice(off));
    expect(beforeTheAgent).toBe(8);
    expect(t.keptCount()).toBe(8);
    // the view shows what the agent left on the primary screen after what was kept before it
    expect(t.lineCount()).toBeGreaterThan(8);
  });
});

describe("#681 — what is kept: a row as it was drawn", () => {
  test("a row that leaves the top of the screen is kept once: its text, no run of style, not ended by the width, the width of the terminal", () => {
    const t = createTerminalScreen(3, 10, 100, DEFAULTS);
    t.feed("one\r\ntwo\r\nthree\r\n");
    expect(t.keptCount()).toBe(0);
    t.feed("\r\n");
    expect(t.keptCount()).toBe(1);
    const [row] = t.keptRows(0, 1);
    expect(row.text).toBe("one");
    expect(row.runs).toEqual([]);
    expect(row.wrapped).toBe(false);
    expect(row.width).toBe(10);
  });

  test("the colours survive as they were written: the palette, the truecolour, bold, italic, underline; a trailing blank is kept when it carries a background and dropped otherwise", () => {
    const t = createTerminalScreen(2, 20, 100, DEFAULTS);
    t.feed("\x1b[31mred\x1b[0m plain \x1b[1;44mb\x1b[0m\r\n");
    t.feed("\x1b[38;2;10;20;30m\x1b[3m\x1b[4mt\x1b[0m\r\n");
    t.feed("\x1b[44mab    \x1b[0m   \r\n");
    t.feed("\r\n\r\n");
    const [a, b, c] = t.keptRows(0, 3);
    expect(a!.text).toBe("red plain b");
    expect(a!.runs).toEqual([
      { from: 0, to: 3, style: { fg: "#cd0000" } },
      { from: 9, to: 10, style: { bold: true, bg: "#0000cd" } },
    ]);
    expect(b!.text).toBe("t");
    expect(b!.runs).toEqual([{ from: 0, to: 1, style: { fg: "#0a141e", italic: true, underline: true } }]);
    // the blanks the background painted are kept, the default blanks after the reset are not
    expect(c!.text).toBe("ab    ");
    expect(c!.runs).toEqual([{ from: 0, to: 6, style: { bg: "#0000cd" } }]);
  });

  test("a reversed cell of the default colours has the background as its colour and the colour as its background", () => {
    const t = createTerminalScreen(2, 20, 100, DEFAULTS);
    t.feed("\x1b[7mrv\x1b[0m\r\n\r\n");
    expect(t.keptRows(0, 1)[0]!.runs).toEqual([{ from: 0, to: 2, style: { fg: "#282c34", bg: "#abb2bf" } }]);
  });

  test("a wide character is one character of the text: its continuation cell is not a space", () => {
    const t = createTerminalScreen(2, 40, 100, DEFAULTS);
    t.feed("wide: 日本語 🚀 end\r\n\r\n");
    expect(t.keptRows(0, 1)[0]!.text).toBe("wide: 日本語 🚀 end");
  });

  test("nothing is kept on the alternate screen: less and top switch it on from their first byte and off at their last", () => {
    for (const name of ["less-repaint", "top-repaint"]) {
      const raw = rawOf(name);
      const t = createTerminalScreen(30, 100, DEFAULT_HISTORY_LIMIT, DEFAULTS);
      t.feed(raw);
      expect(t.keptCount()).toBe(0);
      // what less drew is the live part of the view while it is on
      const less = createTerminalScreen(30, 100, DEFAULT_HISTORY_LIMIT, DEFAULTS);
      less.feed(raw.slice(0, raw.length - 40));
      expect(textsOf(less).join("\n")).toContain("line ");
    }
  });

  test("a loop that repaints in place on the primary screen keeps what had left the screen before it, and each row is the row the screen drew", () => {
    const raw = rawOf("spinner-repaint");
    const t = createTerminalScreen(30, 100, DEFAULT_HISTORY_LIMIT, DEFAULTS);
    t.feed(raw);
    const drew = t.screen.scrollback.map(plain);
    expect(drew.length).toBeGreaterThan(0);
    expect(t.keptCount()).toBe(drew.length);
    expect(t.keptRows(0, t.keptCount()).map((row) => row.text)).toEqual(drew);
  });
});

describe("#681 — the captures: the rows kept are the rows the screen drew", () => {
  test("a shell that prints in order: every row that left the top is kept, equal to the row the screen drew", () => {
    const raw = rawOf("shell-in-order");
    const t = createTerminalScreen(30, 100, DEFAULT_HISTORY_LIMIT, DEFAULTS);
    t.feed(raw);
    const drew = t.screen.scrollback.map(plain);
    expect(drew.length).toBeGreaterThan(150);
    expect(t.keptCount()).toBe(drew.length);
    expect(t.keptRows(0, t.keptCount()).map((row) => row.text)).toEqual(drew);
  });

  test("after a change of the size of the terminal every kept row keeps the width it was drawn at", () => {
    const raw = rawOf("resize");
    const marks = JSON.parse(readFileSync(join(FIXTURES, "resize.marks.json"), "utf8")) as { cols: number; rows: number; resizes: { at: number; cols: number; rows: number }[] };
    const t = createTerminalScreen(marks.rows, marks.cols, DEFAULT_HISTORY_LIMIT, DEFAULTS);
    let at = 0;
    for (const change of marks.resizes) {
      t.feed(raw.slice(at, change.at));
      at = change.at;
      t.resize(change.cols, change.rows);
    }
    t.feed(raw.slice(at));
    const widths = new Set(t.keptRows(0, t.keptCount()).map((row) => row.width));
    expect([...widths].sort((a, b) => a - b)).toEqual([60, 100, 120]);
    // a row drawn at 60 columns is not padded to the 120 of the end of the capture
    for (const row of t.keptRows(0, t.keptCount())) expect(row.text.length).toBeLessThanOrEqual(row.width);
  });
});

describe("#681 — the line the program wrote: rows the width wrapped are one line, drawn where its rows ended", () => {
  test("a line the width wrapped over two rows is one line that leaves the screen, with the place where the rows ended", () => {
    const t = createTerminalScreen(3, 10, 100, DEFAULTS);
    t.feed("0123456789ABCDEF\r\nx\r\ny\r\n");
    expect(shapeOf(t)).toEqual([
      { text: "0123456789ABCDEF", breaks: [10] },
      { text: "x", breaks: [] },
      { text: "y", breaks: [] },
    ]);
  });

  test("on the live screen too: the line grows with what the program writes, and the rows end where they ended on the screen", () => {
    const t = createTerminalScreen(3, 10, 100, DEFAULTS);
    t.feed("0123456789ABCDEF");
    expect(shapeOf(t)).toEqual([{ text: "0123456789ABCDEF", breaks: [10] }]);
    t.feed("GHIJ");
    expect(shapeOf(t)).toEqual([{ text: "0123456789ABCDEFGHIJ", breaks: [10] }]);
  });

  test("a line exactly as wide as the terminal, ended by a newline of the program, is not wrapped", () => {
    const t = createTerminalScreen(3, 10, 100, DEFAULTS);
    t.feed("0123456789\r\nx\r\ny\r\nz\r\n");
    expect(shapeOf(t)).toEqual([
      { text: "0123456789", breaks: [] },
      { text: "x", breaks: [] },
      { text: "y", breaks: [] },
      { text: "z", breaks: [] },
    ]);
  });

  test("in the capture of the shell: the line of 691 characters is one line over 7 rows; its colours are spans of that line", () => {
    const t = createTerminalScreen(30, 100, DEFAULT_HISTORY_LIMIT, DEFAULTS);
    t.feed(rawOf("shell-in-order"));
    const lines = t.viewLines(0, t.lineCount());
    const numbers = lines.find((line) => line.text.startsWith("1 2 3 4 5 ") && line.text.endsWith(" 199 200"));
    expect(numbers).toBeDefined();
    expect(numbers!.text.length).toBe(691);
    expect(numbers!.breaks).toEqual([100, 200, 300, 400, 500, 600]);
    // the three lines of grep --color: the match is bold and red
    const matches = lines.filter((line) => line.spans.some((span) => span.style.bold && span.style.fg === "#cd0000"));
    expect(matches.map((line) => line.text)).toEqual([
      "11:nobody:*:-2:-2:Unprivileged User:/var/empty:/usr/bin/false",
      "12:root:*:0:0:System Administrator:/var/root:/bin/sh",
      "30:_www:*:70:70:World Wide Web Server:/Library/WebServer:/usr/bin/false",
      "95:_wwwproxy:*:252:252:WWW Proxy:/var/empty:/usr/bin/false",
    ]);
    expect(matches[1]!.spans).toEqual([{ start: 3, end: 7, style: { bold: true, fg: "#cd0000" } }]);
  });
});

describe("#681 — the limit of the rows kept", () => {
  test("the limit by default is one value: 10,000 rows by terminal", () => {
    expect(DEFAULT_HISTORY_LIMIT).toBe(10_000);
  });

  test("at the limit the oldest row goes first", () => {
    const t = createTerminalScreen(3, 10, 3, DEFAULTS);
    t.feed(["1", "2", "3", "4", "5", "6", "7", "8"].map((n) => `${n}\r\n`).join(""));
    expect(t.keptCount()).toBe(3);
    expect(t.keptRows(0, 3).map((row) => row.text)).toEqual(["5", "6", "7"]);
    expect(textsOf(t)).toEqual(["5", "6", "7", "8"]);
  });

  test("a line wrapped over rows that reaches the limit loses its first rows first", () => {
    const t = createTerminalScreen(2, 4, 3, DEFAULTS);
    t.feed("aaaabb\r\nccccdddd\r\ne\r\n");
    expect(t.keptRows(0, t.keptCount()).map((row) => `${row.text}${row.wrapped ? ">" : "|"}`)).toEqual(["bbbb|", "cccc>", "dddd|"]);
    expect(textsOf(t)).toEqual(["bbbb", "ccccdddd", "e"]);
  });

  test("the program clears what is kept (ESC [ 3 J): nothing is kept any more", () => {
    const t = createTerminalScreen(3, 10, 100, DEFAULTS);
    t.feed("one\r\ntwo\r\nthree\r\n\r\n");
    expect(t.keptCount()).toBe(1);
    t.feed("\x1b[3J");
    expect(t.keptCount()).toBe(0);
  });
});
