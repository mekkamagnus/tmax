/**
 * @file list-library-438.test.ts
 * @description SPEC-438: the list library written in T-Lisp: `assoc`, `memq`, `remove`, `position`, `count`
 * and `copy-list`, six functions of the library file of SPEC-434 (`src/tlisp/library.ts`), so both profiles
 * have them: a module, the global scope and a script reach them without `require-module`. `member` is not
 * of this row: it exists on main, and `memq` gives what it gives. The rows read an interpreter of the
 * standalone profile in process; S-14 runs the real entry point (src/tlisp/cli.ts) in a child process, with
 * a private TMPDIR, a private HOME and a private socket; S-17 reads an Editor. The list of the callables of
 * the editor is `test/unit/command-docstrings-429.test.ts` (S-3, S-4), and the names the library binds are
 * `test/unit/tlisp-library-434.test.ts` (S-16a).
 *
 * WHERE EACH EXPECTED ANSWER COMES FROM (an answer is never read from the code alone: the code can be
 * wrong the same way twice). Three oracles, and the run of the code on this branch only confirmed:
 * - THE RULE: the body of #438 and the section 3 of the spec: the signature of each of the six, `eq` for
 *   `memq`, `equal` for `assoc` and `remove` (and for `position` and `count`, Open 6), the errors of 3.9.
 *   S-1 to S-12 take their ordinary rows from it.
 * - COMMON LISP, measured on sbcl 2.5.2 (GRADE/438/measure-1-sbcl.log, GRADE/438/measure-2-sbcl.log):
 *   the first entry that holds the key, the tail of the list from the match, every occurrence removed
 *   and the list unchanged, the place of the first match, the number of the matches, a new list whose
 *   elements are those of the old one.
 *   Common Lisp has no `memq`; `member` stands for it there. Where T-Lisp differs from there, the row
 *   names the item of Open of the spec: Open 2 (`assoc` and `remove` compare a string or a list with
 *   `equal`), Open 4 (`nil` is not a list), Open 5 (an entry is the element, and an empty element is
 *   passed over), Open 6 (`position` and `count` compare with `equal`), Open 7 (the copy of an empty
 *   list is a new empty list).
 * - THE DIALECT AS MEASURED on main (GRADE/438/facts.log), on the prototype (GRADE/438/proto-run.log) and for
 *   functions under `equal` (GRADE/438/functions-equal.log, GRADE/438/functions-equal2.log) and `member`
 *   against `eq` (GRADE/438/member-eq.log: the symbols; GRADE/438/member-eq2.log: the functions):
 *   what `eq` and `equal` answer, the messages of the errors of `member` (`member second argument must
 *   be a list`), the arity error of a function of T-Lisp (`lambda expects 2-2 arguments, got 1`), the
 *   message of a variable that hides a function (`Cannot call non-function: number`).
 * The numbers of the files, the names and the counts (S-13 to S-19) are read from the tree. The first
 * runs of this file are under GRADE/438/ (green-*.log); where a row was corrected after a run, the row
 * says why.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Either } from "../../src/utils/task-either.ts";
import { TLispInterpreterImpl } from "../../src/tlisp/interpreter.ts";
import { loadTlispLibrary, TLISP_LIBRARY_SOURCE } from "../../src/tlisp/library.ts";
import { createStandaloneInterpreter } from "../../src/tlisp/profiles/standalone.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { createList, createNumber } from "../../src/tlisp/values.ts"; // S-21 binds two lists of 1000 elements
import { createEditorFixture, type EditorFixture } from "../helpers/editor-fixture.ts";

const ROOT = join(import.meta.dir, "../..");
const R = String.raw;
const SIX = ["assoc", "copy-list", "count", "memq", "position", "remove"];
/** The sentences on `equal` that the docstring of assoc, remove, position and count holds; NAME is the name of the item there. */
const ON_EQUAL = (name: string): string[] => [`${name} is compared with equal, which answers t when it writes ${name} and the element alike`, "a list is equal to a list that holds the same values at every depth, 1 to 1.0, a string or a symbol to the one written the same, and nil is not equal to the empty list", "Two lists are equal too when a string of one reads as two elements of the other"];
/** The sentence on functions that the docstring of assoc, remove, position and count holds. */
const ON_FUNCTIONS = "Any two functions written in T-Lisp are equal to equal, whatever their text";
/** The sentence on hashmaps that the docstring of assoc, remove, position and count holds. */
const ON_HASHMAPS = "Two hashmaps are equal when they hold the same entries in the same order";
/** The sentence on the number of arguments that the docstring of assoc, remove, position and count holds. */
const TWO = "It takes two arguments exactly";
const NOT_A_LIST = (name: string): string => `"${name} requires an item and a list"`;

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

let privateTmp: string;
let privateHome: string;

beforeAll(() => {
  privateTmp = mkdtempSync(join(tmpdir(), "claude-438-tmp-"));
  privateHome = mkdtempSync(join(tmpdir(), "claude-438-home-"));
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

/** The six used in one function of a module, unqualified; the answer has one value for each name. */
const IN_A_MODULE = R`(defmodule zz438-lists (export run)
  (defun run ()
    (list (assoc 2 '((1 one) (2 two) (3 three)))
          (memq 2 '(1 2 3))
          (remove 2 '(1 2 3 2))
          (position 3 '(1 2 3))
          (count 'a '(a b a))
          (copy-list '(1 2)))))
(progn (zz438-lists/run))`;
const ANSWER_OF_THE_MODULE = [[2, "two"], [2, 3], [1, 3], 2, 2, [1, 2]];

describe("SPEC-438 S-1, S-2: assoc", () => {
  rows("S-1 assoc gives the first element of ALIST whose first element is equal to KEY, as it is, or nil when there is none: a key that is a number, a string, a symbol, nil or a list (a list of lists); an entry of one element; the elements after the entry are not read", [
    [R`(assoc 2 '((1 a) (2 b) (2 c)))`, [2, "b"]], // sbcl gives (2 B): the first
    [R`(assoc 9 '((1 a) (2 b)))`, null], // sbcl gives NIL
    [R`(assoc 1 '((1 a) (1 b)))`, [1, "a"]],
    [R`(assoc 1 '((1)))`, [1]], // the entry alone: the list (1)
    [R`(assoc "b" '(("a" 1) ("b" 2)))`, ["b", 2]], // Open 2: sbcl gives NIL (a string is not eql to a string)
    [R`(assoc "ab" '(("a b" 1) ("ab" 2)))`, ["ab", 2]], // two strings that print alike are two keys
    [R`(assoc 'k '((k 1) (j 2)))`, ["k", 1]],
    [R`(assoc 2.0 '((1 a) (2 b)))`, [2, "b"]], // Open 2: 2.0 is equal to 2
    [R`(assoc '(1) '(((1)) x))`, [[1]]], // a list of lists; Open 2: sbcl signals a type error on x
    [R`(assoc '(1 (2)) '(((9)) ((1 (2)) found) x))`, [[1, [2]], "found"]], // the same values at every depth
    [R`(assoc '(1) '((1) ((1)) x))`, [[1]]], // the entry is ((1)): its first element is the key (1)
    [R`(assoc nil '((a 1) (nil 2)))`, [null, 2]],
    [R`(assoc nil '(nil (nil 1)))`, [null, 1]], // Open 5: nil is passed over; sbcl gives (NIL 1) too
    [R`(assoc nil '(() (nil 1)))`, [null, 1]], // an element that is the empty list is passed over too
    [R`(assoc 1 '((1 b) a))`, [1, "b"]], // the element after the entry is not read
    [R`(let ((entry (list 2 'b))) (eq (assoc 2 (list entry)) entry))`, true], // the entry itself, not a copy
    [R`(assoc 2 (list))`, null],
    [R`(assoc (+ 1 1) (list (list 1 'one) (list 2 'two)))`, [2, "two"]], // the key and the list are evaluated
    [R`(let ((calls 0)) (list (assoc (setq calls (+ calls 1)) '((0 once) (1 twice))) calls))`, [[1, "twice"], 1]], // KEY is evaluated once
    [R`(let ((key 'k) (alist (list (list 'k 1)))) (assoc key alist))`, ["k", 1]], // the arguments may be named as the parameters
    [R`(let ((entry 'mine) (found 'mine2) (index 'i) (size 's) (each 'e)) (list (assoc 2 '((1 a) (2 b))) entry found index size each))`, [[2, "b"], "mine", "mine2", "i", "s", "e"]], // what assoc binds is bound in assoc only
  ]);

  errors("S-2 the errors of assoc: a list that is not a list (nil is not one), an element that is not a list, and another number of arguments than two", [
    [R`(assoc 1 nil)`, '"assoc requires a key and a list"'], // Open 4: sbcl gives NIL
    [R`(assoc 1 5)`, '"assoc requires a key and a list"'],
    [R`(assoc 1 "abc")`, '"assoc requires a key and a list"'],
    [R`(assoc 1 '(a (1 b)))`, '"assoc requires each element of the list to be a list"'], // sbcl signals a type error too
    [R`(assoc 9 '(nil b))`, '"assoc requires each element of the list to be a list"'], // nil is passed over, b is not
    [R`(assoc 1 '("ab" (1 b)))`, '"assoc requires each element of the list to be a list"'],
    [R`(assoc 1)`, "lambda expects 2-2 arguments, got 1"],
    [R`(assoc 1 '((1 a)) 2)`, "lambda expects 2-2 arguments, got 3"],
  ]);
});

describe("SPEC-438 S-3, S-4: memq", () => {
  rows("S-3 memq gives a new list with the elements of LIST from the first that is X to the last, or nil when there is none; X is compared as the builtin member compares it: a number, a string, a symbol, a boolean or a keyword by its value, a list only by itself; the list it gives is a new one whose elements are those of LIST", [
    [R`(memq 2 '(1 2 3))`, [2, 3]], // member gives (2 3) on sbcl
    [R`(memq 1 '(1 2))`, [1, 2]],
    [R`(memq 3 '(1 2 3))`, [3]],
    [R`(memq 9 '(1 2))`, null],
    [R`(memq "a" '("a" "b"))`, ["a", "b"]], // eq reads a string by its value; sbcl gives NIL for member
    [R`(memq 'a '(a b))`, ["a", "b"]],
    [R`(memq nil '(1 nil 2))`, [null, 2]],
    [R`(memq 2.0 '(1 2))`, [2]], // 1 and 1.0 are one number to eq; sbcl gives NIL
    [R`(memq t '(nil t))`, [true]],
    [R`(memq :k '(:k))`, [":k"]],
    [R`(memq '(1) '((1) (2)))`, null], // a list of lists: a list is eq to itself only
    [R`(let ((e (list 1))) (memq e (list e)))`, [[1]]], // the very list
    [R`(memq (list) '((x) ()))`, null],
    [R`(let ((l (list 1 2))) (list (eq (memq 1 l) l) (eq (car (memq 1 l)) (car l))))`, [false, true]], // a new list; the elements are those of LIST
    [R`(memq 1 (list))`, null],
  ]);

  errors("S-4 the errors of memq: for a list that is not a list (nil is not one) the message is that of member; for another number of arguments than two each makes its own error", [
    [R`(memq 1 nil)`, "member second argument must be a list"], // Open 4: sbcl gives NIL for member
    [R`(memq 1 5)`, "member second argument must be a list"],
    [R`(memq "a" "abc")`, "member second argument must be a list"],
    [R`(memq 1)`, "lambda expects 2-2 arguments, got 1"],
    [R`(memq 1 '(1) 2)`, "lambda expects 2-2 arguments, got 3"],
    [R`(member 1 nil)`, "member second argument must be a list"], // member on main
    [R`(member 1)`, "member requires exactly 2 arguments: item, list"], // member on main
  ]);

  test("S-4 memq is member under another name: for each row the two give the same value", () => {
    // X, LIST and the answer of S-3
    const table: [string, string, unknown][] = [
      [R`2`, R`'(1 2 3)`, [2, 3]], [R`9`, R`'(1 2)`, null], [R`"a"`, R`'("a" "b")`, ["a", "b"]], [R`nil`, R`'(1 nil 2)`, [null, 2]],
      [R`2.0`, R`'(1 2)`, [2]], [R`'(1)`, R`'((1) (2))`, null], [R`1`, R`'(1 2 3 1)`, [1, 2, 3, 1]], [R`1`, R`(list)`, null],
    ];
    for (const [x, list, expected] of table) {
      const pair = `memq ${x} ${list} beside member ${x} ${list}`;
      const memq = value(standalone().interpreter, `(memq ${x} ${list})`);
      const member = value(standalone().interpreter, `(member ${x} ${list})`);
      // each is read against the answer of S-3, never one against the other alone (two that fail the same way would pass)
      expect({ expression: pair, memq, member, expected }).toEqual({ expression: pair, memq: expected, member: expected, expected });
    }
  });
});

describe("SPEC-438 S-5, S-6: remove", () => {
  rows("S-5 remove gives a new list with the elements of LIST that are not equal to X, in their order: every element equal to X is left out, the first and the last alike; LIST is not changed; a list of lists", [
    [R`(remove 2 '(1 2 3 2))`, [1, 3]], // sbcl gives (1 3)
    [R`(remove 9 '(1 2))`, [1, 2]],
    [R`(remove 2 '(1 2 3))`, [1, 3]],
    [R`(remove 1 '(1 2 1))`, [2]], // the first and the last
    [R`(remove 1 '(3 1 2 1 4))`, [3, 2, 4]], // the order is kept
    [R`(remove 1 '(1 1))`, []],
    [R`(remove "a" '("a" "b" "a"))`, ["b"]], // Open 2: sbcl gives ("a" "b" "a")
    [R`(remove "a b" '("a" "b" "a b"))`, ["a", "b"]], // two strings that print alike are two values
    [R`(remove 'a '(a b a c))`, ["b", "c"]],
    [R`(remove nil '(1 nil 2 nil))`, [1, 2]],
    [R`(remove 2.0 '(1 2 3))`, [1, 3]], // Open 2: 2.0 is equal to 2
    [R`(remove '(1) '((1) (2) (1)))`, [[2]]], // a list of lists; Open 2: sbcl gives ((1) (2) (1))
    [R`(remove '(9) '((1) (2)))`, [[1], [2]]],
    [R`(remove '(1 2) '((1) ((1 2)) (1 2.0)))`, [[1], [[1, 2]]]], // the same values at every depth
    [R`(remove (list) '(1 () 2 ()))`, [1, 2]], // two empty lists are equal
    [R`(let ((l (list 1 2 3))) (list (remove 2 l) l))`, [[1, 3], [1, 2, 3]]], // sbcl: the list is unchanged
    [R`(let ((e (list 9)) (l (list))) (setq l (list e 1 e)) (list (eq (car (remove 1 l)) e) (eq (car (cdr (remove 1 l))) e)))`, [true, true]], // the elements are those of LIST
    [R`(let ((l (list 1 2))) (eq l (remove 9 l)))`, false], // a new list, even when nothing is left out
    [R`(remove 1 (list))`, []],
  ]);

  errors("S-6 the errors of remove: a list that is not a list (nil is not one), and another number of arguments than two", [
    [R`(remove 1 nil)`, NOT_A_LIST("remove")], // Open 4: sbcl gives NIL
    [R`(remove 1 5)`, NOT_A_LIST("remove")],
    [R`(remove 1 "abc")`, NOT_A_LIST("remove")],
    [R`(remove 1)`, "lambda expects 2-2 arguments, got 1"],
    [R`(remove 1 '(1) 2)`, "lambda expects 2-2 arguments, got 3"],
  ]);
});

describe("SPEC-438 S-7, S-8: position", () => {
  rows("S-7 position gives the place of the first element of LIST that is equal to X, counting from 0, or nil when there is none; a list of lists", [
    [R`(position 2 '(1 2 3))`, 1], // sbcl gives 1
    [R`(position 2 '(2 1))`, 0], // the first element is at place 0
    [R`(position 3 '(1 2 3))`, 2],
    [R`(position 2 '(1 2 3 2))`, 1], // the first of two
    [R`(position 9 '(1 2))`, null],
    [R`(position "b" '("a" "b"))`, 1], // Open 6: sbcl gives NIL (its position compares with eql)
    [R`(position "a b" '("a" "b" "a b"))`, 2],
    [R`(position 'c '(a b c d))`, 2],
    [R`(position nil '(a nil b))`, 1], // sbcl gives 1
    [R`(position 2.0 '(1 2))`, 1], // Open 6: 2.0 is equal to 2
    [R`(position '(1) '((9) (1) (1)))`, 1], // a list of lists; Open 6: sbcl gives NIL
    [R`(position '(1) '((2) (3)))`, null],
    [R`(position 1 (list))`, null],
    [R`(null (position 1 '(1)))`, false], // place 0 is a value
    [R`(list (numberp (position 1 '(1))) (numberp (position 9 '(1))))`, [true, false]],
  ]);

  errors("S-8 the errors of position: a list that is not a list (nil is not one), and another number of arguments than two", [
    [R`(position 1 nil)`, NOT_A_LIST("position")], // Open 4: sbcl gives NIL
    [R`(position 1 5)`, NOT_A_LIST("position")],
    [R`(position 1 "abc")`, NOT_A_LIST("position")],
    [R`(position 1)`, "lambda expects 2-2 arguments, got 1"],
    [R`(position 1 '(1) 2)`, "lambda expects 2-2 arguments, got 3"],
  ]);
});

describe("SPEC-438 S-9, S-10: count", () => {
  rows("S-9 count gives the number of the elements of LIST that are equal to X, 0 when there is none; a list of lists", [
    [R`(count 2 '(1 2 3 2))`, 2], // sbcl gives 2
    [R`(count 9 '(1 2))`, 0],
    [R`(count 2 '(1 2 3))`, 1],
    [R`(count 1 '(1 1 1))`, 3],
    [R`(count "a" '("a" "b" "a"))`, 2], // Open 6: sbcl gives 0 (its count compares with eql)
    [R`(count "a b" '("a" "b" "a b"))`, 1],
    [R`(count 'a '(a b a c))`, 2],
    [R`(count nil '(nil 1 nil))`, 2], // sbcl gives 2
    [R`(count 2.0 '(1 2 2.0 3))`, 2], // Open 6: 2.0 is equal to 2
    [R`(count '(1) '((1) (2) (1)))`, 2], // a list of lists; Open 6: sbcl gives 0
    [R`(count '(1) '((2) (3)))`, 0],
    [R`(count 1 (list))`, 0],
    [R`(let ((l '(1 2 3 2 1))) (list (count 2 l) (length l) (length (remove 2 l))))`, [2, 5, 3]], // count and remove agree
  ]);

  errors("S-10 the errors of count: a list that is not a list (nil is not one), and another number of arguments than two", [
    [R`(count 1 nil)`, NOT_A_LIST("count")], // Open 4: sbcl gives 0
    [R`(count 1 5)`, NOT_A_LIST("count")],
    [R`(count 1 "abc")`, NOT_A_LIST("count")],
    [R`(count 1)`, "lambda expects 2-2 arguments, got 1"],
    [R`(count 1 '(1) 2)`, "lambda expects 2-2 arguments, got 3"],
  ]);
});

describe("SPEC-438 S-11, S-12: copy-list", () => {
  rows("S-11 copy-list gives a new list with the elements of LIST in their order; each element is the element of LIST itself, a list among them too", [
    [R`(let ((l (list 1 2 3))) (list (copy-list l) (eq l (copy-list l))))`, [[1, 2, 3], false]], // sbcl: (COPY-LIST L) gives (1 2 3) and is not eq to L
    [R`(let ((l (list 1 (list 2)))) (list (eq (car (copy-list l)) (car l)) (eq (car (cdr (copy-list l))) (car (cdr l)))))`, [true, true]], // sbcl: the car is eq
    [R`(let ((inner (list 2)) (l (list))) (setq l (list inner)) (list (eq (car (copy-list l)) inner) (equal (copy-list l) l)))`, [true, true]], // a list among the elements is not copied
    [R`(copy-list '(1))`, [1]],
    [R`(copy-list '(1 2))`, [1, 2]],
    [R`(let ((l (list))) (list (copy-list l) (eq l (copy-list l)) (eq (copy-list l) (copy-list l))))`, [[], false, false]], // Open 7: sbcl gives NIL, the very nil
  ]);

  errors("S-12 the errors of copy-list: a list that is not a list (nil is not one), and another number of arguments than one", [
    [R`(copy-list nil)`, '"copy-list requires a list"'], // Open 4: sbcl gives NIL
    [R`(copy-list 5)`, '"copy-list requires a list"'],
    [R`(copy-list "abc")`, '"copy-list requires a list"'],
    [R`(copy-list)`, "lambda expects 1-1 arguments, got 0"],
    [R`(copy-list '(1) '(1))`, "lambda expects 1-1 arguments, got 2"],
  ]);
});

describe("SPEC-438 S-13: eq and equal as the six read them (measured on main)", () => {
  rows("S-13 eq answers t for nil, a number, a string, a boolean or a symbol of the same type and the same value (1 and 1.0 are one number), and for another value only with itself", [
    [R`(list (eq 1 1) (eq 1.0 1) (eq 0 -0) (eq 1 2))`, [true, true, true, false]],
    [R`(list (eq "a" "a") (eq "a" "b") (eq "" ""))`, [true, false, true]],
    [R`(list (eq 'a 'a) (eq 'a 'b) (eq :k :k))`, [true, false, true]],
    [R`(list (eq nil nil) (eq t t) (eq t 1) (eq nil '()))`, [true, true, false, false]],
    [R`(list (eq (list) (list)) (eq (list) '()) (eq 1 "1") (eq 'a "a"))`, [false, false, false, false]],
    [R`(let ((l (list 1 2)) (f (lambda (x) x))) (list (eq l l) (eq (car (list l)) l) (eq l (list 1 2)) (eq f f) (eq f (lambda (x) x))))`, [true, true, false, true, false]],
  ]);

  rows("S-13 equal answers t when the two values hold the same values: lists element by element at every depth (it writes them as one text), 1 and 1.0, a string or a symbol to the one written the same; nil is not equal to the empty list, nor a string to a symbol, nor 1 to \"1\"", [
    [R`(list (equal 1 1) (equal 1 1.0) (equal 1 2) (equal 2 2.5))`, [true, true, false, false]],
    [R`(list (equal "a" "a") (equal "a" "b") (equal 'a 'a) (equal 'a 'b))`, [true, false, true, false]],
    [R`(list (equal '(1) '(1)) (equal '(1) '(1.0)) (equal '(1) '(1 2)) (equal '(1 (2 3)) '(1 (2 3))))`, [true, true, false, true]],
    [R`(list (equal '(1 2) (list 1 2)) (equal nil '()) (equal '() '()) (equal "" (list)))`, [true, false, true, false]],
    [R`(list (equal 1 "1") (equal 'sym "sym") (equal (list "a") (list 'a)) (equal (list "a" "b") (list "a b")))`, [false, false, false, false]],
    [R`(list (equal nil nil) (equal t 1) (equal (list 1 "x") '(1 x)))`, [true, false, false]],
  ]);

  rows("S-13 equal answers t for any two functions written in T-Lisp, whatever their text, for a function of TypeScript with itself, for two hashmaps that hold the same entries in the same order, and for two lists of different values when a string of one reads as two elements of the other: and for two functions of TypeScript that share one implementation, sort and stable-sort: so the four that compare with equal read every function of T-Lisp as X; eq tells sort and stable-sort apart, member and memq do not, and they tell two functions of T-Lisp apart (measured: GRADE/438/functions-equal.log, GRADE/438/functions-equal2.log, GRADE/438/member-eq2.log, GRADE/438/round1-findings.log)", [
    [R`(equal (lambda (x) x) (lambda (x) x))`, true],
    [R`(equal (lambda (x) x) (lambda (a b) (+ a b)))`, true], // another text, the same answer
    [R`(let ((one (lambda () 1)) (two (lambda () 2))) (equal one two))`, true], // two functions that answer two numbers
    [R`(equal car cdr)`, false], // two functions of TypeScript
    [R`(equal car car)`, true],
    [R`(equal car (lambda (x) x))`, false], // a function of TypeScript and one of T-Lisp
    [R`(eq (lambda (x) x) (lambda (x) x))`, false], // eq tells them apart
    [R`(equal (hashmap) (hashmap))`, true], // two empty hashmaps
    [R`(equal (hashmap "a" 1) (hashmap "b" 2))`, false],
    [R`(remove (lambda (x) x) (list (lambda () 'keep) 'a))`, ["a"]], // every function of T-Lisp is left out
    [R`(count (lambda (x) x) (list (lambda (a b) (+ a b)) 1))`, 1],
    [R`(position (lambda (x) x) (list 'a (lambda () 1)))`, 1],
    [R`(let ((f (lambda () 'key))) (let ((entry (assoc f (list (list (lambda () 'entry) 'first) (list 1 'second))))) (list (functionp (car entry)) (nth 1 entry))))`, [true, "first"]], // the first entry whose key is a function, whatever its text
    [R`(memq (lambda (x) x) (list (lambda (x) x)))`, null], // two functions of T-Lisp apart under memq
    // two names over one implementation (src/tlisp/stdlib.ts), read as the FUNCTIONS they name (GRADE/438/member-eq2.log)
    [R`(eq sort stable-sort)`, false], // eq: two values
    [R`(equal sort stable-sort)`, true], // equal: one implementation
    [R`(length (member sort (list stable-sort)))`, 1], // member compares the implementation, not as eq does
    [R`(length (memq sort (list stable-sort)))`, 1],
    [R`(eq (car (memq sort (list 'x stable-sort))) stable-sort)`, true],
    [R`(length (memq stable-sort (list sort)))`, 1],
    [R`(list (null (member car (list cdr))) (null (member car (list 'x car))))`, [true, false]], // two implementations: told apart
    [R`(list (null (memq (lambda (x) x) (list (lambda (x) x)))) (null (memq (lambda (x) x) (list 'q (lambda (y) y) 'a))))`, [true, true]], // two functions of T-Lisp: told apart
    [R`(list (null (member (lambda (x) x) (list (lambda (x) x)))) (null (member (lambda (x) x) (list 'q (lambda (y) y) 'a))))`, [true, true]], // member too
    [R`(eq (hashmap) (hashmap))`, false], // eq with a hashmap: the very value only
    [R`(list (equal (hashmap "a" 1) (hashmap "a" 1)) (count (hashmap "a" 1) (list (hashmap "a" 1) 2)) (equal (hashmap "a" 1 "b" 2) (hashmap "b" 2 "a" 1)))`, [true, 1, false]], // the same entries in the same order
    [R`(equal (list "a string:b") (list "a" "b"))`, true], // equal writes the two lists alike: the string reads as two elements
    [R`(remove (list "a" "b") (list (list "a string:b")))`, []],
    [R`(list (equal (list "a ()") (list "a" (list))) (equal (list "1 number:2") (list 1 2)))`, [true, false]],
  ]);

  errors("S-13 the errors of eq and equal on main: another number of arguments than two is an error of each", [
    [R`(equal 1)`, "equal requires exactly 2 arguments"],
    [R`(eq 1)`, "eq requires exactly 2 arguments"],
  ]);
});

describe("SPEC-438 S-14 to S-16, S-18 to S-22: the standalone, the entry point, the docstrings and the text", () => {
  rows("S-14 the six in one function of a module of the standalone, unqualified, and the six together", [
    [IN_A_MODULE, ANSWER_OF_THE_MODULE],
    [R`(remove 2 (assoc 2 '((1 (2 3)) (2 (2 4)))))`, [[2, 4]]], // assoc gives (2 (2 4)); remove leaves ((2 4))
    [R`(let ((l '(a b a c a))) (list (position 'a l) (count 'a l) (length (remove 'a l)) (memq 'b l)))`, [0, 3, 2, ["b", "a", "c", "a"]]],
    [R`(let ((l (list 1 2 3)) (c nil)) (setq c (copy-list l)) (list (remove 1 c) l))`, [[2, 3], [1, 2, 3]]], // a copy can be changed under remove without changing the list
    [R`(mapcar (lambda (k) (assoc k '((1 one) (2 two)))) '(1 3 2))`, [[1, "one"], null, [2, "two"]]],
    [R`(reduce (lambda (a b) (+ a (count b '(1 2 1)))) 0 '(1 2))`, 3], // with reduce of SPEC-437
    [R`(filter (lambda (pair) (position (car pair) '(a b))) '((c 3) (a 1) (b 2)))`, [["a", 1], ["b", 2]]],
    [R`(let ((l (list))) (push (assoc 2 '((2 b))) l) l)`, [[2, "b"]]], // with push of SPEC-437
    [R`(assoc 2 (copy-list '((1 a) (2 b))))`, [2, "b"]],
    [R`(let ((seen 0)) (dotimes (i 3) (setq seen (+ seen (count i '(0 1 1 2))))) seen)`, 4], // with dotimes of SPEC-437
    [R`(mapcar (lambda (n) (list n (fboundp n) (boundp n))) '(assoc memq remove position count copy-list))`, ["assoc", "memq", "remove", "position", "count", "copy-list"].map((n) => [n, true, true])], // the six are functions, not macros (the order of the list read)
    [R`(let ((count 0)) (setq count (+ count 1)) count)`, 1], // a variable named as a function can be bound and changed
  ]);

  test("S-15 the six call the fourteen primitives of their body by their own names: for each primitive and each of the six, a function of the caller bound by flet under that name answers to a direct call, and the library function does not meet it", () => {
    // the primitives the body of the six names (the text of the library), and a call of each of the six with its answer
    const primitives = ["member", "filter", "append", "nth", "car", "equal", "length", "listp", "null", "atom", "not", "<", "+", "error"];
    const calls: Row[] = [
      [R`(assoc 2 '((1 a) (2 b)))`, [2, "b"]],
      [R`(memq 2 '(1 2))`, [2]],
      [R`(remove 2 '(1 2))`, [1]],
      [R`(position 2 '(1 2))`, 1],
      [R`(count 2 '(1 2))`, 1],
      [R`(copy-list '(1 2))`, [1, 2]],
    ];
    for (const primitive of primitives) {
      for (const [call, expected] of calls) {
        // the direct call of the binding answers the mark: the binding is there; the library call answers its own answer
        const under = `(flet ((${primitive} (a b) 'met)) (list (${primitive} 1 2) ${call}))`;
        expect({ primitive, call, value: value(standalone().interpreter, under) }).toEqual({ primitive, call, value: ["met", expected] });
      }
    }
  });

  test("S-15 the six call the fourteen primitives of their body by their own names: for each primitive and each of the six, a function of the global scope defined by defun under that name answers to a direct call, and the library function does not meet it", () => {
    const primitives = ["member", "filter", "append", "nth", "car", "equal", "length", "listp", "null", "atom", "not", "<", "+", "error"];
    const calls: Row[] = [
      [R`(assoc 2 '((1 a) (2 b)))`, [2, "b"]],
      [R`(memq 2 '(1 2))`, [2]],
      [R`(remove 2 '(1 2))`, [1]],
      [R`(position 2 '(1 2))`, 1],
      [R`(count 2 '(1 2))`, 1],
      [R`(copy-list '(1 2))`, [1, 2]],
    ];
    for (const primitive of primitives) {
      for (const [call, expected] of calls) {
        const under = `(progn (defun ${primitive} (a b) 'met) (list (${primitive} 1 2) ${call}))`;
        expect({ primitive, call, value: value(standalone().interpreter, under) }).toEqual({ primitive, call, value: ["met", expected] });
      }
    }
  });

  errors("S-15 the builtin error is not met either: under a function of the caller bound by flet to the name error, each of the five that reads its list makes the message of the builtin error", [
    [R`(flet ((error (a b) 'met)) (assoc 1 nil))`, '"assoc requires a key and a list"'],
    [R`(flet ((error (a b) 'met)) (remove 1 nil))`, '"remove requires an item and a list"'],
    [R`(flet ((error (a b) 'met)) (position 1 nil))`, '"position requires an item and a list"'],
    [R`(flet ((error (a b) 'met)) (count 1 nil))`, '"count requires an item and a list"'],
    [R`(flet ((error (a b) 'met)) (copy-list nil))`, '"copy-list requires a list"'],
    [R`(flet ((error (a b) 'met)) (assoc 1 '(a)))`, '"assoc requires each element of the list to be a list"'],
  ]);

  test("S-15 under a defun of the global scope named error, a direct call answers the new definition and each of the five makes the message of the builtin error", () => {
    // the direct call is read apart from the error it would make: the five are read in another interpreter
    const direct = (() => {
      const { interpreter } = standalone();
      const result = interpreter.execute(R`(progn (defun error (a b) 'met) (error 1 2))`);
      return Either.isRight(result) ? "a value" : `ERROR ${result.left.message}`;
    })();
    expect({ direct }).toEqual({ direct: "a value" });
    for (const [call, message] of [
      [R`(assoc 1 nil)`, '"assoc requires a key and a list"'],
      [R`(remove 1 nil)`, '"remove requires an item and a list"'],
      [R`(position 1 nil)`, '"position requires an item and a list"'],
      [R`(count 1 nil)`, '"count requires an item and a list"'],
      [R`(copy-list nil)`, '"copy-list requires a list"'],
    ] as const) {
      const { interpreter } = standalone();
      interpreter.execute(R`(defun error (a b) 'met)`);
      expect({ call, error: errorOf(interpreter, call) }).toEqual({ call, error: message });
    }
  });

  rows("S-22 the six by their name through funcall and apply, and copy-list through mapcar", [
    [R`(funcall 'assoc 2 '((1 a) (2 b)))`, [2, "b"]],
    [R`(funcall 'memq 2 '(1 2 3))`, [2, 3]],
    [R`(funcall 'remove 2 '(1 2 3))`, [1, 3]],
    [R`(funcall 'position 3 '(1 2 3))`, 2],
    [R`(funcall 'count 'a '(a b a))`, 2],
    [R`(funcall 'copy-list '(1 2))`, [1, 2]],
    [R`(apply 'assoc '(2 ((1 a) (2 b))))`, [2, "b"]],
    [R`(apply 'memq '(2 (1 2 3)))`, [2, 3]],
    [R`(apply 'remove '(2 (1 2 3)))`, [1, 3]],
    [R`(apply 'position '(3 (1 2 3)))`, 2],
    [R`(apply 'count '(a (a b a)))`, 2],
    [R`(apply 'copy-list '((1 2)))`, [1, 2]],
    [R`(mapcar 'copy-list '((1) (2 3)))`, [[1], [2, 3]]],
    [R`(mapcar (lambda (pair) (apply 'assoc pair)) '((2 ((1 a) (2 b))) (9 ((1 a)))))`, [[2, "b"], null]],
  ]);

  errors("S-22 mapcar calls the function of T-Lisp with one argument: a function of two parameters makes its arity error", [
    [R`(mapcar 'position '((a) (b)))`, "lambda expects 2-2 arguments, got 1"],
  ]);

  errors("S-15 a variable of the caller under the name of one of the six hides it, as it hides any function (the rule of the dialect, measured on main for list)", [
    [R`(let ((count 3)) (count 2 '(1 2 2)))`, "Cannot call non-function: number"],
    [R`(let ((assoc 1)) (assoc 1 '((1 a))))`, "Cannot call non-function: number"],
    [R`(let ((position nil)) (position 1 '(1)))`, "Cannot call non-function: nil"],
    [R`(let ((remove "x")) (remove 1 '(1 2)))`, "Cannot call non-function: string"],
    [R`(let ((memq 'sym)) (memq 1 '(1 2)))`, "Cannot call non-function: symbol"],
    [R`(let ((copy-list t)) (copy-list '(1 2)))`, "Cannot call non-function: boolean"],
    [R`(let ((list '(1 2))) (list))`, "Cannot call non-function: list"], // the same rule for a function of main
  ]);

  test("S-20 a module FILE, loaded by require-module in the standalone and in the editor, calls the six unqualified", async () => {
    // the module is written under the private TMPDIR, which is TLISP_PATH of this process for the time of the test
    writeFileSync(join(privateTmp, "zz438lists.tlisp"), [
      ";; a module of a file: it calls the list library unqualified",
      R`(defmodule zz438lists (export run)`,
      R`  (defun run ()`,
      R`    (list (assoc 2 '((1 one) (2 two)))`,
      R`          (memq 2 '(1 2 3))`,
      R`          (remove 2 '(1 2 3 2))`,
      R`          (position 3 '(1 2 3))`,
      R`          (count 'a '(a b a))`,
      R`          (copy-list '(1 2)))))`,
      "",
    ].join("\n"));
    const before = process.env.TLISP_PATH;
    process.env.TLISP_PATH = privateTmp;
    let fixture: EditorFixture | undefined;
    try {
      expect({ standalone: value(standalone().interpreter, R`(progn (require-module "zz438lists") (zz438lists/run))`) }).toEqual({ standalone: ANSWER_OF_THE_MODULE });
      fixture = await createEditorFixture({ initialContent: "", bufferName: "a.txt" });
      expect({ editor: value(fixture.editor.getInterpreter(), R`(progn (require-module "zz438lists") (zz438lists/run))`) }).toEqual({ editor: ANSWER_OF_THE_MODULE });
    } finally {
      fixture?.dispose();
      if (before === undefined) delete process.env.TLISP_PATH; else process.env.TLISP_PATH = before;
    }
  });

  test("S-14 the entry point: a script without require-module uses the six, and -e has position", () => {
    writeFileSync(join(privateTmp, "script-438.tlisp"), [
      ";; the list library, with no require-module",
      R`(defvar table '((a 1) (b 2) (c 3)))`,
      R`(defvar seen 0)`,
      R`(dotimes (i 3) (setq seen (+ seen (count i '(0 1 1 2)))))`,
      R`(princ (list (assoc 'b table)`,
      R`               (memq 'b '(a b c))`,
      R`               (remove 'b '(a b c b))`,
      R`               (position 'c '(a b c))`,
      R`               (count 'a '(a b a))`,
      R`               (copy-list table)`,
      R`               seen))`,
      "",
    ].join("\n"));
    const script = cli([join(privateTmp, "script-438.tlisp")]);
    expect({ code: script.code, err: script.err, out: script.out }).toEqual({ code: 0, err: "", out: "((b 2) (b c) (a c) 2 2 ((a 1) (b 2) (c 3)) 4)" });
    const direct = cli(["-e", R`(princ (position 3 '(1 2 3)))`]);
    expect({ code: direct.code, err: direct.err, out: direct.out }).toEqual({ code: 0, err: "", out: "2nil\n" });
  }, 30000);

  test("S-16 the asynchronous path of the evaluator: the six answer what the synchronous path answers, for a value and for an error", async () => {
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
    await both(R`(assoc '(1) '(((1)) x))`, JSON.stringify([[1]]));
    await both(R`(memq nil '(1 nil 2))`, JSON.stringify([null, 2]));
    await both(R`(remove '(1) '((1) (2) (1)))`, JSON.stringify([[2]]));
    await both(R`(position 2 '(1 2 3))`, "1");
    await both(R`(count "a" '("a" "b" "a"))`, "2");
    await both(R`(copy-list '(1 2))`, JSON.stringify([1, 2]));
    await both(IN_A_MODULE, JSON.stringify(ANSWER_OF_THE_MODULE));
    await both(R`(assoc 1 nil)`, 'ERROR "assoc requires a key and a list" at no place');
    await both(R`(assoc 1 '(a))`, 'ERROR "assoc requires each element of the list to be a list" at no place');
    await both(R`(memq 1 nil)`, "ERROR member second argument must be a list at no place");
    await both(R`(remove 1 5)`, 'ERROR "remove requires an item and a list" at no place');
    await both(R`(position 1 "abc")`, 'ERROR "position requires an item and a list" at no place');
    await both(R`(count 1 nil)`, 'ERROR "count requires an item and a list" at no place');
    await both(R`(copy-list 5)`, 'ERROR "copy-list requires a list" at no place');
    await both(R`(zz438-unbound-async)`, "ERROR Undefined symbol: zz438-unbound-async at 0:1"); // an evaluation that fails still makes its own error, with its place
  });

  test("S-16 (doc 'assoc) gives the signature and the docstring; each of the six keeps a docstring with the sentences named for it; no docstring holds one of six words of recorded pages (form, forms, window, describe, terminal, defun)", () => {
    const { interpreter } = standalone();
    for (const [name, signature] of [["assoc", "assoc (key alist)"], ["memq", "memq (x list)"], ["remove", "remove (x list)"], ["position", "position (x list)"], ["count", "count (x list)"], ["copy-list", "copy-list (list)"]] as const) {
      const doc = String(value(interpreter, `(doc '${name})`));
      const docstring = (interpreter.builtinsEnv.bindings.get(name) as unknown as { docstring: string }).docstring;
      // the witness of the row: on the code of main the name is bound to nothing
      expect({ name, docstring: typeof docstring === "string" && docstring.length > 0 }).toEqual({ name, docstring: true });
      expect({ name, head: doc.split("\n")[0], whole: doc.endsWith(docstring) }).toEqual({ name, head: signature, whole: true });
    }
    const sentences: Record<string, string[]> = {
      assoc: ["Give the first element of ALIST whose first element is equal to KEY, or nil when there is none", "the elements after it are not read", "that is empty, nil or the empty list, is passed over; one that is not a list makes an error", ...ON_EQUAL("KEY"), `${ON_FUNCTIONS}.`, `${ON_HASHMAPS}.`, "ALIST must be a list: nil is not one", TWO, "The primitives it calls are the builtin ones, whatever a program defines under their names", "A variable bound under the name assoc hides the function where it is bound"],
      memq: ["Give a new list with the elements of LIST from the first that is X to the last, or nil when there is none", "For two arguments memq gives what the builtin member gives, the errors for LIST included, whatever a program defines under that name", "Another number of arguments is the arity error of a function of T-Lisp", "X is compared as the builtin member compares it: a number, a string, a boolean, a symbol or nil by what it holds (1 and 1.0 are the same number)", "a list, a hashmap or a function of T-Lisp only with itself", "a function of TypeScript by its implementation, so that sort is found in a list that holds stable-sort, where eq answers nil for the two", "LIST must be a list: nil is not one", "A variable bound under the name memq hides the function where it is bound"],
      remove: ["Give a new list with the elements of LIST that are not equal to X, in their order: every element equal to X is left out", "Each element of the new list is the element of LIST itself; a list among them is not copied", ...ON_EQUAL("X"), `${ON_FUNCTIONS}.`, `${ON_HASHMAPS}.`, "LIST must be a list: nil is not one", TWO, "The primitives it calls are the builtin ones, whatever a program defines under their names", "A variable bound under the name remove hides the function where it is bound"],
      position: ["Give the place of the first element of LIST that is equal to X, counting from 0, or nil when there is none", "The first element is at place 0", ...ON_EQUAL("X"), `${ON_FUNCTIONS}.`, `${ON_HASHMAPS}.`, "LIST must be a list: nil is not one", TWO, "The primitives it calls are the builtin ones, whatever a program defines under their names", "A variable bound under the name position hides the function where it is bound"],
      count: ["Give the number of the elements of LIST that are equal to X: 0 when there is none", ...ON_EQUAL("X"), `${ON_FUNCTIONS}.`, `${ON_HASHMAPS}.`, "LIST must be a list: nil is not one", TWO, "The primitives it calls are the builtin ones, whatever a program defines under their names", "A variable bound under the name count hides the function where it is bound"],
      "copy-list": ["Give a new list with the elements of LIST in their order", "Each element is the element of LIST itself; a list among them is not copied", "LIST must be a list: nil is not one", "It takes one argument exactly", "The primitives it calls are the builtin ones, whatever a program defines under their names", "A variable bound under the name copy-list hides the function where it is bound"],
    };
    for (const [name, wanted] of Object.entries(sentences)) {
      const docstring = (interpreter.builtinsEnv.bindings.get(name) as unknown as { docstring: string }).docstring;
      const flat = docstring.replace(/\s+/g, " "); // a sentence may be cut by the end of a line of the source
      for (const sentence of wanted) expect({ name, has: flat.includes(sentence), sentence }).toEqual({ name, has: true, sentence });
      expect({ name, last: docstring.trimEnd().endsWith("."), words: docstring.match(/\b(form|forms|window|describe|terminal|defun)\b/gi) }).toEqual({ name, last: true, words: null });
    }
  });

  test("S-18 the library is a text of T-Lisp without defmodule that defines each of the six once, as a function of two parameters (one for copy-list), and the script build:tlisp names no asset", () => {
    const scripts = (JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { scripts: Record<string, string> }).scripts;
    expect(scripts["build:tlisp"]).not.toContain("--asset");
    expect(TLISP_LIBRARY_SOURCE.includes("defmodule")).toBe(false);
    expect(TLISP_LIBRARY_SOURCE.startsWith(";;")).toBe(true);
    for (const [name, parameters] of [["assoc", "key alist"], ["memq", "x list"], ["remove", "x list"], ["position", "x list"], ["count", "x list"], ["copy-list", "list"]] as const) {
      expect({ name, defined: TLISP_LIBRARY_SOURCE.split(`(defun ${name} (${parameters})`).length - 1 }).toEqual({ name, defined: 1 });
      expect({ name, asMacro: TLISP_LIBRARY_SOURCE.includes(`(defmacro ${name} `) }).toEqual({ name, asMacro: false });
    }
    // loaded into a bare interpreter, the library binds the six in the environment of the builtins and none in the global one
    const bare = new TLispInterpreterImpl();
    const before = { builtins: new Set(bare.builtinsEnv.bindings.keys()), global: new Set(bare.globalEnv.bindings.keys()) };
    loadTlispLibrary(bare);
    const added = [...bare.builtinsEnv.bindings.keys()].filter((name) => !before.builtins.has(name)).sort();
    expect({ added: added.filter((name) => SIX.includes(name)), others: added.filter((name) => !SIX.includes(name)).length, global: [...bare.globalEnv.bindings.keys()].filter((name) => !before.global.has(name)) })
      .toEqual({ added: SIX, others: 15, global: [] }); // the three of #435 and #436, reduce and the eleven macros of #437
    expect(value(bare, "(assoc 2 '((1 a) (2 b)))")).toEqual([2, "b"]);
  });

  test("S-21 the steps of each function on a list of 1000 elements: memq calls member once, copy-list calls append once, remove and count call filter once and no cons, assoc and position read with nth and never with cdr (a walk by cdr copies the rest of the list at each turn)", () => {
    const { interpreter } = standalone();
    const counted = ["member", "filter", "append", "nth", "cdr", "equal", "cons", "reverse"];
    const counters = new Map<string, () => number>();
    for (const name of counted) {
      const original = interpreter.builtinsEnv.bindings.get(name) as { type: string; value: (args: TLispValue[]) => unknown };
      let calls = 0;
      interpreter.builtinsEnv.define(name, { ...original, value: (args: TLispValue[]) => { calls++; return original.value(args); } } as unknown as TLispValue);
      counters.set(name, () => calls);
    }
    const numbers = createList(Array.from({ length: 1000 }, (_, i) => createNumber(i)));
    const entries = createList(Array.from({ length: 1000 }, (_, i) => createList([createNumber(i), createNumber(i)])));
    interpreter.globalEnv.define("zz438-numbers", numbers);
    interpreter.globalEnv.define("zz438-entries", entries);
    const steps = (expression: string): Record<string, number> => {
      const before = new Map([...counters].map(([name, read]) => [name, read()] as const));
      value(interpreter, expression);
      return Object.fromEntries([...counters].map(([name, read]) => [name, read() - before.get(name)!] as const).filter(([, n]) => n > 0));
    };
    expect(steps("(memq 999 zz438-numbers)")).toEqual({ member: 1 });
    expect(steps("(copy-list zz438-numbers)")).toEqual({ append: 1 });
    expect(steps("(remove 999 zz438-numbers)")).toEqual({ filter: 1, equal: 1000 });
    expect(steps("(count 999 zz438-numbers)")).toEqual({ filter: 1, equal: 1000 });
    expect(steps("(assoc 999 zz438-entries)")).toEqual({ nth: 1000, equal: 1000 });
    expect(steps("(assoc -1 zz438-entries)")).toEqual({ nth: 1000, equal: 1000 });
    expect(steps("(position 999 zz438-numbers)")).toEqual({ nth: 1000, equal: 1000 });
    expect(steps("(position -1 zz438-numbers)")).toEqual({ nth: 1000, equal: 1000 });
  });
});

describe("SPEC-438 S-17: the editor", () => {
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
  const docstringOf = (ed: EditorFixture["editor"], name: string): string => (ed.getInterpreter().builtinsEnv.bindings.get(name) as unknown as { docstring: string }).docstring;

  test("S-17 the editor has the six: a module of the editor calls them unqualified, and the data of the page of each holds its docstring; member keeps what it gives on main", async () => {
    const { editor } = await open();
    try {
      expect(ev(editor, IN_A_MODULE)).toEqual(ANSWER_OF_THE_MODULE);
      editor.getInterpreter().execute(R`(progn (require-module "editor/commands/describe") t)`);
      for (const name of SIX) {
        expect({ name, docstring: ev(editor, `(hashmap-get (describe-function-data "${name}") "docstring")`), whole: String(ev(editor, `(hashmap-get (describe-function-data "${name}") "docstring")`)).trimEnd() === docstringOf(editor, name).trimEnd() })
          .toEqual({ name, docstring: docstringOf(editor, name), whole: true });
      }
      expect(ev(editor, "(list (member 2 '(1 2 3)) (member '(1) '((1))) (memq 2 '(1 2 3)))")).toEqual([[2, 3], null, [2, 3]]);
    } finally { fixture?.dispose(); fixture = undefined; }
  });

  test("S-17 no docstring of the six holds one of six words of recorded pages of apropos; the pages of `form` and of `terminal` have no row of the six; and the list of the callables has them", async () => {
    const { editor } = await open();
    try {
      editor.getInterpreter().execute('(progn (require-module "editor/commands/describe") t)');
      // the docstring of each of the six as the editor holds it: none holds one of the six words
      for (const name of SIX) {
        expect({ name, words: docstringOf(editor, name).match(/\b(form|forms|window|describe|terminal|defun)\b/gi) }).toEqual({ name, words: null });
      }
      for (const word of ["form", "terminal"]) {
        const rows = String(ev(editor, `(editor/commands/describe/apropos-documentation-run "${word}")`)).split("\n");
        expect({ word, rowsOfTheSix: rows.filter((line) => SIX.some((name) => new RegExp(`^${name}\\b|\\[${name}\\]`).test(line))) }).toEqual({ word, rowsOfTheSix: [] });
      }
      const callables = (ev(editor, "(callable-command-details)") as { name: string }[]).map((entry) => entry.name);
      expect({ ofTheSix: SIX.filter((name) => callables.includes(name)), member: callables.includes("member") }).toEqual({ ofTheSix: SIX, member: true });
    } finally { fixture?.dispose(); fixture = undefined; }
  });
});

describe("SPEC-438 S-19: the manual", () => {
  test("S-19 the manual has a section The List Library with the six entries, tlisp.info has them, the section holds no line with the word defun and the manual keeps ten lines with it (nine on main and the one of #805, which names eval-defun), and the sentences on Common Lisp and on what is built are read", () => {
    const manual = readFileSync(join(ROOT, "docs/tmax/tlisp.texinfo"), "utf8");
    const at = manual.indexOf("@section The List Library");
    expect(at).toBeGreaterThan(0);
    const section = manual.slice(at, manual.indexOf("\n@section String Operations", at));
    const texinfo = ["@deffn Function assoc key alist", "@deffn Function memq x list", "@deffn Function remove x list", "@deffn Function position x list", "@deffn Function count x list", "@deffn Function copy-list list"];
    const info = readFileSync(join(ROOT, "docs/tmax/tlisp.info"), "utf8");
    const from = info.indexOf("Node: Standard Library,");
    const to = info.indexOf("Node: Macro System,", from);
    expect(from).toBeGreaterThan(0);
    expect(to).toBeGreaterThan(from);
    const between = info.slice(from, to);
    const infoEntries = ["-- Function: assoc key alist", "-- Function: memq x list", "-- Function: remove x list", "-- Function: position x list", "-- Function: count x list", "-- Function: copy-list list"];
    for (const [i, entry] of texinfo.entries()) {
      expect({ entry, texinfo: section.split(entry).length - 1, info: between.split(infoEntries[i]!).length - 1 }).toEqual({ entry, texinfo: 1, info: 1 });
    }
    expect(section.includes("defun")).toBe(false);
    // the page of helpgrep-run defun is a recorded page: the lines of the manual that hold the word are the nine of main
    // and the one line of #805, which names eval-defun among the commands that evaluate T-Lisp: ten
        // #839 p3 adds its two lines (the entry of session-defined-names in the reference: a @code{defun} on one,
    // eval-defun on the next): twelve, counted in the file.
expect(manual.split("\n").filter((line) => line.includes("defun")).length).toBe(12);
    // the sentences of the section on what Common Lisp does, on the cost and on what is built and not decided
    // (measured on sbcl 2.5.2, GRADE/438/measure-1-sbcl.log and GRADE/438/measure-2-sbcl.log; the times are GRADE/438/cost-3.log;
    // equal on functions: GRADE/438/functions-equal.log and GRADE/438/functions-equal2.log);
    // a sentence may be cut by the end of a line
    const flat = section.replace(/\s+/g, " ");
    for (const sentence of [
      "Common Lisp has no @code{memq}: it is a name of Emacs Lisp, and @code{member} stands for it there and compares with @code{eql}",
      "@code{(assoc \"b\" '((\"a\" 1) (\"b\" 2)))} gives @code{nil} there",
      "@code{(remove '(1) '((1) x))} gives @code{((1) x)}",
      "@code{(position '(1) '((1)))} gives @code{nil}",
      "@code{(count '(1) '((1)))} gives @code{0}",
      "@code{(copy-list nil)} gives @code{nil} itself",
      "@code{(assoc 1 '(a (1 b)))} signals a type error there too",
      "@code{(append list '())} copies a list in one call, and @code{(append list nil)} is an error.",
      "On a list of 64000 elements, measured on the six as the library holds them, @code{assoc} takes 0.3 second with @code{nth} and 3.7 with @code{cdr}, and @code{position} 0.2 and 3.6",
      "The nine points of section 5 of SPEC-438, the spec of #438, are built and not decided",
      "are built and not decided",
    ]) expect({ sentence, found: flat.includes(sentence) }).toEqual({ sentence, found: true });
    // the entries and the paragraphs of the section: each sentence, and how many times it is in the section
    // (a sentence that two entries share is read twice)
    const entry: [string, number][] = [
      ["All are functions written in T-Lisp, in the library, and are in both profiles.", 1],
      ["@code{equal}; @code{memq} compares as @code{member} does.", 1],
      ["(position 2 '(1 2 3)) ; @r{gives 1}", 1],
      ["Give the first element of @var{alist} whose first element is equal to @var{key}, or @code{nil} when there is none.", 1],
      ["The element is given as it is, with all it holds, and the elements after it are not read.", 1],
      ["An element of @var{alist} that is empty, @code{nil} or the empty list, is passed over; one that is not a list is an error.", 1],
      ["Give a new list with the elements of @var{list} from the first that is @var{x} to the last, or @code{nil} when there is none.", 1],
      ["@var{x} is compared as the builtin @code{member} compares it: a number, a string, a boolean, a symbol or @code{nil} by what it holds (1 and 1.0 are the same number); a list, a hashmap or a function of T-Lisp only with itself; and a function of TypeScript by its implementation, so that @code{sort} is found in a list that holds @code{stable-sort}, where @code{eq} answers @code{nil} for the two. For two arguments @code{memq} gives what the builtin @code{member} gives, the errors for @var{list} included, whatever a program defines under that name. Another number of arguments is the arity error of a function of T-Lisp.", 1],
      ["Give a new list with the elements of @var{list} that are not equal to @var{x}, in their order: every element equal to @var{x} is left out.", 1],
      ["@var{x}, counting from 0, or @code{nil} when there is none. The first element is at place 0.", 1],
      ["Give the number of the elements of @var{list} that are equal to @var{x}: 0 when there is none.", 1],
      ["Give a new list with the elements of @var{list} in their order.", 1],
      ["In each of the six, the list must be a list: @code{nil} is not one. A value that is not a list is an error that names the function: @code{assoc requires a key and a list}, @code{remove requires an item and a list}, @code{position requires an item and a list}, @code{count requires an item and a list}, @code{copy-list requires a list}, and for @code{memq} the error of @code{member}. An element of the association list that is neither a list nor empty is another error of @code{assoc}. These texts are the ones chosen for this library and not decided by the user; each of the six messages comes between quotes, because the text given to @code{error} keeps them. Five of the six take two arguments exactly and @code{copy-list} one: another number of arguments is the arity error of a function of T-Lisp. These functions take positional arguments only: the options of Common Lisp (@code{:test}, @code{:key}, @code{:count}, @code{:from-end}, @code{:start} and @code{:end}) are not taken.", 1],
      ["The six call the builtin primitives by name (@code{equal}, @code{filter}, @code{append}, @code{nth} and the others): a function that a program defines under the name of one of them does not change what the six do.", 1],
      ["@code{equal} answers @code{t} for two values when it writes them alike: for two lists that hold equal values element by element at every depth, for a number and another of the same value (1 and 1.0), and for a string or a symbol and the one written the same. A list is equal too to one whose string reads as two of its elements.", 1],
      ["Any two functions written in T-Lisp are equal to @code{equal}, whatever their text: @code{assoc}, @code{remove}, @code{position} and @code{count} read every function of T-Lisp as one value, where @code{memq} tells two functions of T-Lisp apart.", 1],
      ["Two functions of TypeScript that share one implementation, as @code{sort} and @code{stable-sort} do, are equal too, and @code{member} and @code{memq} find one in a list that holds the other, where @code{eq} answers @code{nil}.", 1],
      ["Two hashmaps are equal to @code{equal} when they hold the same entries in the same order.", 1],
      ["Five of the six take two arguments exactly and @code{copy-list} one: another number of arguments is the arity error of a function of T-Lisp.", 1],
      ["Two functions are equal there only when they are the same one: @code{(equal #'car #'cdr)} and @code{(equal (lambda (x) x) (lambda (x) x))} give @code{nil}.", 1],
      ["A variable bound under the name of one of the six hides it where it is bound, as it hides any function.", 1],
      ["Its @code{assoc}, @code{remove}, @code{position} and @code{count} compare with @code{eql}, and its @code{member} does too", 1],
      ["It takes @code{nil} as the empty list: @code{(assoc 1 nil)} gives @code{nil} there, @code{(remove 2 nil)} gives @code{nil}, @code{(position 2 nil)} gives @code{nil}, @code{(count 2 nil)} gives @code{0}", 1],
      ["@code{memq} is one call of @code{member}.", 1],
      ["@code{remove} and @code{count} are one call of @code{filter}, which calls their comparison once for each element of the list.", 1],
      ["@code{assoc} and @code{position} read the list with @code{nth}, one element at each turn of a @code{while}; they do not walk by @code{cdr}", 1],
      ["that the six names go into the editor too (as #438 states)", 1],
      ["that every function of T-Lisp reads as one value under @code{equal}", 1],
      ["that @code{position} and @code{count} compare with @code{equal};", 1],
      ["that @code{nil} is refused as the list;", 1],
      ["Each element of the new list is the element of @var{list} itself; a list among them is not copied.", 1], // remove
      ["Each element is the element of @var{list} itself; a list among them is not copied.", 1], // copy-list
    ];
    for (const [sentence, times] of entry) expect({ sentence, times: flat.split(sentence).length - 1 }).toEqual({ sentence, times });
  });
});
