/**
 * @file format-434.test.ts
 * @description SPEC-434: `format` in the standalone — the directives `~a ~s ~d ~% ~~` written in
 * T-Lisp over the primitive `prin1-to-string`. The rows read an interpreter of the standalone
 * profile in process; S-9 and one row of S-14 run the real entry point (src/tlisp/cli.ts) in a
 * child process, with a private TMPDIR, a private HOME and a private socket. S-11 and S-15 read
 * an Editor made after the library file is loaded. S-16 is in tlisp-library-434.test.ts (one file:
 * a spy on the loader is taken off after each row, because every file of a run shares one process).
 * S-21 is the one change to the evaluator both profiles share: `&rest` in the parameters of a
 * `defun` and of a `lambda`, without which no function of T-Lisp can take the signature of CL.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Either } from "../../src/utils/task-either.ts";
import { TLispInterpreterImpl } from "../../src/tlisp/interpreter.ts";
import { createStandaloneInterpreter } from "../../src/tlisp/profiles/standalone.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { createList, createNumber, createString } from "../../src/tlisp/values.ts";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";

const ROOT = join(import.meta.dir, "../..");
/**
 * The text that `~s` and `prin1-to-string` give for six characters — backslash, quote, newline, tab, return,
 * escape: between quotes, each after a backslash, the backslash as two (14 characters).
 */
const SIX = String.raw`"\\\"\n\t\r\e"`;
/**
 * An expression of T-Lisp whose value is those six characters. The backslash comes from the variable that
 * `standalone` binds: on main the reader unescapes a string twice, so a backslash written `\\` in source
 * does not read as one (SPEC-434, section 6).
 */
const SIX_VALUE = String.raw`(string-append backslash-434 "\"" "\n" "\t" "\r" "\e")`;
/** The string `a`, a quote, `b`, a newline, `c`: its literal in T-Lisp, and the text of ~s (9 characters). */
const FIVE = String.raw`"a\"b\nc"`;

/** A fresh interpreter of the standalone profile; what it writes to the standard output is kept. */
function standalone(): { interpreter: TLispInterpreterImpl; output: string[] } {
  const output: string[] = [];
  const interpreter = createStandaloneInterpreter({
    stdout: { write: (chunk: string | Uint8Array) => { output.push(String(chunk)); return true; } },
    allowShell: false,
  });
  interpreter.globalEnv.define("backslash-434", createString("\\"));
  return { interpreter, output };
}

/** The string that EXPRESSION gives. Fails when it gives an error or another type of value. */
function text(interpreter: TLispInterpreterImpl, expression: string): string {
  const result = interpreter.execute(expression);
  if (Either.isLeft(result)) throw new Error(`expected a string, got the error ${JSON.stringify(result.left.message)}: ${expression}`);
  const value: TLispValue = result.right;
  if (value.type !== "string") throw new Error(`expected a string, got ${value.type}: ${expression}`);
  return value.value as string;
}

/** The message that `(error "...")` gives for MESSAGE: `error` writes the text of its one argument, quotes included. */
const said = (message: string): string => `"${message}"`;

/** The message of the error EXPRESSION gives. Fails when it gives a value. */
function errorOf(interpreter: TLispInterpreterImpl, expression: string): string {
  const result = interpreter.execute(expression);
  if (Either.isRight(result)) throw new Error(`expected an error, got ${JSON.stringify(result.right)}: ${expression}`);
  return result.left.message;
}

let privateTmp: string;
let privateHome: string;

beforeAll(() => {
  privateTmp = mkdtempSync(join(tmpdir(), "claude-434-tmp-"));
  privateHome = mkdtempSync(join(tmpdir(), "claude-434-home-"));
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

describe("SPEC-434 S-1 to S-14: format in the standalone, and the error of both profiles", () => {
  test("S-1 the name: plain text is the result, nil as the destination gives a string", () => {
    const { interpreter } = standalone();
    expect(text(interpreter, '(format nil "abc")')).toBe("abc");
    expect(text(interpreter, '(format nil "")')).toBe("");
    expect(errorOf(interpreter, "(format)")).toBe("lambda expects at least 2 arguments, got 0");
    expect(errorOf(interpreter, "(format nil)")).toBe("lambda expects at least 2 arguments, got 1");
  });

  test("S-2 ~a: a string without its quotes, a list element by element, any other value as print writes it", () => {
    const { interpreter } = standalone();
    expect(text(interpreter, String.raw`(format nil "~a" "a\"b")`)).toBe('a"b');
    expect(text(interpreter, `(format nil "~a" (list 1 "a" (list 2)))`)).toBe("(1 a (2))");
    expect(text(interpreter, `(format nil "~a" '())`)).toBe("()");
    expect(text(interpreter, `(format nil "~a" nil)`)).toBe("nil");
    expect(text(interpreter, `(format nil "~a" t)`)).toBe("t");
    expect(text(interpreter, `(format nil "~a" 'sym)`)).toBe("sym");
    expect(text(interpreter, `(format nil "~a" 1.5)`)).toBe("1.5");
    expect(text(interpreter, `(format nil "~a" (hashmap "k" 1))`)).toBe('{"k" 1}');
    expect(text(interpreter, `(format nil "~a" (lambda (x) x))`)).toBe("#<function>");
    // every value print writes without a quote around it: ~a writes the same
    expect(text(interpreter, `(format nil "~a" (list 1 "a" (list nil t)))`)).toBe("(1 a (nil t))");
    // "as print writes it": the same values through print, read from the standard output that the row keeps
    const { interpreter: printed, output } = standalone();
    printed.execute(`(print (hashmap "k" 1))`);
    printed.execute(`(print (lambda (x) x))`);
    expect(output.join("")).toBe('{"k" 1}\n#<function>\n');
  });

  test("S-3 ~s: the text of prin1-to-string, a string between quotes with six characters escaped", () => {
    const { interpreter } = standalone();
    expect(SIX.length).toBe(14);
    expect(interpreter.execute(`(length ${SIX_VALUE})`)).toEqual({ _tag: "Right", right: { type: "number", value: 6 } });
    expect(text(interpreter, `(format nil "~s" ${SIX_VALUE})`)).toBe(SIX);
    expect(FIVE.length).toBe(9);
    expect(text(interpreter, `(format nil "~s" ${FIVE})`)).toBe(FIVE);
    expect(text(interpreter, String.raw`(format nil "~s" (list 1 "a\"b"))`)).toBe(String.raw`(1 "a\"b")`);
    expect(text(interpreter, `(format nil "~s" (list 1 "a" (list 2)))`)).toBe(`(1 "a" (2))`);
    expect(text(interpreter, `(format nil "~s" 42)`)).toBe("42");
    expect(text(interpreter, `(format nil "~s" nil)`)).toBe("nil");
    // the other values of S-2, each its text
    expect(text(interpreter, `(format nil "~s" '())`)).toBe("()");
    expect(text(interpreter, `(format nil "~s" t)`)).toBe("t");
    expect(text(interpreter, `(format nil "~s" 'sym)`)).toBe("sym");
    expect(text(interpreter, `(format nil "~s" 1.5)`)).toBe("1.5");
    expect(text(interpreter, `(format nil "~s" (hashmap "k" 1))`)).toBe('{"k" 1}');
    expect(text(interpreter, `(format nil "~s" (lambda (x) x))`)).toBe("#<function>");
    // the walk goes into a list and stops at a hashmap: a string inside one is written as print writes it, quotes and all
    expect(text(interpreter, String.raw`(format nil "~s" (hashmap "k" "a\"b"))`)).toBe(String.raw`{"k" "a"b"}`);
    expect(text(interpreter, String.raw`(format nil "~s" (list (hashmap "k" "a\"b")))`)).toBe(String.raw`({"k" "a"b"})`);
    // the backslash comes from the variable, not from the source: the reader unescapes a string twice on main
    expect(text(interpreter, String.raw`(format nil "~s" (string-append "a\"b" backslash-434 "c"))`)).toBe(String.raw`"a\"b\\c"`);
  });

  test("S-4 ~d: an integer without a decimal point, any other argument as ~a writes it", () => {
    const { interpreter } = standalone();
    expect(text(interpreter, `(format nil "~d" 42)`)).toBe("42");
    expect(text(interpreter, `(format nil "~d" -7)`)).toBe("-7");
    expect(text(interpreter, `(format nil "~d" 0)`)).toBe("0");
    expect(text(interpreter, `(format nil "~d" 3.0)`)).toBe("3");
    expect(text(interpreter, `(format nil "~d" 3.7)`)).toBe("3.7");
    expect(text(interpreter, `(format nil "~d" -3.7)`)).toBe("-3.7");
    expect(text(interpreter, `(format nil "~d" "a")`)).toBe("a");
    expect(text(interpreter, `(format nil "~d" nil)`)).toBe("nil");
    expect(text(interpreter, `(format nil "~d" (list 1 2))`)).toBe("(1 2)");
    // the way of number-to-string, which the row does not change: from 1e21 JavaScript writes an exponent
    expect(text(interpreter, `(format nil "~d" 9007199254740992)`)).toBe("9007199254740992");
    expect(text(interpreter, `(format nil "~d" (* 1.0 10000000000000000000000))`)).toBe("1e+22");
    // a number that is not fixed by this row: Infinity equals its floor and goes through number-to-string; -0 is written 0
    expect(text(interpreter, `(format nil "~d" (string-to-number "Infinity"))`)).toBe("Infinity");
    expect(text(interpreter, `(format nil "~d" -0.0)`)).toBe("0");
  });

  test("S-5 ~% writes a newline and ~~ a tilde; neither takes an argument", () => {
    const { interpreter } = standalone();
    expect(text(interpreter, `(format nil "a~%b")`)).toBe("a\nb");
    expect(text(interpreter, `(format nil "~%")`)).toBe("\n");
    expect(text(interpreter, `(format nil "~~x~~" 1)`)).toBe("~x~");
    expect(text(interpreter, `(format nil "~%~~%~a" 7)`)).toBe("\n~%7");
  });

  test("S-6 the case of the directive letter is ignored", () => {
    const { interpreter } = standalone();
    expect(text(interpreter, `(format nil "~A ~S ~D" "a" "b" 3)`)).toBe(`a "b" 3`);
    expect(text(interpreter, `(format nil "~A~a" 1 2)`)).toBe("12");
  });

  test("S-7 the errors: the control string, the destination, an argument that is missing, a directive unknown, a tilde at the end", () => {
    const { interpreter } = standalone();
    expect(errorOf(interpreter, `(format nil 1 2)`)).toBe(said("format requires a control string"));
    expect(errorOf(interpreter, `(format nil (list "~a") 1)`)).toBe(said("format requires a control string"));
    expect(errorOf(interpreter, `(format 1 "~a" 1)`)).toBe(said("format: the destination is neither nil, the empty list nor t"));
    expect(errorOf(interpreter, `(format "out" "~a" 1)`)).toBe(said("format: the destination is neither nil, the empty list nor t"));
    expect(errorOf(interpreter, `(format 0 "~a" 1)`)).toBe(said("format: the destination is neither nil, the empty list nor t"));
    // the arity error comes before the two checks: one argument is neither a destination nor a control string
    expect(errorOf(interpreter, `(format 1)`)).toBe("lambda expects at least 2 arguments, got 1");
    expect(errorOf(interpreter, `(format nil "~a")`)).toBe(said("format: no argument for ~a"));
    expect(errorOf(interpreter, `(format nil "~s")`)).toBe(said("format: no argument for ~s"));
    expect(errorOf(interpreter, `(format nil "~d")`)).toBe(said("format: no argument for ~d"));
    expect(errorOf(interpreter, `(format nil "~a~a" 1)`)).toBe(said("format: no argument for ~a"));
    expect(errorOf(interpreter, `(format nil "~x" 1)`)).toBe(said("format: unknown directive ~x"));
    expect(errorOf(interpreter, `(format nil "~X" 1)`)).toBe(said("format: unknown directive ~x"));
    expect(errorOf(interpreter, `(format nil "~5d" 1)`)).toBe(said("format: unknown directive ~5"));
    expect(errorOf(interpreter, `(format nil "~@a" 1)`)).toBe(said("format: unknown directive ~@"));
    expect(errorOf(interpreter, `(format nil "~:a" 1)`)).toBe(said("format: unknown directive ~:"));
    expect(errorOf(interpreter, `(format nil "~c" 1)`)).toBe(said("format: unknown directive ~c"));
    expect(errorOf(interpreter, `(format nil "a~")`)).toBe(said("format: the control string ends with ~"));
    expect(errorOf(interpreter, `(format nil "~")`)).toBe(said("format: the control string ends with ~"));
  });

  test("S-8 the arguments left over are ignored", () => {
    const { interpreter } = standalone();
    expect(text(interpreter, `(format nil "~a" 1 2 3)`)).toBe("1");
    expect(text(interpreter, `(format nil "abc" 1)`)).toBe("abc");
    expect(text(interpreter, `(format nil "~~" 1)`)).toBe("~");
  });

  test("S-9 the destination t writes to the standard output, without a newline, and gives nil", () => {
    const { interpreter, output } = standalone();
    const result = interpreter.execute(`(format t "~a: ~d~%" "x" 3)`);
    expect(Either.isRight(result) && result.right.type === "nil").toBe(true);
    expect(output.join("")).toBe("x: 3\n");

    const run = cli(["-e", `(format t "~a: ~d~%" "x" 3)`]);
    expect(run.code).toBe(0);
    expect(run.out).toBe("x: 3\nnil\n");
    expect(run.err).toBe("");
  });

  test("S-10 () as the destination gives a string and writes nothing", () => {
    const { interpreter, output } = standalone();
    expect(text(interpreter, `(format '() "~a" 1)`)).toBe("1");
    expect(output).toEqual([]);
  });

  test("S-11 error does not change: it reads %s, %d and %%, and its string is not a control string of format", () => {
    const { interpreter } = standalone();
    expect(errorOf(interpreter, `(error "%s-%d" "a" 2)`)).toBe("a-2");
    expect(errorOf(interpreter, `(error "%s%%" 100)`)).toBe("100%");
    expect(errorOf(interpreter, `(error "x~a")`)).toContain("x~a");
    expect(errorOf(interpreter, `(error "a" 2)`)).toBe(`"a" 2`);
    expect(errorOf(interpreter, `(error "100%%")`)).toBe(`"100%%"`);
    expect(text(interpreter, `(format nil "%s-%d" "a" 2)`)).toBe("%s-%d");
    expect(text(interpreter, `(format nil "100%%" 100)`)).toBe("100%%");
  });

  test("S-11 in the editor: error reads %s, %d and %% as before", async () => {
    const fixture = await createEditorFixture({ start: false, loadRealCoreBindings: false });
    try {
      const interpreter = fixture.editor.getInterpreter();
      const message = (expression: string): string => {
        const result = interpreter.execute(expression);
        if (Either.isRight(result)) throw new Error(`expected an error, got ${JSON.stringify(result.right)}: ${expression}`);
        return result.left.message;
      };
      expect(message(`(error "%s-%d" "a" 2)`)).toBe("a-2");
      expect(message(`(error "%s%%" 100)`)).toBe("100%");
      expect(message(`(error "x~a")`)).toContain("x~a");
      expect(message(`(error "a" 2)`)).toBe(`"a" 2`);
      expect(message(`(error "100%%")`)).toBe(`"100%%"`);
    } finally { fixture.dispose(); }
  });

  test("S-12 the primitive prin1-to-string: one argument, the text of print with the strings escaped, a docstring", () => {
    const { interpreter } = standalone();
    expect(text(interpreter, `(prin1-to-string 42)`)).toBe("42");
    expect(text(interpreter, `(prin1-to-string ${SIX_VALUE})`)).toBe(SIX);
    expect(text(interpreter, `(prin1-to-string (list "a" 2))`)).toBe(`("a" 2)`);
    expect(text(interpreter, `(prin1-to-string (list 1 (list "a") nil))`)).toBe(`(1 ("a") nil)`);
    expect(text(interpreter, `(prin1-to-string '())`)).toBe("()");
    expect(text(interpreter, `(prin1-to-string 'sym)`)).toBe("sym");
    expect(text(interpreter, `(prin1-to-string (hashmap "k" 1))`)).toBe('{"k" 1}');
    const { interpreter: printed, output } = standalone();
    printed.execute(`(print (hashmap "k" 1))`);
    expect(output.join("")).toBe(`{"k" 1}\n`);
    expect(text(interpreter, String.raw`(prin1-to-string (hashmap "k" "a\"b"))`)).toBe(String.raw`{"k" "a"b"}`);
    expect(errorOf(interpreter, `(prin1-to-string)`)).toContain("requires exactly 1 argument");
    expect(errorOf(interpreter, `(prin1-to-string 1 2)`)).toContain("requires exactly 1 argument");
    const doc = text(interpreter, `(doc 'prin1-to-string)`);
    expect(doc.split("\n")[0] ?? "").toBe("prin1-to-string");
    expect(doc).toContain("six characters of a string escaped, in the object and in each element of a list");
    expect(doc).toContain("a backslash as two");
    expect(doc).toContain("The format of the standalone writes ~s with it");
    expect(doc).not.toContain("no docstring");
  });

  test("S-13 (doc 'format) gives its signature and a docstring that names the five directives; the docstrings of the two helpers say what they write", () => {
    const { interpreter } = standalone();
    const doc = text(interpreter, `(doc 'format)`);
    expect(doc.split("\n")[0] ?? "").toBe("format (destination control-string &rest args)");
    for (const directive of ["~a", "~s", "~d", "~%", "~~"]) expect(doc).toContain(directive);
    // what it says of each destination and of the format of the editor is a sentence each
    expect(doc).toContain("DESTINATION nil or the empty list gives the text as a string; DESTINATION t writes the text to the standard output and gives nil.");
    expect(doc).toContain("The format of the editor reads %s, %d and %%: this one does not read a percent sign.");
    expect(doc).toContain("no parameter (the 5 of ~5d), no modifier (the @ of ~@d) and no other directive is built.");
    // the first clause: what ~a writes
    expect(doc).toContain("~a writes the next argument: a string without its quotes, a list element by element the same way, any other value as print writes it");
    expect(doc).not.toContain("No documentation");
    const aesthetic = text(interpreter, `(doc 'format--aesthetic)`);
    expect(aesthetic.split("\n")[0] ?? "").toBe("format--aesthetic (value)");
    expect(aesthetic).toContain("a string without its quotes");
    expect(aesthetic).toContain("any other value as print writes it");
    const decimal = text(interpreter, `(doc 'format--decimal)`);
    expect(decimal.split("\n")[0] ?? "").toBe("format--decimal (value)");
    expect(decimal).toContain("a number that is an integer");
    expect(decimal).toContain("any other value as ~a writes it");
  });

  test("S-14 the reach: a module and a script call format; it is bound in the environment of the builtins", () => {
    const { interpreter } = standalone();
    expect(text(interpreter, `(defmodule m434 (export say) (defun say () (format nil "~a: ~d" 'ok 7))) (m434/say)`)).toBe("ok: 7");
    expect(interpreter.builtinsEnv.bindings.has("format")).toBe(true);
    expect(interpreter.builtinsEnv.bindings.has("prin1-to-string")).toBe(true);
    expect(interpreter.globalEnv.bindings.has("format")).toBe(false);
    expect(interpreter.globalEnv.lookup("format")).toBe(interpreter.builtinsEnv.bindings.get("format"));

    writeFileSync(join(privateTmp, "script-434.tlisp"), `(princ (format nil "~a ~s ~d~%" (car (command-line-args)) "b" 3))\n`);
    const run = cli([join(privateTmp, "script-434.tlisp"), "hello"]);
    expect(run.code).toBe(0);
    expect(run.out).toBe('hello "b" 3\n');
    expect(run.err).toBe("");
  });
});

describe("SPEC-434 S-15: the format of the editor does not change", () => {
  let fixture: EditorFixture;
  beforeAll(async () => { fixture = await createEditorFixture({ start: false, loadRealCoreBindings: false }); });
  afterAll(() => { fixture.dispose(); });

  test("S-15 the editor keeps its format with %s and %d, and gets no prin1-to-string", () => {
    expect(executeTlisp(fixture.editor, `(format "%s-%d" "a" 2)`)).toEqual({ type: "string", value: "a-2" });
    expect(executeTlisp(fixture.editor, `(format "~~x~~" 1)`)).toEqual({ type: "string", value: "~~x~~" });
    expect(executeTlisp(fixture.editor, `(format "~a" 1)`)).toEqual({ type: "string", value: "~a" });
    expect(executeTlisp(fixture.editor, `(format "100%%")`)).toEqual({ type: "string", value: "100%" });
    const interpreter = fixture.editor.getInterpreter();
    const result = interpreter.execute(`(prin1-to-string 1)`);
    expect(Either.isLeft(result) && result.left.message).toBe("Undefined symbol: prin1-to-string");
    // the text of the standalone was not loaded here: its helper is in no environment
    expect(interpreter.builtinsEnv.bindings.has("format--aesthetic")).toBe(false);
    expect(interpreter.globalEnv.bindings.has("format--aesthetic")).toBe(false);
    expect(interpreter.builtinsEnv.bindings.has("format--decimal")).toBe(false);
    expect(interpreter.globalEnv.bindings.has("format--decimal")).toBe(false);
    // what section 2 of the spec says of that builtin: an argument that is missing gives an empty string,
    // %d gives the floor of a number and 0 for anything else, one argument at least and a string first
    expect(executeTlisp(fixture.editor, `(format "%s-%d" "a")`)).toEqual({ type: "string", value: "a-" });
    expect(executeTlisp(fixture.editor, `(format "%d" 2.7)`)).toEqual({ type: "string", value: "2" });
    expect(executeTlisp(fixture.editor, `(format "%d" (quote x))`)).toEqual({ type: "string", value: "0" });
    const message = (expression: string): string => {
      const result = fixture.editor.getInterpreter().execute(expression);
      if (Either.isRight(result)) throw new Error(`expected an error, got ${JSON.stringify(result.right)}: ${expression}`);
      return result.left.message;
    };
    expect(message(`(format)`)).toBe("format requires at least 1 argument");
    expect(message(`(format 1)`)).toBe("format first argument must be a string");
    // and the builtin is bound in the environment of the builtins of the editor
    expect(interpreter.builtinsEnv.bindings.get("format")?.type).toBe("function");
  });
});

describe("SPEC-434 S-17 to S-20: the build, the manual, the text that is not ASCII, a long list", () => {
  test("S-17 the build needs no asset: the text is a string of TypeScript and build:tlisp names none (the binary is seen by the live proof, step g)", async () => {
    // taken here, not at the top of the file: on the code of main the module does not exist, and the rows before this one fail on their own
    const { STANDALONE_FORMAT_SOURCE } = await import("../../src/tlisp/profiles/standalone-format.ts");
    const scripts = (JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { scripts: Record<string, string> }).scripts;
    expect(scripts["build:tlisp"]).not.toContain("--asset");
    expect(typeof STANDALONE_FORMAT_SOURCE).toBe("string");
    expect(STANDALONE_FORMAT_SOURCE).toContain("(defun format (destination control-string &rest args)");
    expect(STANDALONE_FORMAT_SOURCE).not.toContain("defmodule");
  });

  test("S-18 the manual has format and prin1-to-string in the chapter Standalone Runtime, and tlisp.info has them", () => {
    const texinfo = readFileSync(join(ROOT, "docs/tmax/tlisp.texinfo"), "utf8");
    const chapter = (text: string, start: string): string => {
      const from = text.indexOf(`\n@node ${start}\n`);
      if (from < 0) throw new Error(`no node ${start}`);
      const to = text.indexOf("\n@node ", from + 1);
      return text.slice(from, to < 0 ? undefined : to);
    };
    const manual = chapter(texinfo, "Standalone Runtime");
    expect(manual).toContain("@deffn Function format destination control-string &rest args");
    expect(manual).toContain("@deffn Function prin1-to-string object");
    // #469: the two helpers of format have their entries beside it (`format--aesthetic`, `format--decimal`); the
    // row asks for the entry of `format` alone, so the name ends at a space or at the end of the line
    expect(texinfo.match(/@deffn Function format(?![-\w])/g)?.length).toBe(1);
    expect(texinfo.match(/@deffn Function prin1-to-string\b/g)?.length).toBe(1);

    // the nodes of the info file are named in the header of each page, sub-nodes included
    const info = readFileSync(join(ROOT, "docs/tmax/tlisp.info"), "utf8");
    const infoStart = info.indexOf("Node: Standalone Runtime,");
    const infoEnd = info.indexOf("Node: Module System,", infoStart);
    expect(infoStart).toBeGreaterThan(0);
    expect(infoEnd).toBeGreaterThan(infoStart);
    expect(info.slice(infoStart, infoEnd)).toContain("-- Function: format destination control-string &rest args");
    expect(info.slice(infoStart, infoEnd)).toContain("-- Function: prin1-to-string object");
    // and the parameters are said in the entry of lambda, where the language is documented
    expect(texinfo).toContain("@code{&optional} begins the parameters that may be left");
    expect(texinfo).toContain("@code{&rest} @var{name}, which comes last, is bound to the list of");
    // the entry of defun opens as on main and ends with a line that sends to the entry of lambda: S-2 and S-3 of
    // #428 record that page again
    expect(texinfo).toContain("@deffn Special Form defun name params docstring? body...\nDefine a named function in the current environment.\n@example");
    expect(texinfo).toContain("Its parameters are those of the @code{lambda} form above.");
    expect(texinfo).toContain("@code{format--aesthetic} and @code{format--decimal} beside @code{format}.");
    // what the manual says of the proposals and of the backslashes
    expect(texinfo).toContain("in the parameters of a function and the name @code{prin1-to-string} are\nbuilt and not decided; so are an argument that is missing");
    expect(texinfo).toContain("A quote\nwritten @code{\\\"} does read back.");
    expect(texinfo).toContain("reads as @code{ab}, without the backslash.");
    expect(info).toContain("built and not decided");
    expect(info).toContain("without the backslash");
    expect(info).toContain("&rest more");
    // the entry of lambda carries the mark of the proposal too
    expect(texinfo).toContain("function is built and not decided (@pxref{Standalone Runtime, the\nsection Formatting Output}).");
    expect(info).toContain("*note the section Formatting");
    expect(info).toContain("-- Function: format destination control-string &rest args");
    expect(info).toContain("-- Function: prin1-to-string object");
  });

  test("S-19 the text that is not ASCII passes as it is; past its last character the loop reads the empty string and writes nothing", () => {
    const { interpreter } = standalone();
    expect(text(interpreter, `(format nil "~aé😀~a" 1 2)`)).toBe("1é😀2");
    expect(text(interpreter, `(format nil "~a😀" "a")`)).toBe("a😀");
    expect(text(interpreter, `(format nil "😀~a" 1)`)).toBe("😀1");
    expect(text(interpreter, `(format nil "😀")`)).toBe("😀");
  });

  test("S-20 a list of 5000 numbers: nothing recurses on the length of a list", () => {
    const { interpreter } = standalone();
    const made = `(let ((i 0) (acc '())) (while (< i 5000) (setq acc (append acc (list i))) (setq i (+ i 1))) acc)`;
    const expected = `(${Array.from({ length: 5000 }, (_, i) => String(i)).join(" ")})`;
    expect(text(interpreter, `(format nil "~a" ${made})`)).toBe(expected);
    expect(text(interpreter, `(format nil "~s" ${made})`)).toBe(expected);
    // the nesting of a list, far from the limit of the stack. The row does not pin that limit: it is the
    // stack of the run, and a row that pinned it failed once in its own process and passed twice alone.
    interpreter.execute(`(defun nest434 (n acc) (if (= n 0) acc (nest434 (- n 1) (list acc))))`);
    expect(interpreter.execute(`(length (format nil "~s" (nest434 1000 'x)))`)).toEqual({ _tag: "Right", right: createNumber(2001) });
    expect(interpreter.execute(`(length (format nil "~a" (nest434 1000 'x)))`)).toEqual({ _tag: "Right", right: createNumber(2001) });
  });
});

describe("SPEC-434 S-21: &rest in the parameters of a defun and of a lambda", () => {
  /** A list value of numbers and of lists. */
  const list = (...items: unknown[]): TLispValue => createList(items.map((item) => (typeof item === "number" ? createNumber(item) : item as TLispValue)));
  const NIL = { type: "nil", value: null };

  test("S-21a a defun with &rest: the arguments left are a list, () when there is none", () => {
    const { interpreter } = standalone();
    interpreter.execute(`(defun r434 (a &rest more) (list a more))`);
    expect(interpreter.execute(`(r434 1 2 3)`)).toEqual({ _tag: "Right", right: list(1, list(2, 3)) });
    expect(interpreter.execute(`(r434 1)`)).toEqual({ _tag: "Right", right: list(1, list()) });
    expect(errorOf(interpreter, `(r434)`)).toBe("lambda expects at least 1 arguments, got 0");
    expect(text(interpreter, `(doc 'r434)`).split("\n")[0] ?? "").toBe("r434 (a &rest more)");
  });

  test("S-21b a lambda with &rest, by funcall and by apply; &optional before it", () => {
    const { interpreter } = standalone();
    expect(interpreter.execute(`(funcall (lambda (a &rest b) b) 1 2)`)).toEqual({ _tag: "Right", right: list(2) });
    expect(interpreter.execute(`(funcall (lambda (&rest b) b) 1 2 3)`)).toEqual({ _tag: "Right", right: list(1, 2, 3) });
    expect(interpreter.execute(`(funcall (lambda (&rest b) b))`)).toEqual({ _tag: "Right", right: list() });
    expect(interpreter.execute(`(apply (lambda (a &rest b) b) (list 1 2 3))`)).toEqual({ _tag: "Right", right: list(2, 3) });
    expect(interpreter.execute(`(funcall (lambda (a &optional b &rest c) (list a b c)) 1)`)).toEqual({ _tag: "Right", right: list(1, NIL, list()) });
    expect(interpreter.execute(`(funcall (lambda (a &optional (b 9) &rest c) (list a b c)) 1 2 3 4)`)).toEqual({ _tag: "Right", right: list(1, 2, list(3, 4)) });
    expect(errorOf(interpreter, `(funcall (lambda (a &rest b) b))`)).toBe("lambda expects at least 1 arguments, got 0");
    // the signature of a lambda keeps &rest too
    expect(text(interpreter, `(progn (defvar f434 (lambda (a &rest b) b)) (doc 'f434))`).split("\n")[0] ?? "").toBe("f434 (a &rest b)");
  });

  test("S-21c the parameters that are not a lambda list: each is an error when the function is made", () => {
    const { interpreter } = standalone();
    const errors: readonly (readonly [string, string])[] = [
      [`(defun x434 (a &rest) nil)`, "lambda &rest must be followed by the name of its parameter"],
      [`(funcall (lambda (&rest) 1))`, "lambda &rest must be followed by the name of its parameter"],
      [`(defun x434 (&rest a b) nil)`, "lambda &rest parameter must be the last"],
      [`(defun x434 (&rest 1) nil)`, "lambda &rest must be followed by the name of its parameter"],
      [`(defun x434 (a &rest b &rest c) nil)`, "lambda has one &rest parameter"],
      [`(defun x434 (a &rest b &optional c) nil)`, "lambda &rest parameter must be the last"],
      [`(defun x434 (&rest &optional c) nil)`, "lambda &rest must be followed by the name of its parameter"],
      // any other symbol is a name: `&key` names the rest parameter, and `x` after it is one too many
      [`(defun x434 (&rest &key x) nil)`, "lambda &rest parameter must be the last"],
      [`(funcall (lambda (&rest optional) 1) 2)`, "lambda &rest must be followed by the name of its parameter"],
    ];
    for (const [expression, message] of errors) expect(errorOf(interpreter, expression)).toBe(message);
  });

  test("S-21d without &rest the arity error is the one of main, on both paths of the evaluator", async () => {
    const { interpreter } = standalone();
    interpreter.execute(`(defun f434 (a b) a)`);
    expect(errorOf(interpreter, `(f434 1)`)).toBe("lambda expects 2-2 arguments, got 1");
    expect(errorOf(interpreter, `(f434 1 2 3)`)).toBe("lambda expects 2-2 arguments, got 3");
    const asyncResult = await interpreter.executeAsync!(`(f434 1)`);
    if (asyncResult._tag !== "Left") throw new Error(`expected an error, got ${JSON.stringify(asyncResult.right)}`);
    expect(asyncResult.left.message).toBe("lambda expects 2-2 arguments, got 1");
  });

  test("S-21e the asynchronous path of the evaluator binds &rest like the synchronous one", async () => {
    // a call evaluated on the asynchronous path: the function is called in the position of the operator, not
    // through `funcall` (a builtin calls the synchronous value of the function)
    const { interpreter } = standalone();
    const call = async (expression: string): Promise<{ value?: unknown; error?: string }> => {
      const result = await interpreter.executeAsync!(expression);
      return result._tag === "Left" ? { error: result.left.message } : { value: result.right };
    };
    expect(await call(`((lambda (a &rest b) b) 1 2 3)`)).toEqual({ value: list(2, 3) });
    expect(await call(`((lambda (&rest b) b))`)).toEqual({ value: list() });
    expect(await call(`((lambda (a &rest b) b))`)).toEqual({ error: "lambda expects at least 1 arguments, got 0" });
    interpreter.execute(`(defun h434 (a &rest b) b)`);
    expect(await call(`(h434 1 2 3)`)).toEqual({ value: list(2, 3) });
    expect(await call(`(h434 1)`)).toEqual({ value: list() });
    expect(await call(`(h434)`)).toEqual({ error: "lambda expects at least 1 arguments, got 0" });
  });

  test("S-21f the editor shares the evaluator: a defun with &rest there, and the defun of the tree written for it", async () => {
    const fixture = await createEditorFixture({ start: false, loadRealCoreBindings: false });
    try {
      const interpreter = fixture.editor.getInterpreter();
      interpreter.execute(`(defun ed434 (a &rest more) (length more))`);
      expect(interpreter.execute(`(ed434 1 2 3)`)).toEqual({ _tag: "Right", right: createNumber(2) });
      expect(interpreter.execute(`(ed434 1)`)).toEqual({ _tag: "Right", right: createNumber(0) });
      // the two readers of a signature in the editor join the parameters as written
      expect(executeTlisp(fixture.editor, `(hashmap-get (describe-function-data "ed434") "signature")`)).toEqual({ type: "string", value: "ed434 (a &rest more)" });
      expect(executeTlisp(fixture.editor, `(nth 1 (describe-function-info "ed434"))`)).toEqual({ type: "string", value: "ed434 (a &rest more)" });
      // the defun of the tree is written with `&rest`: this row reads its text; S-21g calls it
      const adapter = readFileSync(join(ROOT, "src/tlisp/core/fikra/adapter.tlisp"), "utf8");
      expect(adapter).toContain("(defun fikra-backend-call (method &rest args)");
    } finally { fixture.dispose(); }
  });

  test("S-21g the doors of &rest: a tail call, format by funcall and by apply, a docstring and (interactive), &body, and the defun of the tree called", () => {
    const { interpreter } = standalone();
    // a tail call through a function with &rest: the stack does not grow with the calls
    interpreter.execute(`(defun tail434 (n &rest seen) (if (= n 0) seen (tail434 (- n 1) 5)))`);
    expect(interpreter.execute(`(tail434 3 1)`)).toEqual({ _tag: "Right", right: list(5) });
    expect(interpreter.execute(`(tail434 100000)`)).toEqual({ _tag: "Right", right: list(5) });
    // format itself by funcall and by apply
    expect(text(interpreter, `(funcall 'format nil "~a: ~d" 'x 3)`)).toBe("x: 3");
    expect(text(interpreter, `(apply 'format (list nil "~a: ~d" 'x 3))`)).toBe("x: 3");
    // a docstring, (interactive) and &rest in one defun
    interpreter.execute(`(defun cmd434 (a &rest more) "The doc of cmd434." (interactive) (length more))`);
    expect(text(interpreter, `(doc 'cmd434)`)).toBe("cmd434 (a &rest more)\nThe doc of cmd434.");
    expect(interpreter.execute(`(cmd434 1 2 3)`)).toEqual({ _tag: "Right", right: createNumber(2) });
    // &body is not a keyword: it is the name of a parameter
    interpreter.execute(`(defun k434 (a &body b) (list a b))`);
    expect(errorOf(interpreter, `(k434 1 2)`)).toBe("lambda expects 3-3 arguments, got 2");
    expect(interpreter.execute(`(k434 1 2 3)`)).toEqual({ _tag: "Right", right: list(1, 3) });
    // the defun of the tree as its file writes it, with a stand-in for each function it names: `args` is the list of
    // the arguments after `method`, which each stand-in receives
    const adapter = readFileSync(join(ROOT, "src/tlisp/core/fikra/adapter.tlisp"), "utf8");
    const from = adapter.indexOf("(defun fikra-backend-call");
    const bridge = new TLispInterpreterImpl();
    bridge.execute(`(defvar zz-434-got nil)
      (defun fikra-backend-start-turn (m) (setq zz-434-got (list 'start-turn m)) 'ok)
      (defun fikra-backend-abort () (setq zz-434-got (list 'abort)) 'ok)
      (defun message (a &rest b) nil)
      ${adapter.slice(from, adapter.indexOf('(provide "fikra-adapter")', from))}`);
    expect(bridge.execute(`(fikra-backend-call "start-turn" "hello")`)).toEqual({ _tag: "Right", right: { type: "symbol", value: "ok" } });
    expect(bridge.execute(`zz-434-got`)).toEqual({ _tag: "Right", right: createList([{ type: "symbol", value: "start-turn" }, { type: "string", value: "hello" }]) });
    expect(bridge.execute(`(fikra-backend-call "abort")`)).toEqual({ _tag: "Right", right: { type: "symbol", value: "ok" } });
    expect(bridge.execute(`zz-434-got`)).toEqual({ _tag: "Right", right: createList([{ type: "symbol", value: "abort" }]) });
  });
});


