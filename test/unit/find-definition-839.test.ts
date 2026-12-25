import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { privateHomePerRow } from "../helpers/private-home.ts";
import { FileSystemImpl } from "../../src/core/filesystem.ts";
import { Either } from "../../src/utils/task-either.ts";
import type { Editor } from "../../src/editor/editor.ts";
import { TLISP_LIBRARY_SOURCE } from "../../src/tlisp/library.ts";

/**
 * #839, piece 3, item 6 — going to the definition of a name at point, and what a macro call becomes, in an editor of the
 * process: the fact `definition-location` answers (C-1), the reader `list-around-position` (C-2), the name read at the cursor
 * (C-3), what opens and how (C-4, C-5), every note (C-6), the expansion and its buffer (C-7), the keys (C-8) and the manual
 * (C-10). The four modules of the rows are loaded from `TLISP_PATH` (a folder under the HOME of the row, as the test of #406
 * does). Every row has a HOME of its own: the rows of the REPL type at its prompt. The keys in a real terminal are read by
 * `find-definition-client-839.test.ts`.
 */

const plain = (value: unknown): unknown => {
  const v = value as { type?: string; value?: unknown } | null;
  if (!v || typeof v !== "object") return value;
  if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
  if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plain(x)]));
  return v.value;
};
const NL = String.fromCharCode(10);
const REPO = join(import.meta.dir, "../..");
const CORE = join(REPO, "src/tlisp/core");
const DESCRIBE = join(CORE, "commands/describe.tlisp");
const KEYMAPS = join(CORE, "keymaps.tlisp");
const TMAX = join(REPO, "docs/tmax/tmax.texinfo");
const TLISP = join(REPO, "docs/tmax/tlisp.texinfo");
const MACROEXPAND = "*Macroexpand*";
const REPL = "*tlisp-repl*";
const PROMPT = "TLISP> ";
/** The gensym of a macro is a number by call: every one is written #:G before two texts are compared. */
const gensyms = (text: string): string => text.replace(/#:G\d+/g, "#:G");
/** The 1-based number of the LAST line of TEXT that begins with BEGIN; the row refuses a text that has none. */
const lastLineOf = (text: string, begin: string): number => {
  let found = 0;
  text.split(NL).forEach((line, at) => { if (line.startsWith(begin)) found = at + 1; });
  if (found === 0) throw new Error(`no line begins with ${JSON.stringify(begin)}`);
  return found;
};
const lineOf = (file: string, begin: string): number => lastLineOf(readFileSync(file, "utf8"), begin);
/** The column of the first character of NAME in LINE, and the columns of its first character, its middle, its last and the one after it. */
const columnsOf = (lineText: string, name: string): number[] => {
  const at = lineText.indexOf(name);
  if (at < 0) throw new Error(`${JSON.stringify(name)} is not in ${JSON.stringify(lineText)}`);
  return [at, at + Math.floor(name.length / 2), at + name.length - 1, at + name.length];
};

/** A module of the rows: a variable set twice (the second form is the one that runs), a function, a variable and a function it does not export. */
const MOD_A = ["(defmodule mod839a", "  (export fn839a twice839a private-var839a)", "  (defvar twice839a 1 \"The first.\")", "  (defun fn839a () twice839a)", "  (defvar twice839a 2 \"The second: the value that runs.\")", "  (defvar private-var839a 3)", "  (defun private-fn839a () 4))", ""].join(NL);
const MOD_B = ["(defmodule mod839b", "  (defvar shared839 1)", "  (defun shared-fn839 () 1))", ""].join(NL);
const MOD_C = ["(defmodule mod839c", "  (defvar shared839 2)", "  (defun shared-fn839 () 2))", ""].join(NL);
/** A variable set by a form that is not at the top level of its module: no form names it. */
const MOD_E = ["(defmodule mod839e", "  (defvar top839e 1)", "  (when t (defvar deep839e 7)))", ""].join(NL);
const MODS: [string, string][] = [["mod839a", MOD_A], ["mod839b", MOD_B], ["mod839c", MOD_C], ["mod839e", MOD_E], ["mod839x", ["(defmodule mod839x", "  (export twice839x)", "  (defvar twice839x 1))", ""].join(NL)], ["mod839y", ["(defmodule mod839y", "  (export twice839x)", "  (defvar twice839x 2))", ""].join(NL)], ["mod839z", ["(defmodule mod839z", "  (export once839z)", "  (defvar once839z 1))", ""].join(NL)], ["mod839w", ["(defmodule mod839w", "  (defvar once839z 9))", ""].join(NL)], ["mod839q", ["(defmodule mod839q", "  (export fn839q)", "  (defvar quoted839q 1 \"The real one.\")", "  '(defvar quoted839q 2)", "  (defun fn839q () quoted839q))", ""].join(NL)], ["mod839r", ["(defmodule mod839r", "  (defvar hidden839r 7))", ""].join(NL)]];
/** A file a person is writing: its defun is evaluated from the buffer. */
const LIVE = ["; a comment", "(defun zz-from-file-839 ()", "  41)", "(defvar zz-from-file-var-839 5)", "twice839a", ""].join(NL);
const FOLLOW = "(defun help-follow (";
const HELP_FOLLOW = lineOf(DESCRIBE, FOLLOW);
const HELP_VAR = lineOf(DESCRIBE, "(defvar help-page-function ");
const REPL_FILE = join(CORE, "commands/tlisp-repl.tlisp");
const HISTORY_SIZE = lineOf(REPL_FILE, "(defvar tlisp-repl-history-size ");
/** What a call of push becomes, as the buffer *Macroexpand* holds it in the editor of the tests (one step is the whole). */
const PUSH = (place: string): string => `(let ((#:G 1))\n (if (null ${place}) (set! ${place} (list #:G)) (set! ${place} (cons #:G ${place}))) ${place})`;
const PUSH_LINE = PUSH("lst").replace("\n (if", " (if");
const CASE = "(let ((#:G x)) (cond ((equal #:G (quote 1)) 2)))";
const STATE = "(list (buffer-list) (window-count) (window-current) (buffer-current) (cursor-line) (cursor-column) (editor-mode) (viewport-top-get))";
const NOT_FOUND = (name: string, modules: unknown): string => `No definition of ${name} found: it is not a name of this session, nor of the ${modules} modules loaded`;
const NO_NAME = "No name at the cursor: put it on a name to go to its definition";
const NOT_LISP = "SPC l m expands the macro at the cursor of a T-Lisp buffer: the major mode of this buffer is not lisp";
const PRINTED = "The cursor is on what the REPL printed, not on a form";

/** A new editor under the HOME of the row: the four modules are on its load path and loaded, the module of the help is loaded. */
const newEditor = async (home: { path(): string }, fixtures: EditorFixture[], withLive: boolean): Promise<{ ed: Editor; dir: string; mods: string; live: string }> => {
  const dir = home.path();
  const mods = join(dir, "mods");
  mkdirSync(mods, { recursive: true });
  for (const [name, text] of MODS) writeFileSync(join(mods, `${name}.tlisp`), text);
  const live = join(dir, "live.tlisp");
  writeFileSync(live, LIVE);
  // the loader of the editor reads TLISP_PATH when the editor is made
  const saved = process.env.TLISP_PATH;
  process.env.TLISP_PATH = mods;
  let fixture: EditorFixture;
  try { fixture = await createEditorFixture({ initialContent: "", bufferName: "a.txt", filesystem: new FileSystemImpl() }); }
  finally { if (saved === undefined) delete process.env.TLISP_PATH; else process.env.TLISP_PATH = saved; }
  fixtures.push(fixture);
  const ed = fixture.editor;
  const ev = (code: string): unknown => plain(executeTlisp(ed, code));
  ev('(require-module "editor/commands/describe")');
  for (const [name] of MODS) ev(`(require-module "${name}")`);
  if (withLive) {
    ev('(require-module "editor/completion/at-point")');
    ev("(completion-at-point-trigger-set nil)"); // the popup of the completion is not what these rows measure
    ev(`(find-file-open "${live}")`);
    if (ev("(major-mode-get)") !== "lisp") throw new Error("the buffer of the file is not in the major mode lisp"); // the row proves its own setup
  }
  return { ed, dir, mods, live };
};

describe("#839 piece 3, item 6 — the fact and the reader", () => {
  const home = privateHomePerRow("fd839-home-");
  let fixtures: EditorFixture[];
  beforeEach(() => { home.enter(); fixtures = []; });
  afterEach(async () => { for (const fixture of fixtures) await fixture.dispose(); home.leave(); });

  const editor = async (): Promise<{ ed: Editor; mods: string; file: string; ev: (code: string) => unknown; answer: (code: string) => unknown }> => {
    const { ed, mods, live } = await newEditor(home, fixtures, false);
    const ev = (code: string): unknown => plain(executeTlisp(ed, code));
    /** The answer of a form, or `ERROR …` with the message of its failure: a row that pins a message reads it here. */
    const answer = (code: string): unknown => {
      const result = ed.getInterpreter().execute(code);
      return Either.isLeft(result) ? `ERROR ${result.left.message}` : plain(result.right);
    };
    return { ed, mods, file: live, ev, answer };
  };

  test("C-1 a function of a module: name, kind function, origin core, the path of the file that was loaded, the module, and the line and the column (1-based) of its form", async () => {
    const { ev } = await editor();
    expect(ev('(definition-location "help-follow")')).toEqual({ name: "help-follow", kind: "function", origin: "core", source: DESCRIBE, module: "editor/commands/describe", line: HELP_FOLLOW, column: 1 });
    expect(readFileSync(DESCRIBE, "utf8").split(NL)[HELP_FOLLOW - 1]).toBe("(defun help-follow ()");
  });

  test("C-1 a macro of the library: kind macro, origin embedded, the source <embedded:tlisp-library>, its line in the library", async () => {
    const { ev } = await editor();
    const line = lastLineOf(TLISP_LIBRARY_SOURCE, "(defmacro push ");
    expect(ev('(definition-location "push")')).toEqual({ name: "push", kind: "macro", origin: "embedded", source: "<embedded:tlisp-library>", line, column: 1 });
    expect(TLISP_LIBRARY_SOURCE.split(NL)[line - 1]).toBe("(defmacro push (item place)");
  });

  test("C-1 a variable of a module: kind variable, the module and the line of its defvar; an exported variable by its public name; a function the module does not export, by its bare name; a public name of it is no name", async () => {
    const { ev, mods } = await editor();
    const file = join(mods, "mod839a.tlisp");
    expect(ev('(definition-location "help-page-function")')).toEqual({ name: "help-page-function", kind: "variable", origin: "core", source: DESCRIBE, module: "editor/commands/describe", line: HELP_VAR, column: 1 });
    expect(ev('(definition-location "mod839a/private-var839a")')).toEqual({ name: "mod839a/private-var839a", kind: "variable", origin: "user", source: file, module: "mod839a", line: 6, column: 3 });
    expect(ev('(definition-location "private-fn839a")')).toEqual({ name: "private-fn839a", kind: "function", origin: "user", source: file, module: "mod839a", line: 7, column: 3 });
    expect(ev('(definition-location "mod839a/private-fn839a")')).toBeNull(); // a name the module does not export has no public name
  });

  test("C-1 a variable set twice: the LAST form that sets it, the one whose value runs", async () => {
    const { ev, mods } = await editor();
    expect(ev('(definition-location "twice839a")')).toEqual({ name: "twice839a", kind: "variable", origin: "user", source: join(mods, "mod839a.tlisp"), module: "mod839a", line: 5, column: 3 });
    expect([ev("twice839a"), ev("(mod839a/fn839a)")]).toEqual([2, 2]);
  });

  test("C-1 the six variables of editor/keymaps, whose record keeps no text: found by the revision a function of that file keeps", async () => {
    const { ev } = await editor();
    const names = readFileSync(KEYMAPS, "utf8").split(NL).filter((line) => line.startsWith("(defvar ")).map((line) => line.slice("(defvar ".length).split(" ")[0]!);
    expect(names.length).toBe(6);
    for (const name of names) {
      expect(ev(`(definition-location "${name}")`)).toEqual({ name, kind: "variable", origin: "core", source: KEYMAPS, module: "editor/keymaps", line: lineOf(KEYMAPS, `(defvar ${name} `), column: 1 });
    }
  });

  test("C-1 a function of the core: kind primitive, origin typescript, and no other key; a special form and a name that is nothing are bound nowhere: nil", async () => {
    const { ev } = await editor();
    for (const name of ["car", "key-bind", "define-minor-mode"]) expect(ev(`(definition-location "${name}")`)).toEqual({ name, kind: "primitive", origin: "typescript" });
    for (const name of ["no-such-name-839", "when", "t"]) expect(ev(`(definition-location "${name}")`)).toBeNull();
  });

  test("C-1 a name two modules bind and none exports: kind ambiguous with the names of the modules, and no other key", async () => {
    const { ev } = await editor();
    expect(ev('(definition-location "shared839")')).toEqual({ name: "shared839", kind: "ambiguous", modules: ["mod839b", "mod839c"] });
    expect(ev('(definition-location "shared-fn839")')).toEqual({ name: "shared-fn839", kind: "ambiguous", modules: ["mod839b", "mod839c"] });
  });

  test("C-1 a bare name two modules EXPORT: answered nil (the resolver calls it ambiguous, and no module binds it without exporting it), and by its public name the module's own; a name one module exports and another binds without exporting is the one that exports it", async () => {
    const { ev, mods } = await editor();
    expect(ev('(definition-location "twice839x")')).toBeNull();
    expect(ev('(definition-location "mod839x/twice839x")')).toEqual({ name: "mod839x/twice839x", kind: "variable", origin: "user", source: join(mods, "mod839x.tlisp"), module: "mod839x", line: 3, column: 3 });
    expect(ev('(definition-location "once839z")')).toEqual({ name: "once839z", kind: "variable", origin: "user", source: join(mods, "mod839z.tlisp"), module: "mod839z", line: 3, column: 3 });
    expect(ev("once839z")).toBe(1);
  });

  test("C-1 a definition made live: a defun typed at the top level keeps no file (<string>) and the place of its form; a defvar made live keeps no place", async () => {
    const { ed, ev } = await editor();
    executeTlisp(ed, "(defun zz-live-839 () 1)");
    executeTlisp(ed, "(defvar zz-live-var-839 9)");
    expect(ev('(definition-location "zz-live-839")')).toEqual({ name: "zz-live-839", kind: "function", origin: "string", source: "<string>", line: 1, column: 1 });
    expect(ev('(definition-location "zz-live-var-839")')).toEqual({ name: "zz-live-var-839", kind: "variable", origin: "string", source: "<string>" });
  });

  test("C-1 a defun evaluated from a buffer that has a file (eval-defun): the file of the buffer is its source, with the line of the file; a defvar of that file keeps no place; a name given for a file that is not on the disk is the source as it was given", async () => {
    const { ev, file } = await editor();
    ev(`(progn (find-file-open "${file}") (cursor-move 1 1) (eval-defun) (cursor-move 3 1) (eval-defun))`);
    expect(ev('(definition-location "zz-from-file-839")')).toEqual({ name: "zz-from-file-839", kind: "function", origin: "string", source: file, line: 2, column: 1 });
    expect(ev('(definition-location "zz-from-file-var-839")')).toEqual({ name: "zz-from-file-var-839", kind: "variable", origin: "string", source: "<string>" });
    ev('(editor-eval-tlisp "(defun zz-nofile-839 () 1)" "/no/such/dir-839/x.tlisp")');
    expect(ev('(definition-location "zz-nofile-839")')).toEqual({ name: "zz-nofile-839", kind: "function", origin: "string", source: "/no/such/dir-839/x.tlisp", line: 1, column: 1 });
  });

  test("C-1 a definition of the session comes before the module: a defun typed again for a name a module exports is the one whose place is answered; by its public name the function of the module is reached, with its file", async () => {
    const { ed, ev, mods } = await editor();
    executeTlisp(ed, "(defun fn839a () 99)");
    expect([ev("(fn839a)"), ev('(definition-location "fn839a")')]).toEqual([99, { name: "fn839a", kind: "function", origin: "string", source: "<string>", line: 1, column: 1 }]);
    expect(ev('(definition-location "mod839a/fn839a")')).toEqual({ name: "mod839a/fn839a", kind: "function", origin: "user", source: join(mods, "mod839a.tlisp"), module: "mod839a", line: 4, column: 3 });
  });

  test("C-1 a defvar inside a QUOTED list is data, not a definition: the form that sets the variable is the one that is not quoted, wherever the quoted one stands (here after it)", async () => {
    const { ev, mods } = await editor();
    const file = join(mods, "mod839q.tlisp");
    // the quoted form stands AFTER the real one: a reader that takes the last defvar of the name, quoted or not, answers line 4
    expect(ev('(definition-location "quoted839q")')).toEqual({ name: "quoted839q", kind: "variable", origin: "user", source: file, module: "mod839q", line: 3, column: 3 });
    expect(ev("(mod839q/fn839q)")).toBe(1); // the value that runs is the one the form that is not quoted sets
  });

  test("C-1 a name of several modules that is no PUBLIC name (the module does not export it) answers nil: the module is not searched for a definer under a qualified name", async () => {
    const { ev } = await editor();
    expect(ev('(definition-location "mod839r/hidden839r")')).toBeNull();
  });

  test("C-1 a variable whose module holds no form that sets it at the top level: kind variable with the module and the source, and no line", async () => {
    const { ev, mods } = await editor();
    const file = join(mods, "mod839e.tlisp");
    expect(ev('(definition-location "deep839e")')).toEqual({ name: "deep839e", kind: "variable", origin: "user", source: file, module: "mod839e" });
    expect(ev('(definition-location "top839e")')).toEqual({ name: "top839e", kind: "variable", origin: "user", source: file, module: "mod839e", line: 2, column: 3 });
  });

  test("C-1 the arguments: no argument, two, and a name that is not a string are errors", async () => {
    const { answer } = await editor();
    expect([answer("(definition-location)"), answer('(definition-location "a" "b")')]).toEqual(["ERROR definition-location requires exactly 1 argument", "ERROR definition-location requires exactly 1 argument"]);
    expect(answer("(definition-location 1)")).toBe("ERROR definition-location requires a string for argument at position 1");
  });

  test("C-1 the call changes no buffer, no window, no cursor and no mode", async () => {
    const { ev, file } = await editor();
    ev(`(progn (find-file-open "${file}") (cursor-move 4 3) (editor-set-mode "insert"))`);
    const before = ev(STATE) as unknown[];
    expect(before[6]).toBe("insert"); // the row proves its own setup
    for (const code of ['(definition-location "help-follow")', '(definition-location "push")', '(definition-location "car")', '(definition-location "twice839a")', '(definition-location "shared839")', '(definition-location "no-such-name-839")']) ev(code);
    expect(ev(STATE)).toEqual(before);
  });

  /** What the reader answers for a text and a position. */
  const read = (ev: (code: string) => unknown, text: string, line: number, column: number): unknown => ev(`(list-around-position ${JSON.stringify(text)} ${line} ${column})`);
  const THREE = "(defun f ()\n  (when x\n    (push 1 lst)))\n";
  const ok = (text: string, startLine: number, startColumn: number, endLine: number, endColumn: number): unknown => ({ ok: true, text, "start-line": startLine, "start-column": startColumn, "end-line": endLine, "end-column": endColumn });

  test("C-2 the innermost list around the position: the list itself, the list around it, the top-level form", async () => {
    const { ev } = await editor();
    expect(read(ev, THREE, 2, 8)).toEqual(ok("(push 1 lst)", 2, 4, 2, 16));
    expect(read(ev, THREE, 1, 10)).toEqual(ok("(when x\n    (push 1 lst))", 1, 2, 2, 17));
    expect(read(ev, THREE, 0, 5)).toEqual(ok("(defun f ()\n  (when x\n    (push 1 lst)))", 0, 0, 2, 18));
  });

  test("C-2 the cursor ON the opening parenthesis is inside the list, the cursor right AFTER its closing parenthesis is inside it, and the cursor before the opening one is not", async () => {
    const { ev } = await editor();
    expect(read(ev, THREE, 1, 2)).toEqual(ok("(when x\n    (push 1 lst))", 1, 2, 2, 17));
    expect(read(ev, THREE, 2, 16)).toEqual(ok("(push 1 lst)", 2, 4, 2, 16));
    expect(read(ev, THREE, 1, 1)).toEqual(ok("(defun f ()\n  (when x\n    (push 1 lst)))", 0, 0, 2, 18));
  });

  test("C-2 a quote, a quasiquote, an unquote and a splicing before the parenthesis: the list begins at the sign, and the cursor on the sign is inside the list", async () => {
    const { ev } = await editor();
    expect(read(ev, "(car '(1 2))", 0, 5)).toEqual(ok("'(1 2)", 0, 5, 0, 11)); // the cursor on the quote: the quoted list
    expect(read(ev, "(car '(1 2))", 0, 4)).toEqual(ok("(car '(1 2))", 0, 0, 0, 12)); // the space before it: the list around
    expect(read(ev, "(car '(1 2))", 0, 9)).toEqual(ok("'(1 2)", 0, 5, 0, 11));
    expect(read(ev, "(a `(b ,c))", 0, 8)).toEqual(ok("`(b ,c)", 0, 3, 0, 10));
    expect(read(ev, "(a `(b ,c ,@(d e)))", 0, 16)).toEqual(ok(",@(d e)", 0, 10, 0, 17));
  });

  test("C-2 a parenthesis inside a string or inside a comment is not one, and the comment between the parentheses is kept", async () => {
    const { ev } = await editor();
    expect(read(ev, '(concat "(" (push 1 lst))', 0, 15)).toEqual(ok("(push 1 lst)", 0, 12, 0, "(concat \"(\" (push 1 lst))".length - 1));
    expect(read(ev, "(push ; a ( comment\n 1 lst)", 0, 2)).toEqual(ok("(push ; a ( comment\n 1 lst)", 0, 0, 1, 7));
    expect(read(ev, "(a ;(b\n c)", 0, 2)).toEqual(ok("(a ;(b\n c)", 0, 0, 1, 3));
  });

  test("C-2 no list around the position: an atom alone, the end of the buffer, the space between two lists, an empty text", async () => {
    const { ev } = await editor();
    for (const [text, line, column] of [["zz-atom", 0, 3], ["a (b)", 0, 0], ["", 0, 0], [THREE, 3, 0]] as [string, number, number][]) {
      expect([text, read(ev, text, line, column)]).toEqual([text, { ok: false, error: "no-list-around-position" }]);
    }
  });

  test("C-2 a list opened before the position that never closes: list-does-not-close; a list that closes after it is read all the same; a text the tokenizer refuses: its message", async () => {
    const { ev } = await editor();
    expect(read(ev, "(progn (push 1 lst)", 0, 1)).toEqual({ ok: false, error: "list-does-not-close" });
    const unclosed = "(progn (push 1 lst)";
    expect(read(ev, unclosed, 0, unclosed.indexOf("(push") + 2)).toEqual(ok("(push 1 lst)", 0, unclosed.indexOf("(push"), 0, unclosed.length));
    expect(read(ev, '"a', 0, 1)).toEqual({ ok: false, error: "Unterminated string literal starting at line 1, column 1" });
  });

  test("C-2 the arguments: a text that is not a string, a line and a column that are not numbers, two arguments and four are errors", async () => {
    const { answer } = await editor();
    expect(answer('(list-around-position "x" 0)')).toBe("ERROR list-around-position requires exactly 3 arguments");
    expect(answer('(list-around-position "x" 0 1 2)')).toBe("ERROR list-around-position requires exactly 3 arguments");
    expect(answer("(list-around-position 1 0 0)")).toBe("ERROR list-around-position requires a string for argument at position 1");
    expect(answer('(list-around-position "x" "0" 0)')).toBe("ERROR list-around-position requires a number for argument at position 2");
    expect(answer('(list-around-position "x" 0 "0")')).toBe("ERROR list-around-position requires a number for argument at position 3");
  });
  test("C-10 every checked line of the two entries of the reference gives what the entry says (the examples are run as written)", async () => {
    const { answer } = await editor();
    const source = readFileSync(TLISP, "utf8");
    const entry = (name: string): string => {
      const at = source.indexOf(`@deffn Function ${name} `);
      if (at < 0) throw new Error(`no entry of ${name}`);
      return source.slice(at, source.indexOf("@end deffn", at));
    };
    /** What a checked line of an entry says, read back from the text of the manual: nil, a string, an error, or a hashmap literal @{...@}. */
    const said = (text: string): unknown => {
      if (text === "nil") return null;
      if (text.startsWith("error ")) return `ERROR ${text.slice("error ".length).trim().replace(/^"(.*)"$/, "$1")}`;
      if (text.startsWith('"') && text.endsWith('"')) return text.slice(1, -1);
      if (!text.startsWith('@{"')) throw new Error(`the manual says what cannot be read: ${text}`);
      const body = text.slice(2, -1);
      const out: Record<string, unknown> = {};
      const parts = body.match(/"[^"]*"|\d+|nil\b|t\b/g) ?? [];
      for (let i = 0; i + 1 < parts.length; i += 2) {
        const value = parts[i + 1]!;
        // inside a hashmap literal the manual writes nil where the editor answers boolean false (the printer of a hashmap writes false as nil)
        out[parts[i]!.slice(1, -1)] = value.startsWith('"') ? value.slice(1, -1) : value === "t" ? true : value === "nil" ? false : Number(value);
      }
      return out;
    };
    const failures: string[] = [];
    for (const name of ["definition-location", "list-around-position"]) {
      for (const lineText of entry(name).split(NL)) {
        const m = lineText.match(/^(\(.*)\s+; => (.*)$/);
        if (!m) continue;
        const got = answer(m[1]!);
        const want = said(m[2]!.trim());
        const same = want === null ? got === null
          : typeof want === "string" ? got === want
          : JSON.stringify(got) === JSON.stringify(want);
        if (!same) failures.push(`${name}: ${m[1]}  ; the entry says ${m[2]!.trim()}, the editor answers ${JSON.stringify(got)}`);
      }
    }
    expect(failures).toEqual([]);
  });

});

describe("#839 piece 3, item 6 — the commands in an editor of the process", () => {
  const home = privateHomePerRow("fd839-cmd-");
  let fixtures: EditorFixture[];
  beforeEach(() => { home.enter(); fixtures = []; });
  afterEach(async () => { for (const fixture of fixtures) await fixture.dispose(); home.leave(); });

  type Session = { ed: Editor; mods: string; live: string; ev: (code: string) => unknown; answer: (code: string) => unknown };
  /** A new editor as above, with the buffer of the file LIVE (a file a person is writing) in the major mode lisp. */
  const session = async (): Promise<Session> => {
    const { ed, mods, live } = await newEditor(home, fixtures, true);
    const ev = (code: string): unknown => plain(executeTlisp(ed, code));
    const answer = (code: string): unknown => {
      const result = ed.getInterpreter().execute(code);
      return Either.isLeft(result) ? `ERROR ${result.left.message}` : plain(result.right);
    };
    return { ed, mods, live, ev, answer };
  };
  const key = async (ed: Editor, name: string): Promise<unknown> => plain(await ed.handleKey(name));
  const type = async (ed: Editor, text: string): Promise<void> => { for (const ch of text) await key(ed, ch); };
  const status = (ed: Editor): string => String(ed.getState().statusMessage ?? "");
  const line = (s: Session, at: number): string => String(s.ev(`(buffer-line ${at})`));
  const lastLine = (s: Session): string => String(s.ev("(buffer-line (- (buffer-line-count) 1))"));
  const modules = (s: Session): unknown => s.ev("(length (module-list))");
  /** The buffer shown holds TEXT, the cursor is at LINE, COLUMN, the editor is in the normal state. */
  const put = (s: Session, text: string, at: number, column: number): void => {
    s.ev(`(progn (buffer-delete-range 0 0 (- (buffer-line-count) 1) (length (buffer-line (- (buffer-line-count) 1)))) (buffer-insert-at-position 0 0 ${JSON.stringify(text)}) (cursor-move ${at} ${column}) (editor-set-mode "normal"))`);
  };
  /** The buffer of LIVE is shown with TEXT in it, the cursor at LINE, COLUMN. */
  const inLive = (s: Session, text: string, at: number, column: number): void => {
    if (s.ev("(buffer-current)") !== s.live) s.ev(`(buffer-switch ${JSON.stringify(s.live)})`);
    put(s, text, at, column);
  };
  /** LIVE holds TEXT on its line 0, the cursor at COLUMN, and M-. is pressed. */
  const goTo = (s: Session, text: string, column: number): Promise<unknown> => { inLive(s, text + NL, 0, column); return key(s.ed, "M-."); };
  const where = (s: Session): unknown => s.ev("(list (buffer-current) (cursor-line) (cursor-column) (viewport-top-get) (editor-mode))");
  const expansion = (s: Session): string => String(s.ev(`(buffer-switch ${JSON.stringify(MACROEXPAND)})`)) && String(s.ev("(buffer-text)"));
  const expand = async (s: Session): Promise<void> => { await key(s.ed, " "); await key(s.ed, "l"); await key(s.ed, "m"); };

  test("C-3 the name is the symbol under the cursor: its first character, its middle, its last character, and the column right after it", async () => {
    const s = await session();
    const text = "(when t (help-follow))";
    for (const column of columnsOf(text, "help-follow")) {
      await goTo(s, text, column);
      expect([column, where(s)]).toEqual([column, [DESCRIBE, HELP_FOLLOW - 1, 0, HELP_FOLLOW - 1, "normal"]]);
    }
  });

  test("C-3 the name ends right before the cursor when the cursor stands on a character that is no character of a name; right after a closing parenthesis there is none", async () => {
    const s = await session();
    await goTo(s, "(car help-follow)", "car".length + 1);
    expect(status(s.ed)).toBe("car is a primitive of the core: no text of T-Lisp defines it");
    await goTo(s, "(car help-follow)", "(car help-follow)".length);
    expect([status(s.ed), s.ev("(buffer-current)")]).toEqual([NO_NAME, s.live]);
  });

  test("C-3 a name of several modules is one name: by its public name it goes to the function of that module", async () => {
    const s = await session();
    const text = "(editor/commands/describe/help-follow)";
    await goTo(s, text, columnsOf(text, "editor/commands/describe/help-follow")[1]!);
    expect(where(s)).toEqual([DESCRIBE, HELP_FOLLOW - 1, 0, HELP_FOLLOW - 1, "normal"]);
    await goTo(s, "(mod839a/fn839a)", 1);
    expect(where(s)).toEqual([join(s.mods, "mod839a.tlisp"), 3, 2, 3, "normal"]); // the form is written two cells in
  });

  test("C-3 the characters of a name are those of the tokenizer: a question mark and stars are part of it (the name read is the one the note names)", async () => {
    const s = await session();
    const text = "(zz-undefined-839? zz*two*)";
    await goTo(s, text, columnsOf(text, "zz-undefined-839?")[1]!);
    expect([status(s.ed), s.ev("(buffer-current)")]).toEqual([NOT_FOUND("zz-undefined-839?", modules(s)), s.live]);
    await goTo(s, text, columnsOf(text, "zz*two*")[1]!);
    expect(status(s.ed)).toBe(NOT_FOUND("zz*two*", modules(s)));
    await goTo(s, "   ", 1);
    expect(status(s.ed)).toBe(NO_NAME);
  });

  test("C-4 M-. opens the file of the function in the window that is current: the cursor on the line of the form and at its first column, that line the first of the window, the normal state, the buffer of before still there in its place", async () => {
    const s = await session();
    inLive(s, "(when t (help-follow))" + NL, 0, 12);
    const before = s.ev("(buffer-list)");
    await key(s.ed, "M-.");
    expect([where(s), line(s, HELP_FOLLOW - 1), status(s.ed)]).toEqual([[DESCRIBE, HELP_FOLLOW - 1, 0, HELP_FOLLOW - 1, "normal"], "(defun help-follow ()", `Opened ${DESCRIBE}`]);
    const after = s.ev("(buffer-list)") as string[];
    expect([after.slice(0, (before as string[]).length), after.slice((before as string[]).length)]).toEqual([before as string[], [DESCRIBE]]);
  });

  test("C-4 a variable opens on its defvar, a variable set twice on the form that runs, and a defun evaluated from a file opens the buffer of that file on the line of its form", async () => {
    const s = await session();
    await goTo(s, "help-page-function", 4);
    expect([where(s), line(s, HELP_VAR - 1)]).toEqual([[DESCRIBE, HELP_VAR - 1, 0, HELP_VAR - 1, "normal"], "(defvar help-page-function nil"]);
    await goTo(s, "twice839a", 3);
    expect([where(s), line(s, 4)]).toEqual([[join(s.mods, "mod839a.tlisp"), 4, 2, 4, "normal"], "  (defvar twice839a 2 \"The second: the value that runs.\")"]);
    inLive(s, LIVE, 1, 1);
    s.ev("(eval-defun)");
    await goTo(s, "(zz-from-file-839)", 3);
    expect([where(s), s.ev("(buffer-text)")]).toEqual([[s.live, 1, 0, 1, "normal"], "(zz-from-file-839)" + NL]);
  });

  test("C-4 a buffer that holds the file and keeps a change not saved is shown as it is, as the datatable shows it; the line is the one of the text that was loaded", async () => {
    const s = await session();
    s.ev(`(progn (find-file-open "${DESCRIBE}") (cursor-move 0 0) (buffer-insert ";; A CHANGE NOT SAVED\\n") (cursor-move 0 0))`);
    expect(line(s, 0)).toBe(";; A CHANGE NOT SAVED");
    inLive(s, "(when t (help-follow))" + NL, 0, 12);
    s.ev('(editor-set-status "BEFORE-839")');
    await key(s.ed, "M-.");
    expect([where(s), line(s, 0), status(s.ed)]).toEqual([[DESCRIBE, HELP_FOLLOW - 1, 0, HELP_FOLLOW - 1, "normal"], ";; A CHANGE NOT SAVED", "BEFORE-839"]); // nothing is opened: the buffer is shown, and nothing is said
    expect(line(s, HELP_FOLLOW)).toBe("(defun help-follow ()"); // the form is one line lower in the buffer than in the loaded text
  });

  test("C-4 from the REPL, in the insert state, a name typed at the prompt: the file opens in the normal state, the draft stays at the prompt, and SPC e z shows the prompt again with the cursor at its end", async () => {
    const s = await session();
    s.ev("(tlisp-repl)");
    await type(s.ed, "help-follow");
    expect([s.ed.getState().mode, lastLine(s)]).toEqual(["insert", PROMPT + "help-follow"]); // the row proves its own setup
    await key(s.ed, "M-.");
    expect(where(s)).toEqual([DESCRIBE, HELP_FOLLOW - 1, 0, HELP_FOLLOW - 1, "normal"]);
    s.ev(`(buffer-switch ${JSON.stringify(REPL)})`);
    expect(lastLine(s)).toBe(PROMPT + "help-follow");
    s.ev(`(buffer-switch ${JSON.stringify(DESCRIBE)})`);
    await key(s.ed, " "); await key(s.ed, "e"); await key(s.ed, "z");
    expect([(where(s) as unknown[]).slice(0, 2), s.ed.getState().mode, lastLine(s)]).toEqual([[REPL, 0], "insert", PROMPT + "help-follow"]);
    expect(s.ev("(list (cursor-line) (cursor-column))")).toEqual([0, (PROMPT + "help-follow").length]);
  });

  test("C-4 in the REPL the key is bound in the insert state alone: at the prompt, the cursor on the draft name, M-. opens the file and the draft stays; after Escape, in the normal state, it does nothing and says that it is unbound", async () => {
    const s = await session();
    s.ev("(tlisp-repl)");
    await type(s.ed, "help-follow");
    expect([s.ed.getState().mode, s.ev('(key-binding "M-." "insert")'), lastLine(s)]).toEqual(["insert", ["(find-definition)", "source", "insert"], PROMPT + "help-follow"]); // the row proves its own setup
    await key(s.ed, "M-.");
    expect(where(s)).toEqual([DESCRIBE, HELP_FOLLOW - 1, 0, HELP_FOLLOW - 1, "normal"]);
    s.ev(`(buffer-switch ${JSON.stringify(REPL)})`);
    expect(lastLine(s)).toBe(PROMPT + "help-follow"); // the draft stays at the prompt
    s.ev(`(buffer-switch ${JSON.stringify(REPL)})`);
    await key(s.ed, "Escape"); // the normal state, the cursor right after the name
    s.ev("(cursor-move 0 4)");
    expect([s.ed.getState().mode, s.ev('(key-binding "M-." "normal")'), lastLine(s)]).toEqual(["normal", null, PROMPT + "help-follow"]); // the row proves its own setup
    const before = s.ev(STATE);
    await key(s.ed, "M-.");
    expect([s.ev(STATE), status(s.ed)]).toEqual([before, "Unbound key: M-."]);
  });

  test("C-5 the other window: with one window, the window is split on the right and the file opens in the second, the cursor there; with two windows, in the window after the one that is current; a note splits nothing", async () => {
    const s = await session();
    inLive(s, "(when t (help-follow))" + NL, 0, 12);
    expect(s.ev("(window-count)")).toBe(1);
    s.ev("(find-definition-other-window)");
    expect([s.ev("(window-count)"), s.ev("(window-current)"), where(s)]).toEqual([2, 1, [DESCRIBE, HELP_FOLLOW - 1, 0, HELP_FOLLOW - 1, "normal"]]);
    s.ev("(window-next)");
    expect([s.ev("(window-current)"), s.ev("(buffer-current)")]).toEqual([0, s.live]); // the first window still shows the buffer of before
    s.ev("(window-next)");
    inLive(s, "twice839a" + NL, 0, 3);
    s.ev("(find-definition-other-window)");
    expect([s.ev("(window-count)"), s.ev("(window-current)"), s.ev("(buffer-current)"), s.ev("(cursor-line)")]).toEqual([2, 0, join(s.mods, "mod839a.tlisp"), 4]);
    inLive(s, "(car x)" + NL, 0, 2);
    s.ev("(find-definition-other-window)");
    expect([s.ev("(window-count)"), s.ev("(window-current)"), status(s.ed)]).toEqual([2, 0, "car is a primitive of the core: no text of T-Lisp defines it"]);
    s.ev("(delete-other-windows)");
    inLive(s, "   " + NL, 0, 1);
    s.ev("(find-definition-other-window)");
    expect([s.ev("(window-count)"), status(s.ed)]).toEqual([1, NO_NAME]);
  });

  test("C-6 no name at the cursor: the note, and nothing moves", async () => {
    const s = await session();
    inLive(s, "   " + NL + "(car x)" + NL, 0, 1);
    const before = s.ev(STATE);
    await key(s.ed, "M-.");
    expect([status(s.ed), s.ev(STATE)]).toEqual([NO_NAME, before]);
  });

  test("C-6 a name that is defined nowhere: the note names it and says where it was looked for; a special form is bound nowhere", async () => {
    const s = await session();
    inLive(s, "(when t (zz-undefined-839))" + NL, 0, 11);
    const before = s.ev(STATE);
    await key(s.ed, "M-.");
    expect([status(s.ed), s.ev(STATE)]).toEqual([NOT_FOUND("zz-undefined-839", modules(s)), before]);
    await goTo(s, "(when t x)", 2);
    expect(status(s.ed)).toBe(NOT_FOUND("when", modules(s)));
  });

  test("C-6 a name two modules define and none exports, a function of the core, a macro of the library embedded: each is named with its reason, and nothing moves", async () => {
    const s = await session();
    for (const [text, name, note] of [
      ["(shared839 x)", "shared839", "shared839 is defined in 2 modules and exported by none: mod839b, mod839c"],
      ["(shared-fn839 x)", "shared-fn839", "shared-fn839 is defined in 2 modules and exported by none: mod839b, mod839c"],
      ["(car x)", "car", "car is a primitive of the core: no text of T-Lisp defines it"],
      ["(push 1 lst)", "push", "push is defined in the library of T-Lisp, embedded in this editor: no file holds it"],
    ] as [string, string, string][]) {
      await goTo(s, text, columnsOf(text, name)[1]!);
      const before = s.ev(STATE);
      await key(s.ed, "M-.");
      expect([text, status(s.ed), s.ev(STATE)]).toEqual([text, note, before]);
    }
  });

  test("C-6 a definition of the session: a defun and a defvar typed at the top level, a defvar evaluated from a file, a name given for a file that is not on the disk, a variable without a form in its module", async () => {
    const s = await session();
    executeTlisp(s.ed, "(defun zz-live-839 () 1)");
    executeTlisp(s.ed, "(defvar zz-live-var-839 9)");
    s.ev('(editor-eval-tlisp "(defun zz-nofile-839 () 1)" "/no/such/dir-839/x.tlisp")');
    inLive(s, LIVE, 3, 1);
    s.ev("(eval-defun)");
    for (const [name, note] of [
      ["zz-live-839", "zz-live-839 was defined in this session: no file holds it"],
      ["zz-live-var-839", "zz-live-var-839 was defined in this session: no file holds it"],
      ["zz-from-file-var-839", "zz-from-file-var-839 was defined in this session: no file holds it"],
      ["zz-nofile-839", "zz-nofile-839 is defined in /no/such/dir-839/x.tlisp, which is not a file on the disk"],
      ["deep839e", "deep839e is a variable of the module mod839e: no form of its file names it"],
    ] as [string, string][]) {
      const text = `(${name})`;
      await goTo(s, text, columnsOf(text, name)[1]!);
      const before = s.ev(STATE);
      await key(s.ed, "M-.");
      expect([name, status(s.ed), s.ev(STATE)]).toEqual([name, note, before]);
    }
  });

  test("C-7 SPC l m on a call of push: one step on the status line, the whole expansion in *Macroexpand*, read-only, in the major mode lisp, from its first line, the normal state; the buffer of before keeps its text", async () => {
    const s = await session();
    inLive(s, "(defun f839 (lst)" + NL + "  (push 1 lst))" + NL, 1, 6);
    await expand(s);
    expect([gensyms(status(s.ed)), gensyms(expansion(s))]).toEqual([PUSH_LINE, PUSH("lst")]);
    s.ev(`(buffer-switch ${JSON.stringify(MACROEXPAND)})`);
    expect(s.ev("(list (buffer-current) (major-mode-get) (buffer-read-only-p) (buffer-filename) (cursor-line) (cursor-column) (viewport-top-get) (editor-mode))"))
      .toEqual([MACROEXPAND, "lisp", true, null, 0, 0, 0, "normal"]);
    s.ev(`(buffer-switch ${JSON.stringify(s.live)})`);
    expect(s.ev("(buffer-text)")).toBe("(defun f839 (lst)" + NL + "  (push 1 lst))" + NL);
  });

  test("C-7 the buffer *Macroexpand* is read-only: a key of the normal state and an insert change nothing and say so; it is written again at the next call, and it holds the new expansion alone", async () => {
    const s = await session();
    inLive(s, "(push 1 lst)" + NL, 0, 3);
    await expand(s);
    // an insert by a form fails and says nothing on the status line: the step of the expansion is still there
    expect([s.answer('(buffer-insert "x")'), gensyms(status(s.ed))]).toEqual(["ERROR Buffer is read-only", PUSH_LINE]);
    await key(s.ed, "x");
    expect([status(s.ed), s.ev("(editor-mode)"), gensyms(expansion(s))]).toEqual(["Buffer is read-only", "normal", PUSH("lst")]);
    inLive(s, "(case x (1 2))" + NL, 0, 4);
    await expand(s);
    const held = expansion(s);
    expect([gensyms(status(s.ed)), gensyms(held), (held.match(/\n/g) ?? []).length]).toEqual([CASE, CASE, 0]);
  });

  test("C-7 the key pressed again in *Macroexpand*, on a macro call inside the expansion: that one is expanded, and the buffer holds it", async () => {
    const s = await session();
    inLive(s, "(case x (1 (push 1 lst)))" + NL, 0, 2);
    await expand(s);
    const first = gensyms(expansion(s));
    expect(first).toBe("(let ((#:G x)) (cond ((equal #:G (quote 1)) (push 1 lst))))");
    s.ev(`(cursor-move 0 ${first.indexOf("(push 1 lst)") + 2})`);
    await expand(s);
    expect([s.ev("(buffer-current)"), gensyms(expansion(s)), gensyms(status(s.ed))]).toEqual([MACROEXPAND, PUSH("lst"), PUSH_LINE]);
  });

  test("C-7 a list that is no macro call: a special form, a function, the cursor in a string, a number at the head, an empty list, a quoted list: said so, and the buffer is not made", async () => {
    const s = await session();
    for (const [text, column, note] of [
      ["(when x y)", 3, "Not a macro call: when is a special form of the language: the evaluator runs it, no macro expands it"],
      ["(car x)", 3, "Not a macro call: the head of the form, car, is bound to no macro"],
      ['(concat "(" (push 1 lst))', 9, "Not a macro call: the head of the form, concat, is bound to no macro"],
      ["(1 2)", 2, "Not a macro call: the head of the form, 1, is bound to no macro"],
      ["()", 1, "Not a macro call: the list is empty"],
      ["'(1 2)", 4, "Not a macro call: the list is quoted, and a quoted list is data"],
    ] as [string, number, string][]) {
      inLive(s, text + NL, 0, column);
      const before = s.ev(STATE);
      await expand(s);
      expect([text, status(s.ed), s.ev(STATE), (s.ev("(buffer-list)") as string[]).includes(MACROEXPAND)]).toEqual([text, note, before, false]);
    }
  });

  test("C-7 an atom before a list, a list that does not close, a text the tokenizer refuses: the note, and nothing is written", async () => {
    const s = await session();
    for (const [text, column, note] of [
      ["zz-atom" + NL, 3, "No form at the cursor: put the cursor in a list"],
      ["a (b)" + NL, 0, "No form at the cursor: put the cursor in a list"],
      ["(progn (push 1 lst)" + NL, 2, "The list at the cursor does not close"],
      ['"a' + NL, 1, "Unterminated string literal starting at line 1, column 1"],
    ] as [string, number, string][]) {
      inLive(s, text, 0, column);
      await expand(s);
      expect([text, status(s.ed), s.ev("(buffer-current)"), (s.ev("(buffer-list)") as string[]).includes(MACROEXPAND)]).toEqual([text, note, s.live, false]);
    }
  });

  test("C-7 a macro that fails: the error of the door, said as eval-defun says one; nothing is written", async () => {
    const s = await session();
    executeTlisp(s.ed, '(defmacro zz-bad-839 (x) (error "boom-839"))');
    inLive(s, "(zz-bad-839 1)" + NL, 0, 4);
    await expand(s);
    expect([status(s.ed), s.ev("(buffer-current)"), (s.ev("(buffer-list)") as string[]).includes(MACROEXPAND)]).toEqual(['macroexpand-at-point: "boom-839"', s.live, false]);
  });

  test("C-7 a buffer whose major mode is not lisp, and *scratch* (lisp-interaction): the note, and nothing moves", async () => {
    const s = await session();
    s.ev(`(progn (major-mode-set "fundamental") (cursor-move 1 3))`);
    expect(s.ev("(major-mode-get)")).toBe("fundamental"); // the row proves its own setup
    const before = s.ev(STATE);
    await expand(s);
    expect([status(s.ed), s.ev(STATE)]).toEqual([NOT_LISP, before]);
    s.ev('(progn (buffer-switch "*scratch*") (cursor-move 2 0))');
    expect(s.ev("(major-mode-get)")).toBe("lisp-interaction");
    await expand(s);
    expect([status(s.ed), s.ev("(buffer-current)")]).toEqual([NOT_LISP, "*scratch*"]);
  });

  test("C-7 in the REPL, in the normal state: a call of a macro in the draft and in an entry of the transcript is expanded; on a line the REPL printed the note is said and the buffer stays; SPC e z goes back to the prompt and its draft", async () => {
    const s = await session();
    s.ev("(tlisp-repl)");
    await type(s.ed, "(push 1 zz)");
    await key(s.ed, "Escape");
    expect([s.ed.getState().mode, lastLine(s)]).toEqual(["normal", PROMPT + "(push 1 zz)"]); // the row proves its own setup
    await expand(s);
    expect([s.ev("(buffer-current)"), gensyms(expansion(s)), gensyms(status(s.ed))]).toEqual([MACROEXPAND, PUSH("zz"), PUSH_LINE.replace(/lst/g, "zz")]);
    await key(s.ed, " "); await key(s.ed, "e"); await key(s.ed, "z");
    expect([s.ev("(buffer-current)"), s.ed.getState().mode, lastLine(s)]).toEqual([REPL, "insert", PROMPT + "(push 1 zz)"]);
    await key(s.ed, "Enter");
    expect(s.ev("(buffer-text)")).toBe(PROMPT + "(push 1 zz)\nError: Undefined symbol: zz\n" + PROMPT); // the row proves its own setup
    await key(s.ed, "Escape");
    s.ev("(cursor-move 1 3)");
    await expand(s);
    expect([s.ev("(buffer-current)"), status(s.ed)]).toEqual([REPL, PRINTED]);
    s.ev("(cursor-move 0 4)");
    await expand(s);
    expect([s.ev("(buffer-current)"), gensyms(expansion(s))]).toEqual([MACROEXPAND, PUSH("zz")]);
  });

  test("C-8 the keys: M-. in the normal state of lisp and of lisp-interaction and in the insert state of tlisp-repl-mode; SPC l m in the normal state; the keys under SPC l are four", async () => {
    const s = await session();
    // the key table holds the editor state of a binding, not the major mode it is bound in: that is read by the keys of the rows before
    const bound = (s.ev("(key-bindings)") as (string | undefined)[][])
      .filter(([name]) => name === "M-." || (name?.startsWith("SPC l ") ?? false))
      .map((row) => JSON.stringify(row.slice(0, 3)))
      .sort();
    // #839 p3 item 7 adds SPC l f (load-file): the fourth key under SPC l
    expect(bound).toEqual([
      ["SPC l f", "(load-file)", "normal"],
      ["SPC l l", "(tlisp-repl-eval-at-point)", "normal"], ["SPC l r", "(reload-module-of-file)", "normal"], ["SPC l m", "(macroexpand-at-point)", "normal"],
      ["M-.", "(find-definition)", "normal"], ["M-.", "(find-definition)", "normal"], ["M-.", "(find-definition)", "insert"],
    ].map((row) => JSON.stringify(row)).sort());
  });

  test("C-8 what stays bound to nothing: M-. in the insert state of a buffer of lisp, M-. in the normal state of the REPL, M-. in a buffer of another major mode, M-,, SPC l d; C-. is no name the key handler knows", async () => {
    const s = await session();
    expect([s.ev('(key-binding "M-." "insert")'), s.ev('(key-binding "M-," "normal")'), s.ev('(key-binding "SPC l d" "normal")'), s.ev('(key-press-name-p "C-.")'), s.ev('(key-press-name-p "M-.")')]).toEqual([null, null, null, false, true]);
    s.ev('(progn (major-mode-set "fundamental") (editor-set-mode "normal") (cursor-move 0 0))');
    expect([s.ev('(key-binding "M-." "normal")'), s.ev('(key-binding "M-." "insert")')]).toEqual([null, null]);
    // in the REPL: the insert state alone
    s.ev(`(progn (tlisp-repl) (editor-set-mode "normal"))`); // the buffer of the REPL is made, and the cursor stands on its prompt
    expect([s.ev('(key-binding "M-." "normal")'), (s.ev('(key-binding "M-." "insert")') as string[])[0]]).toEqual([null, "(find-definition)"]);
  });

  test("C-8 in *scratch* (lisp-interaction) the key runs: a name that is defined nowhere, and the note", async () => {
    const s = await session();
    s.ev('(progn (buffer-switch "*scratch*") (buffer-set-read-only nil) (cursor-move (- (buffer-line-count) 1) 0) (buffer-insert "(zz-undefined-839)") (editor-set-mode "normal") (cursor-move (- (buffer-line-count) 1) 3))');
    expect([s.ev("(major-mode-get)"), line(s, Number(s.ev("(- (buffer-line-count) 1)")))]).toEqual(["lisp-interaction", "(zz-undefined-839)"]); // the row proves its own setup
    await key(s.ed, "M-.");
    expect([status(s.ed), s.ev("(buffer-current)")]).toEqual([NOT_FOUND("zz-undefined-839", modules(s)), "*scratch*"]);
  });

  test("C-8 the three commands are commands M-x lists, with the keys of the first and of the third on their pages; the module of the piece is loaded at the start of the editor", async () => {
    const s = await session();
    const details = (s.ev("(callable-command-details)") as { name: string }[]).filter((one) => ["find-definition", "find-definition-other-window", "macroexpand-at-point"].includes(one.name));
    expect(details.length).toBe(3);
    expect(s.ev('(module-loaded? "editor/commands/find-definition")')).toBe(true);
  });
});

describe("#839 piece 3, item 6 — the manual", () => {

  test("C-10 the manual of the editor says M-. among the meta keys and SPC l m under the keys SPC l, with the names of the commands", () => {
    const text = readFileSync(TMAX, "utf8");
    const meta = text.slice(text.indexOf("@subsection The Meta Keys"), text.indexOf("@subsection The Space Bar and the Leader SPC"));
    expect(meta).toContain("@item M-."); // the table of the meta keys writes a key as the first word of its item
    expect(meta).toContain("@code{find-definition}");
    const l = text.slice(text.indexOf("@subsubsection The Keys SPC l and SPC r"), text.indexOf("@subsection The Section Keys"));
    expect([l.includes("@item @kbd{SPC l m}"), l.includes("@code{macroexpand-at-point}")]).toEqual([true, true]);
  });

  test("C-10 the reference describes the two primitives and the three commands, each with a line that calls it with its signature whole; the manual of the editor names the three commands and the .info names each once", () => {
    const text = readFileSync(TLISP, "utf8");
    const info = readFileSync(join(REPO, "docs/tmax/tlisp.info"), "utf8");
    const manual = readFileSync(TMAX, "utf8");
    for (const entry of ["@deffn Function definition-location name", "@deffn Function list-around-position text line column", "@deffn Command find-definition", "@deffn Command find-definition-other-window", "@deffn Command macroexpand-at-point"]) {
      expect([entry, text.includes(entry)]).toEqual([entry, true]);
    }
    for (const command of ["find-definition", "find-definition-other-window", "macroexpand-at-point"]) {
      expect([command, manual.includes(`@code{${command}}`)]).toEqual([command, true]);
      expect([command, info.includes(` -- Command: ${command}`)]).toEqual([command, true]);
    }
  });

});

