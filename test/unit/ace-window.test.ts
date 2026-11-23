import { describe, test, expect } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStartedEditor, createEditorFixture, executeTlisp } from "../helpers/editor-fixture.ts";
import { MockTerminal } from "../mocks/terminal.ts";
import type { Editor } from "../../src/editor/editor.ts";
import { renderBufferLines } from "../../src/frontend/render/buffer-lines.ts";
import { TextBufferImpl } from "../../src/core/buffer.ts";
import type { EditorState } from "../../src/core/contracts/editor.ts";
import type { Window } from "../../src/core/contracts/editor.ts";

/**
 * #272: the ace-window picker — frozen label assignment, the state
 * machine (consume / cancel-not-consumed / redispatch), retirement on
 * window-close, single-window no-op, and the embedded render (labels in
 * window rects, focused highlighted).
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

describe("#272: ace-window picker", () => {
  let vault: string;
  const setup = async (): Promise<Editor> => {
    const editor = await createStartedEditor("hello world");
    executeTlisp(editor, "(split-window-below)");
    executeTlisp(editor, "(split-window-below)");
    return editor;
  };

  test("entry assigns 26-key labels in window-list order; current window labeled", async () => {
    vault = mkdtempSync(join(tmpdir(), "ace-"));
    const prevCwd = process.cwd();
    process.chdir(vault);
    try {
      const editor = await setup();
      expect(tl(editor, "(ace-enter)")).toBe("true");
      expect(tl(editor, "(ace-pending-p)")).toBe("true");
      const labels = tl(editor, "(ace-assign-labels)");
      // Three windows → a s d in window-list order; each entry (label id buffer).
      expect(labels.startsWith("((a ")).toBe(true);
      expect(labels).toMatch(/\(a [^ )]+ test\)/);
      expect(labels).toMatch(/\(s /);
      expect(labels).toMatch(/\(d /);
      // The CURRENT window is among the labeled (its label jumps-to-self).
      executeTlisp(editor, "(ace-dispatch-key \"a\")");
      executeTlisp(editor, "(ace-enter)");
      executeTlisp(editor, "(ace-cancel)");
    } finally {
      process.chdir(prevCwd);
      rmSync(vault, { recursive: true, force: true });
    }
  });

  test("single window: immediate no-op, no picker", async () => {
    const editor = await createStartedEditor("hello world");
    expect(tl(editor, "(ace-enter)")).toBe("nil");
    expect(tl(editor, "(ace-pending-p)")).toBe("nil");
  });

  test("valid label focuses its window and consumes; Escape consumes; other key cancels NOT consumed", async () => {
    vault = mkdtempSync(join(tmpdir(), "ace-"));
    const prevCwd = process.cwd();
    process.chdir(vault);
    try {
      const editor = await setup();
      executeTlisp(editor, "(ace-enter)");
      const before = tl(editor, "(window-current)");
      // "s" (the second window) → consumed (t), focus moves.
      expect(tl(editor, "(ace-dispatch-key \"s\")")).toBe("true");
      expect(tl(editor, "(ace-pending-p)")).toBe("nil");
      expect(tl(editor, "(window-current)")).not.toBe(before);

      // The label for the CURRENT window → consumed, "already there".
      executeTlisp(editor, "(ace-enter)");
      const current = tl(editor, "(window-current)");
      const currentLabel = ["a", "s", "d"][Number(current)] ?? "a";
      expect(tl(editor, `(ace-dispatch-key "${currentLabel}")`)).toBe("true");

      // Escape → consumed, cancel.
      executeTlisp(editor, "(ace-enter)");
      expect(tl(editor, "(ace-dispatch-key \"Escape\")")).toBe("true");
      expect(tl(editor, "(ace-pending-p)")).toBe("nil");

      // An UNLABELED key → nil (NOT consumed): the picker cancelled, the
      // handler falls through so the key redispatches normally.
      executeTlisp(editor, "(ace-enter)");
      expect(tl(editor, "(ace-dispatch-key \"Z\")")).toBe("nil");
      expect(tl(editor, "(ace-pending-p)")).toBe("nil");
    } finally {
      process.chdir(prevCwd);
      rmSync(vault, { recursive: true, force: true });
    }
  });

  test("overflow: the assignment caps at the 26-key alphabet", async () => {
    const editor = await createStartedEditor("hello world");
    executeTlisp(editor, "(split-window-below)");
    executeTlisp(editor, "(split-window-right)");
    // The alphabet is exactly 26 UNIQUE keys in assignment order (home,
    // top, bottom rows) — the cap the >26 case reduces to.
    const alphabet = tl(editor, "(ace-alphabet-length)").trim();
    expect(alphabet).toBe("26");
    // With 3 windows the assignment is exactly 3 (no padding to 26).
    expect(tl(editor, "(length (ace-assign-labels))")).toBe("3");
    // A fresh entry is active and cancellable.
    expect(tl(editor, "(ace-enter)")).toBe("true");
    executeTlisp(editor, "(ace-cancel)");
  });

  test("window closed mid-picker: its label is RETIRED (window gone), no reassignment", async () => {
    vault = mkdtempSync(join(tmpdir(), "ace-"));
    const prevCwd = process.cwd();
    process.chdir(vault);
    try {
      const editor = await setup();
      executeTlisp(editor, "(ace-enter)");
      const before = tl(editor, "(ace-assign-labels)");
      // Close the THIRD window (label d) while the picker is active.
      // Close the third window: focus it by cycling, then delete it.
      executeTlisp(editor, "(window-next)");
      executeTlisp(editor, "(window-next)");
      executeTlisp(editor, "(delete-window)");
      // Pressing the retired label: consumed, status "window gone".
      expect(tl(editor, "(ace-dispatch-key \"d\")")).toBe("true");
      expect(tl(editor, "(ace-pending-p)")).toBe("nil");
      // A fresh entry reassigns from the CURRENT window list (the frozen
      // map died with its invocation): the remaining windows get a s.
      executeTlisp(editor, "(ace-enter)");
      const after = tl(editor, "(ace-assign-labels)");
      expect(before).not.toBe(after);
      expect(after).toMatch(/\(a /);
      expect(after).toMatch(/\(s /);
      executeTlisp(editor, "(ace-cancel)");
    } finally {
      process.chdir(prevCwd);
      rmSync(vault, { recursive: true, force: true });
    }
  });
});

describe("#272: embedded render (labels in window rects)", () => {
  const makeState = (labels: { label: string; windowId: string }[], focused: number): EditorState => {
    const buf = TextBufferImpl.create("alpha\nbeta\ngamma");
    const windows: Window[] = ["window-0", "window-1"].map((id) => ({
      id,
      buffer: buf,
      bufferName: `buf-${id}`,
      cursorLine: 0,
      cursorColumn: 0,
      viewportTop: 0,
      viewportLeft: 0,
      splitType: "horizontal",
      height: 12,
      width: 80,
    }));
    return {
      currentBuffer: buf,
      cursorPosition: { line: 0, column: 0 },
      mode: "normal",
      statusMessage: "",
      viewportTop: 0,
      viewportLeft: 0,
      windows,
      currentWindowIndex: focused,
      windowLabels: { labels, active: true },
      commandLine: "",
      mxCommand: "",
      currentFilename: "test.txt",
      config: { theme: "dark", tabSize: 2, autoSave: false, keyBindings: {}, maxUndoLevels: 100, showLineNumbers: true, relativeLineNumbers: false, wordWrap: false },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any;
  };

  test("each label renders at its window's top-left; focused label highlighted", () => {
    const state = makeState(
      [
        { label: "a", windowId: "window-0" },
        { label: "s", windowId: "window-1" },
      ],
      1,
    );
    const screen = renderBufferLines(state, 80, 24);
    // Top window's first row starts with the "a" label.
    expect(screen[0]!.startsWith("a")).toBe(true);
    // The bottom window's first row starts with the INVERSE "s" (SGR 7).
    expect(screen[12]!.includes("\u001b[7ms")).toBe(true);
  });

  test("inactive picker renders no labels", () => {
    const state = makeState([{ label: "a", windowId: "window-0" }], 0);
    state.windowLabels = { labels: state.windowLabels!.labels, active: false };
    const screen = renderBufferLines(state, 80, 24);
    expect(screen[0]!.startsWith("a")).toBe(false);
  });

  test("a label whose window is gone does not render (retired = removed)", () => {
    const state = makeState([{ label: "a", windowId: "window-gone" }], 0);
    const screen = renderBufferLines(state, 80, 24);
    expect(screen[0]!.startsWith("a")).toBe(false);
  });
});

describe("#272 gate r1: integration + truncation + determinism", () => {
  test("handleKey path: C-w a arms the picker; a LABEL keypress jumps; ESCAPE cancels (regression)", async () => {
    const editor = await createStartedEditor("hello world");
    executeTlisp(editor, "(split-window-below)");
    const before = tl(editor, "(window-current)");
    await editor.handleKey("C-w");
    await editor.handleKey("a");
    expect(tl(editor, "(ace-pending-p)")).toBe("true");
    await editor.handleKey("s"); // the second window's label
    expect(tl(editor, "(ace-pending-p)")).toBe("nil");
    expect(tl(editor, "(window-current)")).not.toBe(before);
    // THE regression: Escape through the LIVE path cancels the picker.
    await editor.handleKey("C-w");
    await editor.handleKey("a");
    expect(tl(editor, "(ace-pending-p)")).toBe("true");
    await editor.handleKey("Escape");
    expect(tl(editor, "(ace-pending-p)")).toBe("nil");
    expect(tl(editor, "(editor-status)")).toBe("");
  });

  test("handleKey path: an unlabeled key cancels WITHOUT consuming (redispatch)", async () => {
    const editor = await createStartedEditor("hello world");
    executeTlisp(editor, "(split-window-below)");
    await editor.handleKey("C-w");
    await editor.handleKey("a");
    // "G" is not a label (labels are lowercase) and not a bound normal key
    // that mutates — it cancels the picker and dispatches normally.
    await editor.handleKey("G");
    expect(tl(editor, "(ace-pending-p)")).toBe("nil");
  });

  test("status strings: only-one-window / already-there / window gone are set", async () => {
    const editor = await createStartedEditor("hello world");
    executeTlisp(editor, "(ace-enter)");
    expect(tl(editor, "(editor-status)")).toBe("only one window");
    executeTlisp(editor, "(split-window-below)");
    executeTlisp(editor, "(ace-enter)");
    const current = Number(tl(editor, "(window-current)"));
    const currentLabel = ["a", "s"][current] ?? "a";
    executeTlisp(editor, `(ace-dispatch-key "${currentLabel}")`);
    expect(tl(editor, "(editor-status)")).toBe("already there");
    // window gone: close the OTHER window, re-enter, press its retired label.
    executeTlisp(editor, "(ace-enter)");
    const other = current === 0 ? 1 : 0;
    const otherLabel = ["a", "s"][other]!;
    executeTlisp(editor, "(window-next)");
    executeTlisp(editor, "(delete-window)");
    executeTlisp(editor, `(ace-dispatch-key "${otherLabel}")`);
    expect(tl(editor, "(editor-status)")).toBe("window gone");
  });

  test("alphabet determinism: full 26-key order (home, top, bottom) + uniqueness", () => {
    // Static expectation of the exported alphabet via a scratch eval on a
    // started editor (the module is loaded by core bindings).
    return createStartedEditor("x").then((editor) => {
      const keys = tl(editor, "(ace-alphabet-keys)");
      expect(keys).toBe(
        "(a s d f g h j k l q w e r t y u i o p z x c v b n m)",
      );
      const individual = keys.slice(1, -1).split(" ");
      expect(new Set(individual).size).toBe(26);
    });
  });

  test("overflow at 27: model-injected windows cap at 26 labels + named status", async () => {
    const editor = await createStartedEditor("hello world");
    // Fabricate 27 windows in the MODEL (real splits are capped by the
    // min-size rules — the gate's suggested injection technique).
    const buf = (editor.getModel().currentBuffer)!;
    const windows = Array.from({ length: 27 }, (_, i) => ({
      id: `window-${i}`,
      buffer: buf,
      bufferName: `buf-${i}`,
      cursorLine: 0,
      cursorColumn: 0,
      viewportTop: 0,
      viewportLeft: 0,
      splitType: "horizontal",
      height: 12,
      width: 80,
    }));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (editor as any).applyUpdate({ type: "SetWindows", windows });
    expect(tl(editor, "(window-count)")).toBe("27");
    expect(tl(editor, "(ace-enter)")).toBe("true");
    expect(tl(editor, "(length (ace-assign-labels))")).toBe("26");
    expect(tl(editor, "(editor-status)")).toBe("1 windows unlabeled — Esc to cancel");
    executeTlisp(editor, "(ace-cancel)");
    // Cleanup: back to one window so dispose is clean.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (editor as any).applyUpdate({ type: "SetWindows", windows: [windows[0]!] });
  });
});

describe("#272 gate r1: TUI fallback truncation", () => {
  test("fitting prefix + '… +N more'; the '…'-only boundary", async () => {
    const { truncateStatusPairs } = await import("../../src/client/tui-client.ts");
    const pairs = "a:alpha b:beta c:gamma d:delta";
    // Fits entirely.
    expect(truncateStatusPairs(pairs, 80)).toBe(pairs);
    expect(truncateStatusPairs(pairs, 30)).toBe(pairs);
    // Two pairs fit + "… +2 more" (N counts dropped PAIRS).
    const twoAndMore = truncateStatusPairs(pairs, 24);
    expect(twoAndMore).toBe("a:alpha b:beta … +2 more");
    // One pair + more.
    expect(truncateStatusPairs(pairs, 18)).toBe("a:alpha … +3 more");
    // Even "a:alpha … +3 more" cannot fit → only "…".
    expect(truncateStatusPairs(pairs, 16)).toBe("…");
    expect(truncateStatusPairs(pairs, 1)).toBe("…");
  });
});

describe("#272 gate r2: C-g, redispatch-proof, precedence", () => {
  test("C-g cancels the picker (live path AND direct dispatch)", async () => {
    const editor = await createStartedEditor("hello world");
    executeTlisp(editor, "(split-window-below)");
    await editor.handleKey("C-w");
    await editor.handleKey("a");
    expect(tl(editor, "(ace-pending-p)")).toBe("true");
    await editor.handleKey("C-g");
    expect(tl(editor, "(ace-pending-p)")).toBe("nil");
    // Direct dispatch agrees.
    executeTlisp(editor, "(ace-enter)");
    expect(tl(editor, '(if (ace-dispatch-key "C-g") "consumed" "not")')).toBe("consumed");
    expect(tl(editor, "(if (ace-pending-p) \"active\" \"inactive\")")).toBe("inactive");
  });

  test("redispatch is REAL: an unlabeled movement key both cancels AND moves the cursor", async () => {
    const editor = await createStartedEditor("hello world");
    executeTlisp(editor, "(split-window-below)");
    executeTlisp(editor, "(cursor-move 0 0)");
    await editor.handleKey("C-w");
    await editor.handleKey("a");
    // "l" is not a label in a 2-window layout (labels a/s) — after cancel
    // it must STILL act: cursor right (never swallowed).
    await editor.handleKey("l");
    expect(tl(editor, "(if (ace-pending-p) \"active\" \"inactive\")")).toBe("inactive");
    expect(tl(editor, "(cursor-column)")).toBe("1");
  });

  test("precedence pin: while armed, the picker overrides a BUFFER-LOCAL C-g binding (#206 chain)", async () => {
    const editor = await createStartedEditor("hello world");
    executeTlisp(editor, "(split-window-below)");
    // A buffer-local C-g that would run if the generic path won.
    executeTlisp(editor, "(defun ace-cg-probe () (setq ace-cg-fired t))");
    executeTlisp(editor, "(defvar ace-cg-fired nil)");
    executeTlisp(
      editor,
      '(editor/keymaps/buffer-set-keymap "test" (editor/keymaps/keymap-init "probe"))',
    );
    executeTlisp(
      editor,
      '(editor/keymaps/keymap-set-key (editor/keymaps/buffer-keymap "test") "C-g" "(ace-cg-probe)")',
    );
    await editor.handleKey("C-w");
    await editor.handleKey("a");
    await editor.handleKey("C-g");
    // The picker consumed C-g as cancel: the probe did NOT fire.
    expect(tl(editor, "(if (ace-pending-p) \"active\" \"inactive\")")).toBe("inactive");
    expect(tl(editor, '(if ace-cg-fired "fired" "not-fired")')).toBe("not-fired");
  });
});
