/**
 * @file standalone-vectors.ts
 * @description `make-vector`, `aref` and `aset` for the standalone runtime profile (#440). A vector is a
 *   LIST in T-Lisp: no type is added. The three functions read and change a list as the three names of the
 *   editor do; the editor binds those names to functions of its own, which do not change. A
 *   `TLispInterpreterImpl` made alone binds none of the three.
 */

import type { AppError } from "../../error/types.ts";
import { Either } from "../../utils/task-either.ts";
import { defineDocumentedBuiltin } from "../documented-builtin.ts";
import type { TLispInterpreterImpl } from "../interpreter.ts";
import type { TLispValue } from "../types.ts";
import { createList, createString } from "../values.ts";

const evalError = (message: string, details?: Record<string, unknown>): AppError => ({
  type: "EvalError",
  variant: "RuntimeError",
  message,
  details,
});

const typeError = (message: string, details?: Record<string, unknown>): AppError => ({
  type: "EvalError",
  variant: "TypeError",
  message,
  details,
});

const exactly = (name: string, args: TLispValue[], count: number): Either<AppError, null> =>
  args.length === count
    ? Either.right(null)
    : Either.left(evalError(`${name} requires exactly ${count} arguments`, { actual: args.length }));

/**
 * The number at AT among ARGS: a count or an index, rounded down. A value that is not a number is the
 * error `NAME WHAT must be a number`; a number that is not finite (NaN, an infinity) is the error
 * `NAME WHAT must be a finite number`, since no place of a list is named by it.
 */
function numberAt(name: string, args: TLispValue[], at: number, what: string): Either<AppError, number> {
  const value = args[at];
  if (value?.type !== "number") return Either.left(typeError(`${name} ${what} must be a number`, { actual: value?.type }));
  const number = Math.floor(Number(value.value));
  if (!Number.isFinite(number)) return Either.left(typeError(`${name} ${what} must be a finite number`, { actual: String(value.value) }));
  return Either.right(number);
}

export const MAKE_VECTOR_DOCSTRING = "Give a new list of N elements, with VAL in each of them: the same value every time, not a copy. A vector is a list in T-Lisp. N is a finite number, rounded down to an integer; a count of zero or less gives the empty list. A count too large for an array of the engine gives its error, `Array length must be a positive integer of safe magnitude.` It takes exactly two arguments: another number is the error `make-vector requires exactly 2 arguments`; an N that is not a number is the error `make-vector n must be a number`, and an N that is not finite (NaN, an infinity) is the error `make-vector n must be a finite number`. Available in the standalone runtime profile.";

export const AREF_DOCSTRING = "Give the element of ARRAY at N, counted from 0. A list gives the element itself; a string gives a string of one UTF-16 code unit, the one at that place. N is a finite number, rounded down to an integer. An index that is negative or past the end is an error (`aref index N out of range`, where N is the index), unlike the `aref` of the editor, which gives nil there. It takes exactly two arguments. The errors are met in this order: another number of arguments (`aref requires exactly 2 arguments`); an N that is not a number (`aref index must be a number`) or not finite (`aref index must be a finite number`); an ARRAY that is neither a list nor a string (`aref first argument must be a list or string`); an index out of range. Available in the standalone runtime profile.";

export const ASET_DOCSTRING = "Put VAL in the list ARRAY at N, counted from 0, and give VAL. The list is changed in place: every name that holds it sees the new element. A string cannot be changed this way. N is a finite number, rounded down to an integer. An index that is negative or past the end is an error (`aset index N out of range`, where N is the index). It takes exactly three arguments. The errors are met in this order: another number of arguments (`aset requires exactly 3 arguments`); an N that is not a number (`aset index must be a number`) or not finite (`aset index must be a finite number`); an ARRAY that is not a list (`aset first argument must be a list`); an index out of range. Available in the standalone runtime profile.";

/**
 * Register `make-vector`, `aref` and `aset` in the standalone runtime profile, each with its docstring
 * and the names of its parameters.
 * @param interpreter - The interpreter of the standalone profile
 */
export function registerStandaloneVectors(interpreter: TLispInterpreterImpl): void {
  defineDocumentedBuiltin(
    interpreter,
    "make-vector",
    (args: TLispValue[]): Either<AppError, TLispValue> => {
      const count = exactly("make-vector", args, 2);
      if (Either.isLeft(count)) return count;
      const n = numberAt("make-vector", args, 0, "n");
      if (Either.isLeft(n)) return n;
      return Either.right(createList(Array(Math.max(0, n.right)).fill(args[1])));
    },
    MAKE_VECTOR_DOCSTRING,
    ["n", "val"],
  );

  defineDocumentedBuiltin(
    interpreter,
    "aref",
    (args: TLispValue[]): Either<AppError, TLispValue> => {
      const count = exactly("aref", args, 2);
      if (Either.isLeft(count)) return count;
      const n = numberAt("aref", args, 1, "index");
      if (Either.isLeft(n)) return n;
      const array = args[0]!;
      if (array.type === "list") {
        const items = array.value as TLispValue[];
        if (n.right < 0 || n.right >= items.length) return Either.left(evalError(`aref index ${n.right} out of range`, { index: n.right }));
        return Either.right(items[n.right]!);
      }
      if (array.type === "string") {
        const text = String(array.value);
        if (n.right < 0 || n.right >= text.length) return Either.left(evalError(`aref index ${n.right} out of range`, { index: n.right }));
        return Either.right(createString(text[n.right]!));
      }
      return Either.left(typeError("aref first argument must be a list or string", { actual: array.type }));
    },
    AREF_DOCSTRING,
    ["array", "n"],
  );

  defineDocumentedBuiltin(
    interpreter,
    "aset",
    (args: TLispValue[]): Either<AppError, TLispValue> => {
      const count = exactly("aset", args, 3);
      if (Either.isLeft(count)) return count;
      const n = numberAt("aset", args, 1, "index");
      if (Either.isLeft(n)) return n;
      const array = args[0]!;
      if (array.type !== "list") {
        return Either.left(typeError("aset first argument must be a list", { actual: array.type }));
      }
      const items = array.value as TLispValue[];
      if (n.right < 0 || n.right >= items.length) return Either.left(evalError(`aset index ${n.right} out of range`, { index: n.right }));
      items[n.right] = args[2]!;
      return Either.right(args[2]!);
    },
    ASET_DOCSTRING,
    ["array", "n", "val"],
  );
}
