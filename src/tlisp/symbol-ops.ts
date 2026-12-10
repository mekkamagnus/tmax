/**
 * @file symbol-ops.ts
 * @description Names read at run time: `intern`, `boundp`, `fboundp`, `symbol-value` and
 *   `symbol-function`, five primitives of the BASE environment. Both profiles have them: the
 *   interpreter defines them when it is made, as it defines the primitives of `eval-ops.ts`.
 */

import type { AppError } from "../error/types.ts";
import { Either } from "../utils/task-either.ts";
import { defineDocumentedBuiltin } from "./documented-builtin.ts";
import type { TLispInterpreterImpl } from "./interpreter.ts";
import type { TLispValue } from "./types.ts";
import { createBoolean, createSymbol } from "./values.ts";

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

/** The answer of a primitive of this file called with another number of arguments than ONE: an error. */
const arityError = <T>(name: string, actual: number): Either<AppError, T> =>
  Either.left(evalError(`${name} requires exactly 1 argument`, { expected: 1, actual }));

/**
 * The name of the one argument of a primitive that takes a symbol. An error of arity when there is
 * not exactly one argument, an error of type when it is not a symbol.
 */
function symbolArgument(name: string, args: TLispValue[]): Either<AppError, string> {
  if (args.length !== 1) return arityError<string>(name, args.length);
  const arg = args[0]!;
  if (arg.type !== "symbol") {
    return Either.left(typeError(`${name} requires a symbol argument`, { actual: arg.type }));
  }
  const nameOfSymbol = arg.value as string;
  return Either.right(nameOfSymbol);
}

/** The five docstrings. The table of the documentation of the editor (`src/editor/api/documentation.ts`)
 * gives the same strings: one text, read in two places. */
export const INTERN_DOCSTRING = "Give the symbol whose name is STRING. Two calls with the same string give the same symbol, and it is the symbol a source writes under that name: (eq (intern \"x\") 'x) gives t. The string may be empty: the symbol then has an empty name. gensym makes the name of its symbol and gives it through this primitive.";
export const BOUNDP_DOCSTRING = "Give t when SYMBOL has a value in the global scope and nil when it has none. A function is a value in T-Lisp, so (boundp 'car) gives t. A binding that a let or a function makes around the call is not seen, and a name that a module does not export is not seen. An argument that is not a symbol is an error.";
export const FBOUNDP_DOCSTRING = "Give t when SYMBOL has a function in the global scope and nil when it has none: the value of SYMBOL there is a function. (fboundp 'car) gives t. (fboundp 'if) gives nil, since the evaluator runs if itself and no function is bound to its name. A macro is not a function here, so a name bound to a macro gives nil. A binding that a let or a function makes around the call is not seen, and a name that a module does not export is not seen. An argument that is not a symbol is an error.";
export const SYMBOL_VALUE_DOCSTRING = "Give the value SYMBOL has in the global scope, the value an evaluation of the name gives there. A function is a value in T-Lisp, so (symbol-value 'car) gives the function car. An error is signalled when SYMBOL has no value there, and it names SYMBOL. A binding that a let or a function makes around the call is not seen, and a name that a module does not export is not seen. An argument that is not a symbol is an error.";
export const SYMBOL_FUNCTION_DOCSTRING = "Give the function bound to SYMBOL in the global scope. An error is signalled when the value of SYMBOL there is not a function and when it has none, and it names SYMBOL: a macro is not a function here. A binding that a let or a function makes around the call is not seen, and a name that a module does not export is not seen. An argument that is not a symbol is an error.";

/**
 * Define `intern`, `boundp`, `fboundp`, `symbol-value` and `symbol-function` in the environment of
 * the builtins of the interpreter, each with its docstring and its one parameter.
 *
 * The four that take a symbol read the GLOBAL scope (`lookupSymbol`), as `eval` evaluates there: the
 * environments of the global scope, the keywords and the exports of the modules. A primitive receives
 * its arguments and not the environment of its caller, so a binding that a `let` or a parameter of a
 * function makes around the call is not seen. A name without a value is asked for here (`boundp`
 * answers nil): the lookup makes no error and records none.
 * @param interpreter - The interpreter of either profile
 */
export function registerSymbolPrimitives(interpreter: TLispInterpreterImpl): void {
  defineDocumentedBuiltin(
    interpreter,
    "intern",
    (args: TLispValue[]): Either<AppError, TLispValue> => {
      if (args.length !== 1) return arityError("intern", args.length);
      const arg = args[0]!;
      if (arg.type !== "string") {
        return Either.left(typeError("intern requires a string argument", { actual: arg.type }));
      }
      return Either.right(createSymbol(arg.value as string));
    },
    INTERN_DOCSTRING,
    ["string"],
  );

  defineDocumentedBuiltin(
    interpreter,
    "boundp",
    (args: TLispValue[]): Either<AppError, TLispValue> => {
      const symbol = symbolArgument("boundp", args);
      if (Either.isLeft(symbol)) return Either.left(symbol.left);
      return Either.right(createBoolean(interpreter.lookupSymbol(symbol.right) !== undefined));
    },
    BOUNDP_DOCSTRING,
    ["symbol"],
  );

  defineDocumentedBuiltin(
    interpreter,
    "fboundp",
    (args: TLispValue[]): Either<AppError, TLispValue> => {
      const symbol = symbolArgument("fboundp", args);
      if (Either.isLeft(symbol)) return Either.left(symbol.left);
      return Either.right(createBoolean(interpreter.lookupSymbol(symbol.right)?.type === "function"));
    },
    FBOUNDP_DOCSTRING,
    ["symbol"],
  );

  defineDocumentedBuiltin(
    interpreter,
    "symbol-value",
    (args: TLispValue[]): Either<AppError, TLispValue> => {
      const symbol = symbolArgument("symbol-value", args);
      if (Either.isLeft(symbol)) return Either.left(symbol.left);
      const value = interpreter.lookupSymbol(symbol.right);
      if (value === undefined) {
        return Either.left(evalError(`symbol-value: the symbol ${symbol.right} has no value`, { symbol: symbol.right }));
      }
      return Either.right(value);
    },
    SYMBOL_VALUE_DOCSTRING,
    ["symbol"],
  );

  defineDocumentedBuiltin(
    interpreter,
    "symbol-function",
    (args: TLispValue[]): Either<AppError, TLispValue> => {
      const symbol = symbolArgument("symbol-function", args);
      if (Either.isLeft(symbol)) return Either.left(symbol.left);
      const value = interpreter.lookupSymbol(symbol.right);
      if (value?.type !== "function") {
        return Either.left(evalError(`symbol-function: the symbol ${symbol.right} has no function`, { symbol: symbol.right }));
      }
      return Either.right(value);
    },
    SYMBOL_FUNCTION_DOCSTRING,
    ["symbol"],
  );
}
