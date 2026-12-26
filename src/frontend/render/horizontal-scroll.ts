// horizontal-scroll.ts — #497: the side-to-side scroll of a buffer whose lines do not wrap.
//
// THE RULES ARE NEOVIM 0.11.2's, read from its source and measured against it
// (test/fixtures/hscroll-497/: the table of answers and the probes). The
// names in comments are its functions:
//
//   followLeft      curs_columns()   (src/nvim/move.c): the first visible column
//                   that keeps the cursor in the window. It is THE calculation of
//                   the first visible column: the renderer asks it before it draws,
//                   and the editor asks it after every key (so the column the
//                   editor holds is the one Neovim holds).
//   setLeftcol()    set_leftcol()    (src/nvim/cursor.c): a scroll asked by a key.
//                   The cursor is moved into the text the window shows.
//   columnAtCell()  coladvance()     (src/nvim/cursor.c): the character that
//                   covers a cell of the line.
//   windowRow()     win_line()       (src/nvim/drawscreen.c): the cells of one row.
//
// A CELL is a column of the screen, counted from the first character of the
// line. A COLUMN is an offset in the line's string (what the cursor holds).
// The two settings live in the editor config: `sidescroll` (the least number
// of cells a scroll moves; 0 puts the cursor in the middle) and `sidescrolloff`
// (the cells kept free beside the cursor).
//
// #503: A TAB has cells here too. The functions below that are given a LINE and a COLUMN of the buffer make its
// display text first (`displayLineOf`, width.ts: the tab as the blanks it covers) — `followedLeft`, `scrolledTo`,
// `cursorCellsOf`, `columnAtCell`. Inside this module a text has no tab: `windowRow` and what it uses are given
// the display text by the renderer, where its indexes are the indexes of the row. A tab is ONE character: its
// cells are a start and an end (`cursorCellsOf`), and the column of the cursor on the screen is its END.
import type { EditorConfig, HighlightSpan, LayoutNode, Window } from "../../core/contracts/editor.ts";
import type { TextBuffer } from "../../core/contracts/buffer.ts";
import { characterUnitsOf, unitEndAfter } from "../../core/character-units.ts";
import { Either } from "../../utils/task-either.ts";
import { computeLayout } from "../../core/window-layout.ts";
import { gutterConfigFromState, gutterDisplayWidth, type GutterConfig } from "./gutter.ts";
import { cursorCellOf, displayLineOf, sliceToVisualWidth, stringWidth, TAB_WIDTH_DEFAULT, tabWidthOf } from "./width.ts";

/** The minor mode of the edge marks (`>` in the last cell when the line goes on, `<` in the first when
 *  text is hidden to the left): drawn only while it is on. */
export const EDGE_MARKS_MODE = "edge-marks";
export const edgeMarksOn = (modes: readonly string[] | undefined): boolean => (modes ?? []).includes(EDGE_MARKS_MODE);

export const SIDESCROLL_DEFAULT = 1;
export const SIDESCROLLOFF_DEFAULT = 0;
export const sidescrollOf = (config: Pick<EditorConfig, "sidescroll">): number => Math.max(0, Math.floor(config.sidescroll ?? SIDESCROLL_DEFAULT));
export const sidescrolloffOf = (config: Pick<EditorConfig, "sidescrolloff">): number => Math.max(0, Math.floor(config.sidescrolloff ?? SIDESCROLLOFF_DEFAULT));

/** The columns the text of a buffer has on a terminal: the terminal's width less the gutter. */
export function textWidthOf(terminalWidth: number, lineCount: number, modes: readonly string[] | undefined, config: GutterConfig): number {
  return Math.max(1, terminalWidth - gutterDisplayWidth(lineCount, gutterConfigFromState(modes, config)));
}

/** What `focusedPaneWidth` needs of the model of the editor: the windows, the focused one and their layout. */
export interface PaneView {
  readonly windows?: readonly Window[];
  readonly currentWindowIndex?: number;
  readonly windowLayout?: LayoutNode;
}

/** The width of the pane of the FOCUSED window, as the renderer lays the panes out (`computeLayout`: the cell at
 *  the index of the focused window). The side-to-side scroll is measured in the columns of THAT pane — by the
 *  editor after a key and by the keys through `window-text-width` — never in those of the whole terminal, which
 *  is what the renderer draws (#497, round 2). With one window it is the width of the terminal. */
export function focusedPaneWidth(view: PaneView, size: { width: number; height: number }): number {
  const windows = view.windows;
  if (!windows || windows.length <= 1) return size.width;
  return computeLayout([...windows], size.width, size.height, view.windowLayout)[view.currentWindowIndex ?? 0]?.width ?? size.width;
}

/** What `focusedPaneHeight` reads more than the panes: the mode (a prompt of `:` or of M-x takes a row) and the
 *  tabs (their bar takes one). */
export interface PaneRowsView extends PaneView {
  readonly mode?: string;
  readonly tabs?: readonly unknown[];
}

/** The rows of the pane of the FOCUSED window (#912), as the renderer lays the panes out: with one window the buffer
 *  area of a renderer — the rows of the terminal less its status line, the line of the prompt of `:` or of M-x and
 *  the bar of the tabs (`captureFrame`, the client and Steep count them the same way) — and with a split the cell of
 *  the focused window in that area. The lines a minibuffer takes and the row a spinner reserves are not taken
 *  out here: they make the area of a frame SMALLER, and a smaller area begins at that top or below it, never
 *  above (after a key the cursor is inside the window this counts). */
export function focusedPaneHeight(view: PaneRowsView, size: { width: number; height: number }): number {
  const tabBarHeight = (view.tabs?.length ?? 0) > 1 ? 1 : 0;
  const promptHeight = view.mode === "command" || view.mode === "mx" ? 1 : 0;
  const area = Math.max(1, size.height - 1 - promptHeight - tabBarHeight);
  const windows = view.windows;
  if (!windows || windows.length <= 1) return area;
  return computeLayout([...windows], size.width, area, view.windowLayout)[view.currentWindowIndex ?? 0]?.height ?? area;
}

/** One character of a text and the cell it starts at. The text has no tab (#503: a tab reaches this module
 *  as the blanks of a display text, or the rule below is asked for it by `cursorCellOf`). */
interface Unit { from: number; text: string; cell: number; width: number }

function unitsOf(text: string): Unit[] {
  const units: Unit[] = [];
  let from = 0;
  let cell = 0;
  for (const unit of characterUnitsOf(text)) {
    const width = unit === "\t" ? 1 : stringWidth(unit);
    units.push({ from, text: unit, cell, width });
    from += unit.length;
    cell += width;
  }
  return units;
}

/** The cells the cursor's character covers on its line (Neovim's getvvcol: the start and the end of the
 *  character). A tab gives its first and its last cell (#503; TABWIDTH is the width of a tab). Past the end of
 *  the line the cursor covers one empty cell, as on an empty line. */
export function cursorCellsOf(line: string, column: number, tabWidth: number = TAB_WIDTH_DEFAULT): { start: number; end: number } {
  const shown = displayLineOf(line, tabWidth);
  const at = shown.indexOf(column);
  const start = stringWidth(shown.text.slice(0, at)) + Math.max(0, column - line.length);
  if (line.length === 0 || column >= line.length) return { start, end: start };
  // the character ends where the next one begins; a column inside a character unit is where that unit starts,
  // so its end is the column AFTER the unit in the display text
  const afterUnit = shown.columnAt(unitEndAfter(shown.text, at));
  const next = shown.indexOf(Math.max(column + 1, afterUnit));
  return { start, end: Math.max(start, start + stringWidth(shown.text.slice(at, next)) - 1) };
}

/** The column of the cursor ON THE SCREEN for the cursor's character: its first cell, and the LAST cell of a
 *  tab (Neovim's `virtcol` and `wincol` of a tab; the terminal's cursor goes there). */
export function cursorShownCell(line: string, column: number, tabWidth: number = TAB_WIDTH_DEFAULT): number {
  const cells = cursorCellsOf(line, column, tabWidth);
  return line[column] === "\t" ? cells.end : cells.start;
}

/** The character that covers CELL of LINE (Neovim's coladvance): the one whose first cell is at or before
 *  CELL; the last character when CELL lies past the end of the line; column 0 on an empty line. A cell inside
 *  a tab is the tab (#503). */
export function columnAtCell(line: string, cell: number, tabWidth: number = TAB_WIDTH_DEFAULT): number {
  const shown = displayLineOf(line, tabWidth);
  const units = unitsOf(shown.text);
  const last = units[units.length - 1];
  if (!last) return 0;
  for (const unit of units) {
    if (unit.cell + unit.width > cell) return shown.columnAt(unit.from);
  }
  return shown.columnAt(last.from);
}

/**
 * THE CALCULATION (Neovim's curs_columns): the first visible column that keeps the cursor's character
 * in a window of WIDTH cells whose first column is LEFT.
 *
 * The cursor may come `margin` cells from either edge. When it is outside that room:
 *   - far outside (half the window or more), or with `sidescroll` 0, or when there is not room on
 *     both sides: the cursor is put in the middle of the window;
 *   - else the window scrolls by the missing cells, and never less than `sidescroll`.
 */
export function followLeft(cells: { start: number; end: number }, left: number, width: number, step: number, margin: number): number {
  const offLeft = cells.start - left - margin;
  const offRight = cells.end - left - width + margin + 1;
  if (offLeft >= 0 && offRight <= 0) return left;
  const diff = offLeft < 0 ? -offLeft : offRight;
  const half = Math.floor(width / 2);
  let next: number;
  if (step === 0 || diff >= half || offRight >= offLeft) {
    next = cells.start - half;
  } else {
    const scroll = Math.max(diff, step);
    next = offLeft < 0 ? left - scroll : left + scroll;
  }
  return Math.max(0, next);
}

/** The first visible column to hold after a key, on a terminal of TERMINALWIDTH columns: what the
 *  calculation gives for the cursor of VIEW, and 0 when the buffer WRAPS (a wrapped buffer is never
 *  scrolled to the side — Neovim resets the column when 'wrap' is set). MODES are the buffer's minor
 *  modes: they give the gutter. */
export function leftAfterKey(
  view: { cursorPosition: { line: number; column: number }; currentBuffer?: TextBuffer; viewportLeft?: number; config: EditorConfig },
  wraps: boolean,
  modes: readonly string[],
  terminalWidth: number,
): number {
  const buffer = view.currentBuffer;
  const line = buffer?.getLine(view.cursorPosition.line);
  const lineCount = buffer?.getLineCount();
  if (wraps || !line || Either.isLeft(line) || !lineCount || Either.isLeft(lineCount)) return 0;
  return followedLeft(line.right, view.cursorPosition.column, view.viewportLeft ?? 0, textWidthOf(terminalWidth, lineCount.right, modes, view.config), view.config);
}

/** The first visible column the calculation gives for a cursor, when the editor holds LEFT. */
export function followedLeft(line: string, column: number, left: number, width: number, config: Pick<EditorConfig, "sidescroll" | "sidescrolloff"> & { tabWidth?: number }): number {
  return followLeft(cursorCellsOf(line, column, tabWidthOf(config)), left, width, sidescrollOf(config), sidescrolloffOf(config));
}

/**
 * The result of a scroll asked by a key (Neovim's set_leftcol): the first visible column and the column
 * the cursor is moved to. Nothing moves when the column does not change.
 *
 * The cursor is moved into the text the window shows: to its last cell (less the margin) when it is right
 * of the window, to `margin` cells from the left when it is left of it; then, when the character under
 * the cursor is cut by an edge, on to its neighbour — and when there is none (the last character of the
 * line), the window comes back to that character instead.
 */
export function scrolledTo(line: string, column: number, left: number, asked: number, width: number, config: Pick<EditorConfig, "sidescrolloff"> & { tabWidth?: number }): { left: number; column: number } {
  if (asked === left) return { left, column };
  const margin = sidescrolloffOf(config);
  const last = asked + width - 1;
  const tabWidth = tabWidthOf(config);
  const cells = cursorCellsOf(line, column, tabWidth);
  let at = column;
  if (cells.start > last - margin) at = columnAtCell(line, last - margin, tabWidth);
  else if (cells.start < asked + margin) at = columnAtCell(line, asked + margin, tabWidth);
  // the cut rules are read on the display text (#503): the cells of the character AT are those of its unit
  // there — a tab cut by an edge is cut like a wide character
  const shown = displayLineOf(line, tabWidth);
  const character = cursorCellsOf(line, at, tabWidth);
  if (at < line.length) {
    if (character.end > last) {
      // the character does not fit before the right edge: one back
      at = shown.columnAt(Math.max(0, shown.indexOf(at) - 1));
    } else if (character.start < asked) {
      // the character starts before the left edge: one on
      const next = shown.indexOf(at + 1);
      if (next < shown.text.length) at = shown.columnAt(next);
      else return { left: character.start, column: at };
    }
  }
  return { left: asked, column: at };
}

/** What one row of a buffer that does not wrap shows, from its first visible column. */
export interface RowWindow {
  /** The text of the row, exactly `width` cells: a mark is one character of it. */
  text: string;
  /** The cells before the text: a `<` over a character the left edge cuts (always), and over the
   *  character at the first visible column when the marks are on. */
  lead: number;
  /** The column of the line's first character shown (`1` after it is a mark). */
  from: number;
  /** The string length of the text of the line the row shows: from `from`, before the padding and
   *  before a `>` at the end. */
  shown: number;
}

/**
 * One row of a buffer that does not wrap, from its first visible column LEFT in a window of WIDTH cells
 * (Neovim's win_line):
 *   - a wide character the left edge cuts is not drawn: a `<` stands on the cell it leaves;
 *   - a wide character that does not fit in the last cell is not drawn: a `>` stands there;
 *   - with the marks on, the character at the first visible column (when text is hidden to the left) is
 *     covered by `<` on each of its cells, and the last cell shows `>` when the line goes on past it;
 *   - with the marks on, a line that is NOT scrolled and goes on past the window ends in `..>`: the decision
 *     of the user (2026-12-16, "Dots then >") — Neovim's `>` in the last cell, and the two dots of the old
 *     `...` of tmax on the two cells before it, over the text. The old `«` and `»` are drawn nowhere: their
 *     cells are the cells of `<` and `>`. With the marks off nothing is drawn at either edge.
 * The character at the first visible column is taken from the line, never from the slice: a cut that
 * falls inside a wide character drops that character (#382).
 */
export function windowRow(line: string, left: number, width: number, marks: boolean): RowWindow {
  if (left <= 0) return cutRow(line, 0, 0, width, marks, marks);
  const lineWidth = stringWidth(line);
  if (lineWidth <= left) return { text: " ".repeat(width), lead: 0, from: line.length, shown: 0 };
  const units = unitsOf(line);
  const index = units.findIndex((unit) => unit.cell + unit.width > left);
  const unit = units[index]!;
  // the character covering the first visible cell
  const cut = unit.cell < left || marks;
  const lead = cut ? unit.cell + unit.width - left : 0;
  const rest = units.slice(cut ? index + 1 : index);
  const first = rest[0];
  const text = first ? line.slice(first.from) : "";
  return cutRow(text, lead, first?.from ?? line.length, width, marks);
}

/** The row from TEXT (the rest of the line), after LEAD cells of marks; FROM is the column of its first character.
 *  With DOTS (a line that is not scrolled, the marks on) a line that goes on past the window ends in `..>`. */
function cutRow(text: string, lead: number, from: number, width: number, marks: boolean, dots = false): RowWindow {
  const room = width - lead;
  const textWidth = stringWidth(text);
  // DOTS is passed only with the marks on. A line that is not scrolled and goes on past the window: the last
  // three cells are `..>` (a wide character that does not fit before them leaves its cell blank, as the old
  // `...` did). A window of three cells or fewer has no room for the dots: it is cut as every row is.
  if (dots && room > 3 && textWidth > room) {
    const body = sliceToVisualWidth(text, room - 3);
    const blank = room - 3 - stringWidth(body);
    return { text: "<".repeat(lead) + body + " ".repeat(Math.max(0, blank)) + "..>", lead, from, shown: body.length };
  }
  const fits = sliceToVisualWidth(text, room);
  const used = stringWidth(fits);
  const lastFit = unitsOf(fits).at(-1);
  // the row is exactly full and a NARROW character sits on its last cell while the line goes on: with
  // the marks on that character makes room for a `>` (a wide character that ends on the last cell takes
  // both cells, as in Neovim: no `>` beside it)
  const goesOn = marks && used === room && lastFit?.cell === room - 1 && textWidth > used;
  // a wide character starts on the last cell and does not fit: the cell is left to a `>` (always)
  const wideCut = used === room - 1 && textWidth > used;
  const body = goesOn && lastFit ? fits.slice(0, lastFit.from) : fits;
  const textCells = lead + stringWidth(body) + (goesOn || wideCut ? 1 : 0);
  return { text: "<".repeat(lead) + body + (goesOn || wideCut ? ">" : "") + " ".repeat(Math.max(0, width - textCells)), lead, from, shown: body.length };
}

/** The index in a row's text of the cursor's character: `lead` past the marks, at its cell from the first
 *  one shown; the first mark when the cursor's character is hidden to the left of the row. */
export function cursorIndexInRow(row: RowWindow, cursorCell: number, left: number): number {
  const first = left + row.lead;
  if (cursorCell < first) return 0;
  return row.lead + cursorCell - first;
}

/** The spans of a line as the row shows them: cut to the text the row shows and moved past its marks. */
export function spansOfRow(spans: HighlightSpan[] | undefined, row: RowWindow): HighlightSpan[] {
  if (!spans || spans.length === 0) return [];
  const cut: HighlightSpan[] = [];
  for (const span of spans) {
    const start = Math.max(span.start - row.from, 0);
    const end = Math.min(span.end - row.from, row.shown);
    if (start < end) cut.push({ ...span, start: start + row.lead, end: end + row.lead });
  }
  return cut;
}
