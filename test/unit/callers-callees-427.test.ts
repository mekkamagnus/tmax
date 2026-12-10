/**
 * @file callers-callees-427.test.ts
 * @description #427 / SPEC-427 (RFC-052, phase 4): callers and callees. The page of a function says
 * what it calls and what calls it, from a scan of the forms of the loaded modules; each name a
 * line; a name in brackets when Enter on it opens the page of that function. The list of the
 * modules that mention the name leaves the page of a function (decision 3). A function that only
 * one loaded module defines is described by the help and is in brackets (decision 8).
 *
 * Three levels, each with its own proof:
 * 1. THE SCAN (`scanCalls`, C-1): pure, on forms parsed here. Every rule has the form that shows
 *    it and the form that shows its edge.
 * 2. THE PRIMITIVES AND THE PAGE (C-2 to C-8): in an editor with the real core modules and probe
 *    modules loaded from a private root by the real loader.
 * The real path (the terminal client in a pseudo-terminal) is `callers-callees-427-real.test.ts`.
 *
 * The expected names are written in each test by hand, never read through the code under test.
 */

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Editor } from "../../src/editor/editor.ts";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { TLispParser } from "../../src/tlisp/parser.ts";
import { scanCalls } from "../../src/tlisp/call-scan.ts";

const REPO = join(import.meta.dir, "../..");
const D = "editor/commands/describe";
const CALLS = "— Calls —";
const CALLED_BY = "— Called by —";
const TYPESCRIPT = "It is a function of TypeScript: it has no body in T-Lisp.";

/** A T-Lisp form evaluated as a program evaluates it: in the global scope. Its answer as a plain value
 *  (a list of lists of strings becomes an array of arrays of strings), or `ERROR …` when it fails. */
const evalRaw = (ed: Editor, form: string): unknown => {
  const r = ed.getInterpreter().execute(form) as { _tag: "Left" | "Right"; left?: { variant: string; message: string }; right?: { type: string; value?: unknown } };
  if (r._tag === "Left") return `ERROR ${r.left?.variant}: ${r.left?.message}`;
  const plain = (v: unknown): unknown => {
    if (v === null || v === undefined || typeof v !== "object") return v;
    const x = v as { type?: string; value?: unknown };
    if (x.type === "list" && Array.isArray(x.value)) return x.value.map(plain);
    if (x.type === "hashmap" && x.value instanceof Map) return Object.fromEntries([...x.value.entries()].map(([k, v]) => [k, plain(v)]));
    if (x.type === "nil") return null;
    if ("value" in x) return x.value;
    return v;
  };
  return plain(r.right);
};
/** The text of the *Help* buffer as a list of lines. It switches to the buffer only when another one is shown:
 *  `buffer-switch` to the buffer that is already shown puts the cursor at the top, and the cursor is what Tab and
 *  Enter read (the tests press them between two readings of the page). */
const helpLines = (ed: Editor): string[] => String(executeTlisp(ed, '(if (string= (buffer-current) "*Help*") (buffer-text) (progn (buffer-switch "*Help*") (buffer-text)))').value).split("\n");
/** The lines of the section TITLE of the *Help* buffer, under its title and its count: from the title to the next
 *  title of a section or the end of the page. null when the page has no such section. */
const sectionLines = (ed: Editor, title: string): string[] | null => {
  const lines = helpLines(ed);
  const at = lines.indexOf(title);
  if (at < 0) return null;
  const end = lines.findIndex((line, i) => i > at && (line.startsWith("— ") || line.startsWith("Name: ")));
  return lines.slice(at + 1, end < 0 ? undefined : end).filter((line, i, all) => !(i === all.length - 1 && line === ""));
};
/** The state of the editor a call must not change: the buffer, the mode, the cursor, the buffers, the text and the faces. */
const state = (ed: Editor): Record<string, unknown> => ({
  buffer: evalRaw(ed, "(buffer-current)"),
  mode: evalRaw(ed, "(editor-mode)"),
  cursor: evalRaw(ed, "(list (cursor-line) (cursor-column))"),
  buffers: evalRaw(ed, "(buffer-list)"),
  text: evalRaw(ed, "(buffer-text)"),
  faces: evalRaw(ed, "(buffer-faces)"),
});

// ── C-1: the scan ─────────────────────────────────────────────────────────

/** The functions of one source, as the scan answers them, from the parser of the interpreter. */
const scan = (source: string) => scanCalls((new TLispParser().parseProgram(source, "probe") as { right: { value: unknown }[] }).right.map((form) => form.value as never));
/** The calls of the one function of a source. */
const callsOf = (defun: string): string[] => {
  const found = scan(defun);
  expect(found.length).toBe(1);
  return found[0]!.calls;
};

describe("SPEC-427 C-1: the scan of the forms", () => {
  test("C-1 a call is a list whose head is a symbol that is not a special form: in the order of the first appearance, a name once", () => {
    expect(callsOf("(defun f (x) (when (b x) (a (c) (b 2))) (a) (if (d) (e)))")).toEqual(["b", "a", "c", "d", "e"]);
  });

  test("C-1 a parameter of the function is not a call; the special forms are not calls; a list whose head is not a symbol has every cell walked", () => {
    expect(callsOf("(defun f (map when &optional rest) (map when rest) (if (list 1) (progn (values))))")).toEqual(["list", "values"]);
    // the first pair of a let is a list whose head is a list: it was a cell to walk, not a head to skip
    expect(callsOf("(defun f (x) (let ((a (first)) (b (second))) (third a b)))")).toEqual(["first", "second", "third"]);
    // a lambda called in the head of a list is that first cell: its body is walked
    expect(callsOf("(defun f (x) ((lambda (y) (inner y)) (outer x)))")).toEqual(["inner", "outer"]);
  });

  test("C-1 a parameter written in a list is a parameter at every level: none of its names is a call", () => {
    expect(callsOf("(defun f ((a b) c) (a) (b) (c) (real))")).toEqual(["real"]);
    expect(callsOf("(defun f (x &optional (y 1) &rest rest) (y) (rest) (real))")).toEqual(["real"]);
  });

  test("C-1 the first argument of a funcall when it is a string is a call; funcall itself is one too", () => {
    expect(callsOf('(defun f (x) (funcall "by-name" x) (funcall x 1))')).toEqual(["funcall", "by-name"]);
  });

  test("C-1 the scan keeps the two ways a name is called: the head of a list, and a string given to funcall; a name once in each", () => {
    const f = scan('(defun f (x) (a (b)) (funcall "c" x) (funcall "a" (d)) (a))')[0]!;
    expect(f.calls).toEqual(["a", "b", "funcall", "c", "d"]);
    expect(f.heads).toEqual(["a", "b", "funcall", "d"]);
    expect(f.strings).toEqual(["c", "a"]);
    expect(scan("(defun g (x) (x))")[0]!.strings).toEqual([]);
  });

  test("C-1 the docstring and the (interactive) that begin the body are not walked; an (interactive) elsewhere is a call", () => {
    expect(callsOf('(defun f (x) "A docstring that names (not-a-call) in it." (interactive "p") (real))')).toEqual(["real"]);
    expect(callsOf('(defun f (x) "The body is this string. (not-a-call)")')).toEqual([]);
    expect(callsOf("(defun f (x) (first) (interactive))")).toEqual(["first", "interactive"]);
  });

  test("C-1 the pairs of let, let* and async-let are not calls; their values and the body are walked", () => {
    expect(callsOf("(defun f (x) (let ((name (value)) (plain 1)) (async-let ((other (value-2))) (let* ((last (value-3))) (body name plain other last)))))")).toEqual(["value", "value-2", "value-3", "body"]);
  });

  test("C-1 the variable of a dolist is not a call; its list and its body are", () => {
    expect(callsOf("(defun f (x) (dolist (item (items)) (use item)))")).toEqual(["items", "use"]);
  });

  test("C-1 in a cond, a symbol in the place of the test is a value, and a list there is a call", () => {
    // `ready` is a variable of the body, as a test of a clause often is
    expect(callsOf("(defun f (flag) (let ((ready t)) (cond (flag (first)) (ready (first-too)) ((test-p) (second)) (t (third)) (nil (fourth)))))")).toEqual(["first", "first-too", "test-p", "second", "third", "fourth"]);
  });

  test("C-1 in a condition-case, the condition and its variables are not calls; the body and the handlers are", () => {
    expect(callsOf("(defun f (x) (condition-case err (risky x) (error (e) (handle e)) (other (e-2) (handle-2))))")).toEqual(["risky", "handle", "handle-2"]);
  });

  test("C-1 the parameters of a lambda in the body are not calls either; a lambda with a docstring", () => {
    expect(callsOf('(defun f (xs) (mapcar (lambda (item) "Maps." (render item)) xs) (funcall (lambda (fn) (fn 1)) g))')).toEqual(["mapcar", "render", "funcall"]);
  });

  test("C-1 the parameters of a lambda are not calls inside it, and only there: outside, a call of the same name is a call", () => {
    // the parameter of the lambda does not hide the function after the lambda
    expect(callsOf('(defun f () ((lambda (length) length) 0) (length "x"))')).toEqual(["length"]);
    // inside the lambda the parameter is not a call; outside it is
    expect(callsOf("(defun f () ((lambda (first) (first 1)) 2) (first 3))")).toEqual(["first"]);
    // a parameter of the function stays one after a lambda, and a parameter of a lambda nested in another
    expect(callsOf("(defun f (outer) ((lambda (a) ((lambda (b) (a b outer)) 1) (a)) 2) (outer a b) (last))")).toEqual(["last"]);
    // two lambdas one after the other: the parameter of the first is not one in the second
    expect(callsOf("(defun f () ((lambda (x) nil) 1) ((lambda (y) (x y)) 2) (x))")).toEqual(["x"]);
  });

  test("C-1 what a quote or a quasiquote holds is data: no list in it is a call", () => {
    expect(callsOf("(defun f (x) '(a (b c)) `(d ,(e x) (f)) (real))")).toEqual(["real"]);
  });

  test("C-1 what require-module holds is a module and its names, not calls", () => {
    expect(callsOf('(defun f (x) (require-module "some/module" :import (a b)) (real))')).toEqual(["real"]);
  });

  test("C-1 a function defined inside a body is a function of its own: its calls are not the calls of the one around it", () => {
    expect(scan("(defmodule m (defun outer (x) (before) (defun inner (y) (inside y)) (after)))")).toEqual([
      { name: "inner",  module: "m", calls: ["inside"], heads: ["inside"], strings: [] },
      { name: "outer",  module: "m", calls: ["before", "after"], heads: ["before", "after"], strings: [] },
    ]);
  });

  test("C-1 the body of a macro written inside a function is not walked", () => {
    expect(callsOf("(defun f (x) (before) (defmacro m (a) `(hidden ,a)) (after))")).toEqual(["before", "after"]);
  });

  test("C-1 the module of a function is the name of its defmodule form; outside one it has none; a defun is found at any depth outside quotes and macros", () => {
    expect(scan("(defmodule m (export a) (require-module \"other\") (defun a (x) (one)) (when t (defun b () (two))) '(defun quoted () (three)))\n(defun global-427 () (four))\n")).toEqual([
      { name: "a",  module: "m", calls: ["one"], heads: ["one"], strings: [] },
      { name: "b",  module: "m", calls: ["two"], heads: ["two"], strings: [] },
      { name: "global-427", calls: ["four"], heads: ["four"], strings: [] },
    ]);
  });

  test("C-1 a defun whose name is not a symbol is no function; a defmacro at the top level is not walked: no function of its body is found", () => {
    // the body of a macro holds a form that makes a definition when the macro expands: it is no function today
    expect(scan('(defun "no" (x) (one)) (defmacro m (a) (defun made-by-macro () (one)) (one-too)) (defun yes () (two))')).toEqual([{ name: "yes", calls: ["two"], heads: ["two"], strings: [] }]);
  });

  test("C-1 a defun inside a body whose name is no symbol defines nothing: at any depth, and nothing of it is read", () => {
    // the body of the one around it is still walked for its own calls; the invalid one is not a function and is not walked
    expect(scan("(defun outer () (before) (defun \"no\" () (inside)) (after))")).toEqual([{ name: "outer", calls: ["before", "after"], heads: ["before", "after"], strings: [] }]);
    expect(scan("(defun outer () (defun) (defun 7 () (x)) (after))")).toEqual([{ name: "outer", calls: ["after"], heads: ["after"], strings: [] }]);
    expect(scan("(defun a () (defun b () (defun \"no\" () (inside))))")).toEqual([{ name: "b", calls: [], heads: [], strings: [] }, { name: "a", calls: [], heads: [], strings: [] }]);
    // what is written inside a defun whose name is no symbol is not searched for definitions either
    expect(scan('(defun "no" () (defun inside-invalid () (x))) (defun yes () (two))')).toEqual([{ name: "yes", calls: ["two"], heads: ["two"], strings: [] }]);
  });

  test("C-1 a function that calls itself lists itself", () => {
    expect(callsOf("(defun loop-427 (n) (if (> n 0) (loop-427 (- n 1)) n))")).toEqual([">", "loop-427", "-"]);
  });
});

// ── the editor: the primitives and the page ───────────────────────────────

/** The probe modules of the tests, as files of a private root the real loader reads (TLISP_PATH). */
const PROBES: Record<string, string> = {
  "p427-a": `
(defmodule p427-a
  (export p427-entry)
  (defun p427-only-in-a (x) "Private in a." (+ x 1))
  (defun p427-shared () "Private in a, where b exports the same name." (p427-only-in-a 1))
  (defun p427-twice () "Private in a and in c; no module exports it." nil)
  (defun p427-table (name) nil)
  (defun p427-leaf (item) item)
  (defun p427-test-p (name) nil)
  (defun p427-branch-a () nil)
  (defun p427-branch-b () nil)
  (defun p427-risky (name) name)
  (defun p427-by-name (name) name)
  (defun p427-last () nil)
  (defun p427-entry (name)
    "The function every probe reads."
    (interactive)
    (let* ((row (p427-table name)) (n (length row)))
      (dolist (cell row)
        (when (p427-only-in-a n)
          (p427-shared)))
      (p427-twice))
    (mapcar (lambda (item) (p427-leaf item)) (list 1 2))
    (cond ((p427-test-p name) (p427-branch-a)) (t (p427-branch-b)))
    (condition-case err (p427-risky name) (error (e) (message e)))
    '(p427-quoted (p427-not-a-call))
    (funcall "p427-by-name" name)
    (p427-last)))`,
  "p427-b": `
(defmodule p427-b
  (export p427-shared p427-caller-in-b p427-recursive)
  (defun p427-shared () "Exported by b." nil)
  ;; two calls of one function: one caller; the call by the qualified name reaches the same function
  (defun p427-caller-in-b (name) (p427-entry name) (concat (p427-entry name) (p427-shared)))
  (defun p427-recursive (n) (if (> n 0) (p427-recursive (- n 1)) (p427-recursive 0))))`,
  "p427-c": `
(defmodule p427-c
  (export p427-caller-in-c)
  (defun p427-twice () "Private in a and in c." (length "x"))
  (defun p427-caller-in-c ()
    (p427-a/p427-entry "x")
    (p427-twice)
    (p427-does-not-exist)))`,
  "p427-broken": `
(defmodule p427-broken
  (export p427-from-broken)
  (defun p427-from-broken () (p427-entry "from a module that failed"))
  (p427-never-defined (so the module fails to load)))`,
  // a file whose form declares another name than the one it is asked for: the loader keeps the declared module
  "p427-alias": `
(defmodule p427-declared
  (export p427-aliased)
  (defun p427-shared () "Private in the declared module." nil)
  (defun p427-aliased (x) "Asks for the entry, and for a name of its own module." (p427-shared) (p427-entry x)))`,
  // a name defined more than once in a module, and a function whose name is bound to a number afterwards
  "p427-redefined": `
(defmodule p427-redefined
  (export p427-old-and-new p427-twice-caller p427-unbound-then)
  (defun p427-old-and-new () "The first body: it calls the entry." (p427-entry "by the first body"))
  (defun p427-twice-caller () (p427-entry "first") (p427-entry "second"))
  (defun p427-old-and-new () "Written again: it calls nothing now." nil)
  (defun p427-unbound-then () (p427-entry "x"))
  (defvar p427-unbound-then 1 "A number where a function was."))`,
  // a variable of a module and a call of it, inside the module and from another module
  "p427-vars": `
(defmodule p427-vars
  (export p427-blocked p427-calls-blocked)
  (defvar p427-blocked 1 "A variable, not a function.")
  ;; in private: a number under a name that another module exports as a function
  (defvar p427-entry 1 "A number where another module has a function.")
  (defun p427-calls-blocked () (p427-blocked) (p427-entry) (p427-shared)))`,
  "p427-vars-b": `
(defmodule p427-vars-b
  (export p427-calls-from-outside)
  (defun p427-calls-from-outside () (p427-blocked)))`,
  // the same name called as a head and by a string; and names bound to numbers where functions are: a function of
  // the module, a function of TypeScript, a variable a selective import brings in
  "p427-calls": `
(defmodule p427-calls
  (defvar p427-entry 1 "A number where another module has a function.")
  (export p427-calls-by-string p427-calls-both p427-calls-both-functions p427-calls-global-alias)
  (defun p427-calls-by-string () (funcall "p427-entry" "x"))
  (defun p427-calls-both () (p427-entry) (funcall "p427-entry" "x"))
  ;; a function of this module under a name that p427-b exports
  (defun p427-recursive () "Its own." nil)
  (defun p427-calls-both-functions () (p427-recursive) (funcall "p427-recursive" 1))
  (defun p427-calls-global-alias () (funcall "g/p427-entry" "x")))`,
  "p427-shadow": `
(defmodule p427-shadow
  (require-module "p427-vars" :import (p427-blocked))
  (defvar concat 1 "A number where there is a function of TypeScript.")
  (defvar p427-own-fn nil "A function of this module, in the next form.")
  (export p427-calls-shadowed)
  (defun p427-own-fn (x) x)
  (defun p427-calls-shadowed () (concat "x") (string-append "a") (p427-blocked) (p427-own-fn 1)))`,
  // the name of a builtin, called from a module and from the global scope in the file of that module: the
  // module environment is a child of the environment of the builtins, not of the global one
  "p427-gs": `
(defmodule p427-gs
  (export p427-calls-builtin p427-exported-once)
  (defun p427-calls-builtin () (concat "a" "b"))
  (defun p427-exported-once () "Exported by one module, imported by none." nil))

(defun p427-global-calls-concat () "At the global scope, in the file of a module." (concat "a" "b"))`,
  // a bare name that no environment of the function binds, which one module exports: the last step of the
  // lookup of a symbol
  "p427-uniq": `
(defmodule p427-uniq
  (export p427-calls-unique)
  (defun p427-calls-unique () (p427-exported-once)))`,
  // a public name whose module name is also an alias in the global environment (the alias leads to a module
  // that exports the name bound to nil, and to one that exports it and binds nothing); and an import of a
  // name its module declares and does not bind: read as funcall and the evaluator read them
  "p427-pub": `
(defmodule p427-pub
  (export p427-pub-fn)
  (defun p427-pub-fn () "The public function." nil))`,
  "p427-pub2": `
(defmodule p427-pub2
  (export p427-pub2-fn)
  (defun p427-pub2-fn () "The second public function." nil))`,
  "p427-nilx": `
(defmodule p427-nilx
  (export p427-pub-fn)
  (defvar p427-pub-fn nil "Bound to nil under the name of a public function."))`,
  "p427-absx": `
(defmodule p427-absx
  (export p427-pub2-fn))`,
  "p427-abs": `
(defmodule p427-abs
  (export p427-abs-fn))`,
  "p427-imp-unbound": `
(defmodule p427-imp-unbound
  (require-module "p427-abs" :import (p427-abs-fn))
  (export p427-imp-unbound-caller p427-imp-unbound-calls-callbacks p427-imp-unbound-what)
  (defun p427-abs-fn () "Of the module that imports the name, after the import." nil)
  (defun p427-imp-unbound-caller () (p427-abs-fn))
  (defun p427-imp-unbound-what () p427-abs-fn)
  (defun p427-imp-unbound-calls-callbacks ()
    (funcall "p427-pub/p427-pub-fn")
    (funcall "p427-pub2/p427-pub2-fn")))`,
  // calls read as the evaluator reads their symbol: aliases, names brought in by an import, and names that
  // only the help can describe (a function another module defines in private), which a call does not reach
  "p427-imp-d": `
(defmodule p427-imp-d
  (export p427-amb p427-imp-d-caller)
  (defun p427-amb () "Of d." nil)
  (defun p427-imp-d-caller ()
    (p427-leaf)
    (p427-a/p427-only-in-a)
    (p427-a/p427-does-not-exist)
    (no-such-module/f)
    (a/p427-entry "x")))`,
  "p427-imp-c": `
(defmodule p427-imp-c
  (require-module "p427-a" :as a)
  (require-module "p427-imp-d" :import (p427-amb))
  (export p427-imp-c-caller)
  (defun p427-imp-c-caller ()
    (a/p427-entry "x")
    (p427-amb)
    (a/no-such)
    (a/p427-only-in-a)))`,
  "p427-imp-e": `
(defmodule p427-imp-e
  (export p427-amb p427-imp-e-caller)
  (defun p427-amb () "Of e." nil)
  (defun p427-imp-e-caller () (p427-amb)))`,
  "p427-imp-f": `
(defmodule p427-imp-f
  (export p427-imp-f-caller)
  (defun p427-imp-f-caller () (p427-amb)))`,
  "p427-imp-g": `
(defmodule p427-imp-g
  (require-module "p427-imp-d" :import (p427-amb))
  (export p427-imp-g-caller)
  (defun p427-amb () "Its own." nil)
  (defun p427-imp-g-caller () (p427-amb)))`,
  // a function defined at the global scope in the file of one module, then again in the file of another
  "p427-g1": `
(defmodule p427-g1
  (defvar p427-g1-here 1 "A variable, so the module has a body."))
(defun p427-global-twice () "The first file." (p427-entry "first"))`,
  "p427-g2": `
(defmodule p427-g2
  (defvar p427-g2-here 1 "A variable, so the module has a body."))
(defun p427-global-twice () "The second file." (length "x"))`,
  // a function defined at the global scope, after the last parenthesis of the module of its file
  "p427-d": `
(defmodule p427-d
  (defun p427-shared () "Private in d." nil))
(defun p427-global-in-file () "Defined at the global scope, in the file of a module." (p427-shared))`,
};
/** What `help-callees` and `help-callers` answer, a name: (name module described). */
type Triple = [string, string | null | undefined, boolean];
/** The names `p427-entry` calls, in their order, each with the module of the function the call reaches, and whether
 *  each call reaches the function the help describes by that name. */
const CALLS_OF_ENTRY: Triple[] = [
  ["p427-table", "p427-a", true], ["length", null, true], ["p427-only-in-a", "p427-a", true], ["p427-shared", "p427-a", false], ["p427-twice", "p427-a", false],
  ["mapcar", null, true], ["p427-leaf", "p427-a", true], ["list", null, true],
  ["p427-test-p", "p427-a", true], ["p427-branch-a", "p427-a", true], ["p427-branch-b", "p427-a", true],
  ["p427-risky", "p427-a", true], ["message", null, true],
  ["funcall", null, true], ["p427-by-name", null, false], ["p427-last", "p427-a", true],
];
/** The lines of the page of `p427-entry` under the title Calls: the count, then one name a line. */
const CALLS_LINES_OF_ENTRY = [
  "16 names",
  "[p427-table]", "[length]", "[p427-only-in-a]", "p427-shared", "p427-twice",
  "[mapcar]", "[p427-leaf]", "[list]",
  "[p427-test-p]", "[p427-branch-a]", "[p427-branch-b]",
  "[p427-risky]", "[message]",
  // a string given to funcall is read from the global environment: the private function is not reached
  "[funcall]", "p427-by-name", "[p427-last]",
];

let root: string | undefined;
let previousPath: string | undefined;
const PATHS = ["p427-a", "p427-b", "p427-c"];
/** One file of the root, loaded by the loader as a person's `require-module` loads it. */
const load = (ed: Editor, name: string): void => {
  const result = ed.getInterpreter().execute(`(require-module "${name}")`) as { _tag: "Left" | "Right"; left?: { message?: string } };
  expect({ name, loaded: result._tag === "Right", error: result.left?.message ?? null }).toEqual({ name, loaded: true, error: null });
};

/** An editor with the real core bindings and the three probe modules loaded by the loader, on a small buffer. */
const open = async (): Promise<EditorFixture> => {
  root ??= mkdtempSync(join(tmpdir(), "i427-root-"));
  for (const [name, source] of Object.entries(PROBES)) writeFileSync(join(root, `${name}.tlisp`), source);
  previousPath ??= process.env.TLISP_PATH;
  process.env.TLISP_PATH = root;
  const fixture = await createEditorFixture({ initialContent: "one\ntwo\nthree\n", bufferName: "a.txt" });
  for (const name of PATHS) executeTlisp(fixture.editor, `(require-module "${name}")`);
  // the module that fails to load fails as on main: its error is the answer of the call that loaded it
  const broken = fixture.editor.getInterpreter().execute('(require-module "p427-broken")') as { _tag: string };
  expect(broken._tag).toBe("Left");
  return fixture;
};
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = undefined;
  if (previousPath !== undefined) process.env.TLISP_PATH = previousPath;
  else delete process.env.TLISP_PATH;
  previousPath = undefined;
});

describe("SPEC-427 C-2: help-callees", () => {
  test("C-2 the names a function calls, in the order of the first appearance, each with the module of the function the call reaches", async () => {
    const fixture = await open();
    try {
      expect(evalRaw(fixture.editor, '(help-callees "p427-a/p427-entry")')).toEqual(CALLS_OF_ENTRY);
      expect(evalRaw(fixture.editor, '(help-callees "p427-entry")')).toEqual(CALLS_OF_ENTRY);
      // the witnesses of the module of a pair: each private name is defined by p427-a alone
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "p427-leaf") "module")')).toBe("p427-a");
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "length") "module")')).toBeNull();
    } finally { fixture.dispose(); }
  });

  test("C-2 the module of a pair is the function the call reaches from where it is written: a name private to the module of the caller is that one, though another module exports it", async () => {
    const fixture = await open();
    try {
      // inside p427-b, (p427-shared) is the export of p427-b
      expect((evalRaw(fixture.editor, '(help-callees "p427-caller-in-b")') as Triple[]).filter((pair) => pair[0] === "p427-shared")).toEqual([["p427-shared", "p427-b", true]]);
      // inside p427-a it is the private function of p427-a, not that export
      const inA = evalRaw(fixture.editor, '(help-callees "p427-entry")') as Triple[];
      expect(inA.filter((pair) => pair[0] === "p427-shared")).toEqual([["p427-shared", "p427-a", false]]);
      expect(evalRaw(fixture.editor, '(help-callees "p427-only-in-a")')).toEqual([["+", null, true]]);
    } finally { fixture.dispose(); }
  });

  test("C-2 a name that reaches no function has no module; a name written with its module is answered as it was written", async () => {
    const fixture = await open();
    try {
      const calls = evalRaw(fixture.editor, '(help-callees "p427-caller-in-c")') as Triple[];
      expect(calls).toEqual([["p427-a/p427-entry", "p427-a", true], ["p427-twice", "p427-c", false], ["p427-does-not-exist", null, false]]);
      // the witnesses: the first is the export of p427-a by its public name; the second is defined in private by
      // two modules, so the help names no function by that name; the third is no function at all
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "p427-a/p427-entry") "module")')).toBe("p427-a");
      expect(evalRaw(fixture.editor, '(describe-function-data "p427-twice")')).toBeNull();
      expect(evalRaw(fixture.editor, '(describe-function-data "p427-does-not-exist")')).toBeNull();
      // the same name, called inside p427-a, is the private function of p427-a
      expect((CALLS_OF_ENTRY as Triple[]).find((pair) => pair[0] === "p427-twice")).toEqual(["p427-twice", "p427-a", false]);
    } finally { fixture.dispose(); }
  });

  test("C-2 a function of TypeScript has no body in T-Lisp: an empty list", async () => {
    const fixture = await open();
    try {
      expect(evalRaw(fixture.editor, '(help-callees "concat")')).toEqual([]);
      expect(evalRaw(fixture.editor, '(listp (help-callees "concat"))')).toBe(true);
    } finally { fixture.dispose(); }
  });

  test("C-2 nil for a name the help cannot describe, and for a function of T-Lisp that no loaded module defines", async () => {
    const fixture = await open();
    try {
      expect(evalRaw(fixture.editor, '(help-callees "no-such-name-427")')).toBeNull();
      // defined at the global scope, as the init file of a user defines a function: in no revision the loader kept
      executeTlisp(fixture.editor, '(defun zz-427-global () (concat "a" "b"))');
      const data = evalRaw(fixture.editor, '(describe-function-data "zz-427-global")');
      expect((data as { name: string }).name).toBe("zz-427-global"); // the witness: the help describes it
      expect(evalRaw(fixture.editor, '(help-callees "zz-427-global")')).toBeNull();
      // a function of a module that failed to load is not described
      expect(fixture.editor.getInterpreter().moduleRegistry.resolve("p427-broken")?.state).toBe("failed"); // the witness
      expect(evalRaw(fixture.editor, '(help-callees "p427-from-broken")')).toBeNull();
    } finally { fixture.dispose(); }
  });

  test("C-2 the last definition of a name in a module is the one that runs", async () => {
    const fixture = await open();
    try {
      writeFileSync(join(root!, "p427-again.tlisp"), "(defmodule p427-again (export p427-twice-defined) (defun p427-twice-defined () (first-body)) (defun p427-twice-defined () \"Written again.\" (second-body)))");
      executeTlisp(fixture.editor, '(require-module "p427-again")');
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "p427-twice-defined") "docstring")')).toBe("Written again."); // the witness
      expect(evalRaw(fixture.editor, '(help-callees "p427-twice-defined")')).toEqual([["second-body", null, false]]);
      // the scan answers the last definition only: the first body is nowhere
      load(fixture.editor, "p427-redefined");
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "p427-old-and-new") "docstring")')).toBe("Written again: it calls nothing now."); // the witness
      expect(evalRaw(fixture.editor, '(help-callees "p427-old-and-new")')).toEqual([]);
    } finally { fixture.dispose(); }
  });

  test("C-2 a file asked for under a name its form does not declare loads under the name it declares: its functions are described and read there", async () => {
    const fixture = await open();
    try {
      const result = fixture.editor.getInterpreter().execute('(require-module "p427-alias")') as { _tag: string; left?: { message: string } };
      expect({ asked: result._tag === "Right", error: result.left?.message }).toEqual({ asked: false, error: "Module 'p427-alias' did not finish loading" });
      // the witnesses: no record of the name asked for; the declared name is a loaded module with a revision
      const registry = fixture.editor.getInterpreter().moduleRegistry;
      expect([registry.resolve("p427-alias"), registry.resolve("p427-declared")?.state, !!registry.resolve("p427-declared")?.revision]).toEqual([undefined, "loaded", true]);
      // (p427-shared) inside the declared module is its private function, not the export of p427-b
      expect(evalRaw(fixture.editor, '(help-callees "p427-aliased")')).toEqual([["p427-shared", "p427-declared", false], ["p427-entry", "p427-a", true]]);
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "p427-declared/p427-shared") "module")')).toBe("p427-declared");
      // the function of that module is one caller of p427-entry: listed once
      expect(evalRaw(fixture.editor, '(help-callers "p427-entry")')).toEqual([["p427-caller-in-b", "p427-b", true], ["p427-caller-in-c", "p427-c", true], ["p427-aliased", "p427-declared", true]]);
    } finally { fixture.dispose(); }
  });

  test("C-2 a function defined at the global scope in the file of a module calls what the global scope reaches, not what that module defines in private", async () => {
    const fixture = await open();
    try {
      load(fixture.editor, "p427-d");
      const registry = fixture.editor.getInterpreter().moduleRegistry;
      // the witnesses: the function is bound in no module; p427-d defines the name in private, p427-b exports it
      expect(registry.listModules().some((record) => record.env.bindings.has("p427-global-in-file"))).toBe(false);
      expect(fixture.editor.getInterpreter().globalEnv.lookup("p427-global-in-file")?.type).toBe("function");
      expect(registry.resolve("p427-d")!.env.bindings.get("p427-shared")?.type).toBe("function");
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "p427-shared") "module")')).toBe("p427-b");
      expect(evalRaw(fixture.editor, '(help-callees "p427-global-in-file")')).toEqual([["p427-shared", "p427-b", true]]);
      // it is a caller like any function whose definition a loaded module holds
      expect((evalRaw(fixture.editor, '(help-callers "p427-shared")') as Triple[]).filter((pair) => pair[0] === "p427-global-in-file")).toEqual([["p427-global-in-file", null, true]]);
    } finally { fixture.dispose(); }
  });

  test("C-2 a name bound to anything but a function reaches no function: it has no module, inside its module and from another one", async () => {
    const fixture = await open();
    try {
      load(fixture.editor, "p427-vars");
      load(fixture.editor, "p427-vars-b");
      // the witnesses: p427-blocked is a number that the module exports; no module defines a function of that name
      expect(evalRaw(fixture.editor, '(describe-function-data "p427-blocked")')).toBeNull();
      expect(fixture.editor.getInterpreter().moduleRegistry.resolve("p427-vars")!.env.bindings.get("p427-blocked")?.type).toBe("number");
      expect(fixture.editor.getInterpreter().moduleRegistry.resolve("p427-a")!.exports.has("p427-entry")).toBe(true); // a function by that name is exported by p427-a
      // inside p427-vars the name p427-entry is bound to a number: it reaches no function, and the function of p427-a
      // is not taken in its place
      expect(evalRaw(fixture.editor, '(help-callees "p427-calls-blocked")')).toEqual([["p427-blocked", null, false], ["p427-entry", null, false], ["p427-shared", "p427-b", true]]);
      expect(evalRaw(fixture.editor, '(help-callees "p427-calls-from-outside")')).toEqual([["p427-blocked", null, false]]);
      executeTlisp(fixture.editor, `(${D}/describe-function "p427-calls-blocked")`);
      expect(sectionLines(fixture.editor, CALLS)).toEqual(["3 names", "p427-blocked", "p427-entry", "[p427-shared]"]);
    } finally { fixture.dispose(); }
  });

  test("C-2 a call is read as the evaluator reads its symbol: an alias, a name an import brought in; and nothing that only the help can describe", async () => {
    const fixture = await open();
    try {
      load(fixture.editor, "p427-imp-d");
      load(fixture.editor, "p427-imp-c");
      // the witnesses: the alias and the import are read at run; the names only the help describes do not run
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "p427-leaf") "module")')).toBe("p427-a"); // the help describes it
      expect(evalRaw(fixture.editor, '(help-callees "p427-imp-c-caller")')).toEqual([
        ["a/p427-entry", "p427-a", false], ["p427-amb", "p427-imp-d", true], ["a/no-such", null, false], ["a/p427-only-in-a", null, false],
      ]);
      // from a module that has no alias and no import: the bare name of a function another module defines in private,
      // a private name by module/name, a name no module exports, a module that is not loaded, an alias it does not have
      expect(evalRaw(fixture.editor, '(help-callees "p427-imp-d-caller")')).toEqual([
        ["p427-leaf", null, false], ["p427-a/p427-only-in-a", null, false], ["p427-a/p427-does-not-exist", null, false], ["no-such-module/f", null, false], ["a/p427-entry", null, false],
      ]);
      // the callers follow: the alias makes its caller; the names that reach nothing make none
      expect((evalRaw(fixture.editor, '(help-callers "p427-entry")') as Triple[]).filter((pair) => pair[0] === "p427-imp-c-caller")).toEqual([["p427-imp-c-caller", "p427-imp-c", true]]);
      expect((evalRaw(fixture.editor, '(help-callers "p427-a/p427-only-in-a")') as Triple[]).filter((pair) => pair[0].startsWith("p427-imp-"))).toEqual([]);
      expect(evalRaw(fixture.editor, '(help-callers "p427-imp-d/p427-amb")')).toEqual([["p427-imp-c-caller", "p427-imp-c", true]]);
      // on the page: a name that reaches nothing is plain
      executeTlisp(fixture.editor, `(${D}/describe-function "p427-imp-d-caller")`);
      expect(sectionLines(fixture.editor, CALLS)).toEqual(["5 names", "p427-leaf", "p427-a/p427-only-in-a", "p427-a/p427-does-not-exist", "no-such-module/f", "a/p427-entry"]);
    } finally { fixture.dispose(); }
  });

  test("C-2 a name two modules export is reached through its import or by its own module, and from outside by nothing; an import is read before the binding of the module", async () => {
    const fixture = await open();
    try {
      for (const name of ["p427-imp-d", "p427-imp-e", "p427-imp-f", "p427-imp-g"]) load(fixture.editor, name);
      // the witness: two modules export the name, so no command reaches it by its bare name
      expect(fixture.editor.getInterpreter().moduleRegistry.resolveUniqueExport("p427-amb")).toBe("ambiguous");
      expect(evalRaw(fixture.editor, '(help-callees "p427-imp-e-caller")')).toEqual([["p427-amb", "p427-imp-e", false]]);
      expect(evalRaw(fixture.editor, '(help-callees "p427-imp-f-caller")')).toEqual([["p427-amb", null, false]]);
      // the module has a function of that name of its own, and imported the name: the import is what runs
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "p427-imp-g/p427-amb") "docstring")')).toBe("Its own.");
      // the call reaches the import; the help describes the bare name as the function of the module itself
      expect(evalRaw(fixture.editor, '(help-callees "p427-imp-g-caller")')).toEqual([["p427-amb", "p427-imp-d", false]]);
      // and the function of d has for caller the one that imported it (p427-imp-c is not loaded in this editor)
      expect(evalRaw(fixture.editor, '(help-callers "p427-imp-d/p427-amb")')).toEqual([["p427-imp-g-caller", "p427-imp-g", true]]);
    } finally { fixture.dispose(); }
  });

  test("C-2 a function defined at the global scope in two files runs by the last file; one written again from another text is read no more", async () => {
    const fixture = await open();
    try {
      load(fixture.editor, "p427-g1");
      load(fixture.editor, "p427-g2");
      // the witness: the global binding is the function of the second file
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "p427-global-twice") "docstring")')).toBe("The second file.");
      expect(evalRaw(fixture.editor, '(help-callees "p427-global-twice")')).toEqual([["length", null, true]]);
      expect((evalRaw(fixture.editor, '(help-callers "p427-entry")') as Triple[]).filter((pair) => pair[0] === "p427-global-twice")).toEqual([]);
      expect((evalRaw(fixture.editor, '(help-callers "length")') as Triple[]).filter((pair) => pair[0] === "p427-global-twice")).toEqual([["p427-global-twice", null, true]]);
      // a function of a file, written again at the global scope: the body the file holds is not the one that runs
      load(fixture.editor, "p427-d");
      expect(evalRaw(fixture.editor, '(help-callees "p427-global-in-file")')).toEqual([["p427-shared", "p427-b", true]]);
      executeTlisp(fixture.editor, '(defun p427-global-in-file () "Written again, at the global scope." (message "again"))');
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "p427-global-in-file") "docstring")')).toBe("Written again, at the global scope."); // the witness
      expect(evalRaw(fixture.editor, '(help-callees "p427-global-in-file")')).toBeNull();
      expect((evalRaw(fixture.editor, '(help-callers "p427-shared")') as Triple[]).filter((pair) => pair[0] === "p427-global-in-file")).toEqual([]);
    } finally { fixture.dispose(); }
  });

  test("C-2 a string given to funcall is read as funcall reads it, from the global environment: not the private function of the module, but the one a module exports", async () => {
    const fixture = await open();
    try {
      load(fixture.editor, "p427-calls");
      // the witnesses: in p427-calls the name p427-entry is a number; p427-a exports a function of that name
      expect(fixture.editor.getInterpreter().moduleRegistry.resolve("p427-calls")!.env.bindings.get("p427-entry")?.type).toBe("number");
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "p427-entry") "module")')).toBe("p427-a");
      expect(evalRaw(fixture.editor, '(help-callees "p427-calls-by-string")')).toEqual([["funcall", null, true], ["p427-entry", "p427-a", true]]);
      // called both ways, the name reaches two things: no one module, and not the one function the help describes
      expect(evalRaw(fixture.editor, '(help-callees "p427-calls-both")')).toEqual([["p427-entry", null, false], ["funcall", null, true]]);
      // called both ways, each way reaching a function: two functions, so no one module and no described one
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "p427-recursive") "module")')).toBe("p427-b"); // the witness: the string reaches the export of p427-b
      expect(evalRaw(fixture.editor, '(help-callees "p427-calls-both-functions")')).toEqual([["p427-recursive", null, false], ["funcall", null, true]]);
      // an alias of the global environment, as funcall reads a callback: before it exists the call reaches nothing
      expect(evalRaw(fixture.editor, '(help-callees "p427-calls-global-alias")')).toEqual([["funcall", null, true], ["g/p427-entry", null, false]]);
      evalRaw(fixture.editor, '(require-module "p427-a" :as g)');
      expect(fixture.editor.getInterpreter().globalEnv.moduleImports?.get("g")?.moduleName).toBe("p427-a"); // the witness: the alias is in the global environment
      expect(evalRaw(fixture.editor, '(help-callees "p427-calls-global-alias")')).toEqual([["funcall", null, true], ["g/p427-entry", "p427-a", false]]);
      expect((evalRaw(fixture.editor, '(help-callers "p427-entry")') as Triple[]).filter((pair) => pair[0] === "p427-calls-global-alias")).toEqual([["p427-calls-global-alias", "p427-calls", true]]);
      // in p427-entry, the string names a function private to its module: the call reaches nothing
      expect((evalRaw(fixture.editor, '(help-callees "p427-entry")') as Triple[]).find((pair) => pair[0] === "p427-by-name")).toEqual(["p427-by-name", null, false]);
      // the callers follow the calls: the function of p427-a is called by the one that asks for it by a string
      expect((evalRaw(fixture.editor, '(help-callers "p427-entry")') as Triple[]).filter((pair) => pair[0] === "p427-calls-by-string")).toEqual([["p427-calls-by-string", "p427-calls", true]]);
    } finally { fixture.dispose(); }
  });

  test("C-2 a function of the user at the global scope, under the name of a builtin: a module that calls the name reaches the builtin, and is no caller of the function of the user; a function of the global scope reaches the user's", async () => {
    const fixture = await open();
    try {
      load(fixture.editor, "p427-gs");
      // before the user writes the name again, both reach the builtin, which the help describes
      expect(evalRaw(fixture.editor, '(help-callees "p427-calls-builtin")')).toEqual([["concat", null, true]]);
      expect(evalRaw(fixture.editor, '(help-callees "p427-global-calls-concat")')).toEqual([["concat", null, true]]);
      executeTlisp(fixture.editor, '(defun concat (x y) "Written by the user, at the global scope." nil)');
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "concat") "docstring")')).toBe("Written by the user, at the global scope."); // the witness: the help describes the function of the user
      // the module: its environment is a child of the environment of the builtins, not of the global one, so the call
      // reaches the builtin, which the help does not describe under that name any more: plain, and no caller
      expect(evalRaw(fixture.editor, '(help-callees "p427-calls-builtin")')).toEqual([["concat", null, false]]);
      // the global scope: the global environment is in the chain of its functions, so the call reaches the user's function
      expect(evalRaw(fixture.editor, '(help-callees "p427-global-calls-concat")')).toEqual([["concat", null, true]]);
      const callers = (evalRaw(fixture.editor, '(help-callers "concat")') as Triple[]).filter((pair) => pair[0].startsWith("p427-"));
      expect(callers).toEqual([["p427-global-calls-concat", null, true]]);
    } finally { fixture.dispose(); }
  });

  test("C-2 a callback whose name binds something in the global environment reaches that binding, as funcall reads one: an alias beside an exact global binding does not take its place", async () => {
    const fixture = await open();
    try {
      load(fixture.editor, "p427-calls");
      evalRaw(fixture.editor, '(require-module "p427-a" :as g)');
      expect(fixture.editor.getInterpreter().globalEnv.moduleImports?.get("g")?.moduleName).toBe("p427-a"); // the witness: the alias is in the global environment
      expect(evalRaw(fixture.editor, '(help-callees "p427-calls-global-alias")')).toEqual([["funcall", null, true], ["g/p427-entry", "p427-a", false]]); // the witness: before, the name reaches the export of the alias
      // a function of the global scope under a name with a slash: the global environment binds it, and funcall reads the
      // global environment first
      evalRaw(fixture.editor, '(defun g/p427-entry () "At the global scope, under a name with a slash." nil)');
      expect(fixture.editor.getInterpreter().globalEnv.bindings.get("g/p427-entry")?.type).toBe("function"); // the witness
      expect(evalRaw(fixture.editor, '(help-callees "p427-calls-global-alias")')).toEqual([["funcall", null, true], ["g/p427-entry", null, true]]);
      expect((evalRaw(fixture.editor, '(help-callers "p427-entry")') as Triple[]).filter((pair) => pair[0] === "p427-calls-global-alias")).toEqual([]);
      // a binding that is no function is read the same: the call reaches the number, so it reaches no function
      evalRaw(fixture.editor, '(defvar g/p427-entry 3 "A number where there was a function.")');
      expect(evalRaw(fixture.editor, '(help-callees "p427-calls-global-alias")')).toEqual([["funcall", null, true], ["g/p427-entry", null, false]]);
    } finally { fixture.dispose(); }
  });

  test("C-2 a bare name that no environment of the function binds and one module exports: the call reaches that export, as the evaluator reads a symbol when the chain binds nothing", async () => {
    const fixture = await open();
    try {
      load(fixture.editor, "p427-gs");
      load(fixture.editor, "p427-uniq");
      // the witnesses: no environment of the function binds the name, and one module exports it
      const registry = fixture.editor.getInterpreter().moduleRegistry;
      expect(fixture.editor.getInterpreter().globalEnv.bindings.has("p427-exported-once")).toBe(false);
      expect(registry.resolve("p427-uniq")!.env.bindings.has("p427-exported-once")).toBe(false);
      expect(registry.resolve("p427-uniq")!.env.moduleImports?.size ?? 0).toBe(0);
      expect(registry.resolveUniqueExport("p427-exported-once")).toMatchObject({ moduleName: "p427-gs" });
      expect(evalRaw(fixture.editor, '(help-callees "p427-calls-unique")')).toEqual([["p427-exported-once", "p427-gs", true]]);
      expect((evalRaw(fixture.editor, '(help-callers "p427-exported-once")') as Triple[]).filter((pair) => pair[0] === "p427-calls-unique")).toEqual([["p427-calls-unique", "p427-uniq", true]]);
    } finally { fixture.dispose(); }
  });

  test("C-2 a callback whose name is a public name and has an alias in the global environment: funcall lets the alias take the place of the public name — an export bound to nil is reached, an export that binds nothing reaches nothing", async () => {
    const fixture = await open();
    try {
      for (const name of ["p427-pub", "p427-pub2", "p427-nilx", "p427-absx", "p427-imp-unbound"]) load(fixture.editor, name);
      // before the aliases: the two public functions
      expect(evalRaw(fixture.editor, '(help-callees "p427-imp-unbound-calls-callbacks")')).toEqual([["funcall", null, true], ["p427-pub/p427-pub-fn", "p427-pub", true], ["p427-pub2/p427-pub2-fn", "p427-pub2", true]]);
      evalRaw(fixture.editor, '(require-module "p427-nilx" :as p427-pub)');
      evalRaw(fixture.editor, '(require-module "p427-absx" :as p427-pub2)');
      const registry = fixture.editor.getInterpreter().moduleRegistry;
      // the witnesses: the aliases are in the global environment; one module binds the name to nil, the other does not bind it
      expect(fixture.editor.getInterpreter().globalEnv.moduleImports?.get("p427-pub")?.moduleName).toBe("p427-nilx");
      expect(fixture.editor.getInterpreter().globalEnv.moduleImports?.get("p427-pub2")?.moduleName).toBe("p427-absx");
      expect(registry.resolve("p427-nilx")!.env.bindings.get("p427-pub-fn")?.type).toBe("nil");
      expect(registry.resolve("p427-absx")!.env.bindings.has("p427-pub2-fn")).toBe(false);
      expect(registry.resolve("p427-pub")!.exports.has("p427-pub-fn")).toBe(true); // the witness: the public name is a real one
      // what funcall does, live: the nil value is what the alias exports, and it is not a function; the other name reaches nothing
      expect(String(evalRaw(fixture.editor, '(funcall "p427-pub/p427-pub-fn")'))).toMatch(/^ERROR/);
      expect(String(evalRaw(fixture.editor, '(funcall "p427-pub2/p427-pub2-fn")'))).toMatch(/^ERROR RuntimeError: Undefined function: p427-pub2\/p427-pub2-fn/);
      // the scan says the same: neither call reaches the public function
      expect(evalRaw(fixture.editor, '(help-callees "p427-imp-unbound-calls-callbacks")')).toEqual([["funcall", null, true], ["p427-pub/p427-pub-fn", null, false], ["p427-pub2/p427-pub2-fn", null, false]]);
      for (const name of ["p427-pub/p427-pub-fn", "p427-pub2/p427-pub2-fn"]) {
        expect((evalRaw(fixture.editor, `(help-callers "${name}")`) as Triple[]).filter((pair) => pair[0] === "p427-imp-unbound-calls-callbacks")).toEqual([]);
      }
    } finally { fixture.dispose(); }
  });

  test("C-2 an import of a name its module declares and does not bind: the evaluator passes over the import and reads what the chain of the caller binds; the scan says the same", async () => {
    const fixture = await open();
    try {
      load(fixture.editor, "p427-abs");
      load(fixture.editor, "p427-imp-unbound");
      const registry = fixture.editor.getInterpreter().moduleRegistry;
      // the witnesses: the import is there; the module it names exports the name and binds nothing; the caller binds it
      expect(registry.resolve("p427-imp-unbound")!.env.moduleImports?.get("p427-abs")?.importedSymbols?.has("p427-abs-fn")).toBe(true);
      expect(registry.resolve("p427-abs")!.exports.has("p427-abs-fn")).toBe(true);
      expect(registry.resolve("p427-abs")!.env.bindings.has("p427-abs-fn")).toBe(false);
      expect(registry.resolve("p427-imp-unbound")!.env.bindings.get("p427-abs-fn")?.type).toBe("function");
      // what the evaluator does in that module, live: the name is the function of the module that imports it
      const reached = fixture.editor.getInterpreter().execute("(p427-imp-unbound-what)");
      expect((reached as { right: { type: string } }).right.type).toBe("function");
      // the help describes that bare name as the function of the one module that defines it in private (decision 8): the
      // witness; so the call reaches the function the help describes, and its name is in brackets
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "p427-abs-fn") "module")')).toBe("p427-imp-unbound");
      expect(evalRaw(fixture.editor, '(help-callees "p427-imp-unbound-caller")')).toEqual([["p427-abs-fn", "p427-imp-unbound", true]]);
    } finally { fixture.dispose(); }
  });

  test("C-2 a name that reaches no function is never in brackets, though the help describes a function of that name with no module too; a function of the module is", async () => {
    const fixture = await open();
    try {
      load(fixture.editor, "p427-vars");
      load(fixture.editor, "p427-shadow");
      // the witnesses: concat is a number in p427-shadow and a function of TypeScript; the help describes both names by
      // their bare name, with no module
      expect(fixture.editor.getInterpreter().moduleRegistry.resolve("p427-shadow")!.env.bindings.get("concat")?.type).toBe("number");
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "concat") "module")')).toBeNull();
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "string-append") "module")')).toBeNull();
      expect(evalRaw(fixture.editor, '(help-callees "p427-calls-shadowed")')).toEqual([
        ["concat", null, false], ["string-append", null, true], ["p427-blocked", null, false], ["p427-own-fn", "p427-shadow", true],
      ]);
      executeTlisp(fixture.editor, `(${D}/describe-function "p427-calls-shadowed")`);
      expect(sectionLines(fixture.editor, CALLS)).toEqual(["4 names", "concat", "[string-append]", "p427-blocked", "[p427-own-fn]"]);
      // the brackets of the page are references Enter follows: the function of TypeScript is followed, the number is not
      const refs = (evalRaw(fixture.editor, "(help-scan-references)") as [number, string][]).map((ref) => ref[1]);
      expect(refs).toContain("string-append");
      expect(refs).not.toContain("concat");
    } finally { fixture.dispose(); }
  });

  test("C-2 the arguments: one name, a string", async () => {
    const fixture = await open();
    try {
      for (const form of ["(help-callees)", '(help-callees "a" "b")', "(help-callees 5)"]) {
        const r = fixture.editor.getInterpreter().execute(form) as { _tag: string };
        expect({ form, failed: r._tag === "Left" }).toEqual({ form, failed: true });
      }
    } finally { fixture.dispose(); }
  });
});

describe("SPEC-427 C-3: help-callers", () => {
  test("C-3 the functions that call the function, in the order of the scan: by its bare name from outside, by its qualified name, once for two calls", async () => {
    const fixture = await open();
    try {
      expect(evalRaw(fixture.editor, '(help-callers "p427-entry")')).toEqual([["p427-caller-in-b", "p427-b", true], ["p427-caller-in-c", "p427-c", true]]);
      expect(evalRaw(fixture.editor, '(help-callers "p427-a/p427-entry")')).toEqual([["p427-caller-in-b", "p427-b", true], ["p427-caller-in-c", "p427-c", true]]);
    } finally { fixture.dispose(); }
  });

  test("C-3 a function defined twice is a caller by its last body only, and once; a function whose name is bound to a number is no caller", async () => {
    const fixture = await open();
    try {
      load(fixture.editor, "p427-redefined");
      // the witnesses: the first body of p427-old-and-new calls p427-entry; the one that runs does not; the name
      // p427-unbound-then is bound to a number
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "p427-old-and-new") "docstring")')).toBe("Written again: it calls nothing now.");
      expect(fixture.editor.getInterpreter().moduleRegistry.resolve("p427-redefined")!.env.bindings.get("p427-unbound-then")?.type).toBe("number");
      expect((evalRaw(fixture.editor, '(help-callers "p427-entry")') as Triple[]).filter((pair) => pair[1] === "p427-redefined")).toEqual([["p427-twice-caller", "p427-redefined", true]]);
    } finally { fixture.dispose(); }
  });

  test("C-3 a caller is a function whose call reaches THAT function: the export of p427-b has for callers those who call it from outside p427-a, and the private one only p427-a", async () => {
    const fixture = await open();
    try {
      // (p427-shared) in p427-b and in nothing else outside p427-a reaches the export of p427-b
      expect(evalRaw(fixture.editor, '(help-callers "p427-shared")')).toEqual([["p427-caller-in-b", "p427-b", true]]);
      expect(evalRaw(fixture.editor, '(help-callers "p427-b/p427-shared")')).toEqual([["p427-caller-in-b", "p427-b", true]]);
      // inside p427-a the same name is another function: only p427-entry calls it
      const registry = fixture.editor.getInterpreter().moduleRegistry.resolve("p427-a")!;
      const privateShared = registry.env.bindings.get("p427-shared")!;
      expect(privateShared).not.toBe(fixture.editor.getInterpreter().moduleRegistry.resolve("p427-b")!.env.bindings.get("p427-shared")); // the witness: two functions
      // the other direction: the private function has for callers the functions of its module that call it
      expect(evalRaw(fixture.editor, '(help-callers "p427-a/p427-shared")')).toEqual([["p427-entry", "p427-a", true]]);
    } finally { fixture.dispose(); }
  });

  test("C-3 a function that calls itself is its own caller; the callers of a private function are those of its module", async () => {
    const fixture = await open();
    try {
      expect(evalRaw(fixture.editor, '(help-callers "p427-recursive")')).toEqual([["p427-recursive", "p427-b", true]]);
      expect(evalRaw(fixture.editor, '(help-callers "p427-only-in-a")')).toEqual([["p427-shared", "p427-a", false], ["p427-entry", "p427-a", true]]);
    } finally { fixture.dispose(); }
  });

  test("C-3 a function of TypeScript has callers in the modules; a function defined in no loaded module is never a caller; a failed module has none", async () => {
    const fixture = await open();
    try {
      expect((evalRaw(fixture.editor, '(help-callers "concat")') as Triple[]).filter((pair) => String(pair[1]).startsWith("p427-"))).toEqual([["p427-caller-in-b", "p427-b", true]]);
      executeTlisp(fixture.editor, '(defun zz-427-global () (concat "a" "b") (p427-entry "x"))');
      expect((evalRaw(fixture.editor, '(help-callers "concat")') as Triple[]).filter((pair) => String(pair[1]).startsWith("p427-"))).toEqual([["p427-caller-in-b", "p427-b", true]]);
      expect(evalRaw(fixture.editor, '(help-callers "p427-entry")')).toEqual([["p427-caller-in-b", "p427-b", true], ["p427-caller-in-c", "p427-c", true]]);
      // the call of p427-from-broken, in a module that failed to load, makes it no caller
      expect(fixture.editor.getInterpreter().moduleRegistry.resolve("p427-broken")?.state).toBe("failed"); // the witness
    } finally { fixture.dispose(); }
  });

  test("C-3 nil for a name the help cannot describe; an empty list for a function nobody calls; the arguments", async () => {
    const fixture = await open();
    try {
      expect(evalRaw(fixture.editor, '(help-callers "no-such-name-427")')).toBeNull();
      expect(evalRaw(fixture.editor, '(help-callers "p427-caller-in-c")')).toEqual([]); // the witness of the other kind: p427-branch-b is called
      expect(evalRaw(fixture.editor, '(help-callers "p427-branch-a")')).toEqual([["p427-entry", "p427-a", true]]);
      for (const form of ["(help-callers)", '(help-callers "a" "b")', "(help-callers 5)"]) {
        const r = fixture.editor.getInterpreter().execute(form) as { _tag: string };
        expect({ form, failed: r._tag === "Left" }).toEqual({ form, failed: true });
      }
    } finally { fixture.dispose(); }
  });

  test("C-3 on the core as it is loaded: describe-function is called by help-follow; what help-follow calls", async () => {
    const fixture = await open();
    try {
      expect(evalRaw(fixture.editor, '(help-callers "describe-function")')).toEqual([["help-follow", "editor/commands/describe", true]]);
      // since SPEC-426 and #428 the command asks the form first, and its page is composed in four parts
      expect(evalRaw(fixture.editor, '(help-callees "describe-function")')).toEqual([
        ["describe-form-data", null, true], ["help-show-text", "editor/commands/describe", true], ["help-form-text", "editor/commands/describe", true],
        ["help-definition-source", null, true], ["help-function-page", "editor/commands/describe", true], ["help-page-text", "editor/commands/describe", true],
        ["nth", null, true], ["concat", null, true],
      ]);
      expect(evalRaw(fixture.editor, '(help-callees "help-follow")')).toEqual([["symbol-at-point", null, true], ["nilp", null, true], ["string=", null, true], ["message", null, true], ["describe-function", "editor/commands/describe", true]]);
      expect(evalRaw(fixture.editor, '(help-callers "help-follow")')).toEqual([]);
    } finally { fixture.dispose(); }
  });
});

describe("SPEC-427 C-4: a function that only one loaded module defines is described by the help (decision 8)", () => {
  test("C-4 its data, its page and its docstring, with the name of its module", async () => {
    const fixture = await open();
    try {
      expect(evalRaw(fixture.editor, '(describe-function-data "p427-only-in-a")')).toMatchObject({ name: "p427-only-in-a", module: "p427-a", docstring: "Private in a." });
      expect(evalRaw(fixture.editor, '(documentation "p427-only-in-a")')).toBe("Private in a.");
      expect(String(evalRaw(fixture.editor, `(${D}/help-function-text "p427-only-in-a")`))).toContain("Function: p427-only-in-a");
    } finally { fixture.dispose(); }
  });

  test("C-4 two modules define the name and none exports it: the bare name is not described, module/name is, each its own function. A module that failed to load: not described", async () => {
    const fixture = await open();
    try {
      expect(evalRaw(fixture.editor, '(describe-function-data "p427-twice")')).toBeNull();
      // the name a program reaches each by inside its module (as `help-callers` answers a private caller: a name and its module)
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "p427-a/p427-twice") "docstring")')).toBe("Private in a and in c; no module exports it.");
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "p427-c/p427-twice") "docstring")')).toBe("Private in a and in c.");
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "p427-c/p427-twice") "module")')).toBe("p427-c");
      // c's function is a caller of length; by its bare name the help describes no function, so a page writes it plain
      expect((evalRaw(fixture.editor, '(help-callers "length")') as Triple[]).filter((pair) => pair[0] === "p427-twice")).toEqual([["p427-twice", "p427-c", false]]);
      // each is its own function: the one of p427-a calls nothing, the one of p427-c calls length
      expect(evalRaw(fixture.editor, '(help-callees "p427-a/p427-twice")')).toEqual([]);
      expect(evalRaw(fixture.editor, '(help-callees "p427-c/p427-twice")')).toEqual([["length", null, true]]);
      // a module of the core whose name has slashes: the module is everything before the last slash
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "editor/commands/debugger/debugger-render") "module")')).toBe("editor/commands/debugger");
      expect(evalRaw(fixture.editor, '(describe-function-data "p427-from-broken")')).toBeNull();
      expect(evalRaw(fixture.editor, '(describe-function-data "p427-broken/p427-from-broken")')).toBeNull();
      // the witness: the functions exist in the environments of their modules
      expect(["p427-a", "p427-c"].map((name) => fixture.editor.getInterpreter().moduleRegistry.resolve(name)!.env.bindings.get("p427-twice")?.type)).toEqual(["function", "function"]);
    } finally { fixture.dispose(); }
  });

  test("C-4 a command keeps what it ran: the bare name is no command outside its module, and the list of M-x does not grow", async () => {
    const fixture = await open();
    try {
      const names = evalRaw(fixture.editor, "(mapcar (lambda (d) (hashmap-get d \"name\")) (callable-command-details))") as string[];
      expect(names).toContain("p427-entry"); // the witness: an exported function of a probe module is a command
      expect(names).not.toContain("p427-only-in-a");
      // a command that runs the bare name fails as before: it is known inside its module only
      expect((fixture.editor.executeCommand("(p427-only-in-a 1)") as { _tag: string })._tag).toBe("Left");
      expect((fixture.editor.executeCommand("(p427-shared)") as { _tag: string })._tag).toBe("Right"); // the witness: a name a module exports runs
    } finally { fixture.dispose(); }
  });
});

describe("SPEC-427 C-5: the page of a function says what it calls and what calls it", () => {
  test("C-5 two sections in the place of the list of the modules: the count under each title, one name a line", async () => {
    const fixture = await open();
    try {
      executeTlisp(fixture.editor, `(${D}/describe-function "p427-entry")`);
      const lines = helpLines(fixture.editor);
      expect(lines[0]).toBe("Function: p427-entry");
      expect(lines).not.toContain("— References —");
      expect(sectionLines(fixture.editor, CALLS)).toEqual(CALLS_LINES_OF_ENTRY);
      expect(sectionLines(fixture.editor, CALLED_BY)).toEqual(["2 names", "[p427-caller-in-b]", "[p427-caller-in-c]"]);
      // p427-entry is bound to no key: the page has no section of keys, as before
      // since SPEC-426 one line of Source carries the location of the definition (the face of its path is blue and underlined)
      expect(lines.filter((line) => line.startsWith("— ")).map((line) => line.replace(/— Source —  .*/, "— Source —  <where>"))).toEqual(["— Source —  <where>", CALLS, CALLED_BY]);
      expect(lines.find((line) => line.startsWith("— Source —  "))).toMatch(/^— Source —  .*p427-a\.tlisp:15$/);
      // the place of the two sections on a page that has the sections around them: after the keys, before the
      // names related to the function
      const PLACE = ["— Key bindings —", CALLS, CALLED_BY, "— Related —"];
      const placed = (name: string): string[] => {
        executeTlisp(fixture.editor, `(${D}/describe-function "${name}")`);
        const titles = helpLines(fixture.editor).filter((line) => PLACE.includes(line));
        // the sections of the page are there: each title once
        expect(new Set(titles).size).toBe(titles.length);
        return titles;
      };
      expect(placed("describe-function")).toEqual(PLACE);
      expect(placed("key-bind")).toEqual([CALLS, "— Related —"]);
      expect(placed("help-follow")).toEqual(["— Key bindings —", CALLS]);
      expect(placed("p427-caller-in-c")).toEqual([CALLS]);
    } finally { fixture.dispose(); }
  });

  test("C-5 a name is in brackets when the help describes it as the function of that module and a reference can hold its name; any other name is plain", async () => {
    const fixture = await open();
    try {
      executeTlisp(fixture.editor, `(${D}/describe-function "p427-entry")`);
      const calls = sectionLines(fixture.editor, CALLS)!;
      // described, and the function of the pair: in brackets
      expect(calls).toContain("[p427-only-in-a]");
      // described, but as the function of ANOTHER module than the one the call reaches: plain
      expect(calls).toContain("p427-shared");
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "p427-shared") "module")')).toBe("p427-b"); // the witness
      // not described: plain
      expect(calls).toContain("p427-twice");
      // the brackets of the page are those Enter follows: every reference of the buffer is one of these names
      const refs = (evalRaw(fixture.editor, "(help-scan-references)") as [number, string][]).map((ref) => ref[1]);
      for (const line of calls) if (line.startsWith("[")) expect(refs).toContain(line.slice(1, -1));
      // a name no function reaches is plain, with no module and with one: Enter on it in brackets would open a page
      // that says nothing is defined
      executeTlisp(fixture.editor, `(${D}/describe-function "p427-caller-in-c")`);
      expect(sectionLines(fixture.editor, CALLS)).toEqual(["3 names", "p427-a/p427-entry", "p427-twice", "p427-does-not-exist"]);
      // a name with a character a reference cannot hold is plain, described or not
      executeTlisp(fixture.editor, `(${D}/describe-function "help-follow")`);
      expect(sectionLines(fixture.editor, CALLS)).toEqual(["5 names", "[symbol-at-point]", "[nilp]", "string=", "[message]", "[describe-function]"]);
      expect(evalRaw(fixture.editor, '(if (describe-function-data "string=") t nil)')).toBe(true); // the witness: the help describes it
    } finally { fixture.dispose(); }
  });

  test("C-5 a function of TypeScript: its Calls section says so; its callers are listed", async () => {
    const fixture = await open();
    try {
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "concat") "typescript")')).toBe(true); // the witness
      executeTlisp(fixture.editor, `(${D}/describe-function "concat")`);
      expect(sectionLines(fixture.editor, CALLS)).toEqual([TYPESCRIPT]);
      const called = sectionLines(fixture.editor, CALLED_BY)!;
      expect(called[0]).toBe(`${called.length - 1} names`);
      expect(called.slice(1)).toContain("[p427-caller-in-b]");
      expect(called.slice(1).every((line) => /^\[[a-zA-Z][-a-zA-Z0-9]*\]$/.test(line) || !line.startsWith("["))).toBe(true);
    } finally { fixture.dispose(); }
  });

  test("C-5 a function of T-Lisp whose definition no loaded module holds: its Calls section says that nothing is known of what it calls", async () => {
    const fixture = await open();
    try {
      executeTlisp(fixture.editor, '(defun zz-427-global () "Made for the record." (concat "a" "b") (p427-entry "x"))');
      executeTlisp(fixture.editor, `(${D}/describe-function "zz-427-global")`);
      expect(sectionLines(fixture.editor, CALLS)).toEqual(["What zz-427-global calls is not known: no loaded module holds the definition that runs."]);
      expect(sectionLines(fixture.editor, CALLED_BY)).toBeNull();
    } finally { fixture.dispose(); }
  });

  test("C-5 one caller is one name; a function nobody calls, or that calls nothing, has no section; a function that calls itself is in both", async () => {
    const fixture = await open();
    try {
      executeTlisp(fixture.editor, `(${D}/describe-function "p427-only-in-a")`);
      // p427-shared is plain: inside p427-a it is the private function of p427-a, and the page Enter opens
      // by that bare name is the export of p427-b (C-2)
      expect(sectionLines(fixture.editor, CALLED_BY)).toEqual(["2 names", "p427-shared", "[p427-entry]"]);
      // a function of T-Lisp that calls nothing has no Calls section, as one that nobody calls has no Called by
      expect(evalRaw(fixture.editor, '(help-callees "p427-last")')).toEqual([]);
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "p427-last") "typescript")')).toBe(false); // the witness
      executeTlisp(fixture.editor, `(${D}/describe-function "p427-caller-in-c")`);
      expect(sectionLines(fixture.editor, CALLED_BY)).toBeNull();
      executeTlisp(fixture.editor, `(${D}/describe-function "p427-last")`);
      expect(sectionLines(fixture.editor, CALLS)).toBeNull();
      expect(sectionLines(fixture.editor, CALLED_BY)).toEqual(["1 name", "[p427-entry]"]);
      executeTlisp(fixture.editor, `(${D}/describe-function "p427-recursive")`);
      // `>` and `-` are described, but a reference in brackets cannot hold their names: plain
      expect(sectionLines(fixture.editor, CALLS)).toEqual(["3 names", ">", "[p427-recursive]", "-"]);
      expect(sectionLines(fixture.editor, CALLED_BY)).toEqual(["1 name", "[p427-recursive]"]);
    } finally { fixture.dispose(); }
  });

  test("C-5 the two other pages of a function the record of main holds: a function of TypeScript has the sentence, and its callers are one a line, counted", async () => {
    const fixture = await open();
    try {
      // key-bind: a function of TypeScript with an entry in the table; split-window-below: a name it shares with a
      // command of T-Lisp (the class of #419): the page is the page of the function of TypeScript
      // key-bind is bound to keys in the files of keys of the editor, which are no loaded modules: a module that
      // calls it in a body makes it a caller, and nothing else does
      executeTlisp(fixture.editor, `(${D}/describe-function "key-bind")`);
      expect(sectionLines(fixture.editor, CALLS)).toEqual([TYPESCRIPT]);
      const keyBindCallers = evalRaw(fixture.editor, '(help-callers "key-bind")') as [string, string | null, boolean][];
      // each caller is in brackets when each of its calls reaches the function the help describes by the name
      expect(sectionLines(fixture.editor, CALLED_BY)).toEqual(keyBindCallers.length === 0 ? null : [`${keyBindCallers.length} names`, ...keyBindCallers.map(([name, , reached]) => (reached ? `[${name}]` : name))]);
      expect(helpLines(fixture.editor)).not.toContain("— References —");
      // split-window-below: a name it shares with a command of T-Lisp (the class of #419): the page is the page
      // of the function of TypeScript, and its callers are those whose call reaches that function
      executeTlisp(fixture.editor, `(${D}/describe-function "split-window-below")`);
      expect(sectionLines(fixture.editor, CALLS)).toEqual([TYPESCRIPT]);
      // one caller in the editor of the tests: the command of the capture, by the name both functions share
      expect(sectionLines(fixture.editor, CALLED_BY)).toEqual(["1 name", "[capture-open]"]);
      expect((evalRaw(fixture.editor, '(help-callers "split-window-below")') as Triple[])).toEqual([["capture-open", "editor/commands/capture", true]]);
      expect(helpLines(fixture.editor)).not.toContain("— References —");
    } finally { fixture.dispose(); }
  });

  test("C-5 a page that says a name is not defined is as before, and the page of a variable keeps its list of modules", async () => {
    const fixture = await open();
    try {
      expect(evalRaw(fixture.editor, `(${"editor/commands/describe"}/help-function-text "no-such-name-427")`)).toBe("Function: no-such-name-427\n\nno-such-name-427 is not defined.");
      executeTlisp(fixture.editor, `(${D}/describe-variable "help-buffer-name")`);
      expect(helpLines(fixture.editor)).toContain("— References —");
    } finally { fixture.dispose(); }
  });

  test("C-5 the text a program reads is the text of the page, and the call changes nothing", async () => {
    const fixture = await open();
    try {
      executeTlisp(fixture.editor, `(${D}/describe-function "p427-recursive")`);
      executeTlisp(fixture.editor, "(cursor-move 2 3)");
      const before = state(fixture.editor);
      for (const call of ['(help-function-text "p427-entry")', '(help-callees "p427-entry")', '(help-callers "p427-entry")']) {
        expect(String(evalRaw(fixture.editor, call))).not.toContain("ERROR");
        expect(state(fixture.editor)).toEqual(before);
      }
      executeTlisp(fixture.editor, `(${D}/describe-function "p427-entry")`);
      const page = String(executeTlisp(fixture.editor, '(progn (buffer-switch "*Help*") (buffer-text))').value).split(REPO).join("<repo>");
      expect(page).toBe(String(evalRaw(fixture.editor, '(help-function-text "p427-entry")')).split(REPO).join("<repo>"));
    } finally { fixture.dispose(); }
  });

  test("C-5 the names in brackets have the face of a link, one range a name; the titles are headings", async () => {
    const fixture = await open();
    try {
      executeTlisp(fixture.editor, `(${D}/describe-function "p427-entry")`);
      const lines = helpLines(fixture.editor);
      // each face is a line, a column, the line and the column after the range, and the name of the face
      const faces = evalRaw(fixture.editor, "(buffer-faces)") as [number, number, number, number, string][];
      const linkRanges = faces.filter((face) => face[4] === "help-link").map((face) => [face[0], face[1], face[3]]);
      const at = lines.indexOf(CALLS);
      expect(linkRanges).toContainEqual([at + 2, 0, "[p427-table]".length]);
      expect(linkRanges).toContainEqual([at + 4, 0, "[p427-only-in-a]".length]);
      expect(linkRanges.some((range) => range[0] === at + 5)).toBe(false); // p427-shared is plain
      // the title of the line of Source is bold (its first ten cells: SPEC-426), and the location on that line is the path
      expect(faces.filter((face) => face[4] === "help-heading").map((face) => (lines[face[0]] ?? "").replace(/— Source —  .*/, "— Source —  <where>"))).toEqual(["Function: p427-entry", "— Source —  <where>", CALLS, CALLED_BY]);
      expect(linkRanges.length).toBe(CALLS_LINES_OF_ENTRY.filter((line) => line.startsWith("[")).length + 3); // the three of Called by, and the signature
    } finally { fixture.dispose(); }
  });
});

describe("SPEC-427 C-6 (M5): the measure of the RFC", () => {
  test("C-6 the body of describe-function as it was when the RFC measured it: ten calls, the pairs of its let and its let* left out", () => {
    const source = readFileSync(join(import.meta.dir, "../fixtures/help-427/describe-function-at-eae6a615.tlisp"), "utf8");
    const forms = (new TLispParser().parseProgram(source, "editor/commands/describe") as { right: { value: unknown }[] }).right.map((form) => form.value as never);
    const found = scanCalls(forms);
    // three functions: the two helpers only its module defines, and the command
    expect(found.map((fn) => fn.name)).toEqual(["help-source-section", "help-list-section", "describe-function"]);
    // ten names: the eleven pairs of its let and its let* are left out, and the value of the first pair of each is walked
    expect(found[2]!.calls).toEqual(["describe-function-data", "nilp", "describe-to-help", "concat", "hashmap-get", "help-source-location", "help-symbol-references", "help-linkify", "help-source-section", "help-list-section"]);
  });

  test("C-6 on the core as it is: the ten names are all described, the two that only their module defines included, and Enter on a private one opens its page", async () => {
    const fixture = await open();
    try {
      for (const name of ["describe-function-data", "nilp", "hashmap-get", "help-source-location", "help-symbol-references", "describe-to-help", "concat", "help-linkify", "help-source-section", "help-list-section"]) {
        expect({ name, described: evalRaw(fixture.editor, `(if (describe-function-data "${name}") t nil)`) }).toEqual({ name, described: true });
      }
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "help-list-section") "module")')).toBe("editor/commands/describe"); // known inside its module only
      expect(evalRaw(fixture.editor, "(member \"help-list-section\" (mapcar (lambda (d) (hashmap-get d \"name\")) (callable-command-details)))")).toBeNull();
      // Enter on a name only its module defines: from the page of describe-function, whose calls they are.
      // Since SPEC-426 and #428 the command asks the form first and composes its page in four parts: eight calls,
      // and the first name of the section is the primitive of TypeScript; the private names follow it
      executeTlisp(fixture.editor, `(${D}/describe-function "describe-function")`);
      expect(sectionLines(fixture.editor, CALLS)).toEqual(["8 names", "[describe-form-data]", "[help-show-text]", "[help-form-text]", "[help-definition-source]", "[help-function-page]", "[help-page-text]", "[nth]", "[concat]"]);
      expect(sectionLines(fixture.editor, CALLED_BY)).toEqual(["1 name", "[help-follow]"]);
      // Tab moves to the next reference line by line: the signature of the function comes first, then the first
      // name of the section: one Tab more than before reaches the second
      for (let tabs = 0; tabs < 3; tabs++) await fixture.editor.handleKey("Tab");
      expect([evalRaw(fixture.editor, "(cursor-line)"), evalRaw(fixture.editor, "(cursor-column)")]).toEqual([helpLines(fixture.editor).indexOf("[help-show-text]"), 1]);
      await fixture.editor.handleKey("\r");
      expect(helpLines(fixture.editor).slice(0, 3)).toEqual(["Function: help-show-text", "", "help-show-text (text &optional variable function source lines) — from module editor/commands/describe"]);
      // describe-key is plain, on the core as it is: inside its module the call reaches the command of T-Lisp, and the
      // page the bare name opens is the page of the function of TypeScript of the same name (the class of #419)
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "describe-key") "typescript")')).toBe(true); // the witness
      expect(sectionLines(fixture.editor, CALLED_BY)).toEqual(["7 names", "[describe-function]", "[describe-mode]", "[describe-variable]", "describe-key", "[apropos-run]", "[apropos-documentation-run]", "[helpgrep-run]"]);
    } finally { fixture.dispose(); }
  });

  test("C-6 Enter follows each name of the Calls section in turn, by Tab: the page of that name opens, and the history walks back and forward", async () => {
    const fixture = await open();
    try {
      // every name of the Calls section that is in brackets: thirteen of the sixteen (the others are plain)
      const expected: [string, string][] = CALLS_LINES_OF_ENTRY.filter((line) => line.startsWith("[")).map((link) => [link, `Function: ${link.slice(1, -1)}`]);
      expect(expected.length).toBe(13);
      for (const [link, title] of expected) {
        executeTlisp(fixture.editor, `(${D}/describe-function "p427-entry")`);
        const line = helpLines(fixture.editor).indexOf(link);
        let tabs = 0;
        while (Number(evalRaw(fixture.editor, "(cursor-line)")) !== line && tabs < 40) {
          await fixture.editor.handleKey("Tab");
          tabs++;
        }
        // Tab moves to the next reference line by line, from the title: one Tab for each line up to this one with
        // a name in brackets
        expect(tabs).toBe(helpLines(fixture.editor).slice(0, line + 1).filter((text) => /^\[[-a-zA-Z0-9]+\]/.test(text)).length);
        expect(tabs).toBeGreaterThan(0);
        await fixture.editor.handleKey("\r");
        expect({ link, page: helpLines(fixture.editor)[0] }).toEqual({ link, page: title });
        await fixture.editor.handleKey("l");
        expect(helpLines(fixture.editor)[0]).toBe("Function: p427-entry");
        // and forward again: the history keeps the page that was followed
        await fixture.editor.handleKey("r");
        expect(helpLines(fixture.editor)[0]).toBe(title);
        await fixture.editor.handleKey("l");
        expect(helpLines(fixture.editor)[0]).toBe("Function: p427-entry");
      }
      // a plain name is followed too, as today: Enter describes the symbol under the cursor, brackets or not
      executeTlisp(fixture.editor, `(${D}/describe-function "p427-entry")`);
      const plain = helpLines(fixture.editor).indexOf("p427-shared");
      executeTlisp(fixture.editor, `(cursor-move ${plain} 1)`);
      await fixture.editor.handleKey("\r");
      expect(helpLines(fixture.editor)[0]).toBe("Function: p427-shared");
    } finally { fixture.dispose(); }
  });
});

describe("SPEC-427 C-7: the definitions a loaded module holds answer, and name modules that are loaded", () => {
  test("C-7 every definition a loaded module holds answers help-callees, and every pair with a module names a loaded module", async () => {
    const fixture = await open();
    try {
      const registry = fixture.editor.getInterpreter().moduleRegistry;
      const loadedRecords = registry.listModules().filter((record) => record.state === "loaded" && !record.name.startsWith("p427-"));
      const withRevision = loadedRecords.filter((record) => record.revision);
      expect(loadedRecords.length).toBeGreaterThan(100);
      // the modules of the editor's bindings and of its files of keys are read as texts with no revision (SPEC-426 keeps one)
      expect(loadedRecords.filter((record) => !record.revision).map((record) => record.name).sort()).toEqual(["editor/bindings/command", "editor/bindings/insert", "editor/bindings/normal", "editor/bindings/visual", "editor/keymaps"]);
      // a function binding is a defun of the revision when the value was defined in it under the name of the binding
      // (a lambda kept in a variable is no defun: the scan does not know it)
      const isDefunOf = (record: (typeof withRevision)[number], name: string, value: unknown) => {
        const fn = value as { type: string; name?: string; definitionLocation?: { source?: unknown } } | undefined;
        if (!fn) return false;
        return fn.type === "function" && fn.name === name && fn.definitionLocation?.source === record.revision;
      };
      const population = withRevision.flatMap((record) => [...record.env.bindings].filter(([name, value]) => isDefunOf(record, name, value)).map(([name]) => `${record.name}/${name}`));
      expect(population.length).toBeGreaterThan(1000);
      const noAnswer: string[] = [];
      const modules = new Set(loadedRecords.map((record) => record.name));
      let calls = 0;
      let noModule = 0;
      for (const key of population) {
        const answer = evalRaw(fixture.editor, `(help-callees "${key}")`) as Triple[] | string | null;
        if (!Array.isArray(answer) || typeof answer === "string") { noAnswer.push(key); continue; }
        for (const [, module] of answer) {
          calls++;
          if (module === null || module === undefined) { noModule++; continue; }
          // a pair with a module names a module that is loaded
          expect({ key, module, loaded: modules.has(module) }).toEqual({ key, module, loaded: true });
        }
      }
      expect(noAnswer).toEqual([]);
      expect(calls).toBeGreaterThan(7000);
      // how many pairs have no module is counted and read: this check does not say what they reach
      // (the functions of TypeScript, the functions of the global scope and the names that are no function)
      expect(noModule).toBeGreaterThan(0);
    } finally { fixture.dispose(); }
  }, 120_000);
});
