/**
 * @file terminal-history.ts
 * @description #681 — what a terminal keeps of the lines that left the top of its screen, and the lines of its
 * view. Pure data: no pseudo-terminal, no clock.
 *
 * A ROW is kept as it was drawn: its text, its runs of style, whether the line goes on in the row that followed
 * it on the screen (`wrapped`: the width ended the row, not a newline of the program), and the width it was drawn
 * at. A row costs what its text and its runs cost (about 450 bytes at 100 columns), where the cells of the screen
 * buffer cost about 17 KB.
 *
 * A LINE of the view is the line the program wrote: the rows a line was drawn over, joined. `breaks` are the
 * places (string indexes of the text) where its rows ended, so that a renderer draws it as it was drawn.
 *
 * @see SPEC-681 terminal-view
 */

import type { ANSIStyle, HighlightSpan } from "./contracts/editor.ts";
import { isWideChar, type Cell, type Line } from "./screen-buffer.ts";

/** The limit of the rows kept by a terminal: one value, the decision of the user of 2026-12-20 (#681, Q-2). */
export const DEFAULT_HISTORY_LIMIT = 10_000;

/** The colours a frame starts from: what a cell of the default colours shows, and what shows behind it. */
export interface DefaultColours { fg: string; bg: string }

/** A row as it was drawn, kept after it left the screen. */
export interface KeptRow {
  /** The text of the row: one character by cell, none for the continuation cell of a wide character; the blanks
   *  at the end of a row that ends a line are dropped unless one carries a style. */
  text: string;
  /** The style of the runs of the row, as spans of its text (string indexes). */
  runs: HighlightSpan[];
  /** The line goes on in the row that followed this one on the screen: the width ended the row. */
  wrapped: boolean;
  /** The width of the terminal when the row was drawn. */
  width: number;
}

/** A line of the view: the line the program wrote. */
export interface ViewLine {
  text: string;
  /** The string indexes of TEXT where its rows ended on the terminal. */
  breaks: number[];
  /** The style of its cells, as spans of TEXT. */
  spans: HighlightSpan[];
}

/** The palette of 256 colours of xterm, as a frame draws it: `#rrggbb`. */
export function paletteHex(index: number): string {
  const i = Math.max(0, Math.min(255, Math.trunc(index)));
  const basic = ["#000000", "#cd0000", "#00cd00", "#cdcd00", "#0000ee", "#cd00cd", "#00cdcd", "#e5e5e5", "#7f7f7f", "#ff0000", "#00ff00", "#ffff00", "#5c5cff", "#ff00ff", "#00ffff", "#ffffff"];
  if (i < 16) return basic[i]!;
  if (i < 232) {
    const level = [0, 95, 135, 175, 215, 255];
    const n = i - 16;
    const hex = (v: number): string => v.toString(16).padStart(2, "0");
    return `#${hex(level[Math.floor(n / 36)]!)}${hex(level[Math.floor(n / 6) % 6]!)}${hex(level[n % 6]!)}`;
  }
  const gray = 8 + (i - 232) * 10;
  return `#${gray.toString(16).padStart(2, "0").repeat(3)}`;
}

const truecolor = (r: number, g: number, b: number): string =>
  `#${[r, g, b].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0")).join("")}`;

/** Whether a cell carries nothing: the default colours and no attribute. */
const isDefaultCell = (cell: Cell): boolean =>
  cell.fg === 0 && cell.bg === 0 && !cell.bold && !cell.italic && !cell.underline && !cell.reverse;

/** The style of a cell as a span of the view carries it (nothing for a cell of the default colours). */
export function styleOfCell(cell: Cell, defaults: DefaultColours): ANSIStyle {
  const style: ANSIStyle = {};
  let fg = cell.fg === -1 ? truecolor(cell.fgR ?? 0, cell.fgG ?? 0, cell.fgB ?? 0) : cell.fg > 0 ? paletteHex(cell.fg - 1) : undefined;
  let bg = cell.bg === -1 ? truecolor(cell.bgR ?? 0, cell.bgG ?? 0, cell.bgB ?? 0) : cell.bg > 0 ? paletteHex(cell.bg - 1) : undefined;
  if (cell.reverse) [fg, bg] = [bg ?? defaults.bg, fg ?? defaults.fg];
  if (fg !== undefined) style.fg = fg;
  if (bg !== undefined) style.bg = bg;
  if (cell.bold) style.bold = true;
  if (cell.italic) style.italic = true;
  if (cell.underline) style.underline = true;
  return style;
}

const sameStyle = (a: ANSIStyle, b: ANSIStyle): boolean =>
  a.fg === b.fg && a.bg === b.bg && a.bold === b.bold && a.italic === b.italic && a.underline === b.underline && a.dim === b.dim;

/** A row of the screen as it was drawn, to be kept (SPEC-681: the text, the runs, the width). */
export function rowOfCells(cells: Line, wrapped: boolean, width: number, defaults: DefaultColours): KeptRow {
  // The blanks at the end of a row that ENDS a line are padding, unless one carries a style. Those of a row the
  // line goes on from are cells the program filled: the spaces it wrote stay in the line.
  const trim = !wrapped;
  // the continuation cell of a wide character is not text
  // (the cell after a wide character that the screen buffer wrote is its continuation, a blank)
  const continuation: boolean[] = cells.map((cell, i) => i > 0 && cell.char === " " && isWideChar(cells[i - 1]!.char));
  let end = cells.length;
  while (trim && end > 0 && !continuation[end - 1] && cells[end - 1]!.char === " " && isDefaultCell(cells[end - 1]!)) end--;
  let text = "";
  const runs: HighlightSpan[] = [];
  let open: { start: number; style: ANSIStyle } | null = null;
  for (let i = 0; i < end; i++) {
    if (continuation[i]) continue;
    const cell = cells[i]!;
    if (isDefaultCell(cell)) {
      if (open !== null) { runs.push({ start: open.start, end: text.length, style: open.style }); open = null; }
    } else if (open === null) {
      open = { start: text.length, style: styleOfCell(cell, defaults) };
    } else if (!sameStyle(open.style, styleOfCell(cell, defaults))) {
      runs.push({ start: open.start, end: text.length, style: open.style });
      open = { start: text.length, style: styleOfCell(cell, defaults) };
    }
    text += cell.char;
  }
  if (open !== null) runs.push({ start: open.start, end: text.length, style: open.style });
  return { text, runs, wrapped, width };
}

/** One line of the view from the rows it was drawn over (in order). */
export function lineOfRows(rows: readonly KeptRow[]): ViewLine {
  let text = "";
  const breaks: number[] = [];
  const spans: HighlightSpan[] = [];
  rows.forEach((row, i) => {
    spans.push(...row.runs.map((run) => ({ start: run.start + text.length, end: run.end + text.length, style: run.style })));
    text += row.text;
    if (i < rows.length - 1) breaks.push(text.length);
  });
  return { text, breaks, spans };
}

/**
 * The rows a terminal keeps, at most `limit` of them: at the limit the oldest goes first. `lines` says where each
 * line of the kept rows begins (the index of its first row).
 */
export class TerminalHistory {
  readonly limit: number;
  private rows: KeptRow[] = [];
  private lineStarts: number[] = [];
  /** How many whole lines stopped being kept since the terminal began (the limit was reached): it only grows. */
  private dropped = 0;

  constructor(limit: number = DEFAULT_HISTORY_LIMIT) {
    this.limit = Math.max(0, Math.trunc(limit));
  }

  /** How many whole lines stopped being kept because the limit was reached, since the beginning. */
  get linesDropped(): number {
    return this.dropped;
  }

  /** How many rows are kept. */
  get length(): number {
    return this.rows.length;
  }

  /** How many whole lines are kept (a last line that goes on past the last kept row is not counted). */
  get lineCount(): number {
    const last = this.rows[this.rows.length - 1];
    return this.lineStarts.length - (last?.wrapped ? 1 : 0);
  }

  /** The row kept at INDEX (0 is the oldest), or undefined. */
  row(index: number): KeptRow | undefined {
    return this.rows[index];
  }

  /** The kept rows from FROM, at most COUNT. */
  rowsFrom(from: number, count: number): KeptRow[] {
    return this.rows.slice(from, from + count);
  }

  /** The rows of the last line kept when it goes on past them (its last row was wrapped): empty otherwise. */
  get openRow(): KeptRow[] {
    const last = this.rows[this.rows.length - 1];
    if (last === undefined || !last.wrapped) return [];
    return this.rows.slice(this.lineStarts[this.lineStarts.length - 1]!);
  }

  /** The kept rows of the whole line INDEX (0 is the oldest line kept). */
  rowsOfLine(index: number): KeptRow[] {
    if (index < 0 || index >= this.lineCount) return [];
    const from = this.lineStarts[index]!;
    const to = index + 1 < this.lineStarts.length ? this.lineStarts[index + 1]! : this.rows.length;
    return this.rows.slice(from, to);
  }

  /** Keep ROW (it left the top of the screen). At the limit the oldest row goes first. */
  push(row: KeptRow): void {
    if (this.limit === 0) return;
    const last = this.rows[this.rows.length - 1];
    if (last === undefined || !last.wrapped) this.lineStarts.push(this.rows.length);
    this.rows.push(row);
    if (this.rows.length > this.limit) {
      this.rows.shift();
      // The first line lost its first row: a line of one row is gone (the next line began at the row that is now
      // the first); a line of several rows begins with the row that is now the first. Every other line begins
      // one row earlier.
      if (this.lineStarts[0] === 0 && this.lineStarts[1] === 1) { this.lineStarts.shift(); this.dropped++; }
      this.lineStarts = this.lineStarts.map((start) => Math.max(0, start - 1));
    }
  }

  /** Nothing is kept. */
  clear(): void {
    this.rows = [];
    this.lineStarts = [];
  }
}
