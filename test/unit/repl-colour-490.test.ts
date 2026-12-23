/**
 * @file repl-colour-490.test.ts
 * @description SPEC-490: the REPL buffer gets its colours. The criteria C-1 to C-9 and C-11 of the spec;
 * C-10 and C-12 ask for the record of a run and are judged once at the end.
 *
 * The rows are written before the change (step c) and shown red on `main` `8f5e4e74` first
 * (`GRADE/490/red-on-main-5.log`: 22 fail), except four that hold on `main` by nature and whose red is shown by
 * the mutations of the piece: the two guards of C-5 (what the change must not break) and the two rows of C-2 in
 * the renderers (the absence of a token on a line of an output: nothing is coloured on `main`).
 *
 * Every transcript is made by the keys of the real REPL in an editor of the fixture.
 */

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Editor } from "../../src/editor/editor.ts";
import type { EditorState } from "../../src/core/contracts/editor.ts";
import type { TextBuffer } from "../../src/core/contracts/buffer.ts";
import type { EvalContext, TLispFunctionImpl, TLispValue } from "../../src/tlisp/types.ts";
import { Either } from "../../src/utils/task-either.ts";
import { createEditorFixture, createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";
import { privateHomePerRow } from "../helpers/private-home.ts";
import { afterEach, beforeEach } from "bun:test";
import { tokenizeTerminalInput } from "../../src/frontend/render/input.ts";
import { captureFrame } from "../../src/render/capture-frame.ts";
import { FACE_NAMES, FACE_STYLES } from "../../src/syntax/faces.ts";
import { codesAt } from "../helpers/ansi-cells.ts";
// A namespace import: on a main without the export a test that needs it fails, not the file.
import * as tui from "../../src/client/tui-client.ts";

/** A T-Lisp value as a plain value: a list becomes an array, a hashmap an object, nil becomes null. */
const plain = (value: unknown): unknown => {
  const v = value as { type?: string; value?: unknown } | null;
  if (v === null || typeof v !== "object") return v;
  if (v.type === "nil") return null;
  if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
  if (Array.isArray(v)) return v.map(plain);
  if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [plain(k), plain(x)]));
  return "value" in v ? plain(v.value) : v;
};

type Ev = (expr: string) => unknown;

/** An editor with a buffer of a T-Lisp file: the form of a function of a file, for SPC l l. */
async function fileBuffer() {
  const fixture = await createEditorFixture({ initialContent: "(defun c490 (n)\n  (+ n missing-c490))\n" });
  const ev: Ev = (expr) => plain(fixture.executeTlisp(expr).value);
  const keys = async (input: string) => {
    for (const key of tokenizeTerminalInput(input).keys) await fixture.editor.handleKey(key);
  };
  fixture.executeTlisp('(set-buffer-filename "/tmp/c490.tlisp")');
  fixture.executeTlisp('(major-mode-set "lisp")');
  return { ...fixture, ev, keys, text: () => ev("(buffer-text)") };
}

/** An editor with the REPL opened by its keys; `keys` types at the terminal. */
async function repl(initialContent = "") {
  const fixture = await createEditorFixture({ initialContent });
  const ev: Ev = (expr) => plain(fixture.executeTlisp(expr).value);
  const keys = async (input: string) => {
    for (const key of tokenizeTerminalInput(input).keys) await fixture.editor.handleKey(key);
  };
  await keys(" ;tlisp-repl\r");
  return { ...fixture, ev, keys, text: () => ev("(buffer-text)") };
}

/** The declared ranges of the current buffer: `((FIRST LAST "LANGUAGE") …)`. */
const languages = (ev: Ev): unknown => ev('(mapcar (lambda (r) (list (nth 0 r) (nth 1 r) (nth 2 r))) (buffer-languages))');
/** The ranges with a face of the current buffer: `((START-LINE START-COL END-LINE END-COL "FACE") …)`, by their place. */
const faces = (ev: Ev): unknown => {
  const all = ev('(mapcar (lambda (r) (list (nth 0 r) (nth 1 r) (nth 2 r) (nth 3 r) (nth 4 r))) (buffer-faces))') as unknown[];
  return [...all].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
};
const LISP = (first: number, last: number): unknown => [first, last, "lisp"];

// ---- the two renderers -------------------------------------------------------------------------------------------
const BLUE = "\x1b[38;2;97;175;239m"; // help-link, #61afef
const RED = "\x1b[38;2;224;108;117m"; // the face `error`, #e06c75
const NUMBER = "\x1b[38;2;209;154;102m";
const DIM = "\x1b[2m"; // with the colour of a comment
const TOKENS = [NUMBER, "\x1b[38;2;171;178;191m", "\x1b[38;2;198;120;221m", "\x1b[38;2;229;192;123m", "\x1b[38;2;152;195;121m", "\x1b[38;2;92;99;112m"]; // number, punctuation, keyword, function, string, comment
const CONFIG_NO_NUMBERS = { theme: "dark", tabSize: 2, autoSave: false, keyBindings: {}, maxUndoLevels: 100, showLineNumbers: false, relativeLineNumbers: false, wordWrap: false };
/** A state on the buffer of the editor, without line numbers and without wrap; FILE as the name of its file when given. */
const frame = (editor: Editor, file?: string): EditorState => {
  const s = editor.getState();
  return { ...s, config: { ...s.config, ...CONFIG_NO_NUMBERS }, activeMinorModes: [], currentFilename: file };
};
/** The writes of the terminal client for one frame on a terminal of WIDTH x HEIGHT (the function of the client itself). */
function clientWrites(state: EditorState, width: number, height: number): string[] {
  const render = (tui as unknown as { renderFrame?: (state: EditorState) => void }).renderFrame;
  if (!render) throw new Error("the terminal client does not export its render as renderFrame");
  const written: string[] = [];
  const out = process.stdout as unknown as { write: (chunk: string) => boolean; columns?: number; rows?: number };
  const original = out.write;
  const { columns, rows } = out;
  out.write = (chunk: string) => { written.push(chunk); return true; };
  out.columns = width;
  out.rows = height;
  try {
    render(state);
  } finally {
    out.write = original;
    out.columns = columns;
    out.rows = rows;
  }
  return written;
}
const rowOf = (write: string): string => write.slice(write.indexOf("H") + 1);
/** The rows of the buffer, by each renderer: the capture, and the writes of the terminal client (each row of the screen is one write). */
const RENDERERS: [string, (editor: Editor, file: string | undefined, width: number, height: number) => string[]][] = [
  ["the capture", (editor, file, width, height) => captureFrame(frame(editor, file), width, height)],
  ["the terminal client", (editor, file, width, height) => clientWrites(frame(editor, file), width, height).filter((w) => /^\x1b\[\d+;\d+H/.test(w)).map(rowOf).slice(0, height - 1)],
];
/** The transcript of five lines the rows of the renderers read: a value, a form of several lines, an error. */
const FIVE = ['(+ 1 2)', '(defun c490 (n)\n  (* n\n     2)) ; twice', 'missing-c490'];
const FIVE_TEXT = "TLISP> (+ 1 2)\n=> 3\nTLISP> (defun c490 (n)\n  (* n\n     2)) ; twice\n=> c490\nTLISP> missing-c490\nError: Undefined symbol: missing-c490\nTLISP> ";

/** Count the calls of a builtin of THIS editor: the primitive is replaced, for the test, by one that counts and answers as the original. */
function countCalls(editor: Editor, name: string): () => number {
  const interpreter = editor.getInterpreter();
  const original = interpreter.builtinsEnv.lookup(name);
  if (!original || original.type !== "function") throw new Error(`no builtin ${name}`);
  const impl = original.value as TLispFunctionImpl;
  let n = 0;
  interpreter.defineBuiltin(name, (args: TLispValue[], context?: EvalContext) => { n++; return impl(args, context); });
  return () => n;
}

// #839 p3 item 3: the REPL keeps its history in a file under HOME (each input at the prompt is a line of it, and a
// new editor reads it at its first need): the rows of this file type at the prompt, so each row has a HOME of its own.
const home = privateHomePerRow("c490-home-");
beforeEach(() => home.enter());
afterEach(() => home.leave());

describe("SPEC-490 C-1: one range by form, declared in lisp", () => {
  test("C-1 a form of one line: its line is declared in lisp, one range with both ends in", async () => {
    const { ev, keys, text, dispose } = await repl();
    try {
      await keys("(+ 1 2)\r");
      expect(text()).toBe("TLISP> (+ 1 2)\n=> 3\nTLISP> ");
      expect(languages(ev)).toEqual([LISP(0, 0)]);
    } finally { dispose(); }
  });

  test("C-1 a form of several lines with a comment after it: one range over its lines; two entries: two ranges, in the order of the transcript", async () => {
    const { ev, keys, dispose } = await repl();
    try {
      await keys(FIVE[0] + "\r");
      await keys(FIVE[1]! + "\r");
      expect(languages(ev)).toEqual([LISP(0, 0), LISP(2, 4)]);
    } finally { dispose(); }
  });

  for (const [renderer, rows] of RENDERERS) {
    test(`C-1 ${renderer}: the form has, cell for cell, the tokens of the same lines alone in a buffer of a .tlisp file`, async () => {
      const { editor, ev, keys, text, dispose } = await repl();
      const file = await createStartedEditor("(+ 1 2)\n(defun c490 (n)\n  (* n\n     2)) ; twice\nplain"); // a last line for the cursor
      try {
        await keys(FIVE[0] + "\r");
        await keys(FIVE[1] + "\r");
        expect(text()).toBe(FIVE_TEXT.slice(0, FIVE_TEXT.indexOf("TLISP> missing-c490")) + "TLISP> ");
        executeTlisp(file, "(cursor-move 4 2)"); // the block cursor is on the last line, which this test does not read
        const shown = rows(editor, undefined, 90, 10);
        const inFile = rows(file, "x.tlisp", 90, 10);
        // the premise: the form of a buffer of a .tlisp file has tokens
        expect(codesAt(inFile[1]!, 1)).toContain(TOKENS[2]!);
        // line 0 of the transcript is line 0 of the file, and lines 2, 3, 4 are its lines 1, 2, 3. The first line of an entry has the
        // prompt in its first seven cells; the cells after them, and every cell of a line of several, are the cells of the file
        for (const [n, m, prompt] of [[0, 0, 7], [2, 1, 7], [3, 2, 0], [4, 3, 0]] as const) {
          const width = String(ev(`(buffer-line ${n})`)).length - prompt;
          for (let c = 0; c < width; c++) {
            expect({ n, c, codes: codesAt(shown[n]!, prompt + c) }).toEqual({ n, c, codes: codesAt(inFile[m]!, c) });
          }
        }
      } finally { dispose(); (file as unknown as { dispose?: () => void }).dispose?.(); }
    });
  }
});

describe("SPEC-490 C-2: a value and an error are not tokenized", () => {
  test("C-2 no line of a value or of an error is declared", async () => {
    const { ev, keys, text, dispose } = await repl();
    try {
      for (const form of FIVE) await keys(form + "\r");
      await keys("nil\r");
      expect(text()).toBe(FIVE_TEXT + "nil\n=> nil\nTLISP> ");
      expect(languages(ev)).toEqual([LISP(0, 0), LISP(2, 4), LISP(6, 6), LISP(8, 8)]);
    } finally { dispose(); }
  });

  for (const [renderer, rows] of RENDERERS) {
    test(`C-2 ${renderer}: no cell of a value or of an error has the code of a token (=> nil, => 42, a number inside a message are plain)`, async () => {
      const { editor, keys, ev, dispose } = await repl();
      try {
        for (const form of FIVE) await keys(form + "\r");
        await keys("(* 6 7)\rnil\r");
        // thirteen lines of transcript (0 to 12): line 1 `=> 3`, line 5 `=> c490`, line 9 `=> 42`, line 11 `=> nil`
        expect([ev("(buffer-line 9)"), ev("(buffer-line 11)"), ev("(buffer-line-count)")]).toEqual(["=> 42", "=> nil", 13]);
        const shown = rows(editor, undefined, 90, 20); // a window that holds every line
        // the three cells of the marker may have the face, the value has no token
        for (const n of [1, 5, 9, 11]) for (let c = 3; c < String(ev(`(buffer-line ${n})`)).length; c++) expect({ n, c, codes: codesAt(shown[n]!, c) }).toEqual({ n, c, codes: [] });
        // line 7 `Error: Undefined symbol: missing-c490`: the cells may have the face of an error, and no token (490 is a number for the tokenizer)
        for (let c = 0; c < String(ev("(buffer-line 7)")).length; c++) expect(codesAt(shown[7]!, c).filter((code) => TOKENS.includes(code))).toEqual([]);
        // the error that prints its place: line 5 holds two numbers and a path, and no cell of lines 4 and 5 has a token
        const placed = await withPlacedError(rows);
        try {
          for (const n of [4, 5]) for (let c = 0; c < String(placed.ev(`(buffer-line ${n})`)).length; c++) expect({ n, c, codes: codesAt(placed.shown[n]!, c).filter((code) => TOKENS.includes(code)) }).toEqual({ n, c, codes: [] });
        } finally { placed.dispose(); }
      } finally { dispose(); }
    });
  }
});

describe("SPEC-490 C-3: the prompt and the marker of a value are blue", () => {
  test("C-3 buffer-faces answers the seven cells of each prompt and the three cells of each marker, the prompt of the draft included, and nothing else", async () => {
    const { ev, keys, text, dispose } = await repl();
    try {
      for (const form of FIVE) await keys(form + "\r");
      expect(faces(ev)).toEqual([
        [0, 0, 0, 7, "help-link"], [1, 0, 1, 3, "help-link"],
        [2, 0, 2, 7, "help-link"], [5, 0, 5, 3, "help-link"],
        [6, 0, 6, 7, "help-link"], [7, 0, 7, String(ev("(buffer-line 7)")).length, "error"], [8, 0, 8, 7, "help-link"],
      ]);
      expect(text()).toBe(FIVE_TEXT);
    } finally { dispose(); }
  });

  test("C-3 the prompt of an entry printed from a file (SPC l l) has the face too, and its marker", async () => {
    const { ev, keys, text, dispose } = await fileBuffer();
    try {
      await keys(" ll");
      await keys(" ;tlisp-repl\r");
      expect(text()).toBe("TLISP> (defun c490 (n)\n  (+ n missing-c490))\n=> c490\nTLISP> ");
      expect([languages(ev), faces(ev)]).toEqual([[LISP(0, 1)], [[0, 0, 0, 7, "help-link"], [2, 0, 2, 3, "help-link"], [3, 0, 3, 7, "help-link"]]]);
    } finally { dispose(); }
  });

  test("C-3 a print from a file into a REPL that has its colour: the face of the draft's prompt goes down with its line, and the new entry has the face on its prompt and on its marker", async () => {
    const { ev, keys, text, dispose } = await fileBuffer();
    try {
      await keys(" ll");
      await keys(" ;tlisp-repl\r(c490 9");
      expect(faces(ev)).toContainEqual([3, 0, 3, 7, "help-link"]); // the prompt of the draft
      await keys("\x1b");
      await keys("q");
      await keys(" ll");
      await keys(" ;tlisp-repl\r");
      const source = "(defun c490 (n)\n  (+ n missing-c490))\n=> c490\n";
      expect(text()).toBe("TLISP> " + source + "TLISP> " + source + "TLISP> (c490 9");
      expect([languages(ev), faces(ev)]).toEqual([
        [LISP(0, 1), LISP(3, 4)],
        [[0, 0, 0, 7, "help-link"], [2, 0, 2, 3, "help-link"], [3, 0, 3, 7, "help-link"], [5, 0, 5, 3, "help-link"], [6, 0, 6, 7, "help-link"]],
      ]);
    } finally { dispose(); }
  });

  for (const [renderer, rows] of RENDERERS) {
    test(`C-3 ${renderer}: the cells of each prompt and of each marker are blue`, async () => {
      const { editor, keys, dispose } = await repl();
      try {
        for (const form of FIVE) await keys(form + "\r");
        const shown = rows(editor, undefined, 90, 12);
        for (const n of [0, 2, 6, 8]) for (let c = 0; c < 7; c++) expect({ n, c, codes: codesAt(shown[n]!, c) }).toEqual({ n, c, codes: [BLUE] });
        for (const n of [1, 5]) for (let c = 0; c < 3; c++) expect({ n, c, codes: codesAt(shown[n]!, c) }).toEqual({ n, c, codes: [BLUE] });
        // that no OTHER range has the face is said by the ranges of the buffer, not by the screen: an operator of the
        // theme has the colour of the face (the row above `buffer-faces answers …`)
      } finally { dispose(); }
    });
  }
});

describe("SPEC-490 C-4: the lines of an error are red", () => {
  test("C-4 the face error is one line of the table: red #e06c75; buffer-set-face accepts it and still refuses a word that is not a face", async () => {
    const editor = await createStartedEditor("abcd");
    try {
      expect(FACE_STYLES["error"]).toEqual({ fg: "#e06c75" });
      expect(FACE_NAMES).toContain("error");
      executeTlisp(editor, '(buffer-set-face 0 0 0 2 "error")');
      const state = editor.getState() as { faceSpans?: Record<number, { start: number; end: number; style: unknown; face: string }[]> };
      expect(state.faceSpans?.[0]).toEqual([{ start: 0, end: 2, style: { fg: "#e06c75" }, face: "error" }]);
      const refused = editor.getInterpreter().execute('(buffer-set-face 0 2 0 3 "c490-not-a-face")');
      expect(Either.isLeft(refused)).toBe(true);
    } finally { (editor as unknown as { dispose?: () => void }).dispose?.(); }
  });

  test("C-4 every line of the output of an error has the face error: the line Error: alone, and with the line of its place after it", async () => {
    const { ev, keys, text, dispose } = await repl();
    try {
      await keys("missing-c490\r");
      expect(text()).toBe("TLISP> missing-c490\nError: Undefined symbol: missing-c490\nTLISP> ");
      const line = (n: number): number => String(ev(`(buffer-line ${n})`)).length;
      expect(faces(ev)).toEqual([[0, 0, 0, 7, "help-link"], [1, 0, 1, line(1), "error"], [2, 0, 2, 7, "help-link"]]);
      // the same buffer, with an entry whose error prints its place: a function of a file, called at the prompt
      const file = await fileBuffer();
      try {
        await file.keys(" ll");
        await file.keys(" ;tlisp-repl\r(c490 1)\r");
        expect(file.text()).toBe("TLISP> (defun c490 (n)\n  (+ n missing-c490))\n=> c490\nTLISP> (c490 1)\nError: Undefined symbol: missing-c490\n   at /tmp/c490.tlisp:2:8\nTLISP> ");
        expect(faces(file.ev)).toEqual([
          [0, 0, 0, 7, "help-link"], [2, 0, 2, 3, "help-link"], [3, 0, 3, 7, "help-link"],
          [4, 0, 4, line2(file.ev, 4), "error"], [5, 0, 5, line2(file.ev, 5), "error"], [6, 0, 6, 7, "help-link"],
        ]);
      } finally { file.dispose(); }
    } finally { dispose(); }
  });
});

const line2 = (ev: Ev, n: number): number => String(ev(`(buffer-line ${n})`)).length;

/** A REPL whose last entry is an error that prints its place: a function of a file, called at the prompt (lines 4 and 5). */
async function withPlacedError(rows: (editor: Editor, file: string | undefined, width: number, height: number) => string[]) {
  const file = await fileBuffer();
  await file.keys(" ll");
  await file.keys(" ;tlisp-repl\r(c490 1)\r");
  const expected = "TLISP> (defun c490 (n)\n  (+ n missing-c490))\n=> c490\nTLISP> (c490 1)\nError: Undefined symbol: missing-c490\n   at /tmp/c490.tlisp:2:8\nTLISP> ";
  expect([file.text(), file.ev("(buffer-line 4)"), file.ev("(buffer-line 5)")]).toEqual([expected, "Error: Undefined symbol: missing-c490", "   at /tmp/c490.tlisp:2:8"]);
  return { ...file, shown: rows(file.editor, undefined, 90, 12) };
}

describe("SPEC-490 C-4: the lines of an error are red in the two renderers", () => {
  for (const [renderer, rows] of RENDERERS) {
    test(`C-4 ${renderer}: every cell of the lines of an error is red, with no token under it`, async () => {
      const { editor, ev, keys, text, dispose } = await repl();
      try {
        for (const form of FIVE) await keys(form + "\r");
        expect(text()).toBe(FIVE_TEXT);
        const shown = rows(editor, undefined, 90, 12);
        for (let c = 0; c < String(ev("(buffer-line 7)")).length; c++) expect({ c, codes: codesAt(shown[7]!, c) }).toEqual({ c, codes: [RED] });
        // an error that prints its place: the line Error: (4) and the line of its place (5), each cell red
        const placed = await withPlacedError(rows);
        try {
          for (const n of [4, 5]) for (let c = 0; c < String(placed.ev(`(buffer-line ${n})`)).length; c++) expect({ n, c, codes: codesAt(placed.shown[n]!, c) }).toEqual({ n, c, codes: [RED] });
        } finally { placed.dispose(); }
      } finally { dispose(); }
    });
  }
});

describe("SPEC-490 C-5 (a guard): the colour changes no text and no row of ADR-0334", () => {
  test("C-5 the ranges change no text: buffer-text is the transcript with no code in it, the fixed lines and the prefix of the prompt are those of the transcript, and the modified flag is what it was", async () => {
    const { editor, ev, keys, text, dispose } = await repl();
    try {
      const modifiedBefore = ev("(buffer-modified-p)");
      for (const form of FIVE) await keys(form + "\r");
      expect(text()).toBe(FIVE_TEXT);
      expect(text()).not.toContain("\x1b");
      expect([ev("(buffer-fixed-lines)"), ev("(buffer-line 4)")]).toEqual([8, "     2)) ; twice"]);
      const buffer = (editor.getState().buffers as Map<string, TextBuffer>).get("*tlisp-repl*")!;
      expect(buffer.fixedPrefix?.columns).toBe(7);
      expect(ev("(buffer-modified-p)")).toBe(modifiedBefore);
    } finally { dispose(); }
  });

  test("C-5 the transcript is not undone: u after prints changes neither the text nor the ranges", async () => {
    const { ev, keys, text, dispose } = await repl();
    try {
      for (const form of FIVE) await keys(form + "\r");
      const before = [text(), languages(ev), faces(ev)];
      await keys("\x1b");
      await keys("u");
      expect([text(), languages(ev), faces(ev)]).toEqual(before);
    } finally { dispose(); }
  });
});

describe("SPEC-490 C-6: the function moves nothing", () => {
  test("C-6 an unfinished draft at the prompt is declared nowhere and every entry before it is; the cursor is at the end of the draft, in the insert mode, and the draft keeps the face on its prompt", async () => {
    const { ev, keys, text, dispose } = await repl();
    try {
      for (const form of FIVE) await keys(form + "\r");
      await keys("(+ 1");
      expect(text()).toBe(FIVE_TEXT + "(+ 1");
      expect([languages(ev), [ev("(editor-mode)"), ev("(cursor-line)"), ev("(cursor-column)")]]).toEqual([[LISP(0, 0), LISP(2, 4), LISP(6, 6)], ["insert", 8, 11]]);
      expect(faces(ev)).toContainEqual([8, 0, 8, 7, "help-link"]);
      // the draft is finished and evaluated: it becomes an entry with its range
      await keys(")\r");
      expect(languages(ev)).toEqual([LISP(0, 0), LISP(2, 4), LISP(6, 6), LISP(8, 8)]);
    } finally { dispose(); }
  });
});

describe("SPEC-490 C-6: the function moves nothing", () => {
  test("C-6 a buffer made again under an unfinished draft (q keeps it, the buffer is killed and reopened): every entry is declared again, the draft nowhere, and its prompt has the face", async () => {
    const { ev, keys, text, dispose } = await repl();
    try {
      for (const form of FIVE) await keys(form + "\r");
      await keys("(+ 1");
      await keys("\x1b");
      await keys("q");
      ev('(buffer-kill "*tlisp-repl*")');
      ev("(tlisp-repl)");
      expect(text()).toBe(FIVE_TEXT + "(+ 1");
      expect([languages(ev), faces(ev)]).toEqual([
        [LISP(0, 0), LISP(2, 4), LISP(6, 6)],
        [[0, 0, 0, 7, "help-link"], [1, 0, 1, 3, "help-link"], [2, 0, 2, 7, "help-link"], [5, 0, 5, 3, "help-link"],
          [6, 0, 6, 7, "help-link"], [7, 0, 7, String(ev("(buffer-line 7)")).length, "error"], [8, 0, 8, 7, "help-link"]],
      ]);
    } finally { dispose(); }
  });
});

describe("SPEC-490 C-6: the draft", () => {
  test("C-6 a whole form typed at the prompt, and the forms a recall puts there, are declared nowhere until the print: the ranges are those of the transcript, and the print adds its own", async () => {
    const { ev, keys, text, dispose } = await repl();
    try {
      for (const form of FIVE) await keys(form + "\r");
      const before = [languages(ev), faces(ev)];
      await keys("(+ 1 2)");
      expect([text(), languages(ev), faces(ev)]).toEqual([FIVE_TEXT + "(+ 1 2)", ...before]);
      // the normal mode, back to the prompt, and two recalls: each puts another input of the history at the prompt
      await keys("\x1b");
      await keys("A");
      await keys("\x1b[A");
      expect([String(text()).endsWith("TLISP> missing-c490"), languages(ev), faces(ev)]).toEqual([true, ...before]);
      await keys("\x1b[A");
      expect([String(text()).endsWith("TLISP> (defun c490 (n)\n  (* n\n     2)) ; twice"), languages(ev), faces(ev)]).toEqual([true, ...before]);
      // back to the draft, then Enter: the print declares the entry
      await keys("\x1bn");
      await keys("\x1bn");
      expect([text(), languages(ev), faces(ev)]).toEqual([FIVE_TEXT + "(+ 1 2)", ...before]);
      await keys("\r");
      expect([text(), languages(ev), faces(ev)]).toEqual([
        FIVE_TEXT + "(+ 1 2)\n=> 3\nTLISP> ",
        [...(before[0] as unknown[]), LISP(8, 8)],
        [...(before[1] as unknown[]), [9, 0, 9, 3, "help-link"], [10, 0, 10, 7, "help-link"]].sort((a: unknown, b: unknown) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
      ]);
    } finally { dispose(); }
  });
});

describe("SPEC-490 C-6: the mode set by hand", () => {
  test("C-6 the mode set by hand on the REPL buffer that has no colour moves neither the cursor nor the editor mode nor the modified flag, makes the colour again, and leaves nothing for u: a path where no print resets the flag or the history after the colour", async () => {
    const { ev, keys, text, dispose } = await repl();
    try {
      await keys(FIVE[0] + "\r");
      await keys(FIVE[1] + "\r");
      await keys("\x1b");
      ev("(cursor-move 0 9)");
      ev('(progn (buffer-face-clear) (buffer-set-languages (list)) nil)');
      expect([languages(ev), faces(ev)]).toEqual([[], []]);
      const flag = ev("(buffer-modified-p)");
      ev("(tlisp-repl-mode)");
      const after = [
        FIVE_TEXT.slice(0, FIVE_TEXT.indexOf("TLISP> missing-c490")) + "TLISP> ", [LISP(0, 0), LISP(2, 4)], [0, 9], "normal",
        [[0, 0, 0, 7, "help-link"], [1, 0, 1, 3, "help-link"], [2, 0, 2, 7, "help-link"], [5, 0, 5, 3, "help-link"], [6, 0, 6, 7, "help-link"]],
      ];
      expect([text(), languages(ev), [ev("(cursor-line)"), ev("(cursor-column)")], ev("(editor-mode)"), faces(ev)]).toEqual(after);
      // the colour left nothing to undo and set no flag: u changes neither the text nor the ranges
      await keys("u");
      expect([ev("(buffer-modified-p)"), text(), languages(ev), faces(ev)]).toEqual([flag, after[0], after[1], after[4]]);
      expect(ev("(undo-get-status)")).toBe("Already at oldest change");
    } finally { dispose(); }
  });
});

describe("SPEC-490 C-7: the lines of a form are found with the reader", () => {
  test(`C-7 a form whose second line begins with "=> " at its first cell: both its lines are in one range`, async () => {
    const { ev, keys, text, dispose } = await repl();
    try {
      await keys("(+ 1\n=> 2)\r");
      expect(text()).toBe("TLISP> (+ 1\n=> 2)\nError: Undefined symbol: =>\nTLISP> ");
      expect(languages(ev)).toEqual([LISP(0, 1)]);
    } finally { dispose(); }
  });

  test(`C-7 a form whose second line holds "=> " after its spaces, and one whose second line begins with the text of the prompt: both lines of each are in one range`, async () => {
    const { ev, keys, text, dispose } = await repl();
    try {
      await keys("(+ 1\n   => 2)\r");
      await keys("(+ 1\nTLISP> 2)\r");
      expect(text()).toBe("TLISP> (+ 1\n   => 2)\nError: Undefined symbol: =>\nTLISP> (+ 1\nTLISP> 2)\nError: Undefined symbol: TLISP>\nTLISP> ");
      expect(languages(ev)).toEqual([LISP(0, 1), LISP(3, 4)]);
    } finally { dispose(); }
  });

  test("C-7 a form that is not a program has its range: ) and (a))", async () => {
    const { ev, keys, text, dispose } = await repl();
    try {
      await keys(")\r");
      await keys("(a))\r");
      expect(text()).toBe("TLISP> )\nError: Unexpected closing parenthesis at line 1\nTLISP> (a))\nError: Unexpected closing parenthesis at line 1\nTLISP> ");
      expect(languages(ev)).toEqual([LISP(0, 0), LISP(2, 2)]);
    } finally { dispose(); }
  });

  test("C-7 a line of comment typed after a whole form in the same input is declared nowhere, before and after the buffer is made again", async () => {
    const { ev, keys, text, dispose } = await repl();
    try {
      await keys("(+ 1 2)\n; note\r");
      expect(text()).toBe("TLISP> (+ 1 2)\n; note\n=> 3\nTLISP> ");
      const once = [languages(ev), faces(ev)];
      expect(once).toEqual([[LISP(0, 0)], [[0, 0, 0, 7, "help-link"], [2, 0, 2, 3, "help-link"], [3, 0, 3, 7, "help-link"]]]);
      await keys("\x1b");
      await keys("q");
      ev('(buffer-kill "*tlisp-repl*")');
      ev("(tlisp-repl)");
      expect([text(), languages(ev), faces(ev)]).toEqual(["TLISP> (+ 1 2)\n; note\n=> 3\nTLISP> ", ...once]);
    } finally { dispose(); }
  });

  test("C-7 a line of an input that begins with the text of the prompt is an entry of its own: the same ranges at its print and after the buffer is made again, the face on its seven cells included", async () => {
    const { ev, keys, text, dispose } = await repl();
    try {
      await keys("(c490-undefined-a)\nTLISP> (b)\r");
      const expected = "TLISP> (c490-undefined-a)\nTLISP> (b)\nError: Undefined symbol: c490-undefined-a\nTLISP> ";
      expect(text()).toBe(expected);
      const once = [languages(ev), faces(ev)];
      expect(once).toEqual([
        [LISP(0, 0), LISP(1, 1)],
        [[0, 0, 0, 7, "help-link"], [1, 0, 1, 7, "help-link"], [2, 0, 2, "Error: Undefined symbol: c490-undefined-a".length, "error"], [3, 0, 3, 7, "help-link"]],
      ]);
      await keys("\x1b");
      await keys("q");
      ev('(buffer-kill "*tlisp-repl*")');
      ev("(tlisp-repl)");
      expect([text(), languages(ev), faces(ev)]).toEqual([expected, ...once]);
    } finally { dispose(); }
  });

  test("C-2 the limit: a line of an input that begins with the text of the prompt and holds only a comment is read as an entry of its own, and the reader goes on from it into the print: the line of the error is declared in lisp and has no face, before and after the buffer is made again", async () => {
    const { ev, keys, text, dispose } = await repl();
    try {
      await keys("(+ 1 2)\nTLISP> ; note\r");
      const expected = "TLISP> (+ 1 2)\nTLISP> ; note\nError: Undefined symbol: TLISP>\nTLISP> ";
      expect(text()).toBe(expected);
      const once = [languages(ev), faces(ev)];
      expect(once).toEqual([
        [LISP(0, 0), LISP(1, 2)],
        [[0, 0, 0, 7, "help-link"], [1, 0, 1, 7, "help-link"], [3, 0, 3, 7, "help-link"]],
      ]);
      await keys("\x1b");
      await keys("q");
      ev('(buffer-kill "*tlisp-repl*")');
      ev("(tlisp-repl)");
      expect([text(), languages(ev), faces(ev)]).toEqual([expected, ...once]);
    } finally { dispose(); }
  });

  test("C-3 the limit: a line of an input after its first whole form that begins with => is taken for the marker of the print, and the line the form really prints has no face", async () => {
    const { ev, keys, text, dispose } = await repl();
    try {
      // the evaluation stops at the symbol => of the input: the print is the error on line 2
      await keys("42\n=> 3\r");
      expect(text()).toBe("TLISP> 42\n=> 3\nError: Undefined symbol: =>\nTLISP> ");
      expect([languages(ev), faces(ev)]).toEqual([
        [LISP(0, 0)],
        [[0, 0, 0, 7, "help-link"], [1, 0, 1, 3, "help-link"], [3, 0, 3, 7, "help-link"]],
      ]);
    } finally { dispose(); }
  });

  test("C-4 the limit: a line of an input after its first whole form that begins with Error: is red to the end of the entry, the line the form prints included", async () => {
    const { ev, keys, text, dispose } = await repl();
    try {
      await keys("42\nError: typed\r");
      expect(text()).toBe("TLISP> 42\nError: typed\nError: Undefined symbol: Error:\nTLISP> ");
      expect([languages(ev), faces(ev)]).toEqual([
        [LISP(0, 0)],
        [[0, 0, 0, 7, "help-link"], [1, 0, 1, "Error: typed".length, "error"], [2, 0, 2, "Error: Undefined symbol: Error:".length, "error"], [3, 0, 3, 7, "help-link"]],
      ]);
    } finally { dispose(); }
  });

  for (const [renderer, rows] of RENDERERS) {
    test(`C-2 ${renderer}: the limit: the lines of a print swallowed with the line of the input that precedes it have no face, and the tokenizer reads them: a comment and a number have the colour of their token`, async () => {
      const { editor, ev, keys, text, dispose } = await repl();
      try {
        // the form ) is whole; the line typed after it begins with the prompt and holds a comment: the reader goes on into the print
        await keys(")\nTLISP> ; note\r");
        expect(text()).toBe("TLISP> )\nTLISP> ; note\nError: Unexpected closing parenthesis at line 1\nTLISP> ");
        expect([languages(ev), faces(ev)]).toEqual([
          [LISP(0, 0), LISP(1, 2)],
          [[0, 0, 0, 7, "help-link"], [1, 0, 1, 7, "help-link"], [3, 0, 3, 7, "help-link"]],
        ]);
        const shown = rows(editor, undefined, 90, 12);
        const line1 = String(ev("(buffer-line 1)")), line2 = String(ev("(buffer-line 2)"));
        // the comment on line 1 has the codes of a comment; the 1 of `line 1` on line 2 has the code of a number
        expect(codesAt(shown[1]!, line1.indexOf(";"))).toContain(DIM);
        expect(codesAt(shown[2]!, line2.length - 1)).toContain(NUMBER);
        // and neither line has a face: the first cell of line 2 has no code of a face
        expect(codesAt(shown[2]!, 0)).toEqual([]);
      } finally { dispose(); }
    });
  }

  test("C-7 an input of two forms on two lines defines both, prints one value, and has a range over its first line only", async () => {
    const { ev, keys, text, dispose } = await repl();
    try {
      await keys("(defun c490-a () 1)\n(defun c490-b () 2)\r");
      expect([text(), ev("(c490-a)"), ev("(c490-b)")]).toEqual(["TLISP> (defun c490-a () 1)\n(defun c490-b () 2)\n=> c490-b\nTLISP> ", 1, 2]);
      expect(languages(ev)).toEqual([LISP(0, 0)]);
    } finally { dispose(); }
  });
});

/** A transcript of COUNT entries of one line each, by the keys; the count of entries it has. */
async function many(count: number) {
  const r = await repl();
  for (let i = 0; i < count; i++) await r.keys(`(list 1 2 3 ${i})\r`);
  return r;
}
const WITH_ERROR = FIVE; // three entries: a value, a form of several lines, an error

describe("SPEC-490 C-8: a buffer made again (killed: from the text; brought back by a workspace: kept, SPEC-495), and nothing added twice", () => {
  test("C-8 a buffer killed and reopened by tlisp-repl has the same languages and the same faces as before the kill", async () => {
    const { ev, keys, text, dispose } = await repl();
    try {
      for (const form of WITH_ERROR) await keys(form + "\r");
      const before = [languages(ev), faces(ev)];
      expect((before[0] as unknown[]).length).toBeGreaterThan(0); // the premise: the ranges are those of the spec
      await keys("\x1b");
      await keys("q");
      ev('(buffer-kill "*tlisp-repl*")');
      ev("(tlisp-repl)");
      expect(text()).toBe(FIVE_TEXT);
      expect([languages(ev), faces(ev)]).toEqual(before);
    } finally { dispose(); }
  });

  test("C-8 THE REAL PATH: a buffer brought back by a workspace (taken out of the editor and brought into it again) has the same ranges as before (SPEC-495); A, tlisp-repl and an Enter add none", async () => {
    const { editor, ev, keys, text, dispose } = await repl();
    try {
      for (const form of WITH_ERROR) await keys(form + "\r");
      const before = [languages(ev), faces(ev)];
      expect((before[0] as unknown[]).length).toBeGreaterThan(0); // the premise: the ranges are those of the spec
      // A brings the user back to the prompt (a workspace brought in leaves the editor in the normal mode)
      editor.applyWorkspace(editor.exportWorkspace());
      // the ranges go with the text when the buffer is made again (SPEC-495)
      expect([ev("(buffer-current)"), text(), languages(ev), faces(ev)]).toEqual(["*tlisp-repl*", FIVE_TEXT, ...before]);
      await keys("A");
      expect([ev("(editor-mode)"), languages(ev), faces(ev)]).toEqual(["insert", ...before]);
      // the command again
      editor.applyWorkspace(editor.exportWorkspace());
      ev("(tlisp-repl)");
      expect([languages(ev), faces(ev)]).toEqual(before);
      // an Enter at the prompt with no key of the mode before it: the insert mode and the cursor are set by primitives, so
      // the print goes through the selection and the mode on a buffer that has its ranges already (SPEC-495): the print declares the entry it printed only
      editor.applyWorkspace(editor.exportWorkspace());
      expect([languages(ev), faces(ev)]).toEqual(before);
      ev('(editor-set-mode "insert")');
      ev("(cursor-move 8 7)");
      await keys("42\r");
      // the draft's line 8 becomes the prompt of the entry; the value is line 9 and the new prompt line 10
      expect(text()).toBe(FIVE_TEXT + "42\n=> 42\nTLISP> ");
      expect([languages(ev), faces(ev)]).toEqual([
        [...(before[0] as unknown[]), LISP(8, 8)],
        [...(before[1] as unknown[]), [9, 0, 9, 3, "help-link"], [10, 0, 10, 7, "help-link"]].sort((a: unknown, b: unknown) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
      ]);
    } finally { dispose(); }
  });

  test("C-8 run again with nothing new, the function adds no range: 249 entries have 249 languages and 499 faces (two by entry, one for the prompt of the draft), and a select adds none", async () => {
    const { ev, keys, text, dispose } = await many(249);
    try {
      expect([String(text()).split("\n"), ev("(buffer-line-count)"), ev("(buffer-fixed-lines)")]).toEqual([Array(499).fill(expect.anything()), 499, 498]); // 249 entries of two lines, and the prompt
      const once = [languages(ev), faces(ev)];
      expect((once[0] as unknown[]).length).toBe(249);
      expect((once[1] as unknown[]).length).toBe(499);
      await keys("\x1b");
      await keys("A\x1b");
      ev("(tlisp-repl)");
      expect([languages(ev), faces(ev)]).toEqual(once);
    } finally { dispose(); }
  });
});

describe("SPEC-490 C-9: what a print reads", () => {
  test("C-9 an Enter that evaluates a form of one line at the prompt of 249 entries asks the reader for that entry only and sets the faces of that entry and of the new prompt only", async () => {
    const { editor, ev, keys, text, dispose } = await many(249);
    try {
      await keys("(+ 1 2)");
      const reader = countCalls(editor, "tlisp-form-complete-p");
      const setFace = countCalls(editor, "buffer-set-face");
      await keys("\r");
      console.log(`C-9 on this head: the reader asked ${reader()} times, buffer-set-face called ${setFace()} times by one Enter at 249 entries`);
      expect(text()).toEndWith("TLISP> (+ 1 2)\n=> 3\nTLISP> ");
      expect(languages(ev)).toHaveLength(250); // the entry printed is declared
      // the gate of Enter asks once, the entry printed is asked once: the whole transcript would be asked 249 times
      expect(reader()).toBeLessThanOrEqual(2);
      // the marker of the value and the prompt of the draft: the whole transcript again would be 747 calls
      expect(setFace()).toBeLessThanOrEqual(2);
    } finally { dispose(); }
  });
});

describe("SPEC-490 C-11: the manual says what the buffer shows", () => {
  test("C-11 the chapter Evaluation of the T-Lisp reference has a section on the REPL of the editor that names the buffer, its prompt, its marker, the face of the prompt and the face of an error, the colours after a buffer is made again, and the limit of an input of several forms; its .info has the section", () => {
    const manual = readFileSync(join(import.meta.dir, "../../docs/tmax/tlisp.texinfo"), "utf8");
    const start = manual.indexOf("@node Evaluation\n");
    expect(start).toBeGreaterThanOrEqual(0);
    const chapter = manual.slice(start, manual.indexOf("\n@node ", start + 1));
    const section = /@(?:section|subsection)\s+([^\n]*REPL[^\n]*)\n/.exec(chapter);
    expect(section).not.toBeNull();
    const body = chapter.slice(section!.index + section![0].length);
    for (const word of ["*tlisp-repl*", "TLISP>", "=>", "@code{help-link}", "as soon as it is shown", "first complete form"]) expect(body).toContain(word);
    expect(body).toMatch(/face\s+@code\{error\}/);
    const info = readFileSync(join(import.meta.dir, "../../docs/tmax/tlisp.info"), "utf8");
    expect(info).toContain(section![1]!.trim());
  });
});
