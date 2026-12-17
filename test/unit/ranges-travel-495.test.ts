/**
 * @file ranges-travel-495.test.ts
 * @description SPEC-495: the ranges of a buffer (its faces and the lines it declares in a language,
 * SPEC-423) go with its text when the editor makes the buffer again from its text, as the fixed lines
 * do (ADR-0334). The criteria C-1 to C-12 of the spec; C-13 and C-14 ask for the record of a run
 * and are judged once at the end.
 *
 * The rows are written before the change (step c) and shown red on `main` `3641eae9` first:
 * 17 rows, 17 fail, each on the assertion of its criterion (`GRADE/495/red-on-main-6.log`; five
 * runs before it had rows red for a reason of the TEST: a helper that read the cursor on the mode
 * line of an M-x prompt, a list with a bracket too few, the answer of a save read as a value and not
 * as a result, `buffer-line` asked with the name of a buffer, the premise of the real path that left
 * out the form of the second entry). The guards (a new buffer has no range; the text, the fixed
 * lines and the prefix of a made-again buffer) are read inside rows that are red by their ranges.
 * The rows name an argument of `create` and two fields of the data that `main` does not have: on
 * the source of `main` the typecheck of the tests fails on this file by 12 errors, each naming one
 * of them (`GRADE/495/typecheck-test-red-2.log`); the file is committed with the change.
 *
 * A row by place of the census of the spec (the buffer object, the data, the disk, the editor, the
 * daemon, the log buffer), then the real path through the socket of a daemon.
 */

import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { TextBufferImpl } from "../../src/core/buffer.ts";
import { facesOf, isFacedBuffer, languagesOf, type BufferRange, type FaceRange, type FacedBuffer, type LanguageRange, type TextBuffer } from "../../src/core/contracts/buffer.ts";
import { faceSpansOf } from "../../src/syntax/faces.ts";
import { languageSpansOf } from "../../src/syntax/highlight-buffer.ts";
import type { WorkspaceData, WorkspaceState } from "../../src/core/types.ts";
import { Either } from "../../src/utils/task-either.ts";
import type { Editor } from "../../src/editor/editor.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { createEditorFixture, createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";
import { dataToWorkspace, deserializeBufferList, workspaceToData } from "../../src/server/serialize.ts";
import { WorkspaceManager } from "../../src/core/workspace.ts";
import { WorkspaceRuntime } from "../../src/editor/runtime/workspace-runtime.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { codesAt, plainText } from "../helpers/ansi-cells.ts";
import { tokenizeTerminalInput } from "../../src/frontend/render/input.ts";

// ---- the fixture -------------------------------------------------------------------------------------------

const NAME = "*tlisp-repl*";
const LINES = ["TLISP> (+ 1 2)", "=> 3", "TLISP> missing-c495", "Error: Undefined symbol: missing-c495", "TLISP> "];
const TEXT = LINES.join("\n");
const COUNT = 4; // the four lines above the prompt
const COLUMNS = 7; // the prompt, "TLISP> "
const FACE = (a: number, b: number, c: number, d: number, face: string): FaceRange => ({ start: { line: a, column: b }, end: { line: c, column: d }, face });
const LANG = (first: number, last: number, lines: readonly string[] = LINES, language = "lisp"): LanguageRange => ({ start: { line: first, column: 0 }, end: { line: last, column: lines[last]!.length }, language });
const FACES: FaceRange[] = [FACE(0, 0, 0, 7, "help-link"), FACE(1, 0, 1, 3, "help-link"), FACE(3, 0, 3, LINES[3]!.length, "error"), FACE(4, 0, 4, 7, "help-link")];
const LANGS: LanguageRange[] = [LANG(0, 0)];

/** The right side of a result (a refusal throws: in a test that is a mistake). */
const right = <L, R>(result: Either<L, R>): R => {
  if (Either.isLeft(result)) throw new Error(String(result.left));
  return result.right;
};
/** A buffer with ranges, set as the primitives set them: its faces first, then its languages (the transcript by default). */
const coloured = (text = TEXT, faces = FACES, languages = LANGS): TextBuffer =>
  ((TextBufferImpl.create(text) as unknown as FacedBuffer).withFaces(faces) as FacedBuffer).withLanguages(languages);
/** A buffer with ranges set the other way round: its languages first, then its faces. The readers see the same; the one list of the buffer holds them in another order. */
const colouredLanguagesFirst = (text = TEXT, faces = FACES, languages = LANGS): TextBuffer =>
  ((TextBufferImpl.create(text) as unknown as FacedBuffer).withLanguages(languages) as FacedBuffer).withFaces(faces);
/** The transcript with its first COUNT lines fixed and the prefix of the prompt. */
const transcript = (): TextBuffer => right(coloured().withFixedLines(COUNT, COLUMNS));
/** A workspace whose REPL buffer is the transcript with its ranges. */
const workspace = (log?: TextBuffer): WorkspaceState => {
  const buffers = new Map<string, TextBuffer>([["*scratch*", TextBufferImpl.create("")], [NAME, transcript()]]);
  if (log) buffers.set("*Messages*", log);
  return {
    metadata: { id: crypto.randomUUID(), name: "repl-ranges-495", createdAt: new Date().toISOString(), lastAccessed: new Date().toISOString(), formatVersion: 1 },
    buffers,
    bufferMetadata: new Map([
      ["*scratch*", { name: "*scratch*", modified: false, cursorLine: 0, cursorColumn: 0 }],
      [NAME, { name: NAME, modified: false, majorMode: "tlisp-repl-mode", cursorLine: 4, cursorColumn: 7 }],
    ]),
    bufferModeStates: new Map([["*scratch*", {}], [NAME, { majorMode: "tlisp-repl-mode" }]]),
    windows: [], tabs: [], cursorState: { line: 4, column: 7 }, viewportState: { top: 0 }, currentBufferName: NAME,
  };
};

/** A face as a plain list: `[START-LINE START-COL END-LINE END-COL "FACE"]`. */
const faceOf = (f: FaceRange): unknown[] => [f.start.line, f.start.column, f.end.line, f.end.column, f.face];
/** A language as a plain list: `[FIRST LAST "LANGUAGE"]` (the last line of the range, as `buffer-languages` says it). */
const languageOf = (l: LanguageRange): unknown[] => [l.start.line, l.end.column === 0 ? l.end.line - 1 : l.end.line, l.language];
const FACES_PLAIN = FACES.map(faceOf);
const LANGS_PLAIN = LANGS.map(languageOf);

/** The text of a buffer (a refusal throws: in a test that is a mistake). */
const content = (buffer: TextBuffer): string => {
  const inner = buffer.getContent();
  if (Either.isLeft(inner)) throw new Error(inner.left);
  return inner.right;
};
/** A buffer as one value: its text, its fixed lines, its prefix, its faces, its languages. */
const shape = (buffer: TextBuffer | undefined): unknown[] =>
  buffer ? [content(buffer), buffer.getFixedLines(), buffer.fixedPrefix?.columns ?? 0, facesOf(buffer).map(faceOf), languagesOf(buffer).map(languageOf)] : ["no buffer"];
const rangesIn = (buffers: Map<string, TextBuffer>, name: string): unknown => {
  const buffer = buffers.get(name);
  return buffer ? [facesOf(buffer).map(faceOf), languagesOf(buffer).map(languageOf)] : ["no buffer"];
};
/** A T-Lisp value as a plain JavaScript value. */
const js = (value: TLispValue): unknown => {
  const v = value as unknown as { type: string; value: unknown };
  if (v.type === "nil") return null;
  if (v.type === "list") return (v.value as TLispValue[]).map(js);
  if (v.type === "hashmap") return Object.fromEntries([...(v.value as Map<TLispValue, TLispValue>)].map(([k, x]) => [js(k), js(x)]));
  return v.value;
};
const run = (editor: Editor, code: string): unknown => js(executeTlisp(editor, code));
/** `((START-LINE START-COL END-LINE END-COL "FACE") …)` and `((FIRST LAST "LANGUAGE") …)` of the buffer named NAME, by T-Lisp. */
const readRanges = (editor: Editor, name: string): unknown[] => {
  const shown = run(editor, "(buffer-current)");
  const ranges = run(editor, `(progn (buffer-switch "${name}") (list (buffer-faces) (buffer-languages)))`);
  run(editor, `(buffer-switch "${shown}")`);
  return ranges as unknown[];
};

// ---- C-1, C-2: the buffer object ------------------------------------------------------------------------------

describe("SPEC-495 C-1: the buffer object", () => {
  test("C-1 a buffer made again by TextBufferImpl.again keeps the ranges of the buffer it was asked of: its faces, then its languages, each list in its order; and its fixed lines and its prefix", () => {
    // the source holds its LANGUAGES first: the buffer made again answers its faces first, as every buffer does
    const source = right(colouredLanguagesFirst(TEXT,
      [FACE(0, 0, 0, 7, "help-link"), FACE(3, 0, 3, LINES[3]!.length, "error"), FACE(1, 0, 1, 3, "help-link")],
      [LANG(0, 0), LANG(2, 2)]).withFixedLines(COUNT, COLUMNS));
    const again = TextBufferImpl.again(source, TEXT);
    expect(shape(again)).toEqual([TEXT, COUNT, COLUMNS, [[0, 0, 0, 7, "help-link"], [3, 0, 3, LINES[3]!.length, "error"], [1, 0, 1, 3, "help-link"]], [[0, 0, "lisp"], [2, 2, "lisp"]]]);
    // only faces, only languages, none
    expect([rangesIn(new Map([["a", TextBufferImpl.again(coloured(TEXT, FACES, []), TEXT)], ["b", TextBufferImpl.again(coloured(TEXT, [], LANGS), TEXT)], ["c", TextBufferImpl.again(TextBufferImpl.create(TEXT), TEXT)]]), "a"),
      rangesIn(new Map([["b", TextBufferImpl.again(coloured(TEXT, [], LANGS), TEXT)]]), "b"),
      rangesIn(new Map([["c", TextBufferImpl.again(TextBufferImpl.create(TEXT), TEXT)]]), "c")]).toEqual([[FACES_PLAIN, []], [[], LANGS_PLAIN], [[], []]]);
  });

  test("C-1 TextBufferImpl.create takes the ranges as its fourth argument; with none a buffer has none; a buffer made again from a buffer that cannot hold ranges has none", () => {
    expect(shape(TextBufferImpl.create(TEXT, COUNT, COLUMNS, [...FACES, ...LANGS]))).toEqual([TEXT, COUNT, COLUMNS, FACES_PLAIN, LANGS_PLAIN]);
    expect([shape(TextBufferImpl.create(TEXT)), shape(TextBufferImpl.create(TEXT, COUNT, COLUMNS)).slice(0, 5)]).toEqual([[TEXT, 0, 0, [], []], [TEXT, COUNT, COLUMNS, [], []]]);
    const plain = { getContent: () => Either.right("ab"), getFixedLines: () => 0 } as unknown as TextBuffer;
    expect([isFacedBuffer(plain), shape(TextBufferImpl.again(plain, "ab"))]).toEqual([false, ["ab", 0, 0, [], []]]);
  });
});

describe("SPEC-495 C-2: at most the cells of the new text", () => {
  test("C-2 a range that begins past the last line of the new text is dropped; one that ends past it ends at the last cell of the last line; one left with no cell is dropped; one whose first cell is still there keeps its first cell", () => {
    const SHORT = "TLISP> (+ 1 2)\n=> 3\nTLISP> ";
    // the faces of lines 3 and 4 are gone with their lines; those of lines 0 and 1 are whole
    expect(shape(TextBufferImpl.again(transcript(), SHORT))).toEqual([SHORT, 3, 0, [[0, 0, 0, 7, "help-link"], [1, 0, 1, 3, "help-link"]], [[0, 0, "lisp"]]]);
    // a range over the lines 0 to 3, in a text of two lines: it ends at the last cell of line 1
    const over = (text: string): unknown => shape(TextBufferImpl.again(coloured(TEXT, [FACE(0, 0, 3, LINES[3]!.length, "error")], [LANG(0, 3)]), text)).slice(3);
    expect(over("ab\ncd")).toEqual([[[0, 0, 1, 2, "error"]], [[0, 1, "lisp"]]]);
    // a face on the second line of a text whose second line is empty has no cell; a language over the two lines keeps its first
    expect(shape(TextBufferImpl.again(coloured("ab\ncd", [FACE(1, 0, 1, 2, "error")], [LANG(0, 1, ["ab", "cd"])]), "x\n"))).toEqual(["x\n", 0, 0, [], [[0, 0, "lisp"]]]);
    // the end of a range past the last line that is now too short for its first cell: dropped; long enough: kept to its new end
    const first = (text: string): unknown => shape(TextBufferImpl.again(coloured("ab\ncdef", [FACE(0, 2, 1, 1, "error")], []), text)).slice(3);
    expect([first("ab"), first("abc")]).toEqual([[[], []], [[[0, 2, 0, 3, "error"]], []]]);
    // the prefix is cut to its line, as before
    expect(shape(TextBufferImpl.again(transcript(), SHORT)).slice(0, 3)).toEqual([SHORT, 3, 0]);
  });

  test("C-2 a number that is not a whole number and a position outside the text make no range; whatever the list holds, nothing is thrown", () => {
    const made = (text: string, ranges: unknown): unknown => shape(TextBufferImpl.create(text, 0, 0, ranges as BufferRange[])).slice(3);
    expect(made("ab\ncd", [FACE(0.5, 0, 0, 1, "error"), FACE(-1, 0, 0, 1, "error"), FACE(9, 0, 9, 1, "error"), FACE(0, 0, 0, 1.5, "error"), FACE(0, 99, 0, 100, "error"), FACE(0, 99, 1, 1, "error"), FACE(0, 0, -1, 1, "error"), FACE(1, 0, -5, 2, "error"), FACE(0, 0, 0, -2, "error"), FACE(0, 1, 0, 1, "error"), FACE(0, 2, 0, 1, "error")]))
      .toEqual([[], []]);
    expect(made("ab", [FACE(0, 1, 0, 2, "error")])).toEqual([[[0, 1, 0, 2, "error"]], []]); // the cell after the last one is a place of the text for the end only
    // not a range: a non-object, a position that is a NUMBER, a STRING or an ARRAY (not an object), a name that is missing or not a string, two names
    expect(() => made("ab", [null, "x", 7, [], {}, { start: 1, end: { line: 0, column: 1 }, face: "error" }, { start: "0,0", end: { line: 0, column: 2 }, face: "error" },
      { start: { line: 0, column: 0 }, end: [0, 2], face: "error" }, { start: { line: 0, column: 0 }, end: { line: 0, column: 2 } },
      { start: { line: 0, column: 0 }, end: { line: 0, column: 2 }, face: 5 }, { start: { line: 0, column: 0 }, end: { line: 0, column: 2 }, language: "lisp" },
      { start: { line: 0, column: 0 }, end: { line: 0, column: 2 }, face: "error", language: "lisp" }])).not.toThrow();
    expect(made("ab", [{ start: { line: 0, column: 0 }, end: { line: 0, column: 2 }, language: "lisp" }, { start: { line: 0, column: 0 }, end: { line: 0, column: 2 }, face: "error", language: "lisp" }]))
      .toEqual([[], [[0, 0, "lisp"]]]);
    // a position that is a string and one that is an array are no position: none, and the language between them is kept
    expect(made("ab", [{ start: "0,0", end: { line: 0, column: 2 }, face: "error" }, { start: { line: 0, column: 0 }, end: { line: 0, column: 2 }, language: "lisp" }, { start: { line: 0, column: 0 }, end: [0, 2], face: "error" }]))
      .toEqual([[], [[0, 0, "lisp"]]]);
  });
});

// ---- C-3: the data -------------------------------------------------------------------------------------------

describe("SPEC-495 C-3: the data of a saved workspace", () => {
  test("C-3 workspaceToData writes faces and languages for a buffer that has some and no field for one that has none; dataToWorkspace and deserializeBufferList read them back; data saved before has none", () => {
    const data = workspaceToData(workspace());
    const entry = data.buffers.find((b) => b.name === NAME)!;
    const plain = data.buffers.find((b) => b.name === "*scratch*")!;
    const faceData = (f: { start: { line: number; column: number }; end: { line: number; column: number }; face: string }): unknown[] => [f.start.line, f.start.column, f.end.line, f.end.column, f.face];
    const languageData = (l: { start: { line: number; column: number }; end: { line: number; column: number }; language: string }): unknown[] => [l.start.line, l.end.column === 0 ? l.end.line - 1 : l.end.line, l.language];
    expect([entry.faces?.map(faceData), entry.languages?.map(languageData)]).toEqual([FACES_PLAIN, LANGS_PLAIN]);
    expect(["faces" in plain, "languages" in plain]).toEqual([false, false]); // the file of a workspace without ranges does not change
    expect([rangesIn(dataToWorkspace(data).buffers, NAME), rangesIn(dataToWorkspace(data).buffers, "*scratch*")]).toEqual([[FACES_PLAIN, LANGS_PLAIN], [[], []]]);
    // through JSON and back: the same
    const json = JSON.parse(JSON.stringify(data)) as WorkspaceData;
    expect([rangesIn(dataToWorkspace(json).buffers, NAME), "faces" in json.buffers.find((b) => b.name === "*scratch*")!]).toEqual([[FACES_PLAIN, LANGS_PLAIN], false]);
    // the older list form
    const list = deserializeBufferList([{ name: NAME, content: TEXT, fixedLines: COUNT, fixedPrefixColumns: COLUMNS, faces: entry.faces, languages: entry.languages }, { name: "b", content: TEXT }]);
    expect([rangesIn(list, NAME), shape(list.get(NAME)), rangesIn(list, "b")]).toEqual([[FACES_PLAIN, LANGS_PLAIN], [TEXT, COUNT, COLUMNS, FACES_PLAIN, LANGS_PLAIN], [[], []]]);
    // a field that is not an array is none (rangesOfData): the buffer has no range, the workspace is read, nothing is thrown
    const malformed = { ...json, buffers: json.buffers.map((b) => (b.name === NAME ? { ...b, faces: "x", languages: 7 } : b)) } as unknown as WorkspaceData;
    expect(rangesIn(dataToWorkspace(malformed).buffers, NAME)).toEqual([[], []]);
    // data saved before this change has no such field: the text, the count and the prefix, and no range
    const old = { ...data, buffers: data.buffers.map(({ faces: _faces, languages: _languages, ...rest }) => rest) } as WorkspaceData;
    expect([rangesIn(dataToWorkspace(old).buffers, NAME), shape(dataToWorkspace(old).buffers.get(NAME))?.slice(0, 3)]).toEqual([[[], []], [TEXT, COUNT, COLUMNS]]);
  });
});

// ---- C-4: the disk --------------------------------------------------------------------------------------------

describe("SPEC-495 C-4: the disk", () => {
  test("C-4 the workspace manager saves the ranges with the workspace and loads them again; its content hash changes when only a range changed, and not when nothing changed", async () => {
    const dir = mkdtempSync(join(tmpdir(), "ranges-495-ws-"));
    try {
      const manager = new WorkspaceManager(dir);
      expect((await manager.init().run())._tag).toBe("Right");
      const ws = workspace();
      const first = right(await manager.saveWithContentHash(ws).run()); // the answer is an Either: { saved, contentHash } on the right
      // nothing changed: not saved again
      const unchanged = right(await manager.saveWithContentHash(ws, { lastHash: first.contentHash }).run());
      expect(unchanged.saved).toBe(false);
      // only a range of one buffer changed: saved, with another hash
      const buffer = ws.buffers.get(NAME)!;
      ws.buffers.set(NAME, (isFacedBuffer(buffer) ? buffer.withFaces([...buffer.getFaces(), FACE(2, 0, 2, 7, "help-link")]) : buffer));
      const changed = right(await manager.saveWithContentHash(ws, { lastHash: first.contentHash }).run());
      expect([changed.saved, changed.contentHash !== first.contentHash]).toEqual([true, true]);
      const loaded = right(await manager.load("repl-ranges-495").run());
      expect(shape(loaded.buffers.get(NAME))).toEqual([TEXT, COUNT, COLUMNS, [...FACES_PLAIN, [2, 0, 2, 7, "help-link"]], LANGS_PLAIN]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("C-10 a file buffer whose file changed on the DISK keeps the text of the workspace and its ranges, modified or not (#504: it took the text of the disk, and lost its ranges, when it was not modified); a file that did not change keeps them", async () => {
    const dir = mkdtempSync(join(tmpdir(), "ranges-495-disk-"));
    try {
      const file = join(dir, "changed.txt");
      writeFileSync(file, "one two\nthree\n");
      const range = (text: string): TextBuffer => coloured(text, [FACE(0, 0, 0, 3, "help-heading")], [LANG(1, 1, text.split("\n"))]);
      const clean = workspace();
      clean.buffers.set("clean.txt", range("one two\nthree\n"));
      clean.bufferMetadata.set("clean.txt", { name: "clean.txt", filename: file, modified: false, cursorLine: 0, cursorColumn: 0 });
      const dirty = workspace();
      dirty.metadata = { ...dirty.metadata, name: "repl-ranges-495-dirty" };
      dirty.buffers.set("dirty.txt", range("one two\nthree\n"));
      dirty.bufferMetadata.set("dirty.txt", { name: "dirty.txt", filename: file, modified: true, cursorLine: 0, cursorColumn: 0 });
      const sameFile = join(dir, "same.txt");
      writeFileSync(sameFile, "one two\nthree\n");
      clean.buffers.set("same.txt", range("one two\nthree\n"));
      clean.bufferMetadata.set("same.txt", { name: "same.txt", filename: sameFile, modified: false, cursorLine: 0, cursorColumn: 0 });
      const manager = new WorkspaceManager(dir);
      await manager.init().run();
      expect([(await manager.save(clean).run())._tag, (await manager.save(dirty).run())._tag]).toEqual(["Right", "Right"]);
      writeFileSync(file, "only"); // the file changes on disk; same.txt does not
      const cleanLoaded = right(await manager.load("repl-ranges-495").run());
      const dirtyLoaded = right(await manager.load("repl-ranges-495-dirty").run());
      // not modified: SPEC-504 (#504) — the text of the workspace is kept, with the ranges declared for it,
      // and the buffer is told (its file on disk differs)
      expect(shape(cleanLoaded.buffers.get("clean.txt"))).toEqual(["one two\nthree\n", 0, 0, [[0, 0, 0, 3, "help-heading"]], [[1, 1, "lisp"]]]);
      expect(cleanLoaded.restoreConflicts).toEqual(["clean.txt"]);
      expect(cleanLoaded.restoreWarnings?.length).toBe(1);
      // not modified and the file is the text of the workspace: the ranges are declared for that text
      expect(shape(cleanLoaded.buffers.get("same.txt"))).toEqual(["one two\nthree\n", 0, 0, [[0, 0, 0, 3, "help-heading"]], [[1, 1, "lisp"]]]);
      // modified: the text of the workspace is kept, with the ranges declared for it
      expect(shape(dirtyLoaded.buffers.get("dirty.txt"))).toEqual(["one two\nthree\n", 0, 0, [[0, 0, 0, 3, "help-heading"]], [[1, 1, "lisp"]]]);
      // the buffer without a file of the same workspace keeps its ranges in both loads
      expect([rangesIn(cleanLoaded.buffers, NAME), rangesIn(dirtyLoaded.buffers, NAME)]).toEqual([[FACES_PLAIN, LANGS_PLAIN], [FACES_PLAIN, LANGS_PLAIN]]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

// ---- C-5: the editor ------------------------------------------------------------------------------------------

describe("SPEC-495 C-5: the editor", () => {
  test("C-5 a workspace brought into the editor gives every buffer its ranges again; taken out of it, the data holds them; the text, the fixed lines, the prefix and the modified flag are those of the workspace (a guard)", async () => {
    const ed = await createStartedEditor("");
    try {
      ed.applyWorkspace(workspace());
      expect([run(ed, "(buffer-current)"), run(ed, "(buffer-text)"), run(ed, "(buffer-fixed-lines)"), (ed.getState().buffers as Map<string, TextBuffer>).get(NAME)!.fixedPrefix?.columns, run(ed, "(buffer-modified-p)")])
        .toEqual([NAME, TEXT, COUNT, COLUMNS, false]);
      expect(readRanges(ed, NAME)).toEqual([FACES_PLAIN, LANGS_PLAIN]);
      const data = workspaceToData(ed.exportWorkspace());
      const entry = data.buffers.find((b) => b.name === NAME)!;
      expect([entry.faces?.length, entry.languages?.length, entry.fixedLines, entry.fixedPrefixColumns]).toEqual([4, 1, COUNT, COLUMNS]);
      // the rule of the fixed lines holds there, as in the buffer that was never made again: an insert on a fixed line is refused, one at the end of the prompt goes in
      expect([run(ed, `(condition-case nil (progn (buffer-insert-at-position 0 0 "!") 'took) (error () 'refused))`), run(ed, `(condition-case nil (progn (buffer-insert-at-position 0 6 "!") 'took) (error () 'refused))`), run(ed, "(buffer-text)")])
        .toEqual(["refused", "refused", TEXT]);
    } finally { (ed as unknown as { dispose?: () => void }).dispose?.(); }
  });

  test("C-9 the guard: an edit moves and removes the ranges of a made-again buffer as it moves and removes those of the buffer it came from", () => {
    const text = "ab\ncd\nef";
    const source = coloured(text, [FACE(1, 0, 1, 2, "error"), FACE(0, 0, 0, 1, "help-link")], [LANG(2, 2, ["ab", "cd", "ef"])]);
    const again = TextBufferImpl.again(source, text);
    const right = <T>(result: Either<string, T>): T => { if (Either.isLeft(result)) throw new Error(result.left); return result.right; };
    // two lines inserted above: every range goes down two lines
    const down = (buffer: TextBuffer): TextBuffer => right(buffer.insert({ line: 0, column: 0 }, "x\ny\n"));
    const DOWN_FACES = [[3, 0, 3, 2, "error"], [2, 0, 2, 1, "help-link"]]; // the order the faces were given in
    expect([shape(down(again)).slice(3), shape(down(source)).slice(3), shape(down(again)).slice(0, 3)]).toEqual([
      [DOWN_FACES, [[4, 4, "lisp"]]],
      [DOWN_FACES, [[4, 4, "lisp"]]], // the same as in the buffer that was never made again
      ["x\ny\nab\ncd\nef", 0, 0],
    ]);
    // the first of those lines deleted: every range goes up one line
    const up = (buffer: TextBuffer): TextBuffer => right(down(buffer).delete({ start: { line: 0, column: 0 }, end: { line: 1, column: 0 } }));
    const UP_FACES = [[2, 0, 2, 2, "error"], [1, 0, 1, 1, "help-link"]]; // the order the faces were given in
    const UP_LANGS = [[3, 3, "lisp"]];
    expect([shape(up(again)), shape(up(source)).slice(3)]).toEqual([["y\nab\ncd\nef", 0, 0, UP_FACES, UP_LANGS], [UP_FACES, UP_LANGS]]);
    // the text of the line a language is declared on replaced: the range is gone, with its text
    const replaced = (buffer: TextBuffer): TextBuffer => right(buffer.replace({ start: { line: 2, column: 0 }, end: { line: 2, column: 2 } }, "ef"));
    expect([shape(replaced(again)).slice(3), shape(replaced(source)).slice(3)]).toEqual([
      [[[1, 0, 1, 2, "error"], [0, 0, 0, 1, "help-link"]], []], // the range of the replaced line is gone; the faces keep their order
      [[[1, 0, 1, 2, "error"], [0, 0, 0, 1, "help-link"]], []],
    ]);
  });

  test("C-5 the log buffer written again by a message keeps its ranges as far as its new text goes; by clear-messages, none", async () => {
    const fixture = await createEditorFixture({ initialContent: "" });
    try {
      const ed = fixture.editor;
      ed.logMessage("one line, the first");
      ed.logMessage("another line");
      const lineOf = (n: number): string => String(run(ed, `(progn (buffer-switch "*Messages*") (buffer-line ${n}))`));
      const first = lineOf(0);
      const second = lineOf(1);
      expect(run(ed, '(progn (buffer-switch "*Messages*") (buffer-set-face 0 0 0 (length (buffer-line 0)) "help-heading") (buffer-set-languages (list (list 1 1 "lisp"))) t)')).toBe(true);
      const before = readRanges(ed, "*Messages*");
      // a message logged: the buffer is made again from its render; its first lines are the same text
      ed.logMessage("a third line, logged after");
      expect([lineOf(0), lineOf(1), readRanges(ed, "*Messages*")]).toEqual([first, second, before]);
      // the render of a log cleared is one empty line: no range has a cell left
      expect(run(ed, "(clear-messages)")).toBe(null);
      expect([run(ed, '(progn (buffer-switch "*Messages*") (buffer-line-count))'), readRanges(ed, "*Messages*")]).toEqual([1, [[], []]]);
    } finally { fixture.dispose(); }
  });

  test("C-5 the LOG buffer is a ring: when it lets its first lines go, the buffer written again from its render has no range (they would colour other text)", async () => {
    const fixture = await createEditorFixture({ initialContent: "" });
    try {
      const ed = fixture.editor;
      ed.logMessage("one line, the first");
      ed.logMessage("another line");
      ed.logMessage("a third line");
      const lineOf = (n: number): string => String(run(ed, `(progn (buffer-switch "*Messages*") (buffer-line ${n}))`));
      const lines = [lineOf(0), lineOf(1), lineOf(2)];
      expect(run(ed, '(progn (buffer-switch "*Messages*") (buffer-set-face 0 0 0 5 "help-heading") (buffer-set-languages (list (list 1 1 "lisp"))) t)')).toBe(true);
      // the greatest size of the log is lowered to ONE entry: the render keeps its last line only
      expect(run(ed, "(set-message-log-max 1)")).toBe(1);
      ed.logMessage("the newest line");
      // the premise: the render keeps its NEWEST entry only; the first two lines are gone
      expect([run(ed, '(progn (buffer-switch "*Messages*") (buffer-line-count))'), lineOf(0)]).toEqual([1, expect.stringContaining("the newest line")]);
      expect(lineOf(0)).not.toContain("one line, the first");
      expect(lines[0]).toContain("Welcome"); // the first line of the log is the welcome of the editor
      expect(lines[1]).toContain("one line, the first");
      expect(readRanges(ed, "*Messages*")).toEqual([[], []]);
      // the size of the log is raised again: a range set on the line that is there is kept while the render begins with the same line
      expect(run(ed, "(set-message-log-max 1000)")).toBe(1000);
      expect(run(ed, '(progn (buffer-switch "*Messages*") (buffer-set-face 0 0 0 4 "help-heading") t)')).toBe(true);
      ed.logMessage("a line after");
      // a log rendered again while it is the current buffer leaves no name to the current buffer until a switch: the row switches first
      lineOf(0);
      expect([readRanges(ed, "*Messages*"), run(ed, '(progn (buffer-switch "*Messages*") (buffer-line-count))')]).toEqual([[[[0, 0, 0, 4, "help-heading"]], []], 2]); // the line is there, one more below it
    } finally { fixture.dispose(); }
  });

  test("C-5 the reconcile of a workspace keeps the ranges of the LOG buffer as far as its render begins with the same lines: the same text, the same ranges; a render that begins the same and differs lower, the ranges of the lines that are the same; a render whose first line is gone, none; no log buffer, none", () => {
    const LOG = "first\nsecond\nfree\n";
    const log = coloured(LOG, [FACE(0, 0, 0, 5, "help-heading"), FACE(2, 0, 2, 4, "error")], [LANG(1, 1, ["first", "second", "free"])]);
    const same = new WorkspaceRuntime().reconcileWorkspace(workspace(log), 0, LOG);
    expect([rangesIn(same.buffers, NAME), rangesIn(same.buffers, "*Messages*")]).toEqual([[FACES_PLAIN, LANGS_PLAIN], [[[0, 0, 0, 5, "help-heading"], [2, 0, 2, 4, "error"]], [[1, 1, "lisp"]]]]);
    // the render begins the same and differs on its third line: the ranges of the first two lines are kept, that of the third is not
    const differing = new WorkspaceRuntime().reconcileWorkspace(workspace(log), 0, "first\nsecond\nfr\nmore\n");
    expect(rangesIn(differing.buffers, "*Messages*")).toEqual([[[0, 0, 0, 5, "help-heading"]], [[1, 1, "lisp"]]]);
    // the render lost its first line: every other line went up, the ranges would colour other text
    const shifted = new WorkspaceRuntime().reconcileWorkspace(workspace(log), 0, "second\nfree\nmore\n");
    expect(rangesIn(shifted.buffers, "*Messages*")).toEqual([[], []]);
    // a render that is the text with one line more below it: every range, as far as the text goes
    const grown = new WorkspaceRuntime().reconcileWorkspace(workspace(log), 0, `${LOG}more\n`);
    expect(rangesIn(grown.buffers, "*Messages*")).toEqual([[[0, 0, 0, 5, "help-heading"], [2, 0, 2, 4, "error"]], [[1, 1, "lisp"]]]);
    expect(rangesIn(new WorkspaceRuntime().reconcileWorkspace(workspace(), 0, LOG).buffers, "*Messages*")).toEqual([[], []]);
  });
});

// ---- C-8: a help page -----------------------------------------------------------------------------------------

describe("SPEC-495 C-8: a help page", () => {
  test("C-8 the page of a help buffer, which declares faces and a language, keeps them when its workspace is brought back into the editor", async () => {
    const editor = await createStartedEditor("");
    try {
      executeTlisp(editor, '(editor/commands/describe/describe-function "help-follow")');
      const before = readRanges(editor, "*Help*");
      expect(((before[0] as unknown[]).length > 0 && (before[1] as unknown[]).length > 0)).toBe(true); // the premise: the page has faces and a language
      const text = run(editor, "(buffer-text)");
      editor.applyWorkspace(editor.exportWorkspace());
      expect([run(editor, "(buffer-current)"), run(editor, "(buffer-text)"), readRanges(editor, "*Help*")]).toEqual(["*Help*", text, before]);
    } finally { (editor as unknown as { dispose?: () => void }).dispose?.(); }
  });
});

// ---- C-6, C-7: through the daemon ----------------------------------------------------------------------------

type Rpc = (method: string, params?: Record<string, unknown>) => Promise<unknown>;
const SHUTDOWN = async (server: { shutdown?: () => Promise<void> }): Promise<void> => { await server.shutdown?.(); };
/** A daemon of the process on its own socket: beside the private socket of the run when there is one, else in the temp folder. */
const ownSocket = (label: string): string => (process.env.TMAX_SOCKET ? join(dirname(process.env.TMAX_SOCKET), label) : join(tmpdir(), `${label}-${process.pid.toString(36)}`));
const rpcOf = (server: TmaxServer): Rpc => async (method, params = {}) => {
  const response = (await (server as unknown as { processRequest: (r: unknown) => Promise<unknown> }).processRequest({ jsonrpc: "2.0", id: 1, method, params })) as { result?: unknown; error?: { message: string } };
  if (response.error) throw new Error(`${method}: ${response.error.message}`);
  return response.result;
};
/** Press the keys of a text, as the terminal gives them, through the `keypress` request. */
async function press(rpc: Rpc, input: string, frameId?: string): Promise<void> {
  for (const key of tokenizeTerminalInput(input).keys) await rpc("keypress", frameId ? { key, frameId } : { key });
}

const BLUE = "\x1b[38;2;97;175;239m"; // help-link
const RED = "\x1b[38;2;224;108;117m"; // the face `error`
const NUMBER = "\x1b[38;2;209;154;102m";
const PUNCT = "\x1b[38;2;171;178;191m";
const TRANSCRIPT = "TLISP> (* 6 7)\n=> 42\nTLISP> missing-c495\nError: Undefined symbol: missing-c495\nTLISP> ";
type Frame = { currentBufferName?: string; mode: string; faceSpans?: Record<number, { start: number; end: number; style: unknown; face: string }[]>; languageSpans?: Record<number, { start: number; end: number }[]> };
/** What a frame carries for the REPL: its buffer, and the spans of its faces and of its tokens by line. */
const carried = (frame: Frame): unknown => [frame.currentBufferName, frame.faceSpans, frame.languageSpans && Object.keys(frame.languageSpans).map(Number).sort((a, b) => a - b)];
/** The cells of a row of a capture that are drawn with a code: `[cell, codes]` for the cells FROM of the text TEXT of the row. */
function cellsOf(line: string, text: string, from = 0, count = text.length): unknown[] {
  const row = plainText(line);
  const at = row.indexOf(text);
  if (at < 0) throw new Error(`the capture has no row with ${JSON.stringify(text)}: ${JSON.stringify(row)}`);
  return Array.from({ length: count }, (_, i) => [from + i, codesAt(line, at + from + i).join(" ")]);
}
/** The ranges of the REPL as T-Lisp reads them in the editor of the daemon: `((faces) (languages))`. */
const lispRanges = async (rpc: Rpc): Promise<unknown> =>
  (await rpc("eval", { code: '(progn (buffer-switch "*tlisp-repl*") (list (buffer-faces) (buffer-languages)))' })) as unknown;
/** The ranges of the transcript typed by the keys, as the rows above read them. */
const TYPED_FACES = [[0, 0, 0, 7, "help-link"], [1, 0, 1, 3, "help-link"], [2, 0, 2, 7, "help-link"], [3, 0, 3, "Error: Undefined symbol: missing-c495".length, "error"], [4, 0, 4, 7, "help-link"]];
const TYPED_LANGUAGES = [[0, 0, "lisp"], [2, 2, "lisp"]]; // the form of each entry is declared, the error's too
/** What the frame of the REPL carries by line: the spans of its faces and the numbers of the lines of its tokens. */
const TYPED_FRAME = ["*tlisp-repl*",
  { 0: [{ start: 0, end: 7, style: { fg: "#61afef" }, face: "help-link" }], 1: [{ start: 0, end: 3, style: { fg: "#61afef" }, face: "help-link" }], 2: [{ start: 0, end: 7, style: { fg: "#61afef" }, face: "help-link" }],
    3: [{ start: 0, end: "Error: Undefined symbol: missing-c495".length, style: { fg: "#e06c75" }, face: "error" }], 4: [{ start: 0, end: 7, style: { fg: "#61afef" }, face: "help-link" }] },
  [0]]; // line 2 is declared too, and its form (a symbol that is not known) has no token
/** Open the REPL by its keys and type two forms: a value and an error. */
async function typeTranscript(rpc: Rpc): Promise<void> {
  await press(rpc, " ;");
  await press(rpc, "tlisp-repl\r");
  await press(rpc, "(* 6 7)\r");
  await press(rpc, "missing-c495\r");
}

describe("SPEC-495 C-6, C-7: through the daemon", () => {
  test("C-6 a workspace cloned in the daemon keeps the ranges of its buffers; a buffer moved to another workspace by workspace-move-window, on a daemon WITH a frame, keeps them there", async () => {
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    const files = mkdtempSync(join(tmpdir(), "ranges-495-files-"));
    const server = new TmaxServer(ownSocket("d495-clone"), true);
    await server.start();
    try {
      const editor = (server as unknown as { editor: Editor }).editor;
      const clone = (server as unknown as { cloneWorkspace: (ws: WorkspaceState) => WorkspaceState }).cloneWorkspace(workspace());
      expect(rangesIn(clone.buffers, NAME)).toEqual([FACES_PLAIN, LANGS_PLAIN]);
      // a FILE buffer with a face and a language, moved to another workspace
      const rpc = rpcOf(server);
      const file = join(files, "moved.txt");
      writeFileSync(file, "ab\ncd\n");
      await rpc("eval", { code: `(progn (find-file "${file}") (switch-to-buffer "${file}") (buffer-set-face 0 0 0 2 "help-heading") (buffer-set-languages (list (list 1 1 "lisp"))) t)` });
      expect(typeof ((await rpc("workspace-new", { name: "ranges-495-moved-to" })) as { id: string }).id).toBe("string");
      // SPEC-504 (#504): a write asked in words goes to the disk only after a frame came (Q-8). Without
      // one the move changes the editor and writes no file, and the switch below re-reads that file.
      server.createFrame("client-495-c6", "tui");
      expect(await rpc("workspace-move-window", { target: "ranges-495-moved-to" })).toMatchObject({ success: true, moved: file });
      await rpc("workspace-switch", { name: "ranges-495-moved-to" });
      const there = run(editor, `(progn (switch-to-buffer "${file}") (list (buffer-faces) (buffer-languages)))`);
      expect(there).toEqual([[[0, 0, 0, 2, "help-heading"]], [[1, 1, "lisp"]]]);
    } finally {
      await SHUTDOWN(server as unknown as { shutdown?: () => Promise<void> });
      rmSync(files, { recursive: true, force: true });
    }
  }, 60_000);

  test("C-7 THE REAL PATH, road B: the REPL is taken out of the editor and brought into it again by workspace-switch, in one daemon; with no key of the mode pressed, the frame carries its spans and its capture draws them; A and tlisp-repl add no range", async () => {
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    const server = new TmaxServer(ownSocket("d495-b"), true);
    await server.start();
    try {
      const rpc = rpcOf(server);
      await typeTranscript(rpc);
      const before = await lispRanges(rpc);
      expect(before).toEqual([TYPED_FACES, TYPED_LANGUAGES]); // the premise: the REPL has its colour
      const frameId = server.createFrame("client-495-b", "tui");
      const frameBefore = (await rpc("render-state", { frameId })) as Frame;
      expect(carried(frameBefore)).toEqual(TYPED_FRAME);
      // away to another workspace and back: every buffer of the first workspace is made again
      await rpc("workspace-new", { name: "ranges-495-away" });
      await rpc("workspace-switch", { name: "ranges-495-away" });
      await rpc("workspace-switch", { name: "default" });
      // no key of the mode pressed: the frame shows the buffer as it came back
      expect(await lispRanges(rpc)).toEqual(before);
      const frameAfter = (await rpc("render-state", { frameId })) as Frame;
      expect(carried(frameAfter)).toEqual(carried(frameBefore));
      await rpc("eval", { code: "(cursor-move 4 7)" }); // the cursor at the end of the last prompt, out of the read cells
      const lines = (await rpc("capture", { frameId, width: 60, height: 10 })) as { lines: string[] };
      // the cells of the prompt (0-6), then the tokens of the form: ( grey, * blue, the 6 of (* 6 7) a number.
      // The cursor is pinned to the end of the last prompt (row 4, cell 7), which no cellsOf reads.
      expect([cellsOf(lines.lines[0]!, "TLISP> ", 0, 7), cellsOf(lines.lines[0]!, "TLISP> ", 7, 1), cellsOf(lines.lines[0]!, "TLISP> ", 8, 1), cellsOf(lines.lines[1]!, "=> ", 0, 3), cellsOf(lines.lines[3]!, "Error: U", 0, 8), cellsOf(lines.lines[4]!, "TLISP> ", 0, 7)])
        .toEqual([[[0, BLUE], [1, BLUE], [2, BLUE], [3, BLUE], [4, BLUE], [5, BLUE], [6, BLUE]], [[7, PUNCT]], [[8, BLUE]], [[0, BLUE], [1, BLUE], [2, BLUE]], [[0, RED], [1, RED], [2, RED], [3, RED], [4, RED], [5, RED], [6, RED], [7, RED]], [[0, BLUE], [1, BLUE], [2, BLUE], [3, BLUE], [4, BLUE], [5, BLUE], [6, BLUE]]]);
      // A pressed in the buffer, then the command: the ranges are the same (the cursor pinned first, for the captures)
      await rpc("eval", { code: "(cursor-move 4 7)" });
      await press(rpc, "\x1b", frameId);
      await press(rpc, "A", frameId);
      expect([((await rpc("render-state", { frameId })) as Frame).mode, await lispRanges(rpc)]).toEqual(["insert", before]);
      await rpc("eval", { code: "(tlisp-repl)" });
      expect(await lispRanges(rpc)).toEqual(before);
    } finally {
      await SHUTDOWN(server as unknown as { shutdown?: () => Promise<void> });
    }
  }, 60_000);

  test("C-7 THE REAL PATH, road A: the workspace is saved, a new daemon brings it back; with no key pressed at all, the frame carries the spans of the REPL and its capture draws them", async () => {
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    const home = mkdtempSync(join(tmpdir(), "ranges-495-home-"));
    const oldHome = process.env.HOME;
    const socket = ownSocket("d495-a");
    let server: TmaxServer;
    try {
      process.env.HOME = home;
      server = new TmaxServer(socket, true);
      await server.start();
      process.env.HOME = oldHome;
      const first = rpcOf(server);
      await typeTranscript(first);
      const before = await lispRanges(first);
      expect(before).toEqual([TYPED_FACES, TYPED_LANGUAGES]); // the premise: the REPL has its colour
      // SPEC-504 (#504): a daemon which no frame ever connected to writes no saved workspace; this daemon has its person.
      server.createFrame("client-495-save", "tui");
      await first("workspace-save", {});
      await SHUTDOWN(server as unknown as { shutdown?: () => Promise<void> });
      // a new daemon, the same HOME: it brings the last workspace back
      process.env.HOME = home;
      server = new TmaxServer(socket, true);
      await server.start();
      process.env.HOME = oldHome;
      const second = rpcOf(server);
      expect(await lispRanges(second)).toEqual(before);
      const frameId = server.createFrame("client-495-a", "tui");
      const frame = (await second("render-state", { frameId })) as Frame;
      expect(carried(frame)).toEqual(TYPED_FRAME);
      await second("eval", { code: "(cursor-move 4 7)" }); // the cursor at the end of the last prompt, out of the read cells
      const lines = (await second("capture", { frameId, width: 60, height: 10 })) as { lines: string[] };
      expect([cellsOf(lines.lines[0]!, "TLISP> ", 0, 7), cellsOf(lines.lines[0]!, "TLISP> ", 8, 1), cellsOf(lines.lines[1]!, "=> ", 0, 3), cellsOf(lines.lines[3]!, "Error: U", 0, 8), cellsOf(lines.lines[4]!, "TLISP> ", 0, 7)])
        .toEqual([Array.from({ length: 7 }, (_, i) => [i, BLUE]), [[8, BLUE]], [[0, BLUE], [1, BLUE], [2, BLUE]], Array.from({ length: 8 }, (_, i) => [i, RED]), Array.from({ length: 7 }, (_, i) => [i, BLUE])]);
    } finally {
      process.env.HOME = oldHome;
      await SHUTDOWN(server! as unknown as { shutdown?: () => Promise<void> });
      rmSync(home, { recursive: true, force: true });
    }
  }, 90_000);
});

// ---- C-11, C-12 -----------------------------------------------------------------------------------------------

describe("SPEC-495 C-11, C-12", () => {
  test("C-11 a range whose face or language this editor does not know is kept by a buffer made again, is in the data again, and draws no cell", () => {
    const unknown = [FACE(0, 0, 0, 2, "no-such-face-495"), LANG(0, 0, ["ab"], "no-such-language-495")] as BufferRange[];
    const buffer = TextBufferImpl.create("ab", 0, 0, unknown);
    const again = TextBufferImpl.again(buffer, "ab");
    expect(shape(again).slice(3)).toEqual([[[0, 0, 0, 2, "no-such-face-495"]], [[0, 0, "no-such-language-495"]]]);
    const data = dataToWorkspace(workspaceToData({ ...workspace(), buffers: new Map([["*scratch*", TextBufferImpl.create("")], [NAME, again]]) }));
    expect(rangesIn(data.buffers, NAME)).toEqual([[[0, 0, 0, 2, "no-such-face-495"]], [[0, 0, "no-such-language-495"]]]);
    const brought = new WorkspaceRuntime().reconcileWorkspace(data, 0, "").buffers.get(NAME)!;
    expect(shape(brought).slice(3)).toEqual([[[0, 0, 0, 2, "no-such-face-495"]], [[0, 0, "no-such-language-495"]]]);
    expect([faceSpansOf(brought), languageSpansOf(brought)]).toEqual([undefined, undefined]);
  });

  test("C-12 the section The REPL of the Editor says what is true: a buffer brought back by a workspace has its colours as soon as it is shown; the making again from the text is said of a buffer that has NO colour, not of one brought back by a workspace, and not of a killed buffer; and that a workspace saved before the piece brings its REPL back plain once; its .info has the sentences", () => {
    const manual = readFileSync(join(import.meta.dir, "../../docs/tmax/tlisp.texinfo"), "utf8");
    const start = manual.indexOf("@node Evaluation\n");
    expect(start).toBeGreaterThanOrEqual(0);
    const chapter = manual.slice(start, manual.indexOf("\n@node ", start + 1));
    const section = /@(?:section|subsection)\s+([^\n]*REPL[^\n]*)\n/.exec(chapter);
    expect(section).not.toBeNull();
    // the white space folded: a sentence of the source is written on several lines
    const body = chapter.slice(section!.index + section![0].length).replace(/\s+/g, " ");
    // a buffer brought back by a workspace has its colours at once
    expect(body).toContain("has its colours as soon as it is shown");
    // the making again is said of a buffer that has no colour, in one sentence
    expect(body).toMatch(/A buffer that has no colour[^]*?made again from the text of the buffer/);
    // and no longer the old wait
    expect(body).not.toContain("plain until then");
    // read by SENTENCES: the making again from the text is said only of a buffer that has no colour; a sentence that
    // says the colours are there at once says no making again; no sentence keeps the colours through a kill
    const sentences = body.split(/(?<=[.!?])\s+/);
    const saying = (phrase: string): string[] => sentences.filter((sentence) => sentence.includes(phrase));
    for (const sentence of saying("made again from the text of the buffer")) expect(sentence).toContain("has no colour");
    for (const sentence of saying("as soon as it is shown")) expect(sentence).not.toContain("made again");
    for (const sentence of saying("killed")) expect(sentence).not.toMatch(/kept/);
    // and what a workspace saved before the piece comes back as: plain once, until the buffer is coloured again
    expect(saying("saved before")).toHaveLength(1);
    expect(saying("saved before")[0]).toMatch(/until .*coloured the buffer again/);
    expect(saying("made again from the text of the buffer").length + saying("as soon as it is shown").length + saying("killed").length).toBeGreaterThanOrEqual(3); // the premise: the three were read
    const info = readFileSync(join(import.meta.dir, "../../docs/tmax/tlisp.info"), "utf8").replace(/\s+/g, " ");
    expect([info.includes("has its colours as soon as it is shown"), info.includes("A buffer that has no colour"), info.includes("plain until then")]).toEqual([true, true, false]);
  });
});
