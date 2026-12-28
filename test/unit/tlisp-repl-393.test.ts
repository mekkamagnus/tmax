import { afterEach, beforeEach, expect, test } from "bun:test";
import { createEditorFixture } from "../helpers/editor-fixture.ts";
import { privateHomePerRow } from "../helpers/private-home.ts";
import { tokenizeTerminalInput } from "../../src/frontend/render/input.ts";
import { Either } from "../../src/utils/task-either.ts";
import { TextBufferImpl } from "../../src/core/buffer.ts";
import type { TextBuffer } from "../../src/core/contracts/buffer.ts";
import { createStartedEditor } from "../helpers/editor-fixture.ts";
import { tlispParser } from "../../src/syntax/ast/parsers/tlisp-parser.ts";
import { getNodeAtPosition } from "../../src/syntax/ast/tree-ops.ts";

// #839 p3 item 3: the REPL keeps its history in a file under HOME (each input at the prompt is a line of it, and a
// new editor reads it when it starts): the rows of this file type at the prompt, so each row has a HOME of its own.
const home = privateHomePerRow("r393-home-");
beforeEach(() => home.enter());
afterEach(() => home.leave());

/** A T-Lisp value as a plain value: a list becomes an array, a hashmap an object, nil becomes null. */
const plain = (value: unknown): unknown => {
  const v = value as { type?: string; value?: unknown } | null;
  if (v === null || typeof v !== "object") return v;
  if (v.type === "nil") return null;
  if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
  if (Array.isArray(v)) return v.map(plain);
  if (v instanceof Map) return Object.fromEntries([...v].map(([key, x]) => [plain(key), plain(x)]));
  if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [plain(k), plain(x)]));
  return "value" in v ? plain(v.value) : v;
};
async function setup(initialContent = "") {
  const fixture = await createEditorFixture({ initialContent });
  const ev = (expr: string) => fixture.executeTlisp(expr).value;
  const keys = async (input: string) => {
    for (const key of tokenizeTerminalInput(input).keys) await fixture.editor.handleKey(key);
  };
  return { ...fixture, ev, keys, text: () => ev("(buffer-text)"), status: () => ev("(undo-get-status)") };
}

test("reader distinguishes incomplete input from errors and finds the enclosing quoted form", async () => {
  const form = "'(a\n  \"(\" ; ( )\n  (b))";
  const { ev, dispose } = await setup("(first)\n" + form + "\n(last)");
  try {
    for (const source of ["", "; comment", "(+ 1", '("abc', "'", "(+ 1 ; )"]) {
      expect(ev(`(tlisp-form-complete-p ${JSON.stringify(source)})`)).toBeFalsy();
    }
    for (const source of [")", form, "42"]) {
      expect(ev(`(tlisp-form-complete-p ${JSON.stringify(source)})`)).toBe(true);
    }
    ev("(cursor-move 2 2)");
    expect(ev('(hashmap-get (buffer-top-level-form-at-point) "text")')).toBe(form);
    // the form whole, from its first character to the one after its last: a ( in a string and a ( ) in a comment open and close nothing
    expect(formAt(ev)).toEqual([form, 1, 0, 3, 6, "\n" + form]);
  } finally { dispose(); }
});

/** What `buffer-top-level-form-at-point` answers at the cursor, its fields by name. */
const formAt = (ev: (expr: string) => unknown, fields = ["text", "start-line", "start-column", "end-line", "end-column", "source"]): unknown =>
  plain(ev(`(mapcar (lambda (field) (hashmap-get (buffer-top-level-form-at-point) field)) (list ${fields.map((f) => JSON.stringify(f)).join(" ")}))`));

test("the form at the cursor by the position of the cursor, with its place: before the first form, on its first line, in its middle and up to the character before its end it is that form; from the column after its end it is the next form, from a line between too; after the end of the last form there is none", async () => {
  const { ev, dispose } = await setup(";; head\n(defun repl-place-393 (n)\n  (+ n\n     1))\n\n;; gap\n42\n");
  const DEFUN = ["(defun repl-place-393 (n)\n  (+ n\n     1))", 1, 0, 3, 8, "\n(defun repl-place-393 (n)\n  (+ n\n     1))"];
  const LAST = ["42", 6, 0, 6, 2, "\n\n\n\n\n\n42"];
  try {
    for (const [line, column] of [[0, 0], [1, 0], [1, 22], [2, 5], [3, 7]]) {
      ev(`(cursor-move ${line} ${column})`);
      expect([line, column, formAt(ev)]).toEqual([line, column, DEFUN]);
    }
    for (const [line, column] of [[4, 0], [5, 0], [6, 0], [6, 1]]) {
      ev(`(cursor-move ${line} ${column})`);
      expect([line, column, formAt(ev)]).toEqual([line, column, LAST]);
    }
    ev("(cursor-move 6 2)");
    expect(plain(ev('(buffer-top-level-form-at-point)'))).toEqual({ ok: false, error: "no-top-level-form-at-point" });
  } finally { dispose(); }
});

test("the span of each top-level form is its own: the root of the tree of a T-Lisp file ends where its last form ends, and the node at a position is found in every form and not after the last", () => {
  const source = "(defvar x 1)\n(defun f (y)\n  y)\n\n;; a comment after the last form\n";
  const parsed = tlispParser.parse(source, "x.tlisp");
  if (Either.isLeft(parsed)) throw new Error(parsed.left.message);
  const root = parsed.right;
  const kindAt = (offset: number): string | null => getNodeAtPosition(root, { line: 0, column: 0, offset })?.kind ?? null;
  // the root: from the first character of the first form to the one after the last of the last (before this piece it ended at its first token)
  expect([root.kind, root.span.start.offset, root.span.end.offset, source.slice(root.span.start.offset, root.span.end.offset)]).toEqual(["file", 0, 30, "(defvar x 1)\n(defun f (y)\n  y)"]);
  // a node is found in the last form, where none was found before this piece; the root itself right after the last form; nothing after it
  expect([kindAt(27) !== null, kindAt(30), kindAt(40)]).toEqual([true, "file", null]);
});

test("REPL handles terminal input, multiline drafts, recall, errors, live definitions and reopening", async () => {
  const { ev, keys, text, dispose } = await setup();
  try {
    const source = ev("(buffer-current)");
    ev("(tlisp-repl)");
    expect(text()).toBe("TLISP> ");
    await keys("(+ 1\r2)\n");
    expect(text()).toBe("TLISP> (+ 1\n2)\n");
    await keys("\r");
    expect(text()).toBe("TLISP> (+ 1\n2)\n\n=> 3\nTLISP> ");
    await keys("draft\x1b[A");
    expect(text()).toEndWith("TLISP> (+ 1\n2)\n");
    await keys("\x1bn");
    expect(text()).toEndWith("TLISP> draft");
    await keys("\x1bp\r");
    await keys("(defun repl-live () 42)\rmissing-393\r");
    expect(text()).toContain("Error: Undefined symbol: missing-393");
    // an error of a form typed in the REPL prints no place: no line `at` follows its message
    expect(text()).not.toContain("   at ");
    expect(plain(ev('(mapcar (lambda (field) (hashmap-get (hashmap-get (editor-eval-tlisp "missing-393") "diagnostic") field)) (list "file" "line" "column"))'))).toEqual([null, null, null]);
    expect(ev("(repl-live)")).toBe(42);
    const transcript = text();
    await keys("\x1b");
    expect(ev("(editor-mode)")).toBe("normal");
    await keys("q");
    expect(ev("(buffer-current)")).toBe(source);
    ev("(tlisp-repl)");
    expect(text()).toBe(transcript);
  } finally { dispose(); }
});

test("SPC l l evaluates in the source buffer and preserves the REPL draft", async () => {
  const form = "(defun repl-file ()\n  17)";
  const { ev, keys, text, dispose } = await setup(form);
  try {
    ev('(major-mode-set "lisp")');
    ev("(tlisp-repl)");
    await keys("draft\x1b");
    await keys("q");
    ev("(cursor-move 1 2)");
    await keys(" ll");
    expect(text()).toBe(form);
    expect(ev("(repl-file)")).toBe(17);
    ev("(tlisp-repl)");
    expect(text()).toContain(form + "\n=> ");
    expect(text()).toEndWith("TLISP> draft");
  } finally { dispose(); }
});

test("source failures carry original file coordinates and leave the file selected", async () => {
  const { ev, keys, text, dispose } = await setup("; header\n  (+ 1\n     unknown-393)");
  try {
    ev('(set-buffer-filename "/tmp/source-393.tlisp")');
    ev('(major-mode-set "lisp")');
    ev("(cursor-move 1 3)");
    await keys(" ll");
    expect(ev("(cursor-line)")).toBe(1);
    expect(ev("(cursor-column)")).toBe(3);
    ev("(tlisp-repl)");
    expect(text()).toContain("Error: Undefined symbol: unknown-393");
    expect(text()).toContain("/tmp/source-393.tlisp:3:6");
  } finally { dispose(); }
});

test("a form recalled at the prompt is evaluated again by Enter: its value is printed under it a second time, with Up and with M-p", async () => {
  const { keys, text, dispose } = await setup();
  try {
    await keys(" ;tlisp-repl\r");
    await keys("42\r43\r");
    const two = "TLISP> 42\n=> 42\nTLISP> 43\n=> 43\nTLISP> ";
    expect(text()).toBe(two);
    await keys("\x1b[A");
    expect(text()).toEndWith("TLISP> 43");
    // the way back from an empty prompt: Down brings the empty draft again, Up the form once more
    await keys("\x1b[B");
    expect(text()).toBe(two);
    await keys("\x1b[A");
    expect(text()).toEndWith("TLISP> 43");
    await keys("\r");
    // the form submitted again is in the history again, the first: M-p recalls it a second time
    expect(text()).toBe(two + "43\n=> 43\nTLISP> ");
    await keys("\x1bp");
    expect(text()).toEndWith("TLISP> 43");
    await keys("\r");
    expect(text()).toBe(two + "43\n=> 43\nTLISP> 43\n=> 43\nTLISP> ");
  } finally { dispose(); }
});

test("an error made inside a function defined in a FILE and called at the prompt prints the file, the line and the column; an error of a function defined at the prompt, or of the form typed there, prints none", async () => {
  const { ev, keys, text, dispose } = await setup("(defun repl-inside-393 (n)\n  (+ n missing-inside-393))\n");
  try {
    ev('(set-buffer-filename "/tmp/repl-inside-393.tlisp")');
    ev('(major-mode-set "lisp")');
    await keys(" ll");
    await keys(" ;tlisp-repl\r");
    await keys("(repl-inside-393 1)\r");
    expect(text()).toEndWith("TLISP> (repl-inside-393 1)\nError: Undefined symbol: missing-inside-393\n   at /tmp/repl-inside-393.tlisp:2:8\nTLISP> ");
    // a function defined at the prompt: its error has no place, as the error of the form typed there
    await keys("(defun repl-here-393 () (car missing-here-393))\r(repl-here-393)\rmissing-top-393\r");
    expect(text()).toEndWith("TLISP> (repl-here-393)\nError: Undefined symbol: missing-here-393\nTLISP> missing-top-393\nError: Undefined symbol: missing-top-393\nTLISP> ");
    // the one line `at` of the transcript is that of the function of the file
    expect(String(text()).split("   at ").length - 1).toBe(1);
  } finally { dispose(); }
});

test("SPC l f, SPC l l, SPC l r and SPC l m are the four keys under SPC l, bound in the normal mode (#406 added the second, #839 p3 item 6 the third, #839 p3 item 7 the first in the table: its module is loaded before the others)", async () => {
  const { ev, dispose } = await setup();
  try {
    const under = (plain(ev("(key-bindings)")) as string[][]).filter(([key]) => key!.startsWith("SPC l"));
    expect(under).toEqual([["SPC l f", "(load-file)", "normal"], ["SPC l l", "(tlisp-repl-eval-at-point)", "normal"], ["SPC l r", "(reload-module-of-file)", "normal"], ["SPC l m", "(macroexpand-at-point)", "normal"]]);
    expect(plain(ev('(key-binding "SPC l x")'))).toBe(null);
  } finally { dispose(); }
});

test("SPC l l does nothing in the REPL and in a buffer whose major mode is not lisp, and the status line says why; in a buffer of the major mode lisp it evaluates", async () => {
  const { ev, keys, text, status, dispose } = await setup("(+ 1 2)");
  const IN_REPL = "In the REPL, recall a form with Up or M-p and press Enter";
  const NOT_LISP = "SPC l l evaluates the form at the cursor of a T-Lisp buffer: the major mode of this buffer is not lisp";
  try {
    expect(ev("(major-mode-get)")).not.toBe("lisp");
    await keys(" ll");
    expect([text(), status(), plain(ev('(member "*tlisp-repl*" (buffer-list))'))]).toEqual(["(+ 1 2)", NOT_LISP, null]);
    ev('(major-mode-set "lisp")');
    await keys(" ll");
    expect(text()).toBe("(+ 1 2)");
    await keys(" ;tlisp-repl\r");
    expect(text()).toBe("TLISP> (+ 1 2)\n=> 3\nTLISP> ");
    await keys("\x1b");
    await keys(" ll");
    expect([text(), status(), ev("(editor-mode)")]).toEqual(["TLISP> (+ 1 2)\n=> 3\nTLISP> ", IN_REPL, "normal"]);
  } finally { dispose(); }
});

test("the prompt survives deletion, the transcript survives a kill and output follows the REPL", async () => {
  const { ev, keys, text, dispose } = await setup("original");
  try {
    const name = ev("(buffer-current)");
    ev("(tlisp-repl)");
    await keys("\x7f");
    expect(text()).toBe("TLISP> ");
    await keys(`(buffer-switch ${JSON.stringify(name)})\r`);
    expect(ev("(buffer-current)")).toBe("*tlisp-repl*");
    expect(text()).toContain("\n=> ");
    const transcript = text();
    await keys("\x1b");
    await keys("ggdd");
    expect(text()).toBe(transcript);
    await keys("A");
    expect(ev("(editor-mode)")).toBe("insert");
    await keys("\x1b");
    await keys("q");
    expect(text()).toBe("original");
    ev('(buffer-kill "*tlisp-repl*")');
    ev("(tlisp-repl)");
    expect(text()).toBe(transcript);
  } finally { dispose(); }
});

test("a command defined and bound at the prompt runs from the keyboard", async () => {
  const { ev, keys, text, dispose } = await setup();
  try {
    await keys(" ;tlisp-repl\r");
    expect(text()).toBe("TLISP> ");
    await keys('(defvar repl-pressed 0)\r(defun repl-press () (setq repl-pressed 73))\r');
    await keys('(key-bind "Z" "(repl-press)" "normal")\r');
    await keys("\x1b");
    await keys("Z");
    expect(ev("repl-pressed")).toBe(73);
  } finally { dispose(); }
});

test("undo cannot cross a submitted prompt or replace a file with REPL text", async () => {
  const { ev, keys, text, dispose } = await setup("original");
  try {
    await keys("x");
    expect(text()).toBe("riginal");
    ev("(tlisp-repl)");
    await keys("42\r");
    const submitted = text();
    await keys("\x1b");
    await keys("u");
    expect(text()).toBe(submitted);
    await keys("q");
    await keys("u");
    expect(text()).toBe("original");
  } finally { dispose(); }
});

test("a letter typed at the prompt is one edit: u takes it back and says Undid: insert; u again says Already at oldest change; C-r types it again and says Redid: insert", async () => {
  const { keys, text, status, dispose } = await setup("original");
  try {
    await keys(" ;tlisp-repl\r");
    await keys("ab\x1b");
    expect(text()).toBe("TLISP> ab");
    await keys("u");
    expect(text()).toBe("TLISP> ");
    expect(status()).toBe("Undid: insert");
    await keys("u");
    expect(text()).toBe("TLISP> ");
    expect(status()).toBe("Already at oldest change");
    await keys("\x12");
    expect(text()).toBe("TLISP> ab");
    expect(status()).toBe("Redid: insert");
  } finally { dispose(); }
});

test("u at a new prompt says Already at oldest change and changes nothing; C-r there says Already at newest change and changes nothing", async () => {
  const { keys, text, status, dispose } = await setup();
  try {
    await keys(" ;tlisp-repl\r");
    await keys("42\r");
    const submitted = text();
    expect(submitted).toBe("TLISP> 42\n=> 42\nTLISP> ");
    await keys("\x1b");
    await keys("u");
    expect(text()).toBe(submitted);
    expect(status()).toBe("Already at oldest change");
    await keys("\x12");
    expect(text()).toBe(submitted);
    expect(status()).toBe("Already at newest change");
  } finally { dispose(); }
});

test("after a submitted form, u takes back only what was typed at the new prompt: the form and its value stay; u again says Already at oldest change; C-r types it again", async () => {
  const { keys, text, status, dispose } = await setup();
  try {
    await keys(" ;tlisp-repl\r");
    await keys("42\r");
    const submitted = text();
    await keys("ab\x1b");
    expect(text()).toBe(submitted + "ab");
    await keys("u");
    expect(text()).toBe(submitted);
    expect(status()).toBe("Undid: insert");
    await keys("u");
    expect(text()).toBe(submitted);
    expect(status()).toBe("Already at oldest change");
    await keys("\x12");
    expect(text()).toBe(submitted + "ab");
    expect(status()).toBe("Redid: insert");
  } finally { dispose(); }
});

test("a form recalled in place of a draft goes with the draft when u undoes the typing: one typing is one edit", async () => {
  const { keys, text, status, dispose } = await setup();
  try {
    await keys(" ;tlisp-repl\r");
    await keys("42\r");
    const submitted = text();
    await keys("xy");
    await keys("\x1b[A");
    expect(text()).toEndWith("TLISP> 42");
    await keys("\x1b");
    await keys("u");
    expect(text()).toBe(submitted);
    expect(status()).toBe("Undid: insert");
  } finally { dispose(); }
});

test("SPC l l from a file begins the history of the prompt anew: u after it says Already at oldest change, the form and its value stay, and the draft typed before stays and is not undone", async () => {
  const { ev, keys, text, status, dispose } = await setup("(+ 1 2)");
  try {
    ev('(major-mode-set "lisp")');
    await keys(" ;tlisp-repl\r");
    await keys("draft\x1b");
    await keys("q");
    await keys(" ll");
    await keys(" ;tlisp-repl\r");
    const shown = text();
    expect(shown).toBe("TLISP> (+ 1 2)\n=> 3\nTLISP> draft");
    await keys("\x1b");
    await keys("u");
    expect(text()).toBe(shown);
    expect(status()).toBe("Already at oldest change");
  } finally { dispose(); }
});

test("undo-history-forget forgets the history of the current buffer alone: the edit begun in it and the visit open in it go too, a visit entered after it records from there, another buffer keeps its history, and it refuses an argument", async () => {
  const { ev, keys, text, status, editor, dispose } = await setup("original");
  try {
    const other = ev("(buffer-current)");
    await keys("x");
    ev('(buffer-create "b-393")');
    ev('(buffer-switch "b-393")');
    // a history that has an edit
    ev('(undo-begin "begun")');
    ev('(buffer-insert "p")');
    ev('(undo-commit "begun")');
    expect(ev("(undo-history-count)")).toBe(1);
    ev("(undo-history-forget)");
    expect(ev("(undo-history-count)")).toBe(0);
    await keys("u");
    expect(text()).toBe("p");
    expect(status()).toBe("Already at oldest change");
    // the edit begun in it is forgotten: the commit that follows has no begin and records nothing
    ev('(undo-begin "begun")');
    ev("(undo-history-forget)");
    ev('(buffer-insert "q")');
    ev('(undo-commit "after")');
    expect(ev("(undo-history-count)")).toBe(0);
    // the visit open in it is forgotten: leaving the insert mode records nothing
    ev('(editor-set-mode "insert")');
    await keys("r");
    ev("(undo-history-forget)");
    await keys("\x1b");
    expect(ev("(undo-history-count)")).toBe(0);
    expect(text()).toBe("pqr");
    // a visit entered after it begins there
    ev('(editor-set-mode "insert")');
    await keys("s\x1b");
    expect(ev("(undo-history-count)")).toBe(1);
    await keys("u");
    expect(text()).toBe("pqr");
    // the other buffer keeps its history
    ev(`(buffer-switch ${JSON.stringify(other)})`);
    expect(ev("(undo-history-count)")).toBe(1);
    await keys("u");
    expect(text()).toBe("original");
    // it refuses what it does not take
    const refused = editor.getInterpreter().execute('(undo-history-forget "x")');
    expect(Either.isLeft(refused)).toBe(true);
  } finally { dispose(); }
});

/** The thirteen names #393 adds to the callables of the editor: its two commands, the six functions its keys and
 *  its command call, and the five primitives of TypeScript. */
const NAMES_OF_393 = [
  "tlisp-repl", "tlisp-repl-eval-at-point", "tlisp-repl-mode", "tlisp-repl-enter", "tlisp-repl-arrow",
  "tlisp-repl-recall", "tlisp-repl-resume", "tlisp-repl-quit", "buffer-fixed-lines", "buffer-set-fixed-lines",
  "buffer-top-level-form-at-point", "tlisp-form-complete-p", "undo-history-forget",
];

test("each of the thirteen names of the REPL has a docstring: the page of the function says what the code does and never that there is no documentation, and the line of the callables is its first line", async () => {
  const { ev, keys, dispose } = await setup();
  try {
    const page = (name: string): string => String(ev(`(hashmap-get (describe-function-data "${name}") "docstring")`));
    const line = (name: string): string => String(ev(`(hashmap-get (car (filter (lambda (d) (string= (hashmap-get d "name") "${name}")) (callable-command-details))) "documentation")`));
    const listed = String(ev("(length (callable-command-details))"));
    for (const name of NAMES_OF_393) {
      const doc = page(name);
      expect([name, doc === "No documentation available", doc.length > 0, doc.endsWith("."), line(name)]).toEqual([name, false, true, true, doc.split("\n")[0]!]);
    }
    // the examples the pages give answer what they say
    expect([ev('(tlisp-form-complete-p "(+ 1 2)")'), ev('(tlisp-form-complete-p "(+ 1")'), ev('(tlisp-form-complete-p "; nothing to evaluate")')]).toEqual([true, null, null]);
    await keys(" ;tlisp-repl\r");
    await keys("42\r");
    expect([ev('(buffer-fixed-lines "*tlisp-repl*")'), ev('(buffer-set-fixed-lines 2 "*tlisp-repl*" 7)')]).toEqual([2, 2]);
expect(listed).toBe("1928"); // the face of the search results (SPEC-863, piece 3) adds its nine: the eight exports of its module (the two commands search-results and search-results-refresh among them) and project-search-at of the door of the project search (measured in an editor on the branch, 2026-12-28);;; before it the 1919: the occur face (SPEC-863, piece 2) adds its twelve (rows-enter since its round 2-1): seven names of the module of occur (occur-refresh, a command; occur-accept, which the prompt calls by its name and which was not exported; occur-help, occur-keys, occur-redraw, occur-ensure-keymap, occur-forget) and four of the engine (rows-line-band, rows-help-text, rows-marks-kept, and rows-not-a-key, a command) (measured in an editor on the branch, 2026-12-28);;; before it the 1907: the row engine (SPEC-863, piece 1) adds its forty-nine: the forty-three exports of its module and the six names of the datatable that are functions or exported for the engine (markdown-datatable-refit since its round 1) (measured in an editor on the branch, 2026-12-27);;; before it the 1857: SPEC-870 (the three commands around occur) adds its seven: the three commands keep-lines, flush-lines and how-many, their three accept functions and replace-regexp-case-sensitive-p. Before it: // the saved views of the datatable (piece 3, #853) add their six: the five exports of its module (the definition of a view, the view by its name, the names, the table of the prompt, the buffer of a name) and the parse of a spec of M-x, which its module exports for the code t: plus six. #931 (the word completion outside the buffers of T-Lisp) adds its two: cap-source-words, the source of the words of the buffer (a function of the module of the completion at point, which the list of the sources names), and the primitive string-match-unique: plus two. // the prompt buffer of a program (#908) adds its four (the command comint-mode and three functions): plus four. The GitHub console over gh (#909) adds its three (the command gh, comint-at-input and the primitive comint-console): plus three. The empty line of a prompt buffer (#948) adds its one (the primitive comint-sends-empty-line-p): plus one. The end of the input of a program (SPEC-523) adds its one (the primitive comint-send-eof): plus one.
 //   (the prompt of the tags of the datatable: an empty input shows the whole list, the row none, Tab toggles) adds its one, the annotator of its category, which the prompt calls by name (its four helpers are not exported): plus one. // (#839 p3 item 7 (evaluate a region, and load a file that is not open) adds its three: the two commands eval-region and load-file, and load-file-accept: plus three. the refile of the datatable (piece 2c, #862) adds its five (one command and four functions): plus five. (Its helpers — markdown-datatable-refile-tried, markdown-datatable-mark-still-there-p, markdown-datatable-marks-still-there, markdown-datatable-refile-headings-held — are not exported: they are defuns of the module and no callables of the editor.) // #811 piece 5 (the buffer of the agents and its timer) adds its fifteen: the seven commands of its module, its five other exports, agents-of-facts and the two primitives of the table read in the background: plus fifteen. // // #839 p3 item 6 (going to the definition of a name at point) adds its seven: plus seven. // #839 p3 item 5 (a long value printed over several lines) adds its one, the command tlisp-repl-pretty-print-toggle: plus one. // #839 p3 item 4 (a command that clears the REPL) adds its one, the command tlisp-repl-clear: plus one. // #860 (the datatable, piece 2b, the edit of the tags) adds its ten: the three commands markdown-datatable-edit-tags, -mark and -unmark, the parse of an answer, the line written, the table of the completion, the marked tasks, the shared tags and the two accepts (its exported variable markdown-datatable-marks is no callable): plus ten. // the fix of round 1 of #852 adds its one (minibuffer-history-drop-last, which takes an answer that did not stand off a history): plus one. // #852 (the datatable, piece 2, the filter) adds its six: the two commands markdown-datatable-filter-ask and -clear, the accept and the table the prompt reads by name, and the two doors a caller reads, markdown-datatable-parse-matcher and -make-matcher: plus six. // #839 p3 item 3 (a history kept across sessions) adds its two: the functions tlisp-repl-set-history-file and tlisp-repl-set-history-size, which the module of the REPL exports because a person calls them from an init file: plus two. // // #811 piece 3 (the hook by which the agents report themselves) adds its four (the command agent-hooks-install, and the three primitives agent-reports, tmax-agent-hook-path and json-edit-file): the 1782, measured in an editor on the branch rebased on main `c72dab54`, 2026-12-24. // #839 p3 item 2 (the search of the history at the prompt of the REPL) adds its three: the command tlisp-repl-history-search, its table tlisp-repl-history-table and its accept tlisp-repl-history-accept, which the module of the REPL exports because the prompt calls them by name: plus three. // #811 piece 2 (the list of the agents on SPC x a) adds its six: agent-list, its table, its preview, its accept and its annotator, and terminal-view-preview: plus six. // #499 adds its four (the accept functions of the questions of read-string: markdown-insert-link-accept-url, markdown-insert-link-accept-text, markdown-insert-link-to-file-accept, markdown-rename-note-accept): the 1744, measured in an editor on the branch rebased on main `630270e4`, 2026-12-23. // #811 piece 1b adds five: the three of T-Lisp beside agent-of-terminal (agent-state-of, agent-manifest-for, agent-manifests-set) and the two primitives regexp-test and terminal-facts: plus five. // #840 (the tags of a Markdown buffer coloured) adds its eight (the command markdown-tags-fontify-buffer, the two other functions of its module that are exported, markdown-datatable-spans-of of the datatable, renamed by #851, and the four primitives of TypeScript): the 1735. // #839 p3 adds its one // #839 p3 adds its one (session-defined-names: the names bound at the top level of the session, for the completion at the prompt of the REPL): the 1727. // #839 p2 adds its two (function-interactive-spec, interactive-spec-accept): plus two. // #807 piece 2, round 2: popup-at-point-open-p (whether a popup at a point stands: the fire of the trigger reads it) and the two of the modes of the trigger, completion-at-point-modes and -modes-set (the decision of the user of 2026-12-22, answer 3): the 1724. // #807 piece 2 adds its twenty-two (the command completion-at-point, the nineteen other functions of its module, and the two primitives of the timer run-after and cancel-timer): the 1721. // #807 (piece 1) adds its two (popup-at-point-show, popup-at-point-hide): the 1699. // #805 adds its five (the commands eval-defun, eval-print-last-sexp, scratch-buffer; scratch-adopt and scratch-fresh-p) and takes the one of the splash (clear-splash-if-present): the 1697. // #811 adds its one (agent-of-terminal): the 1693. //  // #826 adds its eight (the agenda: four commands, two setters, two scans): the 1692. // piece 3 of #690 adds its one (buffer-index-style): the 1684. // piece 2 of #690 adds its two (buffer-index-preview, markdown-tag-table): the 1683. // #690 adds its three (buffer-index-pick, buffer-index-table, buffer-index-accept): the 1681. // #713 adds its one (major-mode-prefix-bindings): the 1678. // #691 adds its twelve (the index of a buffer): the 1677, read in the run of the branch of #691 on 2026-12-21. // #681 adds its fifteen (the view of a terminal): the 1665. // #641 adds its one (shell-resume): the 1650. // #624 adds its two (save-know-buffers, save-know-file): the 1649, measured in the suite of its branch on 2026-12-20. #503 adds its two (tab-width-set, tab-width-get) and #504 its two (find-file-show-kept, kept-open-sentence): the 1647, measured in an editor at the rebase of #504 onto main 446a6fd7 (each piece had counted the 1645 on its own). Before the four: the thirteen are among the callables: 1611 on main (the three names of #406 included), the five of RFC-054, the ten of the ADW view (#407) and the seventeen of #497
 // #851 (the datatable, piece 1) adds its twenty-five: the alias markdown-agenda, the command markdown-datatable-ellipsis-toggle, the twenty-two other exports of its module and markdown-tag-face-of
  } finally { dispose(); }
});

test("THE REAL PATH of finding 1: after the workspace is taken out of the editor and brought into it again, u says there is nothing to undo and changes nothing, the prompt keeps its prefix — Backspace at its start and an insert before it change nothing, a letter goes in — and u after a typing puts back the transcript", async () => {
  const { ev, keys, text, status, editor, dispose } = await setup("original");
  try {
    await keys(" ;tlisp-repl\r");
    await keys("42\r");
    const submitted = text();
    // the workspace goes out of the editor and comes back into it (what a client that reconnects does)
    editor.applyWorkspace(editor.exportWorkspace());
    expect([ev("(buffer-current)"), text()]).toEqual(["*tlisp-repl*", submitted]);
    // nothing of this buffer can be undone: the transcript is not replaced by an older state
    await keys("u");
    expect([text(), status()]).toEqual([submitted, "Already at oldest change"]);
    // A brings the user back to the prompt (a workspace brought in leaves the editor in the normal mode)
    await keys("A");
    expect([ev("(editor-mode)"), ev("(cursor-line)"), ev("(cursor-column)")]).toEqual(["insert", 2, 7]);
    // the keys at the prompt: Backspace with nothing typed does not eat the prompt; a letter goes in
    await keys("\x7f\x7f");
    expect(text()).toBe(submitted);
    await keys("x");
    expect(text()).toBe(submitted + "x");
    await keys("\x7f");
    expect(text()).toBe(submitted);
    // a text put in before the end of the prompt is refused; at its end it goes in
    expect([ev('(condition-case nil (progn (buffer-insert-at-position 2 3 "!") (quote took)) (error () (quote refused)))'), ev('(condition-case nil (progn (buffer-insert-at-position 2 7 "!") (quote took)) (error () (quote refused)))')]).toEqual(["refused", "took"]);
    expect(text()).toBe(submitted + "!");
    await keys("\x7f");
    // the typing leaves: u puts back the transcript (what it says is that of #452: an edit that leaves the text as it was is recorded)
    await keys("\x1b");
    await keys("u");
    expect(text()).toBe(submitted);
    // …and what is typed after that is undone with its message, the transcript staying
    await keys("A");
    await keys("zz\x1b");
    expect(text()).toBe(submitted + "zz");
    await keys("u");
    expect([text(), status()]).toEqual([submitted, "Undid: insert"]);
  } finally { dispose(); }
});

test("THE REAL PATH: the REPL buffer comes back by a workspace with its fixed lines, into an editor where the module of the REPL begins fresh; SPC l l from a file prints the form and its value above the draft, every line above the draft stays fixed, and A in that buffer goes to the prompt", async () => {
  const ed = await createStartedEditor("(+ 1 2)");
  try {
    const ev = (expr: string): unknown => (ed.getInterpreter().execute(expr) as unknown as { right?: { value?: unknown } }).right?.value;
    const transcript = "TLISP> 42\n=> 42\nTLISP> draft";
    const fixed = TextBufferImpl.create(transcript).withFixedLines(2, 7);
    if (Either.isLeft(fixed)) throw new Error(fixed.left);
    ed.applyWorkspace({
      metadata: { id: "repl-came-back", name: "repl-came-back", createdAt: "", lastAccessed: "", formatVersion: 1 },
      buffers: new Map<string, TextBuffer>([["*tlisp-repl*", fixed.right], ["test", TextBufferImpl.create("(+ 1 2)")]]),
      bufferMetadata: new Map([
        ["*tlisp-repl*", { name: "*tlisp-repl*", modified: false, majorMode: "tlisp-repl-mode", cursorLine: 2, cursorColumn: 12 }],
        ["test", { name: "test", modified: false, majorMode: "lisp", cursorLine: 0, cursorColumn: 0 }],
      ]),
      bufferModeStates: new Map([["*tlisp-repl*", { majorMode: "tlisp-repl-mode" }]]),
      windows: [], tabs: [], cursorState: { line: 0, column: 0 }, viewportState: { top: 0 }, currentBufferName: "test",
    });
    expect([ev('(buffer-fixed-lines "*tlisp-repl*")'), ev("(buffer-current)")]).toEqual([2, "test"]);
    // the buffer of the file is a buffer of T-Lisp: a file opened by its name has the major mode lisp
    expect([ev('(progn (major-mode-set "lisp") (major-mode-get))')]).toEqual(["lisp"]);
    for (const key of [" ", "l", "l"]) await ed.handleKey(key);
    expect([ev("(buffer-current)"), ev("(buffer-text)")]).toEqual(["test", "(+ 1 2)"]);
    expect([ev('(progn (buffer-switch "*tlisp-repl*") (buffer-fixed-lines))'), ev("(buffer-text)")]).toEqual([4, "TLISP> 42\n=> 42\nTLISP> (+ 1 2)\n=> 3\nTLISP> draft"]);
    // the keys of the mode act in the buffer that came back, the major mode being the one the mode registers
    expect([ev("(major-mode-get)"), plain(ev('(key-binding "A" "normal")'))]).toEqual(["tlisp-repl-mode", ["(tlisp-repl-resume)", "source", "normal"]]);
    await ed.handleKey("A");
    expect([ev("(editor-mode)"), ev("(cursor-line)"), ev("(cursor-column)")]).toEqual(["insert", 4, 12]);
    // the four lines above the draft are fixed: the earlier form and its value too; the draft line can change
    const tried = (line: number, column: number): unknown => ev(`(condition-case nil (progn (buffer-insert-at-position ${line} ${column} "!") (quote took)) (error () (quote refused)))`);
    expect([tried(0, 0), tried(1, 0), tried(2, 0), tried(3, 0), tried(4, 3), tried(4, 7)]).toEqual(["refused", "refused", "refused", "refused", "refused", "took"]);
  } finally { ed.stop(); }
});

test("Ctrl-J keeps ordinary insert-mode newline behaviour", async () => {
  const { keys, text, dispose } = await setup();
  try {
    await keys("ia\nb\rc");
    expect(text()).toBe("a\nb\nc");
  } finally { dispose(); }
});

test("only the enclosing or next top-level form runs, including adjacent forms", async () => {
  const { ev, keys, dispose } = await setup("(defvar untouched-393 1)(defvar chosen-393 2)\n; gap\n42\n; end");
  try {
    ev('(major-mode-set "lisp")');
    ev("(cursor-move 0 24)");
    await keys(" ll");
    expect(ev("chosen-393")).toBe(2);
    expect(ev('(hashmap-get (editor-eval-tlisp "untouched-393") "ok")')).toBeFalsy();
    ev("(cursor-move 1 1)");
    expect(ev('(hashmap-get (buffer-top-level-form-at-point) "text")')).toBe("42");
    ev("(cursor-move 3 1)");
    expect(ev('(hashmap-get (buffer-top-level-form-at-point) "error")')).toBe("no-top-level-form-at-point");
  } finally { dispose(); }
});

test("edit the first line of a draft, recover after malformed input, then use both history directions", async () => {
  const { ev, keys, text, dispose } = await setup();
  try {
    ev("(tlisp-repl)");
    await keys("(+ 1\r2)");
    ev("(cursor-move 0 11)");
    await keys("0\x1b[B");
    expect(ev("(cursor-line)")).toBe(1);
    await keys("\r");
    expect(text()).toContain("TLISP> (+ 10\n2)\n=> 12");
    await keys(")\r");
    expect(text()).toContain("Error: Unexpected closing parenthesis");
    await keys("42\rfoo\x1b[A");
    expect(text()).toEndWith("TLISP> 42");
    await keys("\x1b[B");
    expect(text()).toEndWith("TLISP> foo");
    await keys("\x1b");
    await keys("ggo");
    expect(ev("(editor-mode)")).toBe("insert");
    expect(ev("(cursor-column)")).toBe(10);
  } finally { dispose(); }
});
