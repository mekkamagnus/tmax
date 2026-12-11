/**
 * @file page-cells-449.ts
 * @description Read a page from what a window shows it (SPEC-449, RFC-054, section 3.5; the measure M5):
 * the rows of one capture, or of captures that scroll, are the lines of the page cut into rows; the
 * gutter and the padding of each row taken out, every line is the line of the buffer.
 *
 * What the reader needs of the window: the gutter of the line numbers. A row of a line begins with its
 * number and the bar; a row the line continues on has the empty gutter (spaces, a tilde, a space).
 *
 * How a line is read back (the rule of the wrap of the editor, `wrapLine` in
 * src/frontend/render/buffer-lines.ts): the rows of a line are its pieces one after the other. A piece
 * that is not the last fills its row to its edge, or ends before a word: its last cell is a space, and
 * the rest of the row is padding. A row can also end one cell short of its edge when the next character
 * is a wide one that does not fit: the piece is the longest beginning of the line whose characters fit
 * the row. The last piece is the end of the line. A terminal does not tell a space of the text from a
 * padding of the row, so the reader tries every end of a piece that leaves the row as it is; the next
 * row says which one it was.
 */

import { stringWidth, sliceToVisualWidth, sliceFromVisualOffset, firstUnitOf } from "../../src/frontend/render/width.ts";

const ANSI = /\x1b\[[0-9;?]*[A-Za-z]/g;

/** A row of a capture without the codes of the terminal. */
export const plain = (row: string): string => row.replace(ANSI, "");

/** The first row of a line: its number, the bar, and the rest of the row. */
const NUMBERED = /^ *(\d+) │(.*)$/;
/** A row a line continues on: the empty gutter and the rest of the row. */
const CONTINUED = /^ *~ (.*)$/;
/** What a row past the end of the buffer shows: the empty gutter and a tilde. A row that ends a line
 *  with a tilde alone looks the same. */
const BLANK = /^~ *$/;

export interface Group {
  line: number;
  /** The cells of a row after the gutter. */
  cw: number;
  /** The rows of the line in this capture, from its first. */
  rows: string[];
  /** The row past the end of the buffer that follows the line at once, when there is one: the line can end there. */
  maybeLast?: string;
}

/** The rows of one capture, a line after the other: each group is a line of the page, the cells of its
 *  rows after the gutter (CW), and the rows it has in this capture from its numbered row (the first
 *  row of the line). A capture that begins in the middle of a line has no numbered row for its first
 *  rows: they are left out. WIDTH is the width of the window. The row past the end of the buffer that
 *  follows a line at once is kept apart as `maybeLast`: it can be the last row of that line. */
export function groups(frame: string[], width: number): Group[] {
  const out: Group[] = [];
  let current: Group | undefined;
  let doubtful: string | undefined;
  /** The content of a row, padded to the cells of a row of the line it belongs to. */
  const rest = (content: string, cw: number): string => content + " ".repeat(Math.max(0, cw - stringWidth(content)));
  for (const raw of frame) {
    const row = plain(raw);
    const numbered = NUMBERED.exec(row);
    if (numbered) {
      const gutter = stringWidth(row) - stringWidth(numbered[2]!);
      current = { line: Number(numbered[1]) - 1, cw: width - gutter, rows: [] };
      doubtful = undefined;
      current.rows.push(rest(numbered[2]!, current.cw));
      out.push(current);
      continue;
    }
    if (!current) continue;
    const continued = CONTINUED.exec(row);
    if (!continued) continue;
    if (BLANK.test(continued[1]!)) {
      if (doubtful === undefined) current.maybeLast = rest(continued[1]!, current.cw);
      doubtful = continued[1];
      continue;
    }
    doubtful = undefined;
    current.rows.push(rest(continued[1]!, current.cw));
  }
  return out;
}

const padded = (piece: string, cw: number): string => piece + " ".repeat(cw - stringWidth(piece));

/** Whether LINE is the text of ROWS: each row is a piece of the line and its padding, and the pieces
 *  in order make the line whole. CW is the number of cells of a row after the gutter. */
export function reads(line: string, rows: string[], cw: number): boolean {
  // a row that was written without its padding (a terminal writes no trailing spaces) is the row padded
  const whole = rows.map((row) => (stringWidth(row) < cw ? padded(row, cw) : row));
  const failed = new Set<string>();
  const ok = (i: number, at: number): boolean => {
    if (i === whole.length) return at === line.length;
    const key = `${i}:${at}`;
    if (failed.has(key)) return false;
    const row = whole[i]!;
    // an empty line is one empty row
    if (line === "") return i === whole.length - 1 && padded("", cw) === row;
    // the longest piece that fills the row at most
    let end = at;
    while (end < line.length && stringWidth(line.slice(at, end + 1)) <= cw) end++;
    for (let p = end; p > at; p--) {
      const piece = line.slice(at, p);
      if (padded(piece, cw) !== row) continue;
      if (p === line.length) {
        if (i === whole.length - 1) return true;
        continue;
      }
      // a piece that is not the last fills its row to its edge or up to a character too wide for the cell
      // that is left, or ends before a word
      if (stringWidth(piece) === cw || stringWidth(piece + firstUnitOf(line.slice(p))) > cw || /\s/.test(line[p - 1]!)) { if (ok(i + 1, p)) return true; }
    }
    failed.add(key);
    return false;
  };
  return ok(0, 0);
}

/** A page as its captures show it: for each line, the groups of the captures that begin it. */
export class PageSeen {
  private readonly lines = new Map<number, string[][]>();
  private cw = 0;
  constructor(readonly page: string) {}
  add(frame: string[], width: number): void {
    for (const g of groups(frame, width)) {
      this.cw = g.cw;
      const seen = this.lines.get(g.line) ?? [];
      this.lines.set(g.line, [...seen, g.rows, ...(g.maybeLast === undefined ? [] : [[...g.rows, g.maybeLast]])]);
    }
  }
  /** The numbers of the lines of the page that no capture reads whole. */
  unread(): number[] {
    const lines = this.page.split("\n");
    if (lines[lines.length - 1] === "") lines.pop();
    return lines.flatMap((line, n) => (this.lines.get(n) ?? []).some((rows) => reads(line, rows, this.cw)) ? [] : [n]);
  }
}

/** The cells of a line, one a character: its index is its first cell. */
const cellsOf = (line: string): { char: string; at: number }[] => {
  const out: { char: string; at: number }[] = [];
  let at = 0;
  for (const char of line) { out.push({ char, at }); at += stringWidth(char); }
  return out;
};

/** The row a window shows of LINE when it begins at the cell LEFT and does not wrap: the cells of the line
 *  it shows, and the row as the renderer writes it. From the start the row has CW cells for the line; scrolled
 *  (LEFT above zero) it has one cell less behind a `«`. The row is cut, and says so with `...` from the start
 *  or with `»` when scrolled, only when the line goes on past those cells: a line that fits has no mark. */
export function sidewaysRow(line: string, left: number, cw: number): { text: string; from: number; row: string } {
  const from = sliceFromVisualOffset(line, left);
  const room = left === 0 ? cw : cw - 1;
  const goesOn = stringWidth(from) > room;
  const text = goesOn ? sliceToVisualWidth(from, room - (left === 0 ? 3 : 1)) : from;
  const rest = cw - (left === 0 ? 0 : 1) - stringWidth(text) - (goesOn ? (left === 0 ? 3 : 1) : 0);
  return { text, from: left, row: (left === 0 ? "" : "\u00AB") + text + (left === 0 ? (goesOn ? "..." : "") : goesOn ? "\u00BB" : "") + " ".repeat(rest) };
}

/** Whether the captures of a page that does not wrap (the page of a variable in its line of one piece)
 *  show every cell of LINE, when the window is scrolled to the side. A capture is where the window begins
 *  (LEFT, in cells) and the row it shows, CW cells after the gutter: each row must be the row the window
 *  shows from there (`sidewaysRow`), and together they show the line to its end. */
export function readsSideways(line: string, shots: { left: number; row: string }[], cw: number): boolean {
  const shown = new Map<number, string>();
  for (const { left, row } of shots) {
    const { text, from, row: expected } = sidewaysRow(line, left, cw);
    if (expected.replace(/ +$/, "") !== row.replace(/ +$/, "")) return false;
    for (const { char, at } of cellsOf(text)) shown.set(from + at, char);
  }
  return cellsOf(line).every(({ char, at }) => shown.get(at) === char);
}
