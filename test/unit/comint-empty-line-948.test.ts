import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createEditorFixture, type EditorFixture } from "../helpers/editor-fixture.ts";
import type { Editor } from "../../src/editor/editor.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { valueToString } from "../../src/tlisp/values.ts";

/**
 * @file comint-empty-line-948.test.ts
 * @description `Enter` on an empty input line in a prompt buffer of a program sends the empty line when the program
 * waits on the input of its buffer (a REPL: a block of Python runs after one), and sends nothing in a console, where
 * each input line is one call. The empty line is not kept in the history. The rule is the program's, read through the
 * primitive `comint-sends-empty-line-p`.
 *
 * Every row runs in the editor of the process, with the bindings of the editor loaded, and presses the keys through
 * `handleKey` (the way of the rows of #908, `comint-prompt-908.test.ts`). The programs are Python (those rows are
 * skipped where `python3` is not installed) and scripts of `sh` the file writes in a folder of its own; the console of
 * a program other than `gh` runs a stand-in that writes each call it receives to a file of its own. The row through
 * the REAL client is in `comint-prompt-client-908.test.ts` (`C-9 (#948)`), and the console of `gh` is read by the row
 * of C-2 of `gh-console-909.test.ts` that guards what must not change.
 */

const PYTHON = Bun.which("python3");
const NAME = "*c948*";
const CONSOLE = "*c948-console*";
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const PRIVATE_HOME = "c948-home-";
const PRIVATE_SCRIPTS = "c948-scripts-";
const previousHome = process.env.HOME;

/** A REPL of `sh`: it answers each line it reads with that line in brackets (an empty line with `[]`). */
const ECHO = "#!/bin/sh\nwhile IFS= read -r l; do echo \"[$l]\"; done\n";
/** The stand-in of a program a console runs by line: it answers each word it is given and writes each call to its file. */
const STAND_IN = `#!/bin/sh
echo call >> "$0.log"
for a in "$@"; do echo "arg:$a" >> "$0.log"; done
for a in "$@"; do printf 'arg:%s\\n' "$a"; done
`;

/** A folder of this file under the temp folder of the run, removed after its operand was READ (docs/learnings.md). */
function removePrivate(path: string | undefined, prefix: string): void {
  if (path === undefined) return;
  const real = realpathSync(path);
  const expected = join(realpathSync(tmpdir()), prefix);
  if (!real.startsWith(expected) || real.length <= expected.length) throw new Error(`kept: not a private folder of this file: ${path}`);
  rmSync(real, { recursive: true, force: true });
}

describe("Enter on an empty input line in a prompt buffer of a program sends the empty line", () => {
  let fixture: EditorFixture;
  let editor: Editor;
  let home: string | undefined;
  let scripts: string | undefined;
  let standIn = "";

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
  const show = (name: string): void => { evalTlisp(`(progn (buffer-switch "${name}") (editor-set-mode "insert") (cursor-move (- (buffer-line-count) 1) 0) t)`); };
  /** A REPL of `sh` is started through the primitive, as the starters do, and its buffer is shown. */
  const start = (): void => {
    evalTlisp(`(comint-run "sh" (list "${join(scripts!, "echo.sh")}") "${NAME}")`);
    show(NAME);
  };
  /** A console of the stand-in is opened through the primitive, as `gh` opens the console of `gh`, and its buffer is shown. */
  const openConsole = (name: string = CONSOLE): void => {
    evalTlisp(`(comint-console "${standIn}" (list) "${name}" "${home}")`);
    show(name);
  };
  /** What the row reads of the buffer shown: its name, the state of the editor, the cursor, the count of the fixed lines, the lines of the buffer and the status line. */
  const state = (): { buffer: string; mode: string; line: number; column: number; fixed: number; lines: string[]; status: string; process: string | null } => {
    const a = evalTlisp("(list (buffer-name) (editor-mode) (cursor-line) (cursor-column) (buffer-fixed-lines) (buffer-lines) (editor-status) (comint-process-status (buffer-name)))") as unknown[];
    return { buffer: String(a[0]), mode: String(a[1]), line: Number(a[2]), column: Number(a[3]), fixed: Number(a[4]), lines: a[5] as string[], status: String(a[6] ?? ""), process: (a[7] as string | null) ?? null };
  };
  const lines = (): string[] => evalTlisp("(buffer-lines)") as string[];
  /** Waits until PREDICATE holds of the lines of the buffer shown; fails the row with what the buffer holds when it never does. */
  const until = async (predicate: (lines: string[]) => boolean, what: string, deadlineMs = 15_000): Promise<string[]> => {
    const startAt = Date.now();
    for (;;) {
      const now = lines();
      if (predicate(now)) return now;
      if (Date.now() - startAt > deadlineMs) throw new Error(`timed out waiting for ${what}: the buffer holds ${JSON.stringify(now)}; the process is ${JSON.stringify(evalTlisp("(comint-process-status (buffer-name))"))}; the status line says ${JSON.stringify(state().status)}`);
      await sleep(25);
    }
  };
  /** Sends INPUT from the insert state: it is typed and Enter is pressed; answers with the lines of the buffer once it has one line more than before. */
  const send = async (input: string): Promise<string[]> => {
    const before = (evalTlisp("(buffer-line-count)")) as number;
    await type(input);
    await press("Enter");
    return until((ls) => ls.length > before, `a line under ${JSON.stringify(input)}`);
  };
  /**
   * M-x run-python: the buffer of Python is shown in the insert state. Answers the count of the fixed lines once the first
   * prompt of Python is on the screen: the lines of the banner and that prompt, which are the lines of the transcript
   * before the first input. The prompts are lines of the transcript (SPEC-523, piece 2): each comes a short pause after
   * what Python wrote before it.
   */
  const runPython = async (): Promise<number> => {
    evalTlisp("(run-python)");
    await until((ls) => ls.some((l) => l.includes("copyright")) && ls.includes(">>> "), "the banner of Python and its first prompt");
    return (evalTlisp("(buffer-fixed-lines)")) as number;
  };
  /** Waits until the buffer holds COUNT prompts of Python (`>>> `); answers the lines. */
  const prompts = (count: number): Promise<string[]> => until((ls) => ls.filter((l) => l === ">>> ").length >= count, `${count} prompts of Python`);
  /**
   * Types each line of the block and presses Enter after it: each becomes a line of the transcript under the banner, and
   * the prompt of the block (`... `) that Python writes after it is awaited, as a user does before typing the next line.
   */
  const typeBlock = async (block: string[], banner: number): Promise<void> => {
    for (const [i, line] of block.entries()) {
      await type(line);
      await press("Enter");
      await until((ls) => ls.slice(banner).includes(line) && ls.slice(banner).filter((l) => l === "... ").length === i + 1, `the line ${JSON.stringify(line)} of the transcript and the prompt of the block under it`);
    }
  };
  /** Waits until the buffer holds the three lines Python writes for `range(3)`; answers the lines. */
  const blockRan = (): Promise<string[]> => until((ls) => ls.filter((l) => ["0", "1", "2"].includes(l)).length === 3, "the block run by Python");
  /** What the stand-in of the console received: its calls, each the words of a line. */
  const calls = (): string[][] => {
    const log = `${standIn}.log`;
    if (!existsSync(log)) return [];
    return readFileSync(log, "utf8").split("call\n").slice(1).map((call) => call.split("\n").filter((l) => l !== "").map((l) => l.replace(/^arg:/, "")));
  };

  beforeEach(async () => {
    // a private HOME, made BEFORE the editor: nothing under the HOME of the account is read (a REPL keeps a history file there)
    home = mkdtempSync(join(tmpdir(), PRIVATE_HOME));
    process.env.HOME = home;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    scripts = mkdtempSync(join(tmpdir(), PRIVATE_SCRIPTS));
    writeFileSync(join(scripts, "echo.sh"), ECHO, { mode: 0o755 });
    // the stand-in stands OUTSIDE the private HOME: the console is given its path, and the PATH of the editor is not touched
    standIn = join(scripts, "console-stand-in");
    writeFileSync(standIn, STAND_IN, { mode: 0o755 });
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
      removePrivate(home, PRIVATE_HOME);
      removePrivate(scripts, PRIVATE_SCRIPTS);
      home = undefined; scripts = undefined; standIn = "";
    }
  }, 60_000);

  // ── C-1: the empty line is sent to a program that waits on its input ─────
  test.skipIf(!PYTHON)("C-1: in the Python prompt, for i in range(3):, Enter, a line indented, Enter, Enter: the block runs; the empty line is a line of the transcript, and the cursor is on the input line under the answer", { timeout: 60_000 }, async () => {
    const banner = await runPython();
    await typeBlock(["for i in range(3):", "    print(i)"], banner);
    // the row proves its setup: Python has the block and waits for a line with nothing on it; none of it ran
    expect(lines().slice(banner)).toEqual(["for i in range(3):", "... ", "    print(i)", "... ", ""]);
    await press("Enter"); // the input line is empty
    await blockRan();
    const ran = await prompts(2);
    // the empty line is a line of the transcript, between the prompt of the block and the answer; the prompt of Python is under the answer
    expect(ran.slice(banner)).toEqual(["for i in range(3):", "... ", "    print(i)", "... ", "", "0", "1", "2", ">>> ", ""]);
    expect(state()).toMatchObject({ buffer: "*python-repl*", mode: "insert", line: banner + 9, column: 0, fixed: banner + 9, process: "running" });
    expect(state().status).not.toMatch(/Failed|fixed|Unbound|rror/);
  });

  test.skipIf(!PYTHON)("C-1: a def block written over two lines is defined by the empty line, and the call after it is answered: def f():, Enter, an indented line, Enter, Enter, f(), Enter: 7 is under the call", { timeout: 60_000 }, async () => {
    const banner = await runPython();
    await typeBlock(["def f():", "    return 7"], banner);
    await press("Enter"); // the input line is empty
    await prompts(2); // the block is defined: Python asks again
    await type("f()");
    await press("Enter");
    await until((ls) => ls.slice(banner).includes("7"), "the answer of Python to the call");
    expect((await prompts(3)).slice(banner)).toEqual(["def f():", "... ", "    return 7", "... ", "", ">>> ", "f()", "7", ">>> ", ""]);
    expect(state()).toMatchObject({ mode: "insert", line: banner + 9, column: 0, fixed: banner + 9 });
  });

  test.skipIf(!PYTHON)("C-1: a compound statement of Python written on one line runs after Enter on the empty input line", { timeout: 60_000 }, async () => {
    const banner = await runPython();
    await typeBlock(["for i in range(3): print(i)"], banner);
    await press("Enter"); // the input line is empty
    await blockRan();
    const ran = await prompts(2);
    expect(ran.slice(banner)).toEqual(["for i in range(3): print(i)", "... ", "", "0", "1", "2", ">>> ", ""]);
  });

  test("C-1: in a REPL of sh, Enter on an empty input line in the insert state sends the empty line: it becomes a line of the transcript, the answer of the program is under it, and a new empty input line opens with the cursor at its start", { timeout: 60_000 }, async () => {
    start();
    await send("one");
    await press("Enter"); // the input line is empty
    // the program answers the empty line it read with `[]`
    const ran = await until((ls) => ls.includes("[]"), "the answer of the program to the empty line");
    expect(ran).toEqual(["one", "[one]", "", "[]", ""]);
    expect(state()).toMatchObject({ buffer: NAME, mode: "insert", line: 4, column: 0, fixed: 4, process: "running" });
    expect(state().status).not.toMatch(/Failed|fixed|Unbound|rror/);
  });

  test("C-1: in the normal state, Enter with the cursor on the empty input line sends the empty line too, and the editor stays in the normal state", { timeout: 60_000 }, async () => {
    start();
    await send("one");
    await press("Escape");
    // the row proves its setup: the normal state, the cursor on the empty input line
    expect(state()).toMatchObject({ mode: "normal", line: 2, column: 0, lines: ["one", "[one]", ""] });
    await press("Enter");
    const ran = await until((ls) => ls.includes("[]"), "the answer of the program to the empty line");
    expect(ran).toEqual(["one", "[one]", "", "[]", ""]);
    expect(state()).toMatchObject({ mode: "normal", line: 4, column: 0, fixed: 4 });
  });

  // ── C-2: the history ─────────────────────────────────────────────────────
  test.skipIf(!PYTHON)("C-2: the empty line is not kept in the history: after the block ran, M-p gives the lines of the block and never the empty line, and the input typed before comes back after the last", { timeout: 60_000 }, async () => {
    const banner = await runPython();
    await typeBlock(["for i in range(3):", "    print(i)"], banner);
    await press("Enter"); // the input line is empty
    // the row proves its setup: the empty line reached Python (the block ran), so a line was sent
    await blockRan();
    await type("x");
    const input = (): string[] => state().lines.slice(state().fixed);
    await press("M-p");
    expect(input()).toEqual(["    print(i)"]);
    await press("M-p");
    expect(input()).toEqual(["for i in range(3):"]);
    // before the first input of the history nothing changes: the empty line is not an input before it
    await press("M-p");
    expect(input()).toEqual(["for i in range(3):"]);
    await press("M-n");
    expect(input()).toEqual(["    print(i)"]);
    // after the last input the input typed before the first M-p comes back: no empty input stands between
    await press("M-n");
    expect(input()).toEqual(["x"]);
    await press("M-n");
    expect(input()).toEqual(["x"]);
  });

  test("C-2: a line of spaces only is not an empty input: it is sent as it is, the program answers it, and it is an input of the history (a row that guards what must not change)", { timeout: 60_000 }, async () => {
    start();
    await type("  ");
    expect(state().lines).toEqual(["  "]);
    await press("Enter");
    const sent = await until((ls) => ls.includes("[  ]"), "the answer of the program to the line of spaces");
    expect(sent).toEqual(["  ", "[  ]", ""]);
    await press("M-p");
    expect(state()).toMatchObject({ mode: "insert", line: 2, column: 2, lines: ["  ", "[  ]", "  "] });
    await press("M-p"); // before the first input: nothing changes
    expect(state().lines.slice(-1)).toEqual(["  "]);
  });

  // ── C-3: a console ───────────────────────────────────────────────────────
  test("C-3: in a console of another program, Enter on an empty input line runs nothing: the buffer, the calls and the history are as they were (a row that guards what must not change)", { timeout: 60_000 }, async () => {
    openConsole();
    await press("Enter"); // the input line is empty
    await sleep(300);
    expect(state()).toMatchObject({ buffer: CONSOLE, mode: "insert", line: 0, column: 0, fixed: 0, lines: [""], process: "running" });
    expect(calls()).toEqual([]);
    // the row proves its door: a line runs the program (the line sent is one line more by itself; the answer comes after)
    await send("one");
    await until((ls) => ls.includes("arg:one"), "the answer of the console to the line");
    expect(state().lines).toEqual(["one", "arg:one", ""]);
    expect(calls()).toEqual([["one"]]);
    await press("Enter"); // the input line is empty again
    await sleep(300);
    expect(state().lines).toEqual(["one", "arg:one", ""]);
    expect(calls()).toEqual([["one"]]);
    await press("M-p");
    expect(state().lines.slice(-1)).toEqual(["one"]);
    await press("M-p");
    expect(state().lines.slice(-1)).toEqual(["one"]);
  });

  // ── C-4: the rule is the program's, read through one door ────────────────
  test("C-4: the primitive comint-sends-empty-line-p takes one string and answers t for a buffer comint-run made, and nil for a console, for a buffer that is not of comint and for a name that is misspelled; a wrong count and a wrong type are refused", { timeout: 60_000 }, () => {
    start();
    openConsole();
    expect([
      evalTlisp(`(comint-sends-empty-line-p "${NAME}")`),
      evalTlisp(`(comint-sends-empty-line-p "${CONSOLE}")`),
      evalTlisp('(comint-sends-empty-line-p "test")'),
      evalTlisp('(comint-sends-empty-line-p "no-such-buffer")'),
    ]).toEqual([true, false, false, false]);
    const refused = (code: string): string => String(either(code).left?.message);
    expect(refused("(comint-sends-empty-line-p)")).toBe("comint-sends-empty-line-p requires exactly 1 argument");
    expect(refused(`(comint-sends-empty-line-p "${NAME}" "${CONSOLE}")`)).toBe("comint-sends-empty-line-p requires exactly 1 argument");
    expect(refused("(comint-sends-empty-line-p 1)")).toBe("comint-sends-empty-line-p requires a string for argument at position 1");
  });

  test("C-4: the rule is the program's and is not read in the name of the buffer: a REPL named *gh* sends the empty line, and a console named *python-repl* sends nothing", { timeout: 60_000 }, async () => {
    // a REPL of sh under the name of the console of gh
    evalTlisp(`(comint-run "sh" (list "${join(scripts!, "echo.sh")}") "*gh*")`);
    show("*gh*");
    await press("Enter"); // the input line is empty
    const ran = await until((ls) => ls.includes("[]"), "the answer of the program to the empty line");
    expect(ran).toEqual(["", "[]", ""]);
    // a console under the name of the REPL of Python
    openConsole("*python-repl*");
    await press("Enter"); // the input line is empty
    await sleep(300);
    expect(state()).toMatchObject({ buffer: "*python-repl*", mode: "insert", line: 0, column: 0, lines: [""] });
    expect(calls()).toEqual([]);
  });

  // ── C-5: the papers say what the code does ───────────────────────────────
  test("C-5: the manual says the rule: the section of the prompt buffer of a program says that RET on an empty input line sends the empty line and that a block of Python runs after it, the section of the console says that an empty line runs nothing, and no sentence of the manual says that an empty input of a prompt buffer sends nothing", { timeout: 60_000 }, () => {
    const manual = readFileSync(join(import.meta.dir, "../../docs/tmax/tmax.texinfo"), "utf8");
    const section = (from: string, to: string): string => {
      const a = manual.indexOf(from);
      const b = manual.indexOf(to, a + 1);
      expect([a > 0, b > a]).toEqual([true, true]);
      return manual.slice(a, b);
    };
    // one space for every run of blanks: a sentence of the manual is compared word by word, not line by line
    const flat = (text: string): string => text.replace(/\s+/g, " ");
    const prompt = flat(section("@node The Prompt Buffer of a Program", "@node The GitHub Console"));
    const console_ = flat(section("@node The GitHub Console", "@node Pages of Help"));
    expect(prompt).toContain("press @kbd{RET} on the empty input line, and the block runs");
    expect(prompt).toContain("On an empty input line, @kbd{RET} sends an empty line");
    expect(prompt).toContain("In a console (@ref{The GitHub Console}) an empty input line runs nothing");
    expect(console_).toContain("An empty line runs nothing.");
    // the two sentences that said the other rule are gone, from the whole manual
    expect(flat(manual)).not.toContain("An empty input sends nothing.");
    expect(flat(manual)).not.toContain("so such a block does not run from this buffer");
  });

  test("C-5: the reference of T-Lisp has ONE entry of comint-sends-empty-line-p and each line of its examples gives what it says; the entry of comint-send says that the empty line the command sends is not kept", { timeout: 60_000 }, () => {
    const reference = readFileSync(join(import.meta.dir, "../../docs/tmax/tlisp.texinfo"), "utf8");
    const head = "@deffn Function comint-sends-empty-line-p name\n";
    const at = reference.indexOf(head);
    expect(reference.split(head).length - 1, "the entries of comint-sends-empty-line-p").toBe(1);
    const entry = reference.slice(at, reference.indexOf("@end deffn", at));
    // the entry says where the rule lives
    const flat = entry.replace(/\s+/g, " ");
    expect(flat).toContain("a program that @code{comint-run} started");
    expect(flat).toContain("a console that @code{comint-console} opened");
    // its examples: a line that holds an expectation gives it; a line alone sets something up and must not fail
    const example = entry.slice(entry.indexOf("@example"), entry.indexOf("@end example"));
    const withoutMarks = (text: string): string => text.replace(/@(code|var)\{([^}]*)\}/g, "$2");
    const read: string[] = [];
    for (const raw of example.split("\n").slice(1)) {
      const line = withoutMarks(raw.trim());
      if (line === "") continue;
      const checked = /^(.*?)\s*;\s*=>\s*(.*)$/.exec(line);
      const answer = either(checked ? checked[1]! : line);
      if (checked === null) { expect([line, answer._tag]).toEqual([line, "Right"]); continue; }
      const said = checked[2]!;
      const error = /^error "(.*)"$/.exec(said);
      if (error) { expect([line, answer._tag, answer.left?.message]).toEqual([line, "Left", error[1]]); read.push(line); continue; }
      // the expectation is what the printer of the REPL writes for the value (t and nil for the two booleans)
      expect([line, answer._tag, answer._tag === "Right" ? valueToString(answer.right!) : undefined]).toEqual([line, "Right", said]);
      read.push(line);
    }
    // the row proves its setup: the examples were read, and each calls the name of the entry
    expect(read.length).toBeGreaterThan(3);
    expect(read.filter((line) => line.includes("(comint-sends-empty-line-p")).length).toBe(read.length);
    // the entry of comint-send: the empty line the command sends is not an input either
    const sendAt = reference.indexOf("@deffn Function comint-send name data &optional not-an-input");
    expect(sendAt).toBeGreaterThan(0);
    const send = reference.slice(sendAt, reference.indexOf("@end deffn", sendAt)).replace(/\s+/g, " ");
    expect(send).toContain("the empty line that @code{comint-send-input} sends on an empty input line");
  });

  test("C-5: the docstring of comint-send-input says the rule of an empty input line", { timeout: 60_000 }, () => {
    const page = evalTlisp('(describe-function-data "comint-send-input")') as { docstring?: string } | null;
    expect(page).not.toBeNull();
    const doc = String(page?.docstring);
    expect(doc).toContain("On an empty input line what is sent is the program's");
    expect(doc).toContain("an empty line to a program that waits on its input");
    expect(doc).toContain("nothing to a console where a line is one call");
    expect(doc).toContain("An empty line is not kept in the history.");
    // the sentence that said the other rule is gone
    expect(doc).not.toContain("An empty input sends nothing.");
  });
});
