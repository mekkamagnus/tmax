/**
 * @file face-line-840.test.ts
 * @description #840: the four primitives TypeScript adds for the tags of a Markdown buffer, each by its contract.
 *
 * `buffer-set-face-line` gives, in one call, the ranges with a face that lie on one line (the call of the per-line
 * pass of the tags). `major-mode-fontify-set` names the fontifier of a major mode. `buffer-fontify-request` says
 * that every buffer is to be read again at its next frame. `markdown-code-spans` answers the code of a line while a
 * fontifier runs. What they are used for is read in `markdown-tags-840.test.ts`; these rows read the primitives
 * alone, on an editor of the process.
 */

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { Editor } from "../../src/editor/editor.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { Either } from "../../src/utils/task-either.ts";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { valueToString } from "../../src/tlisp/values.ts";

const TEXT = ["one #a", "two #b", "three"];

/** A value of T-Lisp as one line: a list in its parentheses, a string between quotes, nil for nil. */
const show = (value: TLispValue): string =>
  value.type === "list" ? `(${(value.value as TLispValue[]).map(show).join(" ")})`
  : value.type === "string" ? JSON.stringify(value.value as string)
  : value.type === "nil" ? "nil"
  : value.type === "boolean" ? ((value.value as boolean) ? "t" : "nil")
  : String(value.value);

/** What a form answers: its value, or `ERROR: …` with the message of its error. */
const answer = (ed: Editor, form: string): string => {
  const result = ed.getInterpreter().execute(form);
  return result._tag === "Right" ? show(result.right) : `ERROR: ${String((result.left as { message?: string }).message)}`;
};

/** The ranges with a face of the buffer shown, one by line of text: `line start-col end-line end-col face`. */
const faces = (ed: Editor): string[] =>
  (executeTlisp(ed, "(buffer-faces)").value as TLispValue[]).map((range) => (range.value as TLispValue[]).map((item) => String(item.value)).join(" "));

describe("#840 the primitives: buffer-set-face-line", () => {
  let fixture: EditorFixture;
  let ed: Editor;
  beforeEach(async () => {
    fixture = await createEditorFixture();
    ed = fixture.editor;
    ed.createBuffer("notes.md", TEXT.join("\n"));
  });
  afterEach(() => fixture.dispose());

  test("gives the ranges that lie on the line, and only those: they stand after the ranges the buffer had", () => {
    executeTlisp(ed, '(buffer-set-face 0 0 0 3 "help-heading")');
    expect(answer(ed, '(buffer-set-face-line 1 (list (list 4 6 "help-key") (list 0 3 "error")))')).toBe("nil");
    expect(faces(ed)).toEqual(["0 0 0 3 help-heading", "1 4 1 6 help-key", "1 0 1 3 error"]);
  });

  test("the ranges that lay on the line are gone: a second call leaves those it gives and no other", () => {
    executeTlisp(ed, '(buffer-set-face-line 1 (list (list 4 6 "help-key") (list 0 3 "error")))');
    executeTlisp(ed, '(buffer-set-face-line 1 (list (list 4 6 "help-link")))');
    expect(faces(ed)).toEqual(["1 4 1 6 help-link"]);
  });

  test("an empty list removes the ranges of the line; a line that had none is left with the ranges it is given", () => {
    executeTlisp(ed, '(buffer-set-face-line 1 (list (list 4 6 "help-key")))');
    executeTlisp(ed, "(buffer-set-face-line 1 (list))");
    expect(faces(ed)).toEqual([]);
    executeTlisp(ed, '(buffer-set-face-line 2 (list (list 0 5 "help-note")))');
    expect(faces(ed)).toEqual(["2 0 2 5 help-note"]);
  });

  test("called again with the ranges the line has: the buffer shown stays the same object; with another range it is another buffer", () => {
    executeTlisp(ed, '(buffer-set-face-line 1 (list (list 4 6 "help-key")))');
    const before = ed.getState().currentBuffer;
    executeTlisp(ed, '(buffer-set-face-line 1 (list (list 4 6 "help-key")))');
    expect(ed.getState().currentBuffer).toBe(before);
    executeTlisp(ed, '(buffer-set-face-line 1 (list (list 4 6 "help-link")))');
    expect(ed.getState().currentBuffer).not.toBe(before);
  });

  test("a range that crosses the line is not one of the line: it stays", () => {
    executeTlisp(ed, '(buffer-set-face 1 4 2 3 "help-heading")');
    executeTlisp(ed, '(buffer-set-face-line 1 (list (list 0 3 "error")))');
    executeTlisp(ed, "(buffer-set-face-line 2 (list))");
    expect(faces(ed)).toEqual(["1 4 2 3 help-heading", "1 0 1 3 error"]);
  });

  test("the ranges of other lines stay where they are, in their order", () => {
    executeTlisp(ed, '(buffer-set-face-line 0 (list (list 0 3 "help-heading")))');
    executeTlisp(ed, '(buffer-set-face-line 2 (list (list 0 5 "help-note")))');
    executeTlisp(ed, '(buffer-set-face-line 1 (list (list 4 6 "help-key")))');
    expect(faces(ed)).toEqual(["0 0 0 3 help-heading", "2 0 2 5 help-note", "1 4 1 6 help-key"]);
  });

  test("the range may end at the cell after the last one of its line; a line of no cell takes no range", () => {
    executeTlisp(ed, '(buffer-set-face-line 1 (list (list 4 6 "help-key")))');
    expect(answer(ed, '(buffer-set-face-line 0 (list (list 0 6 "help-heading")))')).toBe("nil");
    executeTlisp(ed, "(cursor-move 2 0)");
    executeTlisp(ed, '(buffer-insert "\\n")');
    const count = ed.getState().currentBuffer!.getLineCount();
    expect(Either.isRight(count) ? count.right : -1).toBe(4);
    expect(answer(ed, "(buffer-set-face-line 2 (list))")).toBe("nil");
    expect(answer(ed, '(buffer-set-face-line 2 (list (list 0 1 "help-key")))')).toContain("outside");
    // the range of line 0 stands after the one the buffer had
    expect(faces(ed)).toEqual(["1 4 1 6 help-key", "0 0 0 6 help-heading"]);
  });

  test("refusals, each naming its cause and changing nothing", () => {
    const refused = (form: string, words: string[]): void => {
      const line = answer(ed, form);
      expect(line.startsWith("ERROR: ")).toBe(true);
      for (const word of words) expect(line).toContain(word);
      expect(faces(ed)).toEqual([]);
    };
    refused("(buffer-set-face-line 1)", ["buffer-set-face-line", "2 arguments"]);
    refused('(buffer-set-face-line 1 (list) 3)', ["buffer-set-face-line", "2 arguments"]);
    refused('(buffer-set-face-line "1" (list))', ["buffer-set-face-line", "argument 1", "number"]);
    refused('(buffer-set-face-line 1 "x")', ["buffer-set-face-line", "argument 2", "list"]);
    refused("(buffer-set-face-line 1.5 (list))", ["line 1.5", "whole number"]);
    refused("(buffer-set-face-line -1 (list))", ["line -1", "outside the buffer"]);
    refused("(buffer-set-face-line 3 (list))", ["line 3", "outside the buffer"]);
    refused('(buffer-set-face-line 1 (list (list 4 6)))', ["range 1", "three"]);
    refused('(buffer-set-face-line 1 (list "x"))', ["range 1"]);
    refused('(buffer-set-face-line 1 (list (list "4" 6 "help-key")))', ["range 1", "number"]);
    refused('(buffer-set-face-line 1 (list (list 4 6 "window")))', ["range 1", "window", "help-key"]);
    refused('(buffer-set-face-line 1 (list (list 6 4 "help-key")))', ["range 1", "backwards"]);
    refused('(buffer-set-face-line 1 (list (list 0 8 "help-key")))', ["range 1", "outside", "6 cells"]);
    refused('(buffer-set-face-line 1 (list (list -1 2 "help-key")))', ["range 1", "outside"]);
    refused('(buffer-set-face-line 1 (list (list 4 6 "help-key") (list 0 99 "error")))', ["range 2", "outside"]);
  });

  test("the ranges follow the text of the line after the call, as any range with a face does", () => {
    executeTlisp(ed, '(buffer-set-face-line 1 (list (list 4 6 "help-key")))');
    executeTlisp(ed, "(cursor-move 1 0)");
    executeTlisp(ed, '(buffer-insert "x and ")');
    expect(faces(ed)).toEqual(["1 10 1 12 help-key"]);
  });
});

describe("#840 the primitives: major-mode-fontify-set and buffer-fontify-request (through the door)", () => {
  let fixture: EditorFixture;
  let ed: Editor;
  beforeEach(async () => {
    fixture = await createEditorFixture();
    ed = fixture.editor;
    ed.createBuffer("notes.md", TEXT.join("\n"));
    // a fontifier of the test: it writes down what it is handed
    executeTlisp(ed, "(defun tags-840-first (lines) (setq tags-840-seen (cons (list 1 lines) tags-840-seen)) t)");
    executeTlisp(ed, "(defun tags-840-second (lines) (setq tags-840-seen (cons (list 2 lines) tags-840-seen)) t)");
    executeTlisp(ed, "(defvar tags-840-seen (list))");
  });
  afterEach(() => fixture.dispose());

  const seen = (): string[] => (executeTlisp(ed, "(reverse tags-840-seen)").value as TLispValue[]).map(show);

  test("the fontifier of the mode of the buffer shown is handed the whole buffer at the frame; set again, the last name stands; an empty name takes it away", () => {
    expect(answer(ed, '(major-mode-fontify-set "fundamental" "tags-840-first")')).toBe('"fundamental"');
    ed.getState();
    ed.getState();
    expect(seen()).toEqual(["(1 t)"]);
    executeTlisp(ed, '(major-mode-fontify-set "fundamental" "tags-840-second")');
    ed.getState();
    expect(seen()).toEqual(["(1 t)", "(2 t)"]);
    expect(answer(ed, '(major-mode-fontify-set "fundamental" "")')).toBe('"fundamental"');
    executeTlisp(ed, "(buffer-fontify-request)");
    ed.getState();
    expect(seen()).toEqual(["(1 t)", "(2 t)"]);
  });

  test("buffer-fontify-request: the next frame hands the whole buffer again; answers nil; takes no argument", () => {
    executeTlisp(ed, '(major-mode-fontify-set "fundamental" "tags-840-first")');
    ed.getState();
    expect(answer(ed, "(buffer-fontify-request)")).toBe("nil");
    ed.getState();
    ed.getState();
    expect(seen()).toEqual(["(1 t)", "(1 t)"]);
    expect(answer(ed, "(buffer-fontify-request 1)")).toContain("no arguments");
  });

  test("refusals: a mode that is not registered, the count of arguments, a name that is not a string; each leaves what stood", () => {
    expect(answer(ed, '(major-mode-fontify-set "no-such-mode" "tags-840-first")')).toContain("no-such-mode");
    expect(answer(ed, '(major-mode-fontify-set "fundamental" 1)')).toContain("position 2");
    expect(answer(ed, '(major-mode-fontify-set 1 "tags-840-first")')).toContain("position 1");
    expect(answer(ed, '(major-mode-fontify-set "fundamental")')).toContain("2 arguments");
    ed.getState();
    expect(seen()).toEqual([]);
  });
});

describe("#840 the primitives: markdown-code-spans", () => {
  let fixture: EditorFixture;
  let ed: Editor;
  beforeEach(async () => {
    fixture = await createEditorFixture();
    ed = fixture.editor;
    ed.createBuffer("notes.md", "a `b\n#todo c` #next\n");
  });
  afterEach(() => fixture.dispose());

  test("asked outside a fontifier it is an error that says so", () => {
    const line = answer(ed, "(markdown-code-spans 1)");
    expect(line.startsWith("ERROR: ")).toBe(true);
    expect(line).toContain("markdown-code-spans");
    expect(line).toContain("fontifier");
    expect(answer(ed, "(markdown-code-spans)")).toContain("1 argument");
    expect(answer(ed, '(markdown-code-spans "1")')).toContain("number");
  });
});

describe("#840 the reference of T-Lisp", () => {
  test("it has an entry by primitive of the piece, once, and every line of the examples of an entry gives what the entry says", async () => {
    const source = readFileSync(join(import.meta.dir, "../../docs/tmax/tlisp.texinfo"), "utf-8");
    const built = readFileSync(join(import.meta.dir, "../../docs/tmax/tlisp.info"), "utf-8");
    const entry = (name: string): string => {
      // an entry begins a line: its name, then a blank or the end of the line (an entry with no argument)
      const start = source.search(new RegExp(`^@deffn Function ${name}( |$)`, "m"));
      expect([name, start >= 0]).toEqual([name, true]);
      return source.slice(start, source.indexOf("@end deffn", start));
    };
    for (const name of ["buffer-set-face-line", "buffer-fontify-request", "major-mode-fontify-set", "markdown-code-spans"]) {
      // an entry begins a line of the .info: ` -- Function: NAME`
      expect([name, built.split("\n").filter((line) => new RegExp(`^ -- Function: ${name}( |$)`).test(line)).length]).toEqual([name, 1]);
      const fixture = await createEditorFixture();
      const ed = fixture.editor;
      try {
        // `;; the buffer holds these lines:` names the lines of the buffer of the block that follows
        let hold = false;
        const held: string[] = [];
        let checked = 0;
        let inExample = false;
        for (const raw of entry(name).split("\n")) {
          const line = raw.replace(/@([{}@])/g, "$1").trim();
          // the lines of the blocks of examples alone are run
          if (line === "@example") { inExample = true; continue; }
          if (line === "@end example") { inExample = false; continue; }
          if (!inExample) continue;
          if (line.startsWith(";; the buffer holds these lines:")) { hold = true; continue; }
          if (hold && line.startsWith(";;")) { held.push(line.slice(2).trim()); continue; }
          hold = false;
          if (line === "" || line.startsWith(";;") || line.startsWith("@")) continue;
          if (held.length > 0) { ed.createBuffer("notes.md", held.join("\n")); held.length = 0; }
          const at = line.indexOf("; => ");
          const form = (at < 0 ? line : line.slice(0, at)).trim();
          // the two escapes of the manual in an expected text: `\n` is a newline and `\"` a quote
          const expected: string | null = at < 0 ? null : line.slice(at + 5).replace(/\\(["n])/g, (_m, c: string) => (c === "n" ? "\n" : '"'));
          const result = ed.getInterpreter().execute(form);
          const got = result._tag === "Right" ? valueToString(result.right) : `error "${(result.left as { message: string }).message}"`;
          // a frame is read from the buffer after each line, as the editor reads one after a command
          ed.getEditorState();
          expect([name, form, got] as (string | null)[]).toEqual([name, form, expected] as (string | null)[]);
          if (expected !== null) checked++;
        }
        expect([name, checked > 0]).toEqual([name, true]);
      } finally {
        fixture.dispose();
      }
    }
  }, 60000);
});
