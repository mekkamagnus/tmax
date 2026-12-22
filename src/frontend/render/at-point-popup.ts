/**
 * @file at-point-popup.ts
 * @description #807 — a popup AT A POINT OF A BUFFER, on the model of which-key (`which-key-overlay.ts`): Steep
 * `style()` for every colour, a cell width (#379), one door that cuts a row to the cells a pane has left.
 *
 * The popup T-Lisp sends carries no place on the SCREEN: it names a POSITION OF THE BUFFER its text is tied
 * to, and its rows (a text and, apart, an annotation — as which-key carries a key and its command apart, so the
 * two columns are aligned here and the annotation is cut first). The place on the screen is worked out here, at
 * every frame, from the frame the frontend draws — so a scroll, a wrap or a terminal resized under the popup
 * moves it with its point, with no round trip to the daemon. The popup lives in the PANE of its point and never
 * leaves it.
 */

import type { AtPointPopup, AtPointPopupRow, EditorState } from "../../core/contracts/editor.ts";
import { computeLayout, type WindowCell } from "../../core/window-layout.ts";
import { style, type AnsiColor } from "../../steep/matcha.ts";
import { foldsDrawnOf, getBufferPositionScreenOffset, getVisibleViewportTop, getWrappedRowOfPosition, getWrappedViewportTop, hiddenInFold, wordWrapActive } from "./buffer-lines.ts";
import { sliceToVisualWidth, stringWidth } from "./width.ts";

export interface PopupPlacement {
  /** The first row of the popup, counted from the first row of the buffer area. */
  row: number;
  /** The column of its left edge on the terminal. */
  col: number;
  /** Its width, in cells: every row of LINES is that wide. */
  width: number;
  /** Its rows, styled, each as wide as the popup: nothing of the row behind it shows through UNDER it, and
   *  everything left and right of it stays. */
  lines: string[];
}

const BG = "#1a3a6a";
const BAR = "#58a6ff";
const ACCENT = "#f0883e";
const TEXT = "#c9d1d9";
const ANNOTATION = "#8b949e";
/** The bar and the blank after it: the cells the popup puts LEFT of its point. */
const LEADING = 2;
/** The cells between the column of the text and that of the annotation. */
const GAP = 2;
const ON_BG = { bg: BG as AnsiColor };

const widest = (texts: readonly string[]): number => texts.reduce((most, text) => Math.max(most, stringWidth(text)), 0);
/** A styled text cut to WIDTH cells and padded to them, on the background of the popup. */
const styled = (text: string, width: number, looks: { fg?: AnsiColor; bold?: boolean }): string =>
  style(pad(sliceToVisualWidth(text, width), width), { ...ON_BG, ...looks });
const pad = (text: string, width: number): string => text + " ".repeat(Math.max(0, width - stringWidth(text)));

/** One row of the popup: the bar, a blank, the text of its column and the annotation of its own (when the popup
 * has one), the whole as wide as the box. The row that is selected has the bar of the accent and a bright text. */
function renderRow(row: AtPointPopupRow, boxWidth: number, textWidth: number, annotationWidth: number, selected: boolean): string {
  let line = style("│ ", { fg: (selected ? ACCENT : BAR) as AnsiColor, bold: selected, ...ON_BG })
    + styled(row.text, textWidth, { fg: (selected ? "#ffffff" : TEXT) as AnsiColor, bold: selected });
  if (annotationWidth > 0) line += styled("  ", GAP, {}) + styled(row.annotation ?? "", annotationWidth, { fg: ANNOTATION });
  // the row is as wide as the box, on the background of the popup to its last cell: a count wider than the rows
  // leaves no hole in the popup (round 1)
  const used = LEADING + textWidth + (annotationWidth > 0 ? GAP + annotationWidth : 0);
  if (used < boxWidth) line += styled("", boxWidth - used, {});
  return line;
}

/** The last row of the popup when it carries a count: the bar of a row that is not selected, then the count at
 * the right edge of the popup, in the colour of an annotation. */
function renderCount(count: string, boxWidth: number): string {
  const room = Math.max(0, boxWidth - LEADING);
  const shown = sliceToVisualWidth(count, room);
  return style("│ ", { fg: BAR, ...ON_BG }) + styled(" ".repeat(Math.max(0, room - stringWidth(shown))) + shown, room, { fg: ANNOTATION });
}

/** The width of the popup, of its column of texts and of its column of annotations. What its rows ask for; the
 * annotation is cut to the room left RIGHT of the point once the text is there (so the text stays under the
 * symbol), and left out when nothing is left or when the text alone fills the pane. A count makes the popup as
 * wide as it needs, never wider than the pane. ANCHORCOL is the cell of the point, counted from the first cell of
 * the pane; WIDTH is the width of the pane. */
export function popupWidths(rows: readonly AtPointPopupRow[], count: string | undefined, anchorCol: number, width: number): { box: number; text: number; annotation: number } {
  const text = Math.max(1, widest(rows.map((row) => row.text)));
  const asksAnnotation = rows.some((row) => (row.annotation ?? "") !== "");
  const roomRight = width - Math.max(0, anchorCol - LEADING);
  let annotation = asksAnnotation ? widest(rows.map((row) => row.annotation ?? "")) : 0;
  if (LEADING + text + (asksAnnotation ? GAP + annotation : 0) > roomRight) {
    const kept = roomRight - LEADING - text - (asksAnnotation ? GAP : 0);
    annotation = kept > 0 ? Math.min(annotation, kept) : 0;
  }
  // a text wider than the pane is cut to it; its annotation was left out above (no room was left after the text)
  const textKept = Math.min(text, Math.max(1, width - LEADING));
  const ofRows = LEADING + textKept + (annotation > 0 ? GAP + annotation : 0);
  const ofCount = count ? LEADING + stringWidth(count) : 0;
  return { box: Math.min(width, Math.max(ofRows, ofCount)), text: textKept, annotation };
}

/** A rectangle of the terminal: a pane, as `computeLayout` lays the panes out (a single pane is the whole
 *  buffer area). */
export interface PaneRect { x: number; y: number; width: number; height: number }

/**
 * Where a popup goes in its pane, and what it paints. ANCHORROW and ANCHORCOL are the row of the pane and the
 * column of the terminal where the point of the popup is; both are counted from the first row and the first cell
 * of ITS pane (PANE says where that pane stands on the terminal).
 *
 * - Under the line of the point; its bar and a blank stand left of the point, so the text of a row begins
 *   under the first character of the symbol (as corfu draws it).
 * - The annotation is cut when the popup would pass the edge of the pane; the whole popup is moved left when
 *   even its text does not fit in the room right of the point.
 * - A popup wider than the pane takes the whole width of the pane and each of its rows is cut.
 * - Over the line of the point when no room is left under it: its last row right above the line is tried
 *   first, as corfu does. A popup that fits neither under nor over its line (taller than half the pane and
 *   shorter than the pane) is drawn against the last row of the pane, over its line; a popup taller than the
 *   pane is drawn from the first row of the pane and cut.
 */
export function placePopup(anchorRow: number, anchorCol: number, popup: AtPointPopup, pane: PaneRect): PopupPlacement | undefined {
  const { width, height } = pane;
  const rows = popup.rows;
  if (rows.length === 0 || width < LEADING + 1 || height < 1) return undefined;
  const { box: boxWidth, text: textWidth, annotation: annotationWidth } = popupWidths(rows, popup.count, anchorCol, width);
  const col = pane.x + Math.max(0, Math.min(anchorCol - LEADING, width - boxWidth));
  const lines = rows.map((row, index) => renderRow(row, boxWidth, textWidth, annotationWidth, index === popup.current));
  if (popup.count) lines.push(renderCount(popup.count, boxWidth));
  const drawn = lines.length;
  let rowInPane: number;
  if (anchorRow + 1 + drawn <= height) rowInPane = anchorRow + 1;
  else if (anchorRow - drawn >= 0) rowInPane = anchorRow - drawn;
  else rowInPane = Math.max(0, Math.min(height - drawn, anchorRow));
  return { row: pane.y + rowInPane, col, width: boxWidth, lines: lines.slice(0, Math.max(0, Math.min(drawn, height - rowInPane))) };
}

/** The key of the buffer a frame shows (a filename, else the name of the buffer), as the primitive names the
 *  buffer a popup is opened in. */
const bufferKeyOf = (state: EditorState): string => state.currentFilename ?? state.currentBufferName ?? "*scratch*";

/**
 * The popup the state holds, placed for a frame of WIDTH columns whose buffer area has BUFFERHEIGHT rows: the
 * point it is tied to is put on the screen by the calculation that places the cursor (the gutter, the scroll to
 * the side, the wrap and the panes are its). Nothing when the state holds no popup with a row, when the popup
 * was not opened in the buffer the frame shows, when the point is not on a row of the window (a line under the
 * window; under wrap, the row of the POINT, not its line alone), or on a frame of a terminal (its rows are a
 * program's).
 */
export function atPointPopupOnScreen(state: EditorState, width: number, bufferHeight: number): PopupPlacement | undefined {
  const popup = state.atPointPopup;
  if (!popup || popup.rows.length === 0 || state.mode === "terminal" || state.terminalView) return undefined;
  if (popup.buffer !== bufferKeyOf(state)) return undefined;
  // the pane of the focused window, as the renderer lays the panes out; with one window it is the whole frame
  const windows = state.windows;
  const pane: WindowCell | undefined = windows && windows.length > 1
    ? computeLayout([...windows], width, bufferHeight, state.windowLayout)[state.currentWindowIndex ?? 0]
    : { windowId: "", x: 0, y: 0, width, height: bufferHeight };
  if (!pane) return undefined;
  // #807, round 2: the window of the popup is the window of ITS PANE, as the renderer draws it: its top is asked
  // with the HEIGHT of that pane (a pane stacked over another has fewer rows than the buffer area, and the
  // renderer draws it from a top of its own). BUFFERHEIGHT is replaced by the rows of the pane from here on.
  const rows = pane.height;
  const point = { line: popup.line, column: popup.column };
  // The point is on the screen or the popup is not. Under wrap the rows of a line are many: the row of the
  // POINT is asked for, counted from the window of the cursor and not clamped to it (round 1: a line below the
  // window, and a point on a row of its line below the window, were drawn on the last rows of the pane).
  // #807, round 3: folds count where the renderer draws them — in a frame of ONE window; the renderer of a pane
  // is given none, and every line of its window takes a row there (`foldsDrawnOf`).
  const folds = foldsDrawnOf(state);
  // a line hidden in a fold is on no row
  if (hiddenInFold(folds, popup.line)) return undefined;
  // under wrap the rows of a line are counted as the renderer of the pane counts them: with its folds, or with none
  const drawn = folds === state.foldRanges ? state : { ...state, foldRanges: undefined };
  if (wordWrapActive(state)) {
    // on the width of the whole terminal, as the cursor's are (getWrappedCursorRow): in a frame of several panes
    // with wrap on, the popup goes where that calculation puts the cursor of its point (the spec, "Out of this piece")
    if (popup.line < getWrappedViewportTop(drawn, rows, width)) return undefined;
    if (getWrappedRowOfPosition(drawn, rows, width, point) > rows - 1) return undefined;
  } else {
    const top = getVisibleViewportTop(drawn, rows);
    if (popup.line < top || popup.line > top + rows - 1) return undefined;
  }
  // the row and the cell of the point, counted from the first row and the first cell of ITS pane
  // with folds as the renderer of the pane draws them (`drawn`)
  const anchor = getBufferPositionScreenOffset(drawn, rows, width, point);
  return placePopup(anchor.row, anchor.col, popup, pane);
}
