/**
 * @file eval-ops.ts
 * @description Code as data at run time: `eval`, `read-from-string` and `expand-macro-call`,
 *   three primitives of the BASE environment. Both profiles have them: the interpreter defines
 *   them when it is made, as it defines its debug primitives.
 */

import type { AppError } from "../error/types.ts";
import { Either } from "../utils/task-either.ts";
import { defineDocumentedBuiltin } from "./documented-builtin.ts";
import type { TLispInterpreterImpl } from "./interpreter.ts";
import type { TLispValue } from "./types.ts";
import { createList, createNil } from "./values.ts";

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
const arityError = (name: string, actual: number): Either<AppError, TLispValue> =>
  Either.left(evalError(`${name} requires exactly 1 argument`, { expected: 1, actual }));

/**
 * Define `eval`, `read-from-string` and `expand-macro-call` in the environment of the builtins
 * of the interpreter, each with its docstring.
 * @param interpreter - The interpreter of either profile
 */
export function registerEvalPrimitives(interpreter: TLispInterpreterImpl): void {
  defineDocumentedBuiltin(
    interpreter,
    "eval",
    (args: TLispValue[]): Either<AppError, TLispValue> => {
      if (args.length !== 1) return arityError("eval", args.length);
      // In the global environment, as in Common Lisp: a form given as data has no lexical scope
      // around it. The error of the form is given as it is: it carries the place of the failure
      // when the form has its spans (a form read by `read-from-string`, a form parsed from a file).
      return interpreter.eval(args[0]!);
    },
    "Evaluate FORM in the global environment and give its value: FORM is data, as a quoted form or the result of read-from-string gives it. A variable that a let or a function binds around the call is not seen; a variable of the global scope is. An error made in the form is signalled; one the evaluator locates, a symbol that is not defined, carries the place the form has in its source, when the form keeps it.",
  );

  defineDocumentedBuiltin(
    interpreter,
    "read-from-string",
    (args: TLispValue[]): Either<AppError, TLispValue> => {
      if (args.length !== 1) return arityError("read-from-string", args.length);
      const source = args[0]!;
      if (source.type !== "string") {
        return Either.left(typeError("read-from-string requires a string argument", { actual: source.type }));
      }
      return interpreter.readFromString(source.value as string);
    },
    "Read the first form of STRING and give it as data, as a quoted form gives the form it quotes; the text after the first form is not read. An error is signalled when the first form does not read and when STRING holds no form. The form keeps its place in STRING: an error of a symbol that is not defined, made in it when it is given to eval, names its line and its column.",
  );

  defineDocumentedBuiltin(
    interpreter,
    "expand-macro-call",
    (args: TLispValue[]): Either<AppError, TLispValue> => {
      if (args.length !== 1) return arityError("expand-macro-call", args.length);
      const result = interpreter.expandMacroCall(args[0]!);
      if (result.kind === "error") return Either.left(result.error);
      // The expansion in a list of one element, or nil: the expansion can be nil itself, and the
      // empty list is true in T-Lisp, so the callers tell "a macro ran" from "no macro" by this.
      return Either.right(result.kind === "macro" ? createList([result.expanded]) : createNil());
    },
    "Run once the macro bound to the head of FORM on the arguments of the form, not evaluated, and give the expansion in a list of one element. Give nil when FORM is not a list, when the list is empty and when its head is bound to no macro in the global environment. An error made by the macro is signalled. macroexpand-1 and macroexpand are written in T-Lisp over this primitive.",
  );
}
