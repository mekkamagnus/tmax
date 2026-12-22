/**
 * @file symbols-436.test.ts
 * @description SPEC-436: names at run time. `intern`, `boundp`, `fboundp`, `symbol-value` and
 * `symbol-function` are primitives of TypeScript in the BASE environment, so both profiles have them;
 * `gensym` is written in T-Lisp over `intern`, in the library file of SPEC-434, where a `defvar`
 * binds it to a lambda. The rows read an interpreter of the standalone profile in process; S-8 and
 * S-18 run the real entry point (src/tlisp/cli.ts) in a child process, with a private TMPDIR, a private
 * HOME and a private socket; S-21 reads an Editor. The list of the callables of the editor is
 * `test/unit/command-docstrings-429.test.ts` (S-3, S-4) and the library is
 * `test/unit/tlisp-library-434.test.ts` (S-16a).
 *
 * Every expected answer here was read from a run of the code on this branch (the measures under
 * GRADE/436/, and the first runs of this file, whose red rows are kept); what Common Lisp does was
 * measured on sbcl 2.5.2 (GRADE/436/measure-3-sbcl.log, measure-4-sbcl.log).
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Either } from "../../src/utils/task-either.ts";
import { TLispInterpreterImpl } from "../../src/tlisp/interpreter.ts";
import { createEvaluatorWithBuiltins } from "../../src/tlisp/evaluator.ts";
import { loadTlispLibrary, TLISP_LIBRARY_SOURCE } from "../../src/tlisp/library.ts";
import { createStandaloneInterpreter } from "../../src/tlisp/profiles/standalone.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { createEditorFixture, type EditorFixture } from "../helpers/editor-fixture.ts";
import { createNumber } from "../../src/tlisp/values.ts";
import { getDocumentation } from "../../src/editor/api/documentation.ts";

const ROOT = join(import.meta.dir, "../..");
const R = String.raw;
const SIX = ["boundp", "fboundp", "gensym", "intern", "symbol-function", "symbol-value"];
const FIVE = ["boundp", "fboundp", "intern", "symbol-function", "symbol-value"];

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

/** The error EXPRESSION gives: its variant and its message. Fails when it gives a value. */
function errorWhole(interpreter: TLispInterpreterImpl, expression: string): string {
  const result = interpreter.execute(expression);
  if (Either.isRight(result)) throw new Error(`expected an error, got ${JSON.stringify(result.right)}: ${expression}`);
  return `${result.left.variant}: ${result.left.message}`;
}

/** The last error of the interpreter as `tlisp-last-error` gives it (a string), or null when there is none. */
const lastError = (interpreter: TLispInterpreterImpl): unknown => value(interpreter, "(tlisp-last-error)");

/** A name of a variable, a function and a macro, and a module with an exported function, an exported variable and two names it does not export. */
const NAMES = `(defvar zz436-v 3)
(defun zz436-f (a) a)
(defmacro zz436-m (x) (list '+ x 1))
(defvar zz436-n nil)
(defmodule zz436-mod (export run inner-var) (defvar inner-var 7) (defvar hidden 8) (defun inner () 9) (defun run () 10))`;

/** A name of NAMES, how it is written, and the two answers of the global scope (GRADE/436/measure-5.log, section 6). */
const TABLE: [string, string, boolean, boolean][] = [
  ["a primitive", "'car", true, true],
  ["a special form", "'if", false, false],
  ["another special form", "'let", false, false],
  ["a variable", "'zz436-v", true, false],
  ["a variable bound to nil", "'zz436-n", true, false],
  ["a function of the global scope", "'zz436-f", true, true],
  ["a macro", "'zz436-m", true, false],
  ["a name bound nowhere", "'zz436-undefined", false, false],
  ["a keyword: bound to itself", "':key", true, false],
  ["the symbol of the name nil, which is not the value nil", `(intern "nil")`, false, false],
  ["the symbol of the name t, which is not the value t", `(intern "t")`, false, false],
  ["a function the module exports", "'zz436-mod/run", true, true],
  ["a variable the module exports", "'zz436-mod/inner-var", true, false],
  ["a function the module does not export", "'zz436-mod/inner", false, false],
  ["a variable the module does not export", "'zz436-mod/hidden", false, false],
  ["the module itself", "'zz436-mod", false, false],
  ["a function of the module by its short name, the only export of that name", "'run", true, true],
  ["a variable of the module by its short name, the only export of that name", "'inner-var", true, false],
  ["a name of the module it does not export, by its short name", "'hidden", false, false],
  ["an export that is not there", "'zz436-mod/no-such-export", false, false],
  ["a module that is not loaded", "'zz436-none/run", false, false],
  ["gensym", "'gensym", true, true],
  ["the primitive of this row", "'intern", true, true],
];

let privateTmp: string;
let privateHome: string;

beforeAll(() => {
  privateTmp = mkdtempSync(join(tmpdir(), "claude-436-tmp-"));
  privateHome = mkdtempSync(join(tmpdir(), "claude-436-home-"));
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

describe("SPEC-436 S-1, S-2: intern", () => {
  test("S-1 intern gives the symbol of a string: the same symbol for the same string, and, for a name that a source writes as one symbol (nil and t excepted), the symbol the source gives for it; a name a source cannot write as one symbol is taken too", () => {
    const { interpreter } = standalone();
    expect(value(interpreter, `(eq (intern "x") 'x)`)).toBe(true);
    expect(value(interpreter, `(eq (intern "x") (intern "x"))`)).toBe(true);
    expect(value(interpreter, `(eq (intern "x") (intern "y"))`)).toBe(false);
    expect(value(interpreter, `(symbolp (intern "x"))`)).toBe(true);
    expect(value(interpreter, `(symbol-name (intern "x"))`)).toBe("x");
    // built at run time from a name read elsewhere
    expect(value(interpreter, `(eq (intern (symbol-name 'car)) 'car)`)).toBe(true);
    expect(value(interpreter, `(eq (intern (string-append "zz" "436-made")) 'zz436-made)`)).toBe(true);
    // a name is read as it is written: no letter changes its case
    expect(value(interpreter, `(eq (intern "X") 'x)`)).toBe(false);
    // a string a source cannot write as one symbol is taken too, and is not what the source gives for its first token
    expect(value(interpreter, `(list (eq (intern "a b") (read-from-string "a b")) (symbol-name (read-from-string "a b")) (eq (intern "a.b") (read-from-string "a.b")) (eq (intern "123") 'x123))`)).toEqual([false, "a", false, false]);
    expect(value(interpreter, `(eq (intern "X") 'X)`)).toBe(true);
    // a name with characters of a symbol that the reader reads too
    expect(value(interpreter, R`(eq (intern "#:G1") '#:G1)`)).toBe(true);
    expect(value(interpreter, `(symbol-name (intern "a b"))`)).toBe("a b");
    // the string may be empty: the symbol then has an empty name
    expect(value(interpreter, `(symbolp (intern ""))`)).toBe(true);
    expect(value(interpreter, `(length (symbol-name (intern "")))`)).toBe(0);
    expect(value(interpreter, `(eq (intern "") (intern ""))`)).toBe(true);
    // what princ writes for two such names: nothing, and the name with its space (GRADE/436/measure-9b.log)
    const printed = cli(["-e", `(princ "[") (princ (intern "")) (princ "]") (princ "\\n") (princ (intern "a b")) (princ "\\n")`]);
    expect(printed).toEqual({ code: 0, out: "[]\na b\nnil\n", err: "" });
  });

  test("S-2 the names nil and t are not symbols here: intern gives a symbol of that name which is not the value; a keyword is the symbol of its name", () => {
    const { interpreter } = standalone();
    expect(value(interpreter, `(symbolp 'nil)`)).toBe(false);
    expect(value(interpreter, `(symbolp 't)`)).toBe(false);
    expect(value(interpreter, `(symbolp (intern "nil"))`)).toBe(true);
    expect(value(interpreter, `(symbol-name (intern "nil"))`)).toBe("nil");
    expect(value(interpreter, `(eq (intern "nil") nil)`)).toBe(false);
    expect(value(interpreter, `(eq (intern "t") t)`)).toBe(false);
    expect(value(interpreter, `(symbolp (intern "t"))`)).toBe(true);
    expect(value(interpreter, `(eq (intern ":key") ':key)`)).toBe(true);
  });

  test("S-3 intern takes exactly one argument and a string", () => {
    const { interpreter } = standalone();
    for (const [expression, expected] of [
      ["(intern)", "RuntimeError: intern requires exactly 1 argument"],
      [R`(intern "a" "b")`, "RuntimeError: intern requires exactly 1 argument"],
      ["(intern 3)", "TypeError: intern requires a string argument"],
      ["(intern 'x)", "TypeError: intern requires a string argument"],
      ["(intern nil)", "TypeError: intern requires a string argument"],
    ] as const) {
      expect({ expression, error: errorWhole(interpreter, expression) }).toEqual({ expression, error: expected });
    }
  });
});

describe("SPEC-436 S-4 to S-8: gensym", () => {
  test("S-4 gensym gives a symbol whose name is #:G and the number of the call for no argument, the prefix and that number for a string; one number a call", () => {
    const { interpreter } = standalone();
    // each call in its own interpreter is the first one: #:G1
    expect(value(interpreter, `(symbol-name (gensym))`)).toBe("#:G1");
    expect(value(interpreter, `(symbolp (gensym))`)).toBe(true);
    // the calls of ONE interpreter, in this order
    const one = standalone().interpreter;
    const names = [`(gensym)`, `(gensym)`, `(gensym "x")`, `(gensym "x")`, `(gensym)`, `(gensym "")`, `(gensym "temp")`].map((call) => value(one, `(symbol-name ${call})`));
    expect(names).toEqual(["#:G1", "#:G2", "#:x3", "#:x4", "#:G5", "#:6", "#:temp7"]);
  });

  test("S-5 two calls of gensym with one prefix give two symbols, the symbol of a prefix is not the symbol of the prefix, and no call gives a name an earlier call of the same interpreter made (a name made before gains a # at its end)", () => {
    const { interpreter } = standalone();
    expect(value(interpreter, `(eq (gensym) (gensym))`)).toBe(false);
    expect(value(interpreter, `(eq (gensym "x") (gensym "x"))`)).toBe(false);
    expect(value(interpreter, `(eq (gensym "x") 'x)`)).toBe(false);
    expect(value(interpreter, `(eq (gensym "gensym") 'gensym)`)).toBe(false);
    // the symbol of gensym IS the symbol of its name (it is not uninterned): intern gives the same one,
    // and a source that writes the name by hand gives it too (a fresh interpreter: the first call)
    const first = standalone().interpreter;
    expect(value(first, `(let ((made (gensym "q"))) (list (symbol-name made) (eq made (intern (symbol-name made))) (eq (intern "#:q1") made)))`)).toEqual(["#:q1", true, true]);
    const second = standalone().interpreter;
    expect(value(second, `(let ((made (gensym))) (list (symbol-name made) (eq made '#:G1)))`)).toEqual(["#:G1", true]);
    // the name is the prefix and the number with nothing between them, and a symbol is its name: the first call with
    // the prefix x1 and the eleventh with the prefix x would give one name, #:x11. The eleventh gains a # at its end
    // (GRADE/436/measure-14.log, section 1)
    const colliding = standalone().interpreter;
    expect(value(colliding, `(symbol-name (defvar zz436-first-of-x1 (gensym "x1")))`)).toBe("#:x11");
    colliding.execute(`(let ((i 0)) (while (< i 9) (gensym "other") (setq i (+ i 1))))`);
    expect(value(colliding, `(let ((eleventh (gensym "x"))) (list (symbol-name eleventh) (eq zz436-first-of-x1 eleventh) (eq eleventh (intern "#:x11#")) (eq eleventh (intern "#:x11"))))`)).toEqual(["#:x11#", false, true, false]);
    expect(value(colliding, `(symbol-name (gensym "x"))`)).toBe("#:x12"); // the number is still that of the call
    // two collisions on one name: one #, then two. Three calls give the name x123: the prefixes x12, x1 and x at
    // the counters 3, 23 and 123
    const twice = standalone().interpreter;
    const fillers = (n: number): void => { twice.execute(`(let ((i 0)) (while (< i ${n}) (gensym "other") (setq i (+ i 1))))`); };
    fillers(2);
    expect(value(twice, `(symbol-name (gensym "x12"))`)).toBe("#:x123");
    fillers(19);
    expect(value(twice, `(symbol-name (gensym "x1"))`)).toBe("#:x123#");
    fillers(99);
    expect(value(twice, `(let ((third (gensym "x"))) (list (symbol-name third) (eq third (intern "#:x123")) (eq third (intern "#:x123#"))))`)).toEqual(["#:x123##", false, false]);
  });

  test("S-6 the errors of gensym: a prefix that is not a string, and another number of arguments than zero or one; a refused call uses no number", () => {
    const { interpreter } = standalone();
    for (const expression of ["(gensym 5)", "(gensym 'x)", "(gensym nil)", "(funcall gensym 5)", "(apply gensym (list 7))"]) {
      expect({ expression, error: errorWhole(interpreter, expression) }).toEqual({ expression, error: 'RuntimeError: "gensym requires a string argument"' }); // the text between the quotes `error` puts on a string
    }
    expect(errorOf(interpreter, `(gensym "a" "b")`)).toBe("lambda expects 0-1 arguments, got 2");
    expect(errorOf(interpreter, `(gensym "a" "b" "c")`)).toBe("lambda expects 0-1 arguments, got 3");
    // three refused calls, each on its own (a program stops at its first error); none uses a number
    const one = standalone().interpreter;
    expect(errorOf(one, "(gensym 5)")).toBe('"gensym requires a string argument"');
    expect(errorOf(one, "(gensym 'x)")).toBe('"gensym requires a string argument"');
    expect(errorOf(one, '(gensym "a" "b")')).toBe("lambda expects 0-1 arguments, got 2");
    expect(value(one, `(symbol-name (gensym "x"))`)).toBe("#:x1"); // the number of the first call that is accepted
  });

  test("S-7 the counter is one by interpreter: each starts at 1, a bare interpreter has no gensym until the library is loaded, and no name of the caller reaches the counter", () => {
    for (let i = 0; i < 3; i += 1) expect(value(standalone().interpreter, `(symbol-name (gensym))`)).toBe("#:G1");
    const bare = new TLispInterpreterImpl();
    expect(bare.builtinsEnv.bindings.has("gensym")).toBe(false);
    loadTlispLibrary(bare);
    expect([value(bare, `(symbol-name (gensym))`), value(bare, `(symbol-name (gensym))`)]).toEqual(["#:G1", "#:G2"]);
    // the names `counter` and `prefix` bound around the call do not reach the closure; a parameter of the
    // caller named prefix is not the prefix of the lambda: the default G is used (GRADE/436/measure-9b.log)
    const { interpreter } = standalone();
    expect(value(interpreter, `(let ((counter 999) (prefix "let")) (list (symbol-name (gensym)) (symbol-name (gensym))))`)).toEqual(["#:G1", "#:G2"]);
    interpreter.execute("(defun zz436-caller (prefix) (symbol-name (gensym)))");
    expect([value(interpreter, `(zz436-caller "p")`), value(interpreter, `(zz436-caller "q")`)]).toEqual(["#:G3", "#:G4"]);
  });

  test("S-8 gensym prints its name: princ and print write #:G1 for the first call of a script", () => {
    const run = cli(["-e", `(princ (gensym)) (princ "\\n") (princ (list (gensym) (gensym "q")))`]);
    expect(run).toEqual({ code: 0, out: "#:G1\n(#:G2 #:q3)nil\n", err: "" }); // princ gives nil, and -e prints the value
    const symbol = cli(["-e", `(princ (intern "x")) (princ "\\n") (princ (symbol-name (gensym "temp")))`]);
    expect(symbol).toEqual({ code: 0, out: "x\n#:temp1nil\n", err: "" });
    const printed = cli(["-e", "(print (gensym))"]);
    expect(printed).toEqual({ code: 0, out: "#:G1\nnil\n", err: "" }); // print writes the name and a newline
  });
});

describe("SPEC-436 S-9, S-10: boundp and fboundp", () => {
  test(`S-9 boundp and fboundp answer for one name whether it has a value and whether it has a function, in the global scope (${TABLE.length} names); a name bound to an async builtin has both`, async () => {
    const { interpreter } = standalone();
    interpreter.execute(NAMES);
    for (const [what, name, bound, fbound] of TABLE) {
      expect({ what, name, boundp: value(interpreter, `(boundp ${name})`), fboundp: value(interpreter, `(fboundp ${name})`) }).toEqual({ what, name, boundp: bound, fboundp: fbound });
    }
    // a name bound to an async builtin has a value and a function: funcall runs its synchronous side, the asynchronous
    // path its other one (GRADE/436/measure-13.log, section 3)
    interpreter.defineAsyncBuiltin("zz436-async", () => Either.right(createNumber(7)), async () => Either.right(createNumber(8)));
    expect(value(interpreter, `(list (boundp 'zz436-async) (fboundp 'zz436-async) (functionp (symbol-value 'zz436-async)) (funcall (symbol-function 'zz436-async)))`)).toEqual([true, true, true, 7]);
    expect(await interpreter.executeAsync("(zz436-async)")).toEqual({ _tag: "Right", right: { type: "number", value: 8 } });
  });

  test("S-10 a binding that a let or a function makes around the call is not seen: the global value answers", () => {
    const { interpreter } = standalone();
    interpreter.execute(NAMES);
    expect(value(interpreter, `(let ((zz436-v 9)) (list (boundp 'zz436-v) (symbol-value 'zz436-v)))`)).toEqual([true, 3]);
    expect(value(interpreter, `(let ((zz436-let 1)) (boundp 'zz436-let))`)).toBe(false);
    expect(value(interpreter, `(let ((car (lambda (x) 'mine))) (list (funcall car 1) (fboundp 'car) (funcall (symbol-function 'car) (list 1))))`)).toEqual(["mine", true, 1]);
    expect(value(interpreter, `(let ((zz436-l (lambda () 1))) (list (boundp 'zz436-l) (fboundp 'zz436-l)))`)).toEqual([false, false]);
    interpreter.execute("(defun zz436-arg (zz436-par) (list (boundp 'zz436-par) (fboundp 'zz436-par) zz436-par))");
    expect(value(interpreter, `(zz436-arg 1)`)).toEqual([false, false, 1]);
  });

  test("S-11 a short name that two modules export and a name a module does not export give no value from the modules (the evaluator calls the first an ambiguous export); a short name that one module exports is bound; an alias that is not the name of its module and a selective import bind their names; a binding of the global scope under such a name is seen", () => {
    const { interpreter } = standalone();
    interpreter.execute(`(defmodule zz436-a (export one) (defvar inner-a 1) (defun one () 'a)) (defmodule zz436-b (export one) (defvar inner-b 2) (defun one () 'b)) (defmodule zz436-c (export only) (defun only () 'c))`);
    expect(value(interpreter, `(list (boundp 'one) (fboundp 'one) (boundp 'only) (fboundp 'only) (boundp 'zz436-a/one) (fboundp 'zz436-b/one))`)).toEqual([false, false, true, true, true, true]);
    expect(errorOf(interpreter, "one")).toBe("Ambiguous module export: one. Require a module alias or use a full module-qualified name.");
    expect(value(interpreter, `(list (boundp 'zz436-a/inner-a) (boundp 'inner-a) (boundp 'inner-b) (boundp 'zz436-a/no-such) (boundp 'none/one))`)).toEqual([false, false, false, false, false]);
    // the two names of one export by their short name: the evaluator gives the function, and so does symbol-function
    expect(value(interpreter, `(list (funcall (symbol-function 'only)) (funcall (symbol-function 'zz436-a/one)) (funcall (symbol-value 'zz436-b/one)))`)).toEqual(["c", "a", "b"]);
    // a binding of the GLOBAL scope under such a short name is seen: the environments answer before the modules
    interpreter.execute(`(defvar one 5) (defvar inner-a 6)`);
    expect(value(interpreter, `(list (boundp 'one) (symbol-value 'one) (fboundp 'one) (boundp 'inner-a) (symbol-value 'inner-a) (boundp 'inner-b) one)`)).toEqual([true, 5, false, true, 6, false, 5]);
    // the module imported under an alias that is not its name: the name through the alias is bound by the alias
    // alone (no public name and no unique export can answer here), and the four read it; a name it does not export
    // through the alias is not
    interpreter.execute(`(require-module "zz436-a" :as zz436-alias)`);
    expect(value(interpreter, `(list (boundp 'zz436-alias/one) (fboundp 'zz436-alias/one) (eq (symbol-value 'zz436-alias/one) (symbol-function 'zz436-alias/one)) (funcall (symbol-function 'zz436-alias/one)) (boundp 'zz436-alias/inner-a) (fboundp 'zz436-alias/inner-a))`)).toEqual([true, true, true, "a", false, false]);
    // a selective import: the short name gives the export of THAT module, where two modules export it and the
    // evaluator alone calls the short name an ambiguous export. The import answers before the definition of the
    // global scope under the same name (GRADE/436/measure-13.log, section 2)
    interpreter.execute(`(require-module "zz436-a" :import (one))`);
    expect(value(interpreter, `(list (boundp 'one) (fboundp 'one) (funcall (symbol-function 'one)) (fboundp 'two) (symbol-value 'inner-a))`)).toEqual([true, true, "a", false, 6]);
  });
});

describe("SPEC-436 S-12, S-13: symbol-value and symbol-function", () => {
  test("S-12 symbol-value gives the value of the name in the global scope: a number, nil, a string, a function, a macro, a keyword, an export of a module", () => {
    const { interpreter } = standalone();
    interpreter.execute(NAMES);
    interpreter.execute(`(defvar zz436-string "s") (defmodule zz436-c (export only) (defun only () 'c))`);
    expect(value(interpreter, `(symbol-value 'zz436-v)`)).toBe(3);
    expect(value(interpreter, `(symbol-value 'zz436-n)`)).toBe(null);
    expect(value(interpreter, `(symbol-value 'zz436-string)`)).toBe("s");
    expect(value(interpreter, `(eq (symbol-value 'car) car)`)).toBe(true);
    expect(value(interpreter, `(eq (symbol-value 'zz436-f) zz436-f)`)).toBe(true);
    expect(value(interpreter, `(eq (symbol-value 'zz436-m) zz436-m)`)).toBe(true); // a macro is a value too
    expect(value(interpreter, `(eq (symbol-value ':key) ':key)`)).toBe(true);
    expect(value(interpreter, `(eq (symbol-value 'zz436-mod/run) (symbol-function 'zz436-mod/run))`)).toBe(true);
    expect(value(interpreter, `(funcall (symbol-value 'only))`)).toBe("c");
    expect(value(interpreter, `(let ((zz436-v 9)) (symbol-value 'zz436-v))`)).toBe(3); // the binding of the let is not seen
  });

  test("S-13 symbol-function gives the function of the name in the global scope; a name bound to another value, to a macro, or to nothing is an error that names the symbol", () => {
    const { interpreter } = standalone();
    interpreter.execute(NAMES);
    expect(value(interpreter, `(eq (symbol-function 'car) car)`)).toBe(true);
    expect(value(interpreter, `(funcall (symbol-function 'car) (list 1 2))`)).toBe(1);
    expect(value(interpreter, `(funcall (symbol-function '+) 1 2)`)).toBe(3);
    expect(value(interpreter, `(eq (symbol-function 'zz436-f) zz436-f)`)).toBe(true);
    expect(value(interpreter, `(symbol-name (funcall (symbol-function 'gensym) "z"))`)).toBe("#:z1");
    interpreter.execute(`(defvar zz436-num 1) (defvar zz436-string "s") (defvar zz436-n nil)`);
    for (const [what, name] of [["a number", "zz436-num"], ["a string", "zz436-string"], ["nil", "zz436-n"], ["a macro", "zz436-m"], ["a name bound nowhere", "zz436-undefined"], ["a special form", "if"]] as const) {
      expect({ what, error: errorOf(interpreter, `(symbol-function '${name})`) }).toEqual({ what, error: `symbol-function: the symbol ${name} has no function` });
    }
    expect(errorOf(interpreter, `(symbol-value 'zz436-undefined)`)).toBe("symbol-value: the symbol zz436-undefined has no value");
    expect(errorOf(interpreter, `(symbol-value 'if)`)).toBe("symbol-value: the symbol if has no value");
    expect(errorOf(interpreter, `(let ((zz436-let 1)) (symbol-value 'zz436-let))`)).toBe("symbol-value: the symbol zz436-let has no value");
  });
});

describe("SPEC-436 S-14 to S-17: the errors, the paths, where the names live", () => {
  test("S-14 the four that take a symbol take exactly one argument and a symbol; the two that miss make an error of the kind RuntimeError, which a handler catches as error", () => {
    const { interpreter } = standalone();
    for (const name of ["boundp", "fboundp", "symbol-value", "symbol-function"]) {
      for (const expression of [`(${name})`, `(${name} 'a 'b)`]) {
        expect({ expression, error: errorWhole(interpreter, expression) }).toEqual({ expression, error: `RuntimeError: ${name} requires exactly 1 argument` });
      }
      // a string, a number and nil are not symbols
      for (const argument of [`"x"`, "5", "nil", "t"]) {
        expect({ expression: `(${name} ${argument})`, error: errorWhole(interpreter, `(${name} ${argument})`) }).toEqual({ expression: `(${name} ${argument})`, error: `TypeError: ${name} requires a symbol argument` });
      }
    }
    expect(errorWhole(interpreter, `(symbol-value 'zz436-unbound)`)).toBe("RuntimeError: symbol-value: the symbol zz436-unbound has no value");
    expect(errorWhole(interpreter, `(symbol-function 'zz436-unbound)`)).toBe("RuntimeError: symbol-function: the symbol zz436-unbound has no function");
    // a handler of condition-case catches them, as it catches any error: there is no condition of their own;
    // the handler is given the message of the error alone
    expect(value(interpreter, `(condition-case e (symbol-value 'zz436-unbound) (error (e) (list 'caught e)))`)).toEqual(["caught", "symbol-value: the symbol zz436-unbound has no value"]);
    expect(value(interpreter, `(condition-case e (symbol-function 'zz436-unbound) (error (e) e))`)).toBe("symbol-function: the symbol zz436-unbound has no function");
    expect(value(interpreter, `(condition-case e (boundp 'zz436-unbound) (error (e) 'not-reached))`)).toBe(false);
  });

  test("S-15 a question that finds nothing leaves no error behind: tlisp-last-error stays as it was, and one that was there stays", () => {
    const fresh = standalone().interpreter;
    expect(lastError(fresh)).toBe(null);
    fresh.execute(NAMES);
    fresh.execute("(boundp 'zz436-none) (fboundp 'zz436-none) (boundp 'zz436-mod/no-such-export) (boundp 'no-such-436/run) (boundp 'run)");
    expect(lastError(fresh)).toBe(null);
    const { interpreter } = standalone();
    interpreter.execute("(+ 1 zz436-boom)");
    const before = lastError(interpreter);
    expect(String(before)).toContain("Undefined symbol: zz436-boom");
    interpreter.execute("(boundp 'zz436-none) (fboundp 'zz436-none)");
    expect(lastError(interpreter)).toBe(before);
    // the error of symbol-value is an error like another: it is the last one after it
    interpreter.execute("(symbol-value 'zz436-none)");
    expect(String(lastError(interpreter))).toContain("symbol-value: the symbol zz436-none has no value");
  });

  test("S-16 the five errors an evaluation makes of a name keep their variant and their message: a lookup that asks does not change them, and each question before them leaves the last error as it was", () => {
    const { interpreter } = standalone();
    interpreter.execute(`(defmodule zz436-a (export one) (defvar inner-a 1) (defun one () 1)) (defmodule zz436-b (export one) (defun one () 2))`);
    /** A question on NAME: its answer, after the row has read that the last error is the same before and after it. */
    const quietQuestion = (name: string): unknown => {
      const before = lastError(interpreter);
      const answer = value(interpreter, `(boundp '${name})`);
      expect({ name, lastErrorAfter: lastError(interpreter) }).toEqual({ name, lastErrorAfter: before });
      return answer;
    };
    for (const [name, expression, message] of [
      ["zz436-none", "zz436-none", "Undefined symbol: zz436-none"],
      ["zz436-none", "(zz436-none 1)", "Undefined symbol: zz436-none"],
      ["zz436-a/no-such-export", "(zz436-a/no-such-export)", "Undefined symbol: zz436-a/no-such-export"],
      ["no-such-436/run", "(no-such-436/run)", "Undefined symbol: no-such-436/run"],
      ["one", "one", "Ambiguous module export: one. Require a module alias or use a full module-qualified name."],
      ["zz436-a/inner-a", "zz436-a/inner-a", "Undefined symbol: zz436-a/inner-a"], // no alias of that module is imported here
    ] as const) {
      // the question is made first: it answers nil and makes no error
      expect({ name, boundp: quietQuestion(name) }).toEqual({ name, boundp: false });
      expect({ expression, error: errorWhole(interpreter, expression) }).toEqual({ expression, error: `UndefinedSymbol: ${message}` });
    }
    expect(value(interpreter, `(zz436-a/one)`)).toBe(1);
    // the errors of the path of an ALIAS. The module is imported under an alias: a name it does not export
    interpreter.execute(`(require-module "zz436-a" :as zz436-alias)`);
    expect({ name: "zz436-alias/inner-a", boundp: quietQuestion("zz436-alias/inner-a") }).toEqual({ name: "zz436-alias/inner-a", boundp: false });
    expect(errorWhole(interpreter, "zz436-alias/inner-a")).toBe("UndefinedSymbol: Symbol 'inner-a' not exported from module 'zz436-a'");
    // the third: a module that exports a name it does not define, imported under an alias
    interpreter.execute(`(defmodule zz436-ghost (export one) (defun other () 'other)) (require-module "zz436-ghost" :as zz436-ghost-alias)`);
    expect({ name: "zz436-ghost-alias/one", boundp: quietQuestion("zz436-ghost-alias/one") }).toEqual({ name: "zz436-ghost-alias/one", boundp: false });
    expect(errorWhole(interpreter, "zz436-ghost-alias/one")).toBe("UndefinedSymbol: Exported symbol 'one' not found in module 'zz436-ghost' environment");
    // the registry marks the imported module failed (what the loader does when a module does not load): its export is
    // bound nowhere, an evaluation of the name is the error of a module not loaded, and the question before it
    // leaves the last error as it was
    (interpreter.moduleRegistry as unknown as { setFailed(name: string): void }).setFailed("zz436-a");
    const before = lastError(interpreter);
    expect(String(before)).toContain("Exported symbol 'one' not found in module 'zz436-ghost' environment"); // the last error is that of the evaluation just above
    expect(value(interpreter, `(list (boundp 'zz436-alias/one) (fboundp 'zz436-alias/one))`)).toEqual([false, false]);
    expect(lastError(interpreter)).toBe(before);
    expect(errorWhole(interpreter, "zz436-alias/one")).toBe("UndefinedSymbol: Module 'zz436-a' not loaded (referenced as 'zz436-alias')");
  });

  test("S-17 the five primitives are bound in the environment of the builtins of a bare interpreter, with a docstring and their parameter, and an evaluator made without an interpreter has them not; gensym is bound there by the library; a definition of the global scope hides a name there only", () => {
    // an evaluator made by createEvaluatorWithBuiltins() alone has no interpreter: neither of its environments has
    // the five (car is there: the environments are the ones of the builtins)
    const alone = createEvaluatorWithBuiltins();
    for (const name of FIVE) expect({ name, builtins: alone.builtinsEnv.lookup(name)?.type, global: alone.env.lookup(name)?.type }).toEqual({ name, builtins: undefined, global: undefined });
    expect(alone.builtinsEnv.lookup("car")?.type).toBe("function");
    const bare = new TLispInterpreterImpl();
    const PARAMETER: Record<string, string[]> = { intern: ["string"], boundp: ["symbol"], fboundp: ["symbol"], "symbol-value": ["symbol"], "symbol-function": ["symbol"] };
    for (const name of FIVE) {
      const defined = bare.builtinsEnv.bindings.get(name);
      expect({ name, parameters: (defined as { parameters?: string[] } | undefined)?.parameters }).toEqual({ name, parameters: PARAMETER[name] });
      expect({ name, type: defined?.type, own: typeof (defined as { value?: unknown } | undefined)?.value, documented: typeof (defined as { docstring?: unknown } | undefined)?.docstring, global: bare.globalEnv.bindings.has(name) }).toEqual({ name, type: "function", own: "function", documented: "string", global: false });
      expect(bare.globalEnv.lookup(name)).toBe(defined);
    }
    expect(bare.builtinsEnv.bindings.has("gensym")).toBe(false);
    loadTlispLibrary(bare);
    const gensym = bare.builtinsEnv.bindings.get("gensym");
    expect({ type: gensym?.type, parameters: (gensym as { parameters?: string[] } | undefined)?.parameters, documented: typeof (gensym as { docstring?: unknown } | undefined)?.docstring, global: bare.globalEnv.bindings.has("gensym") }).toEqual({ type: "function", parameters: ["prefix"], documented: "string", global: false });
    // before any definition hides a name: the first call of gensym in this interpreter
    bare.execute(`(defvar zz436-seen 1)`);
    expect(value(bare, `(list (boundp 'zz436-seen) (intern "x") (eq (gensym "g") '#:g1))`)).toEqual([true, "x", true]);
    // a definition of the global scope hides a name for the global scope
    bare.execute(`(defun intern (x) 'mine-intern) (defvar boundp 5) (defvar gensym 'mine-gensym)`);
    expect(value(bare, `(list (intern "x") boundp gensym (fboundp 'intern) (funcall (symbol-value 'intern) 1) (fboundp 'boundp) (eq (symbol-value 'gensym) 'mine-gensym) (fboundp 'gensym))`)).toEqual(["mine-intern", 5, "mine-gensym", true, "mine-intern", false, true, false]);
    expect(errorOf(bare, `(symbol-function 'gensym)`)).toBe("symbol-function: the symbol gensym has no function");
    expect(errorOf(bare, `(boundp 'zz436-seen)`)).toBe("Cannot call non-function: number"); // at the top level the name boundp is a number now
    // a module still sees the ones of the builtins: its environment is a child of that one
    bare.execute(`(defmodule zz436-hidden (export run) (defun run () (list (intern "x") (eq (intern "y") 'y) (symbol-name (gensym "m")) (fboundp 'car))))`);
    expect(value(bare, `(zz436-hidden/run)`)).toEqual(["x", true, "#:m2", true]); // not mine-intern, not mine-gensym; the second call of gensym
    // the standalone: apropos sees the six
    const { interpreter } = standalone();
    expect(value(interpreter, `(apropos "bound")`)).toEqual(["boundp", "fboundp"]);
    expect(value(interpreter, `(apropos "gensym")`)).toEqual(["gensym"]);
    expect(value(interpreter, `(apropos "intern")`)).toEqual(["intern"]);
    for (const name of SIX) expect(interpreter.globalEnv.lookup(name)).toBe(interpreter.builtinsEnv.bindings.get(name));
  });

  test("S-18 the reach: funcall, apply and mapcar take the six names; a module calls the six; the entry point reads a name from its arguments", () => {
    const { interpreter } = standalone();
    interpreter.execute(NAMES);
    expect(value(interpreter, `(list (funcall 'intern "x") (apply 'intern (list "y")) (mapcar 'intern (list "a" "b")))`)).toEqual(["x", "y", ["a", "b"]]);
    expect(value(interpreter, `(symbol-name (funcall 'gensym "p"))`)).toBe("#:p1");
    expect(value(interpreter, `(symbol-name (apply 'gensym (list "q")))`)).toBe("#:q2");
    expect(value(interpreter, `(mapcar 'symbol-name (mapcar 'gensym (list "r" "s")))`)).toEqual(["#:r3", "#:s4"]);
    expect(value(interpreter, `(list (funcall 'boundp 'car) (apply 'boundp (list 'car)) (mapcar 'boundp (list 'car 'zz436-v 'if)))`)).toEqual([true, true, [true, true, false]]);
    expect(value(interpreter, `(list (funcall 'fboundp 'car) (apply 'fboundp (list 'if)) (mapcar 'fboundp (list 'car 'zz436-v)))`)).toEqual([true, false, [true, false]]);
    expect(value(interpreter, `(list (eq (funcall 'symbol-value 'car) car) (eq (apply 'symbol-value (list 'car)) car) (mapcar 'symbol-value (list 'zz436-v)))`)).toEqual([true, true, [3]]);
    expect(value(interpreter, `(list (eq (funcall 'symbol-function 'car) car) (eq (apply 'symbol-function (list 'car)) car) (funcall (nth 0 (mapcar 'symbol-function (list 'car))) (list 5)))`)).toEqual([true, true, 5]);
    // a module calls each of the six names itself
    interpreter.execute(`(defmodule zz436-direct (export run) (defun run () (list (eq (intern "x") 'x) (symbolp (gensym "d")) (boundp 'car) (fboundp 'if) (eq (symbol-value 'car) car) (funcall (symbol-function 'car) (list 7)))))`);
    expect(value(interpreter, `(zz436-direct/run)`)).toEqual([true, true, true, false, true, 7]);
    // the entry point: a script reads a name from its own arguments and calls the function of that name
    const run = cli(["-e", `(princ (funcall (symbol-function (intern (nth 0 (list "car")))) (list 1 2)))`]);
    expect(run).toEqual({ code: 0, out: "1nil\n", err: "" });
    writeFileSync(join(privateTmp, "script-436.tlisp"), `(princ (mapcar 'symbol-name (mapcar 'intern (command-line-args))))\n`); // the names of the symbols of its arguments
    const script = cli([join(privateTmp, "script-436.tlisp"), "car", "zz"]);
    expect(script).toEqual({ code: 0, out: "(\"car\" \"zz\")", err: "" }); // princ of a list writes a string between quotes, as print does
  }, 30000);

  test("S-19 the asynchronous path of the evaluator: the six names answer what is expected of them, for a value and for an error, as the synchronous path does", async () => {
    // one fresh interpreter for each path, set up the same way: gensym counts its calls by interpreter
    const fresh = (): TLispInterpreterImpl => { const { interpreter } = standalone(); interpreter.execute(NAMES); return interpreter; };
    const plainOf = (v: TLispValue): unknown => v.type === "list" ? (v.value as TLispValue[]).map(plainOf) : v.type === "nil" ? null : "value" in v ? v.value : v;
    const text = (result: Either<unknown, TLispValue>): string => {
      if (Either.isRight(result)) return JSON.stringify(plainOf(result.right));
      const e = result.left as { message: string; diagnostic?: { primarySpan?: { start: { line: number; column: number } } } };
      return `ERROR ${e.message} at ${e.diagnostic?.primarySpan ? `${e.diagnostic.primarySpan.start.line}:${e.diagnostic.primarySpan.start.column}` : "no place"}`;
    };
    // the expected answer is written beside each expression: both paths are read against it, never one
    // against the other (two paths that fail the same way would pass a comparison of the two)
    const both = async (expression: string, expected: string): Promise<void> => {
      const async = text(await fresh().executeAsync(expression));
      const sync = text(fresh().execute(expression));
      expect({ expression, async, sync, expected }).toEqual({ expression, async: expected, sync: expected, expected });
    };
    await both(`(eq (intern "x") 'x)`, "true");
    await both(`(symbol-name (gensym "async"))`, '"#:async1"');
    await both(`(boundp 'car)`, "true");
    await both(`(fboundp 'if)`, "false");
    await both(`(eq (symbol-value 'car) car)`, "true");
    await both(`(eq (symbol-function 'car) car)`, "true");
    await both(`(intern 5)`, "ERROR intern requires a string argument at no place");
    await both(`(boundp)`, "ERROR boundp requires exactly 1 argument at no place");
    await both(`(fboundp "car")`, "ERROR fboundp requires a symbol argument at no place");
    await both(`(symbol-value 'zz436-none)`, "ERROR symbol-value: the symbol zz436-none has no value at no place");
    await both(`(symbol-function 'zz436-none)`, "ERROR symbol-function: the symbol zz436-none has no function at no place");
    await both(`(gensym 5)`, 'ERROR "gensym requires a string argument" at no place');
    await both(`zz436-unbound-async`, "ERROR Undefined symbol: zz436-unbound-async at 0:0"); // an evaluation that fails still makes its own error, with its place
  });

  test("S-20 (doc 'name) gives the docstring of each of the six; its first line is its signature, and the sentences named for each are in it", () => {
    const { interpreter } = standalone();
    const expected: Record<string, string[]> = {
      intern: ["intern (string)", "Give the symbol whose name is STRING", "Two calls with the same string give the same symbol", "A source that writes the whole string as one symbol gives the same symbol", "the names nil and t excepted", "Any string is taken, an empty one too"],
      gensym: ["gensym (prefix)", "Give a symbol whose name is #:G and the number of the call", "The number is 1 for the first call in an interpreter", "No call gives a name an earlier call of the same interpreter made", "the name gains a # at its end", "is not uninterned as in Common Lisp", "when that name reads as one symbol", "must be a string; another value is an error"],
      boundp: ["boundp (symbol)", "has a value in the global scope", "(boundp 'car) gives t"],
      fboundp: ["fboundp (symbol)", "has a function in the global scope", "(fboundp 'if) gives nil", "a name bound to a macro gives nil"],
      "symbol-value": ["symbol-value (symbol)", "Give the value SYMBOL has in the global scope", "it names SYMBOL"],
      "symbol-function": ["symbol-function (symbol)", "Give the function bound to SYMBOL in the global scope", "it names SYMBOL"],
    };
    for (const [name, [head, ...sentences]] of Object.entries(expected)) {
      const doc = String(value(interpreter, `(doc '${name})`));
      expect({ name, head: doc.split("\n")[0] }).toEqual({ name, head });
      expect(doc).not.toContain("no docstring");
      for (const sentence of sentences) expect({ name, has: doc.includes(sentence) }).toEqual({ name, has: true });
      const docstring = (interpreter.builtinsEnv.bindings.get(name) as { docstring?: string }).docstring ?? "";
      // the page of `doc` is the signature, a newline, the docstring of the function value; the four that take a
      // symbol say that a binding around the call is not seen, and the two others do not
      expect({ name, whole: doc, last: docstring.trimEnd().endsWith("."), notSeen: docstring.includes("is not seen") }).toEqual({ name, whole: `${head}\n${docstring}`, last: true, notSeen: !["gensym", "intern"].includes(name) });
    }
  });
});

describe("SPEC-436 S-21: the editor", () => {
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
    if (x.type === "function" || x.type === "macro") return `<${x.type}>`;
    if (x.type === "symbol") return `SYM ${x.value}`;
    if ("value" in x) return x.value;
    return v;
  };
  const ev = (ed: EditorFixture["editor"], form: string): unknown => plain(ed.getInterpreter().execute(form));
  const helpText = (ed: EditorFixture["editor"]): string => String(ev(ed, '(progn (buffer-switch "*Help*") (buffer-text))'));
  const page = (ed: EditorFixture["editor"], call: string): string => {
    expect({ call, answer: ev(ed, call) }).toEqual({ call, answer: "*Help*" });
    return helpText(ed);
  };

  /** The examples and the related names of the five entries of the table, as `src/editor/api/documentation.ts` writes them. */
  const ENTRY: Record<string, { examples: string[]; related: string[] }> = {
    intern: { examples: [R`(eq (intern "x") 'x)  ; gives t`, R`(eq (intern "x") (intern "x"))  ; gives t`], related: ["gensym", "boundp", "symbol-value", "symbol-function", "symbol-name"] },
    boundp: { examples: [R`(boundp 'car)  ; gives t`, R`(boundp 'zz-no-such-name)  ; gives nil`], related: ["fboundp", "symbol-value", "intern", "gensym"] },
    fboundp: { examples: [R`(fboundp 'car)  ; gives t`, R`(fboundp 'if)  ; gives nil`], related: ["boundp", "symbol-function", "intern", "gensym"] },
    "symbol-value": { examples: [R`(symbol-value 'zz-no-such-name)  ; is an error`, R`(if (boundp 'zz-no-such-name) (symbol-value 'zz-no-such-name) nil)  ; gives nil`], related: ["boundp", "symbol-function", "intern", "gensym"] },
    "symbol-function": { examples: [R`(funcall (symbol-function 'car) (list 1 2))  ; gives 1`, R`(if (fboundp 'zz-no-such-name) (symbol-function 'zz-no-such-name) nil)  ; gives nil`], related: ["fboundp", "symbol-value", "intern", "gensym"] },
  };

  test("S-21 the editor has the six names: each shows its docstring and its parameter on its page; the five primitives have their entry in the table, with its Related and its Examples on the page; gensym shows the lambda of the library", async () => {
    const { editor } = await open();
    try {
      for (const name of SIX) {
        const data = ev(editor, `(hashmap-get (describe-function-data "${name}") "docstring")`);
        expect({ name, documented: typeof data === "string" && data !== "No documentation available" }).toEqual({ name, documented: true });
        expect({ name, own: ev(editor, `(documentation '${name})`) }).toEqual({ name, own: data });
      }
      // the page shows the docstring: the block between the signature line and the next section IS the docstring, line
    // for line (the page puts brackets around a name that holds a hyphen: they are taken off). The block is read, not
    // the whole page: the Source section of gensym holds its docstring a second time (GRADE/436/measure-14b.log)
    const docBlock = (name: string): string => {
      const lines = page(editor, `(describe-function "${name}")`).split("\n");
      const signature = lines.findIndex((line) => line.includes(name) && line.includes("("));
      const end = lines.findIndex((line, at) => at > signature && line.startsWith("— "));
      return lines.slice(signature + 1, end).join("\n").replaceAll("[", "").replaceAll("]", "").trim();
    };
    for (const name of SIX) {
      expect({ name, block: docBlock(name), docstring: String(ev(editor, `(documentation '${name})`)) }).toEqual({ name, block: String(ev(editor, `(documentation '${name})`)), docstring: String(ev(editor, `(documentation '${name})`)) });
    }
      // the signature line of each: a name that holds a hyphen is in brackets, as on every page
      const head = (name: string): string[] => page(editor, `(describe-function "${name}")`).split("\n").slice(0, 3);
      expect(head("gensym")).toEqual(["Function: gensym", "", "gensym (prefix)"]);
      expect(head("intern")).toEqual(["Function: intern", "", "intern (string)"]);
      expect(head("boundp")).toEqual(["Function: boundp", "", "boundp (symbol)"]);
      expect(head("fboundp")).toEqual(["Function: fboundp", "", "fboundp (symbol)"]);
      expect(head("symbol-value")).toEqual(["Function: symbol-value", "", "[symbol-value] (symbol)"]);
      expect(head("symbol-function")).toEqual(["Function: symbol-function", "", "[symbol-function] (symbol)"]);
      // the entry of the table: the signature, and the same docstring as the function value
      for (const [name, signature] of [["intern", "(intern string)"], ["boundp", "(boundp symbol)"], ["fboundp", "(fboundp symbol)"], ["symbol-value", "(symbol-value symbol)"], ["symbol-function", "(symbol-function symbol)"]] as const) {
        const entry = getDocumentation(name);
        expect({ name, found: entry !== null, signature: entry?.signature, same: entry?.description === ev(editor, `(hashmap-get (describe-function-data "${name}") "docstring")`) }).toEqual({ name, found: true, signature, same: true });
        expect({ name, category: entry?.category, examples: entry?.examples, related: entry?.related }).toEqual({ name, category: "eval", examples: ENTRY[name]!.examples, related: ENTRY[name]!.related });
      }
      expect(getDocumentation("gensym")).toBeNull(); // a function written in T-Lisp: its docstring is in its definition
      // the Source section: the five primitives are functions of TypeScript; gensym is the lambda the library binds
      for (const name of FIVE) {
        expect({ name, source: page(editor, `(describe-function "${name}")`).includes("— Source —  a function of TypeScript") }).toEqual({ name, source: true });
      }
      const all = page(editor, '(describe-function "gensym")');
      expect({ source: all.includes("— Source —  <embedded:tlisp-library>:"), lambda: all.includes('(lambda (&optional (prefix "G"))'), made: all.includes("(while (member name made)") && all.includes("(setq made (cons name made))"), intern: all.includes("(intern name)") }).toEqual({ source: true, lambda: true, made: true, intern: true });
      // the page of each of the five shows the Related and the Examples of its entry; a name that holds a
      // hyphen is in brackets in the line of the related names
      for (const name of FIVE) {
        const all = page(editor, `(describe-function "${name}")`);
        const relatedLine = all.split("\n").find((line) => line.startsWith("Related: "))?.replaceAll("[", "").replaceAll("]", "") ?? "NO LINE OF RELATED NAMES";
        expect({ name, sections: all.includes("— Related —") && all.includes("— Examples —"), related: relatedLine, examples: ENTRY[name]!.examples.map((e) => all.includes(e)) }).toEqual({ name, sections: true, related: `Related: ${ENTRY[name]!.related.join(", ")}`, examples: ENTRY[name]!.examples.map(() => true) });
      }
    } finally { fixture?.dispose(); fixture = undefined; }
  });

  test("S-21 in the editor the names answer for the names of the editor: a function a module exports by its short name, the primitive car, and a binding of a let that is not seen", async () => {
    const { editor } = await open();
    try {
      editor.getInterpreter().execute('(progn (require-module "editor/commands/describe") t)');
      expect({ fboundp: ev(editor, "(fboundp 'describe-function)"), boundp: ev(editor, "(boundp 'describe-function)"), car: ev(editor, "(funcall (symbol-function 'car) (list 1 2))"), if: ev(editor, "(fboundp 'if)"), intern: ev(editor, `(eq (intern "x") 'x)`), gensym: ev(editor, "(symbol-name (gensym))"), let: ev(editor, "(let ((car (lambda (x) 'mine))) (funcall (symbol-function 'car) (list 1)))") }).toEqual({ fboundp: true, boundp: true, car: 1, if: false, intern: true, gensym: "#:G1", let: 1 });
    } finally { fixture?.dispose(); fixture = undefined; }
  });

  test("S-21 gensym is a variable of the environment of the builtins whose value is a function: its page of variable says so, and describe-variables-list does not name it", async () => {
    const { editor } = await open();
    try {
      expect(page(editor, '(describe-variable "gensym")').split("\n").slice(0, 3)).toEqual(["Variable: gensym", "", "gensym is #<function anonymous>"]);
      expect((ev(editor, "(describe-variables-list)") as string[]).includes("gensym")).toBe(false);
    } finally { fixture?.dispose(); fixture = undefined; }
  });

  test("S-21 no docstring of the six holds a word of a recorded page of apropos: the pages of `form` and of `terminal` have no row of the six", async () => {
    const { editor } = await open();
    try {
      editor.getInterpreter().execute('(progn (require-module "editor/commands/describe") t)');
      for (const name of SIX) {
        const documented = ev(editor, `(documentation '${name})`);
        const docstring = typeof documented === "string" ? documented : "";
        // the witness of the row: the six have a docstring in the editor (on the code of main they have none)
        expect({ name, documented: docstring.length > 0 }).toEqual({ name, documented: true });
        // the page of apropos-documentation for a word lists each callable whose docstring holds it; `form` and
        // `terminal` are recorded pages (test/unit/special-forms-428.test.ts, S-8; test/fixtures/help-428)
        expect({ name, words: docstring.match(/\b(form|window|describe|terminal)\b/gi) }).toEqual({ name, words: null });
      }
      for (const word of ["form", "terminal"]) {
        const rows = page(editor, `(editor/commands/describe/apropos-documentation-run "${word}")`).split("\n");
        expect({ word, rowsOfTheSix: rows.filter((line) => SIX.some((name) => line === `${name}  (function)` || line === `[${name}]  (function)`)) }).toEqual({ word, rowsOfTheSix: [] });
      }
    } finally { fixture?.dispose(); fixture = undefined; }
  });
});

describe("SPEC-436 S-22, S-23: the manual and the build", () => {
  test("S-22 the manual has a section Symbols with the six entries, tlisp.info has them, the manual has nine lines with the word defun (the count that S-17 of eval-435 records), and four sentences of the paragraph on Common Lisp are read (the integer that gensym takes, a variable of defvar under a let, the package of intern, two prefixes that give one name)", () => {
    const manual = readFileSync(join(ROOT, "docs/tmax/tlisp.texinfo"), "utf8");
    const at = manual.indexOf("@section Symbols");
    expect(at).toBeGreaterThan(0);
    const section = manual.slice(at, manual.indexOf("\n@section Code as Data\n", at));
    const texinfo = ["@deffn Function intern string", "@deffn Function gensym @r{[}prefix@r{]}", "@deffn Function boundp symbol", "@deffn Function fboundp symbol", "@deffn Function symbol-value symbol", "@deffn Function symbol-function symbol"];
    const info = readFileSync(join(ROOT, "docs/tmax/tlisp.info"), "utf8");
    const from = info.indexOf("Node: Standard Library,");
    const to = info.indexOf("Node: Macro System,", from);
    expect(from).toBeGreaterThan(0);
    expect(to).toBeGreaterThan(from);
    const between = info.slice(from, to);
    const infoEntries = ["-- Function: intern string", "-- Function: gensym [prefix]", "-- Function: boundp symbol", "-- Function: fboundp symbol", "-- Function: symbol-value symbol", "-- Function: symbol-function symbol"];
    for (const [i, entry] of texinfo.entries()) {
      expect({ entry, texinfo: section.split(entry).length - 1, info: between.split(infoEntries[i]!).length - 1 }).toEqual({ entry, texinfo: 1, info: 1 });
    }
    // the page of helpgrep-run defun is a recorded page: the lines of THIS manual (tlisp.texinfo) that hold
    // the word are the nine of main and the one line of #805, which names eval-defun among the commands that
    // evaluate T-Lisp: ten. (The other lines #805 added stand in tmax.texinfo, which helpgrep of the editor
    // reads: its row is in special-forms-428.)
        // #839 p3 adds its two lines (the entry of session-defined-names in the reference: a @code{defun} on one,
    // eval-defun on the next): twelve, counted in the file.
expect(manual.split("\n").filter((line) => line.includes("defun")).length).toBe(12);
    expect(section).not.toContain("defun");
    // the paragraph marks what is built and not decided
    expect(/are built and not decided\./.test(between)).toBe(true);
    expect(/The six names in the\s+editor, the counter that starts at 1/.test(section)).toBe(true);
    // the paragraph on Common Lisp says what sbcl answers (GRADE/436/measure-3-sbcl.log, measure-4-sbcl.log)
    expect(/Its @code\{gensym\} takes an\s+integer too: @code\{\(gensym 5\)\} gives\s+@code\{#:G5\} there/.test(section)).toBe(true);
    expect(/A\s+variable of @code\{defvar\}\s+bound by a @code\{let\} around the call is seen by @code\{symbol-value\}\s+there/.test(section)).toBe(true);
    expect(/Its @code\{intern\}\s+takes a package as a second argument; here it takes one argument\./.test(section)).toBe(true);
    expect(/Two of its prefixes can give\s+one name there too, and it gives two symbols; here the second name gains\s+a @code\{#\}\./.test(section)).toBe(true);
    expect(section.includes("takes a symbol too")).toBe(false);
    expect(section.includes("seven points")).toBe(false);
  });

  test("S-23 the script build:tlisp names no asset, and the library is a text of TypeScript (the binary is seen by the live proof)", () => {
    const scripts = (JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { scripts: Record<string, string> }).scripts;
    expect(scripts["build:tlisp"]).not.toContain("--asset");
    expect(typeof TLISP_LIBRARY_SOURCE).toBe("string");
    expect(TLISP_LIBRARY_SOURCE).toContain("(defvar gensym (let ((counter 0) (made (list)))");
    expect(TLISP_LIBRARY_SOURCE).not.toContain("defmodule");
  });
});
