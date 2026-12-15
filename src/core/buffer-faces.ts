/**
 * @file buffer-faces.ts
 * @description SPEC-423: how a range with a face follows the text of its buffer.
 *
 * Every edit of a buffer replaces a zone of the old text, from (startLine, startCol) to
 * (endLine, endCol), by `newLineCount` lines. The text before the zone and the text from
 * the end of the zone on are not changed. So a position of a range:
 *  - at or before the start of the zone does not move;
 *  - at or after the end of the zone moves with its text: a line after the last line of
 *    the zone moves by the change of the number of lines; on the last line of the zone it
    moves by the change of the length of that line. The start of a range must be strictly
 *    before the zone to stay, and the end of a range stays at the start of the zone: so text
 *    inserted exactly at the start of a range or exactly at its end is outside it;
 *  - inside the zone marked text that was replaced: the end of a range becomes the start
 *    of the zone (the text before it still exists), the start of a range becomes where
 *    the text after the zone begins now. A range left with no cell is removed.
 */

import type { Position } from "./contracts/primitives.ts";
import type { BufferRange } from "./contracts/buffer.ts";

const whole = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value);

/** Whether a value is a position: an object whose line and column are whole numbers. */
const isPosition = (value: unknown): value is Position => {
  if (typeof value !== "object" || value === null) return false;
  const { line, column } = value as { line?: unknown; column?: unknown };
  return whole(line) && whole(column);
};

/**
 * The ranges a buffer made again keeps when it is made from LINES (SPEC-495): each range of RANGES as
 * far as the cells of the new text go.
 *
 *  - A range is an object with a start and an end that are positions, and ONE name: a string `face`
 *    or a string `language`. Anything else (a non-object, a position that is not one, a name that is
 *    missing, not a string, or two) is not a range: none. Nothing is thrown: the list comes from a
 *    file as well as from a buffer.
 *  - The first cell of the range must be a cell of the new text (a column at most the length of its
 *    line: a range may begin after the last cell of a line and end on the next one). A range that
 *    begins past the text is dropped, and so is one whose end is on a line before the first.
 *  - The end is cut to the text: an end on a line the text no longer has is the last cell of the
 *    last line of the text; a column past the length of its line is that length. A range left with
 *    no cell (its end at or before its first cell) is dropped.
 * The positions are new objects: the buffer shares none with what it was made from.
 */
export function rangesWithin(ranges: readonly unknown[], lines: ReadonlyArray<string>): BufferRange[] {
  if (ranges.length === 0 || lines.length === 0) return [];
  const out: BufferRange[] = [];
  for (const range of ranges) {
    if (typeof range !== "object" || range === null) continue;
    const { start: from, end: to, face, language } = range as Record<string, unknown>;
    const hasFace = typeof face === "string" && !("language" in range);
    const hasLanguage = typeof language === "string" && !("face" in range);
    if (!hasFace && !hasLanguage) continue;
    if (!isPosition(from) || !isPosition(to)) continue;
    const startLine = lines[from.line];
    // the first cell: a cell of the text; the end: not on a line before the first (round 1 of #495: lines[-1] threw)
    if (startLine === undefined || from.column < 0 || from.column > startLine.length || to.column < 0 || to.line < 0) continue;
    // the end: a line the text no longer has is the last line, and its end is that line's last cell
    const endLine = Math.min(to.line, lines.length - 1);
    const endColumn = to.line >= lines.length ? lines[endLine]!.length : Math.min(to.column, lines[endLine]!.length);
    if (from.line > endLine || (from.line === endLine && from.column >= endColumn)) continue;
    const start = { line: from.line, column: from.column };
    const end = { line: endLine, column: endColumn };
    out.push(hasFace ? { start, end, face: face as string } : { start, end, language: language as string });
  }
  return out;
}

/** The zone of an edit of a buffer. Lines and columns are those of the OLD buffer. */
export interface EditZone {
  readonly startLine: number;
  readonly startCol: number;
  readonly endLine: number;
  readonly endCol: number;
  /** How many lines the zone is replaced by (one for a deletion). */
  readonly newLineCount: number;
  /** The length of the last line of the zone before the edit. */
  readonly oldLastLineLength: number;
  /** The length of the last new line after the edit. */
  readonly newLastLineLength: number;
}

const before = (p: Position, line: number, col: number): boolean => p.line < line || (p.line === line && p.column < col);
const atOrBefore = (p: Position, line: number, col: number): boolean => p.line < line || (p.line === line && p.column <= col);
const atOrAfter = (p: Position, line: number, col: number): boolean => p.line > line || (p.line === line && p.column >= col);

/** Where the text at or after the end of the zone begins after the edit. */
const afterZone = (zone: EditZone): Position => ({
  line: zone.endLine + zone.newLineCount - 1 - (zone.endLine - zone.startLine),
  column: zone.endCol + (zone.newLastLineLength - zone.oldLastLineLength),
});

/** A position at or after the end of the zone, moved with its text. */
function movedAfter(p: Position, zone: EditZone): Position {
  const shift = zone.newLineCount - 1 - (zone.endLine - zone.startLine);
  return p.line === zone.endLine ? { line: p.line + shift, column: p.column + (zone.newLastLineLength - zone.oldLastLineLength) } : { line: p.line + shift, column: p.column };
}

/** A range of a buffer: the two ends every kind of range has (SPEC-423: a face, a language). */
interface BufferRangeEnds {
  readonly start: Position;
  readonly end: Position;
}

/** The ranges of a buffer after an edit of its text: each range moved by the rule of the file, in its order. */
export function moveFaces<T extends BufferRangeEnds>(faces: readonly T[], zone: EditZone): T[] {
  if (faces.length === 0) return [];
  const out: T[] = [];
  for (const range of faces) {
    const { start, end } = range;
    let newStart: Position;
    let newEnd: Position;
    // the start: strictly before the zone it stays; at the start of the zone or after the end of
    // the zone it moves with the text after the zone (so text inserted exactly at the start of a
    // range is outside it); inside the zone it becomes where the text after the zone begins.
    if (before(start, zone.startLine, zone.startCol)) newStart = start;
    else if (atOrAfter(start, zone.endLine, zone.endCol)) newStart = movedAfter(start, zone);
    else if (atOrAfter(end, zone.endLine, zone.endCol)) newStart = afterZone(zone);
    else continue; // the whole text of the range was replaced
    // the end: at or before the start of the zone it stays (so text inserted exactly at the end
    // of a range is outside it); at or after the end of the zone it moves with its text.
    if (atOrBefore(end, zone.startLine, zone.startCol)) newEnd = end;
    else if (atOrAfter(end, zone.endLine, zone.endCol)) newEnd = movedAfter(end, zone);
    else if (before(start, zone.startLine, zone.startCol)) newEnd = { line: zone.startLine, column: zone.startCol };
    else continue;
    if (newStart.line > newEnd.line || (newStart.line === newEnd.line && newStart.column >= newEnd.column)) continue; // left with no cell
    out.push({ ...range, start: newStart, end: newEnd });
  }
  return out;
}
