/**
 * @file call-scan.ts
 * @description The scan of the forms of a T-Lisp source for what each function calls
 *   (RFC-052, 6.4). A pure walk of parsed forms: it evaluates nothing and reads no file.
 */

import type { TLispValue } from "./types.ts";
import { SPECIAL_FORMS } from "./evaluator/special-form-dispatch.ts";

/** A function the scan found, and the names it calls, in the order of their first appearance
 *  in its body. A name is called as the head of a list (a symbol, read from the environment of the
 *  function) or as the string `funcall` takes (a callback, read from the global environment): a
 *  name is in `heads` and in `strings` once for each way it is called. `module` is the name of
 *  the `defmodule` form the function is written in, or undefined for a function defined in no module. */
export interface ScannedCalls {
  name: string;
  module?: string;
  calls: string[];
  heads: string[];
  strings: string[];
}

const cells = (value: TLispValue | undefined): TLispValue[] | undefined =>
  value?.type === "list" ? (value.value as TLispValue[]) : undefined;
const symbolName = (value: TLispValue | undefined): string | undefined =>
  value?.type === "symbol" ? (value.value as string) : undefined;
const isInteractive = (value: TLispValue | undefined): boolean =>
  symbolName(cells(value)?.[0]) === "interactive";

/** Every symbol of a list of parameters, at every level. */
const parameterNames = (params: TLispValue | undefined, into: Set<string>): void => {
  for (const cell of cells(params) ?? []) {
    const name = symbolName(cell);
    if (name !== undefined) into.add(name);
    parameterNames(cell, into);
  }
};

/** The body of one function: the walk of its forms. */
class BodyWalk {
  /** The names that are not calls where the walk is: the parameters of the function, and those of the lambda
   *  being walked, for as long as it is walked. */
  private notCalls: Set<string>;
  readonly calls: string[] = [];
  /** The names called as the head of a list, and those called by a string: a name once in each. */
  readonly heads: string[] = [];
  readonly strings: string[] = [];
  private readonly seen = new Set<string>();

  constructor(params: TLispValue | undefined, private readonly nested: (defun: TLispValue[]) => void) {
    this.notCalls = new Set();
    parameterNames(params, this.notCalls);
  }

  /** Count one call of NAME, written in the way CONTEXTS holds (the heads or the strings). */
  private add(name: string, contexts: string[]): void {
    if (!contexts.includes(name)) contexts.push(name);
    if (this.seen.has(name)) return;
    this.seen.add(name);
    this.calls.push(name);
  }

  walkAll(forms: TLispValue[]): void {
    for (const form of forms) this.walk(form);
  }

  walk(node: TLispValue | undefined): void {
    const els = cells(node);
    if (!els) return;
    const head = symbolName(els[0]);
    // a list whose first cell is not a symbol is a list of expressions: every cell is walked
    if (head === undefined) {
      this.walkAll(els);
      return;
    }
    const rest = els.slice(1);
    switch (head) {
      // what these forms hold is data, or a module and its names: none of it is a call
      case "quote":
      case "quasiquote":
      case "unquote":
      case "unquote-splicing":
      case "require-module":
      // the body of a macro written inside a function runs when the macro expands, not with the function
      case "defmacro":
        return;
      // (let ((name value) ...) body...): the name of a pair is not a call
      case "let":
      case "let*":
      case "async-let": {
        for (const pair of cells(rest[0]) ?? []) {
          const values = cells(pair);
          if (values) this.walkAll(values.slice(1));
        }
        this.walkAll(rest.slice(1));
        return;
      }
      // (dolist (var list) body...): the var is not a call
      case "dolist":
        this.walkAll((cells(rest[0]) ?? []).slice(1));
        this.walkAll(rest.slice(1));
        return;
      // (cond (test body...) ...): a symbol in the place of the test is a value, not a call
      case "cond":
        for (const clause of rest) {
          const parts = cells(clause);
          if (!parts) continue;
          if (parts[0]?.type === "list") this.walk(parts[0]);
          this.walkAll(parts.slice(1));
        }
        return;
      // (condition-case var body (condition (var...) body...) ...): the condition and its variables are not calls
      case "condition-case":
        this.walk(rest[1]);
        for (const handler of rest.slice(2)) this.walkAll((cells(handler) ?? []).slice(2));
        return;
      // (lambda params [docstring] body...): its parameters are not calls either
      // (lambda params [docstring] body...): its parameters are not calls inside it, and only there: the
      // body of the lambda has a scope of its own
      case "lambda": {
        const enclosing = new Set(this.notCalls);
        parameterNames(rest[0], this.notCalls);
        this.walkAll(rest.slice(1));
        this.notCalls = enclosing;
        return;
      }
      // a function defined inside the body is a function of its own
      case "defun":
        this.nested(els);
        return;
      default:
        if (!(head in SPECIAL_FORMS) && !this.notCalls.has(head)) this.add(head, this.heads);
        // (funcall "name" args...): the name is the call
        if (head === "funcall" && rest[0]?.type === "string") this.add(rest[0].value as string, this.strings);
        this.walkAll(rest);
    }
  }
}

/**
 * The functions of parsed forms and what each of them calls. A function is a `defun` form whose
 * name is a symbol, written anywhere in the forms except inside a `quote`, a `defmacro` or a
 * `defun` whose name is no symbol. When a module defines a name more than once, only the last
 * definition is answered: it is the one that runs. Its calls are the heads of the lists of its body that are symbols, when the symbol is neither a
 * special form nor a parameter of the function or of a lambda in its body, and the first
 * argument of a `funcall` when it is a string. The docstring and the `(interactive)` that begins
 * the body are not walked, as the evaluator does not evaluate them.
 */
export function scanCalls(forms: TLispValue[]): ScannedCalls[] {
  const found: ScannedCalls[] = [];
  const scanDefun = (els: TLispValue[], module: string | undefined): void => {
    // the one place that admits a definition: a `defun` whose name is no symbol defines nothing
    const name = symbolName(els[1]);
    if (name === undefined) return;
    const params = els[2];
    const bodyStart = els[3]?.type === "string" && els.length > 4 ? 4 : 3;
    const body = els.slice(bodyStart);
    // the (interactive [spec]) that begins the body is never evaluated
    const formsOfBody = isInteractive(body[0]) ? body.slice(1) : body;
    const walk = new BodyWalk(params, (nested) => scanDefun(nested, module));
    walk.walkAll(formsOfBody);
    found.push({ name, ...(module !== undefined ? { module } : {}), calls: walk.calls, heads: walk.heads, strings: walk.strings });
  };
  const visit = (node: TLispValue | undefined, module: string | undefined): void => {
    const els = cells(node);
    if (!els) return;
    const head = symbolName(els[0]);
    if (head === "defmodule" && symbolName(els[1]) !== undefined) {
      for (const form of els.slice(2)) visit(form, symbolName(els[1]));
      return;
    }
    if (head === "quote" || head === "quasiquote" || head === "defmacro") return;
    if (head === "defun") {
      scanDefun(els, module);
      return;
    }
    for (const form of els) visit(form, module);
  };
  for (const form of forms) visit(form, undefined);
  // the last definition of a name in a module is the one that runs
  return found.filter((fn, i) => !found.some((later, j) => j > i && later.name === fn.name && later.module === fn.module));
}
