/**
 * @file documented-builtin.ts
 * @description A builtin of TypeScript with the docstring and the parameters that `(doc 'name)` and
 *   the page of a function give.
 */

import type { TLispFunction, TLispFunctionImpl, TLispInterpreter } from "./types.ts";

/**
 * Define a builtin WITH the docstring that `(doc 'name)` gives and WITH the names of its parameters.
 * `defineBuiltin` takes neither: the function value it makes has no docstring and no parameters. The
 * two are put on that value, which is the one `globalEnv.lookup` gives for the name.
 * @param interpreter - The interpreter of either profile
 * @param name - The name of the builtin
 * @param fn - The function
 * @param docstring - Its docstring
 * @param parameters - The names of its parameters, as a `defun` writes them; none for a function of no argument
 */
export function defineDocumentedBuiltin(
  interpreter: TLispInterpreter,
  name: string,
  fn: TLispFunctionImpl,
  docstring: string,
  parameters: string[] = [],
): void {
  interpreter.defineBuiltin(name, fn);
  const defined = interpreter.globalEnv.lookup(name);
  if (defined?.type !== "function") throw new Error(`defineDocumentedBuiltin: ${name} is not a function after defineBuiltin`);
  (defined as TLispFunction).docstring = docstring;
  (defined as TLispFunction).parameters = parameters;
}
