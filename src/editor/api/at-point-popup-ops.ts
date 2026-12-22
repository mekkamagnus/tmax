import type { TLispValue, TLispFunctionImpl } from "../../tlisp/types.ts";
import { createNil, createNumber, createSymbol } from "../../tlisp/values.ts";
import { Either } from "../../utils/task-either.ts";
import type { AppError } from "../../error/types.ts";
import { createValidationError } from "../../error/types.ts";
import type { Msg } from "../functional/messages.ts";
import type { AtPointPopup, AtPointPopupRow } from "../../core/contracts/editor.ts";

/** The T-Lisp `t`: the answer of a predicate that holds. */
const createSymbolTrue = (): TLispValue => createSymbol("t");

/**
 * @file at-point-popup-ops.ts
 * @description #807 — the popup at a point of the buffer. T-Lisp decides WHAT it shows (its rows, the one
 * that is selected, its count and the keys that are its own) and the POSITION OF THE BUFFER it is tied to; it
 * never says where it goes on the screen (the frontends place it, frame by frame). This is a display
 * primitive: it holds no candidate, no table and no rule of completion.
 */

type Popup = AtPointPopup;

/** One row of the terminal by row of the popup: a text of many lines keeps its first. */
const firstLine = (value: TLispValue | undefined): string => (value?.type === "string" ? (value.value as string).split("\n")[0] ?? "" : "");

const isString = (value: TLispValue | undefined): value is TLispValue => value?.type === "string";
const isList = (value: TLispValue | undefined): value is TLispValue => value?.type === "list";
const text = (value: TLispValue): string => value.value as string;
const items = (value: TLispValue): TLispValue[] => value.value as TLispValue[];

/**
 * @param write - Commits a message to the model of the editor.
 * @param bufferKey - The key of the buffer that is current (a filename, else the name of the buffer): the
 *  popup is never drawn over another buffer.
 */
export function createAtPointPopupOps(write: (msg: Msg) => void, bufferKey: () => string, shown: () => boolean): Map<string, TLispFunctionImpl> {
  const api = new Map<string, TLispFunctionImpl>();

  /** `(popup-at-point-open-p)` — say whether a popup at a point stands in the model of the editor NOW.
   *  A factual read: a popup that a key of the editor closed (any key that is not one of its own) makes it
   *  answer nil, whatever a module of T-Lisp still holds of it. */
  api.set("popup-at-point-open-p", (): Either<AppError, TLispValue> => {
    return Either.right(shown() ? createSymbolTrue() : createNil());
  });

  /** `(popup-at-point-show LINE COLUMN ROWS CURRENT KEYS [COUNT])` — show ROWS over the buffer, tied to LINE
   *  and COLUMN of the buffer that is current. A row is a text, or a text and its annotation (a list of the
   *  two); CURRENT is the row of ROWS that is selected (from 0); KEYS is a list of a key and the T-Lisp form
   *  it runs while the popup is open; COUNT, when it is given, is a last row of its own. Answers the number
   *  of rows. An argument of another shape is the error of the primitive and the popup that stood stands. */
  api.set("popup-at-point-show", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const wrong = (why: string): Either<AppError, TLispValue> =>
      Either.left(createValidationError("ConstraintViolation", `popup-at-point-show ${why}`, "args", args,
        "a line, a column, a list of rows (a string, or a text and an annotation), a row selected, a list of a key and its form, [a count]"));
    if (args.length < 5 || args.length > 6) return wrong("takes five arguments, or six with a count");
    const [line, column, rows, current, keys, count] = args;
    if (line?.type !== "number" || column?.type !== "number" || !isList(rows) || current?.type !== "number" || !isList(keys)) return wrong("requires (line, column, rows, current, keys)");
    if (items(rows).length === 0) return wrong("requires at least one row");
    if (count !== undefined && !isString(count)) return wrong("requires a count that is a string");
    // round 1: a line and a column are places of a buffer: whole numbers from zero (a line under zero is drawn
    // never and would keep its keys)
    const placeOf = (value: TLispValue): boolean => Number.isInteger(value.value) && (value.value as number) >= 0;
    if (!placeOf(line) || !placeOf(column)) return wrong("requires a line and a column that are whole numbers from zero");

    const shown: AtPointPopupRow[] = [];
    for (const row of items(rows)) {
      if (isString(row)) { shown.push({ text: firstLine(row) }); continue; }
      if (isList(row) && items(row).length === 2 && isString(items(row)[0]) && isString(items(row)[1])) {
        shown.push({ text: firstLine(items(row)[0]), annotation: firstLine(items(row)[1]) });
        continue;
      }
      return wrong("requires every row to be a string, or a text and an annotation");
    }
    const selected = current.value as number;
    if (selected < 0 || selected >= shown.length || !Number.isInteger(selected)) return wrong("requires a row selected that is one of the rows");

    const own: [string, string][] = [];
    for (const pair of items(keys)) {
      if (!isList(pair) || items(pair).length !== 2 || !isString(items(pair)[0]) || !isString(items(pair)[1])) return wrong("requires every key to be a key and the form it runs");
      own.push([text(items(pair)[0]!), text(items(pair)[1]!)]);
    }

    const popup: Popup = { buffer: bufferKey(), line: line.value as number, column: column.value as number, rows: shown, current: selected, keys: own };
    // the count is one row too: its first line alone, and none when that line is empty
    const countText = count === undefined ? "" : firstLine(count);
    if (countText !== "") popup.count = countText;
    write({ type: "SetAtPointPopup", popup });
    return Either.right(createNumber(shown.length));
  });

  /** `(popup-at-point-hide)` — close the popup at a point of the buffer, if one is open. */
  api.set("popup-at-point-hide", (): Either<AppError, TLispValue> => {
    write({ type: "SetAtPointPopup", popup: null });
    return Either.right(createNil());
  });

  return api;
}
