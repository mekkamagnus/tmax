/**
 * @file idioms-437.test.ts
 * @description SPEC-437: the twelve idioms of SPEC-054. `reduce` is a function written in T-Lisp and the
 * other eleven are macros written in T-Lisp, all in the library file of SPEC-434, so both profiles have
 * them: a module, the global scope and a script reach them without `require-module`. The rows read an
 * interpreter of the standalone profile in process; S-23 runs the real entry point (src/tlisp/cli.ts) in
 * a child process, with a private TMPDIR, a private HOME and a private socket; S-26 reads an Editor.
 * The list of the callables of the editor is `test/unit/command-docstrings-429.test.ts` (S-3, S-4), the
 * macro values of the editor are `test/unit/macro-page-428.test.ts` (S-4), and the names the library
 * binds are `test/unit/tlisp-library-434.test.ts` (S-16a).
 *
 * WHERE EACH EXPECTED ANSWER COMES FROM (an answer is never read from the code alone: the code can be
 * wrong the same way twice). Three oracles, and the run of the code on this branch only confirmed:
 * - THE RULE: the body of #437 and SPEC-054 (the steps 4, 5, 7, 8, 9 and 11) and the section 3 of the
 *   spec: the signature of reduce (positional), the first value of a variable that holds nil under
 *   push, pop that leaves the variable, the message of each error, the body of no expression, the
 *   arity of prog1 and prog2. S-1 to S-19 take their ordinary rows from it.
 * - COMMON LISP, measured on sbcl 2.5.2 (GRADE/437/measure-3-sbcl.log, measure-5-sbcl.log,
 *   measure-8-sbcl.log, measure-9-sbcl.log, measure-10-sbcl.log, measure-12-sbcl.log): the fold
 *   from the left, the value and the mutation of push and pop, the new value of incf and decf, the
 *   delta evaluated before the place, the item before the place, the key evaluated once, the result
 *   of dotimes with the variable at the end, the order of prog1 and prog2, labels that see each
 *   other and flet that do not, a name twice, the parameters of a lambda. Where T-Lisp differs from
 *   there, the row names the item of Open of the spec: Open 1 (the positional reduce), Open 2 (equal
 *   and not eql: a string or a list is a key), Open 3 (a clause of nil), Open 4 (a clause of t not
 *   last), Open 5 (ecase refuses a clause of t), Open 6 (a count that is not an integer), Open 7 (a
 *   variable alone as a place), Open 14 (an empty clause).
 * - THE DIALECT AS MEASURED on main (GRADE/437/measure-1c.log, measure-2b.log, measure-4b.log): what
 *   an error of the dialect says (`Value is not callable`, `lambda expects 3-3 arguments, got 2`,
 *   `+ requires numeric arguments`, `Undefined symbol: x`, `macro push expects 2 arguments, got 1`).
 * The shapes of the expansions (S-20) are the design of the row, written in the spec (3.3 to 3.9)
 * before the rows; the numbers of the files, the names and the counts (S-22 to S-29) are read from
 * the tree. The first runs of this file are under GRADE/437/ (green-1.log to green-22.log); where a
 * row was corrected after a run, the row says why (a count by hand, the sum of one element).
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Either } from "../../src/utils/task-either.ts";
import { TLispInterpreterImpl } from "../../src/tlisp/interpreter.ts";
import { loadTlispLibrary, TLISP_LIBRARY_SOURCE } from "../../src/tlisp/library.ts";
import { createStandaloneInterpreter } from "../../src/tlisp/profiles/standalone.ts";
import { SPECIAL_FORMS } from "../../src/tlisp/evaluator/special-form-dispatch.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { createEditorFixture, type EditorFixture } from "../helpers/editor-fixture.ts";

const ROOT = join(import.meta.dir, "../..");
const R = String.raw;
const TWELVE = ["case", "decf", "dotimes", "ecase", "flet", "incf", "labels", "pop", "prog1", "prog2", "push", "reduce"];
const MACROS = ["case", "decf", "dotimes", "ecase", "flet", "incf", "labels", "pop", "prog1", "prog2", "push"];
const PLACE = (name: string): string => `"${name} requires the name of a variable as its place"`;

/** A fresh interpreter of the standalone profile. */
function standalone(): { interpreter: TLispInterpreterImpl } {
  return { interpreter: createStandaloneInterpreter({ allowShell: false }) };
}

/** The value EXPRESSION gives, as a plain value: a list becomes an array, nil becomes null, a symbol its name.
 *  Fails when it gives an error. */
function value(interpreter: TLispInterpreterImpl, expression: string): unknown {
  const result = interpreter.execute(expression);
  if (Either.isLeft(result)) throw new Error(`expected a value, got the error ${JSON.stringify(result.left.message)}: ${expression}`);
  const plain = (v: TLispValue): unknown => {
    if (v.type === "list") return (v.value as TLispValue[]).map(plain);
    if (v.type === "nil") return null;
    if (v.type === "boolean") return v.value as boolean;
    if ("value" in v) return v.value;
    return v;
  };
  return plain(result.right);
}

/** The message of the error EXPRESSION gives. Fails when it gives a value. */
function errorOf(interpreter: TLispInterpreterImpl, expression: string): string {
  const result = interpreter.execute(expression);
  if (Either.isRight(result)) throw new Error(`expected an error, got ${JSON.stringify(result.right)}: ${expression}`);
  return result.left.message;
}

/** The text of an expansion, with the number of every symbol of gensym taken off (`#:G12` becomes `#:G`). */
function expansion(interpreter: TLispInterpreterImpl, form: string): string {
  return String(value(interpreter, `(prin1-to-string (macroexpand-1 '${form}))`)).replace(/#:G\d+/g, "#:G");
}

let privateTmp: string;
let privateHome: string;

beforeAll(() => {
  privateTmp = mkdtempSync(join(tmpdir(), "claude-437-tmp-"));
  privateHome = mkdtempSync(join(tmpdir(), "claude-437-home-"));
});

afterAll(() => {
  rmSync(privateTmp, { recursive: true, force: true });
  rmSync(privateHome, { recursive: true, force: true });
});

/** The entry point, as bin/tlisp runs it. Its working folder is the private TMPDIR. */
function cli(args: string[]): { code: number | null; out: string; err: string } {
  const result = Bun.spawnSync({
    cmd: [process.execPath, join(ROOT, "src/tlisp/cli.ts"), ...args],
    cwd: privateTmp,
    env: { ...process.env, HOME: privateHome, TMPDIR: privateTmp, TMAX_SOCKET: join(privateTmp, "s"), TLISP_PATH: privateTmp },
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
    timeout: 20000,
  });
  const decode = (bytes: Uint8Array): string => new TextDecoder().decode(bytes);
  return { code: result.exitCode, out: decode(result.stdout), err: decode(result.stderr) };
}

/** Each row: an expression and the value the rule, Common Lisp or the measured dialect says it gives (the header of the file). */
type Row = [expression: string, expected: unknown];

/** The rows of values: each row is run in a fresh interpreter. */
function rows(title: string, table: Row[]): void {
  test(title, () => {
    for (const [expression, expected] of table) {
      const { interpreter } = standalone();
      expect({ expression, value: value(interpreter, expression) }).toEqual({ expression, value: expected });
    }
  });
}

/** The rows of errors: each row is run in a fresh interpreter. */
function errors(title: string, table: [expression: string, expected: string][]): void {
  test(title, () => {
    for (const [expression, expected] of table) {
      const { interpreter } = standalone();
      expect({ expression, error: errorOf(interpreter, expression) }).toEqual({ expression, error: expected });
    }
  });
}

/** The twelve used in one function of a module, unqualified; the answer has one value for each name. */
const IN_A_MODULE = R`(defmodule zz437-idioms (export run)
  (defun run ()
    (let ((s nil) (c 0) (total 0))
      (push 1 s) (push 2 s)
      (setq c (pop s))
      (incf c 5) (decf c)
      (dotimes (i 3) (setq total (+ total i)))
      (list (reduce (lambda (a b) (+ a b)) 0 '(1 2 3))
            s
            c
            (case total (3 'three) (t 'other))
            (ecase c (5 'five) (6 'six))
            total
            (labels ((even-p (n) (if (= n 0) t (odd-p (- n 1)))) (odd-p (n) (if (= n 0) nil (even-p (- n 1))))) (even-p 4))
            (flet ((double (x) (* x 2))) (double c))
            (prog1 (incf c) (incf c))
            (prog2 (incf c) (incf c) 'ignored)
            c))))
(progn (zz437-idioms/run))`;

describe("SPEC-437 S-1, S-2: reduce", () => {
  rows("S-1 reduce folds FUNCTION over LIST from INITIAL, from the left: one call for each element, in the order of the list, with the value so far and the element; FUNCTION is taken as funcall takes it", [
    [R`(reduce (lambda (a b) (+ a b)) 0 '(1 2 3))`, 6],
    [R`(reduce (lambda (a b) (cons b a)) (list) '(1 2 3))`, [3, 2, 1]],
    [R`(reduce (lambda (a b) (+ a b)) 7 (list))`, 7], // no element: INITIAL
    [R`(reduce (lambda (a b) (cons b a)) (list) '(1))`, [1]],
    [R`(reduce '+ 0 '(1 2 3))`, 6], // a symbol that names a function
    [R`(reduce (lambda (a b) (+ a b)) 0 '(1))`, 1],
    [R`(let ((log (list))) (list (reduce (lambda (a b) (setq log (cons (list a b) log)) (+ a b)) 0 '(1 2 3)) (reverse log)))`, [6, [[0, 1], [1, 2], [3, 3]]]], // the calls from the first element to the last
    [R`(let ((strings (list "a" "b"))) (reduce (lambda (a b) (string-append a b)) "" strings))`, "ab"],
    [R`(reduce (lambda (a b) (cons b a)) (list) (reverse '(1 2 3)))`, [1, 2, 3]],
    [R`(reduce 7 7 (list))`, 7], // the function is not called when the list holds no element
  ]);

  errors("S-2 the errors of reduce: a LIST that is not a list (nil is not one), a FUNCTION that is not callable, and the arity of reduce and of FUNCTION", [
    [R`(reduce (lambda (a b) (+ a b)) 0 nil)`, '"reduce requires a function, an initial value and a list"'],
    [R`(reduce (lambda (a b) (+ a b)) 0 5)`, '"reduce requires a function, an initial value and a list"'],
    [R`(reduce (lambda (a b) (+ a b)) 0 "abc")`, '"reduce requires a function, an initial value and a list"'],
    [R`(reduce 7 0 '(1))`, "Value is not callable"],
    [R`(reduce nil 0 '(1))`, "Value is not callable"],
    [R`(reduce (lambda (a b) (+ a b)) 0)`, "lambda expects 3-3 arguments, got 2"],
    [R`(reduce (lambda (a b) (+ a b)) 0 '(1) 9)`, "lambda expects 3-3 arguments, got 4"],
    [R`(reduce (lambda (a) a) 0 '(1 2))`, "lambda expects 1-1 arguments, got 2"],
  ]);
});

describe("SPEC-437 S-3 to S-6: push and pop", () => {
  rows("S-3 push puts ITEM at the head of the variable PLACE and gives the new list; ITEM is evaluated once and before PLACE is read; a variable that holds nil takes its first value", [
    [R`(let ((s nil)) (push 1 s) (push 2 s) s)`, [2, 1]],
    [R`(let ((s nil)) (push 1 s))`, [1]], // the value of the push is the new list
    [R`(let ((s nil)) (list (push 1 s) (push 2 s) s))`, [[1], [2, 1], [2, 1]]],
    [R`(let ((s (list))) (push 1 s))`, [1]], // the empty list too
    [R`(let ((s '(3 4))) (push 2 s))`, [2, 3, 4]],
    [R`(let ((s nil) (k 0)) (list (push (setq k (+ k 1)) s) k))`, [[1], 1]], // ITEM once
    [R`(let ((s nil)) (push (progn (setq s (list 9)) 1) s))`, [1, 9]], // ITEM first, then PLACE is read
    [R`(progn (push (progn (defvar zz437-late (list)) 1) zz437-late) zz437-late)`, [1]], // the place is read after the item made it a variable
    [R`(progn (defvar zz437-stack nil) (push 1 zz437-stack) (push 2 zz437-stack))`, [2, 1]], // a variable of the global scope
    [R`(let ((s nil)) (push (list 1 2) s))`, [[1, 2]]],
    [R`(let ((s nil)) (list (push "a" s) (push 'sym s) (push nil s) (push :key s) (push (list 1) s)))`, [["a"], ["sym", "a"], [null, "sym", "a"], [":key", null, "sym", "a"], [[1], ":key", null, "sym", "a"]]], // a string, a symbol, nil, a keyword, a list
    [R`(let ((s nil)) (dotimes (i 3) (push i s)) s)`, [2, 1, 0]],
  ]);

  errors("S-4 the errors of push: a PLACE that is not the name of a variable, a name without value, and another number of arguments than two", [
    [R`(let ((l (list 1))) (push 0 (car l)))`, PLACE("push")],
    [R`(push 1 nil)`, PLACE("push")],
    [R`(push 1 's)`, PLACE("push")],
    [R`(push 1 (quote s))`, PLACE("push")],
    [R`(push 1 zz437-no-such-variable)`, "Undefined symbol: zz437-no-such-variable"],
    [R`(eval '(push 1))`, "macro push expects 2 arguments, got 1"],
    [R`(eval '(push 1 s 3))`, "macro push expects 2 arguments, got 3"],
    [R`(let ((s 5)) (push 1 s))`, "cons requires second argument to be a list"], // a variable that holds no list
  ]);

  rows("S-5 pop gives the first element of the variable PLACE and makes PLACE the rest of its list; a variable that holds nil, or the empty list, gives nil and keeps its value", [
    [R`(let ((s '(1 2))) (pop s))`, 1],
    [R`(let ((s '(1 2))) (pop s) s)`, [2]],
    [R`(let ((s '(1 2 3))) (list (pop s) (pop s) s))`, [1, 2, [3]]],
    [R`(let ((s '(1))) (pop s) s)`, []], // the last element leaves the empty list
    [R`(let ((s nil)) (pop s))`, null],
    [R`(let ((s nil)) (pop s) s)`, null],
    [R`(let ((s (list))) (pop s))`, null],
    [R`(let ((s (list))) (pop s) s)`, []],
    [R`(let ((s (list (list 1)))) (car (pop s)))`, 1],
    [R`(let ((s '(1 2 3))) (reduce (lambda (a b) (cons b a)) (list) (list (pop s))))`, [1]], // reduce over what pop gives
    [R`(progn (defvar zz437-queue '(7 8)) (list (pop zz437-queue) zz437-queue))`, [7, [8]]],
  ]);

  errors("S-6 the errors of pop: a PLACE that is not the name of a variable, a name without value, and another number of arguments than one", [
    [R`(let ((l (list (list 1)))) (pop (car l)))`, PLACE("pop")],
    [R`(pop nil)`, PLACE("pop")],
    [R`(pop zz437-no-such-variable)`, "Undefined symbol: zz437-no-such-variable"],
    [R`(eval '(pop))`, "macro pop expects 1 arguments, got 0"],
    [R`(eval '(pop a b))`, "macro pop expects 1 arguments, got 2"],
    [R`(let ((s 5)) (pop s))`, "cdr requires a list argument"],
  ]);
});

describe("SPEC-437 S-7, S-8: incf and decf", () => {
  rows("S-7 incf adds to the variable PLACE the number DELTA (1 when it is not written) and gives the new value; decf takes it from PLACE; DELTA is evaluated before PLACE is read, as in Common Lisp, and once", [
    [R`(let ((c 0)) (list (incf c) (incf c 5) c))`, [1, 6, 6]],
    [R`(let ((c 10)) (list (decf c) (decf c 3) c))`, [9, 6, 6]],
    [R`(let ((c 1.5)) (incf c))`, 2.5],
    [R`(let ((c 1)) (decf c 0.25))`, 0.75],
    [R`(let ((c 0) (k 0)) (list (decf c (setq k (+ k 1))) k))`, [-1, 1]], // DELTA once, for decf
    [R`(let ((c 0)) (decf c))`, -1],
    [R`(let ((c 0) (k 0)) (list (incf c (setq k (+ k 1))) k))`, [1, 1]], // DELTA once
    [R`(let ((c 0)) (list (incf c (setq c 100)) c))`, [200, 200]], // DELTA is evaluated first, then PLACE is read: sbcl gives (200 200)
    [R`(let ((c 10)) (list (decf c (setq c 100)) c))`, [0, 0]], // sbcl gives (0 0)
    [R`(progn (defvar zz437-count 0) (incf zz437-count 2) (decf zz437-count) zz437-count)`, 1],
    [R`(let ((c 5)) (incf c -2))`, 3], // a negative DELTA
    [R`(let ((c 5)) (decf c -2))`, 7],
  ]);

  errors("S-8 the errors of incf and decf: a PLACE that is not the name of a variable, a variable that holds no number, and another number of arguments than one or two", [
    [R`(let ((l (list 1))) (incf (car l) 1))`, PLACE("incf")],
    [R`(incf nil)`, PLACE("incf")],
    [R`(decf 'c)`, PLACE("decf")],
    [R`(eval '(incf))`, '"incf takes a variable and at most one delta"'],
    [R`(let ((c 0)) (eval '(incf c 1 2)))`, '"incf takes a variable and at most one delta"'],
    [R`(eval '(decf))`, '"decf takes a variable and at most one delta"'],
    [R`(let ((c 0)) (eval '(decf c 1 2)))`, '"decf takes a variable and at most one delta"'],
    [R`(let ((c "a")) (incf c))`, "+ requires numeric arguments"],
    [R`(let ((c nil)) (incf c))`, "+ requires numeric arguments"],
    [R`(let ((c 0)) (decf c "a"))`, "- requires numeric arguments"],
    [R`(incf zz437-no-such-variable)`, "Undefined symbol: zz437-no-such-variable"],
  ]);
});

describe("SPEC-437 S-9, S-10: case", () => {
  rows("S-9 case gives what the first clause whose keys hold KEY gives: the keys are not evaluated and one of them is equal to KEY; a clause of t or otherwise is chosen when no clause before it does; the BODY gives its last value, and a clause with no BODY gives nil", [
    [R`(case 2 ((1 2) 'a) (3 'b))`, "a"],
    [R`(case 3 (1 'a) (3 'b))`, "b"], // one key alone
    [R`(case 9 ((1 2) 'a) (3 'b))`, null], // no clause holds: nil
    [R`(case 9 (1 'a) (t 'd))`, "d"],
    [R`(case 9 (1 'a) (otherwise 'd))`, "d"],
    [R`(case 2 (1 'one) (2 'two) (t 'other))`, "two"],
    [R`(case 3 (1 'a) (3 'first) (3 'second))`, "first"], // the first clause that holds
    [R`(case 3 (1 'a) (3))`, null], // a clause with no BODY
    [R`(case 3 (t))`, null],
    [R`(let ((k 0)) (list (case 3 (1 (setq k 1) 'one) (3 (setq k 3) 'three) (t 'none)) k))`, ["three", 3]], // several expressions: the last value, all evaluated
    [R`(let ((k 0)) (case (setq k (+ k 1)) (1 'one) (t 'other)))`, "one"], // KEY once
    [R`(case (+ 1 1) ((1 2) 'a))`, "a"],
    [R`(case "b" (("a") 1) ("b" 2) (t 3))`, 2], // a string is a key, and a list of one key
    [R`(case 1 (1.0 'float) (t 'no))`, "float"], // equal, as SPEC-054 states
    [R`(case :b (:a 1) (:b 2) (t 3))`, 2], // a list of one key
    [R`(case 'x ((x) 'is-x) (t 'no))`, "is-x"],
    [R`(let ((x 5)) (case 5 ((x) 'is-x) (t 'no)))`, "no"], // the keys are not evaluated
    [R`(case (list 1 2) (((1 2)) 'is-list) (t 'no))`, "is-list"],
    [R`(case '(1) (((1)) 'is-list) (t 'no))`, "is-list"],
    [R`(case 3 (1 'a) (t 'middle) (3 'last))`, "middle"], // a clause of t is chosen wherever it stands
    [R`(case 3 (() 'never) (t 'other))`, "other"], // a clause that holds no key is never chosen
    [R`(case 3 () (t 'other))`, "other"], // an empty clause is never chosen
    [R`(case 3 ())`, null],
    [R`(case nil (nil 'is-nil) (t 'no))`, "is-nil"], // nil written alone is the key nil
    [R`(case 5 (nil 'is-nil) (t 'no))`, "no"],
    [R`(case 5)`, null], // no clause
    [R`(case 'otherwise (1 'a) (otherwise 'is-the-symbol))`, "is-the-symbol"],
    [R`(case t (1 'a) (t 'default))`, "default"],
    [R`(case (list) (() 'never) (((list)) 'is-empty-list) (t 'no))`, "no"],
    [R`(let ((key 1) (built 2)) (case key ((1) (+ built key)) (t 'no)))`, 3], // the names of the body are its own
  ]);

  errors("S-10 the errors of case: no argument at all, and a clause that is not a list", [
    [R`(eval '(case))`, '"case takes a key and its clauses"'],
    [R`(eval '(case 5 1 'a))`, '"each clause of case must be a list"'],
    [R`(eval '(case 5 (1 'a) t))`, '"each clause of case must be a list"'],
  ]);
});

describe("SPEC-437 S-11, S-12: ecase", () => {
  rows("S-11 ecase gives what the first clause whose keys hold KEY gives, as case does", [
    [R`(ecase 2 (1 'a) (2 'b))`, "b"],
    [R`(let ((k 0)) (list (ecase 2 (1 'a) (2 (setq k 2) 'two)) k))`, ["two", 2]],
    [R`(ecase "b" ("a" 1) ("b" 2))`, 2],
    [R`(let ((k 0)) (list (ecase (setq k (+ k 1)) (1 'one)) k))`, ["one", 1]], // KEY once
    [R`(ecase 1.0 (1 'one) (2 'two))`, "one"],
    [R`(ecase 2 (1 'a) (2 'first) (2 'second))`, "first"],
    [R`(ecase 2 (1 'a) (2))`, null],
    [R`(case 1 ((1) (ecase 2 (2 'two))))`, "two"], // ecase in the body of a clause of case
  ]);

  errors("S-12 the errors of ecase: no clause holds KEY (the error names KEY and the keys), a clause of t or otherwise, a clause that is not a list, no argument at all", [
    [R`(ecase 9 (1 'a) (2 'b))`, "ecase: 9 fell through the ecase expression: wanted one of (1 2)"],
    [R`(ecase 9 ((1 2) 'a) ((3 4) 'b))`, "ecase: 9 fell through the ecase expression: wanted one of (1 2 3 4)"],
    [R`(ecase 9)`, "ecase: 9 fell through the ecase expression: wanted one of ()"],
    [R`(ecase nil (1 'a))`, "ecase: nil fell through the ecase expression: wanted one of (1)"],
    [R`(ecase "z" (1 'a) (("b") 2))`, 'ecase: "z" fell through the ecase expression: wanted one of (1 "b")'],
    [R`(ecase 'otherwise (1 'a) (2 'b))`, "ecase: otherwise fell through the ecase expression: wanted one of (1 2)"],
    [R`(ecase 2 (1 'a) (t 'd))`, '"ecase takes no clause of t or otherwise"'],
    [R`(ecase 2 (1 'a) (otherwise 'd))`, '"ecase takes no clause of t or otherwise"'],
    [R`(eval '(ecase 5 1 'a))`, '"each clause of ecase must be a list"'],
    [R`(ecase (list 1 2) (1 'a))`, "ecase: (1 2) fell through the ecase expression: wanted one of (1)"], // a key that is a list
    [R`(eval '(ecase 5 1))`, '"each clause of ecase must be a list"'],
    [R`(ecase 9 (1 'a) ())`, 'ecase: 9 fell through the ecase expression: wanted one of (1)'], // an empty clause adds no key
    [R`(eval '(ecase))`, '"ecase takes a key and its clauses"'],
  ]);
});

describe("SPEC-437 S-13, S-14: dotimes", () => {
  rows("S-13 dotimes evaluates BODY with VAR bound to 0, 1, and so on while VAR is less than COUNT, then gives RESULT (nil when it is not written); COUNT is evaluated once, and RESULT sees VAR", [
    [R`(let ((acc nil)) (dotimes (i 3) (push i acc)) acc)`, [2, 1, 0]],
    [R`(dotimes (i 3) 'x)`, null], // the value of BODY is not the value of the loop
    [R`(dotimes (i 3 i))`, 3], // RESULT sees VAR, at COUNT when the loop ran
    [R`(dotimes (i 0 'done))`, "done"],
    [R`(let ((n 0)) (list (dotimes (i 0) (setq n (+ n 1))) n))`, [null, 0]],
    [R`(dotimes (i 0 i))`, 0], // RESULT sees VAR, at 0 when the loop did not run
    [R`(let ((n 0)) (dotimes (i -1) (setq n (+ n 1))) n)`, 0], // a COUNT of zero or less: no turn
    [R`(dotimes (i -1 'done))`, "done"],
    [R`(let ((n 0)) (dotimes (i 2.5) (setq n (+ n 1))) n)`, 3], // a COUNT that is not an integer: while VAR is less than COUNT
    [R`(let ((n 0) (k 0)) (dotimes (i (progn (setq k (+ k 1)) 2)) (setq n (+ n 1))) (list n k))`, [2, 1]], // COUNT once
    [R`(let ((i 9)) (dotimes (i 2) i) i)`, 9], // VAR is bound in the loop only
    [R`(let ((i 9)) (dotimes (i 2 i)))`, 2],
    [R`(let ((n 0)) (dotimes (i n) (setq n (+ n 1))) n)`, 0], // COUNT is read before the first turn
    [R`(dotimes (i 2))`, null], // no BODY
    [R`(let ((n 0) (m 0)) (dotimes (i 2) (setq n (+ n 1)) (setq m (+ m 10))) (list n m))`, [2, 20]], // several expressions, all evaluated
    [R`(let ((x 5)) (dotimes (i 1) (setq x (+ x i))) x)`, 5],
    [R`(let ((n 0)) (dotimes (i 3) (dotimes (j i) (setq n (+ n 1)))) n)`, 3], // one loop in another
    [R`(let ((n 0)) (dotimes (i 3) (setq n (+ n 1))) (dotimes (i 3) (setq n (+ n 1))) n)`, 6],
    [R`(let ((r (list))) (dotimes (i 3) (setq r (append r (list i)))) r)`, [0, 1, 2]],
    [R`(let ((acc nil)) (dotimes (i 1000) (push i acc)) (list (length acc) (car acc) (car (reverse acc))))`, [1000, 999, 0]],
    [R`(let ((n 0)) (dotimes (i 10000) (setq n (+ n i))) n)`, 49995000],
    [R`(let ((n 0) (r (list))) (dotimes (i 10) (setq n (+ n 1)) (setq i (+ i 4)) (setq r (cons i r))) (list n (reverse r)))`, [2, [4, 9]]], // BODY changes VAR: two turns, as on sbcl
  ]);

  errors("S-14 the errors of dotimes: a COUNT that is not a number, a first argument that is not the list (VAR COUNT [RESULT]), and no argument at all", [
    [R`(dotimes (i "a") 'x)`, "< requires numeric arguments"],
    [R`(dotimes (i nil) 'x)`, "< requires numeric arguments"],
    [R`(dotimes (i 'a) 'x)`, "< requires numeric arguments"],
    [R`(dotimes (i (list 1)) 'x)`, "< requires numeric arguments"],
    [R`(eval '(dotimes (i)))`, '"dotimes takes the list (VAR COUNT [RESULT]) and a body"'],
    [R`(eval '(dotimes (i 1 2 3)))`, '"dotimes takes the list (VAR COUNT [RESULT]) and a body"'],
    [R`(eval '(dotimes i))`, '"dotimes takes the list (VAR COUNT [RESULT]) and a body"'],
    [R`(eval '(dotimes (1 2)))`, '"dotimes takes the list (VAR COUNT [RESULT]) and a body"'],
    [R`(eval '(dotimes (nil 2)))`, '"dotimes takes the list (VAR COUNT [RESULT]) and a body"'],
    [R`(eval '(dotimes))`, '"dotimes takes the list (VAR COUNT [RESULT]) and a body"'],
  ]);
});

describe("SPEC-437 S-15 to S-17: labels and flet", () => {
  rows("S-15 labels binds each NAME to a function that sees every NAME of the list (that the NAMEs are bound nowhere else is S-17)", [
    [R`(labels ((even-p (n) (if (= n 0) t (odd-p (- n 1)))) (odd-p (n) (if (= n 0) nil (even-p (- n 1))))) (list (even-p 10) (odd-p 10)))`, [true, null]],
    [R`(labels ((f (x) (* x 2)) (g (x) (f x))) (g 3))`, 6],
    [R`(labels ((fact (n) (if (= n 0) 1 (* n (fact (- n 1)))))) (fact 5))`, 120], // a function that calls itself
    [R`(let ((f (lambda () 'outer))) (labels ((f () 'inner)) (f)))`, "inner"], // the binding hides the one outside
    [R`(let ((x 7)) (labels ((f () x)) (f)))`, 7], // the functions see the variables around
    [R`(let ((k 0)) (labels ((f () (setq k (+ k 1)))) (f) (f)) k)`, 2], // several expressions in the BODY
    [R`(labels ((f () 'outer)) (labels ((g () (f))) (g)))`, "outer"],
    [R`(labels () 1)`, 1], // no binding
    [R`(labels ((zz437-f () 1)))`, null], // no expression in the BODY
    [R`(labels ((zz437-f (x))) (zz437-f 1))`, null], // no expression in a function: called, it gives nil
    [R`(labels ((f () '(1 2 3))) (reduce '+ 0 (f)))`, 6], // reduce over what a function of labels gives
    [R`(labels ((f (a &rest b) b)) (list (f 1 2) (f 1)))`, [[2], []]],
    [R`(labels ((f (a &optional (b 7)) (list a b))) (list (f 1) (f 1 2)))`, [[1, 7], [1, 2]]],
    [R`(labels ((f (x) (+ x 1))) (list (f 1) (funcall f 2) (apply f (list 3))))`, [2, 3, 4]], // the NAME is the function
    [R`(labels ((f (x) 'one) (f (x) 'two)) (f 1))`, "two"], // one NAME twice: the last one
    [R`(labels ((f (x) (list x 'of-f)) (g (x) (list x 'of-g))) (list (f 1) (g 2)))`, [[1, "of-f"], [2, "of-g"]]], // each NAME its own function
  ]);

  rows("S-16 flet binds each NAME to a function that does not see the other NAMEs of the list: a NAME called inside one of them is the one outside the flet", [
    [R`(flet ((car (x) 'mine)) (car '(1 2)))`, "mine"], // the binding hides a primitive
    [R`(let ((double (lambda (x) (* x 2)))) (list (flet ((double (x) (+ x 1))) (double 1)) (double 1)))`, [2, 2]],
    [R`(let ((f (lambda () 'outer))) (flet ((g () (funcall f))) (g)))`, "outer"],
    [R`(let ((k 0)) (flet ((f () (setq k (+ k 1)))) (f) (f)) k)`, 2],
    [R`(flet () 1)`, 1],
    [R`(flet ((zz437-f () 1)))`, null],
    [R`(flet ((zz437-f (x))) (zz437-f 1))`, null], // no expression in a function: called, it gives nil
    [R`(flet ((f (a &rest b) b)) (list (f 1 2) (f 1)))`, [[2], []]],
    [R`(flet ((f (a &optional (b 7)) (list a b))) (list (f 1) (f 1 2)))`, [[1, 7], [1, 2]]],
    [R`(flet ((f (x) (+ x 1))) (list (f 1) (funcall f 2) (apply f (list 3))))`, [2, 3, 4]],
    [R`(flet ((f (x) 'one) (f (x) 'two)) (f 1))`, "two"],
    [R`(flet ((f (x) (list x 'of-f)) (g (x) (list x 'of-g))) (list (f 1) (g 2)))`, [[1, "of-f"], [2, "of-g"]]],
    [R`(let ((f (lambda (x) (* x 10)))) (flet ((f (x) (+ x 1)) (g (x) (funcall f x))) (list (f 1) (g 1))))`, [2, 10]], // g sees the f outside
  ]);

  errors("S-17 the errors of labels and flet: a NAME called inside a function of flet is the one outside; the NAMEs are bound in the BODY only; a binding that is not (NAME PARAMETERS BODY...), and no argument at all", [
    [R`(flet ((even-p (n) (if (= n 0) t (odd-p (- n 1)))) (odd-p (n) nil)) (even-p 2))`, "Undefined symbol: odd-p"],
    [R`(flet ((f (x) (if (= x 0) 'done (f (- x 1))))) (f 2))`, "Undefined symbol: f"],
    [R`(flet ((f (x) (* x 2)) (g (x) (funcall f x))) (g 3))`, "Undefined symbol: f"],
    [R`(progn (labels ((zz437-f () 1)) (zz437-f)) (funcall zz437-f))`, "Undefined symbol: zz437-f"],
    [R`(progn (flet ((zz437-f () 1)) (zz437-f)) (funcall zz437-f))`, "Undefined symbol: zz437-f"],
    [R`(eval '(labels f 1))`, '"labels takes a list of bindings and a body"'],
    [R`(eval '(labels (f) 1))`, '"each binding of labels must be (NAME PARAMETERS BODY...)"'],
    [R`(eval '(labels ((f x)) 1))`, '"each binding of labels must be (NAME PARAMETERS BODY...)"'],
    [R`(eval '(labels ((5 (x) x)) 1))`, '"each binding of labels must be (NAME PARAMETERS BODY...)"'],
    [R`(eval '(labels))`, '"labels takes a list of bindings and a body"'],
    [R`(eval '(flet f 1))`, '"flet takes a list of bindings and a body"'],
    [R`(eval '(flet ((f x)) 1))`, '"each binding of flet must be (NAME PARAMETERS BODY...)"'],
    [R`(eval '(flet))`, '"flet takes a list of bindings and a body"'],
  ]);
});

describe("SPEC-437 S-18: prog1 and prog2", () => {
  rows("S-18 prog1 evaluates its expressions in their order and gives the value of the first; prog2 gives the value of the second; an error in a later expression stops the ones after it", [
    [R`(let ((k 0)) (list (prog1 (setq k (+ k 1)) (setq k (+ k 1)) (setq k (+ k 1))) k))`, [1, 3]],
    [R`(let ((k 0)) (list (prog2 (setq k (+ k 1)) (setq k (+ k 1)) (setq k (+ k 1))) k))`, [2, 3]],
    [R`(prog1 7)`, 7], // one expression
    [R`(prog2 1 2)`, 2],
    [R`(let ((x 5)) (prog1 (setq x 1) x))`, 1],
    [R`(let ((acc (list))) (push (prog1 (length acc) (push 1 acc)) acc))`, [0, 1]],
    [R`(let ((s nil)) (list (prog1 (push 1 s) (push 2 s)) s))`, [[1], [2, 1]]],
    [R`(let ((k 0)) (list (prog2 'first (prog1 (setq k (+ k 1)) 'x) (setq k (+ k 10))) k))`, [1, 11]],
    [R`(let ((value 5)) (list (prog1 value (setq value 6)) value))`, [5, 6]], // the name of the body is its own
    [R`(let ((k 0)) (list (condition-case e (prog1 'kept (error "stop %s" k) (setq k 99)) (error (e) e)) k))`, ["stop 0", 0]], // the expression after the error is not evaluated
  ]);

  errors("S-19 the errors of prog1 and prog2: no expression for the first, less than two for the second", [
    [R`(eval '(prog1))`, '"prog1 takes at least one expression"'],
    [R`(eval '(prog2 7))`, '"prog2 takes at least two expressions"'],
    [R`(eval '(prog2))`, '"prog2 takes at least two expressions"'],
    [R`(let ((k 0)) (prog1 'kept (setq k 1) (error "after %s" k)))`, "after 1"], // every expression is evaluated, an error stops them
  ]);
});

describe("SPEC-437 S-20, S-21: the expansions", () => {
  test("S-20 each macro expands into the forms of the language that do its work, with a symbol of gensym for each value it keeps; the numbers of the symbols are taken off here", () => {
    const { interpreter } = standalone();
    const expected: Record<string, string> = {
      "(push 1 s)": "(let ((#:G 1)) (if (null s) (set! s (list #:G)) (set! s (cons #:G s))) s)",
      "(pop s)": "(let ((#:G s)) (if (null #:G) nil (progn (set! s (cdr #:G)) (car #:G))))",
      "(incf c)": "(let* ((#:G 1) (#:G c)) (set! c (+ #:G #:G)))",
      "(incf c 2)": "(let* ((#:G 2) (#:G c)) (set! c (+ #:G #:G)))",
      "(decf c 2)": "(let* ((#:G 2) (#:G c)) (set! c (- #:G #:G)))",
      "(case x (1 'a) ((2 3) 'b 'c) (t 'd))": "(let ((#:G x)) (cond ((equal #:G (quote 1)) (quote a)) ((or (equal #:G (quote 2)) (equal #:G (quote 3))) (progn (quote b) (quote c))) (t (quote d))))",
      "(case x)": "(let ((#:G x)) (cond (nil nil)))",
      "(dotimes (i 3 'done) (print i))": "(let ((i 0) (#:G 3)) (while (< i #:G) (print i) (set! i (+ i 1))) (quote done))",
      "(dotimes (i 3))": "(let ((i 0) (#:G 3)) (while (< i #:G) nil (set! i (+ i 1))) nil)",
      "(labels ((f (x) (* x 2))) (f 3))": "(let ((f nil)) (set! f (lambda (x) (* x 2))) (f 3))",
      "(flet ((f (x) (* x 2))) (f 3))": "(let ((f (lambda (x) (* x 2)))) (f 3))",
      "(prog1 1 2 3)": "(let ((#:G 1)) 2 3 #:G)",
      "(prog2 1 2 3)": "(let ((#:G (progn 1 2))) 3 #:G)",
    };
    for (const [form, text] of Object.entries(expected)) {
      expect({ form, expansion: expansion(interpreter, form) }).toEqual({ form, expansion: text });
    }
    // ecase expands into a call of case, with the clause that makes the error last
    expect(expansion(interpreter, "(ecase x (1 'a) ((2 3) 'b))"))
      .toBe(R`(let ((#:G x)) (case #:G (1 (quote a)) ((2 3) (quote b)) (t (error (quote ecase:) #:G (quote fell) (quote through) (quote the) (quote ecase) (quote expression:) (quote wanted) (quote one) (quote of) (quote (1 2 3))))))`);
    // macroexpand expands the head of a form again and leaves the forms inside the result as they are
    expect(String(value(interpreter, `(prin1-to-string (macroexpand '(ecase x (1 'a))))`)).replace(/#:G\d+/g, "#:G"))
      .toBe(expansion(interpreter, "(ecase x (1 'a))"));
  });

  test("S-20 two values that a macro keeps have two symbols: the old value and the delta of incf are not one symbol, and a symbol of an expansion is a symbol", () => {
    const { interpreter } = standalone();
    const names = String(value(interpreter, `(prin1-to-string (macroexpand-1 '(incf c 2)))`)).match(/#:G\d+/g);
    expect({ count: names?.length, different: new Set(names).size }).toEqual({ count: 4, different: 2 }); // each is written twice
    expect(value(interpreter, `(symbolp (car (car (nth 1 (macroexpand-1 '(push 1 s))))))`)).toBe(true);
  });

  test("S-21 a macro is run again at each execution of its call (two calls of incf take four symbols of gensym), and the symbols of gensym of an expansion take nothing of the names of the body that are bound around the call", () => {
    const { interpreter } = standalone();
    // a macro call runs its macro again at each execution: ONE call site of incf, executed twice, takes four
    // symbols of gensym, so the next symbol is the sixth (a kept expansion would take two)
    expect(value(standalone().interpreter, R`(list (symbol-name (gensym)) (progn (defvar zz437-count 0) (defun zz437-tick () (incf zz437-count)) (zz437-tick) (zz437-tick) nil) (symbol-name (gensym)))`)).toEqual(["#:G1", null, "#:G6"]);
    // the names of the variables of the macros themselves, bound in the body around a call: nothing is captured
    for (const [expression, expected] of [
      [R`(let ((item 3) (place (list 4))) (list (push item place) place))`, [[3, 4], [3, 4]]],
      [R`(let ((value '(1 2)) (rest 9)) (list (pop value) value rest))`, [1, [2], 9]],
      [R`(let ((old 1) (delta 2) (c 10)) (list (incf c delta) c old delta))`, [12, 12, 1, 2]],
      [R`(let ((limit 5) (i 100)) (list (dotimes (i 2) 'x) i limit))`, [null, 100, 5]],
      [R`(let ((body 1) (made 2) (given 3) (bindings 4) (clauses 5) (each 6) (chosen 7) (expression 8) (test 9) (spec 10)) (list (case 2 ((1 2) 'a)) (dotimes (i 1) 'x) (labels ((f () 1)) (f))))`, ["a", null, 1]],
      [R`(let ((function 1) (initial 2) (so-far 3) (rest '(4))) (list (reduce '+ 0 '(1 2)) function initial so-far rest))`, [3, 1, 2, 3, [4]]],
    ] as Row[]) {
      expect({ expression, value: value(interpreter, expression) }).toEqual({ expression, value: expected });
    }
    // a call in a function is expanded again at each call: the function keeps its meaning
    interpreter.execute(R`(defun zz437-collect (n) (let ((s nil)) (dotimes (i n) (push i s)) s))`);
    interpreter.execute(R`(defvar zz437-counter 0)`);
    interpreter.execute(R`(defun zz437-bump () (incf zz437-counter))`);
    expect(value(interpreter, R`(list (zz437-collect 3) (zz437-collect 2) (zz437-bump) (zz437-bump) (zz437-bump) zz437-counter)`)).toEqual([[2, 1, 0], [1, 0], 1, 2, 3, 3]);
  });

  test("S-21 the reach: funcall and apply take reduce; a module calls the twelve unqualified; the top level calls them", () => {
    const { interpreter } = standalone();
    expect(value(interpreter, R`(list (funcall 'reduce '+ 0 '(1 2)) (apply 'reduce (list '+ 0 '(1 2))) (mapcar (lambda (each) (reduce '+ 0 each)) '((1 2) (3))))`)).toEqual([3, 3, [3, 3]]);
    // the top level: one expression that calls each of the twelve by its bare name
    expect(value(interpreter, R`(list (reduce '+ 0 '(1 2)) (let ((s nil)) (push 1 s) (push 2 s) (pop s) s) (let ((c 1)) (incf c) (decf c) c) (case 1 ((1) 'one)) (ecase 2 (2 'two)) (dotimes (i 3 'done)) (labels ((f (x) (* x 2))) (f 3)) (flet ((g (x) (+ x 1))) (g 1)) (prog1 'first 'second) (prog2 'first 'second 'third))`)).toEqual([3, [1], 1, "one", "two", "done", 6, 2, "first", "second"]);
    // a module: defined in the interpreter, each name called without require-module and without a qualified name
    expect(value(interpreter, IN_A_MODULE)).toEqual([6, [1], 6, "three", "six", 3, true, 12, 7, 10, 10]);
  });
});

  test("S-21 a definition of the user in the global scope hides a name of the library in that interpreter, and in no other", () => {
    for (const name of TWELVE) {
      const { interpreter } = standalone();
      interpreter.execute(`(defvar ${name} 7)`);
      expect({ name, value: value(interpreter, name) }).toEqual({ name, value: 7 });
      // the name is a number now: a call of it is refused, and a fresh interpreter has the name of the library
      expect({ name, error: errorOf(interpreter, `(${name})`) }).toEqual({ name, error: "Cannot call non-function: number" });
      // in a fresh interpreter the same NAME is the one of the library: bound, and not the number of the other interpreter
      expect({ name, other: value(standalone().interpreter, `(list (boundp '${name}) (eq ${name} 7))`) }).toEqual({ name, other: [true, false] });
    }
  });

describe("SPEC-437 S-22 to S-25: where the names live, the entry point, the asynchronous path, the docstrings", () => {
  test("S-22 the twelve names are bound in the environment of the builtins and in no other: the eleven macros are macro values with their docstring, reduce is a function; none is a special form, and the loading adds no name to the global environment (the parameters are the next test)", () => {
    const bare = new TLispInterpreterImpl();
    for (const name of TWELVE) expect({ name, before: bare.builtinsEnv.bindings.has(name) }).toEqual({ name, before: false });
    const globalBefore = Array.from(bare.globalEnv.bindings.keys()).sort();
    loadTlispLibrary(bare);
    const { interpreter } = standalone();
    for (const [of, env] of [["a bare interpreter with the library loaded", bare.builtinsEnv], ["the standalone", interpreter.builtinsEnv]] as const) {
      for (const name of TWELVE) {
        const bound = env.bindings.get(name);
        expect({ of, name, type: bound?.type, docstring: typeof (bound as { docstring?: unknown } | undefined)?.docstring === "string" && (bound as unknown as { docstring: string }).docstring.length > 0 }).toEqual({ of, name, type: name === "reduce" ? "function" : "macro", docstring: true });
      }
    }
    expect({ globalAdded: Array.from(bare.globalEnv.bindings.keys()).filter((name) => !globalBefore.includes(name)) }).toEqual({ globalAdded: [] });
    const { interpreter: fresh } = standalone();
    for (const name of TWELVE) expect({ name, inGlobal: fresh.globalEnv.bindings.has(name), special: Object.hasOwn(SPECIAL_FORMS, name) }).toEqual({ name, inGlobal: false, special: false });
    const { interpreter: one } = standalone();
    expect((one.builtinsEnv.bindings.get("reduce") as { parameters?: string[] }).parameters).toEqual(["function", "initial", "list"]);
    expect(Array.from(one.builtinsEnv.bindings.keys()).filter((name) => TWELVE.includes(name)).sort()).toEqual(TWELVE);
  });

  test("S-22 the parameters of each macro as it was written", () => {
    const { interpreter } = standalone();
    const expected: Record<string, string[]> = { push: ["item", "place"], pop: ["place"], incf: ["&rest", "args"], decf: ["&rest", "args"], case: ["&rest", "args"], ecase: ["&rest", "args"], dotimes: ["&rest", "args"], labels: ["&rest", "args"], flet: ["&rest", "args"], prog1: ["&rest", "args"], prog2: ["&rest", "args"] };
    for (const [name, parameters] of Object.entries(expected)) {
      const macro = interpreter.builtinsEnv.bindings.get(name) as { name?: string; parameters?: string[] };
      expect({ name, of: macro.name, parameters: macro.parameters }).toEqual({ name, of: name, parameters });
    }
  });

  test("S-23 the entry point: a script without require-module uses the twelve, and -e has reduce", () => {
    writeFileSync(join(privateTmp, "script-437.tlisp"), [
      ";; the twelve idioms, with no require-module",
      R`(defun sum (numbers) (reduce (lambda (a b) (+ a b)) 0 numbers))`,
      R`(defvar seen nil)`,
      R`(dotimes (i 3) (push i seen))`,
      R`(let ((n 0) (last nil))`,
      R`  (incf n) (decf n 2)`,
      R`  (setq last (case n ((-1) 'minus-one) (t 'other)))`,
      R`  (princ (list (sum '(1 2 3)) seen n last`,
      R`               (ecase n (-1 'm1) (0 'zero))`,
      R`               (labels ((twice (x) (* x 2))) (twice n))`,
      R`               (flet ((neg (x) (- x))) (neg n))`,
      R`               (prog1 (pop seen) (pop seen))`,
      R`               (prog2 (pop seen) 'second seen))))`,
      "",
    ].join("\n"));
    const script = cli([join(privateTmp, "script-437.tlisp")]);
    expect({ code: script.code, err: script.err, out: script.out }).toEqual({ code: 0, err: "", out: '(6 (2 1 0) -1 minus-one m1 -2 1 2 second)' });
    const direct = cli(["-e", R`(princ (reduce '+ 0 (mapcar (lambda (x) (* x 2)) '(1 2 3))))`]);

    expect({ code: direct.code, err: direct.err, out: direct.out }).toEqual({ code: 0, err: "", out: "12nil\n" });
  }, 30000);

  test("S-24 the asynchronous path of the evaluator: the twelve answer what the synchronous path answers, for a value and for an error (one error of each)", async () => {
    const plainOf = (v: TLispValue): unknown => {
      if (v.type === "list") return (v.value as TLispValue[]).map(plainOf);
      if (v.type === "nil") return null;
      if (v.type === "boolean") return v.value as boolean;
      return "value" in v ? v.value : v;
    };
    const text = (result: Either<unknown, TLispValue>): string => {
      if (Either.isRight(result)) return JSON.stringify(plainOf(result.right));
      const e = result.left as { message: string; diagnostic?: { primarySpan?: { start: { line: number; column: number } } } };
      return `ERROR ${e.message} at ${e.diagnostic?.primarySpan ? `${e.diagnostic.primarySpan.start.line}:${e.diagnostic.primarySpan.start.column}` : "no place"}`;
    };
    // the expected answer is written beside each expression: both paths are read against it, never one
    // against the other (two paths that fail the same way would pass a comparison of the two)
    const both = async (expression: string, expected: string): Promise<void> => {
      const async = text(await standalone().interpreter.executeAsync(expression));
      const sync = text(standalone().interpreter.execute(expression));
      expect({ expression, async, sync, expected }).toEqual({ expression, async: expected, sync: expected, expected });
    };
    await both(R`(reduce '+ 0 '(1 2 3))`, "6");
    await both(R`(let ((s nil)) (push 1 s) (list (push 2 s) (pop s) (pop s) s))`, JSON.stringify([[2, 1], 2, 1, []]));
    await both(R`(let ((c 0)) (list (incf c 2) (decf c) c))`, JSON.stringify([2, 1, 1]));
    await both(R`(case 3 ((1 2) 'a) (3 'b) (t 'c))`, '"b"');
    await both(R`(ecase 9 (1 'a) (2 'b))`, "ERROR ecase: 9 fell through the ecase expression: wanted one of (1 2) at no place");
    await both(R`(let ((n 0)) (dotimes (i 4 'done) (setq n (+ n i))) (list n (dotimes (i 0 i))))`, JSON.stringify([6, 0]));
    await both(R`(labels ((e-p (n) (if (= n 0) t (o-p (- n 1)))) (o-p (n) (if (= n 0) nil (e-p (- n 1))))) (flet ((f (x) (* x 3))) (list (e-p 6) (f 4))))`, JSON.stringify([true, 12]));
    await both(R`(let ((k 0)) (list (prog1 (incf k) (incf k)) (prog2 (incf k) (incf k) 'x) k))`, JSON.stringify([1, 4, 4]));
    await both(IN_A_MODULE, JSON.stringify([6, [1], 6, "three", "six", 3, true, 12, 7, 10, 10]));
    await both(R`(reduce '+ 0 nil)`, 'ERROR "reduce requires a function, an initial value and a list" at no place');
    await both(R`(push 1 nil)`, 'ERROR "push requires the name of a variable as its place" at no place');
    await both(R`(eval '(dotimes (i)))`, 'ERROR "dotimes takes the list (VAR COUNT [RESULT]) and a body" at no place');
    await both(R`(eval '(decf))`, 'ERROR "decf takes a variable and at most one delta" at no place');
    await both(R`(pop nil)`, 'ERROR "pop requires the name of a variable as its place" at no place');
    await both(R`(eval '(case))`, 'ERROR "case takes a key and its clauses" at no place');
    await both(R`(eval '(labels))`, 'ERROR "labels takes a list of bindings and a body" at no place');
    await both(R`(eval '(flet))`, 'ERROR "flet takes a list of bindings and a body" at no place');
    await both(R`(eval '(prog1))`, 'ERROR "prog1 takes at least one expression" at no place');
    await both(R`(eval '(prog2 7))`, 'ERROR "prog2 takes at least two expressions" at no place');
    await both(R`(eval '(incf))`, 'ERROR "incf takes a variable and at most one delta" at no place');
    await both(R`(zz437-unbound-async)`, "ERROR Undefined symbol: zz437-unbound-async at 0:1"); // an evaluation that fails still makes its own error, with its place
  });

  test("S-25 (doc 'reduce) gives the signature and the docstring of reduce; each macro keeps a docstring with the sentences named for it; no docstring holds one of six words of recorded pages (form, forms, window, describe, terminal, defun)", () => {
    const { interpreter } = standalone();
    const doc = String(value(interpreter, "(doc 'reduce)"));
    expect(doc.split("\n")[0]).toBe("reduce (function initial list)");
    expect(doc.endsWith(String((interpreter.builtinsEnv.bindings.get("reduce") as unknown as { docstring: string }).docstring))).toBe(true);
    const sentences: Record<string, string[]> = {
      reduce: ["Give INITIAL folded by FUNCTION over LIST, from the left", "With no element in LIST the answer is INITIAL", "FUNCTION is called as funcall calls it, and is not called when LIST holds no element", "LIST must be a list: nil is not one", "makes the error of the call that reaches it"],
      push: ["Put ITEM at the head of the variable PLACE and give the new list", "ITEM is evaluated once, before PLACE is read", "A variable that holds nil takes its first value: after (push 1 s) and (push 2 s), a s that held nil holds (2 1)", "PLACE must be the name of a bound variable"],
      pop: ["Give the first element of the variable PLACE and make PLACE the rest of its list", "PLACE is read once", "gives nil and keeps its value"],
      incf: ["Add to the variable PLACE the number DELTA, 1 when DELTA is not written, and give the new value", "DELTA is evaluated before PLACE is read"],
      decf: ["Take from the variable PLACE the number DELTA, 1 when DELTA is not written, and give the new value", "DELTA is evaluated before PLACE is read", "makes the error of -"],
      case: ["the first clause of CLAUSES whose keys hold KEY gives; nil when no clause holds KEY", "KEY, evaluated once", "or one value alone, none of them evaluated", "holds every key, and is chosen when no clause before it does", "a clause whose keys are the empty list, are never chosen", "a clause with no BODY gives nil"],
      ecase: ["as case does, and make an error when no clause holds KEY", "A clause whose first element is t or otherwise is refused", "The error names KEY and the keys of the clauses"],
      dotimes: ["Evaluate BODY with VAR bound to 0, 1, and so on while VAR is less than COUNT, then give RESULT, or nil when RESULT is not written", "(VAR COUNT [RESULT])", "COUNT is evaluated once, before the first turn", "RESULT is evaluated with VAR bound to the value it has when the loop ends", "With a COUNT of zero or less, BODY is not evaluated", "BODY sees VAR and can change it"],
      labels: ["with each NAME of BINDINGS bound to a function", "Each function sees every NAME of the list", "the NAMEs are bound in BODY and in these functions only", "PARAMETERS are what a lambda takes", "A NAME written twice keeps its last function", "A BODY of no expression gives nil"],
      flet: ["Each function is made before the NAMEs are bound, so it does not see the other NAMEs of the list", "a NAME called inside one of them is the one outside this flet", "PARAMETERS are what a lambda takes", "A NAME written twice keeps its last function"],
      prog1: ["Evaluate EXPRESSION and every expression after it, in their order, and give the value of EXPRESSION", "It takes at least one expression"],
      prog2: ["give the value of the second", "It takes at least two expressions"],
    };
    for (const [name, wanted] of Object.entries(sentences)) {
      const docstring = (interpreter.builtinsEnv.bindings.get(name) as unknown as { docstring: string }).docstring;
      // the witness of the row: on the code of main the name is bound to nothing
      expect({ name, docstring: typeof docstring === "string" && docstring.length > 0 }).toEqual({ name, docstring: true });
      const flat = docstring.replace(/\s+/g, " "); // a sentence may be cut by the end of a line of the source
      for (const sentence of wanted) expect({ name, has: flat.includes(sentence), sentence }).toEqual({ name, has: true, sentence });
      expect({ name, last: docstring.trimEnd().endsWith("."), words: docstring.match(/\b(form|forms|window|describe|terminal|defun)\b/gi) }).toEqual({ name, last: true, words: null });
    }
  });
});

describe("SPEC-437 S-26: the editor", () => {
  let fixture: EditorFixture | undefined;
  const open = async (): Promise<EditorFixture> => {
    fixture = await createEditorFixture({ initialContent: "one\ntwo\nthree\n", bufferName: "a.txt" });
    return fixture;
  };
  const plain = (v: unknown): unknown => {
    if (v === null || v === undefined || typeof v !== "object") return v;
    const x = v as { type?: string; value?: unknown; _tag?: string; right?: unknown; left?: unknown };
    if (x._tag === "Left") return `ERROR ${String((x.left as { message?: string })?.message)}`;
    if (x._tag === "Right") return plain(x.right);
    if (x.type === "list" && Array.isArray(x.value)) return x.value.map(plain);
    if (x.type === "hashmap" && x.value instanceof Map) return Object.fromEntries([...x.value.entries()].map(([k, v]) => [k, plain(v)]));
    if (x.type === "nil") return null;
    if ("value" in x) return x.value;
    return v;
  };
  const ev = (ed: EditorFixture["editor"], form: string): unknown => plain(ed.getInterpreter().execute(form));

  test("S-26 the editor has the twelve: a module of the editor calls them unqualified, and the pages of the editor show each macro with its docstring and reduce with its own", async () => {
    const { editor } = await open();
    try {
      expect(ev(editor, IN_A_MODULE)).toEqual([6, [1], 6, "three", "six", 3, true, 12, 7, 10, 10]);
      editor.getInterpreter().execute(R`(progn (require-module "editor/commands/describe") t)`);
      for (const name of MACROS) {
        const data = ev(editor, `(describe-form-data "${name}")`);
        const docstring = (editor.getInterpreter().builtinsEnv.bindings.get(name) as unknown as { docstring: string }).docstring;
        expect({ name, kind: (data as { kind?: string })?.kind, text: (data as { text?: string })?.text === docstring.trimEnd() }).toEqual({ name, kind: "macro", text: true });
      }
      const reduce = ev(editor, `(hashmap-get (describe-function-data "reduce") "docstring")`);
      const reduceDocstring = (editor.getInterpreter().builtinsEnv.bindings.get("reduce") as unknown as { docstring: string }).docstring;
      expect({ whole: String(reduce).trimEnd() === reduceDocstring.trimEnd() }).toEqual({ whole: true });
    } finally { fixture?.dispose(); fixture = undefined; }
  });

  test("S-26 no docstring of the twelve holds one of six words of recorded pages of apropos; and the pages of `form` and of `terminal` have no row of reduce, the one callable of the twelve", async () => {
    const { editor } = await open();
    try {
      editor.getInterpreter().execute('(progn (require-module "editor/commands/describe") t)');
      // the docstring of each of the twelve as the editor holds it: none holds one of the six words
      for (const name of TWELVE) {
        const docstring = (editor.getInterpreter().builtinsEnv.bindings.get(name) as unknown as { docstring: string }).docstring;
        expect({ name, words: docstring.match(/\b(form|forms|window|describe|terminal|defun)\b/gi) }).toEqual({ name, words: null });
      }
      for (const word of ["form", "terminal"]) {
        const rows = String(ev(editor, `(editor/commands/describe/apropos-documentation-run "${word}")`)).split("\n");
        expect({ word, rowsOfReduce: (rows ?? []).filter((line) => /^reduce\b|\[reduce\]/.test(line)) }).toEqual({ word, rowsOfReduce: [] });
      }
    } finally { fixture?.dispose(); fixture = undefined; }
  });
});

describe("SPEC-437 S-27 to S-29: the manual, the build and the records of SPEC-054", () => {
  test("S-27 the manual has a section Idioms with the twelve entries, tlisp.info has them, and the section holds no line with the word defun", () => {
    const manual = readFileSync(join(ROOT, "docs/tmax/tlisp.texinfo"), "utf8");
    const at = manual.indexOf("@section Idioms");
    expect(at).toBeGreaterThan(0);
    const section = manual.slice(at, manual.indexOf("\n@node Macro System", at));
    const texinfo = ["@deffn Function reduce function initial list","@deffn Macro push item place","@deffn Macro pop place","@deffn Macro incf place @r{[}delta@r{]}","@deffn Macro decf place @r{[}delta@r{]}","@deffn Macro case key clause...","@deffn Macro ecase key clause...","@deffn Macro dotimes (var count @r{[}result@r{]}) body...","@deffn Macro labels ((name params body)...) body...","@deffn Macro flet ((name params body)...) body...","@deffn Macro prog1 expression...","@deffn Macro prog2 first second expression..."];
    const info = readFileSync(join(ROOT, "docs/tmax/tlisp.info"), "utf8");
    const from = info.indexOf("Node: Standard Library,");
    const to = info.indexOf("Node: Macro System,", from);
    expect(from).toBeGreaterThan(0);
    expect(to).toBeGreaterThan(from);
    const between = info.slice(from, to);
    const infoEntries = ["-- Function: reduce function initial list","-- Macro: push item place","-- Macro: pop place","-- Macro: incf place [delta]","-- Macro: decf place [delta]","-- Macro: case key clause...","-- Macro: ecase key clause...","-- Macro: dotimes (var count [result]) body...","-- Macro: labels ((name params body)...) body...","-- Macro: flet ((name params body)...) body...","-- Macro: prog1 expression...","-- Macro: prog2 first second expression..."];
    for (const [i, entry] of texinfo.entries()) {
      expect({ entry, texinfo: section.split(entry).length - 1, info: between.split(infoEntries[i]!).length - 1 }).toEqual({ entry, texinfo: 1, info: 1 });
    }
    expect(section).not.toContain("defun");
    // the sentences of the section on what Common Lisp does and on what is not decided (measured on sbcl 2.5.2)
    for (const sentence of [
      /Its @code\{reduce\} takes the list second and the initial value after\s+@code\{:initial-value\}/,
      /@code\{\(case 1 \(1\.0 'float\)\)\} gives\s+@code\{nil\}; here the comparison is @code\{equal\}/,
      /Its\s+@code\{dotimes\} takes an integer only and signals a type error for\s+@code\{2\.5\}/,
      /A source of this\s+dialect reads @code\{\(cons 1 nil\)\} as an error/,
      /whether @code\{\(cons 1 nil\)\} makes a\s+list, which is not built\./,
      /Stated by the issue that built the twelve and still for the user to\s+decide/,
      /Chosen by the\s+row and not decided/,
      /The place of @code\{push\}, @code\{pop\}, @code\{incf\} and @code\{decf\} is a\s+variable alone/,
      /[Ii]ts\s+@code\{ecase\} reads a clause of\s+@code\{t\} as the key @code\{t\}/,
      /The expansions call @code\{null\}, @code\{cons\}, @code\{list\},\s+@code\{equal\}, @code\{<\}, @code\{\+\} and @code\{-\} by name/,
      /@r\{gives 2, and c is 3\}/, // the example of prog2
      /A\s+name written twice keeps its last function/,
      /The body sees @var\{var\} and can change\s+it:/,
      /@var\{function\} is not\s+called when @var\{list\} holds no element/,
      /an empty clause adds no key/,
      /first\.  It takes at least one expression/,
      /second\.  It takes at least two expressions/,
      /folded by @var\{function\} over @var\{list\}, from the\s+left\./,
      /the loop runs while the variable is less than the\s+count\./,
      /[Ii]ts\s+@code\{ecase\} reads a clause of\s+@code\{t\} as the key @code\{t\}/,
      /The expansions call @code\{null\}, @code\{cons\}, @code\{list\},\s+@code\{equal\}, @code\{<\}, @code\{\+\} and @code\{-\} by name/,
    ]) expect({ sentence: String(sentence), found: sentence.test(section) }).toEqual({ sentence: String(sentence), found: true });
  });

  test("S-29 SPEC-054: the boxes of steps 4, 5, 7, 8, 9 and 11 are ticked and each step has under it the line that says where the form is built; the other six steps have no box ticked and no note of this row", () => {
    const spec = readFileSync(join(ROOT, "docs/specs/SPEC-054-tlisp-common-lisp-parity-phases-1-2.md"), "utf8");
    // each step: from its title to the title of the next one
    const steps = [...spec.matchAll(/^### Step (\d+) —[^\n]*\n([\s\S]*?)(?=^### Step |^## |^### Phase |$(?![\r\n]))/gm)];
    const of = (n: string): string => steps.find((m) => m[1] === n)?.[2] ?? "";
    for (const n of ["4", "5", "7", "8", "9", "11"]) {
      const section = of(n);
      const boxes = section.split("\n").filter((line) => /^- \[[ x]\]/.test(line));
      const notes = section.split("\n").filter((line) => line.startsWith("> Built by #437 (SPEC-437)"));
      expect({ step: n, boxes: boxes.length, unticked: boxes.filter((line) => line.startsWith("- [ ]")).length, notes: notes.length, inTlisp: notes.every((line) => line.includes("box by box") && /Box(es)? \d/.test(line) && line.includes("src/tlisp/library.ts") && line.includes("test/unit/idioms-437.test.ts")) }).toEqual({ step: n, boxes: boxes.length, unticked: 0, notes: 1, inTlisp: true });
      expect(boxes.length).toBeGreaterThanOrEqual(2);
    }
    // the steps of the forms that another row builds or that nothing built: no box was ticked by this row
    for (const n of ["1", "2", "3", "6", "10", "12"]) {
      const section = of(n);
      expect({ step: n, notes: section.split("\n").filter((line) => line.includes("#437")).length, ticked: section.split("\n").filter((line) => line.startsWith("- [x]")).length }).toEqual({ step: n, notes: 0, ticked: 0 });
    }
    // the boxes and the bullets that said another place or another form than what was built say what was built,
    // between brackets with the name of the row: each of these nine lines holds SPEC-437
    for (const prefix of ["- [x] In `src/tlisp/library.ts`", "- [x] Validation: exactly 3 args,", "- [x] Tests: `(reduce (lambda (a b) (+ a b)) 0 '(1 2 3))` → `6`", "  - `(push x place)`", "  - `(pop place)`", "- [x] Register in `builtinsEnv` [SPEC-437:", "- [x] Implement as a macro that expands to a `cond` chain", "- [x] Register in `builtinsEnv`. `(dotimes", "- [x] RFC-016 allows either an evaluator special form or a macro."]) {
      const line = spec.split("\n").filter((each) => each.startsWith(prefix));
      expect({ prefix, lines: line.length, named: line.every((each) => each.includes("SPEC-437")) }).toEqual({ prefix, lines: 1, named: true });
    }
    // the whole file: sixteen boxes are ticked (main had none), the sixteen of the six steps
    expect(spec.split("\n").filter((line) => line.startsWith("- [x]")).length).toBe(16);
    expect(steps.map((m) => m[1])).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"]);
  });

  test("S-28 the script build:tlisp names no asset, the library is a text of TypeScript that defines the twelve and no other name of them; the only file of src the change touches is the library", () => {
    const scripts = (JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { scripts: Record<string, string> }).scripts;
    expect(scripts["build:tlisp"]).not.toContain("--asset");
    expect(TLISP_LIBRARY_SOURCE).toContain("(defun reduce (function initial list)");
    expect(TLISP_LIBRARY_SOURCE).toContain("(defmacro push (item place)");
    expect(TLISP_LIBRARY_SOURCE).not.toContain("defmodule");
    for (const name of MACROS) expect({ name, defined: TLISP_LIBRARY_SOURCE.split(`(defmacro ${name} (`).length - 1 }).toEqual({ name, defined: 1 });
    expect(TLISP_LIBRARY_SOURCE.split("(defun reduce (function initial list)").length - 1).toBe(1);
    // the only file of src the change touches, read from git (the base is the head of main when the issue began)
    const files = Bun.spawnSync(["/usr/local/bin/git", "-C", ROOT, "diff", "--name-only", "d8bdf552...HEAD", "--", "src"], { stdout: "pipe", stderr: "pipe" });
    const names = new TextDecoder().decode(files.stdout).split("\n").filter(Boolean);
    const baseThere = new TextDecoder().decode(Bun.spawnSync(["/usr/local/bin/git", "-C", ROOT, "cat-file", "-t", "d8bdf552"], { stdout: "pipe" }).stdout).trim() === "commit";
    expect({ baseThere, names }).toEqual({ baseThere: true, names: ["src/tlisp/library.ts"] });
  });
});
