/**
 * @file definition-form-426.test.ts
 * @description #426 / SPEC-426 (RFC-052, 6.1), criterion F-1: `definitionForm` cuts the whole form a
 * definition was written in out of the revision of its source.
 */

import { describe, expect, test } from "bun:test";
import { definitionForm } from "../../src/tlisp/definition-form.ts";
import { createSourceRevision, type SourceRevision } from "../../src/tlisp/source-identity.ts";

const revision = (text: string): SourceRevision => createSourceRevision({ module: "editor/probe", origin: "core", location: "/core/probe.tlisp" }, text);
/** The line and column (from 0) of the Nth occurrence of TOKEN in TEXT, counted by `indexOf`: no tokenizer of the interpreter. */
const place = (text: string, token: string, occurrence = 0): { line: number; column: number } => {
  const offset = text.split(token).slice(0, occurrence + 1).join(token).length;
  const before = text.slice(0, offset);
  return { line: before.split("\n").length - 1, column: offset - (before.lastIndexOf("\n") + 1) };
};
const formAt = (text: string, token: string, occurrence = 0) => {
  const { line, column } = place(text, token, occurrence);
  return definitionForm(revision(text), line, column);
};

describe("SPEC-426 F-1: definitionForm", () => {
  test("F-1 a form of several lines: its whole text, and the line and column of its opening parenthesis", () => {
    const text = '(defvar probe-426-n 1)\n\n(defun probe-426-fn (x y)\n  "Two lines\nof docstring."\n  (interactive)\n  (+ x y))\n\n(defvar probe-426-m 2)\n';
    expect(place(text, "probe-426-fn")).toEqual({ line: 2, column: 7 }); // the witness: the place is that of the name
    expect(formAt(text, "probe-426-fn")).toEqual({
      text: '(defun probe-426-fn (x y)\n  "Two lines\nof docstring."\n  (interactive)\n  (+ x y))',
      line: 2,
      column: 0,
    });
  });

  test("F-1 the name on a line of its own, and a form that does not begin at the first column: the line and the column are those of the parenthesis", () => {
    const text = "(progn\n  (when t\n    (defun\n      probe-426-fn\n      ()\n      1))))\n";
    expect(formAt(text, "probe-426-fn")).toEqual({ text: "(defun\n      probe-426-fn\n      ()\n      1)", line: 2, column: 4 });
  });

  test("F-1 the innermost form around the name: a defun inside a progn is the defun, not the progn", () => {
    const text = "(progn (defun probe-426-a () 1) (defun probe-426-b (x) (* x 2)))";
    expect(formAt(text, "probe-426-a")?.text).toBe("(defun probe-426-a () 1)");
    expect(formAt(text, "probe-426-b")?.text).toBe("(defun probe-426-b (x) (* x 2))");
    // the parameter list of the first: the innermost list around its parameter token
    const { line, column } = place(text, "x");
    expect(definitionForm(revision(text), line, column)?.text).toBe("(x)");
    // a place that comes AFTER a nested list of its own form: the lists closed on the way back are not its
    const call = "(probe-426-define (mode normal) probe-426-fn () 1) (defvar probe-426-after 2)";
    expect(formAt(call, "probe-426-fn")).toEqual({ text: "(probe-426-define (mode normal) probe-426-fn () 1)", line: 0, column: 0 });
    expect(formAt(call, "probe-426-after")).toEqual({ text: "(defvar probe-426-after 2)", ...place(call, "(defvar probe-426-after") });
  });

  test("F-1 a form a macro writes: the form is the call of the macro, as it was written", () => {
    const text = "(defmacro probe-426-twice (name) (list (quote defun) name nil (list (quote *) 2 2)))\n(probe-426-twice probe-426-double)";
    expect(formAt(text, "probe-426-double")).toEqual({ text: "(probe-426-twice probe-426-double)", line: 1, column: 0 });
  });

  test("F-1 a parenthesis inside a string, and inside a comment, is not one", () => {
    const text = '(defun probe-426-fn ()\n  ;; a closing one in a comment: )\n  "a string with ( and ) in it"\n  (+ 1 1)) ;; )\n\n(defvar probe-426-after 1)';
    expect(formAt(text, "probe-426-fn")?.text).toBe('(defun probe-426-fn ()\n  ;; a closing one in a comment: )\n  "a string with ( and ) in it"\n  (+ 1 1))');
    expect(formAt(text, "probe-426-after")?.text).toBe("(defvar probe-426-after 1)");
  });

  test("F-1 an escaped quote inside a string, and a semicolon inside a string", () => {
    const text = '(defun probe-426-fn () "a \\" ( ; not a comment")\n\n(defvar probe-426-after 1)';
    expect(formAt(text, "probe-426-fn")?.text).toBe('(defun probe-426-fn () "a \\" ( ; not a comment")');
    expect(formAt(text, "probe-426-after")?.text).toBe("(defvar probe-426-after 1)");
  });

  test("F-1 two forms of the same name: the place tells them apart", () => {
    const text = "(defun probe-426-fn () 1)\n(defun probe-426-fn () 2)\n";
    expect(formAt(text, "probe-426-fn", 1)?.text).toBe("(defun probe-426-fn () 2)");
    expect(formAt(text, "probe-426-fn", 0)?.text).toBe("(defun probe-426-fn () 1)");
  });

  test("F-1 a place that begins no token, a token outside every list, a list that does not close, and a text the tokenizer refuses: undefined", () => {
    const text = "(defun probe-426-fn () 1)\n";
    const name = place(text, "probe-426-fn");
    expect(definitionForm(revision(text), name.line, name.column)).toBeDefined(); // the witness: the place of the name is a token
    expect(definitionForm(revision(text), name.line, name.column + 1)).toBeUndefined(); // inside the name
    expect(definitionForm(revision(text), name.line + 5, name.column)).toBeUndefined(); // a line past the end
    expect(definitionForm(revision("probe-426-fn\n"), 0, 0)).toBeUndefined(); // a symbol alone
    expect(definitionForm(revision("probe-426-fn (nil)"), 0, 0)).toBeUndefined(); // a symbol alone, with a closed list after it
    expect(definitionForm(revision("(defun probe-426-fn ()\n  1"), 0, 7)).toBeUndefined(); // a list that does not close
    expect(definitionForm(revision('(defun probe-426-fn () "unterminated)\n  1)'), 0, 7)).toBeUndefined(); // a string that does not close
  });

  test("F-1 a name quoted in the form that defines it belongs to the form around the quote; a name quoted alone defines nothing", () => {
    const text = "(define-thing-426 'probe-426-fn (x) 1)\n(defvar probe-426-after (list 'probe-426-fn))\n'probe-426-fn\n";
    expect(formAt(text, "probe-426-fn")).toEqual({ text: "(define-thing-426 'probe-426-fn (x) 1)", line: 0, column: 0 });
    // inside another list, the list around the quote is the innermost one
    expect(formAt(text, "probe-426-fn", 1)).toEqual({ text: "(list 'probe-426-fn)", line: 1, column: place(text, "(list 'probe").column });
    // the same with the word, as the parser reads the token
    expect(formAt("(define-thing-426 (quote probe-426-fn) (x) 1)", "probe-426-fn")).toEqual({ text: "(define-thing-426 (quote probe-426-fn) (x) 1)", line: 0, column: 0 });
    expect(formAt("(quote probe-426-fn)", "probe-426-fn")).toBeUndefined();
    expect(formAt(text, "probe-426-fn", 2)).toBeUndefined();
    // inside a quote, a list of its own is still the innermost list
    const nested = "(f '(probe-426-fn (x)))";
    const { line, column } = place(nested, "x)");
    expect(definitionForm(revision(nested), line, column)?.text).toBe("(x)");
  });

  test("F-1 an empty list and a list of one token", () => {
    const text = "(defun probe-426-fn () (nil))";
    const nil = place(text, "nil");
    expect(definitionForm(revision(text), nil.line, nil.column)?.text).toBe("(nil)");
  });
});
