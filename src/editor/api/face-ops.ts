/**
 * @file face-ops.ts
 * @description SPEC-423 — the primitives of a face on a range of a buffer:
 * `buffer-set-face`, `buffer-faces` and `buffer-face-clear`; and, in piece 2, of the lines a
 * buffer declares to be written in a language: `buffer-set-languages` and `buffer-languages`.
 *
 * #840: `buffer-set-face-line` gives the ranges that lie on one line in one call (the per-line pass of the
 * tags of a Markdown buffer asks it once by line it reads), and `buffer-fontify-request` says that every
 * buffer is to be read again by the fontifier of its mode (`src/editor/runtime/buffer-fontify.ts`).
 *
 * A range lives on the buffer as its text does (`src/core/buffer-faces.ts`): the primitive
 * gives the editor a new buffer with the ranges, through the one closure every edit goes
 * through. The current buffer only is touched. The name of a face is one of the table
 * (`src/syntax/faces.ts`): a word that is not there is refused and named.
 *
 * RFC-054 (D4: five faces, themed): `face-set-style` gives a face the style of a theme and
 * `face-style` answers the style in force. A theme changes a style; it adds no face.
 */

import type { TLispValue, TLispFunctionImpl } from "../../tlisp/types.ts";
import { createList, createNil, createNumber, createString, createBoolean, createHashmap } from "../../tlisp/values.ts";
import { Either } from "../../utils/task-either.ts";
import { createValidationError, type AppError } from "../../error/types.ts";
import { isFacedBuffer, lastLineOf, type FaceRange, type FacedBuffer, type LanguageRange, type TextBuffer } from "../../core/contracts/buffer.ts";
import type { ANSIStyle } from "../../core/contracts/editor.ts";
import { faceStyle, setFaceStyle, FACE_NAMES } from "../../syntax/faces.ts";
import { LANGUAGE_NAMES, languageFilename } from "../../syntax/highlight-buffer.ts";

export interface FaceOpsContext {
  getCurrentBuffer: () => TextBuffer | null;
  setCurrentBuffer: (buffer: TextBuffer) => void;
  /** #840: say that every buffer is to be read again by the fontifier of its mode (`buffer-fontify-request`). */
  requestFontify?: () => void;
}

const isWhole = (value: number): boolean => Number.isInteger(value);

/** The error of a wrong number of arguments. */
const arity = (name: string, args: TLispValue[], expected: string): Either<AppError, never> =>
  Either.left(createValidationError('ConstraintViolation', `${name} requires ${expected}`, 'args', args.length, expected));

/** "LINE:COL" as the errors of the primitives name a position. */
const at = (line: number, col: number): string => `${line}:${col}`;

/**
 * Check a range against a buffer: four whole numbers, a range that is not backwards, a start and
 * an end inside the buffer (the end may be the cell after the last one of its line). Each
 * refusal names the range.
 */
export function checkRange(buffer: TextBuffer, sl: number, sc: number, el: number, ec: number): Either<string, FaceRange> {
  if (![sl, sc, el, ec].every(isWhole)) return Either.left(`the range ${at(sl, sc)} to ${at(el, ec)} has a number that is not a whole number`);
  if (sl > el || (sl === el && sc > ec)) return Either.left(`the range ${at(sl, sc)} to ${at(el, ec)} is backwards`);
  // A line beyond the last one (or a negative one) is refused by getLine just below, and the error names the range.
  const startLine = buffer.getLine(sl);
  const endLine = buffer.getLine(el);
  if (Either.isLeft(startLine)) return Either.left(`the range ${at(sl, sc)} to ${at(el, ec)} is outside the buffer: ${startLine.left}`);
  if (Either.isLeft(endLine)) return Either.left(`the range ${at(sl, sc)} to ${at(el, ec)} is outside the buffer: ${endLine.left}`);
  if (sc < 0 || sc > startLine.right.length) return Either.left(`the range ${at(sl, sc)} to ${at(el, ec)} is outside the buffer: line ${sl} has ${startLine.right.length} cells`);
  if (ec < 0 || ec > endLine.right.length) return Either.left(`the range ${at(sl, sc)} to ${at(el, ec)} is outside the buffer: line ${el} has ${endLine.right.length} cells`);
  return Either.right({ start: { line: sl, column: sc }, end: { line: el, column: ec }, face: "" });
}

/** A range as the value T-Lisp reads: `(start-line start-col end-line end-col "face")`. */
const rangeValue = (r: FaceRange): TLispValue =>
  createList([createNumber(r.start.line), createNumber(r.start.column), createNumber(r.end.line), createNumber(r.end.column), createString(r.face)]);

/** The buffer that must receive the ranges: the current one, and one that can hold them. */
function facedCurrent(ctx: FaceOpsContext, name: string): Either<AppError, FacedBuffer> {
  const buffer = ctx.getCurrentBuffer();
  if (!buffer) return Either.left(createValidationError('ConstraintViolation', `${name} requires a current buffer`, 'buffer', 'none', 'a buffer'));
  if (!isFacedBuffer(buffer)) return Either.left(createValidationError('ConstraintViolation', `${name}: the current buffer cannot hold a face`, 'buffer', 'plain', 'a buffer that can hold ranges'));
  return Either.right(buffer);
}

/** The name of a face a primitive was given, or its refusal: the word must be one of the table. */
function faceNamed(primitive: string, args: TLispValue[]): Either<AppError, string> {
  if (args[0]!.type !== "string") return Either.left(createValidationError('TypeError', `${primitive} argument 1 must be a string: the name of a face`, 'args', args[0]!.type, 'string'));
  const face = args[0]!.value as string;
  if (faceStyle(face) === undefined) {
    return Either.left(createValidationError('ConstraintViolation', `${primitive}: "${face}" is not a face. The faces are: ${FACE_NAMES.join(", ")}`, 'face', face, FACE_NAMES.join(", ")));
  }
  return Either.right(face);
}

/** The fields of a style: a colour for `fg` and `bg`, t or nil for the others. */
const STYLE_FIELDS: Readonly<Record<string, "colour" | "flag">> = { fg: "colour", bg: "colour", bold: "flag", underline: "flag", dim: "flag" };

export function createFaceOps(ctx: FaceOpsContext): Map<string, TLispFunctionImpl> {
  const api = new Map<string, TLispFunctionImpl>();

  // (buffer-set-face START-LINE START-COL END-LINE END-COL "FACE")
  api.set("buffer-set-face", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length !== 5) return arity("buffer-set-face", args, "5 arguments: start-line start-col end-line end-col face");
    for (let i = 0; i < 4; i++) {
      if (args[i]!.type !== "number") return Either.left(createValidationError('TypeError', `buffer-set-face argument ${i + 1} must be a number`, 'args', args[i]!.type, 'number'));
    }
    if (args[4]!.type !== "string") return Either.left(createValidationError('TypeError', "buffer-set-face argument 5 must be a string: the name of a face", 'args', args[4]!.type, 'string'));
    const face = args[4]!.value as string;
    if (faceStyle(face) === undefined) {
      return Either.left(createValidationError('ConstraintViolation', `buffer-set-face: "${face}" is not a face. The faces are: ${FACE_NAMES.join(", ")}`, 'face', face, FACE_NAMES.join(", ")));
    }
    const buffer = facedCurrent(ctx, "buffer-set-face");
    if (Either.isLeft(buffer)) return buffer;
    const sl = args[0]!.value as number;
    const sc = args[1]!.value as number;
    const el = args[2]!.value as number;
    const ec = args[3]!.value as number;
    const checked = checkRange(buffer.right, sl, sc, el, ec);
    if (Either.isLeft(checked)) {
      return Either.left(createValidationError('ConstraintViolation', `buffer-set-face: ${checked.left}`, 'range', `${at(sl, sc)}-${at(el, ec)}`, 'a range inside the buffer'));
    }
    ctx.setCurrentBuffer(buffer.right.withFaces([...buffer.right.getFaces(), { ...checked.right, face }]));
    return Either.right(createNil());
  });

  // (buffer-set-face-line LINE ((START END "FACE") ...)) — #840: the ranges with a face that lie on LINE (their
  // two ends on it) and only those are replaced by the list, in one call. Called again with the ranges the line
  // has, the buffer shown stays the same object. A range that crosses the line is not one of the line.
  api.set("buffer-set-face-line", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length !== 2) return arity("buffer-set-face-line", args, "2 arguments: a line and a list of (start end \"face\")");
    if (args[0]!.type !== "number") return Either.left(createValidationError('TypeError', "buffer-set-face-line argument 1 must be a number: the line", 'args', args[0]!.type, "number"));
    if (args[1]!.type !== "list") return Either.left(createValidationError('TypeError', "buffer-set-face-line argument 2 must be a list of (start end \"face\")", 'args', args[1]!.type, "a list"));
    const buffer = facedCurrent(ctx, "buffer-set-face-line");
    if (Either.isLeft(buffer)) return buffer;
    const line = args[0]!.value as number;
    if (!isWhole(line)) return Either.left(createValidationError('ConstraintViolation', `buffer-set-face-line: the line ${line} is not a whole number`, 'line', String(line), "a whole number"));
    const text = buffer.right.getLine(line);
    if (Either.isLeft(text)) return Either.left(createValidationError('ConstraintViolation', `buffer-set-face-line: the line ${line} is outside the buffer: ${text.left}`, 'line', String(line), "a line of the buffer"));
    const items = args[1]!.value as TLispValue[];
    const ranges: FaceRange[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i]!;
      const where = `buffer-set-face-line, range ${i + 1}`;
      const parts = item.type === "list" ? (item.value as TLispValue[]) : [];
      if (parts.length !== 3) return Either.left(createValidationError('TypeError', `${where} must be (start end "face"): three elements`, 'args', item.type === "list" ? `a list of ${parts.length}` : item.type, "a list of three"));
      if (parts[0]!.type !== "number" || parts[1]!.type !== "number") return Either.left(createValidationError('TypeError', `${where} must be (start end "face"): the first two are numbers`, 'args', `${parts[0]!.type}, ${parts[1]!.type}`, "number, number"));
      if (parts[2]!.type !== "string") return Either.left(createValidationError('TypeError', `${where} must be (start end "face"): the third is a string`, 'args', parts[2]!.type, "string"));
      const face = parts[2]!.value as string;
      if (faceStyle(face) === undefined) {
        return Either.left(createValidationError('ConstraintViolation', `${where}: "${face}" is not a face. The faces are: ${FACE_NAMES.join(", ")}`, 'face', face, FACE_NAMES.join(", ")));
      }
      const start = parts[0]!.value as number;
      const end = parts[1]!.value as number;
      const checked = checkRange(buffer.right, line, start, line, end);
      if (Either.isLeft(checked)) return Either.left(createValidationError('ConstraintViolation', `${where}: ${checked.left}`, 'range', `${start}-${end}`, "a range of the line"));
      ranges.push({ start: { line, column: start }, end: { line, column: end }, face });
    }
    // the same ranges as the line has, in their order: nothing changes and the buffer shown stays the same object
    const had = buffer.right.getFaces();
    const onLine = (range: FaceRange): boolean => range.start.line === line && range.end.line === line;
    const before = had.filter(onLine);
    const same = before.length === ranges.length && before.every((range, i) => {
      const next = ranges[i]!;
      return range.face === next.face && range.start.column === next.start.column && range.end.column === next.end.column;
    });
    if (same) return Either.right(createNil());
    ctx.setCurrentBuffer(buffer.right.withFaces([...had.filter((range) => !onLine(range)), ...ranges]));
    return Either.right(createNil());
  });

  // (buffer-faces)
  api.set("buffer-faces", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length !== 0) return arity("buffer-faces", args, "no arguments");
    const buffer = ctx.getCurrentBuffer();
    return Either.right(createList(buffer && isFacedBuffer(buffer) ? buffer.getFaces().map(rangeValue) : []));
  });

  // (buffer-fontify-request) — #840: every buffer is read again by the fontifier of its mode at its next frame
  api.set("buffer-fontify-request", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length !== 0) return arity("buffer-fontify-request", args, "no arguments");
    if (ctx.requestFontify) ctx.requestFontify();
    return Either.right(createNil());
  });

  // (buffer-face-clear)
  api.set("buffer-face-clear", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length !== 0) return arity("buffer-face-clear", args, "no arguments");
    const buffer = facedCurrent(ctx, "buffer-face-clear");
    if (Either.isLeft(buffer)) return buffer;
    ctx.setCurrentBuffer(buffer.right.withFaces([]));
    return Either.right(createNil());
  });

  // (buffer-set-languages ((FIRST LAST "LANGUAGE") ...)) — the whole list, in place of the one the buffer had
  api.set("buffer-set-languages", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length !== 1) return arity("buffer-set-languages", args, "1 argument: the list of (first last \"language\")");
    if (args[0]!.type !== "list") return Either.left(createValidationError('TypeError', 'buffer-set-languages argument 1 must be a list of (first last "language")', 'args', args[0]!.type, 'list'));
    const buffer = facedCurrent(ctx, "buffer-set-languages");
    if (Either.isLeft(buffer)) return buffer;
    const ranges: LanguageRange[] = [];
    const items = args[0]!.value as TLispValue[];
    for (let i = 0; i < items.length; i++) {
      const item = items[i]!;
      const where = `buffer-set-languages, range ${i + 1}`;
      if (item.type !== "list" || (item.value as TLispValue[]).length !== 3) {
        return Either.left(createValidationError('TypeError', `${where} must be (first last "language"): three elements`, 'args', item.type, 'a list of three'));
      }
      const [first, last, name] = item.value as TLispValue[];
      if (first!.type !== "number" || last!.type !== "number" || name!.type !== "string") {
        return Either.left(createValidationError('TypeError', `${where} must be (first last "language"): a number, a number and a string`, 'args', `${first!.type}, ${last!.type}, ${name!.type}`, 'number, number, string'));
      }
      const a = first!.value as number;
      const b = last!.value as number;
      const language = name!.value as string;
      if (languageFilename(language) === undefined) {
        return Either.left(createValidationError('ConstraintViolation', `${where}: "${language}" is not a language the editor knows. The languages are: ${LANGUAGE_NAMES.join(", ")}`, 'language', language, LANGUAGE_NAMES.join(", ")));
      }
      // whole numbers, the first not after the last, and both lines of the buffer (getLine refuses the others)
      const firstLine = Number.isInteger(a) ? buffer.right.getLine(a) : Either.left("not a whole number");
      const lastLine = Number.isInteger(b) ? buffer.right.getLine(b) : Either.left("not a whole number");
      if (Either.isLeft(firstLine) || Either.isLeft(lastLine) || a > b) {
        const why = a > b ? "the first line is after the last" : "a line is not a whole number or is outside the buffer";
        return Either.left(createValidationError('ConstraintViolation', `${where}: the lines ${a} to ${b} are not lines of the buffer: ${why}`, 'range', `${a}-${b}`, 'two lines of the buffer, the first not after the last'));
      }
      // the last line has a cell: the end of the range is the cell after its last one
      if (lastLineOf({ start: { line: a, column: 0 }, end: { line: b, column: (lastLine as { right: string }).right.length }, language }) !== b) {
        return Either.left(createValidationError('ConstraintViolation', `${where}: the last line ${b} of the range is empty: a declared range ends on a line that has a cell`, 'range', `${a}-${b}`, 'a last line that has a cell'));
      }
      // the end of the range is the cell after the last one of its last line, as the end of a range with a face is
      ranges.push({ start: { line: a, column: 0 }, end: { line: b, column: (lastLine as { right: string }).right.length }, language });
    }
    ctx.setCurrentBuffer(buffer.right.withLanguages(ranges));
    return Either.right(createNil());
  });

  // (face-set-style "FACE" STYLE) — RFC-054 (D4): the style of a theme for FACE. STYLE is a hashmap whose
  // keys are fg, bg (a colour) and bold, underline, dim (t or nil); nil gives the face the style of the
  // table again. The name of a face must be one of the table: a theme changes a style, it adds no face.
  api.set("face-set-style", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length !== 2) return arity("face-set-style", args, "2 arguments: face and style");
    const named = faceNamed("face-set-style", args);
    if (Either.isLeft(named)) return named;
    if (args[1]!.type === "nil") {
      setFaceStyle(named.right, undefined);
      return Either.right(createNil());
    }
    if (args[1]!.type !== "hashmap") {
      return Either.left(createValidationError('TypeError', "face-set-style argument 2 must be a hashmap (fg, bg, bold, underline, dim) or nil for the style of the table", 'args', args[1]!.type, 'a hashmap or nil'));
    }
    const style: ANSIStyle = {};
    for (const [field, value] of args[1]!.value as Map<string, TLispValue>) {
      const kind = STYLE_FIELDS[field];
      if (kind === undefined) {
        return Either.left(createValidationError('ConstraintViolation', `face-set-style: "${field}" is not the field of a style. The fields are: ${Object.keys(STYLE_FIELDS).join(", ")}`, 'field', field, Object.keys(STYLE_FIELDS).join(", ")));
      }
      if (kind === "colour") {
        if (value.type !== "string") return Either.left(createValidationError('TypeError', `face-set-style: "${field}" must be a string: a colour`, 'args', value.type, 'string'));
        (style as Record<string, unknown>)[field] = value.value;
      } else {
        if (value.type !== "boolean" && value.type !== "nil") return Either.left(createValidationError('TypeError', `face-set-style: "${field}" must be t or nil`, 'args', value.type, 't or nil'));
        (style as Record<string, unknown>)[field] = value.type === "boolean" ? value.value === true : false;
      }
    }
    setFaceStyle(named.right, style);
    return Either.right(createNil());
  });

  // (face-style "FACE") → the style in force, a hashmap (fg, bg, bold, underline, dim)
  api.set("face-style", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length !== 1) return arity("face-style", args, "1 argument: face");
    const named = faceNamed("face-style", args);
    if (Either.isLeft(named)) return named;
    const style = faceStyle(named.right)!;
    return Either.right(createHashmap(Object.entries(style).map(([field, value]): [string, TLispValue] =>
      [field, typeof value === "boolean" ? createBoolean(value) : createString(value as string)])));
  });

  // (buffer-languages)
  api.set("buffer-languages", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length !== 0) return arity("buffer-languages", args, "no arguments");
    const buffer = ctx.getCurrentBuffer();
    return Either.right(createList((buffer && isFacedBuffer(buffer) ? buffer.getLanguages() : []).map((r) =>
      createList([createNumber(r.start.line), createNumber(lastLineOf(r)), createString(r.language)]))));
  });

  return api;
}
