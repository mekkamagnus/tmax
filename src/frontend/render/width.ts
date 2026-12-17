// width.ts — the render layer's ONE width model (#242, SPEC-242).
// Extracted from the private copies in buffer-lines.ts / tab-bar.ts so the
// wide-char parity test can gate PRODUCTION code (the old test re-implemented
// these helpers locally and gated nothing), backed by Bun 1.4's
// grapheme/ANSI-aware built-ins:
//   - stringWidth: CJK 2, emoji 2, ZWJ sequences ONE grapheme (2), combining
//     marks add 0, narrow non-ASCII 1, ANSI escapes 0 (the default — the
//     render paths measure display text or pre-styled lines, never escapes).
//   - sliceAnsi: slices by CELL COLUMNS but rounds INTO a wide grapheme at odd
//     boundaries (sliceAnsi("中a", 0, 1) is "中", width 2) — sliceToVisualWidth
//     guards that so it never returns more columns than asked for.
// Known limitation (unchanged by #242, and kept by #503): `stringWidth` counts
// a tab 0 — it has no place to count from. The cells of a tab on the screen are
// the tab stops at the end of this file (#503: `displayLineOf`), which every
// row of a buffer goes through.
//
// #379: `stringWidth` (through sliceToVisualWidth) is the ONE width function
// of everything that reaches the screen: the buffer rows, the block cursor,
// the ghost text, the tab bar, the minibuffer, the echo row (the TUI client
// and capture-frame), the rows of a terminal buffer, and the padding that
// `string-display-width` gives a markdown table cell — so that all of them
// agree on how wide a character is. The answers are pinned in
// test/unit/render-width-answers.test.ts. The terminal emulator's own grid
// (isWideChar, src/core/screen-buffer.ts) is not a render path and keeps its
// table: it gives every code point a cell.

// Bun 1.4 built-ins; feature-detected fallbacks for older runtimes
// (codex r40 ran 1.3.9 where Bun.sliceAnsi is absent — renders THREW). The
// fallback skips ANSI CSI sequences and counts East-Asian-wide code points
// as 2 cells; wide-GRAPHHEME grouping (ZWJ etc.) degrades to per-code-point
// — the wide-char parity suite gates the 1.4 path where it runs.
// #381: WHERE a character starts and ends is answered by ONE module for the
// render layer and the editing layer — src/core/character-units.ts. This
// file asks it for the units of a row; the render family's rules are the same.

import { characterUnitsOf, unitStartOf } from "../../core/character-units.ts";

// The three unit questions the render layer asks, from the one module that
// answers them. They were born here (#379) and are still read from here.
export { firstUnitOf, unitEndOf, unitStartOf } from "../../core/character-units.ts";

const bunSlice = (Bun as unknown as { sliceAnsi?: (t: string, s: number, e: number) => string }).sliceAnsi;
const bunWidth = (Bun as unknown as { stringWidth?: (s: string) => number }).stringWidth;

const WIDE_RE = /[\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE6F\uFF00-\uFF60\uFFE0-\uFFE6]/;

function cellWidth(str: string): number {
  let w = 0;
  let inEsc = false;
  for (const ch of str) {
    if (ch === "\u001b") { inEsc = true; continue; }
    if (inEsc) { if (ch === "m") inEsc = false; continue; }
    w += WIDE_RE.test(ch) ? 2 : 1;
  }
  return w;
}

function cellsOf(str: string): string[] {
  // One CSI sequence = ONE zero-width cell (the whole ESC..m run). The
  // r41 review caught the old flag logic emitting literal '[' fragments.
  const cells: string[] = [];
  let esc: string | null = null;
  for (const ch of str) {
    if (esc !== null) {
      esc += ch;
      if (ch === "m") { cells.push(esc); esc = null; }
      continue;
    }
    if (ch === "\u001b") { esc = ch; continue; }
    cells.push(ch);
  }
  if (esc !== null) cells.push(esc);
  return cells;
}

/** Test surface for the pre-1.4 fallback (r41: the scanner corrupted ANSI
 * and the slice exceeded widths — now unit-gated directly). */
export const _fallbackCells = { cellWidth, cellsOf, sliceCells };

function sliceCells(text: string, start: number, end: number): string {
  // Slice by CELL RANGE — a wide cell that would cross `end` is DROPPED
  // (never exceed the requested width; r41: slicing 中a to 1 col must not
  // return the 2-col 中). Escape cells ride along at their position.
  const cells = cellsOf(text);
  let w = 0;
  let out = "";
  for (const c of cells) {
    const cw = cellWidth(c);
    if (cw === 0) {
      if (w >= start && w > 0) out += c;
      continue;
    }
    if (w >= start && w + cw <= end) out += c;
    w += cw;
    if (w >= end) break;
  }
  return out;
}

export function stringWidth(str: string): number {
  if (bunWidth) return bunWidth(str);
  return cellWidth(str);
}

export function charWidth(ch: string): number {
  return stringWidth(ch);
}

export function sliceToVisualWidth(text: string, maxCols: number): string {
  if (bunSlice) {
    let end = maxCols;
    let slice = bunSlice(text, 0, end);
    while (stringWidth(slice) > maxCols && end > 0) {
      end -= 1;
      slice = bunSlice(text, 0, end);
    }
    return slice;
  }
  return sliceCells(text, 0, maxCols);
}

export function sliceFromVisualOffset(text: string, offset: number): string {
  if (bunSlice) return bunSlice(text, offset, Infinity);
  return sliceCells(text, offset, Number.MAX_SAFE_INTEGER);
}

export function fitToWidth(text: string, width: number): string {
  if (width <= 0) return "";
  const sw = stringWidth(text);
  if (sw <= width) return text + " ".repeat(width - sw);
  if (width <= 3) return sliceToVisualWidth(text, width);
  // #379: the cut leaves a cell empty when a wide character does not fit
  // before the dots; the row is still exactly `width` cells.
  const shown = sliceToVisualWidth(text, width - 3);
  return shown + "..." + " ".repeat(width - 3 - stringWidth(shown));
}

export function padAnsiToWidth(text: string, width: number): string {
  const sw = stringWidth(text); // ANSI-blind by default — no strip needed
  if (sw >= width) return text;
  return text + " ".repeat(width - sw);
}

// ── #379: the units of a rendered row ─────────────────────────────────────
// A rendered row is text with escape sequences in it. Three rules of the
// render path work on such a row — where the block cursor goes, where the
// ghost text is spliced in, where a row is cut — and all three must never
// split an escape sequence, a surrogate pair, or a base character from its
// combining marks. They share this one reading of a row: a list of TOKENS.

/** One token of a rendered row. An escape sequence takes no cell; a unit is
 *  one character as the terminal draws it (a wide character, an emoji with
 *  its sequence, a base with its marks). `index` is the token's offset in the
 *  row string, `cell` the screen cell it starts at. */
export interface RowToken {
  kind: "escape" | "unit";
  text: string;
  index: number;
  cell: number;
  width: number;
}

function escapeEnd(row: string, i: number): number {
  const next = row.charCodeAt(i + 1);
  if (next === 0x5b /* [ */) {
    // CSI: parameters and intermediates, then a final byte 0x40–0x7E.
    let j = i + 2;
    while (j < row.length && !(row.charCodeAt(j) >= 0x40 && row.charCodeAt(j) <= 0x7e)) j++;
    return Math.min(row.length, j + 1);
  }
  if (next === 0x5d /* ] */) {
    // OSC: until BEL, or ESC \.
    for (let j = i + 2; j < row.length; j++) {
      if (row.charCodeAt(j) === 0x07) return j + 1;
      if (row.charCodeAt(j) === 0x1b && row.charCodeAt(j + 1) === 0x5c) return j + 2;
    }
    return row.length;
  }
  // Any other two-byte sequence.
  return i + 2;
}

/** Read a rendered row as tokens: its escape sequences and its character units. */
export function tokenizeRow(row: string): RowToken[] {
  const tokens: RowToken[] = [];
  let index = 0;
  let cell = 0;
  while (index < row.length) {
    if (row.charCodeAt(index) === 0x1b) {
      const end = escapeEnd(row, index);
      tokens.push({ kind: "escape", text: row.slice(index, end), index, cell, width: 0 });
      index = end;
      continue;
    }
    // The run of plain text up to the next escape.
    let runEnd = row.indexOf("\x1b", index);
    if (runEnd === -1) runEnd = row.length;
    for (const unit of characterUnitsOf(row.slice(index, runEnd))) {
      tokens.push({ kind: "unit", text: unit, index, cell, width: stringWidth(unit) });
      index += unit.length;
      cell += tokens[tokens.length - 1]!.width;
    }
  }
  return tokens;
}

/** Is this escape sequence the SGR reset (it ends every style this renderer writes)? */
export function isSgrReset(token: RowToken): boolean {
  return token.text === "\x1b[0m" || token.text === "\x1b[m";
}

/** The screen cell of a cursor at COLUMN of TEXT: the visible width of the
 *  text before it (#379 rule 1: a cursor position is the cell where the next
 *  character starts; the buffer's column counts characters, a cell counts
 *  terminal columns). A column INSIDE a character unit — between the two
 *  halves of a surrogate pair, between a base and its mark, inside an emoji
 *  sequence — is the cell where that unit starts, where the block then
 *  covers the whole unit (rule 2). */
export function cursorCellOf(text: string, column: number): number {
  if (column <= 0) return 0;
  if (column >= text.length) {
    // At or past the end of the text: the width of the text, then one blank
    // cell per position beyond it (a plain line gives the column itself).
    return cursorCells(text) + (column - text.length);
  }
  return cursorCells(text.slice(0, unitStartOf(text, column)));
}

function cursorCells(text: string): number {
  return text.includes("\t") ? stringWidth(text.replace(/\t/g, " ")) : stringWidth(text);
}

/** How many cells a unit takes for the cursor (see cursorCells). */
export function cursorUnitWidth(unit: RowToken): number {
  return unit.text === "\t" ? 1 : unit.width;
}

// ── #503: tab stops ────────────────────────────────────────────────────────
// A TAB in a line has no width of its own (0 cells for `stringWidth`): its cells depend on the one it starts
// on. THE MODEL: a tab that starts on cell C covers the cells up to the next multiple of the width of a tab
// (`tabWidth - (C % tabWidth)`), as in Neovim ('tabstop', 8) and Emacs ('tab-width', 8). It answers through the
// DISPLAY TEXT of a line: the line with each tab as the blanks it covers, and the map between a column of the
// line and an index of that text. Every door that reads a line for the screen makes the display text first
// (the rows, the cursor's place, the first visible column, the highlights); behind a door no tab is left, and
// the functions that count cells on a tab-free text are used as they are. A line without a tab is its own
// display text: nothing is built for it.

/** The width of a tab when the config does not give one: 8, the default of Neovim and of Emacs. */
export const TAB_WIDTH_DEFAULT = 8;

/** The largest width of a tab: 9999. Neovim 0.11.2 takes 'tabstop' up to 9999 and answers E474 to 10000 (measured:
 *  GRADE/503/nvim-cap2.out). A row writes one blank by cell of each of its tabs: a setting without a cap would let
 *  a line of the screen grow to any size. */
export const TAB_WIDTH_MAX = 9999;

/** The width of a tab of a config (`tabWidth`, #503): absent in a config written before #503, or not a whole
 *  number from 1 to `TAB_WIDTH_MAX` (a config read from a file of a workspace or brought by the wire): the
 *  default. `tab-width-set` refuses such a value; this reader is what stands behind it. */
export function tabWidthOf(config: { tabWidth?: number } | undefined): number {
  const value = config?.tabWidth;
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= TAB_WIDTH_MAX ? value : TAB_WIDTH_DEFAULT;
}

/** A line as the screen shows it (#503). */
export interface DisplayLine {
  /** The text with each tab as the blanks it covers. */
  readonly text: string;
  /** The index of `text` where the character at COLUMN of the line starts (a column past the line: the length
   *  of `text`; a column inside a character: where that character starts). */
  indexOf(column: number): number;
  /** The column of the line of the character that stands at INDEX of `text`: inside the blanks of a tab, the
   *  tab's own column (an index past the text: the length of the line). */
  columnAt(index: number): number;
}

/** The display text of a line with a width of a tab: nothing is built for a line without a tab. */
export function displayLineOf(line: string, tabWidth: number): DisplayLine {
  // a line without a tab is its own display text; a column inside a character unit is still where that unit starts
  if (!line.includes("\t")) return { text: line, indexOf: (column) => unitStartOf(line, Math.max(0, Math.min(column, line.length))), columnAt: (index) => index };
  const width = tabWidth > 0 ? tabWidth : TAB_WIDTH_DEFAULT;
  const units = characterUnitsOf(line);
  // one entry by character unit: where it starts in the line, and where it starts in the text
  const from = new Uint32Array(units.length + 1);
  const at = new Uint32Array(units.length + 1);
  let text = "";
  let cell = 0;
  units.forEach((unit, index) => {
    from[index] = index === 0 ? 0 : from[index - 1]! + units[index - 1]!.length;
    at[index] = text.length;
    // the cells of a tab: from the cell it starts on to the next multiple of the width
    const size = unit === "\t" ? width - (cell % width) : stringWidth(unit);
    text += unit === "\t" ? " ".repeat(size) : unit;
    cell += size;
  });
  from[units.length] = line.length;
  at[units.length] = text.length;
  /** The last unit whose place (in `from` or in `at`) is not after VALUE: the one that covers it. The entry
   *  `units.length` is the end of the line and of the text: it is a place of the search, for a column past the line. */
  const unitAt = (places: Uint32Array, value: number): number => {
    let low = 0;
    let high = units.length + 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (places[middle]! <= value) low = middle;
      else high = middle;
    }
    return low;
  };
  return {
    text,
    indexOf: (column) => at[unitAt(from, Math.max(0, Math.min(column, line.length)))]!,
    columnAt: (index) => from[unitAt(at, Math.max(0, Math.min(index, text.length)))]!,
  };
}
