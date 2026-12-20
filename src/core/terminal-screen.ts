/**
 * @file terminal-screen.ts
 * @description #681 — the screen of a terminal with what it keeps: the screen buffer (the cells the parser
 * writes), the parser, and the rows that left the top of the screen (the history). ONE door for the output of a
 * program: `feed`. No pseudo-terminal here: the terminal manager owns it and hands the bytes to this.
 *
 * The view of the terminal is the lines the program wrote: the lines kept above the screen, then the lines of
 * the live screen (the alternate screen while a program has it on).
 *
 * @see SPEC-681 terminal-view
 */

import { ANSIParser } from "../syntax/ansi-parser.ts";
import { ScreenBuffer } from "./screen-buffer.ts";
import { DEFAULT_HISTORY_LIMIT, TerminalHistory, lineOfRows, rowOfCells, type DefaultColours, type KeptRow, type ViewLine } from "./terminal-history.ts";

export { DEFAULT_HISTORY_LIMIT, type KeptRow, type ViewLine };

/** The colours of the theme the editor draws by default (the text, and what is behind it). */
export const DEFAULT_COLOURS: DefaultColours = { fg: "#abb2bf", bg: "#282c34" };

/** A screen of a terminal and what it keeps. */
export interface TerminalScreen {
  /** The cells of the live screen: what the program draws now. */
  readonly screen: ScreenBuffer;
  /** The rows that left the top of the primary screen. */
  readonly history: TerminalHistory;
  /** Changes at every output fed and at every change of size: what tells a view it is behind. */
  readonly version: number;
  /** The output of a program, as its pseudo-terminal gave it. */
  feed(data: string): void;
  /** The terminal changes its size. */
  resize(cols: number, rows: number): void;
  /** #681: the program asked for the keys of an application (DECCKM): its arrows are `ESC O A` to `ESC O D`. */
  readonly applicationCursorKeys: boolean;
  /** How many rows are kept above the screen. */
  keptCount(): number;
  /** How many whole lines stopped being kept because the limit was reached, since the beginning. */
  linesDropped(): number;
  /** The rows kept, from FROM, at most COUNT. */
  keptRows(from: number, count: number): KeptRow[];
  /** How many lines the view has: the lines kept and the lines of the live screen. */
  lineCount(): number;
  /** The lines of the view from FROM, at most COUNT. */
  viewLines(from: number, count: number): ViewLine[];
  /** The text of the view: its lines joined by a newline. */
  viewText(): string;
}

/** Make a screen of ROWS by COLS that keeps at most HISTORY LIMIT rows (DEFAULT_HISTORY_LIMIT when not given). */
export function createTerminalScreen(rows: number, cols: number, historyLimit: number = DEFAULT_HISTORY_LIMIT, colours: DefaultColours = DEFAULT_COLOURS): TerminalScreen {
  const screen = new ScreenBuffer(rows, cols);
  const history = new TerminalHistory(historyLimit);
  let version = 0;
  // The ops of the parser go to the screen as they are: the screen reads -1 as "the row (or the column) of the
  // cursor", and tells a carriage return from a position given for a row (#681).
  const parser = new ANSIParser((op) => screen.apply(op));
  screen.onRowLeaving = (cells, wrapped) => history.push(rowOfCells(cells, wrapped, screen.cols, colours));
  screen.onScrollbackCleared = () => history.clear();

  /** The rows of the live screen as they are drawn now. The rows below the last row with something on it and below
   *  the row of the cursor are not lines yet: the program did not write them. */
  const liveRows = (): KeptRow[] => {
    const rows: KeptRow[] = [];
    let last = screen.cursor.row;
    for (let r = 0; r < screen.rows; r++) {
      rows.push(rowOfCells(screen.cells[r]!, screen.isContinuedRow(r + 1), screen.cols, colours));
      if (rows[r]!.text !== "" || rows[r]!.runs.length > 0) last = Math.max(last, r);
    }
    return rows.slice(0, Math.min(last, screen.rows - 1) + 1);
  };
  /** The lines of a run of rows: a row that goes on in the next one is joined to it. */
  const linesOf = (rows: readonly KeptRow[]): KeptRow[][] => {
    const groups: KeptRow[][] = [];
    let group: KeptRow[] = [];
    for (const row of rows) {
      group.push(row);
      if (!row.wrapped) { groups.push(group); group = []; }
    }
    if (group.length > 0) groups.push(group);
    return groups;
  };
  /** The lines of the view, made again when the terminal changed since they were made. */
  let madeFor = -1;
  let lines: ViewLine[] = [];
  const allLines = (): ViewLine[] => {
    if (madeFor === version) return lines;
    const groups: KeptRow[][] = [];
    const kept = history.lineCount;
    for (let i = 0; i < kept; i++) groups.push(history.rowsOfLine(i));
    // the last line kept may go on in the first row of the screen
    const open = history.openRow;
    const live = linesOf(liveRows());
    // the last line kept goes on in the first row of the screen only when the screen says so: after a clear of
    // the screen, or a switch to the alternate screen, that row is another line
    if (open.length > 0) groups.push(screen.isContinuedRow(0) ? [...open, ...(live.shift() ?? [])] : open);
    groups.push(...live);
    lines = groups.map(lineOfRows);
    madeFor = version;
    return lines;
  };

  return {
    screen,
    history,
    get version() { return version; },
    get applicationCursorKeys() { return parser.applicationCursorKeys; },
    feed: (data: string) => { version++; parser.feed(data); },
    resize: (cols: number, rows: number) => { version++; screen.resize(rows, cols); },
    keptCount: () => history.length,
    linesDropped: () => history.linesDropped,
    keptRows: (from: number, count: number) => history.rowsFrom(from, count),
    lineCount: () => allLines().length,
    viewLines: (from: number, count: number) => allLines().slice(from, from + count),
    viewText: () => allLines().map((line) => line.text).join("\n"),
  };
}
