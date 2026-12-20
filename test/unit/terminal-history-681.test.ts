import { describe, test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createTerminalScreen, DEFAULT_HISTORY_LIMIT, type TerminalScreen } from "../../src/core/terminal-screen.ts";

/**
 * #681 — the lines a terminal keeps: each row that leaves the top of the primary screen is kept as it was drawn,
 * and the view is drawn from what is kept and from the live screen.
 *
 * What is proved, on the captures of `test/fixtures/terminal-681/` (the raw bytes of a pseudo-terminal; no agent
 * runs in a row):
 * 1. What is kept: a row as it was drawn (its text, its runs of style, the flag of the width, its width); nothing
 *    on the alternate screen; the width each row was drawn at after a change of the size of the terminal.
 * 2. The line the program wrote: rows the width wrapped are one line, with the places where the rows ended.
 * 3. The limit.
 */

const FIXTURES = join(import.meta.dir, "../fixtures/terminal-681");
const rawOf = (name: string): string => readFileSync(join(FIXTURES, `${name}.raw`), "utf8");
/** The colours a frame starts from when a program reverses video on cells of the default colours. */
const DEFAULTS = { fg: "#abb2bf", bg: "#282c34" };
/** The row the screen drew, as a terminal shows it: a character by cell, none for the continuation cell of a wide
 *  character; its trailing blanks cut. */
const plain = (cells: { char: string }[]): string => {
  let out = "";
  cells.forEach((c, i) => { if (!(i > 0 && c.char === " " && Bun.stringWidth(cells[i - 1]!.char) === 2)) out += c.char; });
  return out.trimEnd();
};
/** The text of each line of the view, and where its rows ended. */
const shapeOf = (t: TerminalScreen, from = 0, count = t.lineCount()): { text: string; breaks: number[] }[] =>
  t.viewLines(from, count).map((line) => ({ text: line.text, breaks: line.breaks }));
const textsOf = (t: TerminalScreen): string[] => shapeOf(t).map((line) => line.text);

// The rows that replay the bytes of a coding agent (the recordings of Claude Code and of CodeBuddy) are written
// when BOTH recordings are there: the word of the user of 2026-12-20 at 17:40 on Q-3 of the spec. Until then this
// file replays the captures of the shell, of the loop that repaints, of less, of top and of the change of size.

describe("#681 — what is kept: a row as it was drawn", () => {
  test("a row that leaves the top of the screen is kept, the oldest first: its text, no run of style, not ended by the width, the width of the terminal", () => {
    const t = createTerminalScreen(3, 10, 100, DEFAULTS);
    t.feed("one\r\ntwo\r\nthree\r\n");
    expect(t.keptCount()).toBe(1);
    t.feed("\r\n");
    expect(t.keptCount()).toBe(2);
    const [row] = t.keptRows(0, 1);
    expect(row!.text).toBe("one");
    expect(row!.runs).toEqual([]);
    expect(row!.wrapped).toBe(false);
    expect(row!.width).toBe(10);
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
      { start: 0, end: 3, style: { fg: "#cd0000" } },
      { start: 10, end: 11, style: { bold: true, bg: "#0000ee" } },
    ]);
    expect(b!.text).toBe("t");
    expect(b!.runs).toEqual([{ start: 0, end: 1, style: { fg: "#0a141e", italic: true, underline: true } }]);
    // the blanks the background painted are kept, the default blanks after the reset are not
    expect(c!.text).toBe("ab    ");
    expect(c!.runs).toEqual([{ start: 0, end: 6, style: { bg: "#0000ee" } }]);
  });

  test("a reversed cell of the default colours has the background as its colour and the colour as its background", () => {
    const t = createTerminalScreen(2, 20, 100, DEFAULTS);
    t.feed("\x1b[7mrv\x1b[0m\r\n\r\n");
    expect(t.keptRows(0, 1)[0]!.runs).toEqual([{ start: 0, end: 2, style: { fg: "#282c34", bg: "#abb2bf" } }]);
  });

  test("a wide character is one character of the text: its continuation cell is not a space", () => {
    const t = createTerminalScreen(2, 40, 100, DEFAULTS);
    t.feed("wide: 日本語 🚀 end\r\n\r\n");
    expect(t.keptRows(0, 1)[0]!.text).toBe("wide: 日本語 🚀 end");
  });

  test("nothing is kept on the alternate screen: less and top switch it on from their first byte and off at their last", () => {
    for (const name of ["less-repaint", "top-repaint"]) {
      const raw = rawOf(name);
      expect(raw.startsWith("\x1b[?1049h")).toBe(true);
      const t = createTerminalScreen(30, 100, DEFAULT_HISTORY_LIMIT, DEFAULTS);
      t.feed(raw);
      expect(t.keptCount()).toBe(0);
    }
  });

  test("nothing is kept while a program is on the alternate screen, though its rows leave the top of it: 40 lines printed there keep none", () => {
    const t = createTerminalScreen(30, 100, DEFAULT_HISTORY_LIMIT, DEFAULTS);
    t.feed("\x1b[?1049h");
    t.feed(Array.from({ length: 40 }, (_, i) => `on the other screen ${i + 1}\r\n`).join(""));
    expect(t.keptCount()).toBe(0);
    // back on the primary screen the rows that leave its top are kept again
    t.feed("\x1b[?1049l");
    t.feed(Array.from({ length: 40 }, (_, i) => `back on the first screen ${i + 1}\r\n`).join(""));
    expect(t.keptCount()).toBeGreaterThan(0);
    expect(t.keptRows(0, t.keptCount()).every((row) => row.text.startsWith("back on the first screen"))).toBe(true);
  });

  test("while a program has the alternate screen on, the view shows what it draws there as its live part", () => {
    const raw = rawOf("less-repaint");
    const less = createTerminalScreen(30, 100, DEFAULT_HISTORY_LIMIT, DEFAULTS);
    less.feed(raw.slice(0, raw.length - 40));
    expect(textsOf(less).some((text) => /^line \d+: lorem/.test(text))).toBe(true);
  });

  test("a program that keeps a bar at the bottom of the primary screen and scrolls the rows above it (a region from row 0): the rows that leave the top are kept, in order, and the bar is not", () => {
    const t = createTerminalScreen(30, 100, DEFAULT_HISTORY_LIMIT, DEFAULTS);
    // the bar is written on the last row first; then the scroll region is rows 1 to 29 (0 to 28 for the screen)
    t.feed("\x1b[30;1H\x1b[2KTHE BAR\x1b[1;29r");
    t.feed(Array.from({ length: 60 }, (_, i) => `row ${i + 1}\r\n`).join(""));
    // the view holds every line the program wrote, in order; then the row of the cursor of the program (empty: the
    // next line it writes), above the bar; the bar last
    expect(textsOf(t)).toEqual([...Array.from({ length: 60 }, (_, i) => `row ${i + 1}`), "", "THE BAR"]);
    expect(t.keptCount()).toBeGreaterThan(0);
    expect(t.keptRows(0, t.keptCount()).every((row) => row.text.startsWith("row "))).toBe(true);
    expect(t.keptRows(0, t.keptCount()).map((row) => row.text)).toEqual(textsOf(t).slice(0, t.keptCount()));
  });

  test("rows the program deletes at the top of the primary screen (ESC [ M on row 1) leave the top like a scroll: they are kept", () => {
    const t = createTerminalScreen(30, 100, DEFAULT_HISTORY_LIMIT, DEFAULTS);
    t.feed("\x1b[30;1H\x1b[2KTHE BAR\x1b[1;29r");
    t.feed(Array.from({ length: 60 }, (_, i) => `row ${i + 1}\r\n`).join(""));
    t.feed("\x1b[H\x1b[M\x1b[M\x1b[M\x1b[M\x1b[M");
    // five rows more left the top: every line the program wrote is still in the view, in order, and the bar is still there
    const lines = textsOf(t);
    expect(lines.filter((line) => line.startsWith("row "))).toEqual([...Array.from({ length: 60 }, (_, i) => `row ${i + 1}`)]);
    expect(lines.at(-1)).toBe("THE BAR");
    expect(t.keptCount()).toBeGreaterThan(5);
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
    // the blanks at the end of a row the line goes on from are cells the program filled (a space it wrote): they stay
    expect(t.keptRows(0, t.keptCount()).map((row) => row.text.trimEnd())).toEqual(drew);
    // the marker a shell prints for a line without its newline (`e%` and a padding that wraps) is a line of its own
    expect(t.keptRows(0, 1)[0]).toMatchObject({ text: "e%", wrapped: false });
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
      // the row of the cursor of the program, empty: the line it writes next
      { text: "", breaks: [] },
    ]);
  });

  test("on the live screen too: the line grows with what the program writes, and the rows end where they ended on the screen", () => {
    const t = createTerminalScreen(3, 10, 100, DEFAULTS);
    t.feed("0123456789ABCDEF");
    expect(shapeOf(t)).toEqual([{ text: "0123456789ABCDEF", breaks: [10] }]);
    t.feed("GHIJ");
    expect(shapeOf(t)).toEqual([{ text: "0123456789ABCDEFGHIJ", breaks: [10] }]);
  });

  test("a line the width wrapped whose first rows left the top, then a clear of the whole screen: the first line written after the clear is a line of its own", () => {
    const t = createTerminalScreen(30, 100, DEFAULT_HISTORY_LIMIT, DEFAULTS);
    // the long line is 450 characters: five rows of the screen
    t.feed(Array.from({ length: 28 }, (_, i) => `short ${i + 1}\r\n`).join(""));
    t.feed(`${"x".repeat(450)}\r\n`);
    // 27 lines follow: the first rows of the long line leave the top, its last rows are on the screen
    t.feed(Array.from({ length: 27 }, (_, i) => `after ${i + 1}\r\n`).join(""));
    expect(t.keptRows(0, t.keptCount()).some((row) => row.wrapped)).toBe(true);
    expect(t.keptCount()).toBeGreaterThan(0);
    t.feed("\x1b[H\x1b[2Jprompt");
    const lines = textsOf(t);
    expect(lines.filter((line) => /^x{100}/.test(line)).length).toBe(1);
    expect(lines.at(-1)).toBe("prompt");
    expect(lines.at(-1)!.startsWith("x")).toBe(false);
  });

  test("the same after the program switches the alternate screen on: the first row it draws there is not the end of the long line", () => {
    const t = createTerminalScreen(30, 100, DEFAULT_HISTORY_LIMIT, DEFAULTS);
    t.feed(Array.from({ length: 28 }, (_, i) => `short ${i + 1}\r\n`).join(""));
    t.feed(`${"x".repeat(450)}\r\n`);
    // 27 lines follow: the first rows of the long line leave the top, its last rows are on the screen
    t.feed(Array.from({ length: 27 }, (_, i) => `after ${i + 1}\r\n`).join(""));
    expect(t.keptRows(0, t.keptCount()).some((row) => row.wrapped)).toBe(true);
    t.feed("\x1b[?1049hfirst row of the program");
    const lines = textsOf(t);
    expect(lines.filter((line) => /^x{100}/.test(line)).length).toBe(1);
    expect(lines.at(-1)).toBe("first row of the program");
  });

  test("a line exactly as wide as the terminal, ended by a newline of the program, is not wrapped", () => {
    const t = createTerminalScreen(3, 10, 100, DEFAULTS);
    t.feed("0123456789\r\nx\r\ny\r\nz\r\n");
    expect(shapeOf(t)).toEqual([
      { text: "0123456789", breaks: [] },
      { text: "x", breaks: [] },
      { text: "y", breaks: [] },
      { text: "z", breaks: [] },
      { text: "", breaks: [] },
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
    // the four lines of grep --color: the match is bold and red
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
    // lines 1 to 8 were written on a screen of 3 rows: 1 to 6 left it, 7 and 8 are on it, and the cursor is on the row below them
    expect(t.keptRows(0, 3).map((row) => row.text)).toEqual(["4", "5", "6"]);
    expect(textsOf(t)).toEqual(["4", "5", "6", "7", "8", ""]);
  });

  test("a line wrapped over rows that reaches the limit loses its first row: the line that is left begins with the first row still kept", () => {
    const t = createTerminalScreen(2, 4, 3, DEFAULTS);
    t.feed("aaaabb\r\nccccdddd\r\ne\r\n");
    expect(t.keptRows(0, t.keptCount()).map((row) => `${row.text}${row.wrapped ? ">" : "|"}`)).toEqual(["bb|", "cccc>", "dddd|"]);
    expect(textsOf(t)).toEqual(["bb", "ccccdddd", "e", ""]);
  });

  test("the program clears what is kept (ESC [ 3 J): nothing is kept any more", () => {
    const t = createTerminalScreen(3, 10, 100, DEFAULTS);
    t.feed("one\r\ntwo\r\nthree\r\n\r\n");
    expect(t.keptCount()).toBe(2);
    t.feed("\x1b[3J");
    expect(t.keptCount()).toBe(0);
  });
});
