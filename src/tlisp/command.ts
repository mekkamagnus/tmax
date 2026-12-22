/**
 * @file command.ts
 * @description A builtin of TypeScript that is a command: it declares `(interactive)` where it is written
 *   (#839).
 *
 * A defun declares that it is a command with `(interactive)` in its body, and `TLispFunction.interactive`
 * carries the declaration. A builtin cannot carry a form, so its declaration is a mark on the function it is
 * written as: {@link interactiveCommand} puts it there, at the one place where its name is typed.
 *
 * The declaration is read where the function value of a builtin is MADE ({@link registeredBuiltin}), and every
 * door ends there: the two methods of the interpreter (`defineBuiltin`, `defineAsyncBuiltin`), the definer of
 * the standard library in the evaluator ({@link definerInto}), and the doors of the editor that wrap an
 * implementation first (a raw primitive, the primitives of the keymaps: they hand the declaration over with
 * {@link carryDeclaration}). So no list of names is needed: the flag on the function is the one truth of
 * whether a callable is an M-x command, for a builtin as for a defun. Before #839 the commands of TypeScript
 * were named a second time in a set of the editor, and a primitive that became the live implementation of a
 * command (`delete-other-windows`, #261) stayed out of M-x.
 */

import type { TLispEnvironment, TLispFunction, TLispFunctionImpl, TLispFunctionImplAsync } from "./types.ts";
import { createFunction } from "./values.ts";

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

/**
 * The function value a builtin is registered under. THE DOOR: the declaration of the builtin is read here,
 * once, whatever door the builtin comes through.
 * @param name - The name of the builtin
 * @param fn - The builtin
 * @param asyncFn - Its awaited half, when it has one
 * @returns The function value, carrying `interactive` true when the builtin declares itself a command
 */
export const registeredBuiltin = (name: string, fn: TLispFunctionImpl, asyncFn?: TLispFunctionImplAsync): TLispFunction =>
  carryDeclaration(fn, createFunction(fn, name, asyncFn));

/**
 * The two doors of the interpreter, on an environment: for the modules that are registered BEFORE the
 * interpreter exists (the standard library, in `createEvaluatorWithBuiltins` of the evaluator).
 * @param env - The environment of the builtins
 * @returns `defineBuiltin` and `defineAsyncBuiltin`, each defining into `env` through {@link registeredBuiltin}
 */
export const definerInto = (env: Pick<TLispEnvironment, "define">) => ({
  defineBuiltin: (name: string, fn: TLispFunctionImpl): void => {
    env.define(name, registeredBuiltin(name, fn));
  },
  defineAsyncBuiltin: (name: string, fn: TLispFunctionImpl, asyncFn: TLispFunctionImplAsync): void => {
    env.define(name, registeredBuiltin(name, fn, asyncFn));
  },
});
