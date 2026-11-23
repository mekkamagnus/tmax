import { describe, test, expect, beforeEach } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";
import type { Editor } from "../../src/editor/editor.ts";

/**
 * #340: printable keys route through the buffer-local keymap before
 * insertion — the #277 compose keymap contract ("extras bind normally").
 * Buffers WITHOUT a printable binding insert exactly as before.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function tl(editor: Editor, form: string): string {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const r = executeTlisp(editor, form) as any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const render = (v: any): string => {
    if (Array.isArray(v)) return `(${v.map(render).join(" ")})`;
    if (v && v.type === "list") return render(v.value);
    if (v && v.type === "string") return String(v.value);
    if (v && (v.type === "number" || v.type === "boolean")) return String(v.value);
    if (v && v.type === "nil") return "nil";
    return String(v);
  };
  return render(r);
}

describe("#340: printable keys through the buffer-local keymap", () => {
  let vault: string;
  beforeEach(() => {
    vault = mkdtempSync(join(tmpdir(), "p340-"));
  });

  test("a buffer-local binding on a printable key FIRES instead of inserting", async () => {
    const prevCwd = process.cwd();
    process.chdir(vault);
    try {
      const editor = await createStartedEditor("base");
      executeTlisp(editor, '(editor-set-mode "insert")');
      executeTlisp(editor, '(defvar p340-fired nil)');
      executeTlisp(editor, '(defun p340-probe () (setq p340-fired t))');
      executeTlisp(
        editor,
        '(editor/keymaps/buffer-set-keymap "test" (editor/keymaps/keymap-init "p340"))',
      );
      executeTlisp(
        editor,
        '(editor/keymaps/keymap-set-key (editor/keymaps/buffer-keymap "test") "x" "(p340-probe)")',
      );
      await editor.handleKey("x");
      expect(tl(editor, '(if p340-fired "fired" "no")')).toBe("fired");
      // The character was NOT inserted.
      expect(tl(editor, "(buffer-text)")).toBe("base");
    } finally {
      process.chdir(prevCwd);
      rmSync(vault, { recursive: true, force: true });
    }
  });

  test("buffers WITHOUT a printable binding insert exactly as before", async () => {
    const prevCwd = process.cwd();
    process.chdir(vault);
    let editor: Editor | undefined;
    try {
      editor = await createStartedEditor("ab");
      executeTlisp(editor, '(editor-set-mode "insert")');
      executeTlisp(editor, "(cursor-move 0 2)"); // type at the end
      await editor.handleKey("c");
      await editor.handleKey("é");
      expect(tl(editor, "(buffer-text)")).toBe("abcé");
    } finally {
      process.chdir(prevCwd);
      rmSync(vault, { recursive: true, force: true });
    }
  });
});

describe("#340 gate r1: tier isolation + quit propagation", () => {
  test("a MODE-tier (insert-keymap) printable binding does NOT fire — insertion wins", async () => {
    const vault2 = mkdtempSync(join(tmpdir(), "p340b-"));
    const prevCwd = process.cwd();
    process.chdir(vault2);
    let editor: Editor | undefined;
    try {
      editor = await createStartedEditor("ab");
      executeTlisp(editor, '(editor-set-mode "insert")');
      executeTlisp(editor, "(cursor-move 0 2)");
      // Bind "y" in the MODE tier (the leaked chain would reach it).
      executeTlisp(editor, '(defvar mode-tier-fired nil)');
      executeTlisp(editor, '(defun mode-tier-probe () (setq mode-tier-fired t))');
      executeTlisp(editor, '(editor/keymaps/keymap-set-key insert-keymap "y" "(mode-tier-probe)")');
      // ATTACH a buffer-local map FIRST: keymap-link-chain links its parent
      // to the mode tier, so a parent-WALKING lookup would find the probe —
      // without this, both lookups return nil and the pin locks nothing
      // (gate r2: empirically non-discriminating before this line).
      executeTlisp(editor, '(editor/keymaps/buffer-set-keymap "test" (editor/keymaps/keymap-init "iso"))');
      // FORCE the chain link: current-keymap links the buffer map's parent
      // to the minor+mode tiers — the leak state the walking lookup hits.
      executeTlisp(editor, "(editor/keymaps/current-keymap)");
      await editor.handleKey("y");
      expect(tl(editor, '(if mode-tier-fired "fired" "no")')).toBe("no");
      expect(tl(editor, "(buffer-text)")).toBe("aby");
    } finally {
      // Unbind in FINALLY: a failed assertion must not leak the global
      // "y" binding into other insert-mode tests in this process.
      if (editor) {
        try { executeTlisp(editor, '(editor/keymaps/keymap-set-key insert-keymap "y" nil)'); } catch { /* editor may be torn down */ }
      }
      process.chdir(prevCwd);
      rmSync(vault2, { recursive: true, force: true });
    }
  });

  test("a local binding that QUITS propagates EDITOR_QUIT_SIGNAL (not status-swallowed)", async () => {
    const vault3 = mkdtempSync(join(tmpdir(), "p340c-"));
    const prevCwd = process.cwd();
    process.chdir(vault3);
    try {
      const editor = await createStartedEditor("base");
      executeTlisp(editor, '(editor-set-mode "insert")');
      executeTlisp(
        editor,
        '(editor/keymaps/buffer-set-keymap "test" (editor/keymaps/keymap-init "q"))',
      );
      executeTlisp(
        editor,
        '(editor/keymaps/keymap-set-key (editor/keymaps/buffer-keymap "test") "Q" "(editor-quit)")',
      );
      let quitSignaled = false;
      try {
        await editor.handleKey("Q");
      } catch (error) {
        quitSignaled = error instanceof Error && error.message.includes("EDITOR_QUIT_SIGNAL");
      }
      expect(quitSignaled).toBe(true);
    } finally {
      process.chdir(prevCwd);
      rmSync(vault3, { recursive: true, force: true });
    }
  });
});
