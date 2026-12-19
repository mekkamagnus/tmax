/**
 * @file async-half.ts
 * @description A primitive of the editor that has an awaited half (#498).
 *
 * The editor has two evaluators. The asynchronous one runs every door a person or a client
 * uses (the keys, M-x, `eval` of the daemon); the synchronous one (`interpreter.execute`) runs
 * in the tests and in callbacks. A primitive whose work waits for the system gives its answer
 * to the first only when the work is done: `shell-kill` returns after the program of the
 * terminal is gone. On the synchronous one the same call STARTS the work and gives its value
 * at once (a synchronous call cannot wait: Bun reaps its children only while the event loop
 * runs). So the primitive has two halves over one body of validation.
 *
 * `createEditorAPI` gives a map of synchronous implementations; the editor registers each with
 * `defineBuiltin`. A function made by {@link withAsyncHalf} carries its asynchronous half, and
 * the editor registers that one with `defineAsyncBuiltin` (`src/editor/editor.ts`).
 *
 * @see src/tlisp/interpreter.ts (`defineAsyncBuiltin`), src/editor/api/shell-ops.ts
 */

import type { TLispFunctionImpl, TLispFunctionImplAsync } from "../../tlisp/types.ts";

/** A synchronous implementation that may carry an awaited half. */
export type TLispFunctionWithAsyncHalf = TLispFunctionImpl & { readonly asyncValue?: TLispFunctionImplAsync };

/**
 * Give `fn` its asynchronous half: the two share the body that reads the arguments.
 * The function object itself is the carrier (the map of the primitives gives one value by name).
 */
export const withAsyncHalf = (fn: TLispFunctionImpl, asyncValue: TLispFunctionImplAsync): TLispFunctionWithAsyncHalf => {
  (fn as { asyncValue?: TLispFunctionImplAsync }).asyncValue = asyncValue;
  return fn as TLispFunctionWithAsyncHalf;
};
