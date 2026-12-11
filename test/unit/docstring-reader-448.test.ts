/**
 * @file docstring-reader-448.test.ts
 * @description #448 / SPEC-448 (RFC-054, piece 2), the reader of a docstring: a backslash that is
 * escaped in the source of a docstring stays in the text of the help (RFC-054, 3.4; M9).
 *
 * A string literal of T-Lisp is unescaped twice (in the tokenizer and again in the parser), and the
 * sources are written for it; a DOCSTRING is read once. The backslash in every T-Lisp source of
 * this file is written as the character it is (`BS`): no reading of TypeScript stands between.
 */

import { beforeEach, describe, test, expect } from "bun:test";
import { createEditorFixture, createStartedEditor } from "../helpers/editor-fixture.ts";
import { MockFileSystem } from "../mocks/filesystem.ts";
import { createStandaloneInterpreter } from "../../src/tlisp/profiles/standalone.ts";

type Started = Awaited<ReturnType<typeof createStartedEditor>>;

const BS = String.fromCharCode(92); // one backslash, as a character of the T-Lisp source
const D = "editor/commands/describe";
const K = "editor/keymaps";

/** A form evaluated in the global scope; its answer as a plain value, or the words of its error. */
const ev = (ed: Started, form: string): unknown => {
  const r = ed.getInterpreter().execute(form) as { _tag: "Left" | "Right"; left?: { message: string }; right?: { type: string; value?: unknown } };
  if (r._tag === "Left") return `ERROR ${r.left?.message}`;
  const plain = (v: unknown): unknown => {
    if (v === null || v === undefined || typeof v !== "object") return v;
    const x = v as { type?: string; value?: unknown };
    if (x.type === "list" && Array.isArray(x.value)) return x.value.map(plain);
    if (x.type === "hashmap" && x.value instanceof Map) return Object.fromEntries([...x.value.entries()].map(([k, w]) => [k, plain(w)]));
    if (x.type === "nil") return null;
    if ("value" in x) return x.value;
    return v;
  };
  return plain(r.right);
};
const text = (ed: Started, form: string): string => String(ev(ed, form));

/** The docstrings of the test, each with an escaped backslash (`C-\`), an escaped quote and a line break.
 *  DOC is the TEXT of a docstring after it is read: `C-` and one backslash, and the quotes. */
const DOC_TEXT = `Press C-${BS} to return, then "q". A second sentence.`;
/** The same docstring as the SOURCE holds it: two backslashes, and each quote escaped. */
const DOC_SOURCE = `Press C-${BS}${BS} to return, then ${BS}"q${BS}". A second sentence.`;
/** A docstring made at run time from two literals: four backslashes in the source are one after the two readings. */
const MADE_TEXT = `Made C-${BS} once.`;
const SOURCE = `
(defmacro t448-m () "Macro doc C-${BS}${BS} x. A second sentence." '(list))
(defvar t448-v 3 "Variable doc C-${BS}${BS} x. A second sentence.")
(defun t448-f () "${DOC_SOURCE}" (list "a${BS}${BS}b" "${BS}${BS}("))
(defun t448-c () "Command doc C-${BS}${BS} x. A second sentence." (interactive) nil)
(defvar t448-l (lambda () "Lambda doc C-${BS}${BS} x. A second sentence." nil))
(defmacro t448-def (name) (list 'defun name '() (concat "Made C-" "${BS}${BS}${BS}${BS}" " once.") 'nil))
(t448-def t448-made)`;

let ed: Started;
beforeEach(async () => { ed = await createStartedEditor("one\ntwo\nthree\n"); ev(ed, SOURCE); });

describe("SPEC-448: the reader of a docstring (M9)", () => {
  test("B1: M9, the docstring of shell-start is read from its source and keeps the backslash of its key", () => {
    expect(text(ed, "(require-module editor/commands/shell)")).not.toMatch(/ERROR/);
    const doc = text(ed, `(${D}/documentation 'shell-start)`);
    expect(doc).toContain(`Press C-${BS} to return to the editor.`);
    expect(doc).not.toContain("Press C- to return");
    // the page of the function shows the same text
    const page = text(ed, `(${D}/help-function-text "shell-start")`);
    expect(page).toContain(`Press C-${BS} to return to the editor.`);
  });

  test("B2: the four places — a defun, a lambda, a defmacro and a defvar keep an escaped backslash in their docstring", () => {
    expect(text(ed, `(${D}/documentation "t448-f")`)).toBe(DOC_TEXT);
    expect(text(ed, "(get-command-documentation \"t448-l\")")).toBe("Lambda doc C-\\ x. A second sentence.");
    const macro = ev(ed, '(describe-form-data "t448-m")') as Record<string, string>;
    expect(macro["text"]).toBe("Macro doc C-\\ x. A second sentence.");
    const variable = ev(ed, '(describe-variable-data "t448-v")') as Record<string, string>;
    expect(variable["docstring"]).toBe("Variable doc C-\\ x. A second sentence.");
  });

  test("B3: the other escapes of a docstring read as before: a quote is a quote, and a new line is a line break", () => {
    // `\"` in the source is a quote in the docstring (DOC_SOURCE has two); `\n` in the source is one line break
    ev(ed, `(defun t448-n () "First line${BS}nSecond line." nil)`);
    expect(text(ed, `(${D}/documentation "t448-f")`)).toContain(`then "q". A second sentence.`);
    expect(text(ed, `(${D}/documentation "t448-n")`)).toBe("First line\nSecond line.");
  });

  test("B4: every other string is read as before: a literal in a body keeps the two readings", () => {
    // the same two backslashes that a docstring keeps: in a string of a body they are gone (`\\(` is `(`)
    expect(text(ed, `(length "a${BS}${BS}b")`)).toBe("2");
    expect(text(ed, `(length "${BS}${BS}(")`)).toBe("1");
    expect(ev(ed, "(t448-f)")).toEqual(["ab", "("]);
    expect(ev(ed, `(string= "${BS}${BS}(" "(")`)).toBe(true);
  });

  test("B5: a docstring made at run time is the string it is", () => {
    // (concat "Made C-" "\\\\") makes a string with ONE backslash under the two readings; the defun
    // that the macro writes gets that string: no literal of the source is read for it again
    expect(text(ed, `(${D}/documentation "t448-made")`)).toBe(MADE_TEXT);
  });

  test("B6: every reader of a docstring shows the backslash — the page of a function, of a macro, of a variable", () => {
    const page = text(ed, `(${D}/help-function-text "t448-f")`);
    expect(page).toContain(DOC_TEXT); // the docstring, under the title of the page
    expect(page).not.toContain("Press C- to return");
    // the page of a macro is opened in *Help* by the command of T-Lisp; the buffer is switched to it
    const macroPage = text(ed, `(progn (${D}/describe-function "t448-m") (buffer-text))`);
    expect(macroPage).toContain(`Macro doc C-${BS} x.`);
    ev(ed, '(switch-to-buffer "test")');
    const variable = text(ed, `(${D}/help-variable-text "t448-v")`);
    expect(variable).toContain(`Variable doc C-${BS} x.`);
  });

  test("B6: every reader of a docstring shows the backslash — the page of a key, a row of the page of the mode", () => {
    ev(ed, `(${K}/buffer-set-keymap (buffer-current) (${K}/keymap-init "t448"))`);
    ev(ed, `(${K}/keymap-set-key (${K}/buffer-keymap (buffer-current)) "x" "(t448-f)")`);
    ev(ed, `(${K}/keymap-set-key (${K}/buffer-keymap (buffer-current)) "y" "(t448-c)")`);
    const key = text(ed, `(${D}/help-key-text "x")`);
    expect(key).toContain(DOC_TEXT);
    expect(key).not.toContain("Press C- to return");
    const mode = text(ed, `(${D}/help-mode-text)`);
    const row = mode.split("\n").find((line) => line.startsWith("  y ")) ?? "";
    expect(row).toContain("Command doc C-\\ x.");
  });

  test("B6: every reader of a docstring shows the backslash — the page of apropos, the list of M-x", () => {
    const apropos = text(ed, `(${D}/apropos-text "t448-c")`);
    expect(apropos).toContain("Command doc C-\\ x. A second sentence.");
    // the pattern names no backslash: it is a regular expression, read by its own rules
    const aproposDoc = text(ed, `(${D}/apropos-documentation-text "Command doc C-")`);
    expect(aproposDoc).toContain("Command doc C-\\ x. A second sentence.");
    const mx = (ev(ed, '(filter (lambda (d) (string= (hashmap-get d "name") "t448-c")) (callable-command-details))') as Record<string, unknown>[])[0]!;
    expect(mx["documentation"]).toBe("Command doc C-\\ x. A second sentence."); // the first line is the whole text
    expect(text(ed, "(get-command-documentation \"t448-c\")")).toBe("Command doc C-\\ x. A second sentence.");
    // the cut keeps the backslash: seventeen characters of the text, then the ellipsis
    expect(text(ed, "(get-command-documentation-truncated \"t448-c\" 20)")).toBe("Command doc C-" + BS + " x...");
  });

  test("B8: the four other paths that read a docstring keep the backslash: the init file of the user, read-from-string, the standalone interpreter, a literal a macro hands on", async () => {
    // the init file of the user: a file the editor reads when it starts
    const fs = new MockFileSystem();
    await fs.writeFile("/test/init-448.tlisp", `(defun t448-init () "Init doc C-${BS}${BS} x." nil)`);
    const fixture = await createEditorFixture({ filesystem: fs, initFilePath: "/test/init-448.tlisp" });
    try {
      const read = (form: string): unknown => {
        const r = fixture.editor.getInterpreter().execute(form) as { _tag: "Left" | "Right"; left?: { message: string }; right?: { value?: unknown } };
        return r._tag === "Left" ? `ERROR ${r.left?.message}` : r.right?.value;
      };
      expect(read(`(${D}/documentation "t448-init")`)).toBe("Init doc C-" + BS + " x.");
    } finally { fixture.dispose(); }
    // a form read at run time from its text, then evaluated: the literal is the parser's
    const form = `(defun t448-read () "Read doc C-${BS}${BS}${BS}${BS} x." (interactive) nil)`; // the text of the form holds two backslashes
    expect(ev(ed, `(eval (read-from-string ${JSON.stringify(form)}))`)).not.toMatch(/^ERROR/);
    expect(text(ed, `(${D}/documentation "t448-read")`)).toBe("Read doc C-" + BS + " x.");
    // a literal that a macro hands on to the place of a docstring is a literal of the source: read once there,
    // and read as before where the same literal is a value
    const passed = "Passed doc C-" + BS + BS + " x."; // the source holds two backslashes
    ev(ed, `(progn (defmacro t448-def-with (name doc) (list 'defun name '() doc 'nil)) (t448-def-with t448-passed "${passed}") (defvar t448-as-value "${passed}") nil)`);
    expect(text(ed, `(${D}/documentation "t448-passed")`)).toBe("Passed doc C-" + BS + " x.");
    expect(ev(ed, "(length t448-as-value)")).toBe("Passed doc C- x.".length); // twice: the two backslashes are gone
    // the standalone interpreter: its `doc` prints the docstring of a function
    const standalone = createStandaloneInterpreter();
    const run = (code: string): unknown => {
      const r = standalone.execute(code) as { _tag: "Left" | "Right"; left?: { message: string }; right?: { value?: unknown } };
      return r._tag === "Left" ? `ERROR ${r.left?.message}` : r.right?.value;
    };
    run(`(defun t448-alone () "Alone doc C-${BS}${BS} x." nil)`);
    expect(run("(doc t448-alone)")).toBe("t448-alone\nAlone doc C-" + BS + " x.");
  });

  test("B7: the one docstring whose source changed keeps the text of main", () => {
    // markdown-toggle-checkbox wrote four backslashes where its text shows one; its source now writes two
    expect(String(ev(ed, "(require-module editor/commands/markdown)"))).not.toMatch(/ERROR/);
    const doc = text(ed, `(${D}/documentation "markdown-toggle-checkbox")`);
    expect(doc).toContain("its regex used " + BS + "s- where " + BS + "s+ was meant");
    expect(doc).toContain("e.g. " + BS + "[ xX" + BS + "], silently never matches");
    expect(doc.split(BS).length - 1).toBe(4); // four backslashes in the text, as on main
  });
});
