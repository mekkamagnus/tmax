/**
 * @file documented-builtin.ts
 * @description A builtin of TypeScript with the docstring that `(doc 'name)` gives.
 */

import type { TLispFunction, TLispFunctionImpl, TLispInterpreter } from "./types.ts";

/**
 * Define a builtin WITH the docstring that `(doc 'name)` gives. `defineBuiltin` takes none: it
 * makes the function value from its name alone. The docstring is put on that value, which is the
 * one `globalEnv.lookup` gives for the name.
 */
export function defineDocumentedBuiltin(
  interpreter: TLispInterpreter,
  name: string,
  fn: TLispFunctionImpl,
  docstring: string,
): void {
  interpreter.defineBuiltin(name, fn);
  const defined = interpreter.globalEnv.lookup(name);
  if (defined?.type !== "function") throw new Error(`defineDocumentedBuiltin: ${name} is not a function after defineBuiltin`);
  (defined as TLispFunction).docstring = docstring;
}
