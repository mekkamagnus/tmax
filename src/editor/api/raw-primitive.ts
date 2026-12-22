/**
 * @file raw-primitive.ts
 * @description The raw primitives of the editor: a primitive that answers a plain value and signals a failure by
 *   throwing, defined in the interpreter with its failure turned into an error of evaluation.
 *
 * This is a DOOR that wraps: the interpreter reads the wrapper, not the primitive. So the wrapper carries the
 * declaration of a command over (`carryDeclaration`, #839): a raw primitive written as
 * `defineRawPrimitive(interpreter, "name", interactiveCommand(fn))` is an M-x command, as a builtin of the API
 * that declares itself is.
 */

import type { TLispInterpreter, TLispValue } from "../../tlisp/types.ts";
import { carryDeclaration } from "../../tlisp/command.ts";
import { Either } from "../../utils/task-either.ts";

/** A primitive that answers a plain value and signals a failure by throwing. */
export type RawPrimitive = (args: TLispValue[]) => TLispValue;

/**
 * Define a raw primitive in the interpreter.
 * @param interpreter - The interpreter of the editor
 * @param name - The name of the primitive
 * @param fn - The primitive
 */
export const defineRawPrimitive = (interpreter: Pick<TLispInterpreter, "defineBuiltin">, name: string, fn: RawPrimitive): void => {
  interpreter.defineBuiltin(name, carryDeclaration(fn, (args) => {
    try {
      return Either.right(fn(args));
    } catch (e) {
      return Either.left({
        type: 'EvalError' as const,
        variant: 'RuntimeError' as const,
        message: e instanceof Error ? e.message : String(e),
      });
    }
  }));
};
