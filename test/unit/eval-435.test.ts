/**
 * @file eval-435.test.ts
 * @description SPEC-435: code as data at run time. `eval`, `read-from-string` and `expand-macro-call`
 * are primitives of TypeScript in the BASE environment, so both profiles have them; `macroexpand-1`
 * and `macroexpand` are written in T-Lisp over the primitive, in the library file of SPEC-434. The
 * rows read an interpreter of the standalone profile in process; S-11 runs the real entry point
 * (src/tlisp/cli.ts) in a child process, with a private TMPDIR, a private HOME and a private
 * socket; S-14 to S-16 read an Editor. The list of the callables of the editor is
 * `test/unit/command-docstrings-429.test.ts` (S-3, S-4), the page of apropos-documentation for
 * `form` is `test/unit/special-forms-428.test.ts` (S-8), and the library is
 * `test/unit/tlisp-library-434.test.ts` (S-16).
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
import { createEditorFixture, type EditorFixture } from "../helpers/editor-fixture.ts";
import { getDocumentation } from "../../src/editor/api/documentation.ts";

const ROOT = join(import.meta.dir, "../..");
const R = String.raw;
const FIVE = ["eval", "expand-macro-call", "macroexpand", "macroexpand-1", "read-from-string"];

/** A fresh interpreter of the standalone profile. */
function standalone(): { interpreter: TLispInterpreterImpl } {
  return { interpreter: createStandaloneInterpreter({ allowShell: false }) };
}

/** The value EXPRESSION gives, as a plain value: a list becomes an array, nil becomes null. Fails when it gives an error. */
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

/** The error EXPRESSION gives, whole: its variant and the primary span of its diagnostic, or null when it has none. */
function located(interpreter: TLispInterpreterImpl, expression: string): { variant: string; message: string; primary: unknown } {
  const result = interpreter.execute(expression);
  if (Either.isRight(result)) throw new Error(`expected an error, got ${JSON.stringify(result.right)}: ${expression}`);
  const span = result.left.diagnostic?.primarySpan;
  return {
    variant: result.left.variant,
    message: result.left.message,
    primary: span ? { line: span.start.line, column: span.start.column, source: span.source ? { origin: span.source.identity.origin, module: span.source.identity.module, text: span.source.text } : null } : null,
  };
}

/** Four macros of the tests: `zz435-inner` multiplies by ten, `zz435-outer` expands to a call of the inner one,
 *  `zz435-nothing` expands to nil and `zz435-broken` fails when it runs. */
const MACROS = `(defmacro zz435-inner (x) (list '* x 10))
(defmacro zz435-outer (x) (list 'zz435-inner x))
(defmacro zz435-nothing () nil)
(defmacro zz435-broken () (car 1))`;

let privateTmp: string;
let privateHome: string;

beforeAll(() => {
  privateTmp = mkdtempSync(join(tmpdir(), "claude-435-tmp-"));
  privateHome = mkdtempSync(join(tmpdir(), "claude-435-home-"));
});

afterAll(() => {
  rmSync(privateTmp, { recursive: true, force: true });
  rmSync(privateHome, { recursive: true, force: true });
});

/** The entry point, as bin/tlisp runs it. Its working folder is the private TMPDIR. */
function cli(args: string[], stdin?: string): { code: number | null; out: string; err: string } {
  const result = Bun.spawnSync({
    cmd: [process.execPath, join(ROOT, "src/tlisp/cli.ts"), ...args],
    cwd: privateTmp,
    env: { ...process.env, HOME: privateHome, TMPDIR: privateTmp, TMAX_SOCKET: join(privateTmp, "s"), TLISP_PATH: privateTmp },
    stdin: stdin === undefined ? "ignore" : Buffer.from(stdin),
    stdout: "pipe",
    stderr: "pipe",
    timeout: 20000,
  });
  const decode = (bytes: Uint8Array): string => new TextDecoder().decode(bytes);
  return { code: result.exitCode, out: decode(result.stdout), err: decode(result.stderr) };
}

describe("SPEC-435 S-1 to S-3: read-from-string", () => {
  test("S-1 the first form of a string is given as data: what a quoted form gives for the same text", () => {
    const { interpreter } = standalone();
    // the text read, and the same text quoted in a source: `equal` holds for each
    const forms = ["(+ 1 2)", "(* 2 3.5)", "(a (b c) d)", "'(a b)", "''x", "(quote (1 2))", "(if t (progn 1 2) nil)", "()", "t", "nil", "42", "-7", '"a b"', "(zz (unbound) 1)", "`(a ,b)"];
    for (const source of forms) {
      expect({ source, equal: value(interpreter, `(equal (read-from-string ${JSON.stringify(source)}) '${source})`) }).toEqual({ source, equal: true });
    }
    expect(value(interpreter, `(read-from-string "42")`)).toBe(42);
    expect(value(interpreter, `(read-from-string "t")`)).toBe(true);
    expect(value(interpreter, `(read-from-string "nil")`)).toBe(null);
    expect(value(interpreter, `(read-from-string "sym")`)).toBe("sym");
    expect(value(interpreter, R`(read-from-string "\"a\nb\"")`)).toBe("a\nb");
  });

  test("S-1 the head of the form is the symbol quote, as in a source; the value of the form read is the value of the form written", () => {
    const { interpreter } = standalone();
    expect(value(interpreter, `(symbol-name (nth 0 (read-from-string "'x")))`)).toBe("quote");
    expect(value(interpreter, `(length (read-from-string "'x"))`)).toBe(2);
    expect(value(interpreter, `(length (read-from-string "()"))`)).toBe(0);
    expect(value(interpreter, `(eval (read-from-string "'(1 2)"))`)).toEqual([1, 2]);
    expect(value(interpreter, `(eval (read-from-string "(+ 1 2)"))`)).toBe(3);
  });

  test("S-2 the text after the first form is ignored: a second form, a list that is not closed, a closing parenthesis, a comment, a text that does not read", () => {
    const { interpreter } = standalone();
    // a list of three elements in each first form, read whole: the text after it changes nothing
    for (const [source, form] of [["(+ 1 2) (* 3 4)", "(+ 1 2)"], ["(+ 1 2) (3", "(+ 1 2)"], ["(+ 1 2))", "(+ 1 2)"], ["(1 2 3) ; comment (", "(1 2 3)"], ["  \n (+ 1 2) \n )", "(+ 1 2)"], [R`(+ 1 2) "abc`, "(+ 1 2)"], ["(+ 1 2) @", "(+ 1 2)"]] as const) {
      expect({ source, same: value(interpreter, `(equal (read-from-string ${JSON.stringify(source)}) '${form})`) }).toEqual({ source, same: true });
    }
    // each token that reads the form after it, at the top of a string, with a text after the form: the form whole
    for (const [source, form] of [["'x  )  (y", "'(quote x)"], ["`(x ,y) (z", "'(quasiquote (x (unquote y)))"], [",x ) (y", "'(unquote x)"], [",@x ) (y)", "'(unquote-splicing x)"]] as const) {
      expect({ source, same: value(interpreter, `(equal (read-from-string ${JSON.stringify(source)}) ${form})`) }).toEqual({ source, same: true });
    }
    expect(value(interpreter, `(read-from-string "42 43")`)).toBe(42);
    // a text after the first form that does not read is no error, as in Common Lisp (measured on sbcl 2.5.2)
    expect(value(interpreter, R`(read-from-string "41 @")`)).toBe(41);
    expect(value(interpreter, R`(read-from-string "41 \"x")`)).toBe(41);
    // a token is known by its place in the text, not by its value: the string "(" is no list
    expect(value(interpreter, R`(read-from-string "(+ \"(\" 1) \"x")`)).toEqual(["+", "(", 1]);
    expect(value(interpreter, R`(read-from-string "\"(\" \"x")`)).toBe("(");
    // a quote character inside a string of the first form: the text is read from a file, because the reader
    // of a source unescapes a string twice
    const quoted = join(privateTmp, "quote-435.txt");
    writeFileSync(quoted, '"a\\"b" (x');
    expect(value(interpreter, `(list (read-from-string (read-file "${quoted}")))`)).toEqual(['a"b']);
  });

  test("S-3 the errors: the arguments, a string that does not read, a string that holds no form; the place of a string that does not read", () => {
    const { interpreter } = standalone();
    expect(errorOf(interpreter, `(read-from-string)`)).toBe("read-from-string requires exactly 1 argument");
    expect(errorOf(interpreter, `(read-from-string "a" "b")`)).toBe("read-from-string requires exactly 1 argument");
    expect(errorOf(interpreter, `(read-from-string 5)`)).toBe("read-from-string requires a string argument");
    expect(errorOf(interpreter, `(read-from-string 'sym)`)).toBe("read-from-string requires a string argument");
    // the variant of each error: of arity, of type, and the one the row makes for a string without a form
    expect(located(interpreter, `(read-from-string)`)).toEqual({ variant: "RuntimeError", message: "read-from-string requires exactly 1 argument", primary: null });
    expect(located(interpreter, `(read-from-string 5)`)).toEqual({ variant: "TypeError", message: "read-from-string requires a string argument", primary: null });
    expect(located(interpreter, `(read-from-string "")`)).toEqual({ variant: "SyntaxError", message: "read-from-string: the string holds no form", primary: null });
    for (const source of ["", "   ", "; a comment only"]) {
      expect({ source, error: errorOf(interpreter, `(read-from-string ${JSON.stringify(source)})`) }).toEqual({ source, error: "read-from-string: the string holds no form" });
    }
    expect(errorOf(interpreter, `(read-from-string "(")`)).toBe("Unmatched opening parenthesis");
    expect(errorOf(interpreter, `(read-from-string "(a (b)")`)).toBe("Unmatched opening parenthesis");
    expect(errorOf(interpreter, `(read-from-string ")")`)).toBe("Unmatched closing parenthesis at line 1");
    for (const source of ["'", "`", ",", ",@"]) {
      expect({ source, error: errorOf(interpreter, `(read-from-string ${JSON.stringify(source)})`) }).toEqual({ source, error: "Unexpected end of input" });
    }
    expect(errorOf(interpreter, R`(read-from-string "(+ 1 \"abc")`)).toBe("Unterminated string literal starting at line 1, column 6");
    // a failure of the tokenizer counts when the first form is not complete before it
    expect(errorOf(interpreter, R`(read-from-string "'@")`)).toBe("Unexpected character '@' at line 1, column 2");
    // and its place is in the string, after its first line
    const late = located(interpreter, R`(read-from-string "\n (+ 1 \"abc")`);
    expect(late).toEqual({ variant: "SyntaxError", message: "Unterminated string literal starting at line 2, column 7", primary: { line: 1, column: 6, source: { origin: "string", module: "<string>", text: "\n (+ 1 \"abc" } } });
    // the place of a failure of the reader: the opening parenthesis, in the string, whose text is the source
    const read = located(interpreter, `(read-from-string "\\n  (a (b)")`);
    expect(read).toEqual({ variant: "SyntaxError", message: "Unmatched opening parenthesis", primary: { line: 1, column: 2, source: { origin: "string", module: "<string>", text: "\n  (a (b)" } } });
    const none = interpreter.execute(`(read-from-string "")`);
    if (Either.isRight(none)) throw new Error("expected an error");
    expect(none.left.diagnostic).toBeUndefined();
  });
});

describe("SPEC-435 S-4 to S-6: eval", () => {
  test("S-4 a form given as data is evaluated in the global environment: a lexical variable of the caller is not seen, a global one is", () => {
    const { interpreter } = standalone();
    interpreter.execute(`(defvar zz435-global 11)`);
    expect(value(interpreter, `(eval (read-from-string "(+ 1 2)"))`)).toBe(3);
    expect(value(interpreter, `(eval (list '+ 1 2))`)).toBe(3);
    expect(value(interpreter, `(eval '(+ 1 2))`)).toBe(3);
    expect(value(interpreter, `(eval 'zz435-global)`)).toBe(11);
    expect(value(interpreter, `(let ((zz435-global 12)) (eval 'zz435-global))`)).toBe(11);
    // a global variable changes through a form given to eval
    expect(value(interpreter, `(eval '(setq zz435-global 20))`)).toBe(20);
    expect(value(interpreter, `(eval 'zz435-global)`)).toBe(20);
    expect(errorOf(interpreter, `(let ((zz435-lexical 13)) (eval 'zz435-lexical))`)).toBe("Undefined symbol: zz435-lexical");
    // a function made by eval is a function of the global scope after
    expect(value(interpreter, `(eval '(defun zz435-made (x) (* x 2)))`)).toBe("zz435-made");
    expect(value(interpreter, `(zz435-made 4)`)).toBe(8);
    expect(value(interpreter, `(eval (read-from-string "(defmacro zz435-m (x) (list '+ x 1))"))`)).toBe("zz435-m");
    expect(value(interpreter, `(zz435-m 2)`)).toBe(3);
    // a self-evaluating value
    expect(value(interpreter, `(eval 42)`)).toBe(42);
    expect(value(interpreter, `(eval "s")`)).toBe("s");
    expect(value(interpreter, `(eval nil)`)).toBe(null);
    expect(value(interpreter, `(eval '())`)).toEqual([]);
    // an error made in the form is the error of the form
    expect(errorOf(interpreter, `(eval '(+ 1 zz435-no))`)).toBe("Undefined symbol: zz435-no");
    expect(errorOf(interpreter, `(eval (read-from-string "(+ 1 zz435-no)"))`)).toBe("Undefined symbol: zz435-no");
    expect(errorOf(interpreter, `(eval '(return-from zz435-nowhere 1))`)).toBe("return-from: 'zz435-nowhere' has no enclosing function");
    // a return-from in the form is the non-local exit of the evaluator, and eval does not stop it: it returns from
    // the function around the call, whatever name it names, as a return-from written in a source does
    interpreter.execute(`(defun zz435-escape () (eval '(return-from zz435-any 7)) 'after)`);
    expect(value(interpreter, `(zz435-escape)`)).toBe(7);
    interpreter.execute(`(defun zz435-around () (list 'a (zz435-escape) 'b))`);
    expect(value(interpreter, `(zz435-around)`)).toEqual(["a", 7, "b"]);
    // a parameter of a function around the call is a binding of the caller too: not seen
    interpreter.execute(`(defun zz435-param (zz435-lexical) (eval 'zz435-lexical))`);
    expect(errorOf(interpreter, `(zz435-param 13)`)).toBe("Undefined symbol: zz435-lexical");
    interpreter.execute(`(defun zz435-param-global (zz435-global) (eval 'zz435-global))`);
    expect(value(interpreter, `(zz435-param-global 99)`)).toBe(20);
  });

  test("S-5 eval takes one argument", () => {
    const { interpreter } = standalone();
    expect(errorOf(interpreter, `(eval)`)).toBe("eval requires exactly 1 argument");
    expect(errorOf(interpreter, `(eval 1 2)`)).toBe("eval requires exactly 1 argument");
    for (const form of [`(eval)`, `(eval 1 2)`]) {
      expect({ form, error: located(interpreter, form) }).toEqual({ form, error: { variant: "RuntimeError", message: "eval requires exactly 1 argument", primary: null } });
    }
  });

  test("S-6 the place of an error made in a form given to eval: the line and the column in the string, and the string as its source, for an error the evaluator locates; none for the others, as in a source", () => {
    const { interpreter } = standalone();
    // an undefined symbol: the evaluator locates it. Read from a string: the place is in the string and the source is the string
    const read = located(interpreter, R`(eval (read-from-string "(+ 1\n   zz435-a)"))`);
    expect(read).toEqual({
      variant: "UndefinedSymbol",
      message: "Undefined symbol: zz435-a",
      primary: { line: 1, column: 3, source: { origin: "string", module: "<string>", text: "(+ 1\n   zz435-a)" } },
    });
    // the same form written in a source: the place is in that source
    const written = located(interpreter, `(progn (+ 2 3)\n   (+ 1 zz435-b))`);
    expect(written).toEqual({
      variant: "UndefinedSymbol",
      message: "Undefined symbol: zz435-b",
      primary: { line: 1, column: 8, source: { origin: "string", module: "<string>", text: "(progn (+ 2 3)\n   (+ 1 zz435-b))" } },
    });
    // a text after the first form: the place is in the string, and the source is the string whole
    const followed = located(interpreter, R`(eval (read-from-string "(+ 1\n   zz435-d) 99"))`);
    expect(followed).toEqual({
      variant: "UndefinedSymbol",
      message: "Undefined symbol: zz435-d",
      primary: { line: 1, column: 3, source: { origin: "string", module: "<string>", text: "(+ 1\n   zz435-d) 99" } },
    });
    // a form built by a program: the place is that of its quoted part, in the source of the builder
    const built = located(interpreter, `(eval (list '+ 1 'zz435-c))`);
    expect(built.primary).toEqual({ line: 0, column: 18, source: { origin: "string", module: "<string>", text: "(eval (list '+ 1 'zz435-c))" } });
    // errors the evaluator does not locate, in a source as in a string read: no diagnostic
    interpreter.execute(`(defun zz435-two (a b) (+ a b))`);
    for (const [source, variant, message] of [["(+ 1 (car 1))", "TypeError", "car requires a list argument"], ["(zz435-two 1 2 3)", "RuntimeError", "lambda expects 2-2 arguments, got 3"], [R`(error "boom")`, "RuntimeError", '"boom"']] as const) {
      const expected = { variant, message, primary: null };
      expect({ source, read: located(interpreter, `(eval (read-from-string ${JSON.stringify(source)}))`) }).toEqual({ source, read: expected });
      expect({ source, written: located(interpreter, source) }).toEqual({ source, written: expected });
    }
  });
});

describe("SPEC-435 S-7 to S-9: expand-macro-call, macroexpand-1, macroexpand", () => {
  test("S-7 expand-macro-call: the expansion in a list of one element; nil when the head is bound to no macro; an error of the macro", () => {
    const { interpreter } = standalone();
    interpreter.execute(MACROS);
    expect(value(interpreter, `(expand-macro-call '(zz435-inner 3))`)).toEqual([["*", 3, 10]]);
    expect(value(interpreter, `(expand-macro-call '(zz435-inner (* 2 3)))`)).toEqual([["*", ["*", 2, 3], 10]]);
    expect(value(interpreter, `(expand-macro-call '(zz435-outer 3))`)).toEqual([["zz435-inner", 3]]);
    // the expansion can be nil: the list has one element, and that element is nil
    expect(value(interpreter, `(expand-macro-call '(zz435-nothing))`)).toEqual([null]);
    // the empty list is true in T-Lisp: the callers tell "a macro ran" from "no macro" by the list
    expect(value(interpreter, `(if (expand-macro-call '(zz435-nothing)) 'ran 'no-macro)`)).toBe("ran");
    expect(value(interpreter, `(if (expand-macro-call '(car 1)) 'ran 'no-macro)`)).toBe("no-macro");
    for (const form of ["'x", "5", R`"s"`, "nil", "()", "'(+ 1 2)", "'(zz435-unbound 1)"]) {
      expect({ form, value: value(interpreter, `(expand-macro-call ${form})`) }).toEqual({ form, value: null });
    }
    interpreter.execute(`(defun zz435-function (x) x)`);
    expect(value(interpreter, `(expand-macro-call '(zz435-function 1))`)).toBe(null);
    // an error made by the body of the macro is signalled, with its message
    expect(errorOf(interpreter, `(expand-macro-call '(zz435-broken))`)).toBe("car requires a list argument");
    // the body of the macro runs in the phase `macro` of the evaluation, as when the evaluator expands the call
    const inPhase = interpreter.execute(`(progn ${MACROS} (expand-macro-call '(zz435-broken)))`);
    if (Either.isRight(inPhase)) throw new Error("expected an error");
    expect(inPhase.left.snapshot?.phase).toBe("macro");
    expect(errorOf(interpreter, `(expand-macro-call)`)).toBe("expand-macro-call requires exactly 1 argument");
    expect(errorOf(interpreter, `(expand-macro-call 1 2)`)).toBe("expand-macro-call requires exactly 1 argument");
    expect(located(interpreter, `(expand-macro-call)`)).toEqual({ variant: "RuntimeError", message: "expand-macro-call requires exactly 1 argument", primary: null });
    // the arity of the macro is checked by the primitive itself
    interpreter.execute(`(defmacro zz435-one (a) a)`);
    expect(errorOf(interpreter, `(expand-macro-call '(zz435-one 1 2))`)).toBe("macro zz435-one expects 1 arguments, got 2");
  });

  test("S-8 macroexpand-1 expands once; a form that is not a macro call is given as it is", () => {
    const { interpreter } = standalone();
    interpreter.execute(MACROS);
    expect(value(interpreter, `(equal (macroexpand-1 '(zz435-inner 3)) '(* 3 10))`)).toBe(true);
    expect(value(interpreter, `(equal (macroexpand-1 '(zz435-outer 3)) '(zz435-inner 3))`)).toBe(true);
    for (const form of ["'x", "5", R`"s"`, "()", "'(+ 1 2)", "'(zz435-unbound 1)", "'(car (zz435-inner 1))", "(list 'car (* 2 2))", "nil", "'(when t 1)"]) {
      expect({ form, same: value(interpreter, `(equal (macroexpand-1 ${form}) ${form})`) }).toEqual({ form, same: true });
    }
    // the arguments are not evaluated: the macro receives the form of the argument
    expect(value(interpreter, `(equal (macroexpand-1 '(zz435-inner (* 2 2))) '(* (* 2 2) 10))`)).toBe(true);
    // the head may come from a variable, the form from a string
    expect(value(interpreter, `(let ((head 'zz435-inner)) (equal (macroexpand-1 (list head 3)) '(* 3 10)))`)).toBe(true);
    expect(value(interpreter, `(equal (macroexpand-1 (read-from-string "(zz435-inner 3)")) '(* 3 10))`)).toBe(true);
    expect(value(interpreter, `(eval (macroexpand-1 '(zz435-outer 3)))`)).toBe(30); // the value of the expansion is the value of the call
    // the errors
    expect(errorOf(interpreter, `(macroexpand-1 '(zz435-broken))`)).toBe("car requires a list argument");
    interpreter.execute(`(defmacro zz435-one (a) a)`);
    expect(errorOf(interpreter, `(macroexpand-1 '(zz435-one 1 2))`)).toBe("macro zz435-one expects 1 arguments, got 2");
    expect(errorOf(interpreter, `(macroexpand-1)`)).toBe("lambda expects 1-1 arguments, got 0");
    expect(errorOf(interpreter, `(macroexpand-1 '(zz435-inner 3) 4)`)).toBe("lambda expects 1-1 arguments, got 2");
  });

  test("S-9 macroexpand expands until the head is bound to no macro; a macro whose every expansion is a call of itself is an error", () => {
    const { interpreter } = standalone();
    interpreter.execute(MACROS);
    expect(value(interpreter, `(equal (macroexpand '(zz435-outer 3)) '(* 3 10))`)).toBe(true);
    expect(value(interpreter, `(equal (macroexpand '(zz435-inner 3)) '(* 3 10))`)).toBe(true);
    expect(value(interpreter, `(equal (macroexpand '(zz435-nothing)) nil)`)).toBe(true);
    for (const form of ["'x", "5", "()", "'(+ 1 2)", "'(zz435-unbound 1)", "'(car (zz435-outer 1))", "'(+ 1 (zz435-outer 1))", "nil", "'(if t 1 2)"]) {
      expect({ form, same: value(interpreter, `(equal (macroexpand ${form}) ${form})`) }).toEqual({ form, same: true });
    }
    // the forms inside the result are not expanded: the call of the macro inside stays
    expect(value(interpreter, `(equal (macroexpand '(zz435-outer (zz435-inner 1))) '(* (zz435-inner 1) 10))`)).toBe(true);
    expect(value(interpreter, `(eval (macroexpand '(zz435-outer 3)))`)).toBe(30);
    expect(errorOf(interpreter, `(macroexpand '(zz435-broken))`)).toBe("car requires a list argument");
    expect(errorOf(interpreter, `(macroexpand)`)).toBe("lambda expects 1-1 arguments, got 0");
    interpreter.execute(`(defmacro zz435-forever () '(zz435-forever))`);
    expect(value(interpreter, `(equal (macroexpand-1 '(zz435-forever)) '(zz435-forever))`)).toBe(true);
    expect(errorOf(interpreter, `(macroexpand '(zz435-forever))`)).toBe("while loop exceeded maximum iterations");
  }, 30000);

  test("S-9 a macro defined inside a module is not seen: the head is looked up in the global scope", () => {
    const { interpreter } = standalone();
    interpreter.execute(`(defmodule zz435-mod (export run) (defmacro inner (x) (list '* x 2)) (defun run () (list (macroexpand-1 '(inner 21)) (inner 21))))`);
    // the evaluator expands the call where the module can see the macro; macroexpand-1 looks in the global scope only
    expect(value(interpreter, `(zz435-mod/run)`)).toEqual([["inner", 21], 42]);
    expect(value(interpreter, `(equal (macroexpand-1 '(zz435-mod/inner 21)) '(zz435-mod/inner 21))`)).toBe(true);
    expect(errorOf(interpreter, `(eval (read-from-string "(inner 21)"))`)).toBe("Undefined symbol: inner");
  });
});

describe("SPEC-435 S-10 to S-13: both profiles, the reach, the asynchronous path, the docstrings", () => {
  test("S-10 the three primitives are bound in the environment of the builtins of a bare interpreter, with a docstring; the two functions are bound there by the library", () => {
    const bare = new TLispInterpreterImpl();
    const PARAMETER: Record<string, string[]> = { eval: ["form"], "read-from-string": ["string"], "expand-macro-call": ["form"] };
    for (const name of ["eval", "read-from-string", "expand-macro-call"]) {
      const defined = bare.builtinsEnv.bindings.get(name);
      expect({ name, parameters: (defined as { parameters?: string[] } | undefined)?.parameters }).toEqual({ name, parameters: PARAMETER[name] });
      expect({ name, type: defined?.type, own: typeof (defined as { value?: unknown } | undefined)?.value, documented: typeof (defined as { docstring?: unknown } | undefined)?.docstring, global: bare.globalEnv.bindings.has(name) }).toEqual({ name, type: "function", own: "function", documented: "string", global: false });
      expect(bare.globalEnv.lookup(name)).toBe(defined);
    }
    expect(bare.builtinsEnv.bindings.has("macroexpand-1")).toBe(false);
    loadTlispLibrary(bare);
    for (const name of ["macroexpand-1", "macroexpand"]) {
      const defined = bare.builtinsEnv.bindings.get(name);
      expect({ name, type: defined?.type, documented: typeof (defined as { docstring?: unknown } | undefined)?.docstring, global: bare.globalEnv.bindings.has(name) }).toEqual({ name, type: "function", documented: "string", global: false });
    }
    expect(value(bare, `(equal (macroexpand-1 '(+ 1 2)) '(+ 1 2))`)).toBe(true);
    // a definition of the global scope hides a name for the global scope, and only there
    bare.execute(`(defun macroexpand-1 (x) 'mine-1) (defun eval (x) 'mine-eval)`);
    expect(value(bare, `(list (macroexpand-1 '(+ 1 2)) (eval '(+ 1 2)) (expand-macro-call '(car)))`)).toEqual(["mine-1", "mine-eval", null]);
    // a module still sees the ones of the builtins: its environment is a child of that one
    bare.execute(`(defmacro zz435-inner (x) \`(* ,x 10)) (defmacro zz435-outer (x) \`(zz435-inner ,x))`);
    bare.execute(`(defmodule zz435-hidden (export run) (defun run () (list (eval '(+ 1 2)) (macroexpand-1 '(zz435-outer 3)))))`);
    expect(value(bare, `(zz435-hidden/run)`)).toEqual([3, ["zz435-inner", 3]]); // not mine-eval, not mine-1
    // the standalone: apropos sees the five
    const { interpreter } = standalone();
    expect(value(interpreter, `(apropos "macroexpand")`)).toEqual(["macroexpand", "macroexpand-1"]);
    expect(value(interpreter, `(apropos "read-from")`)).toEqual(["read-from-string"]);
    for (const name of FIVE) expect(interpreter.globalEnv.lookup(name)).toBe(interpreter.builtinsEnv.bindings.get(name));
  });

  test("S-11 the reach: funcall, apply and mapcar take the five names; a module calls the five; the entry point evaluates a form read from a string", () => {
    const { interpreter } = standalone();
    interpreter.execute(MACROS);
    expect(value(interpreter, `(funcall 'eval '(+ 20 3))`)).toBe(23);
    expect(value(interpreter, `(apply 'eval (list '(* 2 3)))`)).toBe(6);
    expect(value(interpreter, `(mapcar 'eval (list '(+ 1 2) '(* 2 3)))`)).toEqual([3, 6]);
    expect(value(interpreter, `(mapcar 'macroexpand-1 (list '(+ 1 2) '(zz435-inner 1)))`)).toEqual([["+", 1, 2], ["*", 1, 10]]);
    // the other cells of the fifteen: read-from-string, expand-macro-call and macroexpand under the three
    expect(value(interpreter, `(funcall 'read-from-string "(+ 1 2)")`)).toEqual(["+", 1, 2]);
    expect(value(interpreter, `(funcall 'expand-macro-call '(zz435-inner 3))`)).toEqual([["*", 3, 10]]);
    expect(value(interpreter, `(funcall 'macroexpand-1 '(zz435-outer 3))`)).toEqual(["zz435-inner", 3]);
    expect(value(interpreter, `(funcall 'macroexpand '(zz435-outer 3))`)).toEqual(["*", 3, 10]);
    expect(value(interpreter, `(apply 'read-from-string (list "(* 2 3)"))`)).toEqual(["*", 2, 3]);
    expect(value(interpreter, `(apply 'expand-macro-call (list '(zz435-inner 3)))`)).toEqual([["*", 3, 10]]);
    expect(value(interpreter, `(apply 'macroexpand-1 (list '(zz435-outer 3)))`)).toEqual(["zz435-inner", 3]);
    expect(value(interpreter, `(apply 'macroexpand (list '(zz435-outer 3)))`)).toEqual(["*", 3, 10]);
    expect(value(interpreter, `(mapcar 'read-from-string (list "1" "(a b)"))`)).toEqual([1, ["a", "b"]]);
    expect(value(interpreter, `(mapcar 'expand-macro-call (list '(zz435-inner 1) '(car 1)))`)).toEqual([[["*", 1, 10]], null]);
    expect(value(interpreter, `(mapcar 'macroexpand (list '(zz435-outer 1) '(zz435-nothing)))`)).toEqual([["*", 1, 10], null]);
    expect(value(interpreter, `(defmodule zz435-reach (export run) (defun run () (list (eval (read-from-string "(+ 1 3)")) (equal (macroexpand '(zz435-outer 2)) '(* 2 10)) (length (read-from-string "(a b) tail")))))`)).toBe("zz435-reach");
    expect(value(interpreter, `(zz435-reach/run)`)).toEqual([4, true, 2]);
    // a module calls each of the five names itself, the primitive of expansion among them
    interpreter.execute(`(defmodule zz435-direct (export run) (defun run () (list (expand-macro-call '(car)) (expand-macro-call '(zz435-outer 1)) (macroexpand-1 '(zz435-outer 1)) (macroexpand '(zz435-outer 1)) (read-from-string "(+ 2 2)") (eval (read-from-string "(+ 1 1)")))))`);
    expect(value(interpreter, `(zz435-direct/run)`)).toEqual([null, [["zz435-inner", 1]], ["zz435-inner", 1], ["*", 1, 10], ["+", 2, 2], 2]);
    const run = cli(["-e", `(eval (read-from-string "(+ 1 2)"))`]);
    expect(run).toEqual({ code: 0, out: "3\n", err: "" });
    const macro = cli(["-e", `${MACROS.replaceAll("\n", " ")} (princ (format nil "~s" (macroexpand '(zz435-outer 3))))`]);
    expect(macro).toEqual({ code: 0, out: "(* 3 10)nil\n", err: "" }); // princ gives nil, and -e prints the value
    writeFileSync(join(privateTmp, "script-435.tlisp"), `(princ (eval (read-from-string (nth 0 (command-line-args)))))\n`);
    const script = cli([join(privateTmp, "script-435.tlisp"), "(* 6 7)"]);
    expect(script).toEqual({ code: 0, out: "42", err: "" });
  }, 30000);

  test("S-12 the asynchronous path of the evaluator: the five names answer what is expected of them, for a value and for an error with its place, as the synchronous path does", async () => {
    const { interpreter } = standalone();
    await interpreter.executeAsync(MACROS);
    // the expected answer is written beside each expression: both paths are read against it, never one
    // against the other (two paths that fail the same way would pass a comparison of the two)
    const plainOf = (v: TLispValue): unknown => v.type === "list" ? (v.value as TLispValue[]).map(plainOf) : v.type === "nil" ? null : "value" in v ? v.value : v;
    const text = (result: Either<unknown, TLispValue>): string => {
      if (Either.isRight(result)) return JSON.stringify(plainOf(result.right));
      const e = result.left as { message: string; diagnostic?: { primarySpan?: { start: { line: number; column: number } } } };
      return `ERROR ${e.message} at ${e.diagnostic?.primarySpan ? `${e.diagnostic.primarySpan.start.line}:${e.diagnostic.primarySpan.start.column}` : "no place"}`;
    };
    const both = async (expression: string, expected: string): Promise<void> => {
      const async = text(await interpreter.executeAsync(expression));
      const sync = text(interpreter.execute(expression));
      expect({ expression, async, sync, expected }).toEqual({ expression, async: expected, sync: expected, expected });
    };
    await both(`(eval (read-from-string "(+ 1 2)"))`, "3");
    await both(`(macroexpand-1 '(zz435-inner 3))`, '["*",3,10]');
    await both(`(macroexpand '(zz435-outer 3))`, '["*",3,10]');
    await both(`(expand-macro-call '(car))`, "null");
    await both(`(expand-macro-call '(zz435-nothing))`, "[null]");
    await both(`(read-from-string "(+ 1 zz435-undefined)")`, '["+",1,"zz435-undefined"]'); // reading does not evaluate
    await both(`(macroexpand-1 '(zz435-broken))`, "ERROR car requires a list argument at no place");
    await both(`(macroexpand '(zz435-broken))`, "ERROR car requires a list argument at no place");
    await both(`(expand-macro-call '(zz435-broken))`, "ERROR car requires a list argument at no place");
    await both(`(expand-macro-call)`, "ERROR expand-macro-call requires exactly 1 argument at no place");
    await both(`(read-from-string 5)`, "ERROR read-from-string requires a string argument at no place");
    await both(`(eval (read-from-string "(car 1)"))`, "ERROR car requires a list argument at no place");
    await both(`(eval 'zz435-undefined)`, "ERROR Undefined symbol: zz435-undefined at 0:7");
    await both(`(eval (read-from-string "(+ 1 zz435-undefined)"))`, "ERROR Undefined symbol: zz435-undefined at 0:5");
    await both(`(read-from-string "(")`, "ERROR Unmatched opening parenthesis at 0:0");
    await both(`(read-from-string "")`, "ERROR read-from-string: the string holds no form at no place");
    await both(`(progn (defun zz435-escape () (eval '(return-from zz435-any 7)) 'after)) (zz435-escape)`, "7"); // the non-local exit crosses eval
    await both(`(progn (defmodule zz435-ret (export run) (defun run () (eval '(return-from zz435-any 7)) 'after))) (zz435-ret/run)`, "7"); // in a function of a module too
  });

  test("S-13 (doc 'name) gives the docstring of each of the five; its first line is its signature, and the sentences named for each are in it", () => {
    const { interpreter } = standalone();
    const expected: Record<string, string[]> = {
      eval: ["eval (form)", "Evaluate FORM in the global environment and give its value", "global environment"],
      "read-from-string": ["read-from-string (string)", "Read the first form of STRING and give it as data", "the text after the first form is ignored"],
      "expand-macro-call": ["expand-macro-call (form)", "Run once the macro bound to the head of FORM", "in a list of one element", "Give nil when FORM is not a list"],
      "macroexpand-1": ["macroexpand-1 (form)", "Give FORM expanded once by the macro bound to its head", "The arguments of the macro are not"],
      macroexpand: ["macroexpand (form)", "Give FORM expanded by the macro bound to its head", "until the head is bound to no macro"],
    };
    for (const [name, [head, ...sentences]] of Object.entries(expected)) {
      const doc = String(value(interpreter, `(doc '${name})`));
      expect({ name, head: doc.split("\n")[0] }).toEqual({ name, head });
      expect(doc).not.toContain("no docstring");
      for (const sentence of sentences) expect({ name, has: doc.includes(sentence) }).toEqual({ name, has: true });
    }
    for (const name of FIVE) {
      const docstring = (interpreter.builtinsEnv.bindings.get(name) as { docstring?: string }).docstring ?? "";
      expect({ name, last: docstring.trimEnd().endsWith("."), argument: docstring.includes(name === "read-from-string" ? "STRING" : "FORM") }).toEqual({ name, last: true, argument: true });
    }
  });
});

describe("SPEC-435 S-14 to S-16: the editor", () => {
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
  const helpText = (ed: EditorFixture["editor"]): string => String(ev(ed, '(progn (buffer-switch "*Help*") (buffer-text))'));
  const page = (ed: EditorFixture["editor"], call: string): string => {
    expect({ call, answer: ev(ed, call) }).toEqual({ call, answer: "*Help*" });
    return helpText(ed);
  };

  /** The examples and the related names of the three entries of the table, as `src/editor/api/documentation.ts` writes them. */
  const ENTRY: Record<string, { examples: string[]; related: string[] }> = {
    eval: { examples: [`(eval (read-from-string "(+ 1 2)"))`], related: ["read-from-string", "macroexpand-1", "macroexpand", "editor-eval-tlisp"] },
    "read-from-string": { examples: [`(read-from-string "(+ 1 2)")`, `(eval (read-from-string "(+ 1 2)"))`], related: ["eval", "json-read-from-string"] },
    "expand-macro-call": { examples: ["(defmacro twice (x) `(progn ,x ,x))", "(expand-macro-call '(twice 1))  ; gives ((progn 1 1))"], related: ["macroexpand-1", "macroexpand"] },
  };
  test("S-14 the editor has the five names: each shows its docstring and its parameter on its page; the three primitives have their entry in the table; the two written in T-Lisp show the text of the library", async () => {
    const { editor } = await open();
    try {
      for (const name of FIVE) {
        const data = ev(editor, `(hashmap-get (describe-function-data "${name}") "docstring")`);
        expect({ name, documented: typeof data === "string" && data !== "No documentation available" }).toEqual({ name, documented: true });
        expect({ name, own: ev(editor, `(documentation '${name})`) }).toEqual({ name, own: data });
      }
      // the signature line of each of the five: a primitive of TypeScript shows its parameter too
      const head = (name: string): string[] => page(editor, `(describe-function "${name}")`).split("\n").slice(0, 3);
      expect(head("macroexpand-1")).toEqual(["Function: macroexpand-1", "", "[macroexpand-1] (form)"]);
      expect(head("macroexpand")).toEqual(["Function: macroexpand", "", "macroexpand (form)"]);
      expect(head("eval")).toEqual(["Function: eval", "", "eval (form)"]);
      expect(head("read-from-string")).toEqual(["Function: read-from-string", "", "[read-from-string] (string)"]);
      expect(head("expand-macro-call")).toEqual(["Function: expand-macro-call", "", "[expand-macro-call] (form)"]);
      // the entry of the table: the signature, and the same docstring as the function value
      for (const [name, signature] of [["eval", "(eval form)"], ["read-from-string", "(read-from-string string)"], ["expand-macro-call", "(expand-macro-call form)"]] as const) {
        const entry = getDocumentation(name);
        expect({ name, found: entry !== null, signature: entry?.signature, same: entry?.description === ev(editor, `(hashmap-get (describe-function-data "${name}") "docstring")`) }).toEqual({ name, found: true, signature, same: true });
        // the other fields of the entry: its category, its examples, its related names
        expect({ name, category: entry?.category, examples: entry?.examples, related: entry?.related }).toEqual({ name, category: "eval", examples: ENTRY[name]!.examples, related: ENTRY[name]!.related });
      }
      // the page of macroexpand-1: its whole name in brackets once, its parameters, its docstring
      const lines = page(editor, '(describe-function "macroexpand-1")').split("\n");
      expect(lines.slice(0, 7)).toEqual([
        "Function: macroexpand-1",
        "",
        "[macroexpand-1] (form)",
        "",
        "Give FORM expanded once by the macro bound to its head. The arguments of the macro are not",
        "evaluated. FORM is given as it is when it is not a list, when the list is empty and when its head",
        "is bound to no macro in the global scope. An error made by the macro is signalled.",
      ]);
      expect(lines.some((line) => line.startsWith("— Source —"))).toBe(true);
      expect(lines.join("\n")).toContain("(expand-macro-call form)");
      expect({ nameInBrackets: lines.join("\n").split("[macroexpand-1]").length - 1 }).toEqual({ nameInBrackets: 1 });
      // the page of macroexpand shows the text of the library too, and says it is no function of TypeScript
      const all = page(editor, '(describe-function "macroexpand")');
      expect({ library: all.includes("(expand-macro-call current)"), typescript: all.includes("a function of TypeScript") }).toEqual({ library: true, typescript: false });
      // the three primitives say in their Source section that they are functions of TypeScript
      for (const name of ["eval", "read-from-string", "expand-macro-call"]) {
        expect({ name, source: page(editor, `(describe-function "${name}")`).includes("— Source —  a function of TypeScript") }).toEqual({ name, source: true });
      }
    } finally { fixture?.dispose(); fixture = undefined; }
  });

  test("S-15 help-linkify brackets a name only when no ASCII letter, digit, underscore or hyphen touches it: the first lines of the page of json-read-from-string are those of main, and a name that holds another is bracketed whole", async () => {
    const { editor } = await open();
    try {
      // the page of a name of today that holds the new name read-from-string: the lines it had on main
      // (with the expression of main and the new name among the names, the third line reads `json-[read-from-string] ()`: GRADE/435/probe-h1-2.log)
      expect(page(editor, '(describe-function "json-read-from-string")').split("\n").slice(0, 5)).toEqual([
        "Function: json-read-from-string",
        "",
        "[json-read-from-string] ()",
        "",
        "No documentation available",
      ]);
      // a page of a function whose name holds the name of another: the whole name in brackets
      expect(page(editor, '(describe-function "describe-function-at-point")').split("\n").slice(0, 5)).toEqual([
        "Function: describe-function-at-point",
        "",
        "[describe-function-at-point] () — from module editor/commands/describe",
        "",
        "Prompt for a function name via the minibuffer and describe it in *Help*.",
      ]);
      const link = (text: string): unknown => ev(editor, `(help-linkify ${JSON.stringify(text)})`);
      expect(link("see json-read-from-string here")).toBe("see [json-read-from-string] here");
      expect(link("json-read-from-string-x x-read-from-string")).toBe("json-read-from-string-x x-read-from-string");
      expect(link("macroexpand-1 macroexpand")).toBe("[macroexpand-1] macroexpand");
      expect(link("describe-function-at-point and describe-function-data")).toBe("[describe-function-at-point] and [describe-function-data]");
      expect(link("[buffer-insert] buffer-insert buffer-insert_x x_buffer-insert")).toBe("[buffer-insert] [buffer-insert] buffer-insert_x x_buffer-insert");
      expect(link("eval eval-expression evaluate")).toBe("eval [eval-expression] evaluate");
      // a letter that is not ASCII does not stop the brackets: the expression knows the ASCII letters only
      expect(link("éread-from-string and read-from-stringé")).toBe("é[read-from-string] and [read-from-string]é");
      // a digit or an ASCII letter on either side: the name is not whole, and is not bracketed
      expect(link("1read-from-string read-from-string1 aread-from-string read-from-stringa Aread-from-string read-from-stringA")).toBe("1read-from-string read-from-string1 aread-from-string read-from-stringa Aread-from-string read-from-stringA");
    } finally { fixture?.dispose(); fixture = undefined; }
  });

  test("S-16 two names of today do not change: editor-eval-tlisp evaluates a string as before, and the reader of execute keeps its error", async () => {
    const { editor } = await open();
    try {
      expect(ev(editor, `(editor-eval-tlisp "(+ 1 2)")`)).toEqual({ ok: true, value: "3", error: null });
      const failed = ev(editor, `(editor-eval-tlisp "(+ 1 zz435-no)")`) as { ok: boolean; value: unknown; error: string };
      expect({ ok: failed.ok, message: failed.error }).toEqual({ ok: false, message: "Undefined symbol: zz435-no" });
      // execute gives the error of the reader with its place, as before the row
      const result = editor.getInterpreter().execute("(a (b)") as unknown as { _tag: string; left?: { message: string; diagnostic?: { primarySpan?: { start: { line: number; column: number } } } } };
      expect({ tag: result._tag, message: result.left?.message, place: result.left?.diagnostic?.primarySpan ? [result.left.diagnostic.primarySpan.start.line, result.left.diagnostic.primarySpan.start.column] : null }).toEqual({ tag: "Left", message: "Expected ')' to close list", place: [0, 0] });
      // the code as data in the editor
      expect({ through: ev(editor, `(eval (read-from-string "(buffer-line-count)"))`), direct: ev(editor, "(buffer-line-count)") }).toEqual({ through: 4, direct: 4 }); // four lines in the buffer: its text ends with a newline
      expect({ expanded: ev(editor, "(macroexpand-1 '(when t 1))"), form: ev(editor, "'(when t 1)") }).toEqual({ expanded: ["when", true, 1], form: ["when", true, 1] }); // `when` is not a macro call here
    } finally { fixture?.dispose(); fixture = undefined; }
  });
});

describe("SPEC-435 S-17: the manual and the build", () => {
  test("S-17 the manual has a section Code as Data with the five names, tlisp.info has them, and the manual has nine lines with the word defun, as many as main", () => {
    const manual = readFileSync(join(ROOT, "docs/tmax/tlisp.texinfo"), "utf8");
    const at = manual.indexOf("@section Code as Data");
    expect(at).toBeGreaterThan(0);
    const section = manual.slice(at, manual.indexOf("\n@node Macro System\n", at));
    for (const entry of ["@deffn Function eval form", "@deffn Function read-from-string string", "@deffn Function macroexpand-1 form", "@deffn Function macroexpand form", "@deffn Function expand-macro-call form"]) {
      expect({ entry, inTheSection: section.includes(entry) }).toEqual({ entry, inTheSection: true });
    }
    expect(section).not.toContain("defun");
    // the page of helpgrep-run defun is a recorded page: the lines of the manual that hold the word are the
    // nine of main and the one line of #805, which names eval-defun among the commands that evaluate T-Lisp: ten
        // #839 p3 adds its two lines (the entry of session-defined-names in the reference: a @code{defun} on one,
    // eval-defun on the next): twelve, counted in the file.
expect(manual.split("\n").filter((line) => line.includes("defun")).length).toBe(12);
    const info = readFileSync(join(ROOT, "docs/tmax/tlisp.info"), "utf8");
    const from = info.indexOf("Node: Standard Library,");
    const to = info.indexOf("Node: Macro System,", from);
    expect(from).toBeGreaterThan(0);
    expect(to).toBeGreaterThan(from);
    for (const entry of ["-- Function: eval form", "-- Function: read-from-string string", "-- Function: macroexpand-1 form", "-- Function: macroexpand form", "-- Function: expand-macro-call form"]) {
      expect({ entry, texinfo: manual.split(entry.replace("-- Function: ", "@deffn Function ")).length - 1, info: info.slice(from, to).split(entry).length - 1 }).toEqual({ entry, texinfo: 1, info: 1 });
    }
    // the paragraph marks what is built and not decided: the lookup in the global scope and the name of the primitive
    expect(/The lookup in the\s+global scope and the name .expand-macro-call. are built and not decided/.test(info.slice(from, to))).toBe(true);
    expect(/are built and not decided\.\s+Built\s+too, and proposals as these/.test(info.slice(from, to))).toBe(true);
    // the paragraph on Common Lisp is what Common Lisp does: eval takes ONE argument there; the
    // environment is the optional second argument of the two functions of expansion (sbcl 2.5.2,
    // GRADE/435/measure-9-sbcl.log)
    expect(/optional environment as\s+a second argument of @code\{macroexpand\} and\s+@code\{macroexpand-1\}/.test(section)).toBe(true);
    expect(section.includes("second argument of @code{eval}")).toBe(false);
    // the entry of read-from-string says that the text after the first form is ignored; the one of macroexpand
    // says that the loop stops when every expansion is a call of the same macro
    expect(/the text after the first form is ignored/.test(info.slice(from, to))).toBe(true);
    expect(section.includes("the text after the first form is not read")).toBe(false);
    expect(/When\s+every\s+expansion is a call of the\s+same macro\s+again, that stop is an error/.test(info.slice(from, to))).toBe(true);
    expect(section.includes("expands to a call of itself is an error")).toBe(false);
  });

  test("S-18 the script build:tlisp names no asset, and the library is a text of TypeScript (the binary is seen by the live proof)", () => {
    const scripts = (JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { scripts: Record<string, string> }).scripts;
    expect(scripts["build:tlisp"]).not.toContain("--asset");
    expect(typeof TLISP_LIBRARY_SOURCE).toBe("string");
    expect(TLISP_LIBRARY_SOURCE).toContain("(defun macroexpand-1 (form)");
    expect(TLISP_LIBRARY_SOURCE).toContain("(defun macroexpand (form)");
    expect(TLISP_LIBRARY_SOURCE).not.toContain("defmodule");
  });
});
