import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createEditorFixture, type EditorFixture } from "../helpers/editor-fixture.ts";
import type { Editor } from "../../src/editor/editor.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";

/**
 * @file comint-prompt-908.test.ts
 * @description #908 — a buffer of comint is a prompt buffer, in the major mode `comint-mode`: its keys are bound in
 * that mode alone (`Enter` sends the input, `M-p` and `M-n` recall, `C-c C-c` interrupts, `Enter` in the normal
 * state copies a line of the transcript to the input line) and the cursor stays on the input line when the program
 * writes.
 *
 * Every row runs in the editor of the process, with the bindings of the editor loaded, and presses the keys through
 * `handleKey`: the dispatch of each state is what is measured, not a call of the command by its name. The programs are
 * scripts of `sh` the file writes in a folder of its own (three of them answer at once; one answers, waits, and writes
 * a second line while a draft is being typed). The rows with Python are skipped where `python3` is not installed.
 * The rows through the REAL client are in `comint-prompt-client-908.test.ts`.
 */

const PYTHON = Bun.which("python3");
const NAME = "*c908*";
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** A folder of this file under the temp folder of the run, removed after its operand was READ (docs/learnings.md). */
function removePrivate(path: string | undefined, prefix: string): void {
  if (path === undefined) return;
  const real = realpathSync(path);
  const expected = join(realpathSync(tmpdir()), prefix);
  if (!real.startsWith(expected) || real.length <= expected.length) throw new Error(`kept: not a private folder of this file: ${path}`);
  rmSync(real, { recursive: true, force: true });
}

describe("#908 — a buffer of comint is a prompt buffer: its major mode, Enter sends, the cursor follows the output", () => {
  let fixture: EditorFixture;
  let editor: Editor;
  let scripts: string | undefined;
  const previousHome = process.env.HOME;
  const privateHomePrefix = "c908-home-";
  let privateHome: string | undefined;

  const plain = (value: TLispValue | undefined): unknown => {
    if (value === undefined || value === null) return value;
    const v = value as { type?: string; value?: unknown };
    if (v.type === "list" && Array.isArray(v.value)) return v.value.map((one) => plain(one as TLispValue));
    if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plain(x as TLispValue)]));
    if (v.type === "nil") return null;
    return v.value;
  };
  /** A form run in the editor; an error of T-Lisp fails the row with its message. */
  const evalTlisp = (code: string): unknown => plain(fixture.executeTlisp(code));
  /** A form run in the editor and the Either it answered, for a row that expects a refusal. */
  const either = (code: string): { _tag?: string; left?: { message?: string }; right?: TLispValue } => editor.getInterpreter().execute(code) as { _tag?: string; left?: { message?: string }; right?: TLispValue };
  const press = async (key: string): Promise<void> => { await editor.handleKey(key); await sleep(25); };
  const type = async (text: string): Promise<void> => { for (const ch of text) await press(ch); };
  /** The buffer NAME is shown, in the insert state, the cursor on its input line: what run-python and run-node do. */
  const show = (name: string = NAME): void => { evalTlisp(`(progn (buffer-switch "${name}") (editor-set-mode "insert") (cursor-move (- (buffer-line-count) 1) (length (buffer-line (- (buffer-line-count) 1)))) t)`); };
  /** A program is started through the primitive, as the starters do, and its buffer is shown. */
  const start = (script: string, name: string = NAME): void => {
    evalTlisp(`(comint-run "sh" (list "${join(scripts!, script)}") "${name}")`);
    show(name);
  };
  /** What the row reads of the buffer shown: its name, its major mode, the state of the editor, the cursor, the count of the fixed lines, the lines of the buffer and the status line. */
  const state = (): { buffer: string; majorMode: string; mode: string; line: number; column: number; fixed: number; lines: string[]; status: string; process: string | null } => {
    const a = evalTlisp("(list (buffer-name) (major-mode-get) (editor-mode) (cursor-line) (cursor-column) (buffer-fixed-lines) (buffer-lines) (editor-status) (comint-process-status (buffer-name)))") as unknown[];
    return { buffer: String(a[0]), majorMode: String(a[1]), mode: String(a[2]), line: Number(a[3]), column: Number(a[4]), fixed: Number(a[5]), lines: a[6] as string[], status: String(a[7] ?? ""), process: (a[8] as string | null) ?? null };
  };
  const status = (): string => String(evalTlisp("(editor-status)") ?? "");
  /** Waits until PREDICATE holds of the buffer shown; fails the row with what the buffer holds when it never does. */
  const until = async (predicate: (lines: string[]) => boolean, what: string, deadlineMs = 15_000): Promise<string[]> => {
    const startAt = Date.now();
    for (;;) {
      const lines = evalTlisp("(buffer-lines)") as string[];
      if (predicate(lines)) return lines;
      if (Date.now() - startAt > deadlineMs) throw new Error(`timed out waiting for ${what}: the buffer holds ${JSON.stringify(lines)}; the process is ${JSON.stringify(evalTlisp("(comint-process-status (buffer-name))"))}; the status line says ${JSON.stringify(status())}`);
      await sleep(25);
    }
  };
  /** Sends INPUT from the insert state: it is typed and Enter is pressed; answers with the lines of the buffer once the program has written one more line than before. */
  const send = async (input: string): Promise<string[]> => {
    const before = (evalTlisp("(buffer-line-count)")) as number;
    await type(input);
    await press("Enter");
    return until((lines) => lines.length > before, `an answer to ${JSON.stringify(input)}`);
  };

  beforeEach(async () => {
    // a private HOME, made BEFORE the editor: nothing under the HOME of the account is read (the REPL keeps a history file there)
    privateHome = mkdtempSync(join(tmpdir(), privateHomePrefix));
    process.env.HOME = privateHome;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    scripts = mkdtempSync(join(tmpdir(), "c908-scripts-"));
    writeFileSync(join(scripts, "echo.sh"), "#!/bin/sh\nwhile IFS= read -r l; do echo \"[$l]\"; done\n");
    writeFileSync(join(scripts, "late.sh"), "#!/bin/sh\nIFS= read -r l\necho \"[$l]\"\nsleep 0.6\necho late\nwhile IFS= read -r l; do echo \"[$l]\"; done\n");
    writeFileSync(join(scripts, "banner.sh"), "#!/bin/sh\necho one\necho two\nwhile IFS= read -r l; do echo \"[$l]\"; done\n");
    writeFileSync(join(scripts, "tail.sh"), "#!/bin/sh\nprintf tail\n");
    mkdirSync(join(privateHome, "bin"));
    fixture = await createEditorFixture({ initialContent: "first\nsecond\nthird\n" });
    editor = fixture.editor;
    evalTlisp('(progn (buffer-switch "test") (cursor-move 1 3) t)');
  }, 60_000);

  afterEach(async () => {
    try {
      // the programs the rows started are ended by name, before the editor goes
      for (const name of (evalTlisp("(comint-list)") ?? []) as string[]) evalTlisp(`(comint-kill "${name}")`);
    } finally {
      fixture.dispose();
      if (previousHome === undefined) delete process.env.HOME; else process.env.HOME = previousHome;
      delete process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
      removePrivate(privateHome, privateHomePrefix);
      removePrivate(scripts, "c908-scripts-");
      privateHome = undefined; scripts = undefined;
    }
  }, 60_000);

  // ── C-1: the mode ────────────────────────────────────────────────────────
  test("C-1: a buffer comint-run makes is in the major mode comint-mode, and the mode is registered with its description", { timeout: 60_000 }, () => {
    start("echo.sh");
    const s = state();
    expect(s.buffer).toBe(NAME);
    expect(s.majorMode).toBe("comint-mode");
    expect(evalTlisp('(member "comint-mode" (major-mode-list))')).not.toBeNull();
    expect(String(evalTlisp('(major-mode-description "comint-mode")')).length).toBeGreaterThan(20);
  });

  test.skipIf(!Bun.which("node"))("C-1: run-python and run-node put their buffer in the major mode comint-mode", { timeout: 60_000 }, () => {
    evalTlisp("(run-node)");
    expect(state().majorMode).toBe("comint-mode");
    expect(state().buffer).toBe("*node-repl*");
  });

  test.skipIf(!PYTHON)("C-1: run-python opens its buffer in the mode, in the insert state, the cursor at the end of the input line, and follows the banner", { timeout: 60_000 }, async () => {
    evalTlisp("(run-python)");
    // the buffer is new and empty: its only line is the input line, and the cursor is at its end
    expect(state()).toMatchObject({ buffer: "*python-repl*", majorMode: "comint-mode", mode: "insert", line: 0, column: 0, fixed: 0, lines: [""] });
    await until((lines) => lines.some((l) => l.includes("copyright")), "the banner of Python");
    const s = state();
    // the cursor followed the banner: it is on the line after its last line, at column 0; never on line 0
    expect(s.line).toBe(s.lines.length - 1);
    expect(s.column).toBe(0);
    expect(s.fixed).toBe(s.lines.length - 1);
    expect(s.mode).toBe("insert");
  });

  test("C-1: M-x comint-mode puts the buffer that is current in the mode, with the keymap of the mode", { timeout: 60_000 }, () => {
    expect(state().majorMode).not.toBe("comint-mode");
    expect(evalTlisp("(buffer-keymap \"test\")")).toBeNull();
    evalTlisp("(comint-mode)");
    expect(state().majorMode).toBe("comint-mode");
    expect(evalTlisp('(key-binding-resolve "C-c C-c")')).toEqual(["buffer", "comint", "command", "(comint-interrupt)"]);
  });

  test("C-1: the keys of the keymap comint are bound in a buffer of comint-mode alone", { timeout: 60_000 }, () => {
    const inAFile = (): unknown => evalTlisp('(list (key-binding-resolve "Enter") (key-binding-resolve "M-p") (key-binding-resolve "M-n") (key-binding-resolve "C-c C-c") (keymap-prefix-p (current-keymap) "C-c"))');
    const before = inAFile();
    start("echo.sh");
    // the resolver answers in the normal state alone (key-binding-resolve)
    evalTlisp('(editor-set-mode "normal")');
    expect(evalTlisp('(list (key-binding-resolve "Enter") (key-binding-resolve "M-p") (key-binding-resolve "M-n") (key-binding-resolve "C-c C-c"))')).toEqual([
      ["buffer", "comint", "command", "(comint-copy-input)"],
      ["buffer", "comint", "command", "(comint-prev-input)"],
      ["buffer", "comint", "command", "(comint-next-input)"],
      ["buffer", "comint", "command", "(comint-interrupt)"],
    ]);
    evalTlisp('(buffer-switch "test")');
    expect(inAFile()).toEqual(before);
    expect((before as unknown[]).slice(0, 4)).toEqual([null, null, null, null]);
  });

  // #523: C-d is bound in the table for comint-mode too; that it acts in the insert state alone is read by the rows of C-6 of SPEC-523
  test("C-1: three bindings of the table name comint-mode: Enter, C-j and C-d; that the first two act in the insert state alone is measured by the rows of C-2, C-6 and C-10", { timeout: 60_000 }, () => {
    // every row of the table that names a major mode is (key command major-mode): asked for a mode that has no row.
    // The form of C-j holds a line break inside its string, as the reader of the source reads the escape
    const rows = (evalTlisp('(key-table-other-modes "no-major-mode-of-this-name")') as unknown[][]).filter((row) => row?.[2] === "comint-mode").map((row) => row.slice(0, 2));
    expect(rows.sort()).toEqual([["C-d", "(comint-eof)"], ["C-j", "(buffer-insert \"\n\")"], ["Enter", "(comint-send-input)"]]);
  });

  // ── C-2: Enter in the insert state sends ─────────────────────────────────
  test("C-2: Enter in the insert state sends the input, and the answer of the program is under it", { timeout: 60_000 }, async () => {
    start("echo.sh");
    await type("1+1");
    expect(state()).toMatchObject({ mode: "insert", line: 0, column: 3, lines: ["1+1"] });
    await press("Enter");
    const lines = await until((ls) => ls.includes("[1+1]"), "the answer of the program");
    expect(lines).toEqual(["1+1", "[1+1]", ""]);
    // the input became a line of the transcript; a new empty input line is under the answer, the cursor at its start
    expect(state()).toMatchObject({ mode: "insert", line: 2, column: 0, fixed: 2 });
    expect(status()).not.toMatch(/Failed|fixed|Unbound/);
  });

  test.skipIf(!PYTHON)("C-2: with run-python, 1+1 then Enter is answered by 2 under the input, and the cursor is on the next input line", { timeout: 60_000 }, async () => {
    evalTlisp("(run-python)");
    await until((lines) => lines.some((l) => l.includes("copyright")), "the banner of Python");
    await type("1+1");
    await press("Enter");
    const lines = await until((ls) => ls[ls.length - 2] === "2", "the answer of Python");
    expect(lines.slice(-3)).toEqual(["1+1", "2", ""]);
    expect(state()).toMatchObject({ mode: "insert", line: lines.length - 1, column: 0, fixed: lines.length - 1 });
  });

  test("C-2: Enter sends the input whole, where the cursor is on it", { timeout: 60_000 }, async () => {
    start("echo.sh");
    await type("abcdef");
    // the cursor in the middle of the input, and on a line of the transcript: the input is sent the same
    evalTlisp("(progn (cursor-move 0 2) t)");
    await press("Enter");
    expect(await until((ls) => ls.includes("[abcdef]"), "the answer of the program")).toEqual(["abcdef", "[abcdef]", ""]);
    expect(state()).toMatchObject({ line: 2, column: 0 });
  });

  test("C-2: Enter in the insert state with the cursor on the transcript sends the input and brings the cursor back to the input line", { timeout: 60_000 }, async () => {
    start("echo.sh");
    await send("one");
    await type("two");
    evalTlisp("(progn (cursor-move 0 1) t)");
    expect(state()).toMatchObject({ mode: "insert", line: 0, column: 1 });
    await press("Enter");
    expect(await until((ls) => ls.includes("[two]"), "the answer of the program")).toEqual(["one", "[one]", "two", "[two]", ""]);
    expect(state()).toMatchObject({ mode: "insert", line: 4, column: 0 });
  });

  // ── C-3: the cursor ──────────────────────────────────────────────────────
  test("C-3: the cursor is on the input line when the buffer opens, and follows the lines the program writes", { timeout: 60_000 }, async () => {
    start("banner.sh");
    expect(state()).toMatchObject({ mode: "insert", line: 0, column: 0, fixed: 0, lines: [""] });
    const lines = await until((ls) => ls.includes("two"), "the two lines of the program");
    expect(lines).toEqual(["one", "two", ""]);
    expect(state()).toMatchObject({ mode: "insert", line: 2, column: 0, fixed: 2 });
  });

  test("C-3: a line that arrives after an answer leaves the cursor on the input line, after what was typed", { timeout: 60_000 }, async () => {
    start("late.sh");
    await send("ne");
    await type("dra");
    expect(state()).toMatchObject({ line: 2, column: 3, lines: ["ne", "[ne]", "dra"] });
    // the program writes its second line while the draft is typed: it goes above the draft, the cursor follows
    const lines = await until((ls) => ls.includes("late"), "the late line of the program");
    expect(lines).toEqual(["ne", "[ne]", "late", "dra"]);
    expect(state()).toMatchObject({ mode: "insert", line: 3, column: 3, fixed: 3 });
  });

  test("C-3: a cursor on the transcript does not move when a line arrives", { timeout: 60_000 }, async () => {
    start("late.sh");
    await send("ne");
    evalTlisp('(progn (editor-set-mode "normal") (cursor-move 0 1) t)');
    expect(state()).toMatchObject({ mode: "normal", line: 0, column: 1 });
    await until((ls) => ls.includes("late"), "the late line of the program");
    expect(state()).toMatchObject({ mode: "normal", line: 0, column: 1, lines: ["ne", "[ne]", "late", ""] });
  });

  test("C-3: in the normal state a cursor on the input follows too: the same text, the same column", { timeout: 60_000 }, async () => {
    start("late.sh");
    await send("ne");
    await type("dra");
    await press("Escape");
    // the cursor in the middle of the draft, in the normal state
    evalTlisp("(progn (cursor-move 2 1) t)");
    expect(state()).toMatchObject({ mode: "normal", line: 2, column: 1 });
    await until((ls) => ls.includes("late"), "the late line of the program");
    expect(state()).toMatchObject({ mode: "normal", line: 3, column: 1, lines: ["ne", "[ne]", "late", "dra"] });
  });

  // ── C-9: what the program writes ─────────────────────────────────────────
  test("C-9: a line that arrives in a buffer that is not shown changes neither the buffer shown nor its cursor", { timeout: 60_000 }, async () => {
    // the program answers a line sent by the primitive, then writes a second line later
    evalTlisp(`(comint-run "sh" (list "${join(scripts!, "late.sh")}") "*c908-bg*")`);
    evalTlisp('(comint-send "*c908-bg*" "ne\\n")');
    expect(state()).toMatchObject({ buffer: "test", line: 1, column: 3 });
    // the lines of the buffer that is not shown, read from the editor: no buffer is switched to read them
    const hidden = (): string[] => String(((editor as unknown as { buffers: Map<string, { getContent(): { _tag: string; right?: string } }> }).buffers.get("*c908-bg*")!.getContent()).right).split("\n");
    const untilHidden = async (text: string): Promise<void> => {
      const deadline = Date.now() + 15_000;
      while (!hidden().includes(text) && Date.now() < deadline) await sleep(25);
      expect(hidden()).toContain(text);
    };
    await untilHidden("[ne]");
    evalTlisp('(progn (cursor-move 2 1) t)');
    await untilHidden("late");
    // the buffer holds what the program wrote (the line sent by the primitive was typed by nobody)
    expect(hidden()).toEqual(["[ne]", "late", ""]);
    expect(state()).toMatchObject({ buffer: "test", line: 2, column: 1 });
  });

  // ── C-4: the history ─────────────────────────────────────────────────────
  test("C-4: M-p puts the input before at the input line and M-n the input after, in the insert state; the input typed before the first M-p comes back after the last; before any input was sent they change nothing", { timeout: 60_000 }, async () => {
    start("echo.sh");
    // before any input was sent, with a draft typed: nothing changes, and the cursor stays after the draft
    await type("dra");
    await press("M-p");
    expect(state()).toMatchObject({ line: 0, column: 3, lines: ["dra"] });
    await press("M-n");
    expect(state()).toMatchObject({ line: 0, column: 3, lines: ["dra"] });
    // and no command failed: the status line holds no error
    expect(status()).not.toMatch(/rror|requires/);
    // the draft is erased, and two inputs are sent
    for (let i = 0; i < 3; i++) await press("Backspace");
    expect(state().lines).toEqual([""]);
    await send("one");
    await send("two");
    await type("xyz");
    const input = (): string[] => state().lines.slice(state().fixed);
    expect(state()).toMatchObject({ line: 4, column: 3 });
    await press("M-p");
    expect(state()).toMatchObject({ mode: "insert", line: 4, column: 3, fixed: 4, lines: ["one", "[one]", "two", "[two]", "two"] });
    await press("M-p");
    expect(input()).toEqual(["one"]);
    await press("M-p"); // before the first input: nothing changes
    expect(input()).toEqual(["one"]);
    await press("M-n");
    expect(input()).toEqual(["two"]);
    await press("M-n"); // after the last input: the input typed before comes back
    expect(state()).toMatchObject({ line: 4, column: 3, lines: ["one", "[one]", "two", "[two]", "xyz"] });
    await press("M-n"); // and then nothing changes
    expect(input()).toEqual(["xyz"]);
  });

  test("C-4: in the normal state M-p and M-n recall too, and the cursor is on the last character of the input", { timeout: 60_000 }, async () => {
    start("echo.sh");
    await send("one");
    await send("two");
    evalTlisp('(progn (editor-set-mode "normal") (cursor-move 0 0) t)');
    await press("M-p");
    expect(state()).toMatchObject({ mode: "normal", line: 4, column: 2, lines: ["one", "[one]", "two", "[two]", "two"] });
    await press("M-p");
    expect(state()).toMatchObject({ mode: "normal", line: 4, column: 2, lines: ["one", "[one]", "two", "[two]", "one"] });
    await press("M-n");
    expect(state().lines.slice(4)).toEqual(["two"]);
    await press("M-n"); // the input was empty when the first M-p came: it comes back empty
    expect(state()).toMatchObject({ line: 4, column: 0, lines: ["one", "[one]", "two", "[two]", ""] });
  });

  test("C-4: an input recalled and sent is the newest input of the history: the next M-p gives it", { timeout: 60_000 }, async () => {
    start("echo.sh");
    await send("one");
    await type("xyz");
    await press("M-p");
    expect(state().lines).toEqual(["one", "[one]", "one"]);
    await press("Enter");
    await until((ls) => ls.filter((l) => l === "[one]").length === 2, "the answer to the recalled input");
    await type("w");
    await press("M-p");
    expect(state().lines.slice(-1)).toEqual(["one"]);
    await press("M-p");
    expect(state().lines.slice(-1)).toEqual(["one"]);
    await press("M-n");
    expect(state().lines.slice(-1)).toEqual(["one"]);
    await press("M-n"); // after the last: the input typed before, w
    expect(state().lines.slice(-1)).toEqual(["w"]);
  });

  test("C-4: an input is recalled as it was sent, its blanks kept: `  ab` comes back as `  ab`", { timeout: 60_000 }, async () => {
    start("echo.sh");
    await send("  ab");
    await type("zz");
    await press("M-p");
    expect(state()).toMatchObject({ mode: "insert", line: 2, column: 4, lines: ["  ab", "[  ab]", "  ab"] });
  });

  test("C-4: an input of one blank is recalled as that blank: it is an input", { timeout: 60_000 }, async () => {
    start("echo.sh");
    await send(" ");
    expect(state().lines).toEqual([" ", "[ ]", ""]);
    await press("M-p");
    expect(state()).toMatchObject({ line: 2, column: 1, lines: [" ", "[ ]", " "] });
    await press("M-p");
    expect(state().lines.slice(-1)).toEqual([" "]);
    await press("M-n"); // after the last: the input typed before, nothing
    expect(state().lines.slice(-1)).toEqual([""]);
  });

  // #523: comint-eof sends the end of the input now (it sent a byte); the body of the row is as it was
  test("C-4: the end of the input comint-eof sends is not an input of the history: M-p after it gives the input before", { timeout: 60_000 }, async () => {
    start("echo.sh");
    await send("one");
    evalTlisp("(comint-eof)");
    await press("M-p");
    expect(state().lines.slice(-1)).toEqual(["one"]);
    await press("M-p");
    expect(state().lines.slice(-1)).toEqual(["one"]);
  });

  test("C-4: an empty input of the history is an input: it is recalled as an empty input line, and the input typed before comes back after it", { timeout: 60_000 }, async () => {
    // a program that answers nothing: the empty line given by the primitive writes nothing in the buffer
    evalTlisp(`(comint-run "sleep" (list "30") "${NAME}")`);
    show();
    await type("one");
    await press("Enter");
    expect(state()).toMatchObject({ line: 1, column: 0, fixed: 1, lines: ["one", ""] });
    await type("dra");
    // an empty line given to the program by the primitive: it is kept as an input
    evalTlisp(`(comint-send "${NAME}" "\\n")`);
    await press("M-p");
    expect(state()).toMatchObject({ line: 1, column: 0, lines: ["one", ""] });
    await press("M-p");
    expect(state().lines.slice(-1)).toEqual(["one"]);
    await press("M-n");
    expect(state().lines.slice(-1)).toEqual([""]);
    await press("M-n"); // after the last: the draft
    expect(state().lines.slice(-1)).toEqual(["dra"]);
  });

  // #523: the primitive answers t when it wrote the text (it answered nil always); the row keeps its purpose, the
  // history, and reads the answer of the call whose third argument is nil
  test("C-4: the primitive keeps an input as it was given without the line break that ends it, keeps nothing of a text sent with t, takes two or three arguments, and answers t when it wrote the text", { timeout: 60_000 }, () => {
    start("echo.sh");
    const prev = (): unknown => evalTlisp("(comint-history-prev)");
    const next = (): unknown => evalTlisp("(comint-history-next)");
    evalTlisp(`(comint-send "${NAME}" "  spaced  \\n")`);
    evalTlisp(`(comint-send "${NAME}" " ")`);
    evalTlisp(`(comint-send "${NAME}" "" t)`);
    evalTlisp(`(comint-send "${NAME}" "")`);
    expect([prev(), prev(), prev(), prev()]).toEqual(["", " ", "  spaced  ", "  spaced  "]);
    expect([next(), next(), next(), next()]).toEqual([" ", "", null, null]);
    expect(String(either(`(comint-send "${NAME}")`).left?.message)).toBe("comint-send requires 2 or 3 arguments: optional not-an-input");
    expect(String(either(`(comint-send "${NAME}" "x" "/")`).left?.message)).toBe("comint-send requires t or nil for argument at position 3");
    expect(evalTlisp(`(comint-send "${NAME}" "x" nil)`)).toBe(true);
    expect(prev()).toBe("x");
  });

  // ── C-5: the interrupt ───────────────────────────────────────────────────
  test.skipIf(!PYTHON)("C-5: C-c C-c in the insert state interrupts Python: KeyboardInterrupt is in the buffer and the program still runs", { timeout: 60_000 }, async () => {
    evalTlisp("(run-python)");
    await until((lines) => lines.some((l) => l.includes("copyright")), "the banner of Python");
    await send("import time; time.sleep(30)");
    await sleep(400);
    await press("C-c");
    await press("C-c");
    const lines = await until((ls) => ls.includes("KeyboardInterrupt"), "the interrupt of Python");
    expect(lines.filter((l) => l === "KeyboardInterrupt")).toHaveLength(1);
    expect(state()).toMatchObject({ mode: "insert", process: "running", line: lines.length - 1, column: 0 });
  });

  test.skipIf(!PYTHON)("C-5: C-c C-c in the normal state interrupts Python too", { timeout: 60_000 }, async () => {
    evalTlisp("(run-python)");
    await until((lines) => lines.some((l) => l.includes("copyright")), "the banner of Python");
    await send("import time; time.sleep(30)");
    await press("Escape");
    expect(state().mode).toBe("normal");
    await sleep(400);
    await press("C-c");
    await press("C-c");
    const lines = await until((ls) => ls.includes("KeyboardInterrupt"), "the interrupt of Python");
    expect(lines.filter((l) => l === "KeyboardInterrupt")).toHaveLength(1);
    expect(state()).toMatchObject({ mode: "normal", process: "running" });
  });

  // The block waits for an empty line, which the Enter of this buffer sends on an empty input line (the rows of
  // comint-empty-line-948.test.ts): here none is sent, so the interrupt is what ends the block.
  test.skipIf(!PYTHON)("C-5: C-c C-c ends a block of Python that waits for its empty line without running it", { timeout: 60_000 }, async () => {
    evalTlisp("(run-python)");
    await until((lines) => lines.some((l) => l.includes("copyright")), "the banner of Python");
    await send("for i in range(3):");
    await send("    print(i)");
    await sleep(500);
    // nothing of the block ran: Python waits for a line with nothing on it
    expect((evalTlisp("(buffer-lines)") as string[]).filter((l) => ["0", "1", "2"].includes(l))).toHaveLength(0);
    await press("C-c");
    await press("C-c");
    const lines = await until((ls) => ls.includes("KeyboardInterrupt"), "the interrupt of Python");
    expect(lines.filter((l) => ["0", "1", "2"].includes(l))).toHaveLength(0);
  });

  test.skipIf(!PYTHON)("C-5: a compound statement of Python written on one line waits for an empty line too: C-c C-c ends it without running it", { timeout: 60_000 }, async () => {
    evalTlisp("(run-python)");
    await until((lines) => lines.some((l) => l.includes("copyright")), "the banner of Python");
    await send("for i in range(3): print(i)");
    await sleep(700);
    // Python has the block and waits for a line with nothing on it: none of it ran; its prompts are lines of the transcript (SPEC-523, piece 2)
    expect(state().lines.slice(2)).toEqual([">>> ", "for i in range(3): print(i)", "... ", ""]);
    await press("C-c");
    await press("C-c");
    const lines = await until((ls) => ls.includes("KeyboardInterrupt"), "the interrupt of Python");
    expect(lines.filter((l) => ["0", "1", "2"].includes(l))).toHaveLength(0);
  });

  // ── C-6: Enter in the normal state ───────────────────────────────────────
  test("C-6: Enter in the normal state on a line of the transcript copies it to the input line, the cursor on the input, and sends nothing", { timeout: 60_000 }, async () => {
    start("echo.sh");
    await send("ab");
    await press("Escape");
    evalTlisp("(progn (cursor-move 0 0) t)");
    expect(state()).toMatchObject({ mode: "normal", line: 0, column: 0 });
    await press("Enter");
    expect(state()).toMatchObject({ mode: "normal", line: 2, column: 1, fixed: 2, lines: ["ab", "[ab]", "ab"] });
    await sleep(300);
    // nothing was sent: the program did not answer a second time, and the input is not a line of the transcript
    expect(state().lines).toEqual(["ab", "[ab]", "ab"]);
  });

  test("C-6: Enter in the normal state with the cursor on the input sends it", { timeout: 60_000 }, async () => {
    start("echo.sh");
    await send("ab");
    await press("Escape");
    evalTlisp("(progn (cursor-move 0 0) t)");
    await press("Enter");
    await press("Enter");
    const lines = await until((ls) => ls.filter((l) => l === "[ab]").length === 2, "the answer to the copied input");
    expect(lines).toEqual(["ab", "[ab]", "ab", "[ab]", ""]);
    expect(state()).toMatchObject({ mode: "normal", line: 4, column: 0, fixed: 4 });
  });

  test("C-6: a copy replaces what the input line held", { timeout: 60_000 }, async () => {
    start("echo.sh");
    await send("ab");
    await press("Escape");
    evalTlisp('(progn (editor-set-mode "insert") t)');
    await type("zzz");
    evalTlisp('(progn (editor-set-mode "normal") (cursor-move 1 0) t)');
    await press("Enter");
    expect(state().lines).toEqual(["ab", "[ab]", "[ab]"]);
    // the cursor is on the last character of the input in the normal state
    expect(state()).toMatchObject({ line: 2, column: 3 });
  });

  // ── C-7: a buffer of another mode is as before ───────────────────────────
  test("C-7: in a buffer of another mode Enter in the insert state inserts a newline, and C-j too, as before", { timeout: 60_000 }, async () => {
    evalTlisp('(progn (editor-set-mode "insert") (cursor-move 1 6) t)');
    await press("Enter");
    const before = state();
    expect(before.majorMode).not.toBe("comint-mode");
    expect(state()).toMatchObject({ majorMode: before.majorMode, mode: "insert", line: 2, column: 0, lines: ["first", "second", "", "third", ""] });
    await press("C-j");
    expect(state()).toMatchObject({ mode: "insert", line: 3, column: 0, lines: ["first", "second", "", "", "third", ""] });
  });

  test("C-7: in a buffer of another mode M-p, M-n and C-c C-c are bound to nothing, as before", { timeout: 60_000 }, async () => {
    await press("M-p");
    expect(status()).toBe("Unbound key: M-p");
    await press("M-n");
    expect(status()).toBe("Unbound key: M-n");
    await press("C-c");
    await press("C-c");
    expect(status()).toBe("Unbound key: C-c C-c");
    await press("i");
    await press("M-p");
    expect(status()).toBe("Unbound key in insert mode: M-p");
    await press("C-c");
    expect(status()).toBe("Unbound key: C-c");
  });

  test("C-7: the commands of the mode change nothing in a buffer that has no program, and the status line says so", { timeout: 60_000 }, async () => {
    evalTlisp("(comint-mode)");
    await press("Enter");
    expect(status()).toBe("Not a comint buffer");
    evalTlisp('(progn (editor-set-mode "insert") (cursor-move 1 3) t)');
    await press("Enter");
    expect(status()).toBe("Not a comint buffer");
    expect(state().lines).toEqual(["first", "second", "third", ""]);
    // the other keys of the mode say the same, by the one text of the module: the recall and the interrupt
    for (const state_ of ["insert", "normal"]) {
      evalTlisp(`(editor-set-mode "${state_}")`);
      await press("M-p");
      expect(status()).toBe("Not a comint buffer");
      await press("M-n");
      expect(status()).toBe("Not a comint buffer");
      await press("C-c");
      await press("C-c");
      expect(status()).toBe("Not a comint buffer");
    }
    expect(state().lines).toEqual(["first", "second", "third", ""]);
  });

  // ── C-9: what the program writes ─────────────────────────────────────────
  test("C-9: a change of a line of the transcript is refused: an insert, a delete, and a join of the input with the line above it", { timeout: 60_000 }, async () => {
    start("echo.sh");
    await send("ab");
    const refused = /are fixed and keep their text/;
    expect(String(either('(progn (cursor-move 0 0) (buffer-insert "x"))').left?.message)).toMatch(refused);
    expect(String(either('(buffer-delete-range 0 0 0 1)').left?.message)).toMatch(refused);
    expect(String(either('(buffer-delete-range 0 99 2 0)').left?.message)).toMatch(refused);
    // a line typed into a fixed line by the insert state is refused too
    evalTlisp('(progn (cursor-move 0 0) t)');
    await press("z");
    expect(status()).toMatch(refused);
    expect(state().lines).toEqual(["ab", "[ab]", ""]);
    // the input itself is text to edit
    evalTlisp('(progn (cursor-move (- (buffer-line-count) 1) 0) t)');
    await type("cd");
    await press("Backspace");
    expect(state().lines).toEqual(["ab", "[ab]", "c"]);
  });

  test("C-9: the last text a program writes without a line break is a line of its own, and the input line is empty under it", { timeout: 60_000 }, async () => {
    start("tail.sh");
    await until((ls) => ls.includes("tail"), "the text of the program");
    await until(() => true, "the end of the program", 1);
    const deadline = Date.now() + 10_000;
    while (evalTlisp("(comint-process-status (buffer-name))") !== "exited:0" && Date.now() < deadline) await sleep(25);
    expect(state()).toMatchObject({ line: 1, column: 0, fixed: 1, lines: ["tail", ""], process: "exited:0" });
  });

  test("C-9: a program started while another buffer is shown leaves that buffer shown, its cursor where it was", { timeout: 60_000 }, () => {
    evalTlisp(`(comint-run "sh" (list "${join(scripts!, "echo.sh")}") "${NAME}")`);
    expect(state()).toMatchObject({ buffer: "test", line: 1, column: 3 });
    expect(evalTlisp(`(buffer-keymap "${NAME}")`)).not.toBeNull();
  });

  // ── C-10: C-j ────────────────────────────────────────────────────────────
  test("C-10: C-j adds a line to the input, and Enter sends the input whole", { timeout: 60_000 }, async () => {
    evalTlisp('(comint-run "cat" (list) "*c908*")');
    show();
    await type("a");
    await press("C-j");
    expect(state()).toMatchObject({ mode: "insert", line: 1, column: 0, fixed: 0, lines: ["a", ""] });
    await type("bc");
    expect(state().lines).toEqual(["a", "bc"]);
    await press("Enter");
    // cat writes back the two lines it read
    const lines = await until((ls) => ls.length >= 4, "the answer of cat");
    expect(lines).toEqual(["a", "bc", "a", "bc", ""]);
    expect(state()).toMatchObject({ line: 4, column: 0, fixed: 4 });
  });

  test("C-10: a line that arrives goes above an input of several lines, and the cursor follows", { timeout: 60_000 }, async () => {
    start("late.sh");
    await send("ne");
    await type("x");
    await press("C-j");
    await type("yz");
    expect(state()).toMatchObject({ line: 3, column: 2, lines: ["ne", "[ne]", "x", "yz"] });
    const lines = await until((ls) => ls.includes("late"), "the late line of the program");
    expect(lines).toEqual(["ne", "[ne]", "late", "x", "yz"]);
    expect(state()).toMatchObject({ line: 4, column: 2, fixed: 3 });
  });

  // ── C-11: a program that exited ──────────────────────────────────────────
  // (The row that pinned "an empty input sends nothing" left this file: the user reversed that rule, and the rows
  // of the rule as it stands are in comint-empty-line-948.test.ts.)
  test("C-11: when the program has exited, Enter sends nothing and the status line says so", { timeout: 60_000 }, async () => {
    start("tail.sh");
    const deadline = Date.now() + 10_000;
    while (evalTlisp("(comint-process-status (buffer-name))") !== "exited:0" && Date.now() < deadline) await sleep(25);
    await type("ab");
    await press("Enter");
    expect(state().lines).toEqual(["tail", "ab"]);
    expect(status()).toBe("The program of this buffer has exited: nothing was sent");
    // on an empty input line the state of the program is said too: nothing is sent
    await press("Backspace");
    await press("Backspace");
    expect(state().lines).toEqual(["tail", ""]);
    await press("Enter");
    expect(state().lines).toEqual(["tail", ""]);
    expect(status()).toBe("The program of this buffer has exited: nothing was sent");
    await type("ab");
    // with the cursor on the transcript: nothing is sent, the status line says so, and the cursor is on the input
    evalTlisp("(progn (cursor-move 0 0) t)");
    await press("Enter");
    expect(state()).toMatchObject({ line: 1, column: 2, lines: ["tail", "ab"] });
    expect(status()).toBe("The program of this buffer has exited: nothing was sent");
  });

  test("C-12: what the section of the manual says of the keys of every buffer holds: in the normal state G then A come to the end of the input line, in the insert state", { timeout: 60_000 }, async () => {
    start("echo.sh");
    await send("ab");
    await press("Escape");
    evalTlisp("(progn (cursor-move 0 0) t)");
    await press("G");
    await press("A");
    expect(state()).toMatchObject({ mode: "insert", line: 2, column: 0 });
    await type("cd");
    expect(state().lines).toEqual(["ab", "[ab]", "cd"]);
  });

  test("the undo never takes back a line of the transcript: after a send, u in the normal state changes nothing", { timeout: 60_000 }, async () => {
    start("echo.sh");
    await send("ab");
    await press("Escape");
    await press("u");
    expect(state().lines).toEqual(["ab", "[ab]", ""]);
    expect(status()).not.toMatch(/fixed/);
  });
});
