/**
 * @file undo-per-buffer-452.test.ts
 * @description #452 / SPEC-452: the history of the undo is one a buffer. `u` in a buffer restores the text of
 * that buffer and stays in it; each buffer holds its state before its first edit; `u` and `C-r` say what they
 * did, and say that nothing can be done only when nothing can.
 *
 * Three levels, each with its own proof:
 * 1. THE REAL PATH (U-8): the terminal client in a pseudo-terminal, on a daemon of this process
 *    (`test/helpers/tui-client-pty.ts`): `d`, `d`, then `u`, in a buffer that is not the first buffer edited.
 * 2. THE KEYS (U-1 to U-6): in an editor with the real core bindings, the keys through the handler.
 * 3. THE PRIMITIVE (U-7): the factory with buffers and names of its own.
 */

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Editor } from "../../src/editor/editor.ts";
import type { TextBuffer } from "../../src/core/contracts/buffer.ts";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { expectRight } from "../helpers/editor-fixture.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { restoreClientEnv, startTuiInPty, type PtyTuiClient, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { createUndoRedoDomainState, createUndoRedoOps, forgetBufferHistory } from "../../src/editor/api/undo-redo-ops.ts";
import { Either } from "../../src/utils/task-either.ts";
import { TextBufferImpl } from "../../src/core/buffer.ts";
import { TmaxClient } from "../../src/client/rpc-client.ts";

/** A T-Lisp form evaluated as a program evaluates it: in the global scope. Its answer as a plain value, or `ERROR …`. */
const ev = (ed: Editor, form: string): unknown => {
  const r = ed.getInterpreter().execute(form) as { _tag: "Left" | "Right"; left?: { variant: string; message: string }; right?: { type: string; value?: unknown } };
  if (r._tag === "Left") return `ERROR ${r.left?.variant}: ${r.left?.message}`;
  const plainValue = (v: unknown): unknown => {
    if (v === null || v === undefined || typeof v !== "object") return v;
    const x = v as { type?: string; value?: unknown };
    if (x.type === "list" && Array.isArray(x.value)) return x.value.map(plainValue);
    if (x.type === "hashmap" && x.value instanceof Map) return Object.fromEntries([...x.value.entries()].map(([k, w]) => [k, plainValue(w)]));
    if (x.type === "nil") return null;
    if ("value" in x) return x.value;
    return v;
  };
  return plainValue(r.right);
};
/** The text of the buffer NAME, read where the buffer is: nothing is switched. */
const textOf = (ed: Editor, name: string): string => {
  const buffer = (ed.getState().buffers as Map<string, TextBuffer>).get(name);
  return buffer ? expectRight(buffer.getContent()) : `<no buffer ${name}>`;
};
/** The name of the buffer that is current, the texts of the buffers and the message of the undo. */
const state = (ed: Editor, names: string[]): Record<string, string | unknown> => {
  const out: Record<string, string | unknown> = { current: ev(ed, "(buffer-current)"), status: ev(ed, "(undo-get-status)"), items: ev(ed, "(undo-history-count)"), cursor: ev(ed, "(list (cursor-line) (cursor-column))") };
  for (const name of names) out[name] = textOf(ed, name);
  return out;
};
const press = async (ed: Editor, ...keys: string[]): Promise<void> => { for (const key of keys) await ed.handleKey(key); };
const A = "a1\na2\na3\n";
const B = "b1\nb2\nb3\n";
const C = "c1\nc2\nc3\n";
/** An editor with two buffers of three lines: a.txt, edited from the first; b.txt. The cursor is on a.txt, line 2. */
const open = async (): Promise<EditorFixture> => {
  const f = await createEditorFixture({ initialContent: A, bufferName: "a.txt" });
  executeTlisp(f.editor, '(progn (buffer-create "b.txt") (switch-to-buffer "b.txt") (buffer-insert-at-position 0 0 "b1\\nb2\\nb3\\n") (switch-to-buffer "a.txt") (cursor-move 1 0) (message "") nil)');
  return f;
};
/** The cursor on line 2 of the buffer NAME, which becomes the buffer that is current. */
const goTo = (ed: Editor, name: string): void => { executeTlisp(ed, `(progn (switch-to-buffer "${name}") (cursor-move 1 0) nil)`); };

describe("SPEC-452 U-1: the history of the undo is one a buffer", () => {
  test("U-1 dd in a.txt, dd in b.txt: u in b.txt restores the line of b.txt and stays in b.txt; u again says it is at the oldest change and changes nothing; the line of a.txt stays deleted until u in a.txt", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      await press(ed, "d", "d");
      goTo(ed, "b.txt");
      await press(ed, "d", "d");
      expect(state(ed, ["a.txt", "b.txt"])).toMatchObject({ current: "b.txt", "a.txt": "a1\na3\n", "b.txt": "b1\nb3\n", items: 1 });
      // the cursor is elsewhere when u is pressed: it goes back to where it was before the edit
      executeTlisp(ed, "(progn (cursor-move 2 2) nil)");
      await press(ed, "u");
      expect(state(ed, ["a.txt", "b.txt"])).toEqual({ current: "b.txt", status: "Undid: dd", items: 1, cursor: [1, 0], "a.txt": "a1\na3\n", "b.txt": B });
      await press(ed, "u");
      expect(state(ed, ["a.txt", "b.txt"])).toEqual({ current: "b.txt", status: "Already at oldest change", items: 1, cursor: [1, 0], "a.txt": "a1\na3\n", "b.txt": B });
      goTo(ed, "a.txt");
      await press(ed, "u");
      expect(state(ed, ["a.txt", "b.txt"])).toEqual({ current: "a.txt", status: "Undid: dd", items: 1, cursor: [1, 0], "a.txt": A, "b.txt": B });
    } finally { f.dispose(); }
  }, 60_000);

  test("U-1 three buffers with their edits interleaved: each undoes its own edits, in their order, and no other", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      executeTlisp(ed, '(progn (buffer-create "c.txt") (switch-to-buffer "c.txt") (buffer-insert-at-position 0 0 "c1\\nc2\\nc3\\n") (switch-to-buffer "a.txt") nil)');
      goTo(ed, "a.txt"); await press(ed, "x");
      goTo(ed, "b.txt"); await press(ed, "x");
      goTo(ed, "c.txt"); await press(ed, "d", "d");
      goTo(ed, "a.txt"); await press(ed, "x");
      // the cursor is on the first cell of line 2 of each buffer: x takes the first letter of that line
      expect([textOf(ed, "a.txt"), textOf(ed, "b.txt"), textOf(ed, "c.txt")]).toEqual(["a1\n\na3\n", "b1\n2\nb3\n", "c1\nc3\n"]);
      await press(ed, "u");
      expect(state(ed, ["a.txt", "b.txt", "c.txt"])).toEqual({ current: "a.txt", status: "Undid: x", items: 2, cursor: [1, 0], "a.txt": "a1\n2\na3\n", "b.txt": "b1\n2\nb3\n", "c.txt": "c1\nc3\n" });
      await press(ed, "u");
      expect(state(ed, ["a.txt", "b.txt", "c.txt"])).toEqual({ current: "a.txt", status: "Undid: x", items: 2, cursor: [1, 0], "a.txt": A, "b.txt": "b1\n2\nb3\n", "c.txt": "c1\nc3\n" });
      await press(ed, "u");
      expect(state(ed, ["a.txt", "b.txt", "c.txt"])).toEqual({ current: "a.txt", status: "Already at oldest change", items: 2, cursor: [1, 0], "a.txt": A, "b.txt": "b1\n2\nb3\n", "c.txt": "c1\nc3\n" });
      goTo(ed, "b.txt");
      await press(ed, "u");
      expect(state(ed, ["a.txt", "b.txt", "c.txt"])).toEqual({ current: "b.txt", status: "Undid: x", items: 1, cursor: [1, 0], "a.txt": A, "b.txt": B, "c.txt": "c1\nc3\n" });
      goTo(ed, "c.txt");
      await press(ed, "u");
      expect(state(ed, ["a.txt", "b.txt", "c.txt"])).toEqual({ current: "c.txt", status: "Undid: dd", items: 1, cursor: [1, 0], "a.txt": A, "b.txt": B, "c.txt": C });
    } finally { f.dispose(); }
  }, 60_000);

  test("U-1 a redo after an undo in another buffer: C-r in a buffer with nothing to redo says so and changes nothing; C-r in the buffer that was undone restores its edit", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      await press(ed, "d", "d");
      goTo(ed, "b.txt");
      await press(ed, "x"); // the first letter of the second line of b.txt
      goTo(ed, "a.txt");
      await press(ed, "u"); // the line of a.txt is back; a.txt can redo
      expect(state(ed, ["a.txt", "b.txt"])).toMatchObject({ current: "a.txt", "a.txt": A, "b.txt": "b1\n2\nb3\n", items: 1 });
      goTo(ed, "b.txt");
      await press(ed, "C-r");
      expect(state(ed, ["a.txt", "b.txt"])).toEqual({ current: "b.txt", status: "Already at newest change", items: 1, cursor: [1, 0], "a.txt": A, "b.txt": "b1\n2\nb3\n" });
      goTo(ed, "a.txt");
      await press(ed, "C-r");
      expect(state(ed, ["a.txt", "b.txt"])).toEqual({ current: "a.txt", status: "Redid: dd", items: 1, cursor: [1, 0], "a.txt": "a1\na3\n", "b.txt": "b1\n2\nb3\n" });
    } finally { f.dispose(); }
  }, 60_000);

  test("U-1 each buffer holds the state before its first edit: u to the oldest change gives each buffer the text it had before it was first edited", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      // x on the first cell of the second line, twice in each buffer: the second line of each is empty at the end
      goTo(ed, "b.txt"); await press(ed, "x"); goTo(ed, "a.txt"); await press(ed, "x");
      goTo(ed, "b.txt"); await press(ed, "x"); goTo(ed, "a.txt"); await press(ed, "x");
      expect([textOf(ed, "a.txt"), textOf(ed, "b.txt"), ev(ed, "(undo-history-count)")]).toEqual(["a1\n\na3\n", "b1\n\nb3\n", 2]);
      goTo(ed, "a.txt");
      await press(ed, "u", "u");
      expect({ text: textOf(ed, "a.txt"), b: textOf(ed, "b.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, b: "b1\n\nb3\n", status: "Undid: x" });
      goTo(ed, "b.txt");
      await press(ed, "u", "u");
      expect({ text: textOf(ed, "b.txt"), a: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: B, a: A, status: "Undid: x" });
      await press(ed, "u");
      expect({ text: textOf(ed, "b.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: B, status: "Already at oldest change" });
    } finally { f.dispose(); }
  }, 60_000);
});

describe("SPEC-452 U-1: u puts back the buffer as it was when the edit began", () => {
  test("U-1 what was made of the buffer before the edit stays when the edit is undone: a letter put in the buffer by an edit that records nothing (buffer-insert without the bookends, as a module of the user may), then dd, then u gives the line back and keeps the letter", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      executeTlisp(ed, "(progn (cursor-move 0 0) nil)");
      await press(ed, "x");
      // a letter put in the buffer outside the bookends: no item of the history holds it
      // (typing in the insert mode is recorded since the word of the user: it is a visit, U-9)
      executeTlisp(ed, '(progn (buffer-insert "z") nil)');
      expect([textOf(ed, "a.txt"), ev(ed, "(undo-history-count)")]).toEqual(["z1\na2\na3\n", 1]);
      await press(ed, "j", "d", "d");
      expect(textOf(ed, "a.txt")).toBe("z1\na3\n");
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "z1\na2\na3\n", status: "Undid: dd" });
      // and on a new branch: everything undone, a visit of the insert mode, a recorded edit, u
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, status: "Undid: x" });
      await press(ed, "i", "Q", "Escape");
      await press(ed, "x");
      expect(textOf(ed, "a.txt")).toBe("Q1\na2\na3\n");
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "Qa1\na2\na3\n", status: "Undid: x" });
    } finally { f.dispose(); }
  }, 60_000);
});

describe("SPEC-452 U-1: the cursor after u", () => {
  test("U-1 the cursor after u is where it was before the edit, not where the edit left it, nor where an edit before it left it: dd on line 2, then J on line 1", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      await press(ed, "d", "d"); // line 2: the cursor stays on line 2
      executeTlisp(ed, "(progn (cursor-move 0 0) nil)"); // the first cell of the first line: where the next edit begins
      await press(ed, "J");
      const after = ev(ed, "(list (cursor-line) (cursor-column))");
      expect({ text: textOf(ed, "a.txt"), after }).toEqual({ text: "a1 a3\n", after: [0, 2] }); // the edit moved the cursor
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), cursor: ev(ed, "(list (cursor-line) (cursor-column))") }).toEqual({ text: "a1\na3\n", cursor: [0, 0] });
      // and C-r puts the cursor back where the edit left it
      await press(ed, "C-r");
      expect({ text: textOf(ed, "a.txt"), cursor: ev(ed, "(list (cursor-line) (cursor-column))") }).toEqual({ text: "a1 a3\n", cursor: [0, 2] });
    } finally { f.dispose(); }
  }, 60_000);

  test("U-1 the cursor after u is where it was before the edit when only the column differs: dd on line 2, then x on the second letter of line 2", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      await press(ed, "d", "d"); // line 2: the cursor stays on line 2, column 1
      executeTlisp(ed, "(progn (cursor-move 1 1) nil)"); // the second letter of the line that is now line 2
      await press(ed, "x");
      expect(textOf(ed, "a.txt")).toBe("a1\na\n");
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), cursor: ev(ed, "(list (cursor-line) (cursor-column))") }).toEqual({ text: "a1\na3\n", cursor: [1, 1] });
    } finally { f.dispose(); }
  }, 60_000);
});

describe("SPEC-452 U-2: the messages", () => {
  test("U-2 the first edit of a buffer: u restores the text and says what it undid; u again says that it is at the oldest change; C-r says what it redid and brings the edit back; C-r again says that it is at the newest", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      await press(ed, "d", "d");
      goTo(ed, "b.txt"); // a buffer that was never edited
      await press(ed, "u");
      expect({ text: textOf(ed, "b.txt"), a: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)"), current: ev(ed, "(buffer-current)") }).toEqual({ text: B, a: "a1\na3\n", status: "Already at oldest change", current: "b.txt" });
      await press(ed, "C-r");
      expect({ text: textOf(ed, "b.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: B, status: "Already at newest change" });
      goTo(ed, "a.txt");
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, status: "Undid: dd" });
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, status: "Already at oldest change" });
      await press(ed, "C-r");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "a1\na3\n", status: "Redid: dd" });
      await press(ed, "C-r");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "a1\na3\n", status: "Already at newest change" });
    } finally { f.dispose(); }
  }, 60_000);

  test("U-2 the message names the description the edit gave", async () => {
    // the description is what the caller wrote to undo-commit
    // the cursor is on the first cell of the first line; the text is what the edit makes of it
    const CASES: [string, string[], string][] = [
      ["x", ["x"], "Undid: x"],
      ["dd", ["d", "d"], "Undid: dd"],
      ["dw", ["d", "w"], "Undid: dw"],
      ["D", ["D"], "Undid: D"],
      ["J", ["J"], "Undid: J"],
      [">>", [">", ">"], "Undid: >>"],
      ["~", ["~"], "Undid: ~"],
      ["o", ["o", "Escape"], "Undid: o"], // a line opened below; Escape closes the visit without more typing
      ["p after yy", ["y", "y", "p"], "Undid: p"],
      ["r", ["r", "z"], "Undid: rz"],
    ];
    for (const [label, keys, message] of CASES) {
      const f = await createEditorFixture({ initialContent: A, bufferName: "a.txt" });
      try {
        const ed = f.editor;
        executeTlisp(ed, '(progn (cursor-move 0 0) (message "") nil)');
        await press(ed, ...keys);
        const after = textOf(ed, "a.txt");
        expect({ label, changed: after !== A, items: ev(ed, "(undo-history-count)") }).toEqual({ label, changed: true, items: 1 });
        await press(ed, "u");
        expect({ label, text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ label, text: A, status: message });
        await press(ed, "C-r");
        expect({ label, text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ label, text: after, status: message.replace("Undid", "Redid") });
      } finally { f.dispose(); }
    }
  }, 120_000);
});

describe("SPEC-452 U-3: the branch", () => {
  test("U-3 a new edit after an undo is made on the text the undo restored, and nothing can be redone then", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      await press(ed, "d", "d");
      goTo(ed, "b.txt"); // another buffer in between
      await press(ed, "x");
      goTo(ed, "a.txt");
      await press(ed, "u"); // "a1 a2 a3" again, the cursor on line 2
      await press(ed, "x"); // a new edit on the restored text
      expect(textOf(ed, "a.txt")).toBe("a1\n2\na3\n");
      await press(ed, "C-r");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "a1\n2\na3\n", status: "Already at newest change" });
      await press(ed, "u", "u");
      // the edit that was undone is gone from the history: only the new edit is left to undo
      expect({ text: textOf(ed, "a.txt"), items: ev(ed, "(undo-history-count)"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, items: 1, status: "Already at oldest change" });
      // with an edit that can still be undone behind it: the new edit takes the place of what was undone, and only that
      executeTlisp(ed, "(progn (cursor-move 0 0) nil)");
      await press(ed, "x"); // line 1
      executeTlisp(ed, "(progn (cursor-move 1 0) nil)");
      await press(ed, "x"); // line 2
      await press(ed, "u"); // "1 a2 a3": the edit of line 2 can be made again
      executeTlisp(ed, "(progn (cursor-move 1 1) nil)");
      await press(ed, "x"); // a new edit in the place of that one
      expect({ text: textOf(ed, "a.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: "1\na\na3\n", items: 2 });
      await press(ed, "C-r");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "1\na\na3\n", status: "Already at newest change" });
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "1\na2\na3\n", status: "Undid: x" });
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, status: "Undid: x" });
    } finally { f.dispose(); }
  }, 60_000);
});

describe("SPEC-452 U-4: a buffer that dies or takes another name", () => {

  test("U-4 the histories of the undo travel with their workspace and never cross to another: an edit of the first workspace has nothing to undo in the second under the same name, and is undone when the first is applied again; the same workspace applied again keeps them", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      /** A workspace of the buffers that are registered now, under its own id. */
      const workspaceOf = (id: string): Parameters<Editor["applyWorkspace"]>[0] => {
        const state = ed.getState();
        return {
          metadata: { id, name: id, createdAt: "", lastAccessed: "", formatVersion: 1 },
          buffers: new Map(state.buffers as Map<string, TextBuffer>), bufferMetadata: new Map(), bufferModeStates: new Map(),
          windows: [], tabs: [], cursorState: { line: 0, column: 0 }, viewportState: { top: 0, left: 0 },
        };
      };
      const first = workspaceOf("ws-first");
      ed.applyWorkspace(first);
      goTo(ed, "b.txt");
      await press(ed, "d", "d"); // an edit of the first workspace
      // an edit is begun in a.txt, and a visit of the insert mode is open there, when the workspace goes
      executeTlisp(ed, '(progn (switch-to-buffer "a.txt") (cursor-move 0 0) (undo-begin) (editor-set-mode "insert") nil)');
      const second = workspaceOf("ws-second");
      second.buffers.set("b.txt", TextBufferImpl.create("other 1\n"));
      ed.applyWorkspace(second);
      goTo(ed, "b.txt");
      expect({ text: textOf(ed, "b.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: "other 1\n", items: 0 });
      await press(ed, "u");
      expect({ text: textOf(ed, "b.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "other 1\n", status: "Already at oldest change" });
      // the edit begun and the visit of the first workspace do not cross: in a.txt of this workspace nothing
      // of them can be closed or committed
      goTo(ed, "a.txt");
      expect({ text: textOf(ed, "a.txt"), closed: ev(ed, "(undo-visit-end)"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: "a1\na2\na3\n", closed: null, items: 0 });
      executeTlisp(ed, '(progn (cursor-move 0 0) (buffer-insert "X") (undo-commit "begun elsewhere") nil)');
      expect({ text: textOf(ed, "a.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: "Xa1\na2\na3\n", items: 0 });
      // back in the first workspace: its edit is there to be undone, and what was made in the second is not there
      ed.applyWorkspace(first);
      goTo(ed, "b.txt");
      await press(ed, "u");
      expect({ text: textOf(ed, "b.txt"), status: ev(ed, "(undo-get-status)"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: B, status: "Undid: dd", items: 1 });
      goTo(ed, "a.txt");
      expect(ev(ed, "(undo-history-count)")).toBe(0);
      // the same workspace applied again: every buffer is another object, and the history stays — the edit
      // that was undone there can still be made again
      ed.applyWorkspace(workspaceOf("ws-first"));
      goTo(ed, "b.txt");
      await press(ed, "\x12");
      expect({ text: textOf(ed, "b.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "b1\nb3\n", status: "Redid: dd" });
      await press(ed, "u");
      expect({ text: textOf(ed, "b.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: B, status: "Undid: dd" });
      // an edit in the second workspace, put aside when the first comes back; the clear forgets it too
      ed.applyWorkspace(workspaceOf("ws-second"));
      goTo(ed, "b.txt");
      await press(ed, "d", "d");
      ed.applyWorkspace(first);
      executeTlisp(ed, "(progn (undo-history-clear) nil)");
      ed.applyWorkspace(workspaceOf("ws-second"));
      goTo(ed, "b.txt");
      expect({ text: textOf(ed, "b.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: B, items: 0 });
      await press(ed, "u");
      expect({ text: textOf(ed, "b.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: B, status: "Already at oldest change" });
    } finally { f.dispose(); }
  }, 60_000);

  test("U-4 a history put aside for a workspace is forgotten under the name of a buffer that workspace receives: the copy of a moved buffer inherits none (what the move RPC does for the target)", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      const workspaceOf = (id: string): Parameters<Editor["applyWorkspace"]>[0] => {
        const state = ed.getState();
        return {
          metadata: { id, name: id, createdAt: "", lastAccessed: "", formatVersion: 1 },
          buffers: new Map(state.buffers as Map<string, TextBuffer>), bufferMetadata: new Map(), bufferModeStates: new Map(),
          windows: [], tabs: [], cursorState: { line: 0, column: 0 }, viewportState: { top: 0, left: 0 },
        };
      };
      ed.applyWorkspace(workspaceOf("ws-a"));
      goTo(ed, "b.txt");
      await press(ed, "d", "d"); // an edit of b.txt in the first workspace
      ed.applyWorkspace(workspaceOf("ws-b")); // the histories of the first workspace are put aside
      forgetBufferHistory(ed.getModel().session.undoRedo, "b.txt", "ws-a"); // the buffer is received by that workspace: another buffer
      ed.applyWorkspace(workspaceOf("ws-a"));
      goTo(ed, "b.txt");
      // the buffer of that workspace is as its last snapshot had it: the line deleted, and nothing to undo
      expect({ text: textOf(ed, "b.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: "b1\nb3\n", items: 0 });
      await press(ed, "u");
      expect({ text: textOf(ed, "b.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "b1\nb3\n", status: "Already at oldest change" });
      goTo(ed, "a.txt");
      expect(ev(ed, "(undo-history-count)")).toBe(0);
    } finally { f.dispose(); }
  }, 60_000);

  test("U-4 a buffer removed when the whole map of the buffers is replaced (the way of the RPC kill-buffer) takes its history with it; a new buffer object put under a name through the map is another buffer; a map that holds the same buffers changes nothing", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      goTo(ed, "b.txt");
      await press(ed, "d", "d");
      // the same buffer objects under other map: the history stays (every setEditorState that spreads the state does this)
      ed.setEditorState({ ...ed.getState(), cursorPosition: { line: 0, column: 0 } });
      goTo(ed, "b.txt");
      await press(ed, "u");
      expect({ text: textOf(ed, "b.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: B, status: "Undid: dd" });
      // a new edit, then the buffer is removed with the map and made again under its name
      await press(ed, "d", "d");
      executeTlisp(ed, '(progn (undo-begin) nil)'); // an edit is begun in b.txt when the buffer goes
      const fewer = new Map(ed.getState().buffers as Map<string, TextBuffer>);
      fewer.delete("b.txt");
      ed.setEditorState({ ...ed.getState(), buffers: fewer });
      ed.createBuffer("b.txt", "made again\n");
      goTo(ed, "b.txt");
      executeTlisp(ed, '(progn (buffer-append " and edited") (undo-commit "stale") (message "") (cursor-move 0 0) nil)');
      expect({ text: textOf(ed, "b.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: "made again\n and edited", items: 0 });
      await press(ed, "x");
      await press(ed, "u", "u");
      expect({ text: textOf(ed, "b.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "made again\n and edited", status: "Already at oldest change" });
      // another buffer object under the name of a buffer that has a history: it is another buffer, and nothing
      // of the old one can be undone in it
      goTo(ed, "a.txt");
      await press(ed, "d", "d");
      const replaced = new Map(ed.getState().buffers as Map<string, TextBuffer>);
      replaced.set("a.txt", TextBufferImpl.create("another object\n"));
      ed.setEditorState({ ...ed.getState(), buffers: replaced });
      goTo(ed, "a.txt");
      expect({ text: textOf(ed, "a.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: "another object\n", items: 0 });
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "another object\n", status: "Already at oldest change" });
    } finally { f.dispose(); }
  }, 60_000);

  test("U-4 a log buffer that is rendered again is another buffer: the edit typed in it has nothing to undo after the render, by a log message or by a workspace applied again (the same one, or back from another)", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      executeTlisp(ed, '(progn (switch-to-buffer "*Messages*") (buffer-set-read-only nil "*Messages*") (cursor-move 0 0) nil)');
      await press(ed, "i", "Z", "Escape");
      expect({ typed: textOf(ed, "*Messages*").startsWith("Z"), items: ev(ed, "(undo-history-count)") }).toEqual({ typed: true, items: 1 });
      ed.logMessage("U-4: a message, which renders *Messages* again"); // the buffer is made another object under its name
      expect({ typed: textOf(ed, "*Messages*").startsWith("Z"), items: ev(ed, "(undo-history-count)") }).toEqual({ typed: false, items: 0 });
      goTo(ed, "*Messages*");
      await press(ed, "u");
      expect(ev(ed, "(undo-get-status)")).toBe("Already at oldest change");
      /** A workspace of the buffers that are registered now, under its own id. */
      const workspaceOf = (id: string): Parameters<Editor["applyWorkspace"]>[0] => {
        const state = ed.getState();
        return {
          metadata: { id, name: id, createdAt: "", lastAccessed: "", formatVersion: 1 },
          buffers: new Map(state.buffers as Map<string, TextBuffer>), bufferMetadata: new Map(), bufferModeStates: new Map(),
          windows: [], tabs: [], cursorState: { line: 0, column: 0 }, viewportState: { top: 0, left: 0 },
        };
      };
      const typeInMessages = async (): Promise<void> => {
        executeTlisp(ed, '(progn (switch-to-buffer "*Messages*") (buffer-set-read-only nil "*Messages*") (cursor-move 0 0) nil)');
        await press(ed, "i", "Z", "Escape");
        expect({ typed: textOf(ed, "*Messages*").startsWith("Z"), items: ev(ed, "(undo-history-count)") }).toEqual({ typed: true, items: 1 });
      };
      ed.applyWorkspace(workspaceOf("ws-log"));
      await typeInMessages();
      // the same workspace applied again: its reconcile renders *Messages* again
      ed.applyWorkspace(workspaceOf("ws-log"));
      goTo(ed, "*Messages*");
      expect({ typed: textOf(ed, "*Messages*").startsWith("Z"), items: ev(ed, "(undo-history-count)") }).toEqual({ typed: false, items: 0 });
      // from another workspace: the histories put aside come back, and not the one of *Messages*
      await typeInMessages();
      ed.applyWorkspace(workspaceOf("ws-other"));
      ed.applyWorkspace(workspaceOf("ws-log"));
      goTo(ed, "*Messages*");
      expect({ typed: textOf(ed, "*Messages*").startsWith("Z"), items: ev(ed, "(undo-history-count)") }).toEqual({ typed: false, items: 0 });
      await press(ed, "u");
      expect(ev(ed, "(undo-get-status)")).toBe("Already at oldest change");
    } finally { f.dispose(); }
  }, 120_000);

  test("U-4 a file attached again under the name of the buffer that lives is that buffer read again, not another buffer: its history stays (the way of openFile, and of the open RPC, which asks createBuffer to keep it)", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      const file = "/u452/again.txt";
      await f.filesystem.writeFile(file, A);
      await ed.openFile(file);
      executeTlisp(ed, '(progn (cursor-move 1 0) (message "") nil)');
      await press(ed, "d", "d");
      await ed.openFile(file); // read again from disk
      expect({ text: textOf(ed, file), items: ev(ed, "(undo-history-count)") }).toEqual({ text: A, items: 1 });
      executeTlisp(ed, '(progn (cursor-move 1 0) nil)');
      await press(ed, "d", "d");
      ed.createBuffer(file, A, true); // what the open RPC does
      expect({ text: textOf(ed, file), items: ev(ed, "(undo-history-count)") }).toEqual({ text: A, items: 2 }); // both edits are still there
      executeTlisp(ed, '(progn (cursor-move 1 0) nil)');
      await press(ed, "d", "d");
      ed.createBuffer(file, A); // a buffer made anew under the name, as a tab is: the history dies
      goTo(ed, file);
      expect({ text: textOf(ed, file), items: ev(ed, "(undo-history-count)") }).toEqual({ text: A, items: 0 });
    } finally { f.dispose(); }
  }, 60_000);

  test("U-4 a killed buffer takes its history with it, and the edit begun in it: a buffer made again under that name has nothing to undo", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      goTo(ed, "b.txt");
      await press(ed, "d", "d"); // an edit of the first b.txt
      // an edit is begun in b.txt, and the buffer is killed before it is committed
      executeTlisp(ed, '(progn (undo-begin) (buffer-kill "b.txt") (switch-to-buffer "a.txt") nil)');
      // a buffer made again under that name, with another text; the edit that was begun is committed there
      executeTlisp(ed, '(progn (buffer-create "b.txt") (switch-to-buffer "b.txt") (buffer-insert-at-position 0 0 "new 1\nnew 2\n") (undo-commit "stale") (cursor-move 0 0) nil)');
      expect({ items: ev(ed, "(undo-history-count)"), text: textOf(ed, "b.txt") }).toEqual({ items: 0, text: "new 1\nnew 2\n" });
      await press(ed, "x");
      await press(ed, "u", "u");
      expect({ text: textOf(ed, "b.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "new 1\nnew 2\n", status: "Already at oldest change" });
      expect(textOf(ed, "a.txt")).toBe(A); // the first b.txt never touched a.txt
    } finally { f.dispose(); }
  }, 60_000);

  test("U-4 a buffer made anew under a name in use is another buffer: it has nothing to undo of the buffer that had the name", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      goTo(ed, "b.txt");
      await press(ed, "d", "d");
      executeTlisp(ed, '(progn (buffer-create "b.txt") (switch-to-buffer "b.txt") (buffer-insert-at-position 0 0 "made anew\n") (cursor-move 0 0) nil)');
      expect({ items: ev(ed, "(undo-history-count)"), text: textOf(ed, "b.txt") }).toEqual({ items: 0, text: "made anew\n" });
      await press(ed, "x");
      await press(ed, "u", "u");
      expect({ text: textOf(ed, "b.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "made anew\n", status: "Already at oldest change" });
    } finally { f.dispose(); }
  }, 60_000);

  test("U-4 a tab opened under a name in use is another buffer: it has nothing to undo of the buffer that had the name, and the edit begun in it is forgotten", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      goTo(ed, "b.txt");
      await press(ed, "d", "d");
      executeTlisp(ed, '(progn (undo-begin) (tab-new "b.txt") (buffer-append "made by the tab") (undo-commit "stale") (cursor-move 0 0) nil)');
      expect({ items: ev(ed, "(undo-history-count)"), text: textOf(ed, "b.txt") }).toEqual({ items: 0, text: "made by the tab" });
      await press(ed, "x");
      await press(ed, "u", "u");
      expect({ text: textOf(ed, "b.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "made by the tab", status: "Already at oldest change" });
    } finally { f.dispose(); }
  }, 60_000);

  test("U-4 the message put back into an emptied *scratch* is text of the same buffer: what the person erased can still be undone", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      // *scratch* is emptied outside the bookends first (it holds the message, #805), then a recorded edit puts text in it
      executeTlisp(ed, '(progn (if (member "*scratch*" (buffer-list)) nil (buffer-create "*scratch*")) (switch-to-buffer "*scratch*") (buffer-set-read-only nil "*scratch*") (let ((lines (buffer-line-count))) (when (> lines 1) (let ((last-line (- lines 1))) (buffer-delete-range 0 0 last-line 100000)))) nil)');
      expect(textOf(ed, "*scratch*")).toBe(""); // the buffer is empty before its first recorded edit
      executeTlisp(ed, '(progn (cursor-move 0 0) (undo-begin) (buffer-insert "kept text") (undo-commit "typed") nil)');
      // the buffer is emptied by a recorded edit
      executeTlisp(ed, '(progn (undo-begin) (buffer-delete-range 0 0 0 10) (undo-commit "erased") (message "") nil)');
      expect(textOf(ed, "*scratch*")).toBe("");
      ed.adoptScratchIfEmpty(); // pressed by hand: the editor calls it once, at its start, after the init file (server.ts); here after two recorded edits
      // the message goes in as text of the SAME buffer (an insert with no bookends of its own: no item
      // of the history), the buffer is not read-only, and the recorded edits stay under it
      expect({ text: textOf(ed, "*scratch*").slice(0, 20), items: ev(ed, "(undo-history-count)"), readonly: ev(ed, '(buffer-read-only-p "*scratch*")') }).toEqual({ text: ";; This buffer is fo", items: 2, readonly: false });
      await press(ed, "u");
      // the undo of the erase gives the person's text back; the message, which stood uncommitted in
      // the range, goes with it
      expect({ text: textOf(ed, "*scratch*"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "kept text", status: "Undid: erased" });
    } finally { f.dispose(); }
  }, 60_000);

  test("U-4 a buffer made by buffer-create under the name *scratch* is another buffer, as under any other name", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      executeTlisp(ed, '(progn (if (member "*scratch*" (buffer-list)) nil (buffer-create "*scratch*")) (switch-to-buffer "*scratch*") (buffer-set-read-only nil "*scratch*") (undo-begin) (buffer-insert "kept text") (undo-commit "typed") (cursor-move 0 0) nil)');
      expect(ev(ed, "(undo-history-count)")).toBe(1);
      executeTlisp(ed, '(progn (buffer-create "*scratch*") (switch-to-buffer "*scratch*") (buffer-insert "another") nil)');
      expect({ items: ev(ed, "(undo-history-count)"), text: textOf(ed, "*scratch*") }).toEqual({ items: 0, text: "another" });
    } finally { f.dispose(); }
  }, 60_000);

  test("U-4 a tab opened under the name *scratch* is another buffer too: only the buffer the editor made keeps the history of that name", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      executeTlisp(ed, '(progn (if (member "*scratch*" (buffer-list)) nil (buffer-create "*scratch*")) (switch-to-buffer "*scratch*") (buffer-set-read-only nil "*scratch*") (let ((lines (buffer-line-count))) (when (> lines 1) (let ((last-line (- lines 1))) (buffer-delete-range 0 0 last-line 100000)))) (cursor-move 0 0) (undo-begin) (buffer-insert "kept text") (undo-commit "typed") nil)');
      expect(ev(ed, "(undo-history-count)")).toBe(1);
      executeTlisp(ed, '(progn (tab-new "*scratch*") (buffer-append "made by the tab") (cursor-move 0 0) nil)');
      expect({ items: ev(ed, "(undo-history-count)"), text: textOf(ed, "*scratch*") }).toEqual({ items: 0, text: "made by the tab" });
      await press(ed, "x");
      await press(ed, "u", "u");
      expect({ text: textOf(ed, "*scratch*"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "made by the tab", status: "Already at oldest change" });
    } finally { f.dispose(); }
  }, 60_000);

  test("U-4 a renamed buffer keeps its history, and the edit begun in it follows the new name; a buffer made again under the old name has a history of its own", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      await press(ed, "d", "d"); // an edit under the first name
      // an edit is begun, the buffer takes another name, the edit is made and committed
      executeTlisp(ed, '(progn (undo-begin) (buffer-rename "renamed.txt") (cursor-move 0 0) (buffer-insert "Q") (undo-commit "typed") nil)');
      expect(ev(ed, "(buffer-current)")).toBe("renamed.txt");
      expect({ text: textOf(ed, "renamed.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: "Qa1\na3\n", items: 2 });
      await press(ed, "u");
      expect({ text: textOf(ed, "renamed.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "a1\na3\n", status: "Undid: typed" });
      await press(ed, "u");
      expect({ text: textOf(ed, "renamed.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, status: "Undid: dd" });
      // the old name is free of that history: a buffer made again under it edits and undoes on its own
      executeTlisp(ed, '(progn (buffer-create "a.txt") (switch-to-buffer "a.txt") (buffer-insert-at-position 0 0 "again\n") (cursor-move 0 0) nil)');
      expect(ev(ed, "(undo-history-count)")).toBe(0);
      await press(ed, "x");
      await press(ed, "u", "u");
      expect({ text: textOf(ed, "a.txt"), renamed: textOf(ed, "renamed.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "again\n", renamed: A, status: "Already at oldest change" });
    } finally { f.dispose(); }
  }, 60_000);
});

describe("SPEC-452 U-5: what does not change", () => {
  test("U-5 u that has nothing to undo changes no buffer and no register, and stays in the buffer shown", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      await press(ed, "d", "d"); // the line is in the unnamed register
      goTo(ed, "b.txt");
      executeTlisp(ed, '(set-register "k" "kept")');
      const before = state(ed, ["a.txt", "b.txt"]);
      await press(ed, "u");
      expect(state(ed, ["a.txt", "b.txt"])).toEqual({ ...before, status: "Already at oldest change" });
      expect([ev(ed, '(get-register "k")'), ev(ed, '(get-register "\\"")')]).toEqual(["kept", "a2\n"]);
    } finally { f.dispose(); }
  }, 60_000);

  test("U-5 a read-only buffer refuses u with a message and its history stays; then u undoes", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      await press(ed, "d", "d");
      executeTlisp(ed, "(buffer-set-read-only t)");
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "a1\na3\n", status: "Buffer is read-only" });
      executeTlisp(ed, "(buffer-set-read-only nil)");
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, status: "Undid: dd" });
    } finally { f.dispose(); }
  }, 60_000);

  test("U-5 a read-only buffer refuses C-r with a message and changes nothing; then C-r redoes", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      await press(ed, "d", "d");
      await press(ed, "u"); // the edit can be made again
      executeTlisp(ed, "(buffer-set-read-only t)");
      await press(ed, "C-r");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, status: "Buffer is read-only" });
      executeTlisp(ed, "(buffer-set-read-only nil)");
      await press(ed, "C-r");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "a1\na3\n", status: "Redid: dd" });
    } finally { f.dispose(); }
  }, 60_000);
});

describe("SPEC-452 U-6: a limit that is as on main (Open 6)", () => {
  test("U-6 an edit that leaves the text as it was is recorded when the buffer object changed, as on main: it is a step of the history, and what could be redone is gone", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      executeTlisp(ed, "(progn (cursor-move 0 0) nil)");
      await press(ed, "x");
      await press(ed, "u"); // the x can be made again
      await press(ed, "<", "<"); // the line is at its first column: the text is as it was
      // the edit is a step of the history in the place of the one that could be made again
      expect({ text: textOf(ed, "a.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: A, items: 1 });
      await press(ed, "C-r");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, status: "Already at newest change" }); // the redo of x is gone
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, status: "Undid: <<" }); // a step that puts the same text back
    } finally { f.dispose(); }
  }, 60_000);
});

describe("SPEC-452 U-7: the primitive", () => {
  /** A buffer that answers its text. */
  class MockBuffer {
    constructor(readonly content: string) {}
    getContent = (): Either<string, string> => Either.right(this.content);
  }
  const mock = (content: string): TextBuffer => new MockBuffer(content) as unknown as TextBuffer;
  type Call = (args: unknown[]) => { right?: { value?: unknown } };
  /** Two buffers, a and b, and the primitive wired to them by the name of the buffer that is current. */
  const setup = () => {
    const world = { buffers: new Map<string, TextBuffer>([["a", mock("a1")], ["b", mock("b1")]]), current: "a", cursor: [0, 0] as [number, number], status: "" };
    const ops = createUndoRedoOps(
      createUndoRedoDomainState(),
      () => world.buffers.get(world.current) ?? null,
      (buffer) => { world.buffers.set(world.current, buffer); },
      () => world.cursor[0],
      (line) => { world.cursor[0] = line; },
      () => world.cursor[1],
      (column) => { world.cursor[1] = column; },
      () => world.status,
      (msg) => { world.status = msg; },
      undefined,
      () => world.current,
    );
    const call = (name: string, ...args: unknown[]): unknown => (ops.api.get(name) as unknown as Call)(args).right?.value;
    const text = (name: string): string => String((world.buffers.get(name)!.getContent() as { right?: unknown }).right);
    /** An edit of the buffer NAME: begun, made, committed with its description. */
    const edit = (name: string, description: string): void => {
      world.current = name;
      call("undo-begin");
      world.buffers.set(name, mock(`${text(name)} ${description}`));
      call("undo-commit", { type: "string", value: description });
    };
    return { world, call, text, edit, setFirstState: ops.setInitialBuffer };
  };

  test("U-7 two buffers by their name: each undoes and redoes its own edits, with their descriptions", () => {
    const w = setup();
    w.edit("a", "one");
    w.edit("b", "two");
    w.edit("a", "three");
    expect([w.text("a"), w.text("b")]).toEqual(["a1 one three", "b1 two"]);
    expect(w.call("undo")).toBe("Undid: three");
    expect(w.text("a")).toBe("a1 one");
    expect(w.call("undo")).toBe("Undid: one");
    expect(w.text("a")).toBe("a1");
    expect(w.call("undo")).toBe("Already at oldest change");
    expect(w.text("b")).toBe("b1 two"); // the history of b is not touched by the undo in a
    expect(w.call("undo-history-count")).toBe(2);
    w.world.current = "b";
    expect(w.call("undo-history-count")).toBe(1);
    expect(w.call("undo")).toBe("Undid: two");
    expect(w.text("b")).toBe("b1");
    expect(w.call("redo")).toBe("Redid: two");
    expect(w.text("b")).toBe("b1 two");
    expect(w.call("redo")).toBe("Already at newest change");
    w.world.current = "a";
    expect(w.text("a")).toBe("a1");
    expect(w.call("redo")).toBe("Redid: one");
    expect(w.text("a")).toBe("a1 one");
    expect([w.call("redo"), w.text("a")]).toEqual(["Redid: three", "a1 one three"]);
  });

  test("U-7 an edit that begins in one buffer and ends in another is not recorded: the state before it is not known", () => {
    const w = setup();
    w.call("undo-begin");
    w.world.current = "b";
    w.world.buffers.set("b", mock("b1 changed"));
    w.call("undo-commit", { type: "string", value: "cross" });
    expect([w.call("undo-history-count"), w.text("b"), w.call("undo")]).toEqual([0, "b1 changed", "Already at oldest change"]);
    w.world.current = "a";
    expect([w.call("undo-history-count"), w.text("a")]).toEqual([0, "a1"]);
  });

  test("U-7 a history made by undo-history-push alone puts back the text after the edit before; at its first item no text (nothing, or the first state given by hand); its cursor is the coordinates the item was given, before the edit else after it; an axis it was not given stays", () => {
    // no bookends here: the primitive alone
    const w = setup();
    w.call("undo-history-push", { type: "string", value: "first" }, { buffer: mock("a1 first") });
    w.call("undo-history-push", { type: "string", value: "second" }, { buffer: mock("a1 first second") });
    w.world.buffers.set("a", mock("a1 first second"));
    expect([w.call("undo"), w.text("a")]).toEqual(["Undid: second", "a1 first"]);
    // no first state was given, and the item was given no coordinate: no text is put back, the cursor stays, u says so
    w.world.buffers.set("a", mock("a1 first"));
    w.world.cursor = [2, 1];
    expect([w.call("undo"), w.text("a"), w.world.cursor]).toEqual(["Already at oldest change", "a1 first", [2, 1]]);
    expect([w.call("undo"), w.text("a")]).toEqual(["Already at oldest change", "a1 first"]);
    // the item was given the cursor AFTER the edit: no text is put back, and the cursor goes there
    const after = setup();
    after.call("undo-history-push", { type: "string", value: "after" }, { buffer: mock("a1 after") }, { type: "number", value: 0 }, { type: "number", value: 0 });
    after.world.buffers.set("a", mock("a1 after"));
    after.world.cursor = [2, 1];
    expect([after.call("undo"), after.text("a"), after.world.cursor]).toEqual(["Already at oldest change", "a1 after", [0, 0]]);
    // the item was given a line before the edit and a line after it, a column after it and none before it: on each
    // axis the coordinate before the edit wins, else the one after it
    const both = setup();
    both.call("undo-history-push", { type: "string", value: "both" }, { buffer: mock("a1 both") }, { type: "number", value: 5 }, { type: "number", value: 6 }, { type: "number", value: 3 }, { type: "nil" });
    both.world.buffers.set("a", mock("a1 both"));
    both.world.cursor = [2, 1];
    expect([both.call("undo"), both.text("a"), both.world.cursor]).toEqual(["Already at oldest change", "a1 both", [3, 6]]);
  });

  test("U-7 an item made by undo-history-push alone that was given no coordinate comes after an item given the cursor after its edit: u puts the cursor there", () => {
    // no bookends here: the primitive alone
    const w = setup();
    w.call("undo-history-push", { type: "string", value: "with a cursor" }, { buffer: mock("a1 with a cursor") }, { type: "number", value: 2 }, { type: "number", value: 3 });
    w.call("undo-history-push", { type: "string", value: "no cursor" }, { buffer: mock("a1 with a cursor, then no cursor") });
    w.world.buffers.set("a", mock("a1 with a cursor, then no cursor"));
    w.world.cursor = [0, 0];
    expect([w.call("undo"), w.text("a"), w.world.cursor]).toEqual(["Undid: no cursor", "a1 with a cursor", [2, 3]]);
  });

  test("U-7 two primitives made from two fresh states share nothing: what one records, the other cannot undo", () => {
    const w = setup();
    const other = setup();
    w.edit("a", "one");
    other.world.current = "a";
    expect([other.call("undo-history-count"), other.call("undo"), other.text("a")]).toEqual([0, "Already at oldest change", "a1"]);
    other.world.current = "b";
    expect([other.call("undo-history-count"), other.call("undo"), other.text("b")]).toEqual([0, "Already at oldest change", "b1"]);
  });

  test("U-7 a fresh primitive has no edit begun: a change committed without a begin records nothing", () => {
    const w = setup();
    w.world.buffers.set("a", mock("a1 changed before anything began"));
    w.call("undo-commit", { type: "string", value: "never begun" });
    expect([w.call("undo-history-count"), w.call("undo"), w.text("a")]).toEqual([0, "Already at oldest change", "a1 changed before anything began"]);
  });

  test("U-7 a first state given by hand is put back at the first item of a history made by undo-history-push alone, with the cursor it was given, not the cursor of the moment", () => {
    const w = setup();
    w.call("undo-history-push", { type: "string", value: "first" }, { buffer: mock("a1 first") });
    w.world.cursor = [1, 2];
    w.setFirstState(mock("a1")); // the first state of the buffer by hand, given where the cursor is [1, 2]
    w.world.cursor = [2, 1]; // the cursor is elsewhere when u is pressed
    expect([w.call("undo"), w.text("a"), w.world.cursor]).toEqual(["Undid: first", "a1", [1, 2]]);
    expect([w.call("undo"), w.text("a"), w.world.cursor]).toEqual(["Already at oldest change", "a1", [1, 2]]);
  });

  test("U-7 a first state given by hand with no edit at all: nothing to undo", () => {
    const w = setup();
    w.world.cursor = [1, 1];
    w.setFirstState(mock("a1"));
    expect([w.call("undo"), w.text("a"), w.call("undo-history-count")]).toEqual(["Already at oldest change", "a1", 0]);
  });

  test("U-7 a commit without a begin records nothing: the edit that was committed is not recorded again", () => {
    const w = setup();
    w.edit("a", "one");
    w.world.buffers.set("a", mock("a1 one more")); // a change made outside the bookends
    w.call("undo-commit", { type: "string", value: "again" });
    expect([w.call("undo-history-count"), w.text("a")]).toEqual([1, "a1 one more"]);
  });

  test("U-7 the clear forgets the history of every buffer and the edit begun in any of them", () => {
    const w = setup();
    w.edit("a", "one");
    w.edit("b", "two");
    w.call("undo-begin"); // in b
    w.call("undo-history-clear");
    w.world.buffers.set("b", mock("b1 two more"));
    w.call("undo-commit", { type: "string", value: "begun before the clear" });
    expect([w.call("undo-history-count"), w.text("b")]).toEqual([0, "b1 two more"]);
    w.world.current = "a";
    expect([w.call("undo-history-count"), w.call("undo")]).toEqual([0, "Already at oldest change"]);
  });

  test("U-7 an edit that changes nothing is not recorded", () => {
    const w = setup();
    w.call("undo-begin");
    w.call("undo-commit", { type: "string", value: "nothing" });
    expect([w.call("undo-history-count"), w.call("undo")]).toEqual([0, "Already at oldest change"]);
  });

  test("U-7 a fresh primitive has no visit to end: undo-visit-end records nothing, and u has nothing to undo", () => {
    const w = setup();
    expect([w.call("undo-visit-end"), w.call("undo-history-count"), w.call("undo")]).toEqual([null, 0, "Already at oldest change"]);
  });

});

describe("SPEC-452 U-9: the visit of the insert mode is one edit (Open 1, part of U1 by the word of the user)", () => {
  test("U-9 typing in the insert mode is one edit: i, Z, Escape records it; u puts the text back as it was before, says Undid: insert and puts the cursor where the visit began; u again says it is at the oldest change; C-r types it again", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      await press(ed, "l"); // the cursor on the second letter of line 2: where the visit begins
      await press(ed, "i", "Z", "Escape");
      expect(state(ed, ["a.txt"])).toEqual({ current: "a.txt", status: "", items: 1, cursor: [1, 2], "a.txt": "a1\naZ2\na3\n" });
      await press(ed, "u");
      expect(state(ed, ["a.txt"])).toEqual({ current: "a.txt", status: "Undid: insert", items: 1, cursor: [1, 1], "a.txt": A });
      await press(ed, "u");
      expect(state(ed, ["a.txt"])).toEqual({ current: "a.txt", status: "Already at oldest change", items: 1, cursor: [1, 1], "a.txt": A });
      await press(ed, "\x12");
      expect(state(ed, ["a.txt"])).toEqual({ current: "a.txt", status: "Redid: insert", items: 1, cursor: [1, 2], "a.txt": "a1\naZ2\na3\n" });
    } finally { f.dispose(); }
  }, 60_000);

  test("U-9 a character, a Backspace and an Enter of one visit are one edit: u puts back the text of before the visit; a visit that changes nothing records no edit", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      await press(ed, "i", "Z", "Backspace", "Enter", "Escape");
      expect({ text: textOf(ed, "a.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: "a1\n\na2\na3\n", items: 1 });
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, status: "Undid: insert" });
      await press(ed, "i", "Escape");
      expect({ text: textOf(ed, "a.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: A, items: 1 });
      goTo(ed, "b.txt");
      await press(ed, "i", "Escape", "u");
      expect({ text: textOf(ed, "b.txt"), items: ev(ed, "(undo-history-count)"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: B, items: 0, status: "Already at oldest change" });
    } finally { f.dispose(); }
  }, 60_000);

  test("U-9 two visits are two edits, undone one by one; an edit made before a visit stays in the history behind it", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      await press(ed, "d", "d"); // an edit before the visits: the second line is gone and the cursor is on the line that took its place
      await press(ed, "i", "Z", "Escape");
      await press(ed, "i", "Y", "Escape");
      expect({ text: textOf(ed, "a.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: "a1\nZYa3\n", items: 3 });
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "a1\nZa3\n", status: "Undid: insert" });
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "a1\na3\n", status: "Undid: insert" });
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, status: "Undid: dd" });
    } finally { f.dispose(); }
  }, 60_000);

  test("U-9 the delete of the visual state records an edit: v l l d and V d; u puts the text back and says Undid: visual-delete", async () => {
    for (const [keys, after] of [[["v", "l", "l", "d"], "a1\n\na3\n"], [["V", "d"], "a1\na3\n"]] as [string[], string][]) {
      const f = await open();
      try {
        const ed = f.editor;
        await press(ed, ...keys);
        expect({ keys, text: textOf(ed, "a.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ keys, text: after, items: 1 });
        await press(ed, "u");
        expect({ keys, text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ keys, text: A, status: "Undid: visual-delete" });
        await press(ed, "u");
        expect({ keys, text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ keys, text: A, status: "Already at oldest change" });
      } finally { f.dispose(); }
    }
  }, 120_000);

  test("U-9 a change that enters the insert mode and what is typed after it are ONE edit, as in Vim: the text typed is where the change put it; u puts the text of before the change back and says the description of the change", async () => {
    /** The keys of the change, the description its edit is recorded under, and the text of the buffer after
     *  NEW and Escape (measured: GRADE/452/probe-18.log). */
    const cases: [string[], string, string][] = [
      [["S"], "S", "a1\nNEW\na3\n"], [["c", "w"], "cw", "a1\nNEW\na3\n"], [["C"], "C", "a1\nNEW\na3\n"], [["c", "c"], "cc", "a1\nNEW\na3\n"],
      [["s"], "cl", "a1\nNEW2\na3\n"], [["c", "l"], "cl", "a1\nNEW2\na3\n"], [["c", "i", "w"], "ciw", "a1\nNEW\na3\n"],
      [["c", "f", "2"], "cf", "a1\nNEW\na3\n"], [["c", "j"], "cj", "a1\nNEW\n"], [["v", "l", "c"], "visual-change", "a1\nNEW\na3\n"],
      [["o"], "o", "a1\na2\nNEW\na3\n"], [["O"], "O", "a1\nNEW\na2\na3\n"],
    ];
    for (const [change, description, typed] of cases) {
      const f = await open();
      try {
        const ed = f.editor;
        await press(ed, ...change, "NEW", "Escape");
        expect({ change, text: textOf(ed, "a.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ change, text: typed, items: 1 });
        await press(ed, "u");
        expect({ change, text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ change, text: A, status: `Undid: ${description}` });
        await press(ed, "u");
        expect({ change, text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ change, text: A, status: "Already at oldest change" });
        await press(ed, "\x12");
        expect({ change, text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ change, text: typed, status: `Redid: ${description}` });
      } finally { f.dispose(); }
    }
  }, 300_000);

  test("U-9 the cursor after u of o with typing is where o began, on the line and on the column; an edit begun in another buffer is not taken by the visit, and is consumed: back in that buffer, the next visit is its own; x still fills the unnamed register", async () => {
    {
      const f = await open();
      try {
        const ed = f.editor;
        executeTlisp(ed, "(progn (cursor-move 1 1) nil)"); // o begins on the second letter of line 2
        await press(ed, "o", "NEW", "Escape");
        expect(textOf(ed, "a.txt")).toBe("a1\na2\nNEW\na3\n"); // the line was opened and NEW was typed on it
        await press(ed, "u");
        expect({ text: textOf(ed, "a.txt"), cursor: ev(ed, "(list (cursor-line) (cursor-column))"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, cursor: [1, 1], status: "Undid: o" });
      } finally { f.dispose(); }
    }
    {
      const f = await open();
      try {
        const ed = f.editor;
        // an edit is begun in b.txt; the buffer that is current is then a.txt, changed outside the bookends
        executeTlisp(ed, '(progn (switch-to-buffer "b.txt") (cursor-move 0 0) (undo-begin "begun in b") (switch-to-buffer "a.txt") (cursor-move 1 0) (buffer-insert "Q") (editor-set-mode "insert") nil)');
        await press(ed, "Y", "Escape", "u");
        // the visit is its own: it began after Q was put in; the edit begun in b.txt is not what u puts back
        expect({ text: textOf(ed, "a.txt"), b: textOf(ed, "b.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "a1\nQa2\na3\n", b: B, status: "Undid: insert" });
        // back in b.txt: the edit begun there was consumed by the visit that rejected it; a visit there is its own
        goTo(ed, "b.txt");
        executeTlisp(ed, '(progn (buffer-insert "W") nil)');
        await press(ed, "i", "Y", "Escape", "u");
        expect({ text: textOf(ed, "b.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "b1\nWb2\nb3\n", status: "Undid: insert" });
      } finally { f.dispose(); }
    }
    {
      const f = await open();
      try {
        const ed = f.editor;
        await press(ed, "x", "p");
        expect({ text: textOf(ed, "a.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: "a1\n2a\na3\n", items: 2 });
        await press(ed, "u");
        expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "a1\n2\na3\n", status: "Undid: p" });
        await press(ed, "u");
        expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, status: "Undid: x" });
      } finally { f.dispose(); }
    }
  }, 120_000);

  test("U-9 the repeat of a change that enters the insert mode is one edit with what is typed after it, beside the first", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      await press(ed, "c", "w", "NEW", "Escape");
      const first = "a1\nNEW\na3\n"; // cw on line 2, then NEW
      expect(textOf(ed, "a.txt")).toBe(first);
      await press(ed, ".", "MORE", "Escape");
      const second = "a1\nNEWMORE\na3\n"; // the repeat of cw at the end of the word, then MORE (measured)
      expect({ text: textOf(ed, "a.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: second, items: 2 });
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: first, status: "Undid: cw" });
      // what was typed after the repeat is part of its edit: C-r brings the typed text back, not the deletion alone
      await press(ed, "\x12");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: second, status: "Redid: cw" });
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: first, status: "Undid: cw" });
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, status: "Undid: cw" });
    } finally { f.dispose(); }
  }, 60_000);

  test("U-9 an edit a command records inside a visit (the primitives by hand) is an edit of its own, and the visit still begins where it began: u puts back the text of before the visit, u again the text of before the command", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      await press(ed, "i", "Z");
      executeTlisp(ed, '(progn (undo-begin) (buffer-insert "k") (undo-commit "k") nil)');
      await press(ed, "Y", "Escape");
      expect({ text: textOf(ed, "a.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: "a1\nZkYa2\na3\n", items: 2 });
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, status: "Undid: insert" });
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "a1\nZa2\na3\n", status: "Undid: k" });
    } finally { f.dispose(); }
  }, 60_000);

  test("U-9 a visit that ends in another buffer is not recorded; a buffer killed while its visit is open takes the visit with it, and a buffer made again under the name has nothing of it; a renamed buffer keeps it", async () => {
    {
      const f = await open();
      try {
        const ed = f.editor;
        await press(ed, "i", "Z");
        executeTlisp(ed, '(progn (switch-to-buffer "b.txt") nil)');
        await press(ed, "Escape");
        expect({ a: textOf(ed, "a.txt"), aItems: ev(ed, '(progn (switch-to-buffer "a.txt") (undo-history-count))'), bItems: ev(ed, '(progn (switch-to-buffer "b.txt") (undo-history-count))') }).toEqual({ a: "a1\nZa2\na3\n", aItems: 0, bItems: 0 });
      } finally { f.dispose(); }
    }
    {
      const f = await open();
      try {
        const ed = f.editor;
        await press(ed, "i", "Z");
        // the buffer is killed while its visit is open and made again under its name: the visit died with the old buffer
        executeTlisp(ed, '(progn (buffer-kill "a.txt") (buffer-create "a.txt") (switch-to-buffer "a.txt") nil)');
        await press(ed, "Escape");
        expect({ current: ev(ed, "(buffer-current)"), items: ev(ed, "(undo-history-count)") }).toEqual({ current: "a.txt", items: 0 });
        await press(ed, "u");
        expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "", status: "Already at oldest change" });
      } finally { f.dispose(); }
    }
    {
      const f = await open();
      try {
        const ed = f.editor;
        await press(ed, "i", "Z");
        executeTlisp(ed, '(progn (buffer-rename "renamed.txt") nil)');
        await press(ed, "Y", "Escape");
        expect({ text: textOf(ed, "renamed.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: "a1\nZYa2\na3\n", items: 1 });
        await press(ed, "u");
        expect({ text: textOf(ed, "renamed.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, status: "Undid: insert" });
      } finally { f.dispose(); }
    }
  }, 120_000);

  test("U-9 the insert mode left through editor-set-mode closes the visit too, and entered again while a visit is open does not begin another; an edit a command began that changed nothing is not taken by the visit, and is consumed by the visit that rejects it: a second visit takes nothing of it; the primitive answers the description of the edit it records and records nothing twice; the clear forgets a visit that is open; the primitives refuse what they do not take", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      await press(ed, "i", "Z");
      executeTlisp(ed, '(progn (editor-set-mode "normal") nil)');
      expect({ text: textOf(ed, "a.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: "a1\nZa2\na3\n", items: 1 });
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, status: "Undid: insert" });
      // an edit begun and never made: the visit that follows is recorded under its own description
      executeTlisp(ed, '(progn (undo-begin "never made") nil)');
      await press(ed, "i", "Z", "Escape", "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, status: "Undid: insert" });
      // ...and the visit that rejected it consumed it: two visits in a row, the second begins where it began
      executeTlisp(ed, '(progn (undo-begin "never made") nil)');
      await press(ed, "i", "Z", "Escape", "i", "Y", "Escape");
      expect(textOf(ed, "a.txt")).toBe("a1\nZYa2\na3\n");
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "a1\nZa2\na3\n", status: "Undid: insert" });
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, status: "Undid: insert" });
      expect([ev(ed, '(undo-visit-end "x")'), ev(ed, "(undo-begin 1)"), ev(ed, '(undo-begin "a" "b")')].map((x) => String(x).startsWith("ERROR"))).toEqual([true, true, true]);
      // a visit that is open is not begun again when the insert mode is entered while it is already the mode
      await press(ed, "i", "Z");
      executeTlisp(ed, '(progn (editor-set-mode "insert") nil)');
      await press(ed, "Y", "Escape", "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, status: "Undid: insert" });
      // the primitive answers the description of the edit it records, and records nothing twice
      await press(ed, "i", "Q");
      expect([ev(ed, "(undo-visit-end)"), ev(ed, "(undo-visit-end)"), ev(ed, "(undo-history-count)")]).toEqual(["insert", null, 1]);
      // the clear forgets a visit that is open: what is typed after it in the same visit is not recorded
      await press(ed, "W", "Escape");
      await press(ed, "i", "E");
      executeTlisp(ed, "(progn (undo-history-clear) nil)");
      await press(ed, "Escape");
      expect({ text: textOf(ed, "a.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: "a1\nQWEa2\na3\n", items: 0 });
    } finally { f.dispose(); }
  }, 60_000);

  test("U-9 the other writers of the mode open and close the visit as editor-set-mode does: the primitives of the command mode, the state set from outside, the selection cleared", async () => {
    /** The name of the writer, and what leaves the insert mode through it. */
    const writers: [string, (ed: Editor) => void][] = [
      ["the primitives of the command mode", (ed) => { executeTlisp(ed, "(progn (editor-enter-command-mode) (editor-exit-command-mode) nil)"); }],
      ["the state set from outside", (ed) => { ed.setEditorState({ ...ed.getState(), mode: "normal" }); }],
      ["the selection cleared", (ed) => { ed.clearSelection(); }],
    ];
    for (const [writer, leave] of writers) {
      const f = await open();
      try {
        const ed = f.editor;
        await press(ed, "i", "Z");
        leave(ed);
        // the visit closed where the mode was written: one edit, and u undoes it
        expect({ writer, mode: ev(ed, "(editor-mode)"), items: ev(ed, "(undo-history-count)") }).toEqual({ writer, mode: "normal", items: 1 });
        await press(ed, "u");
        expect({ writer, text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ writer, text: A, status: "Undid: insert" });
        // and a visit opens when the insert mode is written from outside
        ed.setEditorState({ ...ed.getState(), mode: "insert" });
        expect(ev(ed, "(editor-mode)")).toBe("insert");
        await press(ed, "Y", "Escape");
        expect({ writer, text: textOf(ed, "a.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ writer, text: "a1\nYa2\na3\n", items: 1 });
        await press(ed, "u");
        expect({ writer, text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ writer, text: A, status: "Undid: insert" });
      } finally { f.dispose(); }
    }
  }, 180_000);

  test("U-9 a state set from outside that enters the insert mode opens the visit where that state puts the buffer and the cursor; one that leaves the insert mode closes the visit with the buffer and the cursor that were current", async () => {
    {
      const f = await open();
      try {
        const ed = f.editor;
        executeTlisp(ed, "(progn (cursor-move 0 0) nil)"); // the cursor elsewhere before the state is set
        ed.setEditorState({ ...ed.getState(), mode: "insert", cursorPosition: { line: 2, column: 0 } });
        expect({ mode: ev(ed, "(editor-mode)"), cursor: ev(ed, "(list (cursor-line) (cursor-column))") }).toEqual({ mode: "insert", cursor: [2, 0] });
        await press(ed, "Z", "Escape");
        expect({ text: textOf(ed, "a.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: "a1\na2\nZa3\n", items: 1 });
        // u puts the cursor where the visit began: where the state put it, not where the cursor was before
        executeTlisp(ed, "(progn (cursor-move 0 0) nil)");
        await press(ed, "u");
        expect({ text: textOf(ed, "a.txt"), cursor: ev(ed, "(list (cursor-line) (cursor-column))"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, cursor: [2, 0], status: "Undid: insert" });
        await press(ed, "\x12");
        expect(textOf(ed, "a.txt")).toBe("a1\na2\nZa3\n");
      } finally { f.dispose(); }
    }
    {
      // the state selects another buffer that is registered
      const f = await open();
      try {
        const ed = f.editor;
        const other = (ed.getState().buffers as Map<string, TextBuffer>).get("b.txt")!;
        ed.setEditorState({ ...ed.getState(), mode: "insert", currentBuffer: other, cursorPosition: { line: 1, column: 0 } });
        expect(ev(ed, "(buffer-current)")).toBe("b.txt");
        await press(ed, "Y", "Escape");
        expect({ a: textOf(ed, "a.txt"), b: textOf(ed, "b.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ a: A, b: "b1\nYb2\nb3\n", items: 1 });
        await press(ed, "u");
        expect({ text: textOf(ed, "b.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: B, status: "Undid: insert" });
      } finally { f.dispose(); }
    }
    {
      // the state replaces the buffer under its name by its map (another object) and enters the insert mode
      const f = await open();
      try {
        const ed = f.editor;
        const again = TextBufferImpl.create(A);
        const map = new Map(ed.getState().buffers as Map<string, TextBuffer>);
        map.set("a.txt", again);
        ed.setEditorState({ ...ed.getState(), buffers: map, currentBuffer: again, mode: "insert", cursorPosition: { line: 1, column: 0 } });
        await press(ed, "Z", "Escape");
        expect({ text: textOf(ed, "a.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: "a1\nZa2\na3\n", items: 1 });
        await press(ed, "u");
        expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, status: "Undid: insert" });
      } finally { f.dispose(); }
    }
    {
      // the state brings a buffer its map introduces, and enters the insert mode there
      const f = await open();
      try {
        const ed = f.editor;
        const fresh = TextBufferImpl.create("f1\nf2\n");
        const map = new Map(ed.getState().buffers as Map<string, TextBuffer>);
        map.set("fresh.txt", fresh);
        ed.setEditorState({ ...ed.getState(), buffers: map, currentBuffer: fresh, mode: "insert", cursorPosition: { line: 1, column: 0 } });
        await press(ed, "Y", "Escape");
        expect({ text: textOf(ed, "fresh.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: "f1\nYf2\n", items: 1 });
        await press(ed, "u");
        expect({ text: textOf(ed, "fresh.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "f1\nf2\n", status: "Undid: insert" });
      } finally { f.dispose(); }
    }
    {
      // the state leaves the insert mode while it selects another buffer and moves the cursor: the visit
      // closes with the buffer and the cursor that were current
      const f = await open();
      try {
        const ed = f.editor;
        await press(ed, "i", "Z"); // a visit of a.txt is open, the cursor after the letter
        const other = (ed.getState().buffers as Map<string, TextBuffer>).get("b.txt")!;
        ed.setEditorState({ ...ed.getState(), mode: "normal", currentBuffer: other, cursorPosition: { line: 0, column: 0 } });
        expect({ current: ev(ed, "(buffer-current)"), mode: ev(ed, "(editor-mode)") }).toEqual({ current: "b.txt", mode: "normal" });
        goTo(ed, "a.txt");
        expect({ text: textOf(ed, "a.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: "a1\nZa2\na3\n", items: 1 });
        // u puts the cursor where the visit began; C-r where it was when the visit closed
        await press(ed, "u");
        expect({ text: textOf(ed, "a.txt"), cursor: ev(ed, "(list (cursor-line) (cursor-column))"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: A, cursor: [1, 0], status: "Undid: insert" });
        await press(ed, "\x12");
        expect({ text: textOf(ed, "a.txt"), cursor: ev(ed, "(list (cursor-line) (cursor-column))"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "a1\nZa2\na3\n", cursor: [1, 1], status: "Redid: insert" });
      } finally { f.dispose(); }
    }
  }, 180_000);

  test("U-9 the fresh state: two editors share no visit (what one began, the other cannot close); a fresh editor has no visit to close", async () => {
    const f1 = await open();
    let f2: EditorFixture | undefined;
    try {
      f2 = await open();
      await press(f1.editor, "i", "Z");
      executeTlisp(f2.editor, "(progn (undo-visit-end) nil)"); // the other editor closes nothing of the first
      await press(f1.editor, "Escape");
      expect({ here: textOf(f1.editor, "a.txt"), there: textOf(f2.editor, "a.txt") }).toEqual({ here: "a1\nZa2\na3\n", there: A });
      executeTlisp(f2.editor, '(progn (cursor-move 0 0) (buffer-insert "X") (undo-visit-end) nil)');
      expect({ here: ev(f1.editor, "(undo-history-count)"), there: ev(f2.editor, "(undo-history-count)") }).toEqual({ here: 1, there: 0 });
      await press(f1.editor, "u");
      expect(textOf(f1.editor, "a.txt")).toBe(A);
    } finally { f1.dispose(); f2?.dispose(); }
  }, 60_000);
});

describe("SPEC-452 U-7: the fresh state of the editor", () => {
  test("U-7 two editors share no history: what one records, the other cannot undo", async () => {
    const f1 = await open();
    let f2: EditorFixture | undefined;
    try {
      f2 = await open();
      await press(f1.editor, "d", "d");
      expect({ here: ev(f1.editor, "(undo-history-count)"), there: ev(f2.editor, "(undo-history-count)") }).toEqual({ here: 1, there: 0 });
      await press(f2.editor, "u");
      expect({ text: textOf(f2.editor, "a.txt"), status: ev(f2.editor, "(undo-get-status)") }).toEqual({ text: A, status: "Already at oldest change" });
    } finally { f1.dispose(); f2?.dispose(); }
  }, 60_000);

  test("U-7 a fresh editor has no edit begun: a change committed without a begin records nothing", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      executeTlisp(ed, '(progn (cursor-move 0 0) (buffer-insert "X") (undo-commit "never begun") (message "") nil)');
      expect({ text: textOf(ed, "a.txt"), items: ev(ed, "(undo-history-count)") }).toEqual({ text: "Xa1\na2\na3\n", items: 0 });
    } finally { f.dispose(); }
  }, 60_000);
});

/** The real path (the order: "A test drives the REAL path: keys through a real client: `d`, `d`, then `u`, in a
 *  buffer that is not the first buffer edited"). */
describe("#452 — the real path: the terminal client in a pseudo-terminal of 80 by 24", () => {
  const lines = (f: ScreenFrame): string[] => f.text.split("\n").map((l) => l.replace(/^ *\d+ *│/, "").trimEnd());
  const shows = (f: ScreenFrame, word: string): boolean => lines(f).some((l) => l.includes(word));
  const modeLine = (f: ScreenFrame): string => lines(f).at(-1) ?? "";
  let server: TmaxServer | undefined;
  let sockPath: string;
  let isoHome: string;
  let files: string;
  let previousHome: string | undefined;
  let previousAutosave: string | undefined;
  let client: PtyTuiClient | undefined;

  beforeEach(async () => {
    isoHome = mkdtempSync(join(tmpdir(), "i452-home-"));
    files = mkdtempSync(join(tmpdir(), "i452-files-"));
    writeFileSync(join(files, "a.txt"), A);
    writeFileSync(join(files, "b.txt"), B);
    previousHome = process.env.HOME;
    previousAutosave = process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
    process.env.HOME = isoHome;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    server = new TmaxServer(testSocketPath("undo-per-buffer-452-real"), true);
    await server.start();
    sockPath = (server as unknown as { socketPath: string }).socketPath;
  });

  afterEach(async () => {
    await client?.stop();
    client = undefined;
    if (server) { await (server as unknown as { shutdown: () => Promise<void> }).shutdown?.(); server = undefined; }
    restoreClientEnv(previousHome, previousAutosave);
    rmSync(isoHome, { recursive: true, force: true });
    rmSync(files, { recursive: true, force: true });
  });

  test("U-8 THE PROOF: dd in a.txt, then dd in b.txt: u in b.txt brings its line back on the screen, says Undid: dd and stays in b.txt; u again says it is at the oldest change; C-r deletes the line again; back in a.txt, u brings its line back", async () => {
    const editor = (server as unknown as { editor: Editor }).editor;
    executeTlisp(editor, `(progn (find-file "${join(files, "a.txt")}") (find-file "${join(files, "b.txt")}") nil)`);
    // the names the two buffers took (a file is opened under the name the editor gives it)
    const names = (ev(editor, "(buffer-list)") as string[]).filter((n) => /[ab]\.txt$/.test(n));
    const [a, b] = [names.find((n) => n.endsWith("a.txt"))!, names.find((n) => n.endsWith("b.txt"))!];
    // the cursor on the first line, column 1: the witness key of takeKeys moves on it
    executeTlisp(editor, `(progn (switch-to-buffer "${a}") (cursor-move 0 0) (message "") nil)`);
    client = startTuiInPty(sockPath, isoHome, 80, 24);
    await client.waitForFrame(() => true, "the first frame of the client", client.mark());
    await client.takeKeys(); // no key of the test is written before the client takes one
    /** Press KEYS on the client and give the first screen they produce that PREDICATE accepts. */
    const press = async (keys: string, what: string, predicate: (frame: ScreenFrame) => boolean): Promise<ScreenFrame> => {
      const mark = client!.mark();
      client!.write(keys);
      return client!.waitForFrame(predicate, what, mark, 30_000);
    };
    const inBuffer = (f: ScreenFrame, file: string): boolean => modeLine(f).includes(file) && /--NORMAL--/.test(modeLine(f));
    const statusIs = (f: ScreenFrame, message: string): boolean => lines(f).some((l) => l.startsWith(message));
    let f = await press("jdd", "the second line of a.txt gone", (x) => inBuffer(x, "a.txt") && !shows(x, "a2") && /L2 C1/.test(modeLine(x)));
    expect(shows(f, "a1")).toBe(true);
    // the switch of buffer through its prompt (SPC x b), the name typed and Enter
    f = await press(` xb${b}\r`, "b.txt on the screen", (x) => inBuffer(x, "b.txt") && shows(x, "b2"));
    f = await press("jdd", "the second line of b.txt gone", (x) => inBuffer(x, "b.txt") && !shows(x, "b2") && /L2 C1/.test(modeLine(x)));
    f = await press("u", "the line of b.txt back, and what was undone", (x) => inBuffer(x, "b.txt") && shows(x, "b2") && statusIs(x, "Undid: dd"));
    expect(lines(f).filter((l) => /^b[123]$/.test(l))).toEqual(["b1", "b2", "b3"]);
    f = await press("u", "nothing more to undo in b.txt", (x) => inBuffer(x, "b.txt") && statusIs(x, "Already at oldest change"));
    expect(shows(f, "b2")).toBe(true);
    f = await press("\x12", "the line of b.txt deleted again", (x) => inBuffer(x, "b.txt") && !shows(x, "b2") && statusIs(x, "Redid: dd"));
    // back in a.txt: its line is still deleted, and u brings it back
    f = await press(` xb${a}\r`, "a.txt on the screen, its second line still gone", (x) => inBuffer(x, "a.txt") && shows(x, "a1") && !shows(x, "a2"));
    f = await press("u", "the line of a.txt back", (x) => inBuffer(x, "a.txt") && shows(x, "a2") && statusIs(x, "Undid: dd"));
    expect(lines(f).filter((l) => /^a[123]$/.test(l))).toEqual(["a1", "a2", "a3"]);
    // what the editor holds: a.txt is restored; b.txt keeps the deletion that C-r made again
    expect([textOf(editor, a), textOf(editor, b)]).toEqual([A, "b1\nb3\n"]);
  }, 120_000);

  test("U-9 THE REAL PATH: i, Z, Escape through the client, then u: the letter is gone from the screen and the status line says Undid: insert", async () => {
    const editor = (server as unknown as { editor: Editor }).editor;
    const file = join(files, "a.txt");
    executeTlisp(editor, `(progn (find-file "${file}") (switch-to-buffer "${file}") (cursor-move 0 0) (message "") nil)`);
    client = startTuiInPty(sockPath, isoHome, 80, 24);
    await client.waitForFrame(() => true, "the first frame of the client", client.mark());
    await client.takeKeys();
    const mark = client.mark();
    client.write("jiZ\x1b");
    const typed = await client.waitForFrame((x) => shows(x, "Za2") && /--NORMAL--/.test(modeLine(x)), "Z typed on the second line of a.txt", mark, 30_000);
    expect(lines(typed).filter((l) => /^a[123]$|^Za2$/.test(l))).toEqual(["a1", "Za2", "a3"]);
    const mark2 = client.mark();
    client.write("u");
    const undone = await client.waitForFrame((x) => !shows(x, "Za2") && shows(x, "a2") && lines(x).some((l) => l.startsWith("Undid: insert")), "the letter undone", mark2, 30_000);
    expect(lines(undone).filter((l) => /^a[123]$/.test(l))).toEqual(["a1", "a2", "a3"]);
    expect(textOf(editor, file)).toBe(A);
  }, 120_000);

  test("U-4 THE REAL PATH: a file opened again by the open RPC while it is open keeps its history: dd, open again, u says Undid: dd", async () => {
    const editor = (server as unknown as { editor: Editor }).editor;
    const file = join(files, "a.txt");
    const openAgain = async (): Promise<void> => {
      const rpcClient = new TmaxClient(sockPath);
      await rpcClient.connect();
      try { await rpcClient.openFile(file); } finally { rpcClient.close(); }
    };
    await openAgain();
    executeTlisp(editor, `(progn (switch-to-buffer "${file}") (cursor-move 1 0) (message "") nil)`);
    await press(editor, "d", "d");
    await openAgain(); // the client of tmax does this for `tmax a.txt` while a.txt is open
    executeTlisp(editor, `(progn (switch-to-buffer "${file}") (cursor-move 1 0) (message "") nil)`);
    await press(editor, "u");
    expect({ text: textOf(editor, file), status: ev(editor, "(undo-get-status)") }).toEqual({ text: A, status: "Undid: dd" });
  }, 60_000);

  test("U-4 THE REAL PATH: a buffer moved to another workspace by workspace-move-window, on a daemon WITH a frame, takes its history with it: a buffer made again under its name in the source has nothing to undo; and its copy inherits none in the target", async () => {
    const editor = (server as unknown as { editor: Editor }).editor;
    const file = join(files, "a.txt");
    /** One RPC on a client that opens no frame. */
    const rpc = async (method: string, params: Record<string, unknown>): Promise<Record<string, unknown>> => {
      const rpcClient = new TmaxClient(sockPath);
      await rpcClient.connect();
      try { return await rpcClient.sendRequest(method, params) as Record<string, unknown>; } finally { rpcClient.close(); }
    };
    const show = (name: string): void => { executeTlisp(editor, `(progn (switch-to-buffer "${name}") (message "") nil)`); };
    const made = await rpc("workspace-new", { name: "u452-moved-to" });
    expect(typeof made.id).toBe("string");
    const sourceName = ((await rpc("workspace-list", {})) as unknown as { name: string; active: boolean }[]).find((row) => row.active)!.name;
    executeTlisp(editor, `(progn (find-file "${file}") (switch-to-buffer "${file}") (cursor-move 1 0) (message "") nil)`);
    await press(editor, "d", "d"); // an edit of the buffer in the source workspace
    expect(textOf(editor, file)).toBe("a1\na3\n");
    // a history put aside for the target under the name of the buffer: what the copy there must not inherit
    (editor.getModel().session.undoRedo.aside as Map<string, Map<string, unknown>>).set(made.id as string, new Map([[file, {
      items: [{ description: "stale", buffer: TextBufferImpl.create("STALE\n"), before: TextBufferImpl.create("stale before\n") }], index: 0, initial: null,
    }]]));
    // the buffer leaves the source: its copy is another buffer in the target
    // #504 (the note of the lead of 2026-12-19): a move of a window is refused on a daemon which had no frame —
    // nothing of a workspace is written there. A frame is connected before the move, as for a move a person sees
    // in a window; it takes the editor as it is then (the buffer under the cursor), so the move asks it of nothing else.
    (server as unknown as { createFrame: (clientId?: string, clientType?: string) => string }).createFrame("client-452-u4-source", "tui");
    expect(await rpc("workspace-move-window", { target: "u452-moved-to" })).toMatchObject({ success: true, moved: file });
    // in the target: the copy has the text of the buffer that left, and nothing to undo (none of its history, none of the one put aside)
    expect(await rpc("workspace-switch", { name: "u452-moved-to" })).toMatchObject({ success: true, activeWorkspaceId: "u452-moved-to" });
    show(file);
    expect({ text: textOf(editor, file), items: ev(editor, "(undo-history-count)") }).toEqual({ text: "a1\na3\n", items: 0 });
    await press(editor, "u");
    expect({ text: textOf(editor, file), status: ev(editor, "(undo-get-status)") }).toEqual({ text: "a1\na3\n", status: "Already at oldest change" });
    // a different buffer under the same name in the target (its text is replaced outside the bookends), moved back into the source
    executeTlisp(editor, `(progn (switch-to-buffer "${file}") (buffer-delete-range 0 0 (- (buffer-line-count) 1) 100000) (buffer-insert-at-position 0 0 "different\n") nil)`);
    expect(textOf(editor, file)).toBe("different\n");
    // moved back: the frame is connected in the target, the workspace shown then
    // #504 (the note of the lead of 2026-12-19): a move of a window is refused on a daemon which had no frame —
    // nothing of a workspace is written there. A frame is connected before the move, as for a move a person sees
    // in a window; it takes the editor as it is then (the buffer under the cursor), so the move asks it of nothing else.
    (server as unknown as { createFrame: (clientId?: string, clientType?: string) => string }).createFrame("client-452-u4-target", "tui");
    expect(await rpc("workspace-move-window", { target: sourceName })).toMatchObject({ success: true, moved: file });
    expect(await rpc("workspace-switch", { name: sourceName })).toMatchObject({ success: true, activeWorkspaceId: sourceName }); // the move leaves the editor in the workspace the buffer left
    // in the source: the buffer under that name is the copy of a different buffer; nothing of the buffer that left can be undone in it
    show(file);
    expect({ text: textOf(editor, file), items: ev(editor, "(undo-history-count)") }).toEqual({ text: "different\n", items: 0 });
    await press(editor, "u");
    expect({ text: textOf(editor, file), status: ev(editor, "(undo-get-status)") }).toEqual({ text: "different\n", status: "Already at oldest change" });
  }, 120_000);

  test("U-4 THE REAL PATH: a buffer moved away by workspace-move-window, on a daemon WITH a frame, leaves no history under its name in the source: the name made again there (buffer-create, the file opened again) has nothing to undo", async () => {
    const editor = (server as unknown as { editor: Editor }).editor;
    const file = join(files, "a.txt");
    const rpc = async (method: string, params: Record<string, unknown>): Promise<Record<string, unknown>> => {
      const rpcClient = new TmaxClient(sockPath);
      await rpcClient.connect();
      try { return await rpcClient.sendRequest(method, params) as Record<string, unknown>; } finally { rpcClient.close(); }
    };
    await rpc("workspace-new", { name: "u452-left-1" });
    await rpc("workspace-new", { name: "u452-left-2" });
    /** The buffer moved away from the source, which then has no buffer under its name. */
    const movedAway = async (target: string): Promise<void> => {
      executeTlisp(editor, `(progn (find-file "${file}") (switch-to-buffer "${file}") (cursor-move 1 0) (message "") nil)`);
      await press(editor, "d", "d"); // an edit of the buffer in the source
      expect(textOf(editor, file)).toBe("a1\na3\n");
    // #504 (the note of the lead of 2026-12-19): a move of a window is refused on a daemon which had no frame —
    // nothing of a workspace is written there. A frame is connected before the move, as for a move a person sees
    // in a window; it takes the editor as it is then (the buffer under the cursor), so the move asks it of nothing else.
    (server as unknown as { createFrame: (clientId?: string, clientType?: string) => string }).createFrame("client-452-u4-away", "tui");
      expect(await rpc("workspace-move-window", { target })).toMatchObject({ success: true, moved: file });
      expect(ev(editor, `(member "${file}" (buffer-list))`)).toBe(null); // the source has no buffer under the name
    };
    await movedAway("u452-left-1");
    // the name made again by the primitive
    executeTlisp(editor, `(progn (buffer-create "${file}") (switch-to-buffer "${file}") (buffer-insert-at-position 0 0 "fresh\n") (cursor-move 0 0) nil)`);
    expect({ text: textOf(editor, file), items: ev(editor, "(undo-history-count)") }).toEqual({ text: "fresh\n", items: 0 });
    await press(editor, "u");
    expect({ text: textOf(editor, file), status: ev(editor, "(undo-get-status)") }).toEqual({ text: "fresh\n", status: "Already at oldest change" });
    executeTlisp(editor, `(progn (buffer-kill "${file}") nil)`);
    await movedAway("u452-left-2");
    // the name made again by a file attached again (the way of the open RPC and of openFile)
    editor.createBuffer(file, A, true);
    executeTlisp(editor, `(progn (switch-to-buffer "${file}") (message "") nil)`);
    expect({ text: textOf(editor, file), items: ev(editor, "(undo-history-count)") }).toEqual({ text: A, items: 0 });
    await press(editor, "u");
    expect({ text: textOf(editor, file), status: ev(editor, "(undo-get-status)") }).toEqual({ text: A, status: "Already at oldest change" });
  }, 120_000);
});
