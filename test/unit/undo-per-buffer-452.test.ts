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
import { createUndoRedoDomainState, createUndoRedoOps } from "../../src/editor/api/undo-redo-ops.ts";
import { Either } from "../../src/utils/task-either.ts";
import { TextBufferImpl } from "../../src/core/buffer.ts";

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
  test("U-1 what was made of the buffer before the edit stays when the edit is undone: a letter typed in the insert mode (an edit that records nothing), then dd, then u gives the line back and keeps the letter", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      executeTlisp(ed, "(progn (cursor-move 0 0) nil)");
      await press(ed, "x");
      await press(ed, "i", "z", "Escape"); // typed in the insert mode: recorded nowhere (Open 1)
      expect([textOf(ed, "a.txt"), ev(ed, "(undo-history-count)")]).toEqual(["z1\na2\na3\n", 1]);
      await press(ed, "j", "d", "d");
      expect(textOf(ed, "a.txt")).toBe("z1\na3\n");
      await press(ed, "u");
      expect({ text: textOf(ed, "a.txt"), status: ev(ed, "(undo-get-status)") }).toEqual({ text: "z1\na2\na3\n", status: "Undid: dd" });
      // and on a new branch: everything undone, a letter typed, a recorded edit, u
      await press(ed, "u");
      expect(textOf(ed, "a.txt")).toBe(A);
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
      ["o", ["o", "Escape"], "Undid: o"], // a line opened below and nothing typed: what is typed in the insert mode is not recorded (Open, 1)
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

  test("U-4 the splash put back into an emptied *scratch* is the same buffer: what emptied it can be undone", async () => {
    const f = await open();
    try {
      const ed = f.editor;
      // *scratch* is emptied outside the bookends first (it holds the splash), then a recorded edit puts text in it
      executeTlisp(ed, '(progn (if (member "*scratch*" (buffer-list)) nil (buffer-create "*scratch*")) (switch-to-buffer "*scratch*") (buffer-set-read-only nil "*scratch*") (let ((lines (buffer-line-count))) (when (> lines 1) (let ((last-line (- lines 1))) (buffer-delete-range 0 0 last-line 100000)))) nil)');
      expect(textOf(ed, "*scratch*")).toBe(""); // the buffer is empty before its first recorded edit
      executeTlisp(ed, '(progn (cursor-move 0 0) (undo-begin) (buffer-insert "kept text") (undo-commit "typed") nil)');
      // the buffer is emptied by a recorded edit
      executeTlisp(ed, '(progn (undo-begin) (buffer-delete-range 0 0 0 10) (undo-commit "erased") (message "") nil)');
      expect(textOf(ed, "*scratch*")).toBe("");
      ed.showSplashIfEmpty(); // the daemon calls it after its init: the splash goes back into the empty buffer
      expect({ text: textOf(ed, "*scratch*").slice(0, 20), items: ev(ed, "(undo-history-count)"), readonly: ev(ed, '(buffer-read-only-p "*scratch*")') }).toEqual({ text: TextBufferImpl.SPLASH_TEXT.slice(0, 20), items: 2, readonly: true });
      executeTlisp(ed, '(progn (buffer-set-read-only nil "*scratch*") nil)');
      await press(ed, "u");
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

  test("U-4 a tab opened under the name *scratch* is another buffer too: only the splash keeps the history of that name", async () => {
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
});

/** The real path (the order: "A test drives the REAL path: keys through a real client: `d`, `d`, then `u`, in a
 *  buffer that is not the first buffer edited"). */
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
});
