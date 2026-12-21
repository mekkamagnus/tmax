/**
 * @file files-439.test.ts
 * @description SPEC-439: the files of the standalone runtime: `append-file`, `for-each-line` (a file read
 * line by line) and `load`, three primitives of `src/tlisp/io-ops.ts` bound by the standalone profile only,
 * and the folder of the script before the working directory in the search of `require-module`
 * (`src/tlisp/module-loader.ts`, given by `src/tlisp/cli.ts`). Most rows read an interpreter of the
 * standalone profile in process; the rows of S-5, S-6, S-16, S-17,
 * S-33, S-36, S-37 to S-42, S-47 and S-49 run the real entry point
 * (src/tlisp/cli.ts) in a child process with a private TMPDIR, a private HOME and a private socket.
 *
 * WHERE EACH EXPECTED ANSWER COMES FROM. No expected answer is read from the code of this branch alone.
 * - THE RULE: the body of #439 and the section 3 of the spec: the signature of each primitive, the messages
 *   of the errors, the line the error of `load` names.
 * - COMMON LISP, measured on sbcl 2.5.2 (GRADE/439/probes/sbcl-2.log, sbcl-4.log, sbcl-6.log): `load`
 *   gives T; an error stops the load (the form after it does not run, a definition before it stays); a
 *   name without its type finds the file with the type of the sources; a file, a folder and a name with
 *   no file are errors; `read-line` gives the last line without a new line as it is, gives no line for an
 *   empty file, gives one empty line for a lone new line, and keeps a return in a line.
 * - THE DIALECT AS MEASURED on main 9f3a1ce6 (GRADE/439/probes/): a function is given to a builtin
 *   quoted, bare, as a string or as a builtin (facts-1.log, rows 1); the message of (error "boom") is
 *   "boom" between quotes (facts-1.log, rows 2); the reader's message of a string that does not end
 *   (facts-1.log, row 4a); the message of a return-from at the top level (row 4b); a file that cannot be
 *   written gives ENOENT (rows 3); readSync of a folder gives EISDIR (spy-read-2.log, row 5); the pages
 *   of the manual are those of the record of #428; the message and the place of the reader for the three
 *   texts of S-29 (reader-main-1.log: each text run as a script by the binary of main).
 * - TWO ROWS COMPARE THIS BRANCH WITH ITSELF, and say so in the row: S-29 asks the reader of this branch
 *   to agree with the messages recorded on main, and checks that load wraps them; S-15b takes its
 *   expected text from Node's readFileSync, which is what read-file is.
 * - THE ROWS THAT PASS ON THE CODE OF MAIN. On `main` `07ca1374`, with the files of src that this branch
 *   changes put back to it for one run (`GRADE/439/red-final-3.xml`): 5 pass and 63 fail. The five state what
 *   must stay: S-38 (a module of the working folder is required when the folder of the script holds none),
 *   S-39 (with -e a module that only a folder no expression names is not found), S-41 (an embedded module is
 *   found before a module of the same name beside the script), S-44b (a module loaded before is the module a
 *   later ask gives under another alias) and S-45 (the manual, which the red run leaves as it is).
 */
import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test";
import * as fs from "node:fs";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Either } from "../../src/utils/task-either.ts";
import type { AppError } from "../../src/error/types.ts";
import { TLispInterpreterImpl } from "../../src/tlisp/interpreter.ts";
import { createStandaloneInterpreter, type StandaloneProfileOptions } from "../../src/tlisp/profiles/standalone.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { createNil, createString } from "../../src/tlisp/values.ts"; // S-36: the nil of the editor's load; S-14b: a function made by the test
import { createEditorFixture, type EditorFixture } from "../helpers/editor-fixture.ts";

const ROOT = join(import.meta.dir, "../..");
const CLI = join(ROOT, "src/tlisp/cli.ts");
/** A text as a string of T-Lisp: the paths of the private folder hold no quote and no backslash. */
const L = (text: string): string => JSON.stringify(text);

let privateTmp: string;
let privateHome: string;

beforeAll(() => {
  privateTmp = mkdtempSync(join(tmpdir(), "claude-439-tmp-"));
  privateHome = mkdtempSync(join(tmpdir(), "claude-439-home-"));
  mkdirSync(join(privateTmp, "no-path"), { recursive: true }); // an empty TLISP_PATH
});

afterAll(() => {
  rmSync(privateTmp, { recursive: true, force: true });
  rmSync(privateHome, { recursive: true, force: true });
});

/** A fresh interpreter of the standalone profile; its TLISP_PATH is an empty folder unless the row gives one. */
function fresh(options: StandaloneProfileOptions = {}): TLispInterpreterImpl {
  return createStandaloneInterpreter({ allowShell: false, tlispPath: join(privateTmp, "no-path"), ...options });
}

/** The value EXPRESSION gives, as a plain value: a list becomes an array, nil becomes null. Fails when it gives an error. */
function value(interpreter: TLispInterpreterImpl, expression: string): unknown {
  const result = interpreter.execute(expression);
  if (Either.isLeft(result)) throw new Error(`expected a value, got the error ${JSON.stringify(result.left.message)}: ${expression}`);
  const plain = (v: TLispValue): unknown => {
    if (v.type === "list") return (v.value as TLispValue[]).map(plain);
    if (v.type === "nil") return null;
    if ("value" in v) return v.value;
    return v;
  };
  return plain(result.right);
}

/** The error EXPRESSION gives, with its variant, its message, its details and whether it has a diagnostic. Fails when it gives a value. */
function failure(interpreter: TLispInterpreterImpl, expression: string): { variant: string; message: string; details: Record<string, unknown> | undefined; diagnostic: boolean } {
  const result = interpreter.execute(expression);
  if (Either.isRight(result)) throw new Error(`expected an error, got ${JSON.stringify(result.right)}: ${expression}`);
  const error = result.left as Extract<AppError, { type: "EvalError" }>;
  return { variant: error.variant, message: error.message, details: error.details as Record<string, unknown> | undefined, diagnostic: error.diagnostic !== undefined };
}

/** The error EXPRESSION gives, as it is. Fails when it gives a value. */
function errorOf(interpreter: TLispInterpreterImpl, expression: string): Extract<AppError, { type: "EvalError" }> {
  const result = interpreter.execute(expression);
  if (Either.isRight(result)) throw new Error(`expected an error, got ${JSON.stringify(result.right)}: ${expression}`);
  return result.left as Extract<AppError, { type: "EvalError" }>;
}

/** Write a file under the private TMPDIR, with its folders, and give its path. */
function put(name: string, text: string): string {
  const path = join(privateTmp, name);
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, text);
  return path;
}

interface Run { code: number | null; out: string; err: string }

/** The entry point, as bin/tlisp runs it. Its working folder is WORK, made when it is not there; its TLISP_PATH is PATH, or an empty folder. */
function cli(args: string[], options: { work?: string; path?: string } = {}): Run {
  const work = options.work ?? privateTmp;
  mkdirSync(work, { recursive: true });
  const path = options.path ?? join(privateTmp, "no-path");
  const result = Bun.spawnSync({
    cmd: [process.execPath, CLI, ...args],
    cwd: work,
    env: { ...process.env, HOME: privateHome, TMPDIR: privateTmp, TMAX_SOCKET: join(privateTmp, "s"), TLISP_PATH: path },
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
    timeout: 20000,
  });
  const text = (bytes: Uint8Array): string => new TextDecoder().decode(bytes);
  return { code: result.exitCode, out: text(result.stdout), err: text(result.stderr) };
}

/** An interpreter whose standard output is kept, and the text written so far. */
function quiet(): { interpreter: TLispInterpreterImpl; written: () => string } {
  const out: string[] = [];
  return { interpreter: fresh({ stdout: { write: (text: string) => { out.push(text); return true; } } }), written: () => out.join("") };
}

const MODULE = (answer: string): string => `(defmodule tools
  (export answer)

  (defun answer () "${answer}"))
`;
const REQUIRE = "(require-module tools :as tk)";

describe("SPEC-439: append-file in the standalone runtime", () => {
  test("S-1 append-file gives nil, makes the file when it is not there, and writes the string as it is, a character of several bytes and a new line included", () => {
    const path = join(privateTmp, "s1-log.txt");
    expect(value(fresh(), `(append-file ${L(path)} "é 中\\nsecond\\n")`)).toBe(null);
    expect(readFileSync(path, "utf8")).toBe("é 中\nsecond\n");
  });

  test("S-2 a second call adds its string at the end, the first text stays, and the empty string adds nothing", () => {
    const path = join(privateTmp, "s2-log.txt");
    const interpreter = fresh();
    interpreter.execute(`(append-file ${L(path)} "one\\n")`);
    interpreter.execute(`(append-file ${L(path)} "two\\n")`);
    interpreter.execute(`(append-file ${L(path)} "")`);
    expect(readFileSync(path, "utf8")).toBe("one\ntwo\n");
  });

  test("S-3 the text is on disk when the call returns: the next form of one evaluation reads it", () => {
    const path = join(privateTmp, "s3-log.txt");
    expect(value(fresh(), `(progn (append-file ${L(path)} "x") (read-file ${L(path)}))`)).toBe("x");
  });

  test("S-4 the errors: another number of arguments than two, an argument that is not a string, a folder that is not there, a path that begins with a tilde, and a disabled file system", () => {
    const path = join(privateTmp, "s4-log.txt");
    const interpreter = fresh();
    expect(value(interpreter, `(append-file ${L(path)} "x")`)).toBe(null);
    expect(failure(interpreter, `(append-file ${L(path)})`)).toEqual({ variant: "RuntimeError", message: "append-file requires exactly 2 arguments", details: { actual: 1 }, diagnostic: false });
    expect(failure(interpreter, `(append-file ${L(path)} "a" "b")`).message).toBe("append-file requires exactly 2 arguments");
    expect(failure(interpreter, `(append-file ${L(path)} "a" "b")`).details).toEqual({ actual: 3 });
    expect(failure(interpreter, `(append-file 1 "a")`)).toEqual({ variant: "TypeError", message: "append-file requires a string argument", details: { actual: "number" }, diagnostic: false });
    expect(failure(interpreter, `(append-file ${L(path)} 2)`)).toEqual({ variant: "TypeError", message: "append-file requires a string argument", details: { actual: "number" }, diagnostic: false });

    const missing = join(privateTmp, "s4", "no-such-folder", "log.txt");
    const notWritten = failure(interpreter, `(append-file ${L(missing)} "x")`);
    expect(notWritten.message).toBe("append-file failed");
    expect(notWritten.details?.["path"]).toBe(missing);
    expect(String(notWritten.details?.["error"])).toContain("ENOENT");

    // the path is taken as it is written: a tilde is not the home folder (with an expansion the file would be in the private HOME)
    const tilde = failure(fresh(), `(append-file "~/.zz-439-tilde.txt" "x")`);
    expect({ message: tilde.message, namesTheTilde: String(tilde.details?.["error"]).includes("'~/") }).toEqual({ message: "append-file failed", namesTheTilde: true });
    expect(fs.existsSync(join(privateHome, ".zz-439-tilde.txt"))).toBe(false);

    const disabledPath = join(privateTmp, "s4-disabled.txt");
    const disabled = fresh({ allowFilesystem: false });
    expect(failure(disabled, `(append-file ${L(disabledPath)} "x")`).message).toBe("append-file filesystem access is disabled");
    expect(fs.existsSync(disabledPath)).toBe(false);
  });

  test("S-5 a TLispInterpreterImpl made alone has no append-file; doc gives its docstring, which begins with its two parameters and holds the phrases of its docstring listed in the row, and apropos gives the name once", () => {
    const alone = new TLispInterpreterImpl().execute("(append-file \"x\" \"y\")");
    expect(alone._tag).toBe("Left");
    if (Either.isLeft(alone)) expect(alone.left.message).toContain("Undefined symbol: append-file");

    const run = cli(["-e", "(princ (doc 'append-file))"]);
    expect(run.code).toBe(0);
    expect(run.out.startsWith("append-file (path content)\n")).toBe(true);
    expect(run.out).not.toContain("(no docstring)");
    // the sentences of the docstring whose truth the rows of this file assert, and the rows that assert each
    const sentences: [string, string][] = [
      ["at the end of the file PATH and give nil", "S-1"],
      ["The file is made when it is not there", "S-1"],
      ["The write is complete when the call returns:", "S-3"],
      ["Nothing else is written: no new line comes before or after CONTENT.", "S-1, S-2"],
      ["It takes two arguments exactly.", "S-4"],
      ["An argument that is not a string makes an error.", "S-4"],
      ["A file that cannot be written makes an error whose message is append-file failed", "S-4"],
      ["When the file system is disabled the call makes an error and writes nothing.", "S-4"],
      ["PATH is taken as it is written: a tilde is not the home folder, as for write-file.", "S-4"],
    ];
    expect(sentences.filter(([sentence]) => !run.out.includes(sentence)).map(([sentence]) => sentence)).toEqual([]);
    expect(value(fresh(), '(length (filter (lambda (s) (string= s "append-file")) (apropos "append-file")))')).toBe(1);
  });

  test("S-6 a script run by the entry point adds its first argument to a file and exits with 0; run twice, the file holds the two arguments in their order", () => {
    mkdirSync(join(privateTmp, "s6"), { recursive: true });
    const script = put("s6/add.tlisp", "(append-file \"log.txt\" (nth 0 (command-line-args)))\n");
    const first = cli([script, "x"], { work: join(privateTmp, "s6") });
    expect({ code: first.code, err: first.err, text: readFileSync(join(privateTmp, "s6", "log.txt"), "utf8") }).toEqual({ code: 0, err: "", text: "x" });
    const second = cli([script, "y"], { work: join(privateTmp, "s6") });
    expect({ code: second.code, text: readFileSync(join(privateTmp, "s6", "log.txt"), "utf8") }).toEqual({ code: 0, text: "xy" });
  });
});

describe("SPEC-439: the order of the checks", () => {
  test("S-4c the order of the checks for the three primitives: the number of arguments, then the file system, then the types; for for-each-line the function before the file. Two wrong things at once give the error of the first check; for each of the three primitives the number of arguments comes before the file system", () => {
    const disabled = fresh({ allowFilesystem: false });
    expect(failure(disabled, '(append-file 1 "x")').message).toBe("append-file filesystem access is disabled");
    expect(failure(disabled, "(append-file)").message).toBe("append-file requires exactly 2 arguments");
    expect(failure(disabled, "(load 5)").message).toBe("load filesystem access is disabled");
    expect(failure(disabled, "(load)").message).toBe("load requires exactly 1 argument");
    expect(failure(disabled, "(for-each-line 5 7)").message).toBe("for-each-line filesystem access is disabled");
    expect(failure(disabled, "(for-each-line)").message).toBe("for-each-line requires exactly 2 arguments");
    const allowed = fresh();
    expect(failure(allowed, "(for-each-line 5 7)").message).toBe("for-each-line requires a function");
    expect(failure(allowed, "(for-each-line (lambda (line) nil) 5)").message).toBe("for-each-line requires a string argument");
  });
});

describe("SPEC-439: a file read line by line with for-each-line", () => {
  /** Make every read of a file by the code of this process known to ONREAD, with its size in bytes. Gives what ends it. */
  function watchReads(onRead: (size: number) => void): { restore: () => void } {
    const read = fs.readSync;
    const spy = spyOn(fs, "readSync");
    spy.mockImplementation(((fd: number, buffer: Buffer, offset: number, length: number, position: number | null) => {
      const size = read(fd, buffer, offset, length, position);
      onRead(size);
      return size;
    }) as typeof fs.readSync);
    return { restore: () => spy.mockRestore() };
  }

  /** An interpreter with a global list ZZ-LINES; the lines the callback saw, as an array; the expression that reads FILE with the callback. */
  function reader(options: StandaloneProfileOptions = {}): { interpreter: TLispInterpreterImpl; seen: () => string[]; read: (file: string, callback?: string) => string } {
    const interpreter = fresh(options);
    interpreter.execute("(defvar zz-lines (list))");
    return {
      interpreter,
      seen: () => value(interpreter, "(reverse zz-lines)") as string[],
      read: (file: string, callback = "(lambda (line) (setq zz-lines (cons line zz-lines)))") => `(for-each-line ${callback} ${L(file)})`,
    };
  }

  test("S-7 for-each-line calls the function with each line of the file, a string, from the first to the last, and gives nil: with a file that ends with a new line and with one that does not", () => {
    // the callback of the reader gives the list it builds: its value is not the value of the call (read-1 of codex: the last line without a new line gave it)
    const ended = reader();
    expect({ value: value(ended.interpreter, ended.read(put("s7.txt", "one\ntwo\nthree\n"))), lines: ended.seen() }).toEqual({ value: null, lines: ["one", "two", "three"] });
    expect(value(ended.interpreter, "(mapcar 'stringp zz-lines)")).toEqual([true, true, true]);
    const open = reader();
    expect({ value: value(open.interpreter, open.read(put("s7b.txt", "one\ntwo\nthree"))), lines: open.seen() }).toEqual({ value: null, lines: ["one", "two", "three"] });
  });

  test("S-8 the ends of a file: the last line gives its text when the file does not end with a new line; a new line at the end adds no empty line; an empty file gives no line; a lone new line gives one empty line", () => {
    const first = reader();
    first.interpreter.execute(first.read(put("s8a.txt", "a\nb")));
    expect(first.seen()).toEqual(["a", "b"]);
    const second = reader();
    second.interpreter.execute(second.read(put("s8b.txt", "a\n")));
    expect(second.seen()).toEqual(["a"]);
    const third = reader();
    third.interpreter.execute(third.read(put("s8c.txt", "a\n\n")));
    expect(third.seen()).toEqual(["a", ""]);
    const fourth = reader();
    expect(value(fourth.interpreter, fourth.read(put("s8d.txt", "")))).toBe(null);
    expect(fourth.seen()).toEqual([]);
    const fifth = reader();
    fifth.interpreter.execute(fifth.read(put("s8e.txt", "\n")));
    expect(fifth.seen()).toEqual([""]);
  });

  test("S-9 only a new line ends a line: a return before it is part of the line, and a return alone does not end one", () => {
    const crlf = reader();
    crlf.interpreter.execute(crlf.read(put("s9a.txt", "a\r\nb\r")));
    expect(crlf.seen()).toEqual(["a\r", "b\r"]);
    const cr = reader();
    cr.interpreter.execute(cr.read(put("s9b.txt", "a\rb")));
    expect(cr.seen()).toEqual(["a\rb"]);
  });

  test("S-10 the function is a lambda, a symbol, a bare name or a string that names a function of the global scope, or a builtin", () => {
    const file = put("s10.txt", "one\ntwo\n");
    const collect = "(defun zz-see (line) (setq zz-lines (cons line zz-lines)))";
    for (const callback of ["'zz-see", "zz-see", `"zz-see"`, "(lambda (line) (setq zz-lines (cons line zz-lines)))"]) {
      const { interpreter, seen, read } = reader();
      interpreter.execute(collect);
      expect({ callback, lines: (value(interpreter, read(file, callback)), seen()) }).toEqual({ callback, lines: ["one", "two"] });
    }
    const printed = quiet();
    printed.interpreter.execute(`(for-each-line print ${L(file)})`);
    expect(printed.written()).toBe("\"one\"\n\"two\"\n");
  });

  test("S-16 a TLispInterpreterImpl made alone has no for-each-line; doc gives its docstring with its two parameters and the phrases of its docstring listed in the row, and apropos gives the name once", () => {
    const alone = new TLispInterpreterImpl().execute("(for-each-line (lambda (line) line) \"x\")");
    expect(alone._tag).toBe("Left");
    if (Either.isLeft(alone)) expect(alone.left.message).toContain("Undefined symbol: for-each-line");

    const run = cli(["-e", "(princ (doc 'for-each-line))"]);
    expect(run.code).toBe(0);
    expect(run.out.startsWith("for-each-line (function file)\n")).toBe(true);
    expect(run.out).not.toContain("(no docstring)");
    const phrases = [
      "from the first to the last, and give nil, whatever FUNCTION gives.", // S-7, S-11
      "A line ends at a new line; a return before that new line is part of the line.", // S-9
      "The last line gives its text when the file does not end with a new line.", // S-8
      "An empty file calls FUNCTION with no line; a file of one new line calls it with one empty line.", // S-8
      "The lines are those of the text read-file gives for FILE", // S-15b, S-15c
      "a mark of byte order at the start of the file is a character of the first line.", // S-15c
      "The file is read in pieces of 65,536 bytes", // S-14, S-15 (the size of the first read)
      "a line is given to FUNCTION when the piece that holds its end has been read", // S-14 (a line between the first read and the last)
      "A file no longer than one piece is read whole", // S-14 (one read of its whole size)
      "one line is held whole, however long it is, so a file of one line is held whole.", // S-15 (a line longer than a piece)
      "FUNCTION is a function, or a symbol or a string that names a function of the global scope.", // S-10
      "stops the reading and is the error of the call:", // S-13
      "the lines before it were given to FUNCTION and the lines after it are not, though the rest of the piece read last was read from the file.", // S-13
      "An error is the only way for FUNCTION to stop the reading before the end", // S-13c
      "A file that cannot be read makes an error whose message is for-each-line failed", // S-12
      "for a file that cannot be opened, FUNCTION is not called.", // S-12
      "Reading stops at the first read that brings no bytes", // S-14c
      "A function that appends to FILE a line for each line it is given keeps the call running without end when the file ends with a new line", // probes/round1-2.log row 1 (it did not end in 20 s; the file ended with a new line); S-14c: a last line without one is given after the read that brought nothing, and the call ends
      "FUNCTION is looked up once, before the file is read", // S-10b

    ];
    expect(phrases.filter((phrase) => !run.out.includes(phrase))).toEqual([]);
    expect(value(fresh(), '(length (filter (lambda (s) (string= s "for-each-line")) (apropos "for-each-line")))')).toBe(1);
  });

  test("S-17 a script run by the entry point reads a file line by line: it gives the number of its lines and the last line, and exits with 0", () => {
    mkdirSync(join(privateTmp, "s17"), { recursive: true });
    const script = put("s17/s.tlisp", `(defvar zz-n 0)
(defvar zz-last "")
(for-each-line (lambda (line) (setq zz-n (+ zz-n 1)) (setq zz-last line)) "lines.txt")
(print (list zz-n zz-last))
`);
    put("s17/lines.txt", "one\ntwo\nthree");
    const run = cli([script], { work: join(privateTmp, "s17") });
    expect({ code: run.code, out: run.out, err: run.err }).toEqual({ code: 0, out: "(3 \"three\")\n", err: "" });
  });

  test("S-11 the value of the function is not used: a function that gives nil, one that gives a number and one that gives the line each get every line, with a file that ends with a new line and with one that does not, and for-each-line gives nil", () => {
    for (const text of ["a\nb\n", "a\nb"]) {
      for (const body of ["nil", "42", "line"]) {
        const { interpreter, seen, read } = reader();
        const file = put(`s11-${text.length}-${body}.txt`, text);
        expect({ text, body, value: value(interpreter, read(file, `(lambda (line) (progn (setq zz-lines (cons line zz-lines)) ${body}))`)), lines: seen() }).toEqual({ text, body, value: null, lines: ["a", "b"] });
      }
    }
  });

  test("S-12 the errors: a number, a symbol that names nothing and a symbol that names a number, another number of arguments than two, a file that is not a string, a file that is not there, a folder, and a disabled file system; the function is not called in the three last cases", () => {
    const file = put("s12.txt", "a\n");
    const interpreter = fresh();
    interpreter.execute("(defvar zz-lines (list))");
    const callback = "(lambda (line) (setq zz-lines (cons line zz-lines)))";
    expect(failure(interpreter, `(for-each-line 5 ${L(file)})`)).toEqual({ variant: "TypeError", message: "for-each-line requires a function", details: { actual: "number" }, diagnostic: false });
    // a symbol given quoted: one that names nothing, and one that names a variable bound to a number
    expect(failure(interpreter, `(for-each-line 'zz-never-bound-439 ${L(file)})`).message).toBe("for-each-line requires a function");
    interpreter.execute("(defvar zz-n 5)");
    expect(failure(interpreter, `(for-each-line 'zz-n ${L(file)})`).message).toBe("for-each-line requires a function");
    expect(failure(interpreter, `(for-each-line ${callback})`).message).toBe("for-each-line requires exactly 2 arguments");
    expect(failure(interpreter, `(for-each-line ${callback} ${L(file)} 1)`).message).toBe("for-each-line requires exactly 2 arguments");
    expect(failure(interpreter, `(for-each-line ${callback} 5)`)).toEqual({ variant: "TypeError", message: "for-each-line requires a string argument", details: { actual: "number" }, diagnostic: false });

    const missing = join(privateTmp, "s12-no-such.txt");
    const notThere = failure(interpreter, `(for-each-line ${callback} ${L(missing)})`);
    expect(notThere.message).toBe("for-each-line failed");
    expect(notThere.details?.["path"]).toBe(missing);
    const folder = join(privateTmp, "s12-folder");
    mkdirSync(folder, { recursive: true });
    const isFolder = failure(interpreter, `(for-each-line ${callback} ${L(folder)})`);
    expect({ message: isFolder.message, path: isFolder.details?.["path"], eisdir: String(isFolder.details?.["error"]).includes("EISDIR") }).toEqual({ message: "for-each-line failed", path: folder, eisdir: true });
    expect(value(interpreter, "(length zz-lines)")).toBe(0);

    const disabled = fresh({ allowFilesystem: false });
    disabled.execute("(defvar zz-lines (list))");
    expect(failure(disabled, `(for-each-line ${callback} ${L(file)})`).message).toBe("for-each-line filesystem access is disabled");
    expect(value(disabled, "(length zz-lines)")).toBe(0);
  });

  test("S-13 an error made by the function is the answer of the call: the two lines before its line were given to the function, the lines after its line were not, and the error is the error of the function; the same at the last line of a file that does not end with a new line", () => {
    const file = put("s13.txt", "1\n2\n3\n4\n5\n");
    const { interpreter, seen, read } = reader();
    const failed = failure(interpreter, read(file, `(lambda (line) (if (string= line "3") (zz-missing-439 line) (setq zz-lines (cons line zz-lines))))`));
    expect({ message: failed.message, variant: failed.variant, lines: seen() }).toEqual({ message: "Undefined symbol: zz-missing-439", variant: "UndefinedSymbol", lines: ["1", "2"] });
    // the same at the last line of a file that does not end with a new line
    const second = reader();
    const atTheEnd = failure(second.interpreter, second.read(put("s13-open.txt", "1\n2\n3"), `(lambda (line) (if (string= line "3") (zz-missing-439 line) (setq zz-lines (cons line zz-lines))))`));
    expect({ message: atTheEnd.message, lines: second.seen() }).toEqual({ message: "Undefined symbol: zz-missing-439", lines: ["1", "2"] });
  });

  test("S-13b the error a builtin given as FUNCTION makes is that error, not for-each-line failed: car, and funcall", () => {
    const file = put("s13b.txt", "1\n2\n");
    const interpreter = fresh();
    expect(failure(interpreter, `(for-each-line car ${L(file)})`).message).toBe("car requires a list argument");
    expect(failure(interpreter, `(for-each-line funcall ${L(file)})`).message).toBe("Undefined function: 1");
  });

  test("S-13c a return-from written in a lambda given to for-each-line exits the lambda, as it does for mapcar: the expression of the lambda after it is not evaluated for that line, the line itself and the others are read, and the function around the call goes on", () => {
    // the dialect as measured (GRADE/439/probes/exits-1.log, rows 1 and 2): a return-from exits the function whose body holds it.
    // The expression AFTER the return-from is evaluated for three lines of four: it tells "the lambda was left" from "nothing happened".
    const file = put("s13c.txt", "1\n2\n3\n4\n");
    const callback = `(lambda (line) (if (string= line "3") (return-from zz-around-439 'found) nil) (setq zz-lines (cons line zz-lines)))`;
    const interpreter = reader().interpreter;
    interpreter.execute(`(defun zz-around-mapcar-439 () (mapcar ${callback} (list "1" "2" "3" "4")) 'not-found)`);
    interpreter.execute(`(defun zz-around-each-439 () (for-each-line ${callback} ${L(file)}) 'not-found)`);
    const withMapcar = value(interpreter, "(zz-around-mapcar-439)");
    const seenWithMapcar = value(interpreter, "(length zz-lines)");
    interpreter.execute("(setq zz-lines (list))");
    expect({ withEach: value(interpreter, "(zz-around-each-439)"), seenWithEach: value(interpreter, "(length zz-lines)"), withMapcar, seenWithMapcar }).toEqual({ withEach: "not-found", seenWithEach: 3, withMapcar: "not-found", seenWithMapcar: 3 });
  });

  test("S-10b the function is looked up once, before the file is read: a function defined again under the name given to for-each-line during the reading does not get the lines after, for a name given bare, quoted or as a string", () => {
    // The redefinition is made with eval: a defun written in the lambda itself defines the name in the scope of the
    // lambda and leaves the global name as it was (GRADE/439/probes/lookup-1.log, rows 1c and 2c). The row asserts
    // that the global name was redefined: without that, it would prove nothing about the lookup.
    const file = put("s10b.txt", "1\n2\n3\n");
    const redefine = `(eval '(defun zz-see-439 (line) (setq zz-lines (cons (string-append "second " line) zz-lines))))`;
    for (const form of ["zz-see-439", "'zz-see-439", `"zz-see-439"`]) {
      const interpreter = fresh();
      interpreter.execute("(defvar zz-lines (list))");
      interpreter.execute(`(defun zz-see-439 (line) (setq zz-lines (cons (string-append "first " line) zz-lines)) (if (string= line "1") ${redefine}))`);
      value(interpreter, `(for-each-line ${form} ${L(file)})`);
      const lines = value(interpreter, "(reverse zz-lines)");
      interpreter.execute("(setq zz-lines (list))");
      expect({ form, lines, theNameAfter: value(interpreter, `(progn (zz-see-439 "x") (reverse zz-lines))`) }).toEqual({ form, lines: ["first 1", "first 2", "first 3"], theNameAfter: ["second x"] });
    }
  });

  test("S-13d the error a function makes is given as it is: the error of the call has the variant, the message, the details, the place of the failure and four fields of the diagnostic (severity, code, message, help) of the error that function makes when it is called alone", () => {
    const file = put("s13d.txt", "a\nb\n");
    const interpreter = fresh();
    interpreter.execute("(defvar zz-lines (list))");
    interpreter.execute("(defun zz-see-439 (line) (zz-missing-439 line))");
    const alone = errorOf(interpreter, '(zz-see-439 "a")');
    const through = errorOf(interpreter, `(for-each-line 'zz-see-439 ${L(file)})`);
    // the places and the frames are not compared: the two calls are written in two different strings
    const shape = (error: ReturnType<typeof errorOf>): unknown => ({
      variant: error.variant,
      message: error.message,
      details: error.details,
      diagnostic: error.diagnostic && { severity: error.diagnostic.severity, code: error.diagnostic.code, message: error.diagnostic.message, help: error.diagnostic.help },
      failure: error.snapshot?.failure && { line: error.snapshot.failure.line, column: error.snapshot.failure.column },
    });
    expect(shape(through)).toEqual(shape(alone));
  });

  test("S-14 the file is read in pieces: a file of 200,000 lines is read by more than one read that brought bytes, the first read is not the whole file, no read is longer than the first, no line is handed to the function before the first read, lines were handed to the function before the last read was made, and a file no longer than one piece is read by one read of its whole size", () => {
    const lines = 200_000;
    const file = put("s14.txt", Array.from({ length: lines }, (_, i) => `line ${i + 1}\n`).join(""));
    const sizes: number[] = [];
    const handed: number[] = []; // the lines handed to the function when each read was made
    const seen: string[] = [];
    const watch = watchReads((size) => { sizes.push(size); handed.push(seen.length); });
    try {
      const interpreter = fresh();
      interpreter.defineBuiltin("zz-saw-439", (args: TLispValue[]) => {
        seen.push(String((args[0] as { value: unknown }).value));
        return Either.right(createNil());
      });
      interpreter.execute(`(for-each-line (lambda (line) (zz-saw-439 line)) ${L(file)})`);
    } finally { watch.restore(); }
    const first = sizes[0];
    if (first === undefined) throw new Error("the file was not read through readSync");
    // more than one read that brought bytes, and the first is not the whole file
    expect(sizes.filter((size) => size > 0).length).toBeGreaterThan(1);
    expect(first).toBeLessThan(statSync(file).size);
    expect(Math.max(...sizes)).toBe(first);
    expect({ count: seen.length, first: seen[0], last: seen.at(-1) }).toEqual({ count: lines, first: "line 1", last: `line ${lines}` });
    // no line before the first read; lines were handed to the function before the last read was made
    expect(handed[0]).toBe(0);
    expect(handed.at(-1)).toBeGreaterThan(0);
    // a file no longer than one piece: one read brings its whole size
    const small = put("s14-small.txt", "a\nb\n");
    const smallSizes: number[] = [];
    const smallWatch = watchReads((size) => smallSizes.push(size));
    try {
      fresh().execute(`(for-each-line (lambda (line) nil) ${L(small)})`);
    } finally { smallWatch.restore(); }
    expect(smallSizes.filter((size) => size > 0)).toEqual([statSync(small).size]);
  });

  test("S-14b the descriptor of the file is closed once on every way out (a file read to its end, an error of the function at a line that ends with a new line and at a last line that does not, a function that throws, a folder, a read that fails after lines were given); it is not opened for a file that is not there; and a close that fails changes neither the answer, nor the error of the function, nor what the function throws", () => {
    const open = fs.openSync;
    const close = fs.closeSync;
    const read = fs.readSync;
    /** Spies on the three calls of the file system that for-each-line makes: what was opened and what was closed; a read that throws; a close that throws after it closed. */
    const watch = (options: { readThatFails?: number; closeFails?: boolean } = {}): { opened: number[]; closed: number[]; restore: () => void } => {
      const opened: number[] = [];
      const closed: number[] = [];
      let reads = 0;
      const openSpy = spyOn(fs, "openSync").mockImplementation(((...args: unknown[]) => { const descriptor = (open as (...a: unknown[]) => number)(...args); opened.push(descriptor); return descriptor; }) as typeof fs.openSync);
      // the attempt is recorded BEFORE the real close: a second close of one descriptor throws, and the throw must not hide the attempt
      const closeSpy = spyOn(fs, "closeSync").mockImplementation(((descriptor: number) => { closed.push(descriptor); (close as (...a: unknown[]) => void)(descriptor); if (options.closeFails) throw new Error("the close failed (made by the test)"); }) as typeof fs.closeSync);
      const readSpy = spyOn(fs, "readSync").mockImplementation(((...args: unknown[]) => {
        reads += 1;
        if (reads === options.readThatFails) throw Object.assign(new Error("the read failed (made by the test)"), { code: "EIO" });
        return (read as (...a: unknown[]) => number)(...args);
      }) as typeof fs.readSync);
      return { opened, closed, restore: () => { openSpy.mockRestore(); closeSpy.mockRestore(); readSpy.mockRestore(); } };
    };
    const once = (opened: number[], closed: number[]): boolean => opened.length === 1 && closed.length === 1 && closed[0] === opened[0];
    const collect = "(lambda (line) (setq zz-lines (cons line zz-lines)))";
    const fails = "(lambda (line) (zz-missing-439 line))";
    const withList = (): TLispInterpreterImpl => { const interpreter = fresh(); interpreter.execute("(defvar zz-lines (list))"); return interpreter; };
    const ended = put("s14b.txt", "a\nb\n");

    let w = watch();
    let interpreter = withList();
    try { expect({ value: value(interpreter, `(for-each-line ${collect} ${L(ended)})`), lines: value(interpreter, "(reverse zz-lines)"), closedOnce: once(w.opened, w.closed) }).toEqual({ value: null, lines: ["a", "b"], closedOnce: true }); } finally { w.restore(); }

    w = watch();
    interpreter = withList();
    try { expect({ message: failure(interpreter, `(for-each-line ${fails} ${L(ended)})`).message, lines: value(interpreter, "(length zz-lines)"), closedOnce: once(w.opened, w.closed) }).toEqual({ message: "Undefined symbol: zz-missing-439", lines: 0, closedOnce: true }); } finally { w.restore(); }

    // the error of the function at the last line of a file that does not end with a new line (after the read of the end)
    const openEnded = put("s14b-open.txt", "a\nb");
    w = watch();
    interpreter = withList();
    try { expect({ message: failure(interpreter, `(for-each-line (lambda (line) (if (string= line "b") (zz-missing-439 line) (setq zz-lines (cons line zz-lines)))) ${L(openEnded)})`).message, lines: value(interpreter, "(reverse zz-lines)"), closedOnce: once(w.opened, w.closed) }).toEqual({ message: "Undefined symbol: zz-missing-439", lines: ["a"], closedOnce: true }); } finally { w.restore(); }

    // a function that throws is thrown by the test itself, on a function value made by the test: the primitive is called by the test, and the throw goes on as it is
    w = watch();
    const thrown = new Error("thrown by the function (made by the test)");
    const primitive = fresh().globalEnv.lookup("for-each-line") as { type: string; value: (args: TLispValue[]) => unknown };
    let crossed: unknown = "nothing was thrown";
    try { primitive.value([{ type: "function", value: () => { throw thrown; } }, createString(ended)]); } catch (error) { crossed = error; }
    try { expect({ crossed, closedOnce: once(w.opened, w.closed) }).toEqual({ crossed: thrown, closedOnce: true }); } finally { w.restore(); }

    // the same with a close that fails after it closed: the throw is what crosses, and one close was attempted
    w = watch({ closeFails: true });
    let crossedWithAFailingClose: unknown = "nothing was thrown";
    try { primitive.value([{ type: "function", value: () => { throw thrown; } }, createString(ended)]); } catch (error) { crossedWithAFailingClose = error; }
    try { expect({ crossed: crossedWithAFailingClose, closedOnce: once(w.opened, w.closed) }).toEqual({ crossed: thrown, closedOnce: true }); } finally { w.restore(); }

    const folder = join(privateTmp, "s14b-folder");
    mkdirSync(folder, { recursive: true });
    w = watch();
    try { expect({ message: failure(withList(), `(for-each-line ${collect} ${L(folder)})`).message, closedOnce: once(w.opened, w.closed) }).toEqual({ message: "for-each-line failed", closedOnce: true }); } finally { w.restore(); }

    // 200,000 bytes: the first read brings 65,536 (32,768 lines), the second throws
    const long = put("s14b-long.txt", "x\n".repeat(100_000));
    w = watch({ readThatFails: 2 });
    interpreter = withList();
    try {
      const failed = failure(interpreter, `(for-each-line ${collect} ${L(long)})`);
      expect({ message: failed.message, read: String(failed.details?.["error"]), lines: value(interpreter, "(length zz-lines)"), closed: w.closed }).toEqual({ message: "for-each-line failed", read: "the read failed (made by the test)", lines: 32_768, closed: w.opened });
    } finally { w.restore(); }

    w = watch({ closeFails: true });
    interpreter = withList();
    try { expect(value(interpreter, `(for-each-line ${collect} ${L(ended)})`)).toBe(null); } finally { w.restore(); }
    w = watch({ closeFails: true });
    try { expect(failure(withList(), `(for-each-line ${fails} ${L(ended)})`).message).toBe("Undefined symbol: zz-missing-439"); } finally { w.restore(); }

    w = watch();
    try { expect({ message: failure(withList(), `(for-each-line ${collect} ${L(join(privateTmp, "s14b-none.txt"))})`).message, opened: w.opened.length, closed: w.closed.length }).toEqual({ message: "for-each-line failed", opened: 0, closed: 0 }); } finally { w.restore(); }
  });

  test("S-14c a file that grows while it is read: what the function appends before the read that brings no bytes is read with the rest (a line appended while an earlier line is given, and an append joined to a line longer than a piece); what it appends while the last line, without a new line, is given is not read; and a function that appends a bounded number of lines sees the call end", () => {
    // each append is made once, by a counter: a code that gave a line again would fail the row, not grow the file without end
    const early = put("s14c-early.txt", "1\n2\n");
    const one = fresh();
    one.execute("(defvar zz-lines (list))");
    one.execute("(defvar zz-appends 0)");
    one.execute(`(for-each-line (lambda (line) (setq zz-lines (cons line zz-lines)) (if (and (string= line "1") (= zz-appends 0)) (progn (setq zz-appends 1) (append-file ${L(early)} "3\\n")))) ${L(early)})`);
    expect(value(one, "(reverse zz-lines)")).toEqual(["1", "2", "3"]);

    const last = put("s14c-last.txt", "1\nx");
    const two = fresh();
    two.execute("(defvar zz-lines (list))");
    two.execute("(defvar zz-appends 0)");
    two.execute(`(for-each-line (lambda (line) (setq zz-lines (cons line zz-lines)) (if (and (string= line "x") (= zz-appends 0)) (progn (setq zz-appends 1) (append-file ${L(last)} "y\\n")))) ${L(last)})`);
    expect({ lines: value(two, "(reverse zz-lines)"), file: value(two, `(read-file ${L(last)})`) }).toEqual({ lines: ["1", "x"], file: "1\nxy\n" });

    const long = put("s14c-long.txt", `1\n${"a".repeat(200_000)}`);
    const three = fresh();
    three.execute("(defvar zz-lines (list))");
    three.execute("(defvar zz-appends 0)");
    three.execute(`(for-each-line (lambda (line) (if (and (string= line "1") (= zz-appends 0)) (progn (setq zz-appends 1) (setq zz-lines (cons 1 zz-lines)) (append-file ${L(long)} "b\\n")) (if (string= line "1") nil (setq zz-lines (cons (length line) zz-lines))))) ${L(long)})`);
    expect(value(three, "(reverse zz-lines)")).toEqual([1, 200_001]);

    const bounded = put("s14c-bounded.txt", "1\n2\n");
    const four = fresh();
    four.execute("(defvar zz-n-439 0)");
    four.execute(`(for-each-line (lambda (line) (setq zz-n-439 (+ zz-n-439 1)) (if (< zz-n-439 100) (append-file ${L(bounded)} "more\\n"))) ${L(bounded)})`);
    expect(value(four, "zz-n-439")).toBe(101);
  });

  test("S-15 a character of several bytes that the end of a piece cuts in two is one character of its line", () => {
    const size = put("s15-size.txt", "b".repeat(1_000_000));
    const sizes: number[] = [];
    const watch = watchReads((size) => sizes.push(size));
    try {
      fresh().execute(`(for-each-line (lambda (line) nil) ${L(size)})`);
    } finally { watch.restore(); }
    const piece = Math.max(...sizes);
    expect(piece).toBeLessThan(1_000_000);
    // the size of a piece, as the docstring of for-each-line says
    expect(sizes[0]).toBe(65_536);
    expect(piece).toBe(65_536);
    const first = `a${"a".repeat(piece - 2)}`;
    const file = put("s15.txt", `${first}é\n中\n`);
    const { interpreter, seen } = reader();
    interpreter.execute(`(for-each-line (lambda (line) (setq zz-lines (cons line zz-lines))) ${L(file)})`);
    const got = seen() as string[];
    expect(got.map((line) => line.length)).toEqual([piece, 1]);
    expect(got[0]!.at(-1)).toBe("é");
    expect(got[1]).toBe("中");
  });

  test("S-15b a character of which the file holds only the first bytes at its end gives what read-file gives for the file: the lines of its text (the last line is given, and the call gives nil)", () => {
    // the oracle is readFileSync with utf8, which read-file uses: a sequence that is not complete at the end of a file
    // reads as the replacement character
    const cut = Buffer.concat([Buffer.from("ab\n", "utf8"), Buffer.from("é", "utf8").subarray(0, 1)]);
    const file = join(privateTmp, "s15b.txt");
    writeFileSync(file, cut);
    const text = readFileSync(file, "utf8");
    expect(value(fresh(), `(read-file ${L(file)})`)).toBe(text);
    // the call gives nil for that last line
    expect(value(fresh(), `(for-each-line (lambda (line) line) ${L(file)})`)).toBe(null);
    const { interpreter, seen } = reader();
    interpreter.execute(`(for-each-line (lambda (line) (setq zz-lines (cons line zz-lines))) ${L(file)})`);
    const lines = seen();
    // the file does not end with a new line: its lines joined by one give its text
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.join("\n")).toBe(text);
  });

  test("S-15c the lines are those of the text read-file gives: a mark of byte order at the start of the file is a character of the first line, and a byte that is no character is the replacement character", () => {
    // read-1 of codex: a decoder made without ignoreBOM took the mark away, where read-file keeps it
    // (GRADE/439/probes/after-read-1.log, row 1)
    // the file, its bytes, the lines for-each-line gives, and the text read-file gives
    const cases: [string, number[], string[], string][] = [
      ["s15c.txt", [0xef, 0xbb, 0xbf, 0x61, 0x0a, 0x62], ["\uFEFFa", "b"], "\uFEFFa\nb"],
      ["s15d.txt", [0x61, 0xff, 0x62, 0x0a], ["a\uFFFDb"], "a\uFFFDb\n"],
    ];
    for (const [name, bytes, expected, text] of cases) {
      const file = join(privateTmp, name);
      writeFileSync(file, new Uint8Array(bytes));
      const read = reader();
      read.interpreter.execute(`(for-each-line (lambda (line) (setq zz-lines (cons line zz-lines))) ${L(file)})`);
      expect({ name, byReadFile: value(fresh(), `(read-file ${L(file)})`), lines: read.seen() }).toEqual({ name, byReadFile: text, lines: expected });
    }
  });
});

describe("SPEC-439: load", () => {
  test("S-18 load reads a file that defines a function, the code after the load calls it, and load gives t", () => {
    const file = put("s18-lib.tlisp", "(defun zz-double (n) (* 2 n))\n");
    expect(value(fresh(), `(list (load ${L(file)}) (zz-double 21))`)).toEqual([true, 42]);
  });

  test("S-18b through the asynchronous evaluator: load evaluates the file in the global scope and gives t, for-each-line gives nil, and a load that fails gives the error with the file and the line", async () => {
    const file = put("s18b-lib.tlisp", "(defun zz-async-439 () 7)\n");
    const interpreter = fresh();
    expect(await interpreter.executeAsync(`(load ${L(file)})`)).toEqual({ _tag: "Right", right: { type: "boolean", value: true } });
    expect(value(interpreter, "(zz-async-439)")).toBe(7);
    expect(await interpreter.executeAsync(`(for-each-line (lambda (line) nil) ${L(put("s18b.txt", "a\nb\n"))})`)).toEqual({ _tag: "Right", right: createNil() });
    const failed = await interpreter.executeAsync(`(load ${L(put("s18b-bad.tlisp", "\n(zz-undefined-async-439)\n"))})`);
    expect(Either.isLeft(failed) ? failed.left.message : "a value").toBe(`load: ${join(privateTmp, "s18b-bad.tlisp")}:2: Undefined symbol: zz-undefined-async-439`);
  });

  test("S-19 each form runs in the global scope: a function, a variable made at the top level of the file and a module the file loads are seen by the code after the load, by eval too, and the forms of the file see a variable made before the load", () => {
    put("s19-mods/tools.tlisp", MODULE("from-the-module"));
    const file = put("s19-lib.tlisp", `
(defvar zz-from-file (+ zz-before 1))
(defun zz-read-file () zz-from-file)
(require-module tools :as tk)
(defun zz-call-module () (tk/answer))
`);
    const interpreter = fresh({ cwd: join(privateTmp, "s19-mods") });
    interpreter.execute("(defvar zz-before 7)");
    expect(value(interpreter, `(progn (load ${L(file)}) (list zz-from-file (zz-read-file) (zz-call-module)))`)).toEqual([8, 8, "from-the-module"]);
    // by eval too: the three through eval
    expect(value(interpreter, "(eval '(list zz-from-file (zz-read-file) (zz-call-module)))")).toEqual([8, 8, "from-the-module"]);
  });

  test("S-19b a function the file defines is in the global scope only: a function of a module does not see it, as it does not see a function of a script", () => {
    put("s19b-mods/m2-439.tlisp", `(defmodule m2-439
  (export probe)

  (defun probe () (zz-of-the-file-439)))
`);
    // the file defines a function, then requires the module: the module is a child of the environment of the builtins
    const file = put("s19b-lib.tlisp", `(defun zz-of-the-file-439 () 'from-the-file)
(require-module m2-439 :as m2)
`);
    const interpreter = fresh({ cwd: join(privateTmp, "s19b-mods") });
    expect(value(interpreter, `(progn (load ${L(file)}) (zz-of-the-file-439))`)).toBe("from-the-file");
    expect(failure(interpreter, "(m2/probe)").message).toBe("Undefined symbol: zz-of-the-file-439");
    // the same for a function of the script: the module does not see it either
    const script = fresh({ cwd: join(privateTmp, "s19b-mods") });
    script.execute("(defun zz-of-the-file-439 () 'from-the-script)");
    script.execute("(require-module m2-439 :as m2)");
    expect(failure(script, "(m2/probe)").message).toBe("Undefined symbol: zz-of-the-file-439");
  });

  test("S-20 the value of the last form is not given: a file whose last form is (+ 1 2) gives t, and so does a file with no form and a file of comments", () => {
    expect(value(fresh(), `(load ${L(put("s20a.tlisp", "(+ 1 2)\n"))})`)).toBe(true);
    expect(value(fresh(), `(load ${L(put("s20b.tlisp", ""))})`)).toBe(true);
    expect(value(fresh(), `(load ${L(put("s20c.tlisp", ";; a comment\n;; another\n"))})`)).toBe(true);
  });

  test("S-21 the forms run in their order: what a form of the file writes comes before what the form after the load writes", () => {
    const file = put("s21-lib.tlisp", '(princ "in the file é 中\\n")\n(princ "still in the file\\n")\n');
    const out = quiet();
    out.interpreter.execute(`(progn (princ "before\\n") (load ${L(file)}) (princ "after\\n"))`);
    expect(out.written()).toBe("before\nin the file é 中\nstill in the file\nafter\n");
  });

  test("S-22 a name without .tlisp reads the file of that name with .tlisp appended; a name with another ending is read as it is when a file has it, and is not found when none does; a name with .tlisp reads as it is, and does not get .tlisp appended again when no file has that name; the error of a file read with .tlisp appended names the name as it was given", () => {
    const file = put("s22-lib.tlisp", "(defun zz-here-439 () t)\n");
    const interpreter = fresh();
    expect(value(interpreter, `(load ${L(file.slice(0, -".tlisp".length))})`)).toBe(true);
    expect(value(interpreter, "(zz-here-439)")).toBe(true);
    expect(failure(interpreter, `(load ${L(`${file.slice(0, -".tlisp".length)}.lisp`)})`).message).toBe(`load: file not found '${file.slice(0, -".tlisp".length)}.lisp'`);
    const other = fresh();
    expect(value(other, `(load ${L(file)})`)).toBe(true);
    // a name that ends in .tlisp and names no file does not get .tlisp appended again
    const twice = put("s22-twice.tlisp.tlisp", "(defun zz-twice-439 () 'wrong-file)\n");
    const third = fresh();
    const notThatOne = failure(third, `(load ${L(twice.slice(0, -".tlisp".length))})`);
    expect({ message: notThatOne.message, bound: failure(third, "(zz-twice-439)").message }).toEqual({ message: `load: file not found '${twice.slice(0, -".tlisp".length)}'`, bound: "Undefined symbol: zz-twice-439" });
    // a name with another ending that is a file is read as it is, without .tlisp appended
    const otherEnding = put("s22-other.lisp", "(defun zz-other-ending-439 () 'read)\n");
    const fourth = fresh();
    expect({ value: value(fourth, `(load ${L(otherEnding)})`), called: value(fourth, "(zz-other-ending-439)") }).toEqual({ value: true, called: "read" });
    // a name with another ending that names no file is not found, and neither is that name with .tlisp appended
    expect(failure(fourth, `(load ${L(join(privateTmp, "s22", "none.lisp"))})`).message).toBe(`load: file not found '${join(privateTmp, "s22", "none.lisp")}'`);
    expect(failure(fourth, `(load ${L(join(privateTmp, "s22", "none.lisp"))})`).message).not.toContain("cannot read");
    // a name with another ending for which only the name with .tlisp appended is a file: that one is read
    const onlyWithTlisp = put("s22/only.lisp.tlisp", "(defun zz-only-with-tlisp-439 () 'appended)\n");
    const fifth = fresh();
    expect(value(fifth, `(list (load ${L(onlyWithTlisp.slice(0, -".tlisp".length))}) (zz-only-with-tlisp-439))`)).toEqual([true, "appended"]);
    // the error of a file read with .tlisp appended names the file as it was given
    const appended = put("s22/appended.tlisp", "(defun zz-first-439 () 1)\n\n(zz-undefined-439)\n");
    const sixth = fresh();
    const ofTheAppended = errorOf(sixth, `(load ${L(appended.slice(0, -".tlisp".length))})`);
    expect({ message: ofTheAppended.message, source: ofTheAppended.diagnostic?.source?.name }).toEqual({ message: `load: ${appended.slice(0, -".tlisp".length)}:3: Undefined symbol: zz-undefined-439`, source: appended.slice(0, -".tlisp".length) });
  });

  test("S-23 a file that is not there makes the error load: file not found with the name as it was given; a folder makes load: cannot read with the message of the system, and the name with .tlisp appended is not tried for it, even when that is a file", () => {
    const missing = join(privateTmp, "s23", "zz");
    const notFound = failure(fresh(), `(load ${L(missing)})`);
    expect(notFound).toEqual({ variant: "RuntimeError", message: `load: file not found '${missing}'`, details: { path: missing }, diagnostic: false });
    // a name that ends in .tlisp and names no file is not found too
    const withEnding = failure(fresh(), `(load ${L(`${missing}.tlisp`)})`);
    expect({ message: withEnding.message, details: withEnding.details }).toEqual({ message: `load: file not found '${missing}.tlisp'`, details: { path: `${missing}.tlisp` } });
    const folder = privateTmp;
    const isFolder = failure(fresh(), `(load ${L(folder)})`);
    expect(isFolder.message.startsWith(`load: cannot read '${folder}': `)).toBe(true);
    expect({ path: isFolder.details?.["path"], eisdir: String(isFolder.details?.["error"]).includes("EISDIR") }).toEqual({ path: folder, eisdir: true });
    // a folder is not "no file has that name": the name with .tlisp appended is not tried, even when it is a file
    put("s23-fallback.tlisp", "(defun zz-by-the-fallback-439 () 'read)\n");
    mkdirSync(join(privateTmp, "s23-fallback"), { recursive: true });
    const seventh = fresh();
    const notThatFile = failure(seventh, `(load ${L(join(privateTmp, "s23-fallback"))})`);
    expect({ cannotRead: notThatFile.message.startsWith(`load: cannot read '${join(privateTmp, "s23-fallback")}': `), definedAfter: failure(seventh, "(zz-by-the-fallback-439)").message }).toEqual({ cannotRead: true, definedAfter: "Undefined symbol: zz-by-the-fallback-439" });
  });

  test("S-24 an undefined symbol at line 3 stops the load: the error says the file and line 3 and the message, the forms after it are not evaluated, and the definitions before it stay", () => {
    const file = put("s24-lib.tlisp", `(defun zz-early () 'early)

(zz-undefined-439 1)
(princ "after the failing form\\n")
(defun zz-late () 'late)
`);
    const out = quiet();
    const failed = failure(out.interpreter, `(load ${L(file)})`);
    expect(failed.message).toBe(`load: ${file}:3: Undefined symbol: zz-undefined-439`);
    expect(out.written()).toBe("");
    expect(value(out.interpreter, "(zz-early)")).toBe("early");
    expect(failure(out.interpreter, "(zz-late)").message).toBe("Undefined symbol: zz-late");
  });

  test("S-24b a form that does not read stops the load before any form is evaluated: a function the first form defines is not defined, nothing the file writes is written, and the error says the file and the line of the reader", () => {
    // read-1 of codex: the file is read whole and parsed before any form runs (interpreter.ts), so no definition stays
    const file = put("s24b-lib.tlisp", "(defun zz-first-form-439 () 'first)\n(princ \"written by the file\\n\")\n)\n");
    const out = quiet();
    const failed = failure(out.interpreter, `(load ${L(file)})`);
    expect({ variant: failed.variant, message: failed.message, written: out.written() }).toEqual({ variant: "SyntaxError", message: `load: ${file}:3: Unexpected closing parenthesis at line 3`, written: "" });
    expect(failure(out.interpreter, "(zz-first-form-439)").message).toBe("Undefined symbol: zz-first-form-439");
  });

  test("S-25 an error made by error at line 2 and the error of a builtin at line 3 each say the file, that line and the message of the error", () => {
    const signaled = put("s25a.tlisp", `(princ "one\\n")
(error "boom")
`);
    expect(failure(fresh(), `(load ${L(signaled)})`).message).toBe(`load: ${signaled}:2: "boom"`);
    const builtin = put("s25b.tlisp", `(princ "one\\n")
(princ "two\\n")
(read-file "zz-no-such-file-439")
`);
    expect(failure(fresh(), `(load ${L(builtin)})`).message).toBe(`load: ${builtin}:3: read-file failed`);
  });

  test("S-26 a failure inside a function the file defines, called by a later form of the file, says the line of the failing expression, not that of the call", () => {
    const file = put("s26-lib.tlisp", `(defun zz-f-439 ()
  (zz-inside-439))
(zz-f-439)
`);
    expect(failure(fresh(), `(load ${L(file)})`).message).toBe(`load: ${file}:2: Undefined symbol: zz-inside-439`);
  });

  test("S-27 a failure inside a function of a module says the line of the call in the file, not the line of the module", () => {
    put("s27-mods/m-439.tlisp", `(defmodule m-439
  (export m-bad)

  (defun m-bad ()
    (error "in the module")))
`);
    const file = put("s27-lib.tlisp", `(require-module m-439 :as m)
(m/m-bad)
`);
    expect(failure(fresh({ cwd: join(privateTmp, "s27-mods") }), `(load ${L(file)})`).message).toBe(`load: ${file}:2: "in the module"`);
  });

  test("S-27b a load made inside a function of a module evaluates the file in the global scope, as a load at the top level does", () => {
    put("s27b-mods/m-load-439.tlisp", `(defmodule m-load-439
  (export go)

  (defun go (file)
    (load file)))
`);
    const file = put("s27b-lib.tlisp", "(defun zz-by-module-439 () 'loaded)\n");
    const interpreter = fresh({ cwd: join(privateTmp, "s27b-mods") });
    expect(value(interpreter, `(progn (require-module m-load-439 :as ml) (list (ml/go ${L(file)}) (zz-by-module-439)))`)).toEqual([true, "loaded"]);
  });

  test("S-28 a file loaded by the file that fails: the error says the two files, the line of the load in the first and the line of the failing expression in the second", () => {
    const inner = put("s28-b.tlisp", `;; b

(zz-in-b-439)
`);
    const outer = put("s28-a.tlisp", `(princ "a one\\n")
(load ${L(inner)})
(princ "a after\\n")
`);
    const out = quiet();
    const failed = failure(out.interpreter, `(load ${L(outer)})`);
    expect(failed.message).toBe(`load: ${outer}:2: load: ${inner}:3: Undefined symbol: zz-in-b-439`);
    expect(out.written()).toBe("a one\n");
  });

  test("S-29 a form that does not read says the file, the line and the message recorded on main for the reader: a string that does not end, a close parenthesis with no open one, a list that is not closed", () => {
    // the line and the message are those the reader gives for the same text evaluated alone: the diagnostic of that error
    const texts = [
      `(princ "one\\n")
(princ "unterminated
`,
      `(princ "one\\n")
)
`,
      `(princ "one\\n")
(princ "two"
`,
    ];
    const answers = texts.map((text, index) => {
      const reader = errorOf(fresh(), text);
      const line = reader.diagnostic?.primarySpan?.start.line;
      if (line === undefined) throw new Error(`the reader gave no place for text ${index}`);
      const file = put(`s29-${index}.tlisp`, text);
      // the line and the message are those the reader gives on MAIN (GRADE/439/probes/reader-main-1.log: the
      // binary of main, each text run as a script). The reader of this branch is asked to agree with them.
      return { variant: reader.variant, place: reader.diagnostic?.primarySpan?.start, message: reader.message, said: failure(fresh(), `(load ${L(file)})`).message };
    });
    expect(answers.map((answer) => ({ variant: answer.variant, line: answer.place?.line, column: answer.place?.column, message: answer.message }))).toEqual([
      { variant: "SyntaxError", line: 1, column: 7, message: "Unterminated string literal starting at line 2, column 8" },
      { variant: "SyntaxError", line: 1, column: 0, message: "Unexpected closing parenthesis at line 2" },
      { variant: "SyntaxError", line: 1, column: 0, message: "Expected ')' to close list" },
    ]);
    expect(answers.map((answer) => answer.said)).toEqual([
      `load: ${join(privateTmp, "s29-0.tlisp")}:2: Unterminated string literal starting at line 2, column 8`,
      `load: ${join(privateTmp, "s29-1.tlisp")}:2: Unexpected closing parenthesis at line 2`,
      `load: ${join(privateTmp, "s29-2.tlisp")}:2: Expected ')' to close list`,
    ]);
  });

  test("S-30 a return-from at the top level of the file names no expression: the error says the file, the line of the form that was running and its message", () => {
    const file = put("s30-lib.tlisp", `(princ "one\\n")
(return-from zz 1)
`);
    const out = quiet();
    const failed = failure(out.interpreter, `(load ${L(file)})`);
    expect({ message: failed.message, written: out.written() }).toEqual({ message: `load: ${file}:2: return-from: 'zz' has no enclosing function`, written: "one\n" });
  });

  test("S-30b a return-from inside a form of the file that begins at another line names no expression: the error says the line where that form begins", () => {
    const file = put("s30b-lib.tlisp", `(princ "one\\n")

(let ((zz-x 1))
  (return-from zz-nowhere-439 zz-x)
  zz-x)
`);
    const failed = failure(fresh(), `(load ${L(file)})`);
    expect({ variant: failed.variant, message: failed.message }).toEqual({ variant: "RuntimeError", message: `load: ${file}:3: return-from: 'zz-nowhere-439' has no enclosing function` });
  });

  test("S-31 the handler of condition-case receives the message with the file and the line as a string, and no other name is bound to the error in the handler; the load stopped at the failing form", () => {
    const file = put("s31-lib.tlisp", `(defvar zz-mark-439 'before)
(zz-undefined-439)
(defvar zz-mark-439 'after)
`);
    const interpreter = fresh();
    const message = value(interpreter, `(condition-case err (load ${L(file)}) (error (m) m))`);
    expect(message).toBe(`load: ${file}:2: Undefined symbol: zz-undefined-439`);
    expect(typeof message).toBe("string");
    // no other name is bound to the error in the handler: the name of the clause is not a variable
    expect(failure(interpreter, `(condition-case err (load ${L(file)}) (error (m) err))`).message).toBe("Undefined symbol: err");
    expect(value(interpreter, "zz-mark-439")).toBe("before");
  });

  test("S-32 the diagnostic is kept: for a failure in the file its message is the message of the error, it names the file, and its place is the failing expression (counted from 0); an error that has no diagnostic keeps none", () => {
    const located = put("s32a.tlisp", `(princ "one\\n")

(zz-undefined-439)
`);
    const withDiagnostic = errorOf(fresh(), `(load ${L(located)})`);
    expect(typeof withDiagnostic.diagnostic).toBe("object");
    expect(withDiagnostic.diagnostic?.message).toBe(withDiagnostic.message);
    expect(withDiagnostic.diagnostic?.source).toEqual({ kind: "user", name: located, uri: located });
    expect(withDiagnostic.diagnostic?.primarySpan?.start.line).toBe(2);
    const unlocated = errorOf(fresh(), `(load ${L(put("s32b.tlisp", `(princ "one\\n")

(read-file "zz-no-such-file-439")
`))})`);
    expect(unlocated.diagnostic).toBeUndefined();
    expect(unlocated.message).toContain(":3: read-file failed");
  });

  test("S-32c the diagnostic of a failure in another source names the loaded file and the form of the file that was running: its place is that whole form, from its first character to its last, not a place of the other source", () => {
    // read-1 of codex: the source of the diagnostic named the loaded file while its place stayed in the module
    put("s32c-mods/m7-439.tlisp", `(defmodule m7-439
  (export m-inside)

  (defun m-inside ()
    (zz-undefined-in-the-module-439)))
`);
    const file = put("s32c-lib.tlisp", `(require-module m7-439 :as m7)

(m7/m-inside)
`);
    const failed = errorOf(fresh({ cwd: join(privateTmp, "s32c-mods") }), `(load ${L(file)})`);
    expect(failed.message).toBe(`load: ${file}:3: Undefined symbol: zz-undefined-in-the-module-439`);
    expect({ message: failed.diagnostic?.message, source: failed.diagnostic?.source?.name, line: failed.diagnostic?.primarySpan?.start.line, column: failed.diagnostic?.primarySpan?.start.column }).toEqual({ message: failed.message, source: file, line: 2, column: 0 });
    // the place is the WHOLE form (m7/m-inside), 13 characters: from column 0 to column 13 of its line, counted from 0
    // (the reading before the rebase of 2026-12-13 gave the end of the first token: column 1)
    expect({ line: failed.diagnostic?.primarySpan?.start.line, start: failed.diagnostic?.primarySpan?.start.column, endLine: failed.diagnostic?.primarySpan?.end.line, end: failed.diagnostic?.primarySpan?.end.column }).toEqual({ line: 2, start: 0, endLine: 2, end: 13 });
  });

  test("S-32d the error load answers is a copy of the error of the form: the variant and the details are those of that error, and the snapshot too when that error has one (an error that has none gets one at the call of load, from the evaluator); the diagnostic is a copy that differs in its message and its source, and in its place for a failure in another source; and the diagnostic is another object, the error of the form is equal to a copy of it taken when it was made, and it is not changed", () => {
    put("s32d-mods/m9-439.tlisp", `(defmodule m9-439
  (export m-inside)

  (defun m-inside ()
    (zz-undefined-in-the-module-439)))
`);
    const cases: { name: string; text: string; options?: StandaloneProfileOptions }[] = [
      { name: "an undefined symbol: details, a snapshot, a diagnostic", text: "(zz-undefined-439 1)\n" },
      { name: "the error of a builtin: details, a snapshot, no diagnostic", text: '(read-file "zz-no-such-file-439")\n' },
      { name: "a form that does not read: a diagnostic, a snapshot", text: "(princ \"unterminated\n" },
      { name: "a return-from at the top level: no snapshot, no diagnostic", text: "(return-from zz 1)\n" },
      { name: "a failure in a module: a diagnostic whose place is in the module", text: "(require-module m9-439 :as m9)\n\n(m9/m-inside)\n", options: { cwd: join(privateTmp, "s32d-mods") } },
    ];
    type AnError = ReturnType<typeof errorOf>;
    // the variant and the details are those of the form's error, and the snapshot too when that error has one.
    // An error that has none, a return-from at the top level, gets a snapshot at the call of load, as any error
    // of a builtin does: the evaluator gives it when the error leaves the call, not load.
    const rest = (error: AnError): unknown => ({ variant: error.variant, details: error.details });
    const answers = cases.map((c, index) => {
      const file = put(`s32d-${index}.tlisp`, c.text);
      const interpreter = fresh(c.options);
      // the error of the form as the evaluator hands it to load: the FIRST error at the boundary of executeEach.
      // (The expression that calls load is evaluated through executeEach too: its error is the second.)
      let before: AnError | undefined;
      let kept: AnError | undefined;
      const each = interpreter.executeEach.bind(interpreter);
      interpreter.executeEach = (...args: Parameters<typeof each>) => { const result = each(...args); if (before === undefined && Either.isLeft(result)) { before = result.left as AnError; kept = structuredClone(before); } return result; };
      const after = errorOf(interpreter, `(load ${L(file)})`);
      if (before === undefined) throw new Error(`no error at the boundary for: ${c.name}`);
      const source = { kind: "user", name: file, uri: file };
      return {
        name: c.name,
        anotherObject: after !== before,
        restOfTheCopy: rest(after),
        restOfTheForm: rest(before),
        // the snapshot of the copy beside that of the form: compared when the form's error has one
        snapshotOfTheCopy: before.snapshot === undefined ? "not compared" : after.snapshot,
        snapshotOfTheForm: before.snapshot === undefined ? "not compared" : before.snapshot,
        messageOfTheForm: before.message,
        messageOfTheFormAlone: errorOf(fresh(c.options), c.text).message,
        diagnosticOfTheCopy: after.diagnostic && { ...after.diagnostic, primarySpan: undefined },
        diagnosticOfTheForm: before.diagnostic && { ...before.diagnostic, message: after.message, source, primarySpan: undefined },
        hasDiagnostic: after.diagnostic !== undefined,
        hadDiagnostic: before.diagnostic !== undefined,
        // the diagnostic of the copy is another object than the diagnostic of the form; the form's error is equal to a copy of it taken when it was made
        diagnosticIsAnotherObject: before.diagnostic === undefined ? "no diagnostic" : after.diagnostic !== before.diagnostic ? "another object" : "the same object",
        formEqualToItsCopy: JSON.stringify(before) === JSON.stringify(kept),
        formHasSnapshot: before.snapshot !== undefined,
        copyHasSnapshot: after.snapshot !== undefined,
        framesOfTheCopy: after.snapshot?.frames.map((frame) => frame.name),
        place: after.diagnostic?.primarySpan?.start,
      };
    });
    expect(answers.map((a) => [a.name, a.anotherObject, a.restOfTheCopy, a.snapshotOfTheCopy, a.messageOfTheForm, a.diagnosticOfTheCopy, a.hasDiagnostic])).toEqual(answers.map((a) => [a.name, true, a.restOfTheForm, a.snapshotOfTheForm, a.messageOfTheFormAlone, a.diagnosticOfTheForm, a.hadDiagnostic]));
    // for a failure in another source the place of the diagnostic is the form of the file that was running
    expect(answers[4]!.place).toMatchObject({ line: 2, column: 0 });
    // an error that carries no snapshot gets one at the call of load: the stack of the copy holds the frame of load
    expect(answers.map((a) => [a.formHasSnapshot, a.copyHasSnapshot])).toEqual([[true, true], [true, true], [true, true], [false, true], [true, true]]);
    expect(answers[3]!.framesOfTheCopy).toEqual(["load"]);
    expect(answers.map((a) => [a.diagnosticIsAnotherObject, a.formEqualToItsCopy])).toEqual([
      ["another object", true], ["no diagnostic", true], ["another object", true], ["no diagnostic", true], ["another object", true],
    ]);
  });

  test("S-33 the entry point: a script that loads a file that fails exits with 1 and its error says the file and the line, with its place for an error that has a diagnostic and without for one that has none; a failure in a module names the line of the loaded file; a script that loads a file that loads exits with 0", () => {
    mkdirSync(join(privateTmp, "s33"), { recursive: true });
    put("s33/bad.tlisp", "(defun zz-early () 1)\n\n(zz-undefined-439)\n");
    put("s33/builtin.tlisp", "(princ \"one\\n\")\n(princ \"two\\n\")\n(read-file \"zz-no-such-file-439\")\n");
    put("s33/good.tlisp", "(defun zz-five () 5)\n");
    const script = put("s33/s.tlisp", `(load (nth 0 (command-line-args)))`);
    const located = cli([script, "bad.tlisp"], { work: join(privateTmp, "s33") });
    expect({ code: located.code, said: located.err.includes("load: bad.tlisp:3: Undefined symbol: zz-undefined-439"), place: located.err.includes("--> bad.tlisp:3:2") }).toEqual({ code: 1, said: true, place: true });
    const builtin = cli([script, "builtin.tlisp"], { work: join(privateTmp, "s33") });
    expect({ code: builtin.code, err: builtin.err, out: builtin.out }).toEqual({ code: 1, err: "Error: load: builtin.tlisp:3: read-file failed\n", out: "one\ntwo\n" });
    put("s33/m8-439.tlisp", `(defmodule m8-439
  (export m-inside)

  (defun m-inside ()
    (zz-undefined-in-the-module-439)))
`);
    put("s33/mod-call.tlisp", `(require-module m8-439 :as m8)

(m8/m-inside)
`);
    // the place printed is that of the form of the loaded file (line 3, first column), not line 5 of the module
    const inModule = cli([script, "mod-call.tlisp"], { work: join(privateTmp, "s33") });
    expect({ code: inModule.code, said: inModule.err.includes("load: mod-call.tlisp:3: Undefined symbol: zz-undefined-in-the-module-439"), place: inModule.err.includes("--> mod-call.tlisp:3:1"), placeOfTheModule: inModule.err.includes("mod-call.tlisp:5:") }).toEqual({ code: 1, said: true, place: true, placeOfTheModule: false });
    const good = cli([script, "good.tlisp"], { work: join(privateTmp, "s33") });
    expect(good.code).toBe(0);
    const calls = cli(["-e", '(progn (load "good.tlisp") (print (zz-five)))'], { work: join(privateTmp, "s33") });
    expect({ code: calls.code, out: calls.out }).toEqual({ code: 0, out: "5\nnil\n" });
  });

  test("S-34 each call reads the file again: loaded twice, its forms run twice; changed between two loads, the new text is read", () => {
    const counting = put("s34-count.tlisp", "(setq zz-n-439 (+ zz-n-439 1))\n");
    const interpreter = fresh();
    interpreter.execute("(defvar zz-n-439 0)");
    const reads: string[] = [];
    const readFileSync = fs.readFileSync;
    const spy = spyOn(fs, "readFileSync").mockImplementation(((file: unknown, ...rest: unknown[]) => {
      reads.push(String(file));
      return (readFileSync as (...a: unknown[]) => unknown)(file, ...rest);
    }) as typeof fs.readFileSync);
    try {
      interpreter.execute(`(load ${L(counting)})`);
      interpreter.execute(`(load ${L(counting)})`);
    } finally { spy.mockRestore(); }
    expect(value(interpreter, "zz-n-439")).toBe(2);
    // the text of the file was read by each call: two reads of that path
    expect(reads.filter((file) => file === counting).length).toBe(2);

    const answer = put("s34-answer.tlisp", "(setq zz-answer-439 'first)\n");
    const second = fresh();
    second.execute("(defvar zz-answer-439 'none)");
    second.execute(`(load ${L(answer)})`);
    writeFileSync(answer, "(setq zz-answer-439 'second)\n");
    second.execute(`(load ${L(answer)})`);
    expect(value(second, "zz-answer-439")).toBe("second");
  });

  test("S-34b the same failing file loaded twice names the same line twice: the failure is inside a function the file defines", () => {
    const file = put("s34b-lib.tlisp", `(defun zz-inside-fails-439 ()
  (zz-undefined-inside-439))
(zz-inside-fails-439)
`);
    const interpreter = fresh();
    const first = failure(interpreter, `(load ${L(file)})`).message;
    const again = failure(interpreter, `(load ${L(file)})`).message;
    // the rule: the line of the expression that failed, in the file; it does not depend on how many times the file was loaded before
    const expected = `load: ${file}:2: Undefined symbol: zz-undefined-inside-439`;
    expect({ first, again }).toEqual({ first: expected, again: expected });
  });

  test("S-46 a file that begins with a shebang: the shebang is not taken away, the evaluation fails with #!/usr/bin/env as an undefined symbol at line 1", () => {
    const file = put("s46-lib.tlisp", `#!/usr/bin/env tlisp
(defun zz-shebang-439 () 1)
`);
    const failed = failure(fresh(), `(load ${L(file)})`);
    expect({ variant: failed.variant, said: failed.message }).toEqual({ variant: "UndefinedSymbol", said: `load: ${file}:1: Undefined symbol: #!/usr/bin/env` });
  });

  test("S-47 a file that loads itself is loaded again at each load until the limit of the stack stops it: the entry point exits with 1 and the error names the file at two loads", () => {
    mkdirSync(join(privateTmp, "s47"), { recursive: true });
    put("s47/itself.tlisp", '(load "itself.tlisp")\n');
    const script = put("s47/s.tlisp", '(load "itself.tlisp")\n');
    const run = cli([script], { work: join(privateTmp, "s47") });
    expect({ code: run.code, twoLoads: run.err.includes("load: itself.tlisp:1: load: itself.tlisp:1:"), stackLimit: run.err.includes("Maximum call stack size exceeded.") }).toEqual({ code: 1, twoLoads: true, stackLimit: true });
  });

  test("S-48 a function of the script that fails, called by a form of the file: the line is that of the form of the file that called it", () => {
    const file = put("s48-lib.tlisp", `(princ "one\\n")
(zz-of-the-script-439)
`);
    const interpreter = fresh();
    interpreter.execute("(defun zz-of-the-script-439 () (zz-undefined-in-the-script-439))");
    expect(failure(interpreter, `(load ${L(file)})`).message).toBe(`load: ${file}:2: Undefined symbol: zz-undefined-in-the-script-439`);
  });

  test("S-49 a relative name in a loaded file is beside the working folder, not beside the file that loads it", () => {
    mkdirSync(join(privateTmp, "s49", "lib"), { recursive: true });
    put("s49/lib/inner.tlisp", "(defun zz-inner-439 () 'inner)\n");
    put("s49/lib/outer.tlisp", '(load "inner.tlisp")\n');
    const script = put("s49/s.tlisp", '(load "lib/outer.tlisp")\n(princ "loaded\\n")\n');
    const besideTheFile = cli([script], { work: join(privateTmp, "s49") });
    expect({ code: besideTheFile.code, said: besideTheFile.err.includes("load: lib/outer.tlisp:1: load: file not found 'inner.tlisp'"), out: besideTheFile.out }).toEqual({ code: 1, said: true, out: "" });
    copyFileSync(join(privateTmp, "s49", "lib", "inner.tlisp"), join(privateTmp, "s49", "inner.tlisp"));
    const besideTheWorkingFolder = cli([script], { work: join(privateTmp, "s49") });
    expect({ code: besideTheWorkingFolder.code, out: besideTheWorkingFolder.out }).toEqual({ code: 0, out: "loaded\n" });
  });

  test("S-35 the errors: another number of arguments than one, an argument that is not a string, and a disabled file system, for which no form of the file is evaluated", () => {
    const interpreter = fresh();
    interpreter.execute("(defvar zz-made-by-load-439 0)");
    const file = put("s35-lib.tlisp", "(setq zz-made-by-load-439 1)\n");
    expect(failure(interpreter, "(load)")).toEqual({ variant: "RuntimeError", message: "load requires exactly 1 argument", details: { actual: 0 }, diagnostic: false });
    expect(failure(interpreter, `(load ${L(file)} 1)`).message).toBe("load requires exactly 1 argument");
    expect(failure(interpreter, "(load 5)")).toEqual({ variant: "TypeError", message: "load requires a string argument", details: { actual: "number" }, diagnostic: false });
    const disabled = fresh({ allowFilesystem: false });
    disabled.execute("(defvar zz-made-by-load-439 0)");
    expect(failure(disabled, `(load ${L(file)})`).message).toBe("load filesystem access is disabled");
    expect(value(disabled, "zz-made-by-load-439")).toBe(0);
  });

  test("S-36 a TLispInterpreterImpl made alone has no load, and the load of an Editor keeps its own answers; the API of an Editor binds no for-each-line; doc gives a docstring, which begins with its one parameter and holds the phrases of its docstring listed in the row; apropos gives the name once", async () => {
    const alone = new TLispInterpreterImpl().execute("(load \"x\")");
    expect(alone._tag).toBe("Left");
    if (Either.isLeft(alone)) expect(alone.left.message).toContain("Undefined symbol: load");

    // the load of the editor: not changed by this row. It gives nil, and its error is its own.
    const fixture = await createEditorFixture({ start: false, loadRealCoreBindings: false });
    try {
      const editor = fixture.editor.getInterpreter();
      // for-each-line is bound by the standalone runtime profile alone (the manual says it: S-45)
      expect(editor.globalEnv.lookup("for-each-line")).toBeUndefined();
      const loaded = editor.execute(`(load ${L(put("s36-lib.tlisp", "(defun zz-editor-439 () 1)\n"))})`);
      expect(loaded).toEqual({ _tag: "Right", right: createNil() });
      const missing = editor.execute("(load \"zz-no-such-file-439\")");
      if (Either.isLeft(missing)) expect(missing.left.message).toBe("load: file not found 'zz-no-such-file-439'");
      else throw new Error("the load of the editor gave a value for a file that is not there");
    } finally { fixture.dispose(); }

    const run = cli(["-e", "(princ (doc 'load))"]);
    expect(run.code).toBe(0);
    expect(run.out.startsWith("load (file)\n")).toBe(true);
    expect(run.out).not.toContain("(no docstring)");
    const phrases = [
      "as the top level of a script does; give t.", // S-18, S-19
      "The value of the last form is not given.", // S-20
      "A function the file defines, a variable made at its top level and a module it loads are seen by the code after the load;", // S-19
      "a relative path is beside the working folder of the process.", // S-49
      "the name with .tlisp appended is read;", // S-22
      "No other folder is searched.", // S-49
      "The file is read whole before any form is evaluated.", // S-24b
      "the forms after it are not evaluated and the definitions before it stay.", // S-24, S-31
      "A form that does not read stops the load before any form is evaluated.", // S-24b
      "load: FILE:LINE: MESSAGE; when no line is known, the file and the message: load: FILE: MESSAGE.", // S-24 (the first form; the second was not met: no row)
      "A handler of condition-case receives the message, a string, and nothing else of the error.", // S-31
      "The line is that of the expression that failed when the error places it in the file.", // S-26
      "give the line where the form of the file that was running begins.", // S-27, S-28, S-30, S-30b, S-48
      "A form that does not read gives the line where the reader located its error.", // S-29, S-24b
      "A file that loads itself at its top level, or at its top level loads a file that loads it, is loaded again at each load", // S-47
      "When the system says that no file has that name", // S-23
      "the error and the diagnostic of that file name FILE as it was given.", // S-22
      "A shebang at the start of the file is not taken away: its line reads as symbols, and, when the rest of the file reads, the evaluation fails at line 1.", // S-46
      "load: file not found 'FILE'", // S-23
      "load: cannot read 'FILE': MESSAGE", // S-23
      "Each call reads the text of the file again.", // S-34 (two reads of the path for two loads)
      "When the file system is disabled the call makes an error and no form is evaluated.", // S-35

    ];
    expect(phrases.filter((phrase) => !run.out.includes(phrase))).toEqual([]);
    expect(value(fresh(), '(length (filter (lambda (s) (string= s "load")) (apropos "load")))')).toBe(1);
  });
});

describe("SPEC-439: the folder of the script in the search of require-module", () => {
  const SCRIPT = "(require-module tools :as tk)\n(princ (tk/answer))\n";

  test("S-37 a script run from another folder requires a module beside the script", () => {
    put("scripts/s.tlisp", SCRIPT);
    put("scripts/tools.tlisp", MODULE("beside-the-script"));
    const run = cli([join(privateTmp, "scripts", "s.tlisp")], { work: join(privateTmp, "elsewhere") });
    expect({ code: run.code, out: run.out, err: run.err }).toEqual({ code: 0, out: "beside-the-script", err: "" });
  });

  test("S-38 a script of another folder requires a module of the working folder when the folder of the script holds no module of that name", () => {
    put("scripts2/s.tlisp", SCRIPT);
    put("work/tools.tlisp", MODULE("working-folder"));
    const run = cli([join(privateTmp, "scripts2", "s.tlisp")], { work: join(privateTmp, "work") });
    expect({ code: run.code, out: run.out, err: run.err }).toEqual({ code: 0, out: "working-folder", err: "" });
  });

  test("S-39 with -e there is no folder of a script: a module that is only in a folder no expression names is not found", () => {
    put("scripts3/tools.tlisp", MODULE("beside-no-script"));
    const run = cli(["-e", "(require-module tools :as tk)"], { work: join(privateTmp, "elsewhere") });
    expect(run.code).toBe(1);
    expect(run.err).toContain("Module 'tools' not found");
  });

  test("S-40 a module of the same name beside the script and in the working folder: the one beside the script is loaded", () => {
    put("scripts4/s.tlisp", SCRIPT);
    put("scripts4/tools.tlisp", MODULE("beside-the-script"));
    put("work4/tools.tlisp", MODULE("working-folder"));
    const run = cli([join(privateTmp, "scripts4", "s.tlisp")], { work: join(privateTmp, "work4") });
    expect(run.out).toBe("beside-the-script");
  });

  test("S-41 an embedded module is found before a module of the same name beside the script", () => {
    put("scripts5/s.tlisp", '(require-module std/strings :as s)\n(princ (s/join "," (list "a" "b")))\n');
    put("scripts5/std/strings.tlisp", `(defmodule std/strings
  (export join)

  (defun join (separator items) "FROM-THE-SCRIPT-FOLDER"))
`);
    const run = cli([join(privateTmp, "scripts5", "s.tlisp")], { work: join(privateTmp, "elsewhere") });
    expect({ code: run.code, out: run.out, err: run.err }).toEqual({ code: 0, out: "a,b", err: "" });
  });

  test("S-41b a module of the core path is found before a module of the same name beside the script", () => {
    put("s41b-core/thing-439.tlisp", `(defmodule std/thing-439
  (export answer)

  (defun answer () "the core path"))
`);
    put("s41b-scripts/std/thing-439.tlisp", `(defmodule std/thing-439
  (export answer)

  (defun answer () "the folder of the script"))
`);
    const call = "(progn (require-module std/thing-439 :as t9) (t9/answer))";
    expect(value(fresh({ coreRoot: join(privateTmp, "s41b-core"), scriptDir: join(privateTmp, "s41b-scripts") }), call)).toBe("the core path");
    expect(value(fresh({ coreRoot: join(privateTmp, "s41b-none"), scriptDir: join(privateTmp, "s41b-scripts") }), call)).toBe("the folder of the script");
  });

  test("S-42 the folder is that of the path of the script as it is given: a relative path, a path through a link to the folder of the script, and a link to the file of the script put in another folder, whose own folder is searched and not that of the file", () => {
    put("scripts6/s.tlisp", SCRIPT);
    put("scripts6/tools.tlisp", MODULE("by-a-relative-path"));
    const relative = cli(["scripts6/s.tlisp"], { work: privateTmp });
    expect({ code: relative.code, out: relative.out }).toEqual({ code: 0, out: "by-a-relative-path" });
    symlinkSync(join(privateTmp, "scripts6"), join(privateTmp, "link6"));
    const throughLink = cli(["link6/s.tlisp"], { work: privateTmp });
    expect({ code: throughLink.code, out: throughLink.out }).toEqual({ code: 0, out: "by-a-relative-path" });
    // the link is not resolved: a module of the folder of the link is found, not one of the folder of the file
    put("scripts6b/s.tlisp", SCRIPT);
    put("scripts6b/tools.tlisp", MODULE("beside-the-script"));
    mkdirSync(join(privateTmp, "bin6"), { recursive: true });
    symlinkSync(join(privateTmp, "scripts6b", "s.tlisp"), join(privateTmp, "bin6", "s.tlisp"));
    put("bin6/tools.tlisp", MODULE("beside-the-link"));
    const linkToTheFile = cli([join(privateTmp, "bin6", "s.tlisp")], { work: join(privateTmp, "elsewhere") });
    expect({ code: linkToTheFile.code, out: linkToTheFile.out }).toEqual({ code: 0, out: "beside-the-link" });
  });

  test("S-43 in process: the option scriptDir is searched before the option cwd; without scriptDir the folder of cwd is searched", () => {
    put("scripts7/tools.tlisp", MODULE("beside-the-script"));
    put("work7/tools.tlisp", MODULE("working-folder"));
    const scripts = join(privateTmp, "scripts7");
    const work = join(privateTmp, "work7");
    const call = `(progn ${REQUIRE} (tk/answer))`;
    expect(value(fresh({ cwd: work, scriptDir: scripts }), call)).toBe("beside-the-script");
    expect(value(fresh({ cwd: work, scriptDir: join(privateTmp, "scripts8") }), call)).toBe("working-folder");
    expect(value(fresh({ cwd: work }), call)).toBe("working-folder");
  });

  test("S-44 a module that is in no folder is not found and the error lists the folder of the script first and the working folder next; a module of TLISP_PATH is still found by a script of another folder", () => {
    put("scripts9/s.tlisp", SCRIPT.replace("tools", "late"));
    const scripts = join(privateTmp, "scripts9");
    const work = join(privateTmp, "work9");
    mkdirSync(work, { recursive: true });
    const notFound = errorOf(fresh({ cwd: work, scriptDir: scripts }), "(require-module zz-none-439)");
    const searched = notFound.details?.["searched"] as string[];
    expect(searched.slice(0, 4)).toEqual([join(scripts, "zz-none-439.tlisp"), join(scripts, "zz-none-439", "plugin.tlisp"), join(work, "zz-none-439.tlisp"), join(work, "zz-none-439", "plugin.tlisp")]);
    put("path-mods/late.tlisp", MODULE("on-tlisp-path").replace("tools", "late"));
    const run = cli([join(privateTmp, "scripts9", "s.tlisp")], { work, path: join(privateTmp, "path-mods") });
    expect({ code: run.code, out: run.out }).toEqual({ code: 0, out: "on-tlisp-path" });
  });

  test("S-44b a module loaded from the working folder is the module a later ask gives under another alias: its file is not read again, and it is given even when its file is gone", () => {
    put("work4b/tools.tlisp", MODULE("the working folder"));
    const interpreter = fresh({ cwd: join(privateTmp, "work4b") });
    const reads: string[] = [];
    const readFileSync = fs.readFileSync;
    const spy = spyOn(fs, "readFileSync").mockImplementation(((file: unknown, ...rest: unknown[]) => { reads.push(String(file)); return (readFileSync as (...a: unknown[]) => unknown)(file, ...rest); }) as typeof fs.readFileSync);
    try {
      interpreter.execute(REQUIRE);
      interpreter.execute("(require-module tools :as tk2)");
    } finally { spy.mockRestore(); }
    expect(value(interpreter, "(list (tk/answer) (tk2/answer))")).toEqual(["the working folder", "the working folder"]);
    expect(reads.filter((file) => file === join(privateTmp, "work4b", "tools.tlisp")).length).toBe(1);
    // the file gone: a later ask still gives the loaded module; an interpreter that never loaded it does not find it
    fs.unlinkSync(join(privateTmp, "work4b", "tools.tlisp"));
    expect(value(interpreter, "(progn (require-module tools :as tk3) (tk3/answer))")).toBe("the working folder");
    expect(failure(fresh({ cwd: join(privateTmp, "work4b") }), REQUIRE).message).toBe("Module 'tools' not found");
  });
});

describe("SPEC-439: the manual", () => {
  test("S-45 the manual has a section Files in its chapter Standalone Runtime with the entry of for-each-line and with the phrases of the section listed in the row; append-file and load are said there in prose and have no entry there: each of the three names has ONE entry in the manual (for-each-line in that section, append-file under Editor API --- Files and load under Editor API --- Loading, and those two say that the standalone runtime profile binds them); its section Standalone Module Loading lists the folder of the script as the third of six items and holds the phrases of the list written in the row; its section I/O has no entry of append-file nor of for-each-line and sends to the section Files; the section Files holds no line with the word defun; tlisp.info has each of the three entries once, the two sentences of the standalone and the folder of the script", () => {
    const texinfo = readFileSync(join(ROOT, "docs/tmax/tlisp.texinfo"), "utf8");
    const start = texinfo.indexOf("@node Standalone Runtime");
    const end = texinfo.indexOf("\n@node ", start + 1);
    const chapter = texinfo.slice(start, end);
    const sectionStart = chapter.indexOf("@section Files");
    const sectionEnd = chapter.indexOf("@section ", sectionStart + 1);
    const section = chapter.slice(sectionStart, sectionEnd);
    expect(sectionStart).toBeGreaterThan(0);
    expect(sectionEnd).toBeGreaterThan(sectionStart);
    // A name has ONE entry in the manual (the rule of the reference, test/unit/tlisp-reference-469.test.ts, its rows 1 and 7).
    // In this section: the entry of for-each-line; append-file and load are said in prose, their entries are those of the editor.
    const entryLines = (text: string, name: string): number => (text.match(new RegExp(`^@deffn Function ${name}( |$)`, "gm")) ?? []).length;
    expect(["append-file", "for-each-line", "load"].map((name) => [name, entryLines(section, name)])).toEqual([["append-file", 0], ["for-each-line", 1], ["load", 0]]);
    expect(section).toContain("In the standalone runtime profile, @code{append-file} adds");
    expect(section).toContain("In the standalone runtime profile, @code{load} reads @var{file} and");
    expect(section.includes("defun")).toBe(false);
    // the sentences of the section whose truth the rows of this file assert
    const sentences = [
      '(append-file "log.txt" "a second line")  @r{Makes the file, or adds at its end}', // S-1, S-2
      '(load "lib/tools")  @r{Reads @file{lib/tools.tlisp} when no file is named @file{lib/tools}}', // S-22
      "A line of a file ends at a newline.  A return before that newline is", // S-9
      "last line gives its text when the file does not end with a newline.", // S-8
      "@code{load: FILE:LINE: MESSAGE}; when no line is known,", // S-24
      "@code{load: file not found 'FILE'}", // S-23
      "first to the last, and give @code{nil}, whatever @var{function} gives.", // S-7, S-11
      "No other folder is searched.", // S-49
      "@code{load} reads the file whole before any form is evaluated.", // S-24b
      "goes on as it is.  An error is the", // S-13c
      "@code{condition-case} receives the message, a string", // S-31
      "held whole.  Reading stops at the first read that brings no bytes", // S-14c
      "A file that loads itself at its top level", // S-47
      "The write is complete when the call", // S-3
      "The file is made when it is not there; the folder of", // S-1, S-2
      "names a function of the global scope.  @var{function} is looked up\nonce, before the file is read:", // S-10b
      "file is a character of the first line.  A line is given to", // S-15c
      "says the file, a line and the message", // S-24
      "read stops the load before any form is evaluated.", // S-24b
      "as it is written: a tilde is not the home folder, as for", // S-4
      "of @code{read-file}, and the shebang not being taken away are built and", // what is built and not decided (section 5 of the spec)
    ];
    expect(sentences.filter((sentence) => !section.includes(sentence))).toEqual([]);
    // the one entry of the section says it
    expect(section.match(/Available in the\s+standalone runtime profile\./g)?.length).toBe(1);

    // each of the three names has ONE entry in the manual, and each entry stands under the node named
    expect(["append-file", "for-each-line", "load"].map((name) => [name, entryLines(texinfo, name)])).toEqual([["append-file", 1], ["for-each-line", 1], ["load", 1]]);
    /** The entry of a name in the manual: its text (to its @end deffn) and the last node before it. */
    const entryOf = (name: string): { text: string; node: string } => {
      const at = texinfo.search(new RegExp(`^@deffn Function ${name}( |$)`, "m"));
      if (at < 0) throw new Error(`no entry of ${name}`);
      const nodeAt = texinfo.slice(0, at).lastIndexOf("\n@node ");
      return { text: texinfo.slice(at, texinfo.indexOf("\n@end deffn", at)), node: texinfo.slice(nodeAt + "@node ".length + 1, texinfo.indexOf("\n", nodeAt + 1)) };
    };
    const forEachLine = entryOf("for-each-line");
    expect(forEachLine.node).toBe("Standalone Runtime");
    // the entry of append-file is the one of the editor, and it says what the standalone runtime profile does with the name
    const appendFile = entryOf("append-file");
    expect(appendFile.node).toBe("Editor API --- Files");
    const appendFilePhrases = [
      "The standalone runtime profile binds @code{append-file} too", // S-1: the standalone binds the name
      "written: a tilde is not the home folder.", // S-4
      "An argument that is not a string gives @samp{append-file requires a\nstring argument}", // S-4
      "a write that fails gives @samp{append-file failed}", // S-4
      "file system gives @samp{append-file filesystem access is disabled}", // S-4
      // not in this list: "written as the replacement character, as write-file writes it": built and not decided (section 5 of the spec)
    ];
    expect(appendFilePhrases.filter((phrase) => !appendFile.text.includes(phrase))).toEqual([]);
    // the entry of load is the one of the editor, and it says that the standalone runtime profile has another function under the name
    const loadEntry = entryOf("load");
    expect(loadEntry.node).toBe("Editor API --- Loading");
    const loadPhrases = [
      "In the standalone runtime profile @code{load} is another function: it", // S-36: the load of the editor keeps its own answers
      "when no file has that name), evaluates each form in the global scope", // S-19, S-22
      "and gives @code{t}; the section Files of @ref{Standalone Runtime}", // S-18
    ];
    expect(loadPhrases.filter((phrase) => !loadEntry.text.includes(phrase))).toEqual([]);

    const loadingStart = chapter.indexOf("@section Standalone Module Loading");
    const loading = chapter.slice(loadingStart, chapter.indexOf("@section ", loadingStart + 1));
    const loadingSentences = [
      "The third item is the folder of the script: the folder of the path of", // S-37, S-42
      "@item When a script runs, the folder of that script.",
      "It comes after the embedded modules and the core\npath and before the working directory.", // S-40, S-41
      "It is searched for a script only: not for @code{-e}", // S-39
      "the @command{tlisp} command gives none.", // the sixth item of the list
    ];
    expect(loadingSentences.filter((sentence) => !loading.includes(sentence))).toEqual([]);
    // the folder of the script is the third item of the list of the search (six items)
    const items = loading.split("\n").filter((line) => line.startsWith("@item "));
    expect({ count: items.length, third: items[2] }).toEqual({ count: 6, third: "@item When a script runs, the folder of that script." });
    const ioStart = texinfo.indexOf("@section I/O");
    const io = texinfo.slice(ioStart, texinfo.indexOf("\n@section ", ioStart + 1));
    // no entry of append-file nor of for-each-line in I/O: each has its one entry elsewhere
    expect([entryLines(io, "append-file"), entryLines(io, "for-each-line"), entryLines(io, "load")]).toEqual([0, 0, 0]);
    const ioSentences = [
      "In the standalone runtime profile, @code{append-file} adds to a file",
      "and @code{for-each-line} reads a file line by line, as the section",
      "@code{append-file} is under @ref{Editor API --- Files}",
      "and evaluates them in the global scope; it is described in the section", // S-19
      "Files of @ref{Standalone Runtime}.",
    ];
    expect(ioSentences.filter((sentence) => !io.includes(sentence))).toEqual([]);

    const info = readFileSync(join(ROOT, "docs/tmax/tlisp.info"), "utf8");
    const infoStart = info.indexOf("Node: Standalone Runtime,");
    const infoEnd = info.indexOf("Node: Module System,", infoStart);
    expect(infoStart).toBeGreaterThan(0);
    const infoChapter = info.slice(infoStart, infoEnd);
    const infoEntries = (text: string, name: string): number => (text.match(new RegExp(`^ -- Function: ${name}( |$)`, "gm")) ?? []).length;
    // each of the three entries once in the whole file; in the chapter, the one of for-each-line
    expect(["append-file", "for-each-line", "load"].map((name) => [name, infoEntries(info, name), infoEntries(infoChapter, name)])).toEqual([["append-file", 1, 0], ["for-each-line", 1, 1], ["load", 1, 0]]);
    // the two sentences of the standalone, in their entries (@code is a quotation in the .info)
    expect([/The standalone runtime profile binds .append-file. too/.test(info), /the standalone runtime profile .load. is another function: it takes/.test(info)]).toEqual([true, true]);
    expect(infoChapter).toContain("the folder of the script");
  });
});
