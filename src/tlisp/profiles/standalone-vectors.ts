/**
 * @file standalone-vectors.ts
 * @description `make-vector`, `aref` and `aset` for the standalone runtime profile (#440). A vector is a
 *   LIST in T-Lisp: no type is added, and these three names read and change a list as the same three
 *   names of the editor do. They are bound by the standalone runtime profile alone.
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

/** The second argument (an index or a count) must be a number; its message names the name called. */
function numberAt(name: string, args: TLispValue[], at: number, what: string): Either<AppError, number> {
  const value = args[at];
  if (value?.type !== "number") return Either.left(typeError(`${name} ${what} must be a number`, { actual: value?.type }));
  return Either.right(Math.floor(Number(value.value)));
}

export const MAKE_VECTOR_DOCSTRING = "Give a new list of N elements, with VAL in each of them: the same value every time, not a copy. A vector is a list in T-Lisp. N is rounded down to an integer; a count of zero or less gives the empty list. It takes exactly two arguments: another number is the error `make-vector requires exactly 2 arguments`; an N that is not a number is the error `make-vector n must be a number`. Available in the standalone runtime profile.";

export const AREF_DOCSTRING = "Give the element of ARRAY at N, counted from 0. A list gives the element itself; a string gives a string of one UTF-16 code unit, the one at that place. N is rounded down to an integer. An index that is negative or past the end is an error (`aref index N out of range`, where N is the index), unlike the `aref` of the editor, which gives nil there. It takes exactly two arguments: another number is the error `aref requires exactly 2 arguments`; an N that is not a number is the error `aref index must be a number`; an ARRAY that is neither a list nor a string is the error `aref first argument must be a list or string`. Available in the standalone runtime profile.";

export const ASET_DOCSTRING = "Put VAL in the list ARRAY at N, counted from 0, and give VAL. The list is changed in place: every name that holds it sees the new element. A string cannot be changed this way. N is rounded down to an integer; an index that is negative or past the end is the error `aset index N out of range`, where N is the index. It takes exactly three arguments: another number is the error `aset requires exactly 3 arguments`; an N that is not a number is the error `aset index must be a number`; an ARRAY that is not a list is the error `aset first argument must be a list`. Available in the standalone runtime profile.";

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
