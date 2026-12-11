import { expect, test } from "bun:test";
import { createEditorFixture } from "../helpers/editor-fixture.ts";
import { tokenizeTerminalInput } from "../../src/frontend/render/input.ts";

async function setup(initialContent = "") {
  const fixture = await createEditorFixture({ initialContent });
  const ev = (expr: string) => fixture.executeTlisp(expr).value;
  const keys = async (input: string) => {
    for (const key of tokenizeTerminalInput(input).keys) await fixture.editor.handleKey(key);
  };
  return { ...fixture, ev, keys, text: () => ev("(buffer-text)") };
}

test("reader distinguishes incomplete input from errors and finds the enclosing quoted form", async () => {
  const form = "'(a\n  \"(\" ; )\n  (b))";
  const { ev, dispose } = await setup("(first)\n" + form + "\n(last)");
  try {
    for (const source of ["", "; comment", "(+ 1", '("abc', "'", "(+ 1 ; )"]) {
      expect(ev(`(tlisp-form-complete-p ${JSON.stringify(source)})`)).toBeFalsy();
    }
    for (const source of [")", form, "42"]) {
      expect(ev(`(tlisp-form-complete-p ${JSON.stringify(source)})`)).toBe(true);
    }
    ev("(cursor-move 2 2)");
    expect(ev('(hashmap-get (buffer-top-level-form-at-point) "text")')).toBe(form);
  } finally { dispose(); }
});

test("REPL handles terminal input, multiline drafts, recall, errors, live definitions and reopening", async () => {
  const { ev, keys, text, dispose } = await setup();
  try {
    const source = ev("(buffer-current)");
    ev("(tlisp-repl)");
    expect(text()).toBe("TLISP> ");
    await keys("(+ 1\r2)\n");
    expect(text()).toBe("TLISP> (+ 1\n2)\n");
    await keys("\r");
    expect(text()).toBe("TLISP> (+ 1\n2)\n\n=> 3\nTLISP> ");
    await keys("draft\x1b[A");
    expect(text()).toEndWith("TLISP> (+ 1\n2)\n");
    await keys("\x1bn");
    expect(text()).toEndWith("TLISP> draft");
    await keys("\x1bp\r");
    await keys("(defun repl-live () 42)\rmissing-393\r");
    expect(text()).toContain("Error: Undefined symbol: missing-393");
    expect(ev("(repl-live)")).toBe(42);
    const transcript = text();
    await keys("\x1b");
    expect(ev("(editor-mode)")).toBe("normal");
    await keys("q");
    expect(ev("(buffer-current)")).toBe(source);
    ev("(tlisp-repl)");
    expect(text()).toBe(transcript);
  } finally { dispose(); }
});

test("SPC l l evaluates in the source buffer and preserves the REPL draft", async () => {
  const form = "(defun repl-file ()\n  17)";
  const { ev, keys, text, dispose } = await setup(form);
  try {
    ev("(tlisp-repl)");
    await keys("draft\x1b");
    await keys("q");
    ev("(cursor-move 1 2)");
    await keys(" ll");
    expect(text()).toBe(form);
    expect(ev("(repl-file)")).toBe(17);
    ev("(tlisp-repl)");
    expect(text()).toContain(form + "\n=> ");
    expect(text()).toEndWith("TLISP> draft");
  } finally { dispose(); }
});

test("source failures carry original file coordinates and leave the file selected", async () => {
  const { ev, keys, text, dispose } = await setup("; header\n  (+ 1\n     unknown-393)");
  try {
    ev('(set-buffer-filename "/tmp/source-393.tlisp")');
    ev("(cursor-move 1 3)");
    await keys(" ll");
    expect(ev("(cursor-line)")).toBe(1);
    expect(ev("(cursor-column)")).toBe(3);
    ev("(tlisp-repl)");
    expect(text()).toContain("Error: Undefined symbol: unknown-393");
    expect(text()).toContain("/tmp/source-393.tlisp:3:6");
  } finally { dispose(); }
});

test("the prompt survives deletion, the transcript survives a kill and output follows the REPL", async () => {
  const { ev, keys, text, dispose } = await setup("original");
  try {
    const name = ev("(buffer-current)");
    ev("(tlisp-repl)");
    await keys("\x7f");
    expect(text()).toBe("TLISP> ");
    await keys(`(buffer-switch ${JSON.stringify(name)})\r`);
    expect(ev("(buffer-current)")).toBe("*tlisp-repl*");
    expect(text()).toContain("\n=> ");
    const transcript = text();
    await keys("\x1b");
    await keys("ggdd");
    expect(text()).toBe(transcript);
    await keys("A");
    expect(ev("(editor-mode)")).toBe("insert");
    await keys("\x1b");
    await keys("q");
    expect(text()).toBe("original");
    ev('(buffer-kill "*tlisp-repl*")');
    ev("(tlisp-repl)");
    expect(text()).toBe(transcript);
  } finally { dispose(); }
});

test("a command defined and bound at the prompt runs from the keyboard", async () => {
  const { ev, keys, text, dispose } = await setup();
  try {
    await keys(" ;tlisp-repl\r");
    expect(text()).toBe("TLISP> ");
    await keys('(defvar repl-pressed 0)\r(defun repl-press () (setq repl-pressed 73))\r');
    await keys('(key-bind "Z" "(repl-press)" "normal")\r');
    await keys("\x1b");
    await keys("Z");
    expect(ev("repl-pressed")).toBe(73);
  } finally { dispose(); }
});

test("undo cannot cross a submitted prompt or replace a file with REPL text", async () => {
  const { ev, keys, text, dispose } = await setup("original");
  try {
    await keys("x");
    expect(text()).toBe("riginal");
    ev("(tlisp-repl)");
    await keys("42\r");
    const submitted = text();
    await keys("\x1b");
    await keys("u");
    expect(text()).toBe(submitted);
    await keys("q");
    await keys("u");
    expect(text()).toBe("original");
  } finally { dispose(); }
});

test("Ctrl-J keeps ordinary insert-mode newline behaviour", async () => {
  const { keys, text, dispose } = await setup();
  try {
    await keys("ia\nb\rc");
    expect(text()).toBe("a\nb\nc");
  } finally { dispose(); }
});

test("only the enclosing or next top-level form runs, including adjacent forms", async () => {
  const { ev, keys, dispose } = await setup("(defvar untouched-393 1)(defvar chosen-393 2)\n; gap\n42\n; end");
  try {
    ev("(cursor-move 0 24)");
    await keys(" ll");
    expect(ev("chosen-393")).toBe(2);
    expect(ev('(hashmap-get (editor-eval-tlisp "untouched-393") "ok")')).toBeFalsy();
    ev("(cursor-move 1 1)");
    expect(ev('(hashmap-get (buffer-top-level-form-at-point) "text")')).toBe("42");
    ev("(cursor-move 3 1)");
    expect(ev('(hashmap-get (buffer-top-level-form-at-point) "error")')).toBe("no-top-level-form-at-point");
  } finally { dispose(); }
});

test("edit the first line of a draft, recover after malformed input, then use both history directions", async () => {
  const { ev, keys, text, dispose } = await setup();
  try {
    ev("(tlisp-repl)");
    await keys("(+ 1\r2)");
    ev("(cursor-move 0 11)");
    await keys("0\x1b[B");
    expect(ev("(cursor-line)")).toBe(1);
    await keys("\r");
    expect(text()).toContain("TLISP> (+ 10\n2)\n=> 12");
    await keys(")\r");
    expect(text()).toContain("Error: Unexpected closing parenthesis");
    await keys("42\rfoo\x1b[A");
    expect(text()).toEndWith("TLISP> 42");
    await keys("\x1b[B");
    expect(text()).toEndWith("TLISP> foo");
    await keys("\x1b");
    await keys("ggo");
    expect(ev("(editor-mode)")).toBe("insert");
    expect(ev("(cursor-column)")).toBe(10);
  } finally { dispose(); }
});
