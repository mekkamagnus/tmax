/**
 * @file vectors-reader-440.test.ts
 * @description SPEC-440 (L1, row 8): the vectors of the standalone runtime (`make-vector`, `aref`, `aset`: a
 *   vector is a list, no type is added), `file-exists-p` beside `file-exists?`, and the two changes of the
 *   reader, which is one for both profiles: an exponent in a number (`1e3`, `-1.5e3`, `2E-4`, `1e+21`) and
 *   the block comment `#| ... |#`, nested. Most rows read an interpreter of the standalone profile in
 *   process; the rows S-7, S-14 and S-16 run the real entry point (`src/tlisp/cli.ts`) in a child process
 *   with a private TMPDIR, a private HOME and a private socket; the rows S-17 and S-18 read the editor.
 *
 * WHERE EACH EXPECTED ANSWER COMES FROM. No expected answer is read from the implementation of this branch.
 * - THE RULE: the criteria of the spec. The body of #440 states the forms and the names; the messages of the
 *   errors and the order in which they are met are what the spec's criteria say (the words of the editor's
 *   names where it has the same error).
 * - COMMON LISP, measured on sbcl 2.5.2 (GRADE/440/probes/sbcl-1.log, sbcl-3.log): `1e3` is one number;
 *   `aref` out of range is an error, for an index past the end and for a negative one; `(setf (aref v i) x)`
 *   gives x and changes the vector; a `#|` inside a block comment opens one more; a comment that is not
 *   closed is an error of the reader.
 * - THE DIALECT AS MEASURED on main 318d44d3 (GRADE/440/before-1.log) and READ IN ITS CODE
 *   (src/editor/tlisp-api.ts on main: its `aref` gives nil out of range). A count or an index that is not
 *   finite is asked for by the rule of the spec (C-16 to C-18); what the first code of the row did with one
 *   is in GRADE/440/probes/non-finite-before.log, and what the corrected code does in non-finite-after.log.
 * - JAVASCRIPT: the parser calls `Number.parseFloat` and the printer calls `String`. S-5 compares the reader
 *   WITH `Number.parseFloat` for its tokens; S-6 checks the named outputs of the printer and, for a corpus,
 *   what the printer writes WITH `String`, and reads that text back.
 * - THE ROW THAT PASSES ON THE CODE OF MAIN states what must stay: S-2 (the tokens of what is not an
 *   exponent). The red run (GRADE/440/red-4.log) says so. The first lines of S-13 (`#` alone and `#foo`
 *   are symbols, and a `#|` right after the characters of a symbol) pass there too; the row first fails on
 *   `(a# #|b|# c)`, where a space parts the symbol from the opener.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { Either } from "../../src/utils/task-either.ts";
import type { AppError } from "../../src/error/types.ts";
import { TLispInterpreterImpl } from "../../src/tlisp/interpreter.ts";
import { TLispTokenizer } from "../../src/tlisp/tokenizer.ts";
import * as tokenizerModule from "../../src/tlisp/tokenizer.ts";
import { TLispParser } from "../../src/tlisp/parser.ts";
import { formBalance } from "../../src/tlisp/repl.ts";
import { createStandaloneInterpreter, type StandaloneProfileOptions } from "../../src/tlisp/profiles/standalone.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { createList, createNumber, createString, valueToString } from "../../src/tlisp/values.ts";
import { tokenize as syntaxTokenize } from "../../src/syntax/tokenizer.ts";
import { ParseState } from "../../src/syntax/parse-state.ts";
import { rules as lispRules } from "../../src/syntax/languages/lisp.ts";
import { createEditorAPI } from "../../src/editor/tlisp-api.ts";
import { createEditorFixture, createTestAPIContext } from "../helpers/editor-fixture.ts";

const ROOT = join(import.meta.dir, "../..");
const CLI = join(ROOT, "src/tlisp/cli.ts");
/**
 * The one rule of the text of a number token (`NUMBER_TOKEN` of the tokenizer), or `undefined` on a tree where
 * the tokenizer does not export it: so that the rows still RUN, one by one, on the code before the row and each
 * says whether it passes or fails there.
 */
const NUMBER_TOKEN = (tokenizerModule as { NUMBER_TOKEN?: RegExp }).NUMBER_TOKEN;
/** A text as a string of T-Lisp: the paths of the private folder hold no quote and no backslash. */
const L = (text: string): string => JSON.stringify(text);

let privateTmp: string;
let privateHome: string;

beforeAll(() => {
  privateTmp = mkdtempSync(join(tmpdir(), "claude-440-tmp-"));
  privateHome = mkdtempSync(join(tmpdir(), "claude-440-home-"));
  mkdirSync(join(privateTmp, "no-path"), { recursive: true }); // an empty TLISP_PATH
  writeFileSync(join(privateTmp, "a-file.txt"), "x");
  symlinkSync(join(privateTmp, "a-file.txt"), join(privateTmp, "a-link"));
  symlinkSync(join(privateTmp, "no-such-target-440"), join(privateTmp, "a-dead-link"));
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

/** The error EXPRESSION gives: its message and its variant. Fails when it gives a value. */
function failure(interpreter: TLispInterpreterImpl, expression: string): { message: string; variant: string; details: unknown } {
  const result = interpreter.execute(expression);
  if (Either.isRight(result)) throw new Error(`expected an error, got the value ${valueToString(result.right)}: ${expression}`);
  const error = result.left as AppError & { details?: unknown };
  return { message: error.message, variant: String(error.variant), details: error.details };
}

/** The texts of the tokens of TEXT, or the message of the error of the tokenizer. */
function tokenTexts(text: string): string | string[] {
  const result = new TLispTokenizer().tokenizeWithSpans(text, "probe");
  if (Either.isLeft(result)) return `error: ${result.left.message}`;
  return result.right.map((token) => token.text);
}

/** The positions of the tokens of TEXT, as `text@line:column`, counted from 0. */
function tokenPlaces(text: string): string[] {
  const result = new TLispTokenizer().tokenizeWithSpans(text, "probe");
  if (Either.isLeft(result)) throw new Error(result.left.message);
  return result.right.map((token) => `${token.text}@${token.span.start.line}:${token.span.start.column}-${token.span.end.line}:${token.span.end.column}`);
}

/** The type tokens of LINES, one state for all of them, as the syntax engine of the editor reads a buffer. */
function coloured(lines: string[]): string[] {
  let state = new ParseState();
  return lines.map((line, n) => {
    const result = syntaxTokenize(line, n, lispRules, state, "tlisp");
    if (!Array.isArray(result)) state = result.nextState;
    const tokens = (Array.isArray(result) ? result : result.tokens)
      .filter((token) => token.type === "number" || token.type === "comment")
      .map((token) => `${token.type}:${token.value}`);
    return `[${tokens.join(" ")}]`;
  });
}

interface Run { code: number | null; out: string; err: string }

/** The entry point, as bin/tlisp runs it. Its working folder is the private TMPDIR; its TLISP_PATH is an empty folder. */
function cli(args: string[]): Run {
  const result = Bun.spawnSync({
    cmd: [process.execPath, CLI, ...args],
    cwd: privateTmp,
    env: { ...process.env, HOME: privateHome, TMPDIR: privateTmp, TMAX_SOCKET: join(privateTmp, "s"), TLISP_PATH: join(privateTmp, "no-path") },
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
    timeout: 20000,
  });
  const text = (bytes: Uint8Array): string => new TextDecoder().decode(bytes);
  return { code: result.exitCode, out: text(result.stdout), err: text(result.stderr) };
}

/** Write a file under the private TMPDIR and give its path. */
function put(name: string, text: string): string {
  const path = join(privateTmp, name);
  writeFileSync(path, text);
  return path;
}

const EXPONENTS: [string, string[]][] = [
  ["1e3", ["1e3"]],
  ["-1.5e3", ["-1.5e3"]],
  ["2E-4", ["2E-4"]],
  ["1e+21", ["1e+21"]],
  ["1E3", ["1E3"]],
  ["1e-3", ["1e-3"]],
  ["(+ 1e3 1)", ["(", "+", "1e3", "1", ")"]],
  ["(* -1.5e3 2E-4 1e+21)", ["(", "*", "-1.5e3", "2E-4", "1e+21", ")"]],
  ["(list 1e10 2e+1 3E0 0.5e1 100e-2 007e2)", ["(", "list", "1e10", "2e+1", "3E0", "0.5e1", "100e-2", "007e2", ")"]],
  ["-0.0e-0", ["-0.0e-0"]],
  ["1e3x", ["1e3", "x"]],
  ["+1e3", ["+1e3"]],
  ["(1e3)", ["(", "1e3", ")"]],
  ["'1e3", ["'", "1e3"]],
];

describe("SPEC-440 — the reader: an exponent is part of a number", () => {
  test("S-1 the tokenizer reads a number with an exponent as one token: the four forms of the issue, a capital E, a fraction, each sign, and in a form", () => {
    for (const [text, tokens] of EXPONENTS) expect(tokenTexts(text), text).toEqual(tokens);
  });

  test("S-2 what is not an exponent gives the tokens it gives on main: a marker with no digit after it, an exponent after a dot with no digit, a symbol that begins with a letter", () => {
    const same: [string, string[]][] = [
      ["1e", ["1", "e"]],
      ["1E", ["1", "E"]],
      ["1e+", ["1", "e+"]],
      ["1e-", ["1", "e-"]],
      ["1.5e", ["1.5", "e"]],
      ["-2E+", ["-2", "E+"]],
      ["1.e3", ["1.", "e3"]],
      ["1.", ["1."]],
      ["e3", ["e3"]],
      ["E3", ["E3"]],
      ["x1e3", ["x1e3"]],
      ["n-1e3", ["n-1e3"]],
      ["e-3", ["e-3"]],
      ["(+ 1 2e)", ["(", "+", "1", "2", "e", ")"]],
    ];
    for (const [text, tokens] of same) expect(tokenTexts(text), text).toEqual(tokens);
  });

  test("S-3 the parser gives one number for such a token: its value is what JavaScript reads in the text", () => {
    const cases: [string, number][] = [
      ["1e3", 1000], ["-1.5e3", -1500], ["2E-4", 0.0002], ["1e+21", 1e21], ["1E3", 1000], ["1e-3", 0.001],
      ["007e2", 700], ["100e-2", 1], ["0.5e1", 5], ["-0.0e-0", -0],
    ];
    for (const [text, number] of cases) {
      const parsed = new TLispParser().parse(text);
      if (Either.isLeft(parsed)) throw new Error(`${text}: ${parsed.left.message}`);
      expect(parsed.right.type, text).toBe("number");
      expect(parsed.right.value, text).toBe(number);
    }
    expect(Object.is((new TLispParser().parse("-0.0e-0") as { right: { value: number } }).right.value, -0)).toBe(true);
    // what is not an exponent is not a number: the atom is a symbol
    for (const text of ["1.e3", "1."]) {
      const program = new TLispParser().parseProgram(text);
      if (Either.isLeft(program)) throw new Error(`${text}: ${program.left.message}`);
      expect(program.right.map((form) => form.value.type), text).toEqual(text === "1." ? ["symbol"] : ["symbol", "symbol"]);
    }
  });

  test("S-4 the span of a token with an exponent runs from its first character to the one after its last, and the token after it has its own column", () => {
    expect(tokenPlaces("(+ 1e+21 -1.5e3)")).toEqual(["(@0:0-0:1", "+@0:1-0:2", "1e+21@0:3-0:8", "-1.5e3@0:9-0:15", ")@0:15-0:16"]);
    expect(tokenPlaces("12e3 ab 1")).toEqual(["12e3@0:0-0:4", "ab@0:5-0:7", "1@0:8-0:9"]);
    // an error after an exponent names the column of its character
    const result = new TLispTokenizer().tokenizeWithSpans("1e3 $", "probe");
    if (Either.isRight(result)) throw new Error("expected the error of the $");
    expect(result.left.message).toBe("Unexpected character '$' at line 1, column 5");
  });

  test("S-5 the maker of a number token and its reader hold one rule: every token the tokenizer makes as a number, but for a dot with no digit after it (1.), is one NUMBER_TOKEN takes, and the parser gives that number back for it", () => {
    if (NUMBER_TOKEN === undefined) throw new Error("the tokenizer exports no NUMBER_TOKEN: the maker of a number token and its reader hold no one rule");
    const texts = [...EXPONENTS.map(([text]) => text), "1", "-1", "1.5", "-1.5", "1.", "1.e3", "1e", "1e+", "42 -17 3.14 -2.5"];
    for (const text of texts) {
      const tokens = tokenTexts(text);
      if (!Array.isArray(tokens)) throw new Error(`${text}: ${tokens}`);
      for (const token of tokens) {
        const startsAsNumber = /^-?\d/.test(token);
        expect(NUMBER_TOKEN.test(token), `${text}: ${token}`).toBe(startsAsNumber && !token.endsWith("."));
        if (!NUMBER_TOKEN.test(token)) continue;
        const parsed = new TLispParser().parse(token);
        if (Either.isLeft(parsed)) throw new Error(`${token}: ${parsed.left.message}`);
        expect(parsed.right.type, token).toBe("number");
        expect(parsed.right.value, token).toBe(Number.parseFloat(token));
      }
    }
    for (const token of ["1e", "1e+", "e3", "1.5.5", "1e3.5", "1e--3", "--1", "1 ee3", "0x1e3", "1e3e4"]) expect(NUMBER_TOKEN.test(token), token).toBe(false);
  });

  test("S-6 the printer and the reader: number-to-string gives twelve named texts and, for each number of a corpus, what String writes; that text, read by read-from-string, is that number again; and what prin1-to-string writes for a list, read-from-string reads as that list", () => {
    const interpreter = fresh();
    const written: [string, string][] = [
      ["1e21", "1e+21"], ["1e20", "100000000000000000000"], ["1e-7", "1e-7"], ["1e-6", "0.000001"], ["1e23", "1e+23"],
      ["(* -1 1e21)", "-1e+21"], ["(* -1 1e-7)", "-1e-7"], ["0.00015", "0.00015"], ["1000", "1000"], ["-1500", "-1500"],
      ["0", "0"], ["(- 0.0)", "0"],
    ];
    for (const [expression, text] of written) expect(value(interpreter, `(number-to-string ${expression})`), expression).toBe(text);
    // the corpus: the number is written as a literal of T-Lisp by JavaScript's String; what the printer writes
    // for it is compared with String, and read back: the expected answer is the number of the corpus
    const numbers = [0, 1, -1, 0.1, 0.5, 1000, -1500, 0.0002, 1e-6, 1e-7, 1e20, 1e21, 1e23, 1.5e300, 123456789012345680000, 2 ** 53 - 1, 1 / 3, 3.14159, 1e-300, -2.5e-8];
    for (const number of numbers) {
      const printed = value(interpreter, `(number-to-string ${String(number)})`);
      expect(printed, String(number)).toBe(String(number));
      const read = interpreter.execute(`(read-from-string ${L(printed as string)})`);
      if (Either.isLeft(read)) throw new Error(`${printed}: ${read.left.message}`);
      expect([read.right.type, read.right.value], String(number)).toEqual(["number", number]);
    }
    // what the printer writes, the reader reads: a list written by prin1-to-string
    expect(value(interpreter, "(read-from-string (prin1-to-string (list 1e21 2.5e-7)))")).toEqual([1e21, 2.5e-7]);
  });

  test("S-7 the standalone evaluates a number with an exponent: in process, in a script and with -e; before the row the same form failed on the symbol e3", () => {
    const interpreter = fresh();
    expect(value(interpreter, "(+ 1e3 1)")).toBe(1001);
    expect(value(interpreter, "(* 2E-4 1e4)")).toBe(2);
    expect(value(interpreter, "(list -1.5e3 1e+21)")).toEqual([-1500, 1e21]);
    expect(value(interpreter, "(< 1e3 1000.5)")).toBe(true);
    // `print` writes a new line after its value and `princ` does not; the script prints nothing after its last form
    const script = put("s7.tlisp", "(print (+ 1e3 1))\n(print -1.5e3)\n(princ (number-to-string 1e+21))\n");
    const run = cli([script]);
    expect([run.code, run.out, run.err]).toEqual([0, "1001\n-1500\n1e+21", ""]);
    expect(cli(["-e", "(+ 1e3 1)"]).out).toBe("1001\n");
  });
});

describe("SPEC-440 — the reader: a block comment #| ... |#", () => {
  test("S-8 a block comment is skipped wherever a token begins: alone, before a form, after it, between two arguments and inside a list", () => {
    const skipped: [string, string[]][] = [
      ["#| comment |#", []],
      ["#||#", []],
      ["#| a |# (+ 1 2)", ["(", "+", "1", "2", ")"]],
      ["(+ 1 2) #| after |#", ["(", "+", "1", "2", ")"]],
      ["(+ 1 #| c |# 2)", ["(", "+", "1", "2", ")"]],
      ["(+ #| c |# 1 2)", ["(", "+", "1", "2", ")"]],
      ["'#|x|#", ["'"]],
      ["#|a|#5", ["5"]],
      ["1 #|c|# 2", ["1", "2"]],
      ["#| |#\n; a line comment after it\n(+ 1 2)", ["(", "+", "1", "2", ")"]],
    ];
    for (const [text, tokens] of skipped) expect(tokenTexts(text), text).toEqual(tokens);
    // what a text of comments alone gives: no form, so the evaluation gives nil
    expect(value(fresh(), "#| one |# #| two |#")).toBeNull();
    expect(value(fresh(), "#| ( ) \" |# (+ 1 2)")).toBe(3);
  });

  test("S-9 a block comment nests: a #| inside it opens one more and the next |# closes only it", () => {
    expect(tokenTexts("#| #| nested |# still comment |# 5")).toEqual(["5"]);
    expect(tokenTexts("#| a #| b |# c #| #| d |# |# e |# (+ 1 2)")).toEqual(["(", "+", "1", "2", ")"]);
    expect(value(fresh(), "(+ 1 #| one #| two |# three |# 2)")).toBe(3);
    // a |# with no comment open is not a token
    expect(tokenTexts("#| |# |#")).toBe("error: Unexpected character '|' at line 1, column 7");
  });

  test("S-10 nothing inside a block comment is read: a line comment, a double quote, a string that does not end and parentheses", () => {
    const cells = ['; a line comment', '"a string"', '"a string that does not end', '((', '))', "'; end", '1e3', '## ||', '# x', '"'];
    for (const cell of cells) {
      expect(tokenTexts(`#| ${cell} |# (+ 1 2)`), cell).toEqual(["(", "+", "1", "2", ")"]);
    }
    expect(value(fresh(), '#| ; not a comment\n"a quote ( ) |# (* 6 7)')).toBe(42);
  });

  test("S-11 after a block comment the line and the column of each token are its own, on the line where the comment ends and on the lines after it, also after a string with a new line written after a backslash; a column counts units of UTF-16; a form after a comment of several lines keeps its whole place", () => {
    expect(tokenPlaces("(+ #|a\nb|# 1 2)")).toEqual(["(@0:0-0:1", "+@0:1-0:2", "1@1:4-1:5", "2@1:6-1:7", ")@1:7-1:8"]);
    expect(tokenPlaces("#| first\nsecond\nthird |#\n(+ 1 2)")).toEqual(["(@3:0-3:1", "+@3:1-3:2", "1@3:3-3:4", "2@3:5-3:6", ")@3:6-3:7"]);
    expect(tokenPlaces("  #| a |#   7")).toEqual(["7@0:12-0:13"]);
    // a column counts units of UTF-16, not characters: the face is two units, so x begins at column 6
    expect(tokenPlaces("#|😀|#x")).toEqual(["x@0:6-0:7"]);
    // a string with a new line written after a backslash: what follows it has its own line and column
    expect(tokenPlaces('"a\\\nb" 1')).toEqual(['"a\nb"@0:0-1:2', "1@1:3-1:4"]);
    expect(tokenPlaces('"a\\\nb" #| c |# 7')).toEqual(['"a\nb"@0:0-1:2', "7@1:11-1:12"]);
    expect(tokenPlaces('"a\\\nb" #| first\nsecond |# 7')).toEqual(['"a\nb"@0:0-1:2', "7@2:10-2:11"]);
    const program = new TLispParser().parseProgram("#| a\nb |#\n(+ 1 2)\n(* 3 4)");
    if (Either.isLeft(program)) throw new Error(program.left.message);
    expect(program.right.length).toBe(2);
    const span = program.right[1]!.span;
    expect([span.start.line, span.start.column, span.end.line, span.end.column]).toEqual([3, 0, 3, 7]);
  });

  test("S-12 a block comment that is not closed is an error of the tokenizer: its message names the line and the column of its #| counted from 1 (on a second line too, after a string with a new line written after a backslash), its code is TL0002 and its span runs from the #| to the end of the text; a form and read-from-string give the same message", () => {
    const cases: [string, string][] = [
      ["#| unterminated", "Unterminated block comment starting at line 1, column 1"],
      ["(+ 1 #| open", "Unterminated block comment starting at line 1, column 6"],
      ["(+ 1\n   #| open", "Unterminated block comment starting at line 2, column 4"],
      ["#| a #| b |# still open", "Unterminated block comment starting at line 1, column 1"],
      ["#| one\ntwo\nthree", "Unterminated block comment starting at line 1, column 1"],
      ['"a\\\nb" #| open', "Unterminated block comment starting at line 2, column 4"],
    ];
    for (const [text, message] of cases) {
      const result = new TLispTokenizer().tokenizeWithSpans(text, "probe");
      if (Either.isRight(result)) throw new Error(`${text}: expected the error of the comment that is not closed`);
      expect([result.left.message, result.left.code], text).toEqual([message, "TL0002"]);
      const start = text.indexOf("#|");
      const before = text.slice(0, start);
      expect(result.left.span.start, text).toEqual({ line: before.split("\n").length - 1, column: start - before.lastIndexOf("\n") - 1, offset: start });
      // the end of the input: its line, its column and its offset are those of the position AFTER the last character
      expect(result.left.span.end, text).toEqual({ line: text.split("\n").length - 1, column: text.length - text.lastIndexOf("\n") - 1, offset: text.length });
    }
    const interpreter = fresh();
    expect(failure(interpreter, "(+ 1 #| open")).toEqual({ message: "Unterminated block comment starting at line 1, column 6", variant: "SyntaxError", details: undefined });
    expect(failure(interpreter, '(read-from-string "(+ 1 #| open")').message).toBe("Unterminated block comment starting at line 1, column 6");
  });

  test("S-13 # alone and #foo are the symbols they were on main, and # is a character of a symbol (so #| after the characters of a symbol opens no comment: in a#|b|# the error is the first | after a#)", () => {
    expect(tokenTexts("#")).toEqual(["#"]);
    expect(tokenTexts("#foo")).toEqual(["#foo"]);
    expect(tokenTexts("(list # #foo)")).toEqual(["(", "list", "#", "#foo", ")"]);
    // the # is a character of a symbol: a# and a#b are symbols of their own
    expect(tokenTexts("a#")).toEqual(["a#"]);
    expect(tokenTexts("(a# #b a#b)")).toEqual(["(", "a#", "#b", "a#b", ")"]);
    // so in a#|b|# no comment opens: the reading stops at the first | after the symbol a#
    expect(tokenTexts("a#|b|#")).toBe("error: Unexpected character '|' at line 1, column 3");
    expect(tokenTexts("x#|#")).toBe("error: Unexpected character '|' at line 1, column 3");
    // a #| after a space or a parenthesis opens a comment as elsewhere, and after a number too, since the number
    // ended before the #: after its digits (1), its fraction (1.5) or a dot its digits followed (1.)
    expect(tokenTexts("(a# #|b|# c)")).toEqual(["(", "a#", "c", ")"]);
    expect(tokenTexts("1.#|b|#")).toEqual(["1."]);
    expect(tokenTexts("(+ 1#| ( |# 2 1.5#| x |# 3)")).toEqual(["(", "+", "1", "2", "1.5", "3", ")"]);
    // in a string it is a cell of the string
    expect(value(fresh(), '"#| not a comment |#"')).toBe("#| not a comment |#");
  });

  test("S-14 the entry point: a script reads a nested block comment of several lines; a script whose block comment is not closed exits 1 and names the line and the column on its error output; a module beside the script, a macro and a quasiquote are read with a block comment and a number with an exponent", () => {
    const good = put("s14-good.tlisp", '#!/usr/bin/env tlisp\n#| the header of the script\n   #| nested ( " |# still a comment |#\n(print (+ 1 #| between |# 2e1))\n');
    expect(cli([good])).toEqual({ code: 0, out: "21\n", err: "" });
    const bad = put("s14-bad.tlisp", "(print 1)\n(print #| never\n closed\n");
    const run = cli([bad]);
    // the file is read whole before any form is evaluated: the first form does not run
    expect(run.code).toBe(1);
    expect(run.out).toBe("");
    expect(run.err).toContain("Unterminated block comment starting at line 2, column 8");
    const evaluated = cli(["-e", "(+ 1 #| c |# 2)"]);
    expect([evaluated.code, evaluated.out]).toEqual([0, "3\n"]);
    // a module beside the script: its body holds a block comment of two lines with a parenthesis; the number with
    // an exponent that the function adds is the element of a quasiquote, with a comment in that quasiquote. The
    // script holds a macro whose SOURCE holds a comment and a number with an exponent (the reader takes the
    // comment away before the macro runs): 100 + 8, and 10 + 5
    mkdirSync(join(privateTmp, "s14-dir"), { recursive: true });
    writeFileSync(join(privateTmp, "s14-dir", "s14mod.tlisp"), "(defmodule s14mod\n(export s14-pow)\n#| a comment ( over\n   two lines |#\n(defun s14-pow () (+ (car `(1e2 #| in a quasiquote |#)) (expt 2 3))))\n");
    const main = join(privateTmp, "s14-dir", "main.tlisp");
    writeFileSync(main, '(require-module "s14mod")\n(defmacro s14-twice () (quote (+ 1e1 #| in a macro |# 5)))\n(print (+ (s14-pow) (s14-twice)))\n');
    const module = cli([main]);
    expect([module.code, module.out, module.err]).toEqual([0, "123\n", ""]);
  });

  test("S-15 formBalance, by which the REPL of the standalone knows that a form is whole: it counts no parenthesis inside a block comment, nests the comments as the reader nests them, gives at least one while one is open, and opens one exactly where the reader opens one (never after a symbol; after a number with or without a sign or a dot, after a closed comment and between two comments); and where the text before a #| does not read it gives zero at once, whatever is open, so that the REPL waits for no comment there; 20,000 adjacent comments are read in under three seconds", () => {
    const balance: [string, number][] = [
      ["", 0],
      ["(+ 1 2)", 0],
      ["(+ 1", 1],
      [") ", -1],
      ["(+ 1 #| ( |# 2)", 0],
      ['(+ 1 #| ( ) " ; ( |# 2)', 0],
      ["(+ #| a #| ( |# b |# 2)", 0],
      ["(+ 1 #| (", 2],
      ["(+ 1 2) #| ( )", 1],
      ["(+ 1 2) #| ( )\nline two |#", 0],
      ["(+ 1 2) #| a #| b |# still open", 1],
      [")) #| (", 1],
      ['"#| ( |#"', 0],
      ['"#| ( |#" (+ 1', 1],
      ["; #| not a comment (\n(+ 1 2)", 0],
      ["(+ 1 2) ; |# not a comment", 0],
      ["(#| (", 2],
      ['(x "#| ) |#" )', 0],
      ['(x "; ) " )', 0],
      ['(x "#| (" )', 0],
      // a #| after a character of a symbol opens nothing, as the reader opens nothing there
      ["a#| (", 1],
      ["(+ 1 a#| (", 2],
      ['"a#| ("', 0],
      ["a#| b", 0],
      ["(+ 1 a#| b", 1],
      ["a #| (", 1],
      ["12a#| (", 1],
      ["'a#| x", 0],
      // a #| after a number opens one: the number ended before the # (the reader reads 1, then the comment)
      ["(+ 1#| ( |# 2)", 0],
      ["1e3#| unfinished", 1],
      ["1.5#| ( |#", 0],
      ["(+ 1 2)#| x", 1],
      // between two comments: the # that closed the first is no character of a symbol here
      ["#||##| unfinished", 1],
      ["#|a|##|b|#", 0],
      // a token that begins as a number ends before the #, signed or not, with a fraction or a dot alone
      ["-1.#| unfinished", 1],
      ["'-1.#| ( |#", 0],
      ["(-1.5#| ( |# 2e3#| x |# 4)", 0],
      // where the text before a #| does not read, the reader stops there: zero at once, whatever is open
      ["$ #| unfinished", 0],
      ["$ #| (", 0],
      ["(+ $ #| (", 0],
      ["a#|#| (", 0],
      ["(+ 1 #|a|# $ #| (", 0],
    ];
    for (const [text, depth] of balance) expect(formBalance(text), text).toBe(depth);
    // many adjacent comments: each opener reads only the text since the comment before it. Measured before that
    // was so: 1012 ms for 5,000 of them, the whole text before being read again for each (probes/editor-mv-before.log)
    const many = `${"#||#".repeat(20000)} x`;
    const started = performance.now();
    expect(formBalance(many)).toBe(0);
    expect(performance.now() - started).toBeLessThan(3000);
  });

  test("S-16 the REPL of the standalone, through the real entry point, each line written after the prompt that asks for it was read: a form whose block comment holds an open parenthesis, one whose block comment spans two lines, a number with an exponent, a form with a parenthesis open over two lines, a block comment open over two lines, a whole form followed by a block comment closed on the next line, and a form after a closed block comment", async () => {
    const child = Bun.spawn({
      cmd: [process.execPath, CLI],
      cwd: privateTmp,
      env: { ...process.env, HOME: privateHome, TMPDIR: privateTmp, TMAX_SOCKET: join(privateTmp, "s"), TLISP_PATH: join(privateTmp, "no-path") },
      stdin: "pipe",
      stdout: "pipe",
      stderr: "pipe",
    });
    const stdin = child.stdin as unknown as NodeJS.WritableStream;
    // the standard output is read as it comes; a line is written when the last thing read is the prompt that asks for it
    let out = "";
    const pump = (async (): Promise<void> => {
      const reader = (child.stdout as unknown as ReadableStream<Uint8Array>).getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        out += decoder.decode(value, { stream: true });
      }
      out += decoder.decode();
    })();
    const promptAtTheEnd = /(?:tlisp> |\.\.\.\.> )$/;
    /** Wait for a prompt printed since the output was MARKED long (the prompt of the line before is still the end of the output until the answer comes). */
    const waitForPrompt = async (marked: number): Promise<void> => {
      const deadline = Date.now() + 15000;
      while (!(out.length > marked && promptAtTheEnd.test(out))) {
        if (Date.now() > deadline || child.exitCode !== null) {
          child.kill();
          throw new Error(`the REPL gave no prompt in 15 s or ended first; its output: ${JSON.stringify(out)}`);
        }
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
    };
    const lines = [
      "(+ 1 #| an open ( |# 2)", "(+ 1 #| spans", "two lines |# 2)", "1e3", "(+ 1", "2)",
      "#| multi", "line |# 8", "(+ 1 2) #| ( )", "|# ", "#| a |# (+ 1 2)", "exit",
    ];
    try {
      // the first prompt is printed before any line; each next one after the line before was answered
      await waitForPrompt(0);
      for (const [at, line] of lines.entries()) {
        const marked = out.length;
        stdin.write(`${line}\n`);
        if (at < lines.length - 1) await waitForPrompt(marked);
      }
      stdin.end();
      const code = await Promise.race([child.exited, new Promise<null>((resolve) => setTimeout(() => resolve(null), 15000))]);
      if (code === null) {
        child.kill();
        throw new Error("the REPL did not end after `exit`");
      }
      await pump;
      const banner = "T-Lisp REPL\nType 'exit' or 'quit' to exit, 'help' for help\n\n";
      // a form that begins gets `tlisp> `, each line that continues it `....> `; the value follows the prompt of its last line
      const expected = [
        "tlisp> 3", "tlisp> ....> 3", "tlisp> 1000", "tlisp> ....> 3",
        "tlisp> ....> 8", "tlisp> ....> 3", "tlisp> 3", "tlisp> ",
      ].join("\n");
      expect([code, await new Response(child.stderr).text(), out]).toEqual([0, "", `${banner}${expected}`]);
    } finally {
      child.kill();
    }
  }, 40000);
});

describe("SPEC-440 — the editor reads with the same reader", () => {
  test("S-17 in an editor both paths of evaluation read an exponent and a nested block comment; tlisp-form-complete-p gives the value nil for a text whose block comment or string is not closed and for a closed block comment that stands alone, and t for a whole form followed by a closed block comment; the top-level form after a block comment is found with its own place", async () => {
    const fixture = await createEditorFixture({ initialContent: "#| the first form is ( a comment\n   #| nested |# still |#\n(+ 1\n   #| c |# 2e1)\n" });
    try {
      const interpreter = fixture.editor.getInterpreter();
      const sync = interpreter.execute("(+ 1e3 #| a #| b |# c |# 1)");
      if (Either.isLeft(sync)) throw new Error(sync.left.message);
      expect(sync.right.value).toBe(1001);
      const evaluated = await interpreter.executeAsync!("(+ #| a #| b |# c |# 2E-4 1)");
      if (Either.isLeft(evaluated)) throw new Error(evaluated.left.message);
      expect(evaluated.right.value).toBe(1.0002);
      const unclosed = interpreter.execute("(+ 1 #| open");
      if (Either.isRight(unclosed)) throw new Error("the reader of the editor gave a value for a block comment that is not closed");
      expect(unclosed.left.message).toBe("Unterminated block comment starting at line 1, column 6");

      // the answer of the primitive as a value: nil (the type "nil") or the Boolean true
      const complete = (source: string): { type: string; value?: unknown } => {
        const answer = fixture.executeTlisp(`(tlisp-form-complete-p ${L(source)})`);
        return { type: answer.type, ...(answer.type === "boolean" ? { value: answer.value } : {}) };
      };
      for (const source of ["(+ 1 #| open", "(+ 1 2) #| open", "#| a #| b |# open", '"abc', "(+ 1 \"abc"]) {
        expect(complete(source), source).toEqual({ type: "nil" });
      }
      for (const source of ["(+ 1 #| ( |# 2)", "#| a |# (+ 1 2)", "#| a |# (+ 1 2) #| b |#", '"abc"', "(+ 1 \"a\" 2)"]) {
        expect(complete(source), source).toEqual({ type: "boolean", value: true });
      }
      // a block comment alone, or one followed by nothing, is no form to evaluate
      for (const source of ["#| a |#", "#| a #| b |# |#"]) {
        expect(complete(source), source).toEqual({ type: "nil" });
      }
      // the form after a comment of two lines begins at line 2 and ends at the column after its last character
      fixture.executeTlisp("(cursor-move 3 14)");
      const at = (field: string): unknown => fixture.executeTlisp(`(hashmap-get (buffer-top-level-form-at-point) ${L(field)})`).value;
      expect(at("text")).toBe("(+ 1\n   #| c |# 2e1)");
      expect([at("start-line"), at("start-column"), at("end-line"), at("end-column")]).toEqual([2, 0, 3, 15]);
    } finally { fixture.dispose(); }
  });

  test("S-18 the syntax engine gives 1e3, 1.5e3, 2E-4, 1e+21 and 2.5E+3 one token of the type number, each a word of its own; a number and a symbol written together (1e3x) has none; a minus sign after a blank is not part of the token; a number without an exponent and a dot with no digit are coloured as before the row", () => {
    expect(coloured(["(+ 1e3 1)", "(- -1.5e3 2)", "(* 2E-4 x)", "(+ 1e+21 1)", "(list 1 42 -17 3.14 -2.5 1. 1.e3 e3)", "(defun f (x) (* x 2.5E+3))"]))
      .toEqual([
        "[number:1e3 number:1]",
        "[number:1.5e3 number:2]",
        "[number:2E-4]",
        "[number:1e+21 number:1]",
        "[number:1 number:42 number:17 number:3.14 number:2.5 number:1 number:1.]",
        "[number:2.5E+3]",
      ]);
    // the rule keeps its word boundaries: 1e3x is no word of a number (the reader reads the number 1e3 and the symbol x)
    expect(coloured(["(+ 1e3x 1)", "(+ x1e3 2)"])).toEqual(["[number:1]", "[number:2]"]);
    // a block comment that opens at the start of its line keeps the colour of a comment on the line after it (the
    // syntax engine knew it before the reader; one that opens after code on its line is out of this piece)
    expect(coloured(["#| first", "second |# (+ 1e3 2)"])).toEqual(["[comment:#| first]", "[comment:second |# number:1e3 number:2]"]);
  });
});

describe("SPEC-440 — the vectors of the standalone runtime", () => {
  test("S-19 make-vector gives a new list of N elements with VAL in each: the same value every time (a list given twice is one list), a new list at each call with the very value given in each place, N rounded down, and the empty list for N of zero or less; another number of arguments, an N that is not a number and an N that is not finite are errors; a count too large gives the error of the engine", () => {
    const interpreter = fresh();
    expect(value(interpreter, "(make-vector 3 0)")).toEqual([0, 0, 0]);
    expect(value(interpreter, '(let ((n 3) (val 0)) (make-vector n val))')).toEqual([0, 0, 0]);
    expect(value(interpreter, '(make-vector 2 "a")')).toEqual(["a", "a"]);
    expect(value(interpreter, "(make-vector 0 \"a\")")).toEqual([]);
    expect(value(interpreter, "(make-vector -2 \"a\")")).toEqual([]);
    expect(value(interpreter, "(make-vector 2.9 \"a\")")).toEqual(["a", "a"]);
    expect(value(interpreter, "(length (make-vector 1000000 1))")).toBe(1000000);
    // the same value every time: INNER itself is put in each place (not a copy); a change through the first place is
    // seen through the second and in INNER
    expect(value(interpreter, "(let* ((inner (list 1)) (v (make-vector 2 inner))) (aset (aref v 0) 0 9) (list (aref (aref v 1) 0) (aref inner 0)))")).toEqual([9, 9]);
    // a new list at each call
    expect(value(interpreter, "(let ((a (make-vector 2 0)) (b (make-vector 2 0))) (aset a 0 1) (aref b 0))")).toBe(0);
    // it is a list, and prints as one
    const made = fresh().execute("(make-vector 3 0)");
    if (Either.isLeft(made)) throw new Error(made.left.message);
    expect(valueToString(made.right)).toBe("(0 0 0)");
    expect(value(interpreter, "(listp (make-vector 2 0))")).toBe(true);
    // the errors, in the order the code meets them
    expect(failure(interpreter, "(make-vector 2)")).toEqual({ message: "make-vector requires exactly 2 arguments", variant: "RuntimeError", details: { actual: 1 } });
    expect(failure(interpreter, "(make-vector 2 0 0)").message).toBe("make-vector requires exactly 2 arguments");
    expect(failure(interpreter, "(make-vector)")).toEqual({ message: "make-vector requires exactly 2 arguments", variant: "RuntimeError", details: { actual: 0 } });
    expect(failure(interpreter, '(make-vector "a" 1)')).toEqual({ message: "make-vector n must be a number", variant: "TypeError", details: { actual: "string" } });
    expect(failure(interpreter, "(make-vector nil 1)").message).toBe("make-vector n must be a number");
    // a number that is not finite: an infinity (1e400 reads as one) and NaN (an infinity minus itself)
    expect(failure(interpreter, "(make-vector 1e400 0)").message).toBe("make-vector n must be a finite number");
    expect(failure(interpreter, "(make-vector (- 1e400 1e400) 0)")).toEqual({ message: "make-vector n must be a finite number", variant: "TypeError", details: { actual: "NaN" } });
    // a count too large for an array: the error of the engine, not a list
    const tooLarge = failure(interpreter, "(make-vector 4294967296 0)");
    expect([tooLarge.message, tooLarge.variant]).toEqual(["Array length must be a positive integer of safe magnitude.", "RuntimeError"]);
  });

  test("S-20 aref gives the element of a list at N and one unit of UTF-16 of a string at N, counts from 0, rounds N down, and makes an error for an index that is negative or past the end; the errors are met in a named order: the count, an N that is not a number or not finite, an ARRAY of another kind, the range", () => {
    const interpreter = fresh();
    expect(value(interpreter, "(aref '(a b c) 1)")).toBe("b");
    expect(value(interpreter, "(let ((array '(a b c)) (n 1)) (aref array n))")).toBe("b");
    expect(value(interpreter, "(aref (make-vector 3 0) 1)")).toBe(0);
    expect(value(interpreter, '(aref "abc" 1)')).toBe("b");
    expect(value(interpreter, '(aref "é" 0)')).toBe("é");
    expect(value(interpreter, '(aref "abc" 1.9)')).toBe("b");
    expect(value(interpreter, '(aref "ab" 0.9)')).toBe("a");
    // a fractional index on a list: rounded down to the place below
    expect(value(interpreter, "(aref '(1 2) 1.9)")).toBe(2);
    expect(value(interpreter, "(aref (list 1 2) 0.9)")).toBe(1);
    expect(failure(interpreter, "(aref (list 1) 1.9)").message).toBe("aref index 1 out of range");
    // one unit of UTF-16, not one character: the face is two units (0xD83D and 0xDE00), and b is the third
    expect([1, 2, 3].map((n) => value(interpreter, `(char-code (aref "a😀b" ${n}))`))).toEqual([0xd83d, 0xde00, 98]);
    expect(value(interpreter, '(aref "a😀b" 3)')).toBe("b");
    // the element itself, not a copy: a change through it is seen in the list
    expect(value(interpreter, "(let ((inner (list 1)) (v (list 0))) (aset v 0 inner) (aset (aref v 0) 0 9) (aref inner 0))")).toBe(9);
    const out: [string, string][] = [
      ["(aref '(a b c) 3)", "aref index 3 out of range"],
      ["(aref '(a b c) -1)", "aref index -1 out of range"],
      ["(aref '() 0)", "aref index 0 out of range"],
      ['(aref "ab" -0.5)', "aref index -1 out of range"],
      ['(aref "ab" 2)', "aref index 2 out of range"],
      ['(aref "" 0)', "aref index 0 out of range"],
      ['(aref "a😀b" 4)', "aref index 4 out of range"],
    ];
    for (const [expression, message] of out) expect(failure(interpreter, expression), expression).toEqual({ message, variant: "RuntimeError", details: { index: Number(/-?\d+/.exec(message)![0]) } });
    // the errors, in the order the code meets them
    expect(failure(interpreter, "(aref '(a b c))")).toEqual({ message: "aref requires exactly 2 arguments", variant: "RuntimeError", details: { actual: 1 } });
    expect(failure(interpreter, "(aref '(a b c) 1 1)").message).toBe("aref requires exactly 2 arguments");
    expect(failure(interpreter, '(aref "abc" "x")')).toEqual({ message: "aref index must be a number", variant: "TypeError", details: { actual: "string" } });
    expect(failure(interpreter, "(aref 5 1)")).toEqual({ message: "aref first argument must be a list or string", variant: "TypeError", details: { actual: "number" } });
    expect(failure(interpreter, "(aref nil 0)").message).toBe("aref first argument must be a list or string");
    // the index is read before the array: two wrong arguments give the error of the index
    expect(failure(interpreter, '(aref 5 "x")').message).toBe("aref index must be a number");
    expect(failure(interpreter, "(aref 5 1e400)").message).toBe("aref index must be a finite number");
    // a number that is not finite is an error of the index, never a value
    expect(failure(interpreter, "(aref '(1 2) 1e400)")).toEqual({ message: "aref index must be a finite number", variant: "TypeError", details: { actual: "Infinity" } });
    expect(failure(interpreter, "(aref '(1 2) (- 1e400 1e400))").message).toBe("aref index must be a finite number");
    expect(failure(interpreter, '(aref "ab" (- 1e400 1e400))').message).toBe("aref index must be a finite number");
  });

  test("S-21 aset puts VAL in a list at N and gives VAL itself (the same value, a list too): the list is changed in place, N is rounded down, and an index that is negative or past the end, a string and another count of arguments are errors; a refused call leaves its list as it was, with no property added, and gives the kind of error named: for an index out of range, an index that is not a number or not finite, a wrong count of arguments, and on a list that is empty", () => {
    const interpreter = fresh();
    expect(value(interpreter, "(let ((array (make-vector 3 0)) (n 1) (val 7)) (aset array n val))")).toBe(7);
    expect(value(interpreter, "(let ((array (list 1 2)) (n 0) (val 9)) (aset array n val) array)")).toEqual([9, 2]);
    // the value given, the value in the list and the value returned are ONE list: a change through the value
    // returned is seen in the list and in the value given
    expect(value(interpreter, "(let* ((val (list 5)) (array (list 0)) (returned (aset array 0 val))) (aset returned 0 9) (list (aref (aref array 0) 0) (aref val 0)))")).toEqual([9, 9]);
    expect(value(interpreter, "(let ((v (list 1 2))) (aset v 1.9 5) v)")).toEqual([1, 5]);
    // every name that holds the list sees the new element
    expect(value(interpreter, "(let ((a (list 1 2 3)) (b nil)) (setq b a) (aset b 2 30) (list (aref a 2) (aref b 2)))")).toEqual([30, 30]);
    const out: [string, string][] = [
      ['(aset "abc" 0 "x")', "aset first argument must be a list"],
      ["(aset 5 0 1)", "aset first argument must be a list"],
      ["(aset nil 0 1)", "aset first argument must be a list"],
      ["(aset '(1 2) 0)", "aset requires exactly 3 arguments"],
      ["(aset '(1 2) 0 1 1)", "aset requires exactly 3 arguments"],
    ];
    for (const [expression, message] of out) expect(failure(interpreter, expression).message, expression).toBe(message);
    expect(failure(interpreter, "(aset '(1 2) 0)")).toEqual({ message: "aset requires exactly 3 arguments", variant: "RuntimeError", details: { actual: 2 } });
    expect(failure(interpreter, '(aset \'(1 2) "0" 5)')).toEqual({ message: "aset index must be a number", variant: "TypeError", details: { actual: "string" } });
    expect(failure(interpreter, '(aset "abc" 0 "x")')).toEqual({ message: "aset first argument must be a list", variant: "TypeError", details: { actual: "string" } });
    // the index is read before the array
    expect(failure(interpreter, '(aset "abc" "0" "x")').message).toBe("aset index must be a number");
    // every call that is refused for its INDEX, with the list kept: the list is as it was and no property was added
    const set = interpreter.globalEnv.lookup("aset");
    if (set?.type !== "function") throw new Error("no aset");
    const setFunction = set.value as (args: TLispValue[]) => Either<AppError, TLispValue>;
    // what the call answers (the kind of the error, its message, its details), then the list as it was and its own keys
    const kept = (elements: number[], tail: TLispValue[], variant: string, message: string, details: Record<string, unknown>, label: string): void => {
      const list = createList(elements.map((n) => createNumber(n)));
      const answer = setFunction([list, ...tail]);
      expect([Either.isLeft(answer) ? [answer.left.variant, answer.left.message, answer.left.details] : "a value", list.value, Object.keys(list.value as unknown[])], label)
        .toEqual([[variant, message, details], elements.map((n) => createNumber(n)), elements.map((_, index) => String(index))]);
    };
    kept([1, 2], [createNumber(0)], "RuntimeError", "aset requires exactly 3 arguments", {"actual":2}, "two arguments");
    kept([1, 2], [createNumber(0), createNumber(9), createNumber(9)], "RuntimeError", "aset requires exactly 3 arguments", {"actual":4}, "four arguments");
    kept([1, 2], [createNumber(-1e400), createNumber(9)], "TypeError", "aset index must be a finite number", {"actual":"-Infinity"}, "a negative infinity");
    kept([], [createNumber(0), createNumber(9)], "RuntimeError", "aset index 0 out of range", {"index":0}, "the place 0 of an empty list");
    kept([1], [createNumber(1), createNumber(9)], "RuntimeError", "aset index 1 out of range", {"index":1}, "the place 1 of a list of one");
    const refused: [TLispValue, string][] = [
      [createNumber(2), "aset index 2 out of range"],
      [createNumber(-1), "aset index -1 out of range"],
      [createNumber(-0.5), "aset index -1 out of range"],
      [createNumber(1.9), ""],
      [createNumber(1e400), "aset index must be a finite number"],
      [createNumber(Number.NaN), "aset index must be a finite number"],
      [createString("0"), "aset index must be a number"],
    ];
    for (const [index, message] of refused) {
      const list = createList([createNumber(1), createNumber(2)]);
      const answer = setFunction([list, index, createNumber(9)]);
      if (message === "") {
        // the one accepted index of the table: 1.9 is the place 1
        expect([Either.isRight(answer), list.value], "1.9").toEqual([true, [createNumber(1), createNumber(9)]]);
        continue;
      }
      const expected: [string, Record<string, unknown>] = message === "aset index must be a finite number" ? ["TypeError", { actual: String(index.value) }]
        : message === "aset index must be a number" ? ["TypeError", { actual: "string" }] : ["RuntimeError", { index: Number(/-?\d+/.exec(message)![0]) }];
      expect([Either.isLeft(answer) ? [answer.left.variant, answer.left.message, answer.left.details] : "a value", list.value, Object.keys(list.value as unknown[])], String(index.value))
        .toEqual([[expected[0], message, expected[1]], [createNumber(1), createNumber(2)], ["0", "1"]]);
    }
  });

  test("S-22 file-exists-p gives t for a file, a folder and a link to a file, and the Boolean false (which prints as nil) for a path that is not there and for a link that leads nowhere; it takes exactly one string; with the file system disabled it makes an error; file-exists? gives the same answers", () => {
    const interpreter = fresh();
    const here = L(join(privateTmp, "a-file.txt"));
    const missing = L(join(privateTmp, "no-such-file-440"));
    for (const name of ["file-exists-p", "file-exists?"]) {
      expect(value(interpreter, `(${name} ${here})`), name).toBe(true);
      expect(value(interpreter, `(${name} ${L(privateTmp)})`), name).toBe(true);
      expect(value(interpreter, `(${name} ${L(join(privateTmp, "a-link"))})`), name).toBe(true);
      expect(value(interpreter, `(${name} ${missing})`), name).toBe(false);
      expect(value(interpreter, `(${name} ${L(join(privateTmp, "a-dead-link"))})`), name).toBe(false);
      // a relative path is read from the working folder of the process: the file is there under a name relative to it
      expect(value(interpreter, `(${name} ${L(relative(process.cwd(), join(privateTmp, "a-file.txt")))})`), name).toBe(true);
      expect(value(interpreter, `(${name} "../../no-such-dir-440/a-file.txt")`), name).toBe(false);
      // ~ is the name of a folder of the working folder, not the home folder
      expect(value(interpreter, `(${name} "~")`), name).toBe(false);
      expect(value(interpreter, `(${name} "")`), name).toBe(false);
    }
    // the answer for a path that is not there is the Boolean false: it prints as nil, a condition reads it as false, and it is not the value nil
    const absent = interpreter.execute(`(file-exists-p ${missing})`);
    if (Either.isLeft(absent)) throw new Error(absent.left.message);
    expect([absent.right.type, valueToString(absent.right), value(interpreter, `(if (file-exists-p ${missing}) 'yes 'no)`), value(interpreter, `(nilp (file-exists-p ${missing}))`)])
      .toEqual(["boolean", "nil", "no", false]);
    expect(value(interpreter, "(nilp nil)")).toBe(true);
    // each name in the message of its own errors, met in this order: the count, a disabled file system, the type
    expect(failure(interpreter, "(file-exists-p)")).toEqual({ message: "file-exists-p requires exactly 1 argument", variant: "RuntimeError", details: { actual: 0 } });
    expect(failure(interpreter, '(file-exists-p "." ".")').message).toBe("file-exists-p requires exactly 1 argument");
    expect(failure(interpreter, "(file-exists-p 5)")).toEqual({ message: "file-exists-p requires a string argument", variant: "TypeError", details: { actual: "number" } });
    const disabled = fresh({ allowFilesystem: false });
    expect(failure(disabled, '(file-exists-p ".")').message).toBe("file-exists-p filesystem access is disabled");
    expect(failure(disabled, "(file-exists-p 5)").message).toBe("file-exists-p filesystem access is disabled");
    expect(failure(disabled, "(file-exists-p)").message).toBe("file-exists-p requires exactly 1 argument");
    // the messages of file-exists? are those of main, its own name in each
    expect(failure(interpreter, "(file-exists?)")).toEqual({ message: "file-exists? requires exactly 1 argument", variant: "RuntimeError", details: { actual: 0 } });
    expect(failure(interpreter, "(file-exists? 5)").message).toBe("file-exists? requires a string argument");
    expect(failure(disabled, '(file-exists? ".")').message).toBe("file-exists? filesystem access is disabled");
  });

  test("S-23 a TLispInterpreterImpl made alone binds none of the four names; the standalone profile binds them to its functions; the API of an editor binds the same four names to its own functions, which keep their answers (its aref gives nil out of range, reads the index before the array, and does not read what stands after the arguments)", () => {
    for (const name of ["make-vector", "aref", "aset", "file-exists-p"]) {
      expect(new TLispInterpreterImpl().globalEnv.lookup(name), name).toBeUndefined();
      expect(fresh().globalEnv.lookup(name)?.type, name).toBe("function");
    }
    const api = createEditorAPI(createTestAPIContext());
    // what a function of the editor's API answers, as a plain value or the message of its error
    const answer = (name: string, args: TLispValue[]): unknown => {
      const result = api.get(name)!(args);
      if (Either.isLeft(result)) return `error: ${result.left.message}`;
      const plain = (v: TLispValue): unknown => (v.type === "list" ? (v.value as TLispValue[]).map(plain) : v.type === "nil" ? null : "value" in v ? v.value : v);
      return plain(result.right);
    };
    for (const name of ["make-vector", "aref", "aset", "file-exists-p"]) expect(api.has(name), `${name}: the API of an editor binds it`).toBe(true);
    expect(api.has("file-exists?")).toBe(false);
    const two = (): TLispValue[] => [createNumber(1), createNumber(2)];
    expect(answer("make-vector", [createNumber(3), createNumber(0)])).toEqual([0, 0, 0]);
    expect(answer("make-vector", [createNumber(2)])).toBe("error: make-vector requires 2 arguments: n, val");
    expect(answer("make-vector", [createNumber(2), createNumber(0), createNumber(9)])).toEqual([0, 0]);
    expect(answer("aref", [createList(two()), createNumber(3)])).toBeNull();
    expect(answer("aref", [createList(two()), createNumber(-1)])).toBeNull();
    expect(answer("aref", [createList(two()), createNumber(1.9)])).toBe(2);
    expect(answer("aref", [createString("abc"), createNumber(1)])).toBe("b");
    // what stands after the arguments is not read
    expect(answer("aref", [createList(two()), createNumber(1), createNumber(9)])).toBe(2);
    const list = createList(two());
    expect(answer("aset", [list, createNumber(0), createNumber(9), createNumber(9)])).toBe(9);
    expect(list.value).toEqual([createNumber(9), createNumber(2)]);
    // the index is read before the array, in the editor as in the standalone
    expect(answer("aref", [createNumber(5), createString("x")])).toBe("error: aref index must be a number");
    expect(answer("aset", [createString("abc"), createString("0"), createString("x")])).toBe("error: aset index must be a number");
    expect(answer("aset", [createString("abc"), createNumber(0), createString("x")])).toBe("error: aset first argument must be a list");
    expect(answer("aset", [createList([createNumber(1)]), createNumber(2), createNumber(9)])).toBe("error: aset index 2 out of range");
    expect(answer("file-exists-p", [createNumber(5)])).toBe("error: file-exists-p requires a string for argument at position 1");
    // the file-exists-p of the editor takes exactly one argument (the three names of vectors do not read what stands after theirs)
    expect(String(answer("file-exists-p", [createString("."), createString(".")])).startsWith("error: file-exists-p")).toBe(true);
  });

  test("S-24 doc gives the docstring of each of the four names, after its line of parameters, and the function value carries them; apropos names the four; each docstring holds the phrases this row names (what each says of an answer is measured by S-19 to S-22)", () => {
    const interpreter = fresh();
    const heads: [string, string][] = [["make-vector", "make-vector (n val)\n"], ["aref", "aref (array n)\n"], ["aset", "aset (array n val)\n"], ["file-exists-p", "file-exists-p (path)\n"]];
    for (const [name, head] of heads) {
      const text = value(interpreter, `(doc '${name})`);
      expect(typeof text, name).toBe("string");
      expect((text as string).startsWith(head), name).toBe(true);
      expect((text as string).includes("(no docstring)"), name).toBe(false);
      expect({ docstring: (interpreter.globalEnv.lookup(name) as { docstring?: string }).docstring, parameters: (interpreter.globalEnv.lookup(name) as { parameters?: string[] }).parameters }, name)
        .toEqual({ docstring: (text as string).slice(head.length), parameters: head.slice(name.length + 2, -2).split(" ") });
    }
    expect(value(interpreter, '(apropos "vector")')).toEqual(["make-vector"]);
    expect(value(interpreter, '(apropos "aref")')).toEqual(["aref"]);
    expect(value(interpreter, '(apropos "aset")')).toEqual(["aset"]);
    expect(value(interpreter, '(apropos "file-exists")')).toEqual(["file-exists-p", "file-exists?"]);
    // 172 since #811 piece 1b: regexp-test is a builtin of the stdlib, so the standalone binds it (the row received 172);
    // 173 since #931: string-match-unique is a builtin of the stdlib too (the row received 173 on 2026-12-26)
    expect(value(interpreter, '(length (apropos ""))')).toBe(173);
    expect(value(interpreter, '(length (apropos "regexp-test"))'), "the name #811 piece 1b binds in the standalone").toBe(1);
    const phrases: [string, string[]][] = [
      ["make-vector", ["Give a new list of N elements, with VAL in each of them: the same value every time, not a copy.", "A vector is a list in T-Lisp.", "N is a finite number, rounded down to an integer; a count of zero or less gives the empty list.", "A count too large for an array of the engine gives its error, `Array length must be a positive integer of safe magnitude.`", "It takes exactly two arguments", "`make-vector requires exactly 2 arguments`", "`make-vector n must be a number`", "`make-vector n must be a finite number`", "Available in the standalone runtime profile."]],
      ["aref", ["A list gives the element itself; a string gives a string of one UTF-16 code unit, the one at that place.", "N is a finite number, rounded down to an integer.", "An index that is negative or past the end is an error", "unlike the `aref` of the editor, which gives nil there.", "The errors are met in this order:", "`aref requires exactly 2 arguments`", "`aref index must be a number`", "`aref index must be a finite number`", "`aref first argument must be a list or string`"]],
      ["aset", ["and give VAL.", "The list is changed in place: every name that holds it sees the new element.", "A string cannot be changed this way.", "The errors are met in this order:", "`aset requires exactly 3 arguments`", "`aset index must be a number`", "`aset index must be a finite number`", "`aset first argument must be a list`"]],
      ["file-exists-p", ["Give t when the file PATH is there, and false when it is not (the Boolean false, which prints as nil).", "A link is followed: a link that leads nowhere is not there, and a folder is.", "PATH is taken as it is written: ~ is not the home folder.", "`file-exists-p requires exactly 1 argument`", "`file-exists-p filesystem access is disabled`", "`file-exists-p requires a string argument`", "the two give the same answers, and each has its own name in the message of its errors (file-exists? has no docstring)"]],
    ];
    for (const [name, words] of phrases) {
      const text = value(interpreter, `(doc '${name})`) as string;
      for (const word of words) expect(text.includes(word), `${name}: ${word}`).toBe(true);
    }
    // the old name has no docstring, and says so
    expect(value(interpreter, "(doc 'file-exists?)")).toBe("file-exists?\n(no docstring)");
    const printed = cli(["-e", "(princ (doc 'make-vector))"]);
    expect([printed.code, printed.out.startsWith("make-vector (n val)\n")]).toEqual([0, true]);
  });

  test("S-25 the manual and the table of the documentation: each of the four names has one entry, under the node named, in the source and in the built tlisp.info, whose text holds the sentences that say what the standalone runtime profile does with the name; the chapter Lexical Structure holds the sentences of the exponent and of the block comment, in the source and in the built tlisp.info", () => {
    const SOURCE = readFileSync(join(ROOT, "docs/tmax/tlisp.texinfo"), "utf8");
    const INFO = readFileSync(join(ROOT, "docs/tmax/tlisp.info"), "utf8");
    const TABLE = readFileSync(join(ROOT, "src/editor/api/documentation.ts"), "utf8");
    /** The lines of a text joined by one space: a sentence of the manual is written over several lines. */
    const oneLine = (text: string): string => text.split("\n").map((line) => line.trim()).join(" ").replace(/ +/g, " ");
    /** A sentence of the source as the built Info writes it: a cross-reference as “(*note …::)”, an argument in italics as its name in capitals, a name in code between ‘ and ’. */
    const asBuilt = (sentence: string): string => oneLine(sentence.replace(/ \(@pxref\{([^}]*)\}\)/g, " (*note $1::)").replace(/@var\{([^{}]*)\}/g, (_match, name: string) => name.toUpperCase()).replace(/@(?:code|samp)\{([^{}]*)\}/g, "‘$1’"));
    const lineOf = (name: string): string => `@deffn Function ${name} `;
    for (const name of ["make-vector", "aref", "aset", "file-exists-p", "file-exists?", "tlisp-form-complete-p"]) {
      expect(SOURCE.split("\n").filter((line) => line.startsWith(lineOf(name))).length, `${name}: entries in the source`).toBe(1);
      expect(INFO.split("\n").filter((line) => new RegExp(`^ -- Function: ${name.replaceAll("?", "\\?")}( |$)`).test(line)).length, `${name}: entries in tlisp.info`).toBe(1);
    }
    const lines = SOURCE.split("\n");
    const entry = (name: string): string => {
      const at = lines.findIndex((line) => line.startsWith(lineOf(name)));
      const end = lines.findIndex((line, index) => index > at && line.startsWith("@end deffn"));
      return oneLine(lines.slice(at, end).join("\n"));
    };
    const node = (name: string): string => {
      const at = lines.findIndex((line) => line.startsWith(lineOf(name)));
      for (let index = at; index >= 0; index--) if (lines[index]!.startsWith("@node ")) return lines[index]!.slice(6).trim();
      throw new Error(`no node above the entry of ${name}`);
    };
    // the entry of a name in the BUILT manual: from its line to the line that begins the next entry or node
    const builtEntry = (name: string): string => {
      const all = INFO.split("\n");
      const at = all.findIndex((line) => new RegExp(`^ -- Function: ${name.replaceAll("?", "\\?")}( |$)`).test(line));
      if (at < 0) throw new Error(`no entry of ${name} in tlisp.info`);
      const end = all.findIndex((line, index) => index > at && /^( -- |File: tlisp\.info, +Node: |\f)/.test(line));
      return oneLine(all.slice(at, end < 0 ? all.length : end).join("\n"));
    };
    expect([node("make-vector"), node("aref"), node("aset"), node("file-exists-p"), node("file-exists?"), node("tlisp-form-complete-p")])
      .toEqual(["Editor API --- Strings and Arrays", "Editor API --- Strings and Arrays", "Editor API --- Strings and Arrays", "Editor API --- Files", "Standard Library", "Editor API --- Miscellaneous"]);
    // the node of each entry in the BUILT manual: the last header of a node above the line of the entry
    const builtNode = (name: string): string => {
      const all = INFO.split("\n");
      const at = all.findIndex((line) => new RegExp(`^ -- Function: ${name.replaceAll("?", "\\?")}( |$)`).test(line));
      if (at < 0) throw new Error(`no entry of ${name} in tlisp.info`);
      for (let index = at; index >= 0; index--) {
        const header = /^File: tlisp\.info,\s+Node: ([^,]+),/.exec(all[index]!);
        if (header) return header[1]!.trim();
      }
      throw new Error(`no node above the entry of ${name} in tlisp.info`);
    };
    for (const name of ["make-vector", "aref", "aset", "file-exists-p", "file-exists?", "tlisp-form-complete-p"]) {
      expect(builtNode(name), `${name}: its node in tlisp.info`).toBe(node(name));
    }
    // the sentences of each entry that say what the standalone runtime profile does with the name, or when a form is whole
    const said: [string, string[]][] = [
      ["make-vector", ["In the standalone runtime profile @code{make-vector} makes the same list and takes exactly two arguments: a call with another number of arguments is the error @samp{make-vector requires exactly 2 arguments}.", "An @var{n} that is not finite (NaN, an infinity) is the error @samp{make-vector n must be a finite number}."]],
      ["aref", ["In the standalone runtime profile @code{aref} reads a list and a string in the same way and takes exactly two arguments, but an index that is negative or past the end is an error there, @samp{aref index N out of range}, where N is the index, and not @code{nil}.", "Two choices are built and not decided in #440: should @code{aref} there take a string, and should an index out of range be an error or give @code{nil}?", "An @var{n} that is not finite (NaN, an infinity) is the error @samp{aref index must be a finite number}.", "The errors are met in this order: another number of arguments; an @var{n} that is not a number or not finite; an @var{array} that is neither a list nor a string; an index out of range."]],
      ["aset", ["In the standalone runtime profile @code{aset} changes a list in the same way and takes exactly three arguments: a call with another number of arguments is the error @samp{aset requires exactly 3 arguments}.", "An @var{n} that is not finite (NaN, an infinity) is the error @samp{aset index must be a finite number}.", "The errors are met in this order: another number of arguments; an @var{n} that is not a number or not finite; an @var{array} that is not a list; an index out of range."]],
      ["file-exists-p", ["In the standalone runtime profile @code{file-exists-p} is another name of @code{file-exists?} (@pxref{Standalone Runtime}): it gives @code{t} when the path is there and @code{false} when it is not, and takes exactly one argument, a string."]],
      ["file-exists?", ["@code{file-exists-p} is another name of this operation in the standalone runtime profile (@pxref{Editor API --- Files}): the two give the same answers."]],
      ["tlisp-form-complete-p", ["ends in a form that is not closed (a parenthesis, a string literal or a block comment @code{#| ... |#} is left open), whatever whole forms stand before it."]],
    ];
    for (const [name, sentences] of said) {
      for (const sentence of sentences) {
        // in the entry of the source, and in the entry of the built manual
        expect([entry(name).includes(oneLine(sentence)), builtEntry(name).includes(asBuilt(sentence))], `${name}: ${sentence}`).toEqual([true, true]);
      }
    }
    // only the entry of aref carries the points that are built and not decided
    for (const name of ["make-vector", "aref", "aset", "file-exists-p", "file-exists?", "tlisp-form-complete-p"]) expect(entry(name).includes("built and not decided"), name).toBe(name === "aref");
    // the chapter Lexical Structure, in the source and in the built manual
    const lexicalText = SOURCE.slice(SOURCE.indexOf("@node Lexical Structure"), SOURCE.indexOf("@node Data Types"));
    const builtText = INFO.slice(INFO.indexOf("Node: Lexical Structure,"), INFO.indexOf("Node: Data Types,"));
    const lexical = oneLine(lexicalText);
    const built = oneLine(builtText);
    for (const sentence of [
      "A block comment begins with @code{#|} and ends with @code{|#}.",
      "It can span lines, and it nests: a @code{#|} inside it opens one more, which the next @code{|#} closes.",
      "Nothing inside it is read: a @code{;}, a double quote and a string that does not end are cells of the comment.",
      "A block comment that is not closed is the error @samp{Unterminated block comment starting at line L, column C}.",
      "It opens only where a token begins: in @code{a#|b|#} the @code{#} is a character of the symbol @code{a#}, no comment opens, and the @code{|} after it is the error @samp{Unexpected character '|'}.",
      "A number is an optional minus sign, one digit or more, an optional fraction (a dot and one digit or more) and an optional exponent: an @code{e} or @code{E}, an optional sign and one digit or more.",
      "A leading plus sign is not read as part of a number: @code{+1e3} is a symbol.",
      "T-Lisp has one kind of number, the double of JavaScript, so @code{1e3} is @code{1000} and @code{2E-4} is @code{0.0002}.",
      "An exponent is read only after a digit: @code{1e} is the number @code{1} and then the symbol @code{e}, and @code{1.e3} is the symbol @code{1.} and then the symbol @code{e3}.",
      "An exponent needs no space after it: @code{1e3x} is the number @code{1e3} and then the symbol @code{x}.",
      "The printer writes a finite number that is not zero in decimal, and with an exponent when its absolute value is @code{1e21} or more, or under @code{0.000001}: @code{(number-to-string 1e21)} gives @code{\"1e+21\"}, @code{(number-to-string 1e20)} gives @code{\"100000000000000000000\"} and @code{(number-to-string 1e-7)} gives @code{\"1e-7\"}.",
      "The reader reads the text the printer writes for a finite number back as that number, with one exception: a negative zero prints as @code{0} and reads back as @code{0}.",
      "@code{(read-from-string (number-to-string 1e21))} is @code{1e21}.",
      "A number too large for the double, in absolute value, reads as an infinity and prints @code{Infinity} or @code{-Infinity}, which the reader reads as a symbol.",
    ]) {
      expect([lexical.includes(sentence), built.includes(asBuilt(sentence))], sentence).toEqual([true, true]);
    }
    expect(lexicalText).toContain("\n1e3   -1.5e3   2E-4   1e+21\n");
    // the example line of the entry of tlisp-form-complete-p, in that entry in the source and in the built manual
    expect([entry("tlisp-form-complete-p").includes("(tlisp-form-complete-p \"(+ 1 2) #| open\") ; => nil"), builtEntry("tlisp-form-complete-p").includes("(tlisp-form-complete-p \"(+ 1 2) #| open\") ; => nil")]).toEqual([true, true]);
    // the description of tlisp-form-complete-p in the table of the documentation of the editor (its own entry
    // in the table, not any place of the file) says the same of a block comment
    const tableLines = TABLE.split("\n");
    const tableAt = tableLines.findIndex((line) => line.includes("name: 'tlisp-form-complete-p',"));
    const tableEnd = tableLines.findIndex((line, index) => index > tableAt && line.includes("name: '"));
    const tableEntry = tableLines.slice(tableAt, tableEnd < 0 ? tableLines.length : tableEnd).join("\n");
    expect(tableEntry).toContain("a list, a string or a block comment not closed, a quote, a comment alone (no form before or after it), a blank text.");
  });
});
