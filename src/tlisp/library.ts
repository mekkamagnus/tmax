/**
 * @file library.ts
 * @description The library of T-Lisp written in T-Lisp, and the loading of an embedded text.
 */

import { Either } from "../utils/task-either.ts";
import type { TLispInterpreterImpl } from "./interpreter.ts";
import { createSourceRevision } from "./source-identity.ts";

/**
 * The LIBRARY of T-Lisp: a text of T-Lisp WITHOUT `defmodule`, a string of TypeScript so that
 * the binary needs no asset.
 *
 * Each profile evaluates it in the environment of the BUILTINS when its interpreter is made
 * (`loadTlispLibrary`): the editor in its constructor, the standalone in `registerStandaloneProfile`.
 * A lookup walks the parents only, and a module is a child of that environment, so a name defined
 * here is seen by a module and by the global scope. A script is evaluated in the global scope, and
 * reaches the text of `standalone-format.ts` as it reaches this library: `registerStandaloneFormat`
 * (`src/tlisp/profiles/standalone-format.ts`) gives that text to `loadEmbeddedTlisp` too.
 *
 * It holds a comment and no form until #435 to #438 put their names in it.
 */
export const TLISP_LIBRARY_SOURCE = `;; The library of T-Lisp.
;; Loaded in the environment of the builtins when an interpreter is made
;; (src/tlisp/library.ts). Not a module: a module, the global scope and a
;; script all reach the names defined here.
`;

/**
 * Evaluate an embedded text of T-Lisp in the environment of the BUILTINS of the interpreter.
 * @param interpreter - The interpreter whose environment of the builtins receives the names
 * @param name - The name of the text: the definitions made in the text have their source at `<embedded:name>`,
 *   and the error thrown when it does not evaluate begins with the name
 * @param source - The text
 * @throws An error that names the text when it does not evaluate
 */
export function loadEmbeddedTlisp(interpreter: TLispInterpreterImpl, name: string, source: string): void {
  const revision = createSourceRevision({ module: name, origin: "embedded", location: `<embedded:${name}>` }, source);
  const result = interpreter.execute(source, interpreter.builtinsEnv, revision);
  if (Either.isLeft(result)) throw new Error(`${name}: ${result.left.message}`);
}

/**
 * Load the library of T-Lisp into the environment of the builtins of the interpreter.
 * @param interpreter - The interpreter of either profile
 * @throws An error that names the library when its text does not evaluate
 */
export function loadTlispLibrary(interpreter: TLispInterpreterImpl): void {
  loadEmbeddedTlisp(interpreter, "tlisp-library", TLISP_LIBRARY_SOURCE);
}
