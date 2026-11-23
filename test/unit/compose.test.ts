import { describe, test, expect } from "bun:test";
import { createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";
import type { Editor } from "../../src/editor/editor.ts";

/**
 * #277: the compose-then-commit PRIMITIVE, exercised by a MINIMAL second
 * caller (capture is the first; #268's inline draft is the consumer).
 * Pins the normative contract: hashmap API, callback ordering,
 * commit-as-abort, abort swallow, reserved-key refusal, nested refusal,
 * history ring semantics, and the #285 restore (parameterized).
 */

/** Stringify a T-Lisp eval result for assertions. */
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

/**
 * Open a compose with the given callbacks. The callbacks log into the
 * global `cc-log` so tests can assert ordering and payloads.
 */
function openCompose(
  editor: Editor,
  opts: {
    onCommit?: string; // lambda body receiving `text`; defaults to nil-return
    onAbort?: string; // lambda body receiving no args
    skeleton?: string;
    keymap?: string; // T-Lisp expression evaluating to an alist
    history?: string; // T-Lisp expression (default: a fresh symbol)
  },
): void {
  executeTlisp(editor, "(defvar cc-log (list))");
  const commit = opts.onCommit ?? "nil";
  const abort = opts.onAbort ?? "nil";
  const skeleton = opts.skeleton ?? "";
  const keymap = opts.keymap ?? "(list)";
  const history = opts.history ?? "(quote cc-test-ring)";
  executeTlisp(
    editor,
    `(compose-open (hashmap "prompt" "*CC*" "skeleton" "${skeleton}" ` +
      `"on-commit" (lambda (text) ${commit}) "on-abort" (lambda () ${abort}) ` +
      `"keymap" ${keymap} "history" ${history}))`,
  );
}

/** Full open→type→commit cycle returning the ring after. */
function commitCycle(editor: Editor, text: string): void {
  openCompose(editor, {});
  executeTlisp(editor, `(buffer-insert "${text}")`);
  executeTlisp(editor, "(compose-commit)");
}

describe("#277: compose primitive (second caller)", () => {
  test("open: splits bottom 50/50, inserts skeleton, insert mode, active", async () => {
    const editor = await createStartedEditor("hello world");
    openCompose(editor, { skeleton: "seed line" });
    expect(tl(editor, "(buffer-current)")).toBe("*CC*");
    expect(tl(editor, "(editor-mode)")).toBe("insert");
    expect(tl(editor, "(length (window-list))")).toBe("2");
    expect(tl(editor, "(buffer-text)")).toBe("seed line");
    expect(tl(editor, "(compose-active)")).toBe("true");
    executeTlisp(editor, "(compose-abort)");
    expect(tl(editor, "(compose-active)")).toBe("nil");
  });

  test("commit ordering: on-commit sees the FULL text BEFORE restore; restore after", async () => {
    const editor = await createStartedEditor("hello world");
    openCompose(editor, {
      skeleton: "SK-",
      onCommit: `(setq cc-log (cons (concat (buffer-current) "|" text) cc-log))`,
    });
    executeTlisp(editor, '(buffer-insert "typed")');
    executeTlisp(editor, "(compose-commit)");
    // Callback ran while the compose buffer was still current, with the
    // FULL text (skeleton included — stripping is the caller's concern).
    expect(tl(editor, "(nth 0 cc-log)")).toBe("*CC*|SK-typed");
    // Restore ran after: origin buffer, point, mode, single window.
    expect(tl(editor, "(buffer-current)")).toBe("test");
    expect(tl(editor, "(editor-mode)")).toBe("normal");
    expect(tl(editor, "(length (window-list))")).toBe("1");
  });

  test("commit-as-abort: returning \"compose-abort\" restores but inserts NO history", async () => {
    const editor = await createStartedEditor("hello world");
    openCompose(editor, { onCommit: `"compose-abort"` });
    executeTlisp(editor, '(buffer-insert "draft")');
    expect(() => executeTlisp(editor, "(compose-commit)")).not.toThrow();
    expect(tl(editor, "(buffer-current)")).toBe("test");
    expect(tl(editor, "(compose-ring-get (quote cc-test-ring))")).toBe("nil");
  });

  test("commit callback error: restore STILL runs, then the error re-raises", async () => {
    const editor = await createStartedEditor("hello world");
    openCompose(editor, { onCommit: `(error "boom")` });
    executeTlisp(editor, '(buffer-insert "draft")');
    let msg = "";
    try {
      executeTlisp(editor, "(compose-commit)");
    } catch (e) {
      msg = String(e);
    }
    // The ORIGINAL callback error re-raises verbatim (no replacement).
    expect(msg).toContain("boom");
    // Restore was NOT skipped by the error.
    expect(tl(editor, "(buffer-current)")).toBe("test");
    expect(tl(editor, "(length (window-list))")).toBe("1");
    expect(tl(editor, "(compose-active)")).toBe("nil");
  });

  test("abort: on-abort runs AFTER restore; its error is swallowed", async () => {
    const editor = await createStartedEditor("hello world");
    openCompose(editor, {
      onAbort: `(setq cc-log (cons (buffer-current) cc-log)) (error "late failure")`,
    });
    // The swallowed error must not escape compose-abort…
    expect(() => executeTlisp(editor, "(compose-abort)")).not.toThrow();
    // …and on-abort observed the RESTORED context, not the popup.
    expect(tl(editor, "(nth 0 cc-log)")).toBe("test");
    expect(tl(editor, "(compose-active)")).toBe("nil");
  });

  test("nested open is REFUSED (not queued)", async () => {
    const editor = await createStartedEditor("hello world");
    openCompose(editor, {});
    expect(() => executeTlisp(editor, `(compose-open (hashmap "prompt" "*CC2*"))`)).toThrow(
      /already active/,
    );
    // The refused open did not clobber the live session.
    expect(tl(editor, "(buffer-current)")).toBe("*CC*");
    executeTlisp(editor, "(compose-abort)");
  });

  test("reserved keys in the caller keymap are refused at open, listing the key", async () => {
    const editor = await createStartedEditor("hello world");
    expect(() =>
      openCompose(editor, { keymap: `(list (list "C-c C-c" "(message \"no\"))")` }),
    ).toThrow(/C-c C-c/);
    expect(tl(editor, "(compose-active)")).toBe("nil");
    expect(() =>
      openCompose(editor, { keymap: `(list (list "M-p" "(message \"no\"))")` }),
    ).toThrow(/M-p/);
  });

  test("non-reserved keymap extras bind during the session and unbind at close", async () => {
    const editor = await createStartedEditor("hello world");
    // A string-literal-free command body: the T-Lisp reader strips
    // backslash escapes, so payloads crossing TS→T-Lisp avoid quotes.
    executeTlisp(editor, "(defun cc-extra () (setq cc-log (cons (buffer-current) cc-log)))");
    openCompose(editor, {
      keymap: `(list (list "C-c C-t" "(cc-extra)"))`,
    });
    // Bound while the compose is open…
    const binding = tl(editor, `(editor/keymaps/keymap-ref (editor/keymaps/buffer-keymap "*CC*") "C-c C-t")`);
    expect(binding).toContain("cc-extra");
    executeTlisp(editor, "(compose-abort)");
    // …and gone at close: the compose buffer no longer exists and its
    // keymap registry entry is cleared — a SECOND compose on the same
    // buffer name starts clean (no leaked extras).
    expect(tl(editor, "(editor/keymaps/buffer-keymap \"*CC*\")")).toBe("nil");
    expect(tl(editor, "(buffer-list)").includes("*CC*")).toBe(false);
    openCompose(editor, {});
    expect(
      tl(editor, `(editor/keymaps/keymap-ref (editor/keymaps/buffer-keymap "*CC*") "C-c C-t")`),
    ).toBe("nil");
    executeTlisp(editor, "(compose-abort)");
  });

  test("history: FULL text on success; M-p/M-n navigation; M-n past newest restores pre-recall", async () => {
    const editor = await createStartedEditor("hello world");
    commitCycle(editor, "first entry");
    commitCycle(editor, "second entry");
    expect(tl(editor, "(compose-ring-get (quote cc-test-ring))")).toBe(
      "(second entry first entry)",
    );
    openCompose(editor, { skeleton: "SK-" });
    executeTlisp(editor, '(buffer-insert "draft3")');
    executeTlisp(editor, "(compose-recall-prev)");
    expect(tl(editor, "(buffer-text)")).toBe("second entry");
    // Recall replaces the ENTIRE text and parks the cursor at its END.
    expect(tl(editor, "(cursor-line)")).toBe("0");
    expect(tl(editor, "(cursor-column)")).toBe(String("second entry".length));
    executeTlisp(editor, "(compose-recall-prev)");
    expect(tl(editor, "(buffer-text)")).toBe("first entry");
    // M-p at the OLDEST stays put.
    executeTlisp(editor, "(compose-recall-prev)");
    expect(tl(editor, "(buffer-text)")).toBe("first entry");
    // M-n walks back toward newest…
    executeTlisp(editor, "(compose-recall-next)");
    expect(tl(editor, "(buffer-text)")).toBe("second entry");
    // …and past the newest restores the PRE-RECALL text (skeleton + draft).
    executeTlisp(editor, "(compose-recall-next)");
    expect(tl(editor, "(buffer-text)")).toBe("SK-draft3");
    executeTlisp(editor, "(compose-abort)");
  });

  test("history: consecutive duplicate commits collapse; aborted drafts never enter", async () => {
    const editor = await createStartedEditor("hello world");
    commitCycle(editor, "same words");
    commitCycle(editor, "same words");
    commitCycle(editor, "same words");
    expect(tl(editor, "(compose-ring-get (quote cc-test-ring))")).toBe("(same words)");
    // An aborted draft leaves no trace.
    openCompose(editor, {});
    executeTlisp(editor, '(buffer-insert "never committed")');
    executeTlisp(editor, "(compose-abort)");
    expect(tl(editor, "(compose-ring-get (quote cc-test-ring))")).toBe("(same words)");
  });

  test("history: the ring is per-symbol and capped at 100 (oldest dropped)", async () => {
    const editor = await createStartedEditor("hello world");
    executeTlisp(
      editor,
      "(let ((i 0)) (while (< i 105) (compose-ring-add (quote cap-ring) (concat \"e\" i)) (setq i (+ i 1))))",
    );
    expect(tl(editor, "(length (compose-ring-get (quote cap-ring)))")).toBe("100");
    // Newest survived at the head; the five OLDEST were dropped.
    expect(tl(editor, "(nth 0 (compose-ring-get (quote cap-ring)))")).toBe("e104");
    expect(tl(editor, "(nth 99 (compose-ring-get (quote cap-ring)))")).toBe("e5");
    // Per-symbol isolation: the other ring is untouched.
    expect(tl(editor, "(compose-ring-get (quote cc-test-ring))")).toBe("nil");
  });

  test("origin killed mid-compose: restore lands on *scratch*, no error", async () => {
    const editor = await createStartedEditor("hello world");
    openCompose(editor, {});
    executeTlisp(editor, '(buffer-insert "orphan draft")');
    executeTlisp(editor, '(buffer-kill "test")');
    expect(() => executeTlisp(editor, "(compose-commit)")).not.toThrow();
    expect(tl(editor, "(buffer-current)")).toBe("*scratch*");
    expect(tl(editor, "(compose-active)")).toBe("nil");
  });

  test("gate r1: the SYMBOL compose-abort sentinel aborts too (spec-literal callers)", async () => {
    const editor = await createStartedEditor("hello world");
    // The spec text says "returns the symbol compose-abort" — quote
    // produces the symbol; both forms must abort with no history.
    openCompose(editor, { onCommit: `(quote compose-abort)` });
    executeTlisp(editor, '(buffer-insert "draft")');
    expect(() => executeTlisp(editor, "(compose-commit)")).not.toThrow();
    expect(tl(editor, "(buffer-current)")).toBe("test");
    expect(tl(editor, "(compose-ring-get (quote cc-test-ring))")).toBe("nil");
  });

  test("gate r1: malformed keymap entries are refused LOUDLY at open", async () => {
    const editor = await createStartedEditor("hello world");
    // A 1-element pair must not silently bypass the reserved-key refusal.
    expect(() =>
      openCompose(editor, { keymap: `(list (list "C-c C-c"))` }),
    ).toThrow(/malformed keymap entry/);
    expect(tl(editor, "(compose-active)")).toBe("nil");
  });

  test("gate r1: a session without on-commit is refused at open", async () => {
    const editor = await createStartedEditor("hello world");
    expect(() =>
      executeTlisp(
        editor,
        `(compose-open (hashmap "prompt" "*CC*" "on-abort" (lambda () nil)))`,
      ),
    ).toThrow(/on-commit callback is required/);
    expect(tl(editor, "(compose-active)")).toBe("nil");
  });

  test("gate r1: commit/abort with NO session error honestly (no nil crash)", async () => {
    const editor = await createStartedEditor("hello world");
    expect(() => executeTlisp(editor, "(compose-commit)")).toThrow(/no compose session/);
    expect(() => executeTlisp(editor, "(compose-abort)")).toThrow(/no compose session/);
    expect(tl(editor, "(buffer-current)")).toBe("test");
  });

  test("valve r1: MULTILINE recall replaces the whole text (no residue)", async () => {
    const editor = await createStartedEditor("hello world");
    commitCycle(editor, "line one\nline two\nline three");
    openCompose(editor, {});
    executeTlisp(editor, '(buffer-insert "draft")');
    executeTlisp(editor, "(compose-recall-prev)");
    expect(tl(editor, "(buffer-text)")).toBe("line one\nline two\nline three");
    // And M-n past newest restores the pre-recall draft exactly.
    executeTlisp(editor, "(compose-recall-next)");
    expect(tl(editor, "(buffer-text)")).toBe("draft");
    executeTlisp(editor, "(compose-abort)");
  });

  test("valve r1: a pre-set keymap on the prompt buffer still gets the reserved controls", async () => {
    const editor = await createStartedEditor("hello world");
    // A caller (or earlier session) left a keymap registered on the name.
    executeTlisp(
      editor,
      '(editor/keymaps/buffer-set-keymap "*CC*" (editor/keymaps/keymap-init "preset"))',
    );
    openCompose(editor, {});
    const commitBinding = tl(
      editor,
      `(editor/keymaps/keymap-ref (editor/keymaps/buffer-keymap "*CC*") "C-c C-c")`,
    );
    expect(commitBinding).toContain("compose-commit");
    executeTlisp(editor, "(compose-abort)");
  });

  test("valve r2: a LIVE buffer already holding the prompt name is refused, not clobbered", async () => {
    const editor = await createStartedEditor("hello world");
    executeTlisp(editor, '(buffer-create "*CC*")');
    executeTlisp(editor, '(switch-to-buffer "*CC*")');
    executeTlisp(editor, '(buffer-insert "precious user buffer")');
    executeTlisp(editor, '(switch-to-buffer "test")');
    expect(() => openCompose(editor, {})).toThrow(/prompt buffer already exists/);
    // The buffer and its contents survive untouched.
    expect(tl(editor, "(compose-active)")).toBe("nil");
    executeTlisp(editor, '(switch-to-buffer "*CC*")');
    expect(tl(editor, "(buffer-text)")).toBe("precious user buffer");
  });

  test("valve r2: recall from ANOTHER pane snapshots the DRAFT as pre-recall", async () => {
    const editor = await createStartedEditor("hello world");
    commitCycle(editor, "an older entry");
    openCompose(editor, {});
    executeTlisp(editor, '(buffer-insert "the draft")');
    // Focus the ORIGIN pane, then recall — the pre-recall text must be
    // the compose draft, not the origin pane's text.
    executeTlisp(editor, "(windmove-up)");
    executeTlisp(editor, "(compose-recall-prev)");
    expect(tl(editor, "(buffer-text)")).toBe("an older entry");
    executeTlisp(editor, "(compose-recall-next)");
    expect(tl(editor, "(buffer-text)")).toBe("the draft");
    executeTlisp(editor, "(compose-abort)");
  });

  test("valve r2: dead origin lands on *scratch* in a MULTI-window layout too", async () => {
    const editor = await createStartedEditor("hello world");
    executeTlisp(editor, "(split-window-below)"); // 2 windows BEFORE compose
    openCompose(editor, {});
    executeTlisp(editor, '(buffer-kill "test")');
    expect(() => executeTlisp(editor, "(compose-commit)")).not.toThrow();
    expect(tl(editor, "(buffer-current)")).toBe("*scratch*");
    expect(tl(editor, "(compose-active)")).toBe("nil");
  });

  test("valve r3: a foreign compose session blocks capture-daily WITHOUT destroying it", async () => {
    const editor = await createStartedEditor("hello world");
    openCompose(editor, {});
    executeTlisp(editor, '(buffer-insert "foreign session draft")');
    // capture-daily must refuse (a compose owns the interaction) — and must
    // NOT have killed the session's buffer on the way to the refusal.
    expect(() => executeTlisp(editor, "(capture-daily)")).toThrow(
      /a compose session is active/,
    );
    expect(tl(editor, "(compose-active)")).toBe("true");
    expect(tl(editor, "(buffer-current)")).toBe("*CC*");
    expect(tl(editor, "(buffer-text)")).toBe("foreign session draft");
    executeTlisp(editor, "(compose-abort)");
  });

  test("valve r4: EDITS to a restored draft survive the next recall cycle", async () => {
    const editor = await createStartedEditor("hello world");
    commitCycle(editor, "older entry");
    openCompose(editor, {});
    executeTlisp(editor, '(buffer-insert "v1")');
    executeTlisp(editor, "(compose-recall-prev)"); // into history
    executeTlisp(editor, "(compose-recall-next)"); // restore draft "v1"
    expect(tl(editor, "(buffer-text)")).toBe("v1");
    executeTlisp(editor, '(buffer-insert " + edits")'); // user edits the draft
    executeTlisp(editor, "(compose-recall-prev)"); // back into history
    executeTlisp(editor, "(compose-recall-next)"); // restore again
    // The EDITED draft comes back — not the stale first-cycle "v1".
    expect(tl(editor, "(buffer-text)")).toBe("v1 + edits");
    executeTlisp(editor, "(compose-abort)");
  });

  test("valve r4: extras that EXTEND a reserved chord are refused at open", async () => {
    const editor = await createStartedEditor("hello world");
    expect(() =>
      openCompose(editor, { keymap: `(list (list "C-c C-c x" "(cc-extra)"))` }),
    ).toThrow(/extends a reserved chord/);
    expect(tl(editor, "(compose-active)")).toBe("nil");
  });

  test("valve r4: recall parks the cursor at the TRUE end of a long line", async () => {
    const editor = await createStartedEditor("hello world");
    const long = "x".repeat(300);
    commitCycle(editor, long);
    openCompose(editor, {});
    executeTlisp(editor, '(buffer-insert "d")');
    executeTlisp(editor, "(compose-recall-prev)");
    expect(tl(editor, "(buffer-text)")).toBe(long);
    expect(tl(editor, "(cursor-column)")).toBe("300");
    executeTlisp(editor, "(compose-abort)");
  });
});
