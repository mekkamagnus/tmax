/**
 * @file special-forms-428.test.ts
 * @description #428 / SPEC-428 (RFC-052, phase 5, section 6.5): each of the 33 special forms has a page.
 * `describe-form-data` answers the kind, the signature and the text of the manual of a form (S-1, S-2);
 * `describe-function`, `help-function-text` and the key Enter of the help buffer show the page (S-3, S-7);
 * the other pages are those of the record of `main` (S-8).
 *
 * The manual is read twice: by the code under test, and by a reader of this file that opens
 * `docs/tmax/tlisp.info` itself (S-2). Six entries are written out by hand, so that the two readers
 * cannot be wrong in the same way.
 */

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Editor } from "../../src/editor/editor.ts";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { withoutFollowDocstringOf445 } from "../helpers/help-pages-445.ts";
import { moduleOnceOnThePage, sentenceOfShellStart } from "../helpers/help-pages-rfc054.ts";
import { SPECIAL_FORMS } from "../../src/tlisp/evaluator/special-form-dispatch.ts";
import { createDescribeOps } from "../../src/editor/api/describe-ops.ts";
import { TLispEnvironmentImpl } from "../../src/tlisp/environment.ts";
import { createString } from "../../src/tlisp/values.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";

const REPO = join(import.meta.dir, "../..");
const D = "editor/commands/describe";
const PAGES_OF_MAIN = JSON.parse(readFileSync(join(import.meta.dir, "../fixtures/help-428/pages-of-main.json"), "utf8")) as Record<string, string>;
/** The field `description` of each form of the table, as it is on main (read from the source of `85f85fe6`). */
const SIGNATURES_OF_MAIN = JSON.parse(readFileSync(join(import.meta.dir, "../fixtures/help-428/signatures-of-main.json"), "utf8")) as Record<string, string>;
const MANUAL = readFileSync(join(REPO, "docs/tmax/tlisp.info"), "utf8");

/** The 33 special forms, by name. */
const THE_33 = [
  "if", "let", "let*", "cond", "progn", "while", "async-let",
  "quote", "quasiquote", "unquote", "unquote-splicing", "defmacro", "lambda", "defun", "defvar", "set!", "setq",
  "when", "unless", "return-from", "current-module", "provide", "featurep", "require", "defmodule", "require-module",
  "assert-type", "assert-error", "condition-case", "unwind-protect", "dolist", "and", "or",
];

/** The signature the page of each form writes (the field `description` of the table of the forms). */
const SIGNATURES: Record<string, string> = {
  "if": "(if cond then [else])",
  "let": "(let bindings body...)",
  "let*": "(let* bindings body...)",
  "cond": "(cond (test expr)...)",
  "progn": "(progn body...)",
  "while": "(while test body...)",
  "async-let": "(async-let bindings body...) — the asynchronous evaluator only",
  "quote": "(quote expr)",
  "quasiquote": "(quasiquote expr)",
  "unquote": "(unquote expr) — quasiquote-only",
  "unquote-splicing": "(unquote-splicing expr) — quasiquote-only",
  "defmacro": "(defmacro name params [docstring] body)",
  "lambda": "(lambda params [docstring] body...)",
  "defun": "(defun name params [docstring] [(interactive)] body...)",
  "defvar": "(defvar name value [docstring])",
  "set!": "(set! name value)",
  "setq": "(setq name value) — alias of set!; name is a symbol, not evaluated",
  "when": "(when test body...) — eval body if test is truthy",
  "unless": "(unless test body...) — eval body if test is nil/false",
  "return-from": "(return-from name [value]) — early exit from enclosing function",
  "current-module": "(current-module)",
  "provide": "(provide \"feature\")",
  "featurep": "(featurep \"feature\")",
  "require": "(require \"feature\")",
  "defmodule": "(defmodule name [(export ...)] body...)",
  "require-module": "(require-module name [:as alias | :import (symbols...)])",
  "assert-type": "(assert-type value type)",
  "assert-error": "(assert-error form)",
  "condition-case": "(condition-case var body-form (condition (var) handler-body...)...)",
  "unwind-protect": "(unwind-protect body cleanup...)",
  "dolist": "(dolist (var list) body...)",
  "and": "(and expr...)",
  "or": "(or expr...)",
};

/** The nine forms whose signature does not say what the evaluator accepts on `main`. */
const CORRECTED = ["defun", "defvar", "defmacro", "condition-case", "assert-type", "require-module", "assert-error", "defmodule", "async-let"];

const MANUAL_LINE = (node: string): string => `— Manual —  T-Lisp manual, node “${node}”`;
const NO_ENTRY = "The T-Lisp manual has no entry for this form yet.";

type Entry = { node: string; text: string };
/**
 * The entry of each special form in the T-Lisp manual, read by this file from the compiled manual
 * (`tlisp.info`): its node, and the lines after its head without the margin makeinfo puts before them
 * (five cells before a line of text, ten before a line of an example). This reader shares no code with
 * the reader of the editor: it is the oracle of S-2.
 */
function readManual(): { entries: Record<string, Entry>; nodes: number } {
  const entries: Record<string, Entry> = {};
  const heads: string[] = [];
  let nodes = 0;
  for (const segment of MANUAL.split("\x1f")) {
    const lines = segment.split("\n");
    const header = lines.findIndex((l) => l.includes("File:") && l.includes("Node:"));
    if (header < 0) continue;
    nodes++;
    const node = /Node:\s*([^,]+)/.exec(lines[header]!)![1]!.trim();
    let current: string | undefined;
    let body: string[] = [];
    const close = (): void => {
      if (current === undefined) return;
      while (body.length > 0 && body[0]!.trim() === "") body.shift();
      while (body.length > 0 && body[body.length - 1]!.trim() === "") body.pop();
      if (!(current in entries)) entries[current] = { node, text: body.join("\n") };
      current = undefined;
      body = [];
    };
    for (const l of lines.slice(header + 1)) {
      // makeinfo writes an entry as ` -- Category: [Form ]NAME arguments…`: ` -- Special: Form defun …`,
      // ` -- Function: setq …`
      const head = /^ -- [A-Za-z]+: (?:Form )?(\S+)/.exec(l);
      if (head) {
        close();
        heads.push(l);
        current = head[1]!;
        continue;
      }
      if (current === undefined) continue;
      // an entry is its head and the lines after it that are blank or indented; a line at its first cell ends it
      if (l.trim() !== "" && !l.startsWith(" ")) { close(); continue; }
      const margin = /^ */.exec(l)![0].length;
      body.push(l.slice(margin >= 10 ? 10 : Math.min(margin, 5)));
    }
    close();
  }
  expect(heads.length).toBeGreaterThan(300); // the manual was read: its entries are many more than the forms
  return { entries, nodes };
}
const MANUAL_READ = readManual();
/** The forms the manual has an entry for, and the others, in the order of THE_33. */
const WITH_ENTRY = THE_33.filter((name) => name in MANUAL_READ.entries);
const WITHOUT_ENTRY = THE_33.filter((name) => !(name in MANUAL_READ.entries));

/** Six entries, written by hand from the manual: the two readers cannot be wrong in the same way. */
const BY_HAND: Record<string, Entry> = {
  // SPEC-434: the entry of defun ends with a line that sends to the entry of lambda
  "defun": { node: "Special Forms", text: "Define a named function in the current environment.\n(defun square (x)\n  (* x x))\n(square 5)  ; => 25\n\nIts parameters are those of the ‘lambda’ form above." },
  "quote": { node: "Special Forms", text: "Return EXPR without evaluating it.\n(quote x)    ; => x\n'(1 2 3)     ; => (1 2 3)" },
  "quasiquote": { node: "Quasiquote System", text: "Template quotation -- like ‘quote’ but allows selective evaluation.\n`(a b c)              ; => (a b c)" },
  "require-module": { node: "Special Forms", text: "Load MODULE and register an import in the current scope.  With\n‘:as’, exported names are referenced as ‘alias/name’.  With\n‘:import’, selected exported names are imported unqualified.\n(require-module std/strings :as s)\n(s/join \",\" (list \"a\" \"b\"))" },
  "setq": { node: "Standard Library", text: "Set variable NAME to VALUE in the global environment.\n(setq greeting \"hello\")" }, // #503: the example of the manual no longer names tab-width, a setting now
  "assert-error": { node: "Testing Framework", text: "Assert that FORM raises an error when evaluated." },
};

/** A T-Lisp form evaluated as a program evaluates it: in the global scope. Its answer as a plain value, or `ERROR …`. */
const ev = (ed: Editor, form: string): unknown => {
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
/** The message of the error a form fails with; the row fails when the form does not fail. */
const failureOf = (ed: Editor, form: string): string => {
  const answer = ev(ed, form);
  expect({ form, answer }).toEqual({ form, answer: expect.stringMatching(/^ERROR /) });
  return String(answer).replace(/^ERROR \w+: /, "");
};
/** The state of the editor a call must not change. */
const state = (ed: Editor): unknown => ev(ed, "(list (buffer-current) (editor-mode) (cursor-line) (cursor-column) (buffer-list) (buffer-text) (buffer-faces))");
/** An editor with the real core bindings, on a small buffer. */
const open = async (): Promise<EditorFixture> => createEditorFixture({ initialContent: "one\ntwo\nthree\n", bufferName: "a.txt" });
/** A page with the folder of the repository replaced by `<repo>`, and the line its Source section names in
 *  describe.tlisp made anonymous: this change moves the lines of that file, and the excerpt of the Source
 *  section is what is compared. The records of main go through the same two replacements. */
const normal = (text: string): string => text.split(REPO).join("<repo>").replace(/describe\.tlisp:\d+/g, "describe.tlisp:<line>").replace(/\n$/, "");
/** The text of the *Help* buffer. */
const helpText = (ed: Editor): string => String(ev(ed, '(progn (buffer-switch "*Help*") (buffer-text))'));
/** The page a call shows. The call must answer `*Help*`: a call that fails is not compared with the text before it. */
const page = (ed: Editor, call: string): string => {
  expect({ call, answer: ev(ed, call) }).toEqual({ call, answer: call.includes("helpgrep-run") ? "helpgrep" : "*Help*" });
  return normal(helpText(ed));
};
const MAIN_PAGE = (label: string): string => normal(PAGES_OF_MAIN[label]!);
/** A line of a page of apropos or of apropos-documentation where a row begins: the name in brackets, alone
 *  on the line (apropos) or followed by its kind (apropos-documentation). */
const isRowOf = (line: string, name: string): boolean => line === name || line.startsWith(`${name}  (`);
/** A page of a function without its Source section (SPEC-426): the section is the line that begins with the
 *  title Source and the lines up to the next title of a section. Since that change the section is the definition
 *  that runs under one line of Source; the rest of the page is the record of main. */
const withoutSourceSection = (lines: string[]): string[] => {
  const at = lines.findIndex((l) => l.startsWith("— Source —"));
  if (at < 0) return lines;
  const next = lines.findIndex((l, i) => i > at && /^— .*—$/.test(l));
  return [...lines.slice(0, at), ...lines.slice(next)];
};
/** A page of apropos without the rows of NAMES: a row begins at its line and ends before the line of the
 *  next row. */
const withoutRows = (lines: string[], names: string[]): string[] => {
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (!names.some((name) => isRowOf(lines[i]!, name))) { out.push(lines[i]!); continue; }
    while (i + 1 < lines.length && !/^\[[a-zA-Z][-a-zA-Z0-9]*\](  \([^)]*\))?$/.test(lines[i + 1]!)) i++;
  }
  return out;
};
/** The functions of the record whose description a later change corrected for a rule of RFC-054 (#447: a reference
 * to an issue, a spec or a decision; a line "Bound to"; a spelling of a key; a value the command returns). Their rows
 * are read apart from the record (the rows S-8 of the rules holds them); the rest of a page is the record. */
const OF_447 = ["balance-windows", "capitalize-word", "describe-function", "describe-function-at-point", "describe-key", "describe-key-at-point", "describe-mode", "describe-to-help", "describe-variable", "describe-variable-at-point", "dired-execute-ask", "downcase-word", "file-ops-destructive-p", "file-ops-yes-no-table", "helpgrep-jump", "markdown-complete-accept", "markdown-complete-link-text", "markdown-note-slug", "markdown-table-eval-formula-impl", "shell-active-terminal-id", "upcase-word", "vim-jump-record", "vim-maybe-apply-register"];
/** The rows of OF_447 that a page holds. */
const rowsOf447 = (lines: string[]): string[] => OF_447.map((name) => `[${name}]`).filter((row) => lines.some((line) => isRowOf(line, row)));

/** The rows of the shell that #641 (the toggle with the keys of the editor) changed or added on a page of apropos or of
 *  helpgrep: shell-start and shell-exit now say how to come back, and shell-resume is new. */
const ROWS_OF_641 = ["[shell-start]", "[shell-exit]", "[shell-resume]"];

/** The rows that #681 (the view of a terminal) adds to a page of apropos or of helpgrep, or changes: shell-start and
 *  shell-exit say how the keys come back now; the view has its functions, its primitives and its mode. */
const ROWS_OF_681 = [
  ...ROWS_OF_641,
  "[terminal-view-attach]", "[terminal-view-up]", "[terminal-view-p]", "[terminal-view-terminal]", "[terminal-view-refresh]",
  "[terminal-view-sync-if-behind]", "[terminal-view-set-scroll-keys]", "[terminal-view-set-history-limit]", "[terminal-view-mode]",
  "[terminal-view-register]", "[terminal-view-current-terminal]", "[terminal-view-name]", "[terminal-view-sync]",
  "[terminal-view-behind-p]", "[terminal-view-kept-count]", "[terminal-view-scroll-bytes]",
];

/** The rows that piece 2 of #811 (the list of the agents on `SPC x a`) adds to the page of apropos-documentation
 *  for `terminal`: the command, its preview, its accept and its annotator name a terminal in their docstring, and
 *  so does the view shown behind a prompt. The record of main holds none of them. */
const ROWS_OF_811C = ["[agent-list]", "[agent-list-preview]", "[agent-list-accept]", "[agent-list-annotation]", "[terminal-view-preview]"];

/** The rows that piece 1b of #811 (the state of an agent by a manifest of data) adds to the page of apropos-documentation
 *  for `terminal`: agent-of-terminal is a function of T-Lisp now (a primitive of TypeScript is not on that page), and
 *  the engine and its reader of a manifest name a terminal in their docstring. The record of main holds none of them. */
const ROWS_OF_811B = ["[agent-of-terminal]", "[agent-manifest-for]", "[agent-state-of]"];

/** The row that #851 (the datatable, piece 1) adds to a page of apropos: the command of the glance in the other
 *  window (the view's own take-over docstrings name no key of another buffer). */
const ROWS_OF_851 = ["[markdown-datatable-display-other-window]"];
/** SPEC-863 (the row engine, piece 1): the one row the module of the engine adds to the page of apropos for `window`. */
const ROWS_OF_863 = ["[rows-display-other-window]"];

/** The row that piece 3 of #811 (the hook by which the agents report themselves) adds to the page of
 *  apropos-documentation for `terminal`: the installer names a terminal of tmax in its docstring. The record of
 *  main holds it not. (The two primitives of the piece are of TypeScript: not on that page.) */
const ROWS_OF_811D = ["[agent-hooks-install]"];

/** The four rows that piece 5 of #811 (the buffer of the agents and its slow timer) adds to the page of
 *  apropos-documentation for `terminal`: the engine answers the agents of facts, the buffer and its Enter name the
 *  terminal of an agent, and its mode does too. The record of main holds them not. (The twelve other exports of the
 *  module of the buffer and the two primitives name no terminal: not on that page.) */
const ROWS_OF_811F = ["[agents-of-facts]", "[agent-buffer]", "[agent-buffer-enter]", "[agent-buffer-mode]"];
/** The rows that #839 p3 item 6 (the definition of a name at point) adds to pages of apropos: a name that holds the
 *  word of the page. The record of main holds neither. */
const ROWS_OF_839_I6 = ["[tlisp-repl-form-at-point]", "[find-definition-other-window]"];

const formData = (ed: Editor, name: string): unknown => ev(ed, `(describe-form-data "${name}")`);
/** A page with the brackets around its names taken off: what the page is before `help-linkify` puts them. */
const withoutBrackets = (page: string): string => page.replace(/\[([a-zA-Z][-a-zA-Z0-9]*)\]/g, "$1");
/** The page of a special form as S-3 expects it, line by line, from the entry the oracle read — before
 *  the page puts the names of functions in brackets (S-3 names the names it puts). */
const expectedFormPage = (name: string): string[] => {
  const entry = MANUAL_READ.entries[name];
  if (!entry) return [`Special form: ${name}`, "", SIGNATURES[name]!, "", NO_ENTRY];
  return [`Special form: ${name}`, "", SIGNATURES[name]!, "", ...entry.text.split("\n"), "", MANUAL_LINE(entry.node)];
};

describe("SPEC-428 S-1: describe-form-data for a special form — its kind and its signature", () => {
  test("S-1 the table of the special forms has the 33 forms, and each answers name, kind special-form and signature", async () => {
    const fixture = await open();
    try {
      expect([...Object.keys(SPECIAL_FORMS)].sort()).toEqual([...THE_33].sort());
      expect(THE_33.length).toBe(33);
      for (const name of THE_33) {
        const data = formData(fixture.editor, name);
        expect({ name, data }).toEqual({ name, data: { name, kind: "special-form", signature: SIGNATURES[name]!, ...(name in MANUAL_READ.entries ? { text: (MANUAL_READ.entries[name] as Entry).text, node: (MANUAL_READ.entries[name] as Entry).node } : {}) } });
        // the signature is the field `description` of the table: the table stays the one source
        expect({ name, table: SPECIAL_FORMS[name]!.description }).toEqual({ name, table: SIGNATURES[name]! });
      }
    } finally { fixture.dispose(); }
  });

  test("S-1 the signatures of the nine corrected forms differ from the field of main; the other 24 are the field of main", () => {
    expect(Object.keys(SIGNATURES_OF_MAIN).sort()).toEqual([...THE_33].sort()); // the record holds the 33
    const changed = THE_33.filter((name) => SIGNATURES[name] !== SIGNATURES_OF_MAIN[name]).sort();
    expect(changed).toEqual([...CORRECTED].sort());
    for (const name of THE_33.filter((n) => !CORRECTED.includes(n))) expect({ name, main: SIGNATURES_OF_MAIN[name], now: SIGNATURES[name] }).toEqual({ name, main: SIGNATURES_OF_MAIN[name], now: SIGNATURES_OF_MAIN[name] });
    expect(THE_33.length - CORRECTED.length).toBe(24);
  });

  test("S-1 for each of the 33 forms, the forms its signature admits are evaluated and the forms it does not admit are errors (the rows of a table)", async () => {
    const fixture = await open();
    const ed = fixture.editor;
    try {
      /** A form the signature admits: the evaluator evaluates it. A form it does not admit: the evaluator refuses it. */
      const witnesses: Record<string, { yes: string[]; no: string[] }> = {
        "if": { yes: ["(if nil 1)", "(if t 1 2)"], no: ["(if)", "(if nil)", "(if nil 1 2 3)"] }, // then, and else alone
        "let": { yes: ["(let () 1)", "(let ((a 1)) a)", "(let () 1 2)"], no: ["(let)", "(let ())", "(let 1 2)"] }, // bindings a list, a body
        "let*": { yes: ["(let* ((a 1) (b a)) b)", "(let* () 1)"], no: ["(let*)", "(let* ())"] },
        "cond": { yes: ["(cond (t 1) (nil 2))", "(cond (nil 1))"], no: ["(cond)", "(cond (t))", "(cond (t 1 2))", "(cond 1)"] }, // each clause: a test and one expression
        "progn": { yes: ["(progn)", "(progn 1 2)"], no: [] },
        "while": { yes: ["(while nil 1)", "(while nil 1 2)"], no: ["(while nil)"] }, // a body
        "async-let": { yes: [], no: ["(async-let ((a 1)) a)"] }, // in a synchronous evaluation: below, the asynchronous one
        "quote": { yes: ["(quote x)"], no: ["(quote)", "(quote x y)"] }, // exactly one
        "quasiquote": { yes: ["(quasiquote (a b))"], no: ["(quasiquote)", "(quasiquote x y)"] },
        "unquote": { yes: ["(let ((x 5)) `(a ,x))", "(let ((x 5)) `(a ,x ,x))"], no: ["(unquote x)", "(unquote)"] }, // quasiquote-only
        "unquote-splicing": { yes: ["(let ((y (list 1 2))) `(a ,@y))"], no: ["(unquote-splicing y)"] }, // quasiquote-only
        "defmacro": { yes: ["(defmacro zz428-m1 (x) x)", '(defmacro zz428-m2 (x) "d" x)', "(defmacro zz428-m3 (a &rest r) r)"], no: ["(defmacro zz428-m4 (x) x x x)", '(defmacro zz428-m5 (x) "d" x x)', "(defmacro zz428-m6 (x))"] }, // one body, a docstring before it or without
        "lambda": { yes: ["(lambda () 1)", '(lambda (x) "d" x)', "(lambda () 1 2)"], no: ["(lambda)", "(lambda ())"] },
        "defun": { yes: ["(defun zz428-f1 () 1)", '(defun zz428-f2 () "d" (interactive) 1)', "(progn (defun zz428-f3 () 1 2 3) (zz428-f3))"], no: ["(defun zz428-f4 ())", "(defun)"] }, // (interactive) after the docstring
        "defvar": { yes: ["(defvar zz428-v1 1)", '(defvar zz428-v2 1 "d")'], no: ["(defvar zz428-v3)", "(defvar zz428-v4 1 2)"] }, // a docstring is a string
        "set!": { yes: ["(progn (defvar zz428-sv 0) (set! zz428-sv 2))"], no: ["(set!)", "(set! zz428-sv)", '(set! "zz428-sv" 1)'] }, // the name is a symbol
        "setq": { yes: ["(progn (defvar zz428-sq 0) (setq zz428-sq 3))"], no: ["(setq)", "(setq zz428-sq)"] },
        "when": { yes: ["(when t 1)", "(when t)", "(when t 1 2)"], no: ["(when)"] },
        "unless": { yes: ["(unless nil 1)", "(unless nil)"], no: ["(unless)"] },
        "return-from": { yes: ["(progn (defun zz428-r () (return-from zz428-r)) (zz428-r))", "(progn (defun zz428-r2 () (return-from any-name 7)) (zz428-r2))"], no: ["(return-from)", '(return-from "name")'] }, // the value is optional; the enclosing function, whatever the name
        "current-module": { yes: ["(current-module)"], no: ["(current-module 1)"] },
        "provide": { yes: ['(provide "zz428-feature")'], no: ["(provide)", "(provide 1)"] },
        "featurep": { yes: ['(featurep "zz428-feature")'], no: ["(featurep)", "(featurep 1)"] },
        "require": { yes: ['(require "zz428-feature")'], no: ["(require)", "(require 1)"] },
        "defmodule": { yes: ["(defmodule zz428/a 1)", "(defmodule zz428/b (export zz428-x) (defvar zz428-x 1))", "(defmodule zz428/c (defvar zz428-y 1))"], no: ["(defmodule)", "(defmodule zz428/d)"] }, // the export is optional
        "require-module": { yes: ['(require-module "editor/commands/describe" :as zz428d)', "(require-module editor/commands/describe :import (help-follow))", '(require-module "editor/commands/describe")'], no: ["(require-module)", "(require-module editor/commands/describe :import)"] }, // a symbol or a string; :as, :import
        "assert-type": { yes: ["(assert-type 1 number)", '(assert-type 1 number "m")'], no: ["(assert-type 1)"] }, // a third argument is not read
        "assert-error": { yes: ["(assert-error (zz428-no-such-symbol))"], no: ["(assert-error)", "(assert-error 1 2)"] }, // exactly one form
        "condition-case": { yes: ["(condition-case err 1 (error (e) e))", "(condition-case err (zz428-no-such-symbol) (error (m) m))", "(condition-case err (zz428-no-such-symbol) (t (m) m))"], no: ["(condition-case err 1)", "(condition-case (error (e) e) 1)"] }, // the variable, one body, the clauses
        "unwind-protect": { yes: ["(unwind-protect 1)", "(unwind-protect 1 2 3)"], no: ["(unwind-protect)"] },
        "dolist": { yes: ["(dolist (x (list 1 2)))", "(dolist (x (list 1 2)) x)"], no: ["(dolist)", "(dolist (x))"] },
        "and": { yes: ["(and)", "(and 1 2)"], no: [] },
        "or": { yes: ["(or)", "(or nil 2)"], no: [] },
      };
      expect(Object.keys(witnesses).sort()).toEqual([...THE_33].sort()); // every form has its rows
      const refused = (form: string): boolean => { const r = ev(ed, form); return typeof r === "string" && r.startsWith("ERROR "); };
      const wrong: string[] = [];
      for (const [name, { yes, no }] of Object.entries(witnesses)) {
        for (const form of yes) if (refused(form)) wrong.push(`${name}: the evaluator refuses ${form}`);
        for (const form of no) if (!refused(form)) wrong.push(`${name}: the evaluator evaluates ${form}`);
      }
      expect(wrong).toEqual([]);
      // the rows are not empty: each form that can be written wrong has a row that says so
      expect(Object.entries(witnesses).filter(([name, { no }]) => no.length === 0).map(([name]) => name).sort()).toEqual(["and", "or", "progn"]); // any number of forms
      // async-let is a form of the asynchronous evaluator only: there its signature holds, and a synchronous evaluation finds no such symbol
      const message = ev(ed, "(async-let ((a 1)) a)");
      expect(message).toEqual("ERROR UndefinedSymbol: Undefined symbol: async-let");
      const asyncEval = async (form: string): Promise<string> => {
        const result = await ed.getInterpreter().executeAsync!(form);
        return result._tag;
      };
      for (const form of ["(async-let ((a 1)) a)", "(async-let () 1)", "(async-let ((a 1)) 1 2)"]) expect({ form, answer: await asyncEval(form) }).toEqual({ form, answer: "Right" });
      for (const form of ["(async-let)", "(async-let 1 2)"]) expect({ form, answer: await asyncEval(form) }).toEqual({ form, answer: "Left" });
    } finally { fixture.dispose(); }
  });
});

describe("SPEC-428 S-2: the text of the manual", () => {
  test("S-2 the manual has an entry for 33 of the 33 forms and none is without one; the twenty-four of the node Special Forms have one (M6; #473 gave the twelve)", () => {
    // 51: the 45 of before, the five chapters #469 piece 2 adds (Strings and Arrays, Regular Expressions, JSON, Processes, Folds),
    // and the one #469 piece 3 adds (Confirmations); #473 adds entries to the node Special Forms and no chapter
    expect(MANUAL_READ.nodes).toBe(51);
    // #473: the twelve that had no entry (`and`, `assert-type`, `async-let`, `condition-case`, `dolist`, `let*`, `or`,
    // `return-from`, `unless`, `unwind-protect`, `when`, `while`) have one in the node Special Forms
    expect(WITH_ENTRY.length).toBe(33);
    expect(WITHOUT_ENTRY).toEqual([]);
    const specialForms = Object.entries(MANUAL_READ.entries).filter(([, entry]) => entry.node === "Special Forms").map(([name]) => name);
    expect(specialForms.sort()).toEqual(["and", "assert-type", "async-let", "cond", "condition-case", "defmacro", "defmodule", "defun", "defvar", "dolist", "if", "lambda", "let", "let*", "or", "progn", "quote", "require-module", "return-from", "set!", "unless", "unwind-protect", "when", "while"]);
    for (const name of specialForms) expect(WITH_ENTRY).toContain(name);
    // the six entries written by hand are what the oracle read
    expect(Object.keys(BY_HAND).sort()).toEqual(["assert-error", "defun", "quasiquote", "quote", "require-module", "setq"]);
    for (const [name, entry] of Object.entries(BY_HAND)) expect({ name, entry: MANUAL_READ.entries[name] }).toEqual({ name, entry });
  });

  test("S-2 describe-form-data answers the entry of each form that has one — its text without the margin, and its node — and neither for the others", async () => {
    const fixture = await open();
    try {
      for (const name of THE_33) {
        const data = formData(fixture.editor, name) as Record<string, unknown>;
        const entry = MANUAL_READ.entries[name];
        if (entry) {
          expect({ name, text: data.text, node: data.node }).toEqual({ name, text: entry.text, node: entry.node });
        } else {
          // the whole answer: nothing but the name, the kind and the signature (no text, no node, and no
          // word that the manual is not installed: it is)
          expect({ name, data }).toEqual({ name, data: { name, kind: "special-form", signature: SIGNATURES[name] } });
        }
      }
      // the six written by hand
      for (const [name, entry] of Object.entries(BY_HAND)) {
        const data = formData(fixture.editor, name) as Record<string, string>;
        expect({ name, text: data.text, node: data.node }).toEqual({ name, text: entry.text, node: entry.node });
      }
    } finally { fixture.dispose(); }
  });
});

describe("SPEC-428 S-3: the page of a special form", () => {
  test("S-3 (describe-function \"defun\") shows the page of the design of RFC-052, exactly", async () => {
    const fixture = await open();
    try {
      executeTlisp(fixture.editor, '(describe-function "defun")');
      expect(normal(helpText(fixture.editor)).split("\n")).toEqual([
        "Special form: defun",
        "",
        "(defun name params [docstring] [(interactive)] body...)",
        "",
        "Define a named function in the current environment.",
        "(defun square (x)",
        "  (* x x))",
        "(square 5)  ; => 25",
        "",
        // SPEC-434: the entry of defun ends with a line that sends to the entry of lambda
        "Its parameters are those of the ‘lambda’ form above.",
        "",
        "— Manual —  T-Lisp manual, node “Special Forms”",
      ]);
    } finally { fixture.dispose(); }
  });

  test("S-3 each of the 33 forms has a page: its title, its signature, the text of the manual and its node (or, before #473, the one line); the names of functions are in brackets", async () => {
    const fixture = await open();
    try {
      const wrong: string[] = [];
      const bracketed: { name: string; where: string }[] = [];
      for (const name of THE_33) {
        const shown = page(fixture.editor, `(describe-function "${name}")`).split("\n");
        // the title and the signature are compared as they are: the brackets of the signature are the notation
        // of an optional part; the rest of the page has the brackets of the names of functions taken off
        const lines = [...shown.slice(0, 3), ...shown.slice(3).map(withoutBrackets)];
        if (JSON.stringify(lines) !== JSON.stringify(expectedFormPage(name))) wrong.push(`${name}:\n${lines.join("\n")}`);
        for (const line of shown.slice(3)) for (const m of line.matchAll(/\[([a-zA-Z][-a-zA-Z0-9]*)\]/g)) bracketed.push({ name: m[1]!, where: `Special form: ${name}` });
      }
      expect(wrong).toEqual([]);
      // the text of the manual has the names of functions in brackets, as every text of a documentation
      // on a page has: two names, both in the example of progn; and, since #473, make-promise nine times
      // on the page of async-let (its text, its examples and the messages of their errors), json-encode
      // three times on the page of and and twice on the page of or (their text and their examples, which
      // tell the Boolean false from nil)
      const of473 = (name: string, where: string, times: number) => Array.from({ length: times }, () => ({ name, where }));
      expect(bracketed).toEqual([
        { name: "buffer-insert", where: "Special form: progn" },
        { name: "cursor-move", where: "Special form: progn" },
        ...of473("make-promise", "Special form: async-let", 9),
        ...of473("json-encode", "Special form: and", 3),
        ...of473("json-encode", "Special form: or", 2),
      ]);
      // #473: no form is without an entry now (before it: 21 with one, 12 without, and the page of `when` was the one
      // line `NO_ENTRY`); the page of `when` is the page of its entry
      expect(WITHOUT_ENTRY).toEqual([]);
      expect(page(fixture.editor, '(describe-function "when")')).toBe(expectedFormPage("when").join("\n"));
    } finally { fixture.dispose(); }
  });

  test("S-3 where main said that the form is not defined, or called it a function, the page is the page of the form", async () => {
    const fixture = await open();
    try {
      let changed = 0;
      for (const name of THE_33) {
        const before = MAIN_PAGE(`describe-function ${name} (a special form)`);
        const now = page(fixture.editor, `(describe-function "${name}")`);
        if (before !== now) changed++;
        if (name !== "current-module") expect(before).toBe(`Function: ${name}\n\n${name} is not defined.`);
      }
      expect(MAIN_PAGE("describe-function current-module (a special form)")).toBe("Function: current-module\n\n[current-module] ()\n\nNo documentation available");
      expect(changed).toBe(33);
      expect(page(fixture.editor, '(describe-function "current-module")')).toBe(expectedFormPage("current-module").join("\n"));
    } finally { fixture.dispose(); }
  });

  test("S-1 a name that is a property of every object (constructor, toString, __proto__) is no special form: the page says that it is not defined", async () => {
    const fixture = await open();
    try {
      for (const name of ["constructor", "toString", "__proto__", "hasOwnProperty", "valueOf"]) {
        expect({ name, data: formData(fixture.editor, name) }).toEqual({ name, data: null });
        expect({ name, page: page(fixture.editor, `(describe-function "${name}")`) }).toEqual({ name, page: `Function: ${name}\n\n${name} is not defined.` });
      }
    } finally { fixture.dispose(); }
  });

  test("S-3 a function, a variable or a macro bound under the name of a form does not take its place: at the head of a list the form runs, and the page is the page of the form", async () => {
    const fixture = await open();
    const ed = fixture.editor;
    try {
      expect(ev(ed, '(defun when (x) "A function under the name of a form." x)')).toBe("when");
      expect(ev(ed, "(when 1 2)")).toBe(2); // the form runs: the function under that name returns its argument
      expect((ev(ed, '(describe-function-data "when")') as { docstring: string }).docstring).toBe("A function under the name of a form.");
      expect(page(ed, '(describe-function "when")')).toBe(expectedFormPage("when").join("\n"));
      // a variable and a macro bound under the names of two other forms: the same
      expect(ev(ed, "(defvar cond 7)")).toBe(7); // defvar answers its value
      expect(ev(ed, "(defmacro quote (x) x)")).toBe("quote");
      // the forms still run at the head of a list: quote gives its argument unevaluated (the macro would
      // give the value of it), cond its clause
      expect(ev(ed, "(quote (+ 1 2))")).toEqual(["+", 1, 2]);
      expect(ev(ed, "(cond (t 5))")).toBe(5);
      for (const name of ["cond", "quote"]) expect({ name, page: page(ed, `(describe-function "${name}")`) }).toEqual({ name, page: expectedFormPage(name).join("\n") });
    } finally { fixture.dispose(); }
  });

  test("S-3 the brackets of the signature of a form are no reference: Tab and S-Tab find none on the page of defun; on the page of progn they walk the two names of its example, on the first character of each, and no other line; a reference whose brackets left its page is no error", async () => {
    const fixture = await open();
    const ed = fixture.editor;
    try {
      page(ed, '(describe-function "defun")');
      expect(ev(ed, `(buffer-line 2)`)).toBe("(defun name params [docstring] [(interactive)] body...)");
      // from the first line: a reference on the third line would be the next one
      executeTlisp(ed, "(cursor-move 0 0)");
      await ed.handleKey("Tab");
      expect({ cursor: ev(ed, "(list (cursor-line) (cursor-column))"), said: ev(ed, "(editor-status)") }).toEqual({ cursor: [0, 0], said: "No next reference" });
      executeTlisp(ed, "(cursor-move 5 0)");
      await ed.handleKey("Tab");
      expect({ cursor: ev(ed, "(list (cursor-line) (cursor-column))"), said: ev(ed, "(editor-status)") }).toEqual({ cursor: [5, 0], said: "No next reference" });
      executeTlisp(ed, "(cursor-move 0 0)");
      await ed.handleKey("\x1b[Z"); // S-Tab, as the terminal sends it
      expect({ cursor: ev(ed, "(list (cursor-line) (cursor-column))"), said: ev(ed, "(editor-status)") }).toEqual({ cursor: [0, 0], said: "No previous reference" });
      page(ed, '(describe-function "progn")');
      // Tab walks the references in order: the two names of the example, on their lines, and puts the cursor
      // on the first character of each name, two cells inside the example (round 1 of the grading: it
      // used to go to the second cell of the line whatever the place of the brackets)
      const cursor = (): unknown => ev(ed, "(list (cursor-line) (cursor-column))");
      await ed.handleKey("Tab");
      expect(cursor()).toEqual([7, 4]);
      expect(ev(ed, "(symbol-at-point)")).toBe("buffer-insert");
      await ed.handleKey("Tab");
      expect(cursor()).toEqual([8, 4]);
      expect(ev(ed, "(symbol-at-point)")).toBe("cursor-move");
      await ed.handleKey("Tab");
      expect({ cursor: cursor(), said: ev(ed, "(editor-status)") }).toEqual({ cursor: [8, 4], said: "No next reference" });
      await ed.handleKey("\x1b[Z"); // S-Tab, as the terminal sends it
      expect(cursor()).toEqual([7, 4]);
      // on a page whose references begin at the first cell, Tab lands where it did before
      page(ed, '(describe-function "help-follow")');
      await ed.handleKey("Tab");
      expect(cursor()).toEqual([2, 1]);
      expect(ev(ed, "(symbol-at-point)")).toBe("help-follow");
      // a page that changed after its references were read: the brackets are gone from the line of a
      // reference, and Tab does not fail — the cursor goes to the line, at the first cell its text still
      // has (round 2 of the grading: a valid pattern that matches nothing is an empty list)
      page(ed, '(describe-function "progn")');
      expect(ev(ed, '(buffer-line 7)')).toBe('  ([buffer-insert] "Hello")');
      executeTlisp(ed, '(progn (buffer-set-read-only nil "*Help*") (buffer-delete-range 7 0 7 100000))');
      expect(ev(ed, "(buffer-line 7)")).toBe("");
      executeTlisp(ed, "(cursor-move 0 0)");
      await ed.handleKey("Tab");
      // the line is empty now: its only cell is the first
      expect(cursor()).toEqual([7, 0]);
      expect(ev(ed, "(editor-status)")).not.toContain("hashmap");
    } finally { fixture.dispose(); }
  });

  test("S-3 Tab, then Enter, on a name in brackets in the text of the manual follows to the page of that function; l comes back to the page of the form, and r goes to the page again", async () => {
    const fixture = await open();
    const ed = fixture.editor;
    try {
      // progn: its example names two functions of the editor, which the page puts in brackets
      const lines = page(ed, '(describe-function "progn")').split("\n");
      expect(lines.slice(7, 9)).toEqual(["  ([buffer-insert] \"Hello\")", "  ([cursor-move] 0 0))"]);
      for (const name of ["buffer-insert", "cursor-move"]) expect({ name, aFunction: ev(ed, `(if (describe-function-data "${name}") t nil)`) }).toEqual({ name, aFunction: true });
      // the keys alone: Tab puts the cursor on the name, Enter follows it
      await ed.handleKey("Tab");
      await ed.handleKey("Enter");
      expect(normal(helpText(ed)).split("\n")[0]).toBe("Function: buffer-insert");
      // the page of the function in the history too: l comes back to the page of the form, r returns
      await ed.handleKey("l");
      expect(withoutBrackets(normal(helpText(ed)))).toBe(expectedFormPage("progn").join("\n"));
      await ed.handleKey("r");
      expect(normal(helpText(ed)).split("\n")[0]).toBe("Function: buffer-insert");
      await ed.handleKey("l");
      expect(withoutBrackets(normal(helpText(ed)))).toBe(expectedFormPage("progn").join("\n"));
    } finally { fixture.dispose(); }
  });
});

describe("SPEC-428 S-2: the manual is not installed", () => {
  /** The answer of a primitive (an Either) as a plain value. */
  const plain = (value: unknown): unknown => {
    if (value === null || value === undefined || typeof value !== "object") return value;
    const x = value as { type?: string; value?: unknown; _tag?: string; right?: unknown; left?: unknown };
    if (x._tag === "Left") return { ERROR: String((x.left as { message?: string })?.message) };
    if (x._tag === "Right") return plain(x.right);
    if (x.type === "hashmap" && x.value instanceof Map) return Object.fromEntries([...x.value.entries()].map(([k, v]) => [k, plain(v)]));
    if (x.type === "nil") return null;
    if ("value" in x) return x.value;
    return value;
  };
  /** The describe primitives over an access of this test: two names are reached, and the manual answers what MANUAL says. */
  const opsOver = (manual: (manual: string) => string | undefined) => {
    const macro = { type: "macro", name: "zz-428-m", docstring: "D.", parameters: ["x"] } as unknown as TLispValue;
    const bare = { type: "macro" } as unknown as TLispValue; // no name, no docstring, no parameters
    const empty = { type: "macro", docstring: "" } as unknown as TLispValue; // a docstring with no word in it is no docstring
    const ops = createDescribeOps({
      getKeyMappings: () => new Map(),
      resolveCallable: (name: string) => (name === "zz-428-m" ? { value: macro, moduleName: "zz/m" } : name === "zz-428-bare" ? { value: bare } : name === "zz-428-empty" ? { value: empty } : name === "key-bind" ? { value: { type: "function", name: "key-bind" } as unknown as TLispValue } : undefined),
      // the two members of the access since SPEC-426 (the help has its own resolver, and writes a path as
      // the page does): no function is defined under a name of this test, and a path is written as it is
      resolveDefined: () => undefined,
      displayPath: (location: string) => location,
      collectVisibleGlobalBindings: () => new Map(),
      globalEnv: new TLispEnvironmentImpl(),
      getMode: () => "normal",
      getCurrentMajorMode: () => "fundamental",
      listModules: () => [],
      manualText: manual,
    });
    return ops.get("describe-form-data")!;
  };

  test("S-2 without the manual: the kind and the signature of a form, no text and no node, and `manual` not-installed; the T-Lisp manual is the one asked for", () => {
    const asked: string[] = [];
    const data = opsOver((manual) => { asked.push(manual); return undefined; });
    const notInstalled = { manual: "not-installed" };
    expect(plain(data([createString("defun")]))).toEqual({ name: "defun", kind: "special-form", signature: SIGNATURES["defun"], ...notInstalled });
    expect(plain(data([createString("when")]))).toEqual({ name: "when", kind: "special-form", signature: SIGNATURES["when"], ...notInstalled });
    expect(asked).toEqual(["tlisp", "tlisp"]);
  });

  test("S-2 the page of a form when the manual is not installed says that the manual is not installed, for a form the manual has an entry for and for one it has none; never that the manual has no entry", async () => {
    const fixture = await open();
    const ed = fixture.editor;
    try {
      // the primitive of this editor is replaced by one whose manual cannot be read: what the source of
      // an installation without the manual answers
      const data = opsOver(() => undefined);
      (ed.getInterpreter() as unknown as { defineBuiltin(name: string, fn: unknown): void }).defineBuiltin("describe-form-data", data);
      const line = "The T-Lisp manual is not installed on this editor: it cannot show the entry of this form.";
      expect(page(ed, '(describe-function "defun")')).toBe(`Special form: defun\n\n${SIGNATURES["defun"]}\n\n${line}`);
      expect(page(ed, '(describe-function "when")')).toBe(`Special form: when\n\n${SIGNATURES["when"]}\n\n${line}`);
      expect(page(ed, '(describe-function "when")')).not.toContain(NO_ENTRY);
      // a function and a name nowhere: their pages as before
      expect(page(ed, '(describe-function "no-such-name-428")')).toBe("Function: no-such-name-428\n\nno-such-name-428 is not defined.");
    } finally { fixture.dispose(); }
  });

  test("S-2 a macro is answered without the manual: its name, its signature, its docstring and its module; a macro that keeps nothing but its kind, or a docstring with no word in it, answers its name and an empty parameter list", () => {
    const data = opsOver(() => undefined);
    expect(plain(data([createString("zz-428-m")]))).toEqual({ name: "zz-428-m", kind: "macro", signature: "zz-428-m (x)", text: "D.", module: "zz/m" });
    expect(plain(data([createString("zz-428-bare")]))).toEqual({ name: "zz-428-bare", kind: "macro", signature: "zz-428-bare ()" });
    expect(plain(data([createString("zz-428-empty")]))).toEqual({ name: "zz-428-empty", kind: "macro", signature: "zz-428-empty ()" }); // no text: the docstring is empty
    for (const name of ["key-bind", "zz428-nowhere", ""]) expect({ name, data: plain(data([createString(name)])) }).toEqual({ name, data: null });
  });
});

describe("SPEC-428 S-7 and S-8: a program reads the page; the other pages do not change", () => {
  test("S-7 help-function-text answers the page of a form with an entry, of a form without one, and changes no buffer, no mode and no cursor", async () => {
    const fixture = await open();
    const ed = fixture.editor;
    try {
      executeTlisp(ed, '(describe-function "help-follow")');
      executeTlisp(ed, "(cursor-move 2 1)");
      const before = state(ed);
      for (const name of ["defun", "when", "setq"]) {
        expect({ name, text: ev(ed, `(${D}/help-function-text "${name}")`) }).toEqual({ name, text: expectedFormPage(name).join("\n") });
        expect({ name, state: state(ed) }).toEqual({ name, state: before });
      }
    } finally { fixture.dispose(); }
  });

  test("S-8 the page of apropos-documentation for `form` is the record of main and fourteen rows (the row of eval-defun and that of the interaction mode are the two of #805) (those of the three functions whose docstring this change rewrote, those of the five names of #435 whose docstring holds the word, that of help-references-list, which SPEC-445 added, those of the two functions of the REPL, #393, whose docstring holds the word, and that of reload-module, #406, whose docstring holds the word), without the row of describe-binding-line (SPEC-445 removed the function)", async () => {
    const fixture = await open();
    try {
      const ed = fixture.editor;
      // each of the three docstrings now names the special form, and so has the word `form`
      // SPEC-435: the docstring of each of its five names holds the word too; the row is the name and its first line
      const docPage = page(ed, `(editor/commands/describe/apropos-documentation-run "form")`).split("\n");
      const mainDocPage = MAIN_PAGE("apropos-documentation-run form").split("\n");
      // #393: the two rows of the REPL are the last two: each its name and the first line of its docstring, opened
      // by the empty line that ends the row before (the record ends with the row before them, without that line)
      // #406: the row of reload-module is the last, after the two of the REPL (its docstring holds the word too)
      // #851: the row of the major mode datatable is the last, after the interaction mode (its doc holds the word
      // in "the line format"): the tail of the page is nine lines
    // #852: the doc of that mode names the filter and its two keys now ("the line format" is still the word of the row)
      expect(docPage.splice(-9)).toEqual([
        "", "[reload-module]  (function)",
        "  Load the module NAME again into the running editor, from the file PATH. Without PATH, from the file the module was loaded from; in a binary, when that is not a file on the disk, from the first file of the module that the loader finds there. The new definitions take effect at once; a defvar keeps its value; a form that fails leaves the module as it was. With NAME nil, the module is the one the file PATH declares. Answers t; an error of the file is signaled with its place. Without NAME, in a T-Lisp file buffer: the same as SPC l r.",
        // #805: the doc of the interaction mode holds the word too, and sorts after the functions
        "", "[lisp-interaction]  (major-mode)",
        "  T-Lisp interaction (the *scratch* buffer): C-j prints the value of the form before the point into the buffer; the defun at the point is evaluated by C-M-x, and in a buffer of any mode by SPC e f.",
        // #851: the doc of the major mode datatable holds the word too (in "the line format"), and sorts after it
        "", "[datatable]  (major-mode)",
      "  The datatable of the Markdown files: one list of the headings that carry a state tag, sorted by state then by file, in the line format. j and k move by task, Enter opens the file of the task under the cursor on its heading, Tab shows it in the other window, / asks a match string over the tags in the minibuffer and the view shows only the rows it keeps, the backslash clears the filter, t asks the tags of the task under the cursor in the minibuffer and Enter writes them to the line of its heading, x marks a task and X unmarks it (with tasks marked, t edits every marked task), R asks for a destination in the minibuffer, a file of the set or a heading of one, and Enter moves the task under the cursor, with everything under it, to that file (with tasks marked, every marked task moves), g reads the files again, ? shows every key, q closes the view.",
      ]);
      expect(docPage.splice(-6)).toEqual([
        "", "[tlisp-repl-eval-at-point]  (function)",
        "  Evaluate the enclosing top-level form and show its result in *tlisp-repl*, in a buffer whose major mode is lisp and not in the REPL.", // (RFC-054, #447: the same line without "Bound to SPC l l", which the page shows under Key bindings)
        "", "[tlisp-repl-enter]  (function)",
        "  Evaluate the form typed at the prompt when it is complete and print its value under it; add a line when it is not.",
      ]);
      const docRows = new Map([
        ["[help-function-text]", "  Return the text of the page of NAME. For a function: its signature, its docstring, its"],
        // SPEC-426 wrote the docstring of describe-function again: its source is the definition that runs, which the key s opens
        ["[describe-function]", "  Show the signature, docstring, the definition that runs with where it is,"],
        // SPEC-445 (#445) wrote the docstring of help-detect-references again, and added help-references-list
        ["[help-detect-references]", "  Scan the current *Help* buffer for the names in brackets; store in"],
        ["[help-references-list]", "  The references of the page shown in *Help*, as its keys Tab and S-TAB walk"],
        ["[eval]", "  Evaluate FORM in the global environment and give its value: FORM is data, as a quoted form or the result of read-from-string gives it. A variable that a let or a function binds around the call is not seen; a variable of the global scope is. An error made in the form is signalled; one the evaluator locates, a symbol that is not defined, carries the place the form has in its source, when the form keeps it. A return-from in the form returns from the function around the call."],
        ["[read-from-string]", "  Read the first form of STRING and give it as data, as a quoted form gives the form it quotes; the text after the first form is ignored. An error is signalled when the first form does not read and when STRING holds no form. The form keeps its place in STRING: an error the evaluator locates, a symbol that is not defined, made in it when it is given to eval, names its line and its column."],
        ["[expand-macro-call]", "  Run once the macro bound to the head of FORM on the arguments of the form, not evaluated, and give the expansion in a list of one element. Give nil when FORM is not a list, when the list is empty and when its head is bound to no macro in the global environment. An error made by the macro is signalled. macroexpand-1 and macroexpand are written in T-Lisp over this primitive."],
        ["[macroexpand-1]", "  Give FORM expanded once by the macro bound to its head. The arguments of the macro are not"],
        ["[macroexpand]", "  Give FORM expanded by the macro bound to its head, then by the macro bound to the head of that"],
        // #805: the docstring of eval-defun holds the word `form`
        ["[eval-defun]", "  Evaluate the top-level form at or before the point. The form is evaluated under the file of the buffer as its source name; when it fails, the status line and *Messages* say the error and, when the evaluator located it, its place in the buffer (the file, the line and the column), as the REPL does. When no form is at the point, the status line says so."],
      ]);
      const rowNames = [...docRows.keys()];
      expect({ rowsReadOneByOne: rowNames.length, rowsOfTheReplAbove: 2, rowsBeyondTheRecord: rowNames.length + 2 }).toEqual({ rowsReadOneByOne: 10, rowsOfTheReplAbove: 2, rowsBeyondTheRecord: 12 }); // the count of the title
      // SPEC-445: describe-binding-line is gone (the page of the mode writes its rows another way); its row
      // is on the record and not on the page
      expect({ onMain: mainDocPage.some((l) => isRowOf(l, "[describe-binding-line]")), onPage: docPage.some((l) => isRowOf(l, "[describe-binding-line]")) }).toEqual({ onMain: true, onPage: false });
      // #447 (RFC-054, R3): three rows of the record say where their command is bound; the page says it no more
      const rewritten: [string, string][] = [
        ["M-c calls walk forward word by word. Bound to M-c.", "M-c calls walk forward word by word."],
        ["(Emacs M-u semantics). Point lands after the transformed word. Bound to M-u.", "(Emacs M-u semantics). Point lands after the transformed word."],
        ["(Emacs M-l semantics). Point lands after the transformed word. Bound to M-l.", "(Emacs M-l semantics). Point lands after the transformed word."],
      ];
      for (const [onMain, onPage] of rewritten) expect({ onMain: mainDocPage.includes(onMain), onPage: docPage.includes(onPage) }).toEqual({ onMain: true, onPage: true });
      const asOnMain = (lines: string[]): string[] => lines.map((line) => rewritten.find(([, onPage]) => line === onPage)?.[0] ?? line);
      // #447 (RFC-054, R2): two rows of file-ops named an issue, a decision and a review; their lines are laid out
      // another way now, so each row is read by its words
      const flat = (lines: string[]): string => lines.join(" ").replace(/\s+/g, " ");
      const rowText = (page: string[], name: string): string => {
        const at = page.findIndex((l) => isRowOf(l, name));
        if (at < 0) return "";
        let end = at + 1;
        while (end < page.length && page[end] !== "" && !page[end]!.startsWith("[")) end++;
        return flat(page.slice(at, end));
      };
      const r2 = [
        ["[file-ops-yes-no-table]", "HELP2, the user's decision 7", "open with an EMPTY input, where Enter on the empty input cancels"],
        ["[file-ops-destructive-p]", "(#361): /, $HOME, and the process working directory. Two comparisons; either is enough (#376)", "three protected trees: /, $HOME, and the process working directory. Two comparisons; either is enough"],
      ] as const;
      for (const [name, onMain, onPage] of r2) {
        expect({ name, onMain: rowText(mainDocPage, name).includes(onMain), onPage: rowText(docPage, name).includes(onPage), stillSays: /#[0-9]{2,}|HELP2/.test(rowText(docPage, name)) }).toEqual({ name, onMain: true, onPage: true, stillSays: false });
      }
      // without the eleven rows (and that one on the record), without the two rows read by their words, and with
      // those three as the record has them, the page is the record of main
      // (#447: the rows of OF_447 are read apart by the test after this one)
      // (#851: the tail of the page — the datatable row after the interaction mode — is spliced away above, with
      // the rows of #406 and #805; the record side has the two and lacks the datatable row: they are cut here)
      const R2_ROWS = ["[file-ops-yes-no-table]", "[file-ops-destructive-p]", ...rowsOf447(mainDocPage)];
      // #851: four functions of the piece whose docstring holds the word too (in "the line format"); each is named
      // with its first line as the docRows rows are
      const rows851 = new Map([
        ["[markdown-datatable]", "  Show a view of the datatable. The command asks which view to open, in the minibuffer, with completion over the views defined (the default view first); Enter with nothing typed opens the default view: one list of the headings of the folders that carry a state tag, sorted by state then by file, each row in the line format with its title wrapped. The view tasks is a view of one block; a view defined in the init file with markdown-datatable-define-view is a list of blocks, each with its header and its count when the view has two or more, and opens in its own buffer, *Datatable: name*. The files are read from the disk. Until the folders are set, the datatable follows the journal of the editor (markdown-journal-dir). Its keys take over the buffer: j and k move by task, Enter opens the file of the task under the cursor on its heading, Tab shows it in the other window, ? shows every key, q closes the view. The folders are set with markdown-datatable-folders-set and the state tags with markdown-datatable-state-tags-set."],
        ["[markdown-datatable-states]", "  The state tags in force: markdown-datatable-state-tags, as the scanner, the order of the view and the line format read it. The list comes through markdown-datatable-state-tags-set alone, which refuses what is not names a tag can spell, each once."],
        ["[markdown-datatable-scan-folders]", "  Read the Markdown files of FOLDERS from the disk and give their tasks: every heading that carries a state, each with its file (the path as the system names it), in the order of the folders and of their files. The scanner, the order of the view and the line format read the list of the state tags through one reader (markdown-datatable-states)."],
        // SPEC-863 (the row engine, piece 1): the one function of the engine whose docstring holds the word too (in "the line format")
        ["[rows-row-lines]", "  The lines of a row in a text of WIDTH cells, under the line format: BANDS (rows-state-band, rows-file-band; a band that is nil leaves no gap), its TITLE, its TAGS as names (flush right) and whether it is MARKED (a star in the first cell). The first line holds the bands and the first line of the title, with the tags flush right; the lines after hold the rest of the title, indented under the title column. When the tags leave no cell for the title on the first line, the first line holds the bands and the tags from the title column, and the whole title wraps on the lines after."],
        ["[markdown-datatable-row-lines]", "  The lines of the row of TASK in a text of WIDTH cells, under the line format. The first line holds the bands and the first line of the title, with the tags flush right; the lines after hold the rest of the title, indented under the title column. When the tags leave no cell for the title on the first line, the first line holds the bands and the tags from the title column, and the whole title wraps on the lines after."],
        // SPEC-863 (the occur face, piece 2): the docstring of occur names the line format now; its row is the name and its first line (the mode `occur`, whose doc holds the word too, is hidden by the search when the function of the same name is matched)
        ["[occur]", "  Show all lines matching PATTERN in the `*Occur*` buffer, one row by line in the line format: the name of its file in its band, the number of the line right-aligned in its band, the text on one column. The first line names the count of the rows, the pattern and the buffer. Press Enter on a match to go back to its line in the buffer searched, on the column of the match. Its keys are those of a list of rows (q closes the list, g runs the search again, x marks a row). Calling `occur` again with a new pattern refreshes the same `*Occur*` buffer in place. An empty PATTERN reuses the last search pattern."],
        // SPEC-863 (the search results, piece 3): the command of the face and the door of the project search, whose docstrings hold the word too (in "the line format"; the mode `search-results`, whose doc holds the word, is hidden by the function of the same name). Round 3-1: the docstring of the command says what it does with no list open (the question of the door opens), where it told another behaviour
        ["[search-results]", "  Search the files of the project for PATTERN and list the matches in `*Search Results*`, one row by match in the line format: the path of the file relative to the root of the project in its band, the number of its line right-aligned in its band, the text on one column. The first line names the count, the pattern and the root. Press Enter on a match to go to its line in its file, at its first character that is no blank. Its keys are those of a list of rows (q closes the list, g runs the search again, x marks a row). With the list open, the search is run again with the pattern of the list, as g does. With no list open, the question of the project search opens, as the door SPC p s opens it: the pattern is asked, and Enter hands it to the command `project-search-cmd`, which makes the list. `search-results` is kept for the configs, which call it by name."],
        ["[project-search-cmd]", "  Search project files for PATTERN. The matches are listed in the buffer *Search Results*, a list of the rows of the engine of the rows (the face editor/commands/search-results): one row by match, in the line format. With no match, no list is made."],
        // #839 p3 item 7: the two commands of the piece, whose docstring holds the word too
        ["[eval-region]", "  Evaluate the selection of the visual state as T-Lisp, as if from the file of the buffer: the forms run one after the other, and the value of the last is said on the status line. When a form fails, the status line says the error and, in a buffer that has a file, its place in the buffer, and the forms before it ran. A region that holds no form says so, and so does a call made with no selection. The buffer, the selection and the cursor do not change."],
        ["[load-file]", "  Load the file PATH into the editor from the disk, without opening it: the forms of the file run one after the other, as if from the file, and the status line says that it is loaded. When a form fails, the status line says the error and its place. A file that is not there, a file that is not a text file and a file that a buffer holds with changes that are not saved are refused (a buffer is known by the file its name denotes, whatever the spelling of the path), and the status line says why. The forms run under the path of the file. Without PATH the file is asked for in the minibuffer, with the folder of the current buffer already in the prompt."],
        // #931 (the word completion outside the buffers of T-Lisp): the source of the words, whose docstring holds the word too (in "the list form")
        ["[cap-source-words]", "  Answer the words of the buffer that complete TEXT, as the list form of the dynamic abbreviation of Emacs does: the words that BEGIN with TEXT, the case ignored, and are longer than it, each once in the order of the buffer from its first line down, shown as it is written the first time (two spellings of one word are one row). The answer is (start end table), a table the source matched itself, empty when no word completes TEXT. Answers nil in a buffer of T-Lisp, where the source of the callables answers instead."],
      ]);
      for (const [name, doc] of rows851) {
        const at = docPage.findIndex((l) => isRowOf(l, name));
        expect({ name, inThePage: at >= 0 }).toEqual({ name, inThePage: true }); // a row the page has more
        expect({ name, firstLines: docPage.slice(at, at! + 2) }).toEqual({ name, firstLines: [`${name}  (function)`, doc] });
      }
      expect({ same: asOnMain(withoutRows(docPage, [...rowNames, ...R2_ROWS, ...rows851.keys(), "[datatable]"])).join("\n") === withoutRows(mainDocPage, [...rowNames, ...R2_ROWS, "[describe-binding-line]", "[reload-module]", "[lisp-interaction]"]).join("\n") }).toEqual({ same: true });
      for (const [name, doc] of docRows) {
        const at = docPage.findIndex((l) => isRowOf(l, name));
        expect({ name, inThePage: at >= 0, onMain: mainDocPage.some((l) => isRowOf(l, name)) }).toEqual({ name, inThePage: true, onMain: false }); // a row the page has more
        expect({ name, firstLines: docPage.slice(at, at! + 2) }).toEqual({ name, firstLines: [`${name}  (function)`, doc] });
      }
    } finally { fixture.dispose(); }
  });

  test("S-8 of the 47 pages of the record of main, 45 are pages of this code: the 33 pages of the forms, three pages of apropos, the page of helpgrep-run defun change (SPEC-433 added lines to the manual above its matches); the page of help-follow without the Source section SPEC-426 gives it and without the two sentences SPEC-445 gave its docstring, and the eight others, are the record; the two pages of the mode are no page of this code (SPEC-445)", async () => {
    const fixture = await open();
    try {
      const ed = fixture.editor;
      /** The call that made the page of a label of the record (GRADE/428/probe/pages.test.ts). */
      const callOf = (label: string): string => {
        const head = label.split(" ")[0]!;
        const rest = label.slice(head.length + 1);
        // the name ends before a note of the label: " (…)" or ", …"
        const name = rest.split(/,| \(/)[0]!.trimEnd();
        if (head === "describe-function") return `(describe-function "${name}")`;
        if (head === "describe-variable") return `(describe-variable "${name}")`;
        if (head === "describe-key") return `(editor/commands/describe/describe-key "${name}")`;
        if (head === "describe-mode") return rest === "(the current mode)" ? "(describe-mode)" : `(describe-mode "${name}")`;
        return `(${D}/${head} "${name}")`;
      };
      const labels = Object.keys(PAGES_OF_MAIN);
      expect(labels.length).toBe(47);
      // Since SPEC-445 the page of the mode is the page of the buffer that is current and `describe-mode`
      // takes no argument: the two pages of the mode of the record are no page of this code (the page of this
      // code is pinned by test/unit/mode-page-445.test.ts)
      const NOT_OF_THIS_CODE = ["describe-mode (the current mode)", "describe-mode help"];
      expect(labels.filter((label) => NOT_OF_THIS_CODE.includes(label))).toEqual(NOT_OF_THIS_CODE);
      /** The pages of a function that is no special form (their title is `Function: …`), which #426 gives another Source section. */
      const ofAFunction = (label: string): boolean => label.startsWith("describe-function ") && !label.endsWith("(a special form)");
      const changed: string[] = [];
      const same: string[] = [];
      for (const label of labels) {
        if (NOT_OF_THIS_CODE.includes(label)) continue;
        // SPEC-426: a page of a function shows the definition that runs under one line of Source, which carries its
        // location (the witness): without its Source section the rest of the page is the record
        let text = page(ed, callOf(label));
        let sameAsMain = text === MAIN_PAGE(label);
        if (ofAFunction(label) && text.includes("— Source —")) {
          // the page of a definition a module holds (`page` makes the line of the file anonymous: `<line>`)
          expect(text).toMatch(/^— Source —  commands\/describe\.tlisp:<line>$/m);
          // SPEC-445: the docstring of help-follow has two sentences more; they are cut exactly
          if (label === "describe-function help-follow") text = withoutFollowDocstringOf445(text);
          // (RFC-054, M10: the page of a function that is no special form — this branch — says its module once, in
          // the line of its signature: what changed is read by moduleOnceOnThePage, and the rest of the page is
          // the rest of the record)
          // (and round 1 of the repair of the run, R3: the first sentence of shell-start on its page, read by sentenceOfShellStart)
          const ofMain = sentenceOfShellStart(moduleOnceOnThePage(MAIN_PAGE(label), text), text);
          sameAsMain = withoutSourceSection(text.split("\n")).join("\n") === withoutSourceSection(ofMain.split("\n")).join("\n");
        } else if (label === "apropos-documentation-run terminal") {
          // SPEC-436: the docstring of shell-active-terminal-id said that boundp is not a builtin; #436 made it one,
          // and the sentence was corrected in shell.tlisp. Without the row of that function the page is the record; the
          // row is read apart: whole, against the docstring of the source
          const row = "[shell-active-terminal-id]";
          const live = text.split("\n");
          // (and round 1 of the repair of the run, R3: the first sentence of shell-start on the page, read by sentenceOfShellStart)
          const record = sentenceOfShellStart(MAIN_PAGE(label), live.join("\n")).split("\n");
          expect(withoutRows(live, [row, ...rowsOf447(record), ...ROWS_OF_681, ...ROWS_OF_811B, ...ROWS_OF_811C, ...ROWS_OF_811D, ...ROWS_OF_839_I6, ...ROWS_OF_811F]).join("\n")).toBe(withoutRows(record, [row, ...rowsOf447(record), ...ROWS_OF_681, ...ROWS_OF_811B, ...ROWS_OF_811C, ...ROWS_OF_811D, ...ROWS_OF_839_I6, ...ROWS_OF_811F]).join("\n"));
          // (#811 piece 1b: its three rows are on the page, each read by name — a page without one of them is not the page of this code)
          for (const added of ROWS_OF_811B) expect(live.some((line) => isRowOf(line, added)), `the page holds ${added}`).toBe(true);
          // (#811 piece 2: its five rows are on the page, each read by name)
          for (const added of ROWS_OF_811C) expect(live.some((line) => isRowOf(line, added)), `the page holds ${added}`).toBe(true);
          // (#811 piece 3: its row is on the page, read by name)
          for (const added of ROWS_OF_811D) expect(live.some((line) => isRowOf(line, added)), `the page holds ${added}`).toBe(true);
          // (#811 piece 5: its four rows are on the page, each read by name)
          for (const added of ROWS_OF_811F) expect(live.some((line) => isRowOf(line, added)), `the page holds ${added}`).toBe(true);
          expect(MAIN_PAGE(label).includes("[agent-of-terminal]")).toBe(false);
          const at = live.findIndex((line) => isRowOf(line, row));
          const atRecord = record.findIndex((line) => isRowOf(line, row));
          // the row of the page is the header and the three lines of the docstring, WRITTEN here (never read from
          // shell.tlisp: a mutation written into that file would make the row pass); the page indents the first line
          // by two spaces. The record holds the first line as it is and the OLD last line
          const docstring = [
            // (#447, RFC-054: the same description without the reference to the issue and the file)
            "The active terminal id (nil when not in terminal mode), for the code that",
            "renders and resizes the terminal. The variable lives in the module of the",
            "shell, and the editor calls this function instead of reading it.",
          ];
          expect({ row: live.slice(at, at + 4), firstLineOfTheRecord: record[atRecord + 1], lastLineOfTheRecord: record[atRecord + 3] }).toEqual({ row: [`${row}  (function)`, `  ${docstring[0]!}`, docstring[1]!, docstring[2]!], firstLineOfTheRecord: "  The active terminal id (nil when not in terminal mode) — TS-side hook for", lastLineOfTheRecord: "a builtin here, so TS must call this instead of reading the variable." });
          sameAsMain = true;
        } else if (label === "apropos-run window") {
          // #447 (RFC-054): the row of balance-windows no longer names two changes; without that row the page is the record
          // #851: the row its command adds is cut the same way
          const record = MAIN_PAGE(label).split("\n");
          sameAsMain = withoutRows(text.split("\n"), [...rowsOf447(record), ...ROWS_OF_851, ...ROWS_OF_863, ...ROWS_OF_839_I6]).join("\n") === withoutRows(record, [...rowsOf447(record), ...ROWS_OF_851, ...ROWS_OF_863, ...ROWS_OF_839_I6]).join("\n");
        } else if (label === "describe-variable help-buffer-name (a variable of a module)") {
          // #447 (RFC-054): the reference the docstring of help-return-id carried is a comment above its definition now.
          // The page ends with the first line of the form that follows the definition: the record holds the head of
          // that defvar, the page holds the comment. With the head in its place the page is the record
          sameAsMain = text.replace(/\n;; #375\./, "\n(defvar help-return-id nil") === MAIN_PAGE(label);
        } else {
          // (RFC-054, round 1 of the repair of the run, R3: the first sentence of shell-start, which a page of apropos
          // shows, no longer says M-x finds the command; the sentence is read by sentenceOfShellStart, and the rest
          // of the page is the rest of the record)
          sameAsMain = text === sentenceOfShellStart(MAIN_PAGE(label), text);
        }
        (sameAsMain ? same : changed).push(label);
      }
      const ofAForm = (label: string): boolean => label.endsWith("(a special form)");
      expect(changed.filter(ofAForm).length).toBe(33);
      // SPEC-433: lines were added to tlisp.texinfo above the four matches of `defun` that the page of `helpgrep-run defun`
      // shows. Their text is the same; their line numbers moved, so that page is the record no more.
      // SPEC-426: the page of help-follow is the record without its Source section (SPEC-445: and without the two
      // sentences of its docstring), and is counted with the pages that are the record
      expect(changed.filter((label) => !ofAForm(label)).sort()).toEqual(["apropos-documentation-run form", "apropos-run describe", "apropos-run form", "helpgrep-run defun"]);
      expect(same.length).toBe(8); // the seven others and help-follow; the two pages of the mode are not compared (one of the ten of main was "describe-mode help")
      expect(same).toContain("describe-function help-follow");
      // SPEC-433: and by its four line numbers only: with "file:NNN:" cut to "file:", the page is the record
      const withoutLineNumbers = (text: string): string => text.replace(/:\d+(?=:)/g, "");
      // #641: the search of the page reaches three rows of the shell: shell-start (its docstring says how to come
      // back), shell-exit (it says that the terminal keeps running) and shell-resume (new). Without the three the
      // page is the record.
      const rowsOf641 = ROWS_OF_681;
      const liveDefun = withoutRows(page(ed, callOf("helpgrep-run defun")).split("\n"), rowsOf641).join("\n");
      const recordDefun = withoutRows(MAIN_PAGE("helpgrep-run defun").split("\n"), rowsOf641).join("\n");
      // #805: three lines of the manual hold the word now (the two items that name eval-defun and the
      // line of the chapter of evaluation); they are read apart, and the rest of the page is the record
      const theThreeOf805 = (t: string): string => t
        .replace("tmax.texinfo: Evaluate the top-level form at the cursor (@code{eval-defun}): the form\n", "")
        .replace("tmax.texinfo: Evaluate the top-level form at the cursor (@code{eval-defun}): the form\n", "")
        .replace("tmax.texinfo: top-level form at the cursor by @kbd{SPC e f} (@code{eval-defun});\n", "")
        .replace("tmax.texinfo: @samp{eval-defun: no-top-level-form-at-point}.\n", "")
        .replace(/\ntlisp\.texinfo: @code\{eval-last-sexp\}, @code\{eval-defun\} and @code\{eval-print-last-sexp\}[^\n]*/, "");
      // #839 p3: three lines more hold the word (the paragraph on the names of the session in the section of the
      // completion at point; the entry of session-defined-names in the reference and the line after its first):
      // read apart the same way, and the count of the page says the three
      const theThreeOf839p3 = (t: string): string => t
        .replace("tmax.texinfo: of the REPL, run by @code{eval-buffer} or @code{eval-defun}, or by your\n", "")
        .replace("tlisp.texinfo: environment: what an evaluation bound there --- a @code{defun}, a\n", "")
        .replace(/\ntlisp\.texinfo: @code\{eval-buffer\} or @code\{eval-defun\}, or by the init file\.  A builtin/, "")
        .replace("tmax.texinfo: @code{eval-buffer} or @code{eval-defun}, or by your init file, is\n", ""); // the last line of the page now: the newline BEFORE it goes with it
        // #931: the paragraph of the names offered in a buffer of T-Lisp was wrapped again: one line more holds the word
      expect(theThreeOf839p3(theThreeOf805(withoutLineNumbers(liveDefun)))).toBe(withoutLineNumbers(recordDefun).replace("Helpgrep: defun  (14 matches)", "Helpgrep: defun  (22 matches)"));
    } finally { fixture.dispose(); }
  });

  test("S-8 the page of apropos for `form` and for `describe`: the record of main, one row more for each word (describe-form-data), then for `form` the two rows of the primitives of the reader of #393, whose row says there is no documentation, and for `describe` the rows of describe-function, describe-to-help and describe-mode with the docstrings #426 and SPEC-445 wrote again, without the row of describe-binding-line (SPEC-445 removed the function)", async () => {
    const fixture = await open();
    try {
      const ed = fixture.editor;
      // SPEC-426: the two functions whose docstring that change wrote again: what it says of a special form and of a
      // macro is kept (this change), and its source is the definition that runs, which the key s opens.
      // SPEC-445: the docstring of describe-mode again (the page it shows is another)
      const of426: [string, string[]][] = [
        ["[describe-function]", [
          "  Show the signature, docstring, the definition that runs with where it is,",
          "key bindings, references, related, and examples for the named T-Lisp function in *Help*",
          // (RFC-054, #447: the two lines without the names of the specs)
          "(helpful-style rich layout); for a special form and for a macro, the page of the",
          "form. NAME is a function-name string. In the help buffer, s opens the text",
          // the last line since RFC-054 (#447): the page shows the keys of a command, so the docstring no longer says that M-x finds it
          "that was loaded on the page of a function.",
        ]],
        ["[describe-to-help]", [
          "  Render TITLE + BODY into the reusable *Help* buffer in help-mode (read-only,",
          "cross-references, history). Creates *Help* if absent and clears it on each call.",
          "VARIABLE is the name of the variable the page describes when it is the page of",
          "one: the key v of the help mode needs it. FUNCTION is the name of the function",
          "whose page it is when it is the page of one: the key s needs it. SOURCE is",
          "what help-definition-source answered for that function when the page was",
          "written from it: the key s opens it. LINES is the first and the last line of",
          "the definition on the page, counted when the page was composed: those lines",
          "get no face and hold no reference. MODE is what help-page-mode holds when the",
          "page is the page of a mode: the key v of the help mode needs it.", // (RFC-054, #447: without the number of the change)
          "Returns the buffer name. Used by every describe-* command so the",
          "surface is consistent.",
        ]],
        // #805 writes the docstring of describe-function-table again (an input that no callable carries is a candidate of its own)
        ["[describe-function-table]", [
          "  Completion table for the describe-function minibuffer. Sources every",
          "visible callable name from callable-command-details. An input that no",
          "callable carries, but a page is shown for (a special construct of the",
          "language, a macro of the global scope), is a candidate of its own, the",
          "first: the name typed is offered as typed, and is not taken by a callable",
          "whose name ends with it (defun beside eval-defun). With no input, and for a",
          "part of a name, the callables alone.",
        ]],
        ["[describe-mode]", [
          "  Show in *Help* the page of the mode of the current buffer: its major mode",
          "with its docstring, each minor mode that is on, and one row for each key that",
          // (RFC-054, #447: the same line without "Bound to SPC h m", which the page shows under Key bindings)
          "acts in the buffer, by level. On that page, v shows the",
          "list of the other major modes and hides it again.",
        ]],
      ];
      // #393: apropos reads the docstring of the function value alone (SPEC-429, section 5). The two primitives
      // of the reader have their docstring in the table, so the page of each shows it (tlisp-repl-393.test.ts)
      // and their row here says there is no documentation, as the row of describe-form-data does
      const readers: [string, string[]][] = [
        ["[buffer-top-level-form-at-point]", ["  No documentation available"]],
        ["[tlisp-form-complete-p]", ["  No documentation available"]],
        ["[describe-form-data]", ["  No documentation available"]],
      ];
      for (const [word, rewritten] of [["form", readers], ["describe", of426]] as [string, [string, string[]][]][]) {
        const lines = page(ed, `(editor/commands/describe/apropos-run "${word}")`).split("\n");
        const main = MAIN_PAGE(`apropos-run ${word}`).split("\n");
        // the new primitive has its row: its name and the docstring the page of a function would show
        const row = lines.indexOf("[describe-form-data]");
        expect({ word, row: lines.slice(row, row! + 3) }).toEqual({ word, row: ["[describe-form-data]", "  No documentation available", ""] });
        // the rows #426 writes again: the name, its docstring as the page shows it, and the empty line that ends the row
        for (const [name, doc] of rewritten) {
          const at = lines.findIndex((l) => isRowOf(l, name));
          expect({ word, name, row: lines.slice(at, at! + doc.length + 2) }).toEqual({ word, name, row: [name, ...doc, ""] });
        }
        // without the rows this change adds (describe-form-data, with the two of #393 for `form`) and those
        // #426 and SPEC-445 write again, the page is the record of main without the row of
        // describe-binding-line (the record has it for `describe`)
        const names = rewritten.map(([name]) => name);
        expect({ word, rowsReadApart: names.length }).toEqual({ word, rowsReadApart: word === "form" ? 3 : 4 }); // three rows more for `form`; four rows written again for `describe` (the table of #805 with the three)
        // (#447: the rows of OF_447 are read apart by the test after this one)
        const of447 = rowsOf447(main);
        // #839 p3 item 6: the row of tlisp-repl-form-at-point is the LAST of the page for `form`: cut, it leaves the empty line
        // that ended the row before it. One empty line at the end of a page is read as nothing, on both sides.
        const cut = (rows: string[], apart: string[]): string => withoutRows(rows, apart).join("\n").replace(/\n$/, "");
        expect({ word, same: cut(lines, [...(word === "form" ? names : ["[describe-form-data]", ...names]), ...of447, ...ROWS_OF_839_I6]) === cut(main, [...names, ...of447, "[describe-binding-line]", ...ROWS_OF_839_I6]) }).toEqual({ word, same: true });
      }
      expect(MAIN_PAGE("apropos-run describe")).not.toContain("special form");
      // help-form-text, which composes the page, is known inside its module only: apropos does not list it
      expect(page(ed, '(editor/commands/describe/apropos-run "form")')).not.toContain("[help-form-text]");
    } finally { fixture.dispose(); }
  });
});
