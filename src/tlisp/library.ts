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
 * It holds the two functions of macro expansion, `macroexpand-1` and `macroexpand`.
 */
export const TLISP_LIBRARY_SOURCE = `;; The library of T-Lisp.
;; Loaded in the environment of the builtins when the interpreter of a profile is made
;; (src/tlisp/library.ts). Not a module: a module, the global scope and a
;; script all reach the names defined here.

(defun macroexpand-1 (form)
  "Give FORM expanded once by the macro bound to its head. The arguments of the macro are not
evaluated. FORM is given as it is when it is not a list, when the list is empty and when its head
is bound to no macro in the global scope. An error made by the macro is signalled."
  (let ((expansion (expand-macro-call form)))
    (if expansion
        (nth 0 expansion)
        form)))

(defun macroexpand (form)
  "Give FORM expanded by the macro bound to its head, then by the macro bound to the head of that
expansion, until the head is bound to no macro in the global scope or the while stops after
100000 turns. The forms inside the result are not expanded. FORM is given as it is when its head
is bound to no macro. When every expansion is a call of the same macro again, the stop is an
error, and not a loop without end."
  (let ((current form)
        (again t))
    (while again
      (let ((expansion (expand-macro-call current)))
        (if expansion
            (setq current (nth 0 expansion))
            (setq again nil))))
    current))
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
