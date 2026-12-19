// SPEC-496 (#496), the TABLE: the data of a saved workspace, the disk, and the editor, in a process.
// The live file is `workspace-major-mode-live-496.test.ts` (the real entry `bin/tmax`, a real daemon,
// a real private socket, temp folder and home by each row).
//
// The major mode of a buffer is kept by the states of the modes of a workspace, written by the export
// of the editor. Before this piece the two functions which write the DATA took it in the metadata of
// the buffer, where nothing writes it: no file held a mode. And the reconcile of a workspace into the
// editor wrote the states under the name of the buffer, where the editor reads them under
// `filename ?? name`: a buffer with a file never found its mode again.

import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TextBufferImpl } from "../../src/core/buffer.ts";
import type { BufferModeState, BufferMetadata, WorkspaceState } from "../../src/core/contracts/workspace.ts";
import type { TextBuffer } from "../../src/core/contracts/buffer.ts";
import type { WorkspaceData } from "../../src/core/types.ts";
import { WorkspaceManager } from "../../src/core/workspace.ts";
import { WorkspaceRuntime } from "../../src/editor/runtime/workspace-runtime.ts";
import { dataToWorkspace, workspaceToData } from "../../src/server/serialize.ts";
import type { Editor } from "../../src/editor/editor.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";

const REPL = "*tlisp-repl*";
const NOTE = "-*- mode: lisp -*-\n(+ 1\n   2)\n";
const NOTE_FILE = "/tmp/notes-496/notes.txt";
const MD_FILE = "/tmp/notes-496/a.md";
const DIR_FILE = "/tmp/notes-496";

/** A T-Lisp value as a plain JavaScript value (the keys of a hashmap are plain strings). */
const js = (value: TLispValue): unknown => {
  const v = value as unknown as { type: string; value: unknown };
  if (v.type === "nil") return null;
  if (v.type === "list") return (v.value as TLispValue[]).map(js);
  if (v.type === "hashmap") return Object.fromEntries([...(v.value as Map<string, TLispValue>)].map(([k, x]) => [k, js(x)]));
  return v.value;
};
const run = (editor: Editor, code: string): unknown => js(executeTlisp(editor, code));
const right = <L, R>(result: { _tag: "Left"; left: L } | { _tag: "Right"; right: R }): R => {
  if (result._tag !== "Right") throw new Error(`Expected Right, got Left: ${JSON.stringify((result as { left: L }).left)}`);
  return result.right;
};

const metadata = (name: string, filename?: string, mode?: string): BufferMetadata => ({ name, filename, modified: false, ...(mode === undefined ? {} : { majorMode: mode }), cursorLine: 0, cursorColumn: 0 });
/** A state of a workspace (the shape a workspace keeps): the mode alone, or nothing. */
const state = (majorMode?: string): BufferModeState => (majorMode === undefined ? {} : { majorMode });
/** The state of the REPL as the export of the editor writes it: the mode, and a minor mode with its lighter. */
const REPL_STATE = (majorMode: string): BufferModeState => ({ majorMode, minorModes: ["line-numbers"], lighters: ["Ln"] });

/** A workspace by hand, as a daemon holds one after `captureActiveWorkspace`: the modes in the STATES. */
const held = (name: string): WorkspaceState => ({
  metadata: { id: "11111111-1111-4111-8111-111111111496", name, createdAt: "2026-12-20T00:00:00.000Z", lastAccessed: "2026-12-20T00:00:00.000Z", formatVersion: 1 },
  buffers: new Map<string, TextBuffer>([
    [REPL, TextBufferImpl.create("TLISP> (* 6 7)\n=> 42\nTLISP> ", 2, 7)],
    ["*scratch*", TextBufferImpl.create("")],
    ["plain.txt", TextBufferImpl.create("plain\n")],
    ["nostate", TextBufferImpl.create("nothing\n")],
  ]),
  bufferMetadata: new Map([
    // the metadata says ANOTHER mode for the REPL, and one for a buffer whose state says none
    [REPL, metadata(REPL, undefined, "text")],
    ["*scratch*", metadata("*scratch*")],
    ["plain.txt", metadata("plain.txt", "/tmp/plain-496.txt")],
    ["nostate", metadata("nostate", undefined, "markdown")],
  ]),
  bufferModeStates: new Map([
    [REPL, REPL_STATE("tlisp-repl-mode")],
    ["*scratch*", state()],
    ["plain.txt", state("fundamental")],
  ]),
  windows: [], tabs: [], cursorState: { line: 0, column: 0 }, viewportState: { top: 0 }, currentBufferName: REPL,
});

/** A workspace saved before this piece: no `majorMode` in any entry. */
const savedBefore = (name: string): WorkspaceState => ({
  metadata: { id: "22222222-2222-4222-8222-222222222496", name, createdAt: "2026-12-20T00:00:00.000Z", lastAccessed: "2026-12-20T00:00:00.000Z", formatVersion: 1 },
  buffers: new Map<string, TextBuffer>([
    [REPL, TextBufferImpl.create("TLISP> (* 6 7)\n=> 42\nTLISP> ", 2, 7)],
    ["a.md", TextBufferImpl.create("# a\n")],
    ["notes.txt", TextBufferImpl.create(NOTE)],
    ["*Dired*", TextBufferImpl.create("  ..\n  b.txt\n")],
  ]),
  bufferMetadata: new Map([
    [REPL, metadata(REPL)],
    ["a.md", metadata("a.md", MD_FILE)],
    ["notes.txt", metadata("notes.txt", NOTE_FILE)],
    ["*Dired*", metadata("*Dired*", DIR_FILE)],
  ]),
  bufferModeStates: new Map([[REPL, {}], ["a.md", {}], ["notes.txt", {}], ["*Dired*", {}]]),
  windows: [], tabs: [], cursorState: { line: 0, column: 0 }, viewportState: { top: 0 }, currentBufferName: REPL,
});

const entryOf = (data: WorkspaceData, name: string): WorkspaceData["buffers"][number] => {
  const entry = data.buffers.find((b) => b.name === name);
  if (!entry) throw new Error(`no entry for ${name}`);
  return entry;
};
const modesOf = (workspace: WorkspaceState): unknown[][] =>
  [...workspace.buffers.keys()].map((name) => [name, workspace.bufferMetadata.get(name)?.majorMode ?? null, workspace.bufferModeStates.get(name)?.majorMode ?? null]);

/** `[buffer, mode]` of every buffer of the editor, as `buffer-list-details` reads them (it switches nothing). */
const modesIn = (editor: Editor): string[][] =>
  (run(editor, "(buffer-list-details)") as Array<{ name: string; "major-mode": string }>).map((b) => [b.name, b["major-mode"]]);
/** `[buffer, major mode, cursor line, cursor column]` of the buffer where the editor is. */
const here = (editor: Editor): unknown => run(editor, "(list (buffer-current) (major-mode-get) (cursor-line) (cursor-column))");

describe("SPEC-496 C-1: the data of a saved workspace", () => {
  test("C-1 workspaceToData and the manager write majorMode from the STATES of the buffer first, and from its metadata when the states name no mode (as before this piece); no field when both are silent or say fundamental; they write the mode of the states though the metadata says another mode; dataToWorkspace (the two) give the mode to the metadata and to the states; data saved before gives none; the data goes through JSON and back unchanged", async () => {
    const ws = held("modes-496-data");
    const data = workspaceToData(ws);
    const repl = entryOf(data, REPL);
    const plain = entryOf(data, "plain.txt");
    const scratch = entryOf(data, "*scratch*");
    const nostate = entryOf(data, "nostate");
    // the mode is taken from the states first, not from the metadata (which says `text` for the REPL)
    expect(repl.majorMode).toBe("tlisp-repl-mode");
    // what is written to a file (a value undefined is not written): fundamental and no mode anywhere, no field — as a file saved before this piece;
    // and a mode which the metadata alone names is written, as before this piece (the readers fill the metadata as well as the states)
    const written = (entry: WorkspaceData["buffers"][number]): boolean => "majorMode" in JSON.parse(JSON.stringify(entry));
    expect([written(plain), written(scratch), written(nostate), plain.majorMode, scratch.majorMode, nostate.majorMode]).toEqual([false, false, true, undefined, undefined, "markdown"]);
    // the other fields are those of today
    expect([repl.minorModes, repl.fixedLines, repl.fixedPrefixColumns, plain.filename, scratch.content]).toEqual([["line-numbers"], 2, 7, "/tmp/plain-496.txt", ""]);
    const modesRead = [[REPL, "tlisp-repl-mode", "tlisp-repl-mode"], ["*scratch*", null, null], ["plain.txt", null, null], ["nostate", "markdown", "markdown"]];
    // the same data through the ONE door which writes a file: the manager
    const dir = mkdtempSync(join(tmpdir(), "modes-496-dir-"));
    try {
      const manager = new WorkspaceManager(dir);
      expect((await manager.init().run())._tag).toBe("Right");
      expect((await manager.save(ws).run())._tag).toBe("Right");
      const file = JSON.parse(readFileSync(join(dir, "modes-496-data.json"), "utf8")) as WorkspaceData;
      expect([entryOf(file, REPL).majorMode, written(entryOf(file, "plain.txt")), entryOf(file, "nostate").majorMode]).toEqual(["tlisp-repl-mode", false, "markdown"]);
      // read again by the manager: the metadata AND the states carry the mode; an entry without the field gives none
      expect(modesOf(right(await manager.load("modes-496-data").run()))).toEqual(modesRead);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
    // the serializer's reader
    expect(modesOf(dataToWorkspace(data))).toEqual(modesRead);
    // through JSON and back: the same
    const json = JSON.parse(JSON.stringify(data)) as WorkspaceData;
    expect([entryOf(json, REPL).majorMode, written(entryOf(json, "plain.txt"))]).toEqual(["tlisp-repl-mode", false]);
    // a workspace saved before this piece: no mode in any entry
    const oldData = workspaceToData(savedBefore("modes-496-old"));
    expect(oldData.buffers.map(written)).toEqual([false, false, false, false]);
    // its four buffers, and the *scratch* the reader adds
    expect(modesOf(dataToWorkspace(oldData)).map((m) => m.slice(1))).toEqual(Array.from({ length: 5 }, () => [null, null]));
  });
});

describe("SPEC-496 C-2: the disk", () => {
  test("C-2 the workspace manager saves the mode with the workspace and loads it again; its content hash changes when ONLY the major mode of a buffer changed, and is the same when nothing changed", async () => {
    const dir = mkdtempSync(join(tmpdir(), "modes-496-disk-"));
    try {
      const manager = new WorkspaceManager(dir);
      await manager.init().run();
      const ws = held("modes-496-hash");
      const first = right(await manager.saveWithContentHash(ws).run());
      // nothing changed: not written again
      expect(right(await manager.saveWithContentHash(ws, { lastHash: first.contentHash }).run()).saved).toBe(false);
      // only the major mode of one buffer changed: written, with another hash
      ws.bufferModeStates.set(REPL, REPL_STATE("lisp"));
      const changed = right(await manager.saveWithContentHash(ws, { lastHash: first.contentHash }).run());
      expect([changed.saved, changed.contentHash !== first.contentHash]).toEqual([true, true]);
      const loaded = right(await manager.load("modes-496-hash").run());
      expect([loaded.bufferMetadata.get(REPL)?.majorMode, loaded.bufferModeStates.get(REPL)?.majorMode]).toEqual(["lisp", "lisp"]);
      // and the mode travels with the text: the fixed lines of the REPL are those it was saved with
      expect(loaded.buffers.get(REPL)!.getFixedLines()).toBe(2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("SPEC-496 C-3: the editor keeps the mode under its own key", () => {
  test("C-3 exportWorkspace writes the mode of every buffer into the states; applyWorkspace gives every buffer its mode again under the key of the editor — a buffer without a file and one WITH a file whose name is not its path; taken out again, the data holds the mode of a file buffer", async () => {
    const ed = await createStartedEditor("");
    try {
      run(ed, `(progn (buffer-switch "*scratch*") (major-mode-set "markdown") (buffer-create "*Dired*") (buffer-switch "*Dired*") (set-buffer-filename "${DIR_FILE}") (major-mode-set "dired") (buffer-create "alias.md") (buffer-switch "alias.md") (set-buffer-filename "${MD_FILE}") (major-mode-set "markdown") (buffer-switch "*scratch*") (buffer-list-details))`);
      expect(modesIn(ed).filter(([name]) => name === "*scratch*" || name === "*Dired*" || name === "alias.md")).toEqual([["*scratch*", "markdown"], ["*Dired*", "dired"], ["alias.md", "markdown"]]);
      const exported = ed.exportWorkspace();
      expect([exported.bufferModeStates.get("*Dired*")?.majorMode, exported.bufferModeStates.get("alias.md")?.majorMode, exported.bufferModeStates.get("*scratch*")?.majorMode]).toEqual(["dired", "markdown", "markdown"]);
      // away and back, in one editor: every buffer is made again
      ed.applyWorkspace(exported);
      expect(modesIn(ed).filter(([name]) => name === "*scratch*" || name === "*Dired*" || name === "alias.md")).toEqual([["*scratch*", "markdown"], ["*Dired*", "dired"], ["alias.md", "markdown"]]);
      expect(run(ed, '(progn (buffer-switch "*Dired*") (major-mode-get))')).toBe("dired");
      expect(run(ed, '(progn (buffer-switch "alias.md") (major-mode-get))')).toBe("markdown");
      // taken out of the editor again: a file buffer still has its mode
      const data = workspaceToData(ed.exportWorkspace());
      expect([entryOf(data, "*Dired*").majorMode, entryOf(data, "alias.md").majorMode, entryOf(data, "*scratch*").majorMode]).toEqual(["dired", "markdown", "markdown"]);
    } finally { (ed as unknown as { dispose?: () => void }).dispose?.(); }
  });

  test("C-3 two buffers of ONE file share one state in the editor: the first entry of the workspace gives the mode of that file", () => {
    const ws = savedBefore("modes-496-alias");
    ws.bufferModeStates.set("a.md", { majorMode: "markdown" });
    ws.bufferModeStates.set("notes.txt", { majorMode: "lisp" });
    ws.bufferMetadata.set("notes.txt", metadata("notes.txt", MD_FILE));
    const reconciled = new WorkspaceRuntime().reconcileWorkspace(ws, 0, "");
    const ofTheFile = reconciled.bufferModeStates.get(MD_FILE);
    // the keys written: the REPL, the file of the two buffers, the folder of the listing
    expect([ofTheFile?.majorMode, reconciled.bufferModeStates.has("a.md"), reconciled.bufferModeStates.has("notes.txt"), [...reconciled.bufferModeStates.keys()].sort()]).toEqual(["markdown", false, false, [DIR_FILE, MD_FILE, REPL].sort()]);
    expect(reconciled.bufferModeStates.has("*Dired*")).toBe(false);
  });
});

describe("SPEC-496 C-4, C-10: the buffer shown", () => {
  test("C-4 applyWorkspace keeps the mode which came back for the buffer it shows when that buffer has a file (a mode set by hand on a file whose mode would be another); C-10 when no mode came back for it (a workspace saved before this piece) the mode of its file is detected as before, and its REPL is in fundamental until tlisp-repl is run again", async () => {
    const ed = await createStartedEditor("");
    try {
      // a mode came back: a file `.md`, shown, saved in `lisp`
      const kept = savedBefore("modes-496-kept");
      kept.currentBufferName = "a.md";
      kept.currentFilename = MD_FILE;
      kept.bufferMetadata.set("a.md", metadata("a.md", MD_FILE));
      kept.bufferModeStates.set("a.md", { majorMode: "lisp" });
      ed.applyWorkspace(kept);
      expect(here(ed)).toEqual(["a.md", "lisp", 0, 0]);
      // no mode came back (saved before the piece): the mode of the file of the buffer shown, as before
      const before = savedBefore("modes-496-before");
      before.currentBufferName = "a.md";
      before.currentFilename = MD_FILE;
      ed.applyWorkspace(before);
      expect(here(ed)).toEqual(["a.md", "markdown", 0, 0]);
      // and when the mode which came back is the fundamental mode: the same (the file says markdown)
      const plain = savedBefore("modes-496-plain");
      plain.currentBufferName = "a.md";
      plain.currentFilename = MD_FILE;
      plain.bufferModeStates.set("a.md", { majorMode: "fundamental" });
      ed.applyWorkspace(plain);
      expect(here(ed)).toEqual(["a.md", "markdown", 0, 0]);
      expect(modesIn(ed).filter(([name]) => name === REPL || name === "a.md" || name === "notes.txt")).toEqual([[REPL, "fundamental"], ["a.md", "markdown"], ["notes.txt", "fundamental"]]);
      // the mode of the file wins over nothing else: tlisp-repl gives the REPL its mode again
      run(ed, '(progn (buffer-switch "*tlisp-repl*") (tlisp-repl))');
      expect(run(ed, "(major-mode-get)")).toBe("tlisp-repl-mode");
    } finally { (ed as unknown as { dispose?: () => void }).dispose?.(); }
  });
});

describe("SPEC-496 C-9: a mode this editor does not know", () => {
  test("C-9 a mode whose name this editor does not know is kept after applyWorkspace: major-mode-get says its name, nothing is thrown, a key of ANOTHER major mode does not act in its place (the same key acts in the buffer which is in that mode), and the name is in the data again", async () => {
    const ed = await createStartedEditor("");
    try {
      const TEXT = "# Top\n\n## Next\ntext";
      const ws = savedBefore("modes-496-unknown");
      ws.buffers.set("unknown", TextBufferImpl.create(TEXT));
      ws.buffers.set("known", TextBufferImpl.create(TEXT));
      ws.bufferMetadata.set("unknown", metadata("unknown"));
      ws.bufferMetadata.set("known", metadata("known"));
      ws.bufferModeStates.set("unknown", { majorMode: "no-such-mode-496" });
      ws.bufferModeStates.set("known", { majorMode: "markdown" });
      ws.currentBufferName = "unknown";
      ws.currentFilename = undefined;
      delete ws.bufferMetadata.get("unknown")!.filename;
      ed.applyWorkspace(ws);
      expect(run(ed, "(list (buffer-current) (major-mode-get))")).toEqual(["unknown", "no-such-mode-496"]);
      // `] h` is a key of the markdown mode: in the buffer of the unknown mode it does nothing …
      run(ed, "(cursor-move 0 0)");
      await ed.handleKey("]");
      await ed.handleKey("h");
      expect(run(ed, "(cursor-line)")).toBe(0);
      // … and in the buffer which IS in markdown it goes to the next heading (the premise: the key was pressed)
      run(ed, '(progn (buffer-switch "known") (cursor-move 0 0) (buffer-current))');
      await ed.handleKey("]");
      await ed.handleKey("h");
      expect(run(ed, "(list (buffer-current) (major-mode-get) (cursor-line))")).toEqual(["known", "markdown", 2]);
      // the name is in the data again
      const data = workspaceToData(ed.exportWorkspace());
      expect(entryOf(data, "unknown").majorMode).toBe("no-such-mode-496");
    } finally { (ed as unknown as { dispose?: () => void }).dispose?.(); }
  });
});

describe("SPEC-496 C-11: the guard", () => {
  test("C-11 the change alters no other field: the entry of a buffer in fundamental is byte for byte the entry of today, and the fixed lines, the prefix, the ranges and the minor modes of a buffer are written as they were", () => {
    const ws = held("modes-496-guard");
    const data = workspaceToData(ws);
    // today's bytes for a buffer in the fundamental mode whose state carries no minor mode
    expect(JSON.stringify(entryOf(data, "*scratch*"))).toBe('{"name":"*scratch*","content":"","modified":false,"cursorLine":0,"cursorColumn":0,"fixedLines":0,"fixedPrefixColumns":0}');
    expect(JSON.stringify(entryOf(data, "plain.txt"))).toBe('{"name":"plain.txt","filename":"/tmp/plain-496.txt","content":"plain\\n","modified":false,"cursorLine":0,"cursorColumn":0,"fixedLines":0,"fixedPrefixColumns":0}');
    // the REPL: its fixed lines, its prefix and its minor modes beside its mode
    const repl = entryOf(data, REPL);
    expect([repl.majorMode, repl.fixedLines, repl.fixedPrefixColumns, repl.minorModes, repl.faces ?? null, repl.languages ?? null]).toEqual(["tlisp-repl-mode", 2, 7, ["line-numbers"], null, null]);
  });
});
