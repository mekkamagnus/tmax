/**
 * @file help-scroll-449.test.ts
 * @description #449, M5 of RFC-054: no word of a page is lost at 80, 120 and 200 columns, read from captures that
 * scroll through the whole page.
 *
 * What is read: for each kind of page and each width, a capture of the frame at every line the window can begin
 * with (`captureFrame`, the renderer of `tmax --capture`). The rows a line of the buffer lays out on are put
 * together; with the gutter and the breaks of the layout taken out, their text is the text of the line. So every
 * heading, key, description and definition of the page is on the screen of a person who scrolls. For the page of a
 * variable in its line of one piece, which does not wrap, the captures that scroll to the side give the whole
 * line, character for character. The page read at a width again, after another width, is the page of the first
 * time (the window changed its width).
 */

import { describe, expect, test } from "bun:test";
import type { Editor } from "../../src/editor/editor.ts";
import type { EditorState } from "../../src/core/contracts/editor.ts";
import { createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";
import { captureFrame } from "../../src/render/capture-frame.ts";
import { plainText } from "../helpers/ansi-cells.ts";
import { wordWrapActive } from "../../src/frontend/render/buffer-lines.ts";

const D = "editor/commands/describe";
const WIDTHS = [80, 120, 200];
const HEIGHT = 40;

const ev = (ed: Editor, form: string): unknown => {
  const r = ed.getInterpreter().execute(form) as { _tag: "Left" | "Right"; left?: { message: string }; right?: { type: string; value?: unknown } };
  if (r._tag === "Left") return `ERROR ${r.left?.message}`;
  const plain = (v: unknown): unknown => {
    if (v === null || v === undefined || typeof v !== "object") return v;
    const x = v as { type?: string; value?: unknown };
    if (x.type === "list" && Array.isArray(x.value)) return x.value.map(plain);
    if (x.type === "hashmap" && x.value instanceof Map) return Object.fromEntries([...x.value.entries()].map(([k, w]) => [k, plain(w)]));
    if (x.type === "nil") return null;
    if ("value" in v) return v.value;
    return v;
  };
  return plain(r.right);
};
const lines = (ed: Editor): string[] => String(ev(ed, "(buffer-text)")).split("\n");
const squeeze = (text: string): string => text.replace(/\s+/g, "");

type Row = { number: number; text: string } | { continuation: string };
/** The rows of the buffer in a frame, in their order: a line begins with a row that has its number, and goes on on rows with the mark `~`. */
function bufferRows(ed: Editor, top: number, width: number, left = 0): Row[] {
  const s = ed.getState();
  const state: EditorState = { ...s, viewportTop: top, viewportLeft: left, cursorPosition: { line: top, column: left } };
  const out: Row[] = [];
  for (const row of captureFrame(state, width, HEIGHT).map(plainText)) {
    const numbered = /^ *(\d+) │(.*)$/.exec(row);
    if (numbered) { out.push({ number: Number(numbered[1]), text: numbered[2]! }); continue; }
    const continued = /^ *~ (.*)$/.exec(row);
    if (continued && !/^ *~ ~ *$/.test(row)) { out.push({ continuation: continued[1]! }); continue; }
    break; // a filler row, the row of a message or the status line: the buffer is no more
  }
  return out;
}
/** The whole page as a person who scrolls reads it: for each line of the buffer, the text of its rows. */
function scrolledPage(ed: Editor, width: number): { line: number; text: string; rows: number }[] {
  const page = lines(ed);
  return page.map((_, n) => {
    const rows = bufferRows(ed, n, width);
    expect({ n, first: rows[0] }).toEqual({ n, first: { number: n + 1, text: expect.any(String) } }); // the window begins with this line
    let count = 1;
    if (n + 1 < page.length) {
      // the line goes on until the row where the next line begins
      const next = bufferRows(ed, n + 1, width)[0];
      const at = rows.findIndex((row, i) => i > 0 && "number" in row && "number" in next! && row.number === next.number && row.text === next.text);
      // the next line begins there; when the frame does not reach it, the line has all the rows of the frame
      count = at > 0 ? at : rows.length;
    } else count = rows.length; // the last line of the page goes on to the filler
    const text = rows.slice(0, count).map((row) => ("number" in row ? row.text : row.continuation)).join("");
    return { line: n, text, rows: count };
  });
}

describe("#449 (M5): no word of a page is lost at 80, 120 and 200 columns, read from captures that scroll", () => {
  const PAGES: [string, (ed: Editor) => void][] = [
    ["the page of a mode of a plain buffer (long)", (ed) => executeTlisp(ed, `(${D}/describe-mode)`)],
    ["the page of a mode of a help buffer", (ed) => { executeTlisp(ed, `(${D}/describe-function "help-follow")`); executeTlisp(ed, `(${D}/describe-mode)`); }],
    ["the page of a function", (ed) => executeTlisp(ed, `(${D}/describe-function "help-follow")`)],
    ["the page of a variable", (ed) => executeTlisp(ed, `(${D}/describe-variable "help-buffer-name")`)],
    ["the page of a key", (ed) => executeTlisp(ed, `(${D}/describe-key "j")`)],
    ["the page of apropos", (ed) => executeTlisp(ed, `(${D}/apropos-run "help-")`)],
    ["the page of apropos-documentation", (ed) => executeTlisp(ed, `(${D}/apropos-documentation-run "buffer")`)],
  ];

  for (const [kind, show] of PAGES) {
    for (const width of WIDTHS) {
      test(`M5 ${kind} at ${width} columns: every line of the buffer is the text of its rows on the screen`, async () => {
        const ed = await createStartedEditor("one\ntwo\nthree\n");
        show(ed);
        const page = lines(ed);
        expect(page.length).toBeGreaterThan(2);
        expect(wordWrapActive(ed.getState())).toBe(true);
        const read = scrolledPage(ed, width);
        // with the gutter and the breaks of the layout taken out, each line is the text of its rows
        const wrong = read.filter((row) => squeeze(row.text) !== squeeze(page[row.line]!));
        expect(wrong.map((row) => ({ line: row.line, buffer: squeeze(page[row.line]!).slice(0, 60), screen: squeeze(row.text).slice(0, 60) }))).toEqual([]);
        // no text is replaced by an ellipsis
        expect(read.some((row) => /\.\.\.$/.test(row.text))).toBe(false);
        // the last line is on the screen when the window begins with it: the end of the scrolled page is not blank
        const last = bufferRows(ed, page.length - 1, width);
        expect({ first: last[0] && "number" in last[0]! ? last[0].number : undefined }).toEqual({ first: page.length });
        // a long line is on more rows in a narrow window than in a wide one
        if (width === WIDTHS[0]) {
          const atWide = scrolledPage(ed, WIDTHS[2]!).reduce((sum, row) => sum + row.rows, 0);
          expect(read.reduce((sum, row) => sum + row.rows, 0)).toBeGreaterThanOrEqual(atWide);
        }
      }, 60_000);
    }
  }

  test("M5 the page of a variable in its line of one piece: the captures that scroll to the side give the whole line, character for character", async () => {
    const ed = await createStartedEditor("");
    const names = Array.from({ length: 70 }, (_, n) => `long-name-number-${n}-of-the-value`).join('" "');
    executeTlisp(ed, `(defvar zz-v449-scroll (list "${names}") "Seventy long names.")`);
    executeTlisp(ed, `(${D}/describe-variable "zz-v449-scroll")`);
    await ed.handleKey("v"); // one line, however long: the page stops wrapping
    expect(wordWrapActive(ed.getState())).toBe(false);
    const page = lines(ed);
    const at = page.findIndex((line) => line.startsWith("zz-v449-scroll is "));
    expect(at).toBeGreaterThan(0);
    const value = page[at]!;
    expect(value.length).toBeGreaterThan(600);
    for (const width of WIDTHS) {
      const first = bufferRows(ed, at, width)[0];
      expect("number" in first! && first.text.trimEnd()).not.toBe(value); // the line is cut at the edge of the window
      // The edge of the window carries no mark (#497: the edge marks are off by default; before: `...` at the end
      // of the line and `«` and `»` when the window is scrolled to the side). Each capture gives the characters of
      // the line in its window; the next capture begins where this one ended
      let left = 0; let whole = ""; let steps = 0;
      while (left <= value.length && steps < 300) {
        const row = bufferRows(ed, at, width, left)[0];
        expect(row !== undefined && "number" in row).toBe(true);
        const shown = (row && "number" in row ? row.text : "").trimEnd();
        whole += shown; left += shown.length; steps++;
        if (shown.length === 0) break;
      }
      expect({ width, same: whole === value, steps }).toEqual({ width, same: true, steps: expect.any(Number) });
    }
  }, 60_000);

  test("M5 the window changes its width and comes back: the page is laid out again at each width, and the first reading returns", async () => {
    const ed = await createStartedEditor("");
    executeTlisp(ed, `(${D}/describe-function "help-follow")`);
    executeTlisp(ed, `(${D}/describe-mode)`);
    const page = lines(ed).join("\n");
    const first = scrolledPage(ed, 80).map((row) => row.text);
    scrolledPage(ed, 200); scrolledPage(ed, 120);
    const again = scrolledPage(ed, 80).map((row) => row.text);
    expect({ pageKept: lines(ed).join("\n") === page, again }).toEqual({ pageKept: true, again: first });
  }, 60_000);
});

// ── the same through a real client: a terminal of 100 columns by 30 rows ──────────────────────────────
import { afterEach, beforeEach } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { restoreClientEnv, startTuiInPty, type PtyTuiClient, type ScreenFrame } from "../helpers/tui-client-pty.ts";

describe("#449 (M5) through a real client: the end of a page that wraps is on the screen", () => {
  const COLS = 100, ROWS = 30;
  const lines = (frame: ScreenFrame): string[] => frame.text.split("\n").map((line) => line.replace(/^ *[~\d]+ *│/, "").trimEnd());
  let server: TmaxServer | undefined;
  let sockPath: string;
  let isoHome: string;
  let previousHome: string | undefined;
  let previousAutosave: string | undefined;
  let client: PtyTuiClient | undefined;

  beforeEach(async () => {
    isoHome = mkdtempSync(join(tmpdir(), "m5-449-home-"));
    previousHome = process.env.HOME;
    previousAutosave = process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
    process.env.HOME = isoHome;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    server = new TmaxServer(testSocketPath("help-scroll-449-real"), true);
    await server.start();
    sockPath = (server as unknown as { socketPath: string }).socketPath;
  });
  afterEach(async () => {
    await client?.stop();
    client = undefined;
    if (server) { await (server as unknown as { shutdown: () => Promise<void> }).shutdown?.(); server = undefined; }
    restoreClientEnv(previousHome, previousAutosave);
    rmSync(isoHome, { recursive: true, force: true });
  });

  // FIXED (2026-12-14; SPEC-445, Open 9; #449, M5). Through the real client the end of a page that wraps was BLANK:
  // `G` put the cursor on the last line and the rows of the page showed their numbers with no text. The cause was
  // not of the help: the rows a client received began at the top of the viewport the editor keeps
  // (`editorStateToJson`), and a command that moves the cursor leaves that top where it was (the renderers find the
  // visible top from the cursor on the fly). So the window on the wire stayed at its first lines and the rows the
  // client drew near the cursor were not on it; in a plain buffer of 300 lines `40j` left the lower rows blank.
  // The window on the wire now begins where the window of a client begins (`wireWindowTop`, serialize.ts); its rows
  // are `test/unit/wire-window-449.test.ts`.
  test("M5 G on the page of the mode through a real client: the last rows of the page are on the screen, not blank", async () => {
    const editor = (server as unknown as { editor: Editor }).editor;
    // a buffer of three lines is on the screen when the client starts (the witness key of takeKeys moves on its first line)
    executeTlisp(editor, '(progn (buffer-create "notes.txt") (switch-to-buffer "notes.txt") (buffer-insert-at-position 0 0 "one two\nthree\nfour\n") (cursor-move 0 0) nil)');
    client = startTuiInPty(sockPath, isoHome, COLS, ROWS);
    await client.waitForFrame(() => true, "the first frame of the client", client.mark());
    await client.takeKeys(); // no key of the test is written before the client takes one
    const press = async (keys: string, what: string, predicate: (frame: ScreenFrame) => boolean): Promise<ScreenFrame> => {
      const mark = client!.mark();
      client!.write(keys);
      return client!.waitForFrame(predicate, what, mark, 30_000);
    };
    const page = await press(" hm", "the page of the mode on the screen", (f) => lines(f).includes("Mode: fundamental") && lines(f).some((l) => l.startsWith("— Keys that act in this buffer —")));
    const count = Number(String(ev(editor, "(buffer-line-count)")));
    expect(count).toBeGreaterThan(200);
    expect(lines(page).filter((l) => l.startsWith("— Keys that act in this buffer —")).length).toBe(1); // the titles are on the screen
    // G: the cursor goes to the last line of the buffer, and the window follows it
    const end = await press("G", "the cursor on the last line of the page", (f) => new RegExp(`L${count} C`).test(f.text));
    const shown = lines(end);
    const last = String(ev(editor, "(buffer-line (- (buffer-line-count) 1))"));
    expect(last).toMatch(/^Keys of other major modes: \d+\s+\(v shows them\)$/);
    expect({ lastRowOnTheScreen: shown.includes(last), rowsWithText: shown.filter((l) => l !== "").length }).toEqual({ lastRowOnTheScreen: true, rowsWithText: expect.any(Number) });
    expect(shown.filter((l) => l !== "").length).toBeGreaterThan(ROWS / 2); // the end of the scrolled page is not blank
    // a row above the last one is on the screen too, with its key and its description whole (the page wraps)
    const above = String(ev(editor, "(buffer-line (- (buffer-line-count) 2))"));
    expect({ above: above.slice(0, 60), whole: shown.some((l) => l.startsWith(above.slice(0, 20))) }).toEqual({ above: above.slice(0, 60), whole: true });
  }, 120_000);

  // 2026-12-14: the same through a real client, with the keys of a person: SPC h v opens the page of the variable
  // after its name, v puts the value in one line (it does not wrap), and z l scrolls to the side. Each screen
  // gives the characters of the line between the marks of its edges.
  //
  // Two defects found while this row was written on 2026-12-14, neither of the help, both repaired the same day:
  // 1. Keys written into a prompt could outlive it. With the name written in ONE write and Enter right after, the
  //    keys of the name overtook each other in the TUI client (a loop of its own for every chunk of the terminal):
  //    the daemon opened the page on Enter and the keys that were left of the name fell into it (*Messages* held
  //    them refused by the read-only buffer, and the editor was left in insert mode). The client sends its chunks
  //    one after the other now (`src/client/input-order.ts`; `test/unit/client-input-order.test.ts`).
  // 2. `z l` scrolled by 40 columns on a client of 100: the editor of the daemon answered `(terminal-width-get)`
  //    with 80, the width of a terminal it does not have. For the time of a command of a frame the terminal of the
  //    editor is the terminal of that frame (`src/server/frame-terminal.ts`; `test/unit/frame-terminal-size.test.ts`).
  test("M5 the page of a variable in its line of one piece through a real client: scrolling to the side shows the whole line of the page", async () => {
    const editor = (server as unknown as { editor: Editor }).editor;
    const names = Array.from({ length: 70 }, (_, n) => `long-name-number-${n}-of-the-value`).join('" "');
    executeTlisp(editor, `(defvar zz-v449-client (list "${names}") "Seventy long names.")`);
    // a buffer of three lines is on the screen when the client starts (the witness key of takeKeys moves on its first line)
    executeTlisp(editor, '(progn (buffer-create "notes.txt") (switch-to-buffer "notes.txt") (buffer-insert-at-position 0 0 "one two\nthree\nfour\n") (cursor-move 0 0) nil)');
    client = startTuiInPty(sockPath, isoHome, COLS, ROWS);
    await client.waitForFrame(() => true, "the first frame of the client", client.mark());
    await client.takeKeys();
    const press = async (keys: string, what: string, predicate: (frame: ScreenFrame) => boolean): Promise<ScreenFrame> => {
      const mark = client!.mark();
      client!.write(keys);
      return client!.waitForFrame(predicate, what, mark, 30_000);
    };
    /** The number in the gutter of a row that has one. */
    const numberInTheGutter = (row: string): number => Number(/^\s*(\d+) │/.exec(row)![1]);
    /** The text of the row whose number in the gutter is `number`, without its gutter. */
    const rowNumbered = (frame: ScreenFrame, number: number): string | undefined =>
      frame.text.split("\n").find((row) => /^\s*\d+ │/.test(row) && numberInTheGutter(row) === number)?.replace(/^ *[~\d]+ *│/, "");
    await press(" hv", "the prompt for the name of the variable", (f) => /M-X/.test(f.text));
    // The name in one write, and Enter as soon as the completion lists it — while the client is still sending the
    // name (defect 1 above): the keys keep their order.
    const NAME = "zz-v449-client";
    await press(NAME, "the name written in the prompt", (f) => f.text.includes(NAME));
    const first = await press("\r", "the page of the variable on the screen", (f) => lines(f).some((row) => row.startsWith("zz-v449-client is")));
    await new Promise((resolve) => setTimeout(resolve, 1500)); // the page settles before v
    const settled = client!.frame();
    const number = numberInTheGutter(settled.text.split("\n").find((row) => row.includes("│zz-v449-client is"))!);
    // the page opens with its value wrapped: the name of the variable is alone on its row and the names follow on rows of their own
    const before = rowNumbered(settled, number)!;
    expect({ openedWrapped: before.startsWith('zz-v449-client is ("long-name-number-0-of-the-value"') && before.trimEnd().endsWith('"'), nextRow: rowNumbered(settled, number + 1)!.startsWith(' "long-name-number-1-of-the-value"') })
      .toEqual({ openedWrapped: true, nextRow: true });
    // v: the page is written again with the value in one line, which does not wrap and is cut at the edge of the window
    const cut = await press("v", "the value in one line", (f) => rowNumbered(f, number) !== before);
    // #497: a scroll stops at the last character of the line of the CURSOR (Neovim's set_leftcol), and the cursor
    // is on the title of the page, a line of 24 characters: it goes to the line of the value first
    const valueLine = String(ev(editor, "(buffer-text)")).split("\n").findIndex((l) => l.startsWith("zz-v449-client is"));
    expect(valueLine).toBeGreaterThan(0);
    await press("j".repeat(valueLine), "the cursor on the line of the value", (f) => new RegExp(`L${valueLine + 1} C`).test(f.text));
    const rowOfTheCut = rowNumbered(cut, number)!;
    // the row fills the text width of the screen (96 cells: the page has a gutter of four) and does not reach
    // the end of the line: #497 draws no mark at an edge while the edge marks are off (before: three dots)
    expect({ cut: rowOfTheCut.trimEnd().length > COLS - 6 && !rowOfTheCut.includes("20 more"), begins: rowOfTheCut.startsWith('zz-v449-client is ("long-name-number-0-of-the-value" "long-name-number-1-of-the-value"') }).toEqual({ cut: true, begins: true });
    // the line of the value as the page holds it after v, read from an editor of the test that was given the same page
    const pageOf = await createStartedEditor("");
    {
      executeTlisp(pageOf, `(defvar zz-v449-client (list "${names}") "Seventy long names.")`);
      executeTlisp(pageOf, `(${D}/describe-variable "zz-v449-client")`);
      await pageOf.handleKey("v");
      const value = String((executeTlisp(pageOf, '(buffer-text)') as { value?: unknown }).value).split("\n").find((line) => line.startsWith("zz-v449-client is"));
      // the page gives the first fifty names and says "... 20 more)": measured 1771 characters on one line
      expect({ last: value!.endsWith('"long-name-number-49-of-the-value" ... 20 more)'), length: value!.length > 1500 }).toEqual({ last: true, length: true });
      const line: string = value!; // the line of the page after v, whole
      // A screen gives the characters of the line from its first column to its last (#497: nothing is drawn at
      // the edges while the edge marks are off). The scroll of `z L` is half the width of the frame (50 columns),
      // which is less than what a screen shows: two screens OVERLAP, so each piece is found in the line where it
      // stands, and the pieces must cover the line from its first character to its last.
      let covered = 0; let row = rowOfTheCut; let steps = 0;
      const pieces: { at: number; joined: boolean; found: boolean }[] = [];
      while (steps < 80) { // measured (2026-12-14): 35 screens, each scroll of 50 columns (#497: zl is one column, z L is the half)
        const text = row.trimEnd();
        const at = line.indexOf(text, Math.max(0, covered - text.length));
        pieces.push({ at, found: at >= 0, joined: at >= 0 && at <= covered + 2 }); // +2: a space at the end of the line
        covered = Math.max(covered, at + text.length);
        steps++;
        if (covered >= line.length) break;
        const previous = row;
        client!.mark();
        client!.write("zL"); // half the text width: 50 columns (#497)
        const next = await client!.waitForFrame((f) => rowNumbered(f, number) !== undefined && rowNumbered(f, number) !== previous, `the screen after the scroll ${steps}`, client!.mark(), 3000).catch(() => undefined);
        if (next === undefined) break; // the window moved no more
        row = rowNumbered(next, number)!;
      }
      expect({ steps, covered, pieces }).toEqual({ steps: expect.any(Number), covered: line.length, pieces: pieces.map((piece) => ({ ...piece, joined: true, found: true })) });
    }
  }, 120_000);
});
