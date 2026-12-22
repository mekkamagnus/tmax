/**
 * @file command.ts
 * @description A builtin of TypeScript that is a command: it declares `(interactive)` where it is written
 *   (#839).
 *
 * A defun declares that it is a command with `(interactive)` in its body, and `TLispFunction.interactive`
 * carries the declaration. A builtin cannot carry a form, so its declaration is a mark on the function it is
 * written as: {@link interactiveCommand} puts it there, at the one place where its name is typed.
 *
 * The interpreter reads the mark where it registers the builtin (`defineBuiltin`, `defineAsyncBuiltin` in
 * `src/tlisp/interpreter.ts`) and sets the same flag on the function value. Every door through which the
 * editor and the server define a builtin ends in those two methods, so no list of names is needed: the flag
 * on the function is the one truth of whether a callable is an M-x command, for a builtin as for a defun.
 * Before #839 the commands of TypeScript were named a second time in a set of the editor, and a primitive
 * that became the live implementation of a command (`delete-other-windows`, #261) stayed out of M-x.
 *
 * A door that WRAPS the implementation before it defines it hands the declaration over with
 * {@link carryDeclaration}: the wrapper is what the interpreter reads.
 */

/**
 * Declare that `fn` is a command: a person can run it by its name from M-x.
 * The builtin takes no argument that a person would have to give (Emacs: `(interactive)` without a spec).
 * The function object itself is marked, as it is for the awaited half (`src/editor/api/async-half.ts`): the
 * maps of the primitives give one function by name.
 * @param fn - The builtin
 * @returns The same function, declared
 */
export const interactiveCommand = <F extends Function>(fn: F): F => {
  (fn as { interactive?: true }).interactive = true;
  return fn;
};

/** True when `fn` declares that it is a command. */
export const declaresInteractive = (fn: unknown): boolean =>
  typeof fn === "function" && (fn as { interactive?: unknown }).interactive === true;

/**
 * Give `fn` the declaration `declared` carries: for a door that wraps an implementation before it defines
 * the builtin under its name.
 * @param declared - The implementation as it was written
 * @param fn - The function the interpreter will read
 * @returns `fn`, with the flag a declared builtin is registered with
 */
export const carryDeclaration = <F extends object>(declared: unknown, fn: F): F => {
  if (declaresInteractive(declared)) (fn as { interactive?: boolean }).interactive = true;
  return fn;
};
