/**
 * @file help-page-faces.test.ts
 * @description SPEC-423, piece 1, criterion F1-10: the help page sets its faces when it writes the
 * page (the title of the page and the titles of the sections bold, the path of the Source line blue
 * and underlined, every name in brackets blue); a page for a program sets no face.
 *
 * SPEC-428 (the page of a special form, RFC-052, 6.5) adds one kind of span: the line of the manual has
 * the title of its section bold and its text plain (a title followed by two cells and more).
 * Since SPEC-426 the line of Source of a function carries its location on the line of the title: the
 * title is the first 10 cells of the line, bold, and the location that follows is the path
 * (`test/unit/definition-source-426.test.ts`, D-7). The page of a variable keeps the path on a line
 * of its own under the title.
 */

import { describe, expect, test } from "bun:test";
import { Editor } from "../../src/editor/editor.ts";
import type { EditorState, FaceSpans, HighlightSpan } from "../../src/core/contracts/editor.ts";
import { createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";
import { defaultDarkTheme } from "../../src/syntax/types.ts";

const HEADING = { bold: true };
const LINK = { fg: "#61afef" };
const PATH = { fg: "#61afef", underline: true };
/** The face of a key on a page (RFC-054, 3.3; #446): the colour of a string in the code. */
const KEY = { fg: defaultDarkTheme.string?.fg };
/** The face of the name of a mode on a page (RFC-054, 3.3 and O-12; #446): the colour of a keyword in the code, bold. */
const MODE_NAME = { fg: defaultDarkTheme.keyword?.fg, bold: true };

const spansOf = (editor: Editor): FaceSpans => {
  const spans = (editor.getState() as { faceSpans?: FaceSpans }).faceSpans;
  if (!spans) throw new Error("the state of the editor has no faceSpans");
  return spans;
};
/** The style a cell of a line of the page is drawn with: the style of the span that holds it, or undefined. */
function styleAt(spans: FaceSpans, line: number, column: number): unknown {
  return spans[line]?.find((s) => s.start <= column && column < s.end)?.style;
}
const line = (editor: Editor, n: number): string => String(executeTlisp(editor, `(buffer-line ${n})`).value);
const count = (editor: Editor): number => Number(executeTlisp(editor, "(buffer-line-count)").value);
/** Every `[name]` of the page with its line and column, read from the text by the rule of the page since SPEC-445
 *  (#445): a name is made of the characters the tokenizer gives a symbol. */
function bracketsOf(editor: Editor): { line: number; column: number; text: string }[] {
  const out: { line: number; column: number; text: string }[] = [];
  for (let n = 0; n < count(editor); n++) {
    // the brackets of the signature of a special form (the third line of its page) name an optional part, not a
    // reference (SPEC-428): they are no name in brackets here
    if (n === 2 && line(editor, 0).startsWith("Special form: ")) continue;
    for (const m of line(editor, n).matchAll(/\[([a-zA-Z_+\-*/=<>!?&#:][a-zA-Z0-9_+\-*/=<>!?&#:]*)\]/g)) out.push({ line: n, column: m.index!, text: m[0] });
  }
  return out;
}
const openHelp = async (name: string): Promise<Editor> => {
  const editor = await createStartedEditor("");
  executeTlisp(editor, `(editor/commands/describe/describe-function "${name}")`);
  return editor;
};

describe("SPEC-423 F1-10: the help page sets its faces", () => {
  test("F1-10 the title of the page and the titles of the sections are bold", async () => {
    const editor = await openHelp("help-follow");
    const spans = spansOf(editor);
    const title = line(editor, 0);
    expect(title).toBe("Function: help-follow");
    expect(styleAt(spans, 0, 0)).toEqual(HEADING);
    expect(styleAt(spans, 0, title.length - 1)).toEqual(HEADING);
    // a line that begins with "— " and ends with "—" is the title of a section
    const titles: number[] = [];
    for (let n = 1; n < count(editor); n++) if (/^— .*—$/.test(line(editor, n))) titles.push(n);
    expect(titles.length).toBeGreaterThanOrEqual(2); // Source, Key bindings, …
    for (const n of titles) {
      expect(styleAt(spans, n, 0)).toEqual(HEADING);
      expect(styleAt(spans, n, line(editor, n).length - 1)).toEqual(HEADING);
    }
  });

  test("F1-10 the path of the Source line of the page of a variable is blue and underlined", async () => {
    const editor = await createStartedEditor("");
    executeTlisp(editor, '(editor/commands/describe/describe-variable "help-buffer-name")');
    expect(line(editor, 0)).toBe("Variable: help-buffer-name");
    const spans = spansOf(editor);
    const source = Array.from({ length: count(editor) }, (_, n) => n).find((n) => line(editor, n) === "— Source —");
    expect(source).toBeDefined();
    const path = line(editor, source! + 1);
    expect(path).toMatch(/describe\.tlisp:\d+$/);
    expect(styleAt(spans, source! + 1, 0)).toEqual(PATH);
    expect(styleAt(spans, source! + 1, path.length - 1)).toEqual(PATH);
  });

  test("F1-10 every name in brackets has the colour of a link, brackets included, and no other cell of the page has it", async () => {
    const editor = await openHelp("key-bind");
    const spans = spansOf(editor);
    const names = bracketsOf(editor);
    expect(names.length).toBeGreaterThanOrEqual(5);
    for (const { line: n, column, text } of names) {
      for (let i = 0; i < text.length; i++) expect(styleAt(spans, n, column + i)).toEqual(LINK);
      expect(styleAt(spans, n, column - 1)).not.toEqual(LINK);
      if (column + text.length < line(editor, n).length) expect(styleAt(spans, n, column + text.length)).not.toEqual(LINK);
    }
    // the whole page: every cell whose span has the colour of a link is inside a name in brackets,
    // and every name is covered cell by cell (the cells of a span that holds the colour of a link)
    const covered = new Set<string>();
    for (let n = 0; n < count(editor); n++) {
      const text = line(editor, n);
      for (const span of spans[n] ?? []) {
        expect(text.length).toBeGreaterThanOrEqual(span.end); // a span is inside its line
        for (let i = span.start; i < span.end; i++) {
          const style = span.style;
          const isLink = style.fg === "#61afef" && style.underline !== true;
          const inName = names.some((x) => x.line === n && x.column <= i && i < x.column + x.text.length);
          expect({ cell: `${n}:${i}`, isLink, inName }).toEqual({ cell: `${n}:${i}`, isLink: inName, inName });
          if (isLink) covered.add(`${n}:${i}`);
        }
      }
    }
    expect(covered.size).toBe(names.reduce((sum, x) => sum + x.text.length, 0)); // every cell of every name
  });

  const PAGES: [string, (editor: Editor) => void][] = [
    ["a command of T-Lisp (help-follow)", () => { /* describe-function "help-follow" */ }],
    ["a function of TypeScript (key-bind)", (editor) => executeTlisp(editor, '(editor/commands/describe/describe-function "key-bind")')],
    ["a variable", (editor) => executeTlisp(editor, '(editor/commands/describe/describe-variable "help-buffer-name")')],
    ["a special form the manual has an entry for (defun)", (editor) => executeTlisp(editor, '(editor/commands/describe/describe-function "defun")')],
    ["a special form the manual has no entry for (when)", (editor) => executeTlisp(editor, '(editor/commands/describe/describe-function "when")')],
  ];
  for (const [page, show] of PAGES) {
  test(`F1-10 every span of the page of ${page} is a title, the title of a line that goes on, the path of the Source line or a name in brackets`, async () => {
    const editor = await openHelp("help-follow");
    show(editor);
    const spans = spansOf(editor);
    const titles = new Set([0]);
    const paths = new Set<number>();
    // a line that begins with a title of a section and goes on after two cells (SPEC-428): the width of its title
    const titlesOfLines = new Map<number, number>();
    // the line of Source of a page of a function carries its location on the line of the title (SPEC-426)
    const onTheLine = new Set<number>();
    const keysOfLines = new Set<number>();
    for (let n = 1; n < count(editor); n++) {
      const text = line(editor, n);
      if (/^— .*—$/.test(text)) titles.add(n);
      const followed = /^— .*?—  /.exec(text);
      // the line of Source of a function begins with a title that goes on: its two spans are read by its own rule, so it is no line that goes on here
      if (followed && !/^— Source —  .+$/.test(text)) titlesOfLines.set(n, followed[0].length - 2);
      if (/^— Source —$/.test(line(editor, n - 1))) paths.add(n);
      if (/^— Source —  .+$/.test(text)) onTheLine.add(n);
      // the line under the title of the key bindings holds the keys of a function: each has the face of a key
      // since RFC-054 (M4; #446), read apart here
      if (line(editor, n - 1) === "— Key bindings —") keysOfLines.add(n);
    }
    expect(paths.size + onTheLine.size).toBeLessThanOrEqual(1);
    const kinds: Record<"title" | "path" | "link" | "key" | "mode", number> = { title: 0, path: 0, link: 0, key: 0, mode: 0 };
    for (let n = 0; n < count(editor); n++) {
      const text = line(editor, n);
      for (const span of spans[n] ?? []) {
        const piece = text.slice(span.start, span.end);
        if (titles.has(n) && span.start === 0 && span.end === text.length) { expect(span.style).toEqual(HEADING); kinds.title++; }
        // the title of the page of a variable is its first ten cells (`Variable: `): the name after them has the
        // face of a mode (RFC-054, O-12)
        else if (n === 0 && text.startsWith("Variable: ") && span.start === 0 && span.end === 10) { expect(span.style).toEqual(HEADING); kinds.title++; }
        // the title of the line of Source: its 10 cells, and no more
        else if (onTheLine.has(n) && span.start === 0 && span.end === 10 && piece === "— Source —") { expect(span.style).toEqual(HEADING); kinds.title++; }
        // the location on that line: from the twelfth cell to the end of the line
        else if (onTheLine.has(n) && span.start === 12 && span.end === text.length && /:\d+$/.test(piece)) { expect(span.style).toEqual(PATH); kinds.path++; }
        else if (onTheLine.has(n) && page.startsWith("a function of TypeScript")) throw new Error(`the line of Source of a function of TypeScript has a face past its title: ${JSON.stringify(piece)}`);
        else if (paths.has(n) && span.start === 0 && span.end === text.length) { expect(span.style).toEqual(PATH); kinds.path++; }
        else if (/^\[[a-zA-Z][-a-zA-Z0-9]*\]$/.test(piece)) { expect(span.style).toEqual(LINK); kinds.link++; }
        else if (titlesOfLines.has(n) && span.start === 0 && span.end === titlesOfLines.get(n)) { expect(span.style).toEqual(HEADING); kinds.title++; }
        // a key of the list of the key bindings, as the line spells it (a comma and a space between two)
        else if (keysOfLines.has(n) && span.face === "help-key" && text.split(", ").some((key) => key === piece)) { expect(span.style).toEqual(KEY); kinds.key++; }
        // the name of the variable on the first line of the page of a variable has the face of a mode since
        // RFC-054 (O-12): the first ten cells, `Variable: `, are the title in bold
        else if (n === 0 && span.face === "help-mode-name" && span.start === 10 && text === `Variable: ${piece}`) { expect(span.style).toEqual(MODE_NAME); kinds.mode++; }
        // … and on the line of its value (`NAME is …`)
        else if (n === 2 && span.face === "help-mode-name" && span.start === 0 && text.startsWith(`${piece} is `)) { expect(span.style).toEqual(MODE_NAME); kinds.mode++; }
        else throw new Error(`a span of another kind at ${n}:${span.start}-${span.end}: ${JSON.stringify(piece)} ${JSON.stringify(span.style)}`);
      }
    }
    expect(kinds.path).toBe(paths.size + (onTheLine.size > 0 && page.startsWith("a command of T-Lisp") ? 1 : 0)); // a location on the line: for a definition a module holds
    expect(kinds.title).toBe(titles.size + onTheLine.size + titlesOfLines.size); // the title of the page, of every section, of the line of Source, and of every line that goes on
    expect(kinds.link).toBe(bracketsOf(editor).length); // every name in brackets, and no other span
    expect(kinds.key).toBe([...keysOfLines].reduce((sum, n) => sum + line(editor, n).split(", ").length, 0)); // each key of the line of the keys, once
    // the name of a variable on its page, twice (its title and the line of its value), and nothing else (RFC-054, O-12)
    expect(kinds.mode).toBe(line(editor, 0).startsWith("Variable: ") ? 2 : 0);
  });
  }

  test("F1-10 the checked lines of the body (the docstring, the module, the source, the keys) have no span, and the cell after the name in brackets has no face", async () => {
    const editor = await openHelp("help-follow");
    const spans = spansOf(editor);
    // line 3 is the signature: only the name in brackets is blue; the rest has no face
    const signature = line(editor, 2);
    expect(signature.startsWith("[help-follow] ()")).toBe(true);
    expect(styleAt(spans, 2, 12)).toEqual(LINK);         // the closing bracket
    expect(styleAt(spans, 2, 13)).toBeUndefined();       // the blank after it
    // the docstring lines (4 to 7: SPEC-445 gave it two more) and the lines of the definition have no face; the line
    // of Source carries its location since SPEC-426. Since RFC-054 (M10) the page has no line "From module:" (the
    // module is said once, in the signature: line 2 ends with it): every line under the docstring is two higher
    expect(line(editor, 2)!.endsWith("— from module editor/commands/describe")).toBe(true);
    expect(line(editor, 8)).toBe("");
    expect(line(editor, 9)).toMatch(/^— Source —  commands\/describe\.tlisp:\d+$/);
    expect(line(editor, 24)).toBe("— Key bindings —"); // the witness: the definition is the lines 11 to 22
    // since RFC-054 (M4; #446) the keys of the function, on the line under the title of the key bindings, have the
    // face of a key: read apart here (line 25)
    expect(line(editor, 25)).toBe("Enter");
    expect(spans[25]).toEqual([{ start: 0, end: 5, face: "help-key", style: KEY }]);
    for (const n of [1, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 28]) {
      expect({ n, text: line(editor, n), spans: spans[n] ?? [] }).toEqual({ n, text: line(editor, n), spans: [] });
    }
  });

  test("F1-10 the page of a variable and the page of a special form set their faces too (SPEC-428: the page of the form is titled Special form)", async () => {
    const editor = await createStartedEditor("");
    executeTlisp(editor, '(editor/commands/describe/describe-variable "help-buffer-name")');
    expect(line(editor, 0)).toBe("Variable: help-buffer-name");
    expect(styleAt(spansOf(editor), 0, 0)).toEqual(HEADING);
    executeTlisp(editor, '(editor/commands/describe/describe-function "defun")');
    expect(line(editor, 0)).toBe("Special form: defun");
    expect(styleAt(spansOf(editor), 0, 10)).toEqual(HEADING);
  });

  test("F1-10 (SPEC-428) the line of the manual has its title bold and the rest of the line plain; the page of a form without an entry has one span, the title of the page", async () => {
    const editor = await openHelp("defun");
    const spans = spansOf(editor);
    // SPEC-434: the entry of defun in the manual ends with one line more ("Its parameters are those of the
    // lambda form above"), so the title of the manual is on line 11 of the page, not on line 9
    const manual = 11;
    expect(line(editor, 9)).toBe("Its parameters are those of the ‘lambda’ form above.");
    expect(line(editor, manual)).toBe("— Manual —  T-Lisp manual, node “Special Forms”");
    expect(styleAt(spans, manual, 0)).toEqual(HEADING);       // the first dash of the title
    expect(styleAt(spans, manual, 9)).toEqual(HEADING);       // the last dash of the title
    expect(styleAt(spans, manual, 10)).toBeUndefined();       // the cell after the title
    expect(styleAt(spans, manual, 12)).toBeUndefined();       // the first cell of the text
    expect(styleAt(spans, manual, line(editor, manual).length - 1)).toBeUndefined();
    expect(spans[manual]!.length).toBe(1);
    // the signature, the text, the example and the last line of the entry have no face
    for (const n of [2, 4, 5, 6, 7, 9, 10]) expect(spans[n] ?? []).toEqual([]);
    executeTlisp(editor, '(editor/commands/describe/describe-function "when")');
    const after = spansOf(editor);
    expect(line(editor, 0)).toBe("Special form: when");
    expect(line(editor, 4)).toBe("The T-Lisp manual has no entry for this form yet.");
    expect(styleAt(after, 4, 0)).toBeUndefined();
    expect(styleAt(after, 0, 0)).toEqual(HEADING);
    // one span on the whole page: the title
    expect(count(editor)).toBe(5);
    const everySpan = Object.entries(after).flatMap(([n, spans]) => spans.map((span) => ({ line: Number(n), ...span })));
    expect(everySpan).toEqual([{ line: 0, start: 0, end: line(editor, 0).length, face: "help-heading", style: HEADING }]);
  });

  test("F1-10 (SPEC-428) a line that begins with a title and goes on after two cells has its title bold; three lines that look like one have no face", async () => {
    const editor = await createStartedEditor("");
    executeTlisp(editor, '(editor/commands/describe/describe-to-help "Function: x" "— Note —  the text of the note\\n— One — one cell only\\n—a line—  that begins with a dash and no space\\nlast —  line")');
    const spans = spansOf(editor);
    expect(line(editor, 2)).toBe("— Note —  the text of the note");
    expect(spans[2]).toEqual([{ start: 0, end: 8, face: "help-heading", style: HEADING }]);
    expect(line(editor, 3)).toBe("— One — one cell only");
    expect(line(editor, 4)).toBe("—a line—  that begins with a dash and no space");
    expect(line(editor, 5)).toBe("last —  line");
    for (const n of [3, 4, 5]) expect({ n, spans: spans[n] ?? [] }).toEqual({ n, spans: [] });
  });

  test("F1-10 a page written again has the faces of the new page only", async () => {
    const editor = await openHelp("key-bind");
    const before = Object.keys(spansOf(editor)).length;
    expect(line(editor, 12)).toBe("key-unbind, key-bindings, key-binding"); // the witness: a line with text, and no face
    executeTlisp(editor, '(buffer-set-face 12 0 12 3 "help-count")'); // by hand, on the old page (its line of related names)
    expect((editor.getState() as { faceSpans?: FaceSpans }).faceSpans?.[12]).toEqual([{ start: 0, end: 3, style: { dim: true }, face: "help-count" }]);
    executeTlisp(editor, '(editor/commands/describe/describe-function "help-follow")');
    const spans = spansOf(editor);
    expect(Object.keys(spans).length).toBeLessThanOrEqual(before); // one line more had a span: the new page has no more lines with one
    expect(spans[12] ?? []).not.toContainEqual({ start: 0, end: 3, style: { dim: true }, face: "help-count" }); // the range set by hand went with the text of the old page
    for (let n = 0; n < count(editor); n++) {
      for (const s of spans[n] ?? []) {
        const text = line(editor, n);
        const piece = text.slice(s.start, s.end);
        // a key of the page (RFC-054, #446: the line under the title of the key bindings) is a fourth kind
        const key = n > 0 && s.face === "help-key" && line(editor, n - 1) === "— Key bindings —";
        expect(n === 0 || /^— .*—$/.test(text) || /^\[[-a-zA-Z0-9]+\]$/.test(piece) || /:\d+$/.test(text) || key).toBe(true);
      }
    }
  });

  test("F1-10 a page shown again from the history (l and r) has its faces", async () => {
    const editor = await createStartedEditor("");
    executeTlisp(editor, '(editor/commands/describe/describe-function "help-follow")');
    executeTlisp(editor, '(editor/commands/describe/describe-function "key-bind")');
    expect(line(editor, 0)).toBe("Function: key-bind");
    executeTlisp(editor, "(cursor-move 0 0)");
    await editor.handleKey("l");
    expect(line(editor, 0)).toBe("Function: help-follow");
    const spans = spansOf(editor);
    expect(styleAt(spans, 0, 0)).toEqual(HEADING);
    expect(styleAt(spans, 2, 0)).toEqual(LINK);            // [help-follow] on the line of the signature
    const source = Array.from({ length: count(editor) }, (_, n) => n).find((n) => line(editor, n).startsWith("— Source —  "))!;
    expect(styleAt(spans, source, 0)).toEqual(HEADING); // the title on the line of Source
    expect(styleAt(spans, source, 12)).toEqual(PATH);  // and its location after it (SPEC-426)
    await editor.handleKey("r");
    expect(line(editor, 0)).toBe("Function: key-bind");
    expect(styleAt(spansOf(editor), 0, 0)).toEqual(HEADING);
  });

  test("F1-10 a line that ends with a dash but does not begin with one is no title; a line of 5 cells that begins and ends with one is", async () => {
    const editor = await createStartedEditor("");
    executeTlisp(editor, '(editor/commands/describe/describe-to-help "Function: x" "a line that ends with a dash —\n\n— Source —\n/a/b.tlisp:3\nplain\n— K —\nlast\n— \nafter")');
    const spans = spansOf(editor);
    expect(line(editor, 2)).toBe("a line that ends with a dash —");
    expect(spans[2] ?? []).toEqual([]);                     // ends with a dash, begins with no one: no title
    expect(line(editor, 4)).toBe("— Source —");
    expect(styleAt(spans, 4, 0)).toEqual(HEADING);
    expect(line(editor, 5)).toBe("/a/b.tlisp:3");
    expect(styleAt(spans, 5, 0)).toEqual(PATH);             // the line after the title Source
    expect(line(editor, 6)).toBe("plain");
    expect(spans[6] ?? []).toEqual([]);
    expect(line(editor, 7)).toBe("— K —");
    expect(line(editor, 7).length).toBe(5);
    expect(styleAt(spans, 7, 0)).toEqual(HEADING);          // a title of 5 cells
    expect(line(editor, 9)).toBe("— ");
    expect(spans[9] ?? []).toEqual([]);                           // "— " alone is no title
  });

  test("F1-10 a page for a program sets no face", async () => {
    const editor = await createStartedEditor("plain text");
    const data = executeTlisp(editor, '(describe-function-data "key-bind")');
    expect(data.type).toBe("hashmap");
    expect((editor.getState() as { faceSpans?: FaceSpans }).faceSpans).toBeUndefined();
    expect((executeTlisp(editor, "(buffer-faces)") as { value: unknown[] }).value).toEqual([]);
    expect((editor.getState() as EditorState).currentBufferName ?? "test").not.toContain("Help");
  });
});
