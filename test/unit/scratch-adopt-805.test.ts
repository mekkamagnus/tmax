import { describe, expect, test } from "bun:test";
import { createEditorFixture, bufferText } from "../helpers/editor-fixture.ts";

// #805: the initial message replaces the splash. An empty current *scratch* is
// adopted at start: the message (two comment lines, editable text) goes in and
// the buffer sits in the lisp-interaction mode. No key clears it, and it is
// never read-only. The BUG-65 guard stays: a restored name-only buffer that
// owns the current window is not displaced.

const MESSAGE =
  ";; This buffer is for text that is not saved, and for T-Lisp evaluation.\n" +
  ";; To create a file, visit it with :e FILE and enter text in its buffer.\n";

describe("#805 the initial message of *scratch* (the splash is gone)", () => {
  test("a fresh start seeds the message and the interaction mode; the buffer is editable", async () => {
    const f = await createEditorFixture();
    try {
      // start() created *scratch* (empty) and adopted it: the message, the mode, no read-only
      expect(bufferText(f.editor)).toBe(MESSAGE);
      expect(f.executeTlisp("(major-mode-get)").value).toBe("lisp-interaction");
      expect(f.executeTlisp('(buffer-read-only-p "*scratch*")').value).toBeFalsy();
      // a key does NOT clear the message: it is editable text, and the cursor stands on the empty line
      // under it (Q-6): a character typed at once lands there
      expect(f.executeTlisp('(concat (number-to-string (cursor-line)) "," (number-to-string (cursor-column)))').value).toBe("2,0");
      f.executeTlisp('(insert-char "X")');
      expect(bufferText(f.editor)).toBe(MESSAGE + "X");
    } finally {
      f.dispose();
    }
  });

  test("the cursor under the message is the cursor of *scratch* alone: a buffer made after the adoption starts at its first line and column (round 3, F-14)", async () => {
    const f = await createEditorFixture();
    try {
      // the premise: *scratch* stands under its message
      expect(f.executeTlisp('(concat (number-to-string (cursor-line)) "," (number-to-string (cursor-column)))').value).toBe("2,0");
      // a buffer made while that cursor is the editor's: the class of F-14. Before the fix the new buffer inherited line 2.
      f.editor.createBuffer("made-805", "one\ntwo\nthree");
      expect([f.executeTlisp("(buffer-current)").value, f.executeTlisp('(concat (number-to-string (cursor-line)) "," (number-to-string (cursor-column)))').value]).toEqual(["made-805", "0,0"]);
      // and the first key acts on the first line
      await f.editor.handleKey("x");
      expect(bufferText(f.editor)).toBe("ne\ntwo\nthree");
    } finally { f.dispose(); }
  });

  test("does not clobber a current window holding a restored name-only buffer", async () => {
    const f = await createEditorFixture();
    try {
      // *scratch* is current with its message; a restored buffer takes the window
      f.editor.createBuffer("durable.ts", "restored");
      f.editor.adoptScratchIfEmpty();
      // The restored buffer stays current (the guard returns early); the adoption
      // did not displace it.
      expect(bufferText(f.editor)).toBe("restored");
      const win = f.editor.getState().windows?.[f.editor.getState().currentWindowIndex ?? 0];
      expect(win?.bufferName).toBe("durable.ts");
    } finally {
      f.dispose();
    }
  });

  test("the splash machinery is gone from the source", async () => {
    const buffers = await Bun.file("src/tlisp/core/commands/buffers.tlisp").text();
    const normal = await Bun.file("src/editor/handlers/normal-handler.ts").text();
    const insert = await Bun.file("src/editor/handlers/insert-handler.ts").text();
    const buffer = await Bun.file("src/core/buffer.ts").text();
    const client = await Bun.file("src/client/tui-client.ts").text();
    expect(buffers).not.toContain("clear-splash-if-present");
    expect(normal).not.toContain("clear-splash-if-present");
    expect(insert).not.toContain("clear-splash-if-present");
    expect(buffer).not.toContain("SPLASH_TEXT");
    expect(client).not.toContain('startsWith("  tmax")');
    // and nothing clears *scratch* wholesale on a key any more
    expect(normal).not.toContain("buffer-delete-range");
    expect(insert).not.toContain("buffer-delete-range");
  });
});
