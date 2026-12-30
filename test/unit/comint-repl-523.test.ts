import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createEditorFixture, type EditorFixture } from "../helpers/editor-fixture.ts";
import type { Editor } from "../../src/editor/editor.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { valueToString } from "../../src/tlisp/values.ts";

/**
 * @file comint-repl-523.test.ts
 * @description A REPL on a pipe (#523). `M-x run-node` without a file starts a REPL of Node (`node -i`), so its
 * buffer is not empty. The end of the input of a program is a real end of file: the pipe it reads is closed
 * (`comint-send-eof`), a REPL ends by itself, and nothing more can be written to the program. `comint-eof`, bound to
 * `C-d` in the insert state of `comint-mode`, sends it from an empty input line; in a console it runs nothing.
 * `comint-send` answers `t` when it wrote the text and `nil` when it did not.
 *
 * Every row runs in the editor of the process, with the bindings of the editor loaded, and presses the keys through
 * `handleKey` (the way of the rows of #908 and #948). The programs are Node (those rows are skipped where `node` is
 * not installed), Python (skipped where `python3` is not installed) and scripts of `sh` the file writes in a folder
 * of its own; a console of a program other than `gh` runs a stand-in that writes each call it receives to a file of
 * its own. The row through the REAL client is in `comint-prompt-client-908.test.ts` (`C-7 (#523)`).
 */

const NODE = Bun.which("node");
const PYTHON = Bun.which("python3");
const NAME = "*c523*";
const CONSOLE = "*c523-console*";
const DONE = "*c523-done*";
const NODE_REPL = "*node-repl*";
const PYTHON_REPL = "*python-repl*";
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const PRIVATE_HOME = "c523-home-";
const PRIVATE_SCRIPTS = "c523-scripts-";
const previousHome = process.env.HOME;

/** A REPL of `sh`: it answers each line it reads with that line in brackets (an empty line with `[]`), and ends when its input ends. */
const ECHO = "#!/bin/sh\nwhile IFS= read -r l; do echo \"[$l]\"; done\n";
/** A program of comint that writes forty lines, then answers each line it reads with that line in brackets. */
const FORTY = "#!/bin/sh\ni=0\nwhile [ \"$i\" -lt 40 ]; do echo \"line $i\"; i=$((i + 1)); done\nwhile IFS= read -r l; do echo \"[$l]\"; done\n";
/** The stand-in of a program a console runs by line: it answers each word it is given and writes each call to its file. */
const STAND_IN = `#!/bin/sh
echo call >> "$0.log"
for a in "$@"; do echo "arg:$a" >> "$0.log"; done
for a in "$@"; do printf 'arg:%s\\n' "$a"; done
`;
/** What the status line says when the end of the input was sent. */
const END_SENT = "The end of the input is sent to the program of this buffer";
/** What it says when C-d was pressed with text on the input line. */
const NOT_EMPTY = "The end of the input is sent from an empty input line";
/** The answer of Node to an expression: on a pipe Node writes the result after a prefix (`> ` on v24); the prefix is not pinned. */
const result = (text: string) => expect.stringMatching(new RegExp(`^(> )?${text}$`));
const isResult = (line: string, text: string): boolean => new RegExp(`^(> )?${text}$`).test(line);

/** A folder of this file under the temp folder of the run, removed after its operand was READ (docs/learnings.md). */
function removePrivate(path: string | undefined, prefix: string): void {
  if (path === undefined) return;
  const real = realpathSync(path);
  const expected = join(realpathSync(tmpdir()), prefix);
  if (!real.startsWith(expected) || real.length <= expected.length) throw new Error(`kept: not a private folder of this file: ${path}`);
  rmSync(real, { recursive: true, force: true });
}

describe("A REPL on a pipe: run-node is a REPL, and the end of the input of a program is a real end of file", () => {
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
  /** A program that reads nothing of its input and stays running, in the buffer NAME. */
  const startDeaf = (): void => {
    evalTlisp(`(comint-run "sleep" (list "30") "${NAME}")`);
    show(NAME);
  };
  /** A console of the stand-in is opened through the primitive, as `gh` opens the console of gh, and its buffer is shown. */
  const openConsole = (name: string = CONSOLE): void => {
    evalTlisp(`(comint-console "${standIn}" (list) "${name}" "${home}")`);
    show(name);
  };
  /** What the row reads of the buffer shown: its name, the state of the editor, the cursor, the count of the fixed lines, the lines of the buffer, the status line and the state of the program. */
  const state = (): { buffer: string; mode: string; line: number; column: number; fixed: number; lines: string[]; status: string; process: string | null } => {
    const a = evalTlisp("(list (buffer-name) (editor-mode) (cursor-line) (cursor-column) (buffer-fixed-lines) (buffer-lines) (editor-status) (comint-process-status (buffer-name)))") as unknown[];
    return { buffer: String(a[0]), mode: String(a[1]), line: Number(a[2]), column: Number(a[3]), fixed: Number(a[4]), lines: a[5] as string[], status: String(a[6] ?? ""), process: (a[7] as string | null) ?? null };
  };
  const lines = (): string[] => evalTlisp("(buffer-lines)") as string[];
  const processOf = (name: string): string | null => (evalTlisp(`(comint-process-status "${name}")`) as string | null) ?? null;
  /** Waits until PREDICATE holds of the lines of the buffer shown; fails the row with what the buffer holds when it never does. */
  const until = async (predicate: (lines: string[]) => boolean, what: string, deadlineMs = 15_000): Promise<string[]> => {
    const startAt = Date.now();
    for (;;) {
      const now = lines();
      if (predicate(now)) return now;
      if (Date.now() - startAt > deadlineMs) throw new Error(`timed out waiting for ${what}: the buffer holds ${JSON.stringify(now)}; the process is ${JSON.stringify(processOf(String(state().buffer)))}; the status line says ${JSON.stringify(state().status)}`);
      await sleep(25);
    }
  };
  /** Waits until the program of the buffer NAME has exited; answers what the status says. */
  const untilExited = async (name: string): Promise<string> => {
    const startAt = Date.now();
    for (;;) {
      const now = processOf(name);
      if (now !== null && now.startsWith("exited:")) return now;
      if (Date.now() - startAt > 15_000) throw new Error(`timed out waiting for the exit of the program of ${name}: it is ${JSON.stringify(now)}`);
      await sleep(25);
    }
  };
  /** Sends INPUT from the insert state: it is typed and Enter is pressed; answers the lines of the buffer once it has one line more than before. */
  const send = async (input: string): Promise<string[]> => {
    const before = (evalTlisp("(buffer-line-count)")) as number;
    await type(input);
    await press("Enter");
    return until((ls) => ls.length > before, `a line under ${JSON.stringify(input)}`);
  };
  /** The command comint-eof in the buffer shown, as M-x runs it (round 2: it is a declared command; the row C-3 of M-x reads the table the prompt reads). Its answer is the text the status line was given: the rows read the status line. */
  const eof = (): unknown => evalTlisp("(comint-eof)");
  /** The input line of the buffer shown. */
  const input = (): string[] => state().lines.slice(state().fixed);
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
    writeFileSync(join(scripts, "forty.sh"), FORTY, { mode: 0o755 });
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

  // ── C-1: run-node without a file is a REPL ───────────────────────────────
  test.skipIf(!NODE)("C-1: M-x run-node without a file starts a REPL of Node: its banner is in the buffer with the cursor on the input line under it, the editor in the insert state, and the program running", { timeout: 60_000 }, async () => {
    evalTlisp("(run-node)");
    expect(state().buffer).toBe(NODE_REPL);
    await until((ls) => ls.some((l) => l.startsWith("Welcome to Node.js")) && ls.some((l) => l.includes(".help")), "the banner of Node");
    const s = state();
    // the banner is the transcript, and the cursor followed it: on the line after its last line, at column 0; never on line 0
    expect(s.line).toBe(s.lines.length - 1);
    expect(s.column).toBe(0);
    expect(s.fixed).toBe(s.lines.length - 1);
    expect(s.fixed).toBeGreaterThan(0);
    expect(s.mode).toBe("insert");
    expect(s.process).toBe("running");
    expect(s.status).not.toMatch(/Failed|fixed|Unbound|rror/);
  });

  test.skipIf(!NODE)("C-1: 1+1, Enter: the answer 2 is in the buffer under the input and a new empty input line is under it with the cursor at its start; x = 5 then x is answered by 5: the REPL keeps what was defined", { timeout: 60_000 }, async () => {
    evalTlisp("(run-node)");
    // the prompt of Node (`> `) is on a line of its own above the input (SPEC-523, piece 2): it is awaited, and it is the last line of the banner
    await until((ls) => ls.some((l) => l.includes(".help")) && ls.includes("> "), "the banner of Node and its first prompt");
    const banner = (evalTlisp("(buffer-fixed-lines)")) as number;
    expect(banner).toBeGreaterThan(0);
    const prompts = (ls: string[]): number => ls.filter((l) => l === "> ").length;
    await type("1+1");
    await press("Enter");
    const first = await until((ls) => ls.slice(banner).some((l) => isResult(l, "2")) && prompts(ls) >= 2, "the answer of Node to 1+1 and its prompt under it");
    expect(first.slice(banner)).toEqual(["1+1", result("2"), "> ", ""]);
    // an assignment is answered by Node too: the row pins that one line answers it, not its text
    await type("x = 5");
    await press("Enter");
    await until((ls) => prompts(ls) >= 3, "the answer of Node to x = 5 and its prompt under it");
    await type("x");
    await press("Enter");
    const third = await until((ls) => ls.slice(banner + 7).some((l) => isResult(l, "5")) && prompts(ls) >= 4, "the answer of Node to x and its prompt under it");
    expect(third.slice(banner)).toEqual(["1+1", result("2"), "> ", "x = 5", expect.any(String), "> ", "x", result("5"), "> ", ""]);
    expect(state()).toMatchObject({ buffer: NODE_REPL, mode: "insert", line: banner + 9, column: 0, fixed: banner + 9, process: "running" });
    expect(state().status).not.toMatch(/Failed|fixed|Unbound|rror/);
  });

  test.skipIf(!NODE)("C-1: run-node with a file runs the file, and the program exits with its code, as before (a row that guards what must not change)", { timeout: 60_000 }, async () => {
    const file = join(scripts!, "ran.js");
    writeFileSync(file, 'console.log("ran the file");\n');
    evalTlisp(`(run-node "${file}")`);
    const ran = await until((ls) => ls.includes("ran the file"), "the line the file prints");
    expect(ran).toEqual(["ran the file", ""]);
    expect(state().buffer).toBe("*node:ran.js*");
    expect(await untilExited("*node:ran.js*")).toBe("exited:0");
  });

  // ── C-2: the primitive ───────────────────────────────────────────────────
  test("C-2: the primitive comint-send-eof takes one string and answers sent for a program whose input is open, closed the second time, exited for a program that has exited, console for a console, and nil for a buffer that is not of comint; a wrong count and a wrong type are refused", { timeout: 60_000 }, async () => {
    start();
    openConsole();
    evalTlisp(`(comint-run "sh" (list "-c" "exit 3") "${DONE}")`);
    expect(await untilExited(DONE)).toBe("exited:3");
    expect([
      evalTlisp(`(comint-send-eof "${NAME}")`),
      evalTlisp(`(comint-send-eof "${NAME}")`),
      evalTlisp(`(comint-send-eof "${DONE}")`),
      evalTlisp(`(comint-send-eof "${CONSOLE}")`),
      evalTlisp('(comint-send-eof "test")'),
      evalTlisp('(comint-send-eof "no-such-buffer")'),
    ]).toEqual(["sent", "closed", "exited", "console", null, null]);
    const refused = (code: string): string => String(either(code).left?.message);
    expect(refused("(comint-send-eof)")).toBe("comint-send-eof requires exactly 1 argument");
    expect(refused(`(comint-send-eof "${NAME}" "${CONSOLE}")`)).toBe("comint-send-eof requires exactly 1 argument");
    expect(refused("(comint-send-eof 1)")).toBe("comint-send-eof requires a string for argument at position 1");
  });

  // ── C-3: the end of the input ends a REPL ────────────────────────────────
  test("C-3: comint-eof is a command of M-x: the table the prompt of M-x reads (callable-command-details t) names it, with its docstring (round 2, finding 1)", { timeout: 60_000 }, () => {
    const table = evalTlisp("(callable-command-details t)") as { name: string; documentation: string }[];
    // the row proves its door: the table is that of the commands of M-x
    expect(table.map((d) => d.name)).toContain("run-node");
    expect(table.length).toBeGreaterThan(300);
    const entry = table.find((d) => d.name === "comint-eof");
    expect(entry).toBeDefined();
    // with its docstring (round 3, finding 4): the first sentence of the documentation of the table is the first sentence of the docstring
    const docstring = String((evalTlisp('(describe-function-data "comint-eof")') as { docstring?: string } | null)?.docstring);
    const firstSentence = (text: string): string => /^(.+?[.!?])(?:\s|$)/.exec(text)?.[1] ?? "";
    expect(firstSentence(entry!.documentation)).toBe(firstSentence(docstring));
    expect(firstSentence(docstring)).not.toBe("");
  });

  test.skipIf(!PYTHON)("C-3: M-x comint-eof on an empty input line of the Python prompt ends Python by itself: the status line says that the end was sent, the program is exited:0, the command writes no byte in the buffer, and the history keeps nothing of it", { timeout: 60_000 }, async () => {
    evalTlisp("(run-python)");
    await until((ls) => ls.some((l) => l.includes("copyright")), "the banner of Python");
    await send("1+1");
    await until((ls) => ls.includes("2"), "the answer of Python to 1+1");
    expect(processOf(PYTHON_REPL)).toBe("running");
    // the row proves its setup: the input line is empty
    expect(input()).toEqual([""]);
    eof();
    expect(state().status).toContain(END_SENT);
    expect(await untilExited(PYTHON_REPL)).toBe("exited:0");
    expect(lines().some((l) => l.includes("\x04"))).toBe(false);
    // the history holds the one input that was sent, and nothing of the end of the input
    await press("M-p");
    expect(input()).toEqual(["1+1"]);
    await press("M-p");
    expect(input()).toEqual(["1+1"]);
  });

  test.skipIf(!NODE)("C-3: in the REPL of Node that run-node started, M-x comint-eof on the empty input line ends it: the status line says that the end was sent and the program is exited:0", { timeout: 60_000 }, async () => {
    evalTlisp("(run-node)");
    await until((ls) => ls.some((l) => l.includes(".help")), "the banner of Node");
    expect(input()).toEqual([""]);
    eof();
    expect(state().status).toContain(END_SENT);
    expect(await untilExited(NODE_REPL)).toBe("exited:0");
  });

  test("C-3: a program that reads nothing of its input stays running after the end of its input was sent, and its input is closed", { timeout: 60_000 }, async () => {
    startDeaf();
    expect(processOf(NAME)).toBe("running");
    eof();
    expect(state().status).toContain(END_SENT);
    await sleep(1200);
    expect(processOf(NAME)).toBe("running");
    expect(evalTlisp(`(comint-send-eof "${NAME}")`)).toBe("closed");
  });

  test("C-3: comint-eof when the program has exited, when the end was sent before, and in a buffer that is not of comint: nothing is sent, and the status line says which", { timeout: 60_000 }, async () => {
    // a buffer that is not of comint
    evalTlisp('(progn (buffer-switch "test") t)');
    expect(eof()).toBe("Not a comint buffer");
    expect(state().status).toContain("Not a comint buffer");
    // the end was sent before: the program still runs, and nothing is sent again
    startDeaf();
    eof();
    expect(state().status).toContain(END_SENT);
    eof();
    expect(state().status).toContain("was sent to the program of this buffer already");
    expect(processOf(NAME)).toBe("running");
    // the program has exited
    start();
    await send("one");
    await until((ls) => ls.includes("[one]"), "the answer of the program");
    expect(evalTlisp(`(comint-send-eof "${NAME}")`)).toBe("sent");
    expect(await untilExited(NAME)).toBe("exited:0");
    eof();
    expect(state().status).toContain("has exited");
    expect(state().status).not.toMatch(/end of the input/);
    // with text on the input line the cause is still the program's (round 2, finding 2): one sentence by cause
    await type("x");
    await press("C-d");
    expect(state().status).toContain("has exited");
    expect(state().status).not.toContain("empty input line");
  });

  // ── C-4: after the end of the input ──────────────────────────────────────
  test("C-4: after the end of the input, Enter sends nothing: the text stays on the input line, the transcript gains no line, the history keeps nothing, and the status line says that the input of the program is closed", { timeout: 60_000 }, async () => {
    startDeaf();
    // the row proves its door: a line that reaches the program is an input of the history
    await send("one");
    expect(evalTlisp("(comint-history-prev)")).toBe("one");
    eof();
    expect(state().status).toContain(END_SENT);
    await type("late");
    await press("Enter");
    expect(state()).toMatchObject({ buffer: NAME, mode: "insert", line: 1, column: 4, fixed: 1, lines: ["one", "late"], process: "running" });
    expect(state().status).toContain("the input of the program is closed");
    expect(state().status).not.toContain(END_SENT);
    // the sentence names the one cause of this buffer: the program runs (round 2, MEMBER-1 of the coach)
    expect(state().status).not.toContain("exited");
    expect(state().status).toContain("Nothing was sent");
    // the history keeps nothing of the line that was not sent: the input before is the line that reached the program,
    // and nothing stands after it (round 1, finding 1: the row read `late` on the input line and could not tell)
    expect(evalTlisp("(comint-history-prev)")).toBe("one");
    expect(evalTlisp("(comint-history-next)")).toBeNull();
    await press("M-p");
    expect(input()).toEqual(["one"]);
  });

  test("C-4: comint-send answers t when the text was written to the program, and nil when it was not: a buffer that is not of comint, a program that has exited, a closed input; a text that was not written is not an input of the history; in a console it answers t and the command runs", { timeout: 60_000 }, async () => {
    start();
    expect(evalTlisp(`(comint-send "${NAME}" "one\\n")`)).toBe(true);
    await until((ls) => ls.includes("[one]"), "the answer of the program to the line written by the primitive");
    // the row proves its setup: this is the answer of a text that was not written (nil, not the boolean false)
    expect(evalTlisp('(comint-send "test" "x\\n")')).toBeNull();
    expect(evalTlisp('(comint-send "no-such-buffer" "x\\n")')).toBeNull();
    // a program that has exited
    evalTlisp(`(comint-run "sh" (list "-c" "exit 3") "${DONE}")`);
    await untilExited(DONE);
    expect(evalTlisp(`(comint-send "${DONE}" "x\\n")`)).toBeNull();
    // a closed input
    expect(evalTlisp(`(comint-send-eof "${NAME}")`)).toBe("sent");
    expect(evalTlisp(`(comint-send "${NAME}" "two\\n")`)).toBeNull();
    expect(lines().includes("[two]")).toBe(false);
    // one rule for the history: a text that did not reach the program is not kept, for a closed input and for a program that
    // has exited alike; the one that reached it is kept
    expect([evalTlisp("(comint-history-prev)"), evalTlisp("(comint-history-next)")]).toEqual(["one", null]);
    show(DONE);
    expect(evalTlisp("(comint-history-prev)")).toBeNull();
    show("test");
    expect(evalTlisp("(comint-history-prev)")).toBeNull();
    show(NAME);
    // a console: the words of the text are the arguments of one command
    openConsole();
    expect(evalTlisp(`(comint-send "${CONSOLE}" "one\\n")`)).toBe(true);
    await until((ls) => ls.includes("arg:one"), "the answer of the console to the line written by the primitive");
    expect(calls()).toEqual([["one"]]);
  });

  // ── C-5: a console ───────────────────────────────────────────────────────
  test("C-5: in a console comint-eof runs nothing: no command is started, the buffer and the history are as they were, and the status line says that a console has no input to end", { timeout: 60_000 }, async () => {
    openConsole();
    await send("one");
    await until((ls) => ls.includes("arg:one"), "the answer of the console to the line");
    expect(calls()).toEqual([["one"]]);
    eof();
    expect(state().status).toContain("console");
    expect(state().status).toContain("no input to end");
    await sleep(600);
    expect(state()).toMatchObject({ buffer: CONSOLE, mode: "insert", line: 2, column: 0, fixed: 2, lines: ["one", "arg:one", ""], process: "running" });
    expect(calls()).toEqual([["one"]]);
    await press("M-p");
    expect(input()).toEqual(["one"]);
    await press("M-p");
    expect(input()).toEqual(["one"]);
    // with text on the input line the cause is the console's, not the line's (round 2, finding 2): nothing runs
    await type("x");
    await press("C-d");
    expect(state().status).toContain("no input to end");
    expect(state().status).not.toContain("empty input line");
    expect(calls()).toEqual([["one"]]);
  });

  // ── C-6: the key C-d ─────────────────────────────────────────────────────
  test("C-6: C-d in the insert state on an empty input line of a REPL is comint-eof: the end of the input is sent, the status line says so, and the REPL ends by itself", { timeout: 60_000 }, async () => {
    start();
    await send("one");
    // the row proves its setup: the input line is empty and the program runs
    expect(state()).toMatchObject({ mode: "insert", line: 2, column: 0, lines: ["one", "[one]", ""], process: "running" });
    await press("C-d");
    expect(state().status).toContain(END_SENT);
    expect(await untilExited(NAME)).toBe("exited:0");
  });

  test("C-6: C-d with text on the input line sends nothing: the text stays, the program still runs, and the status line says that the end is sent from an empty input line", { timeout: 60_000 }, async () => {
    start();
    await type("dra");
    await press("C-d");
    expect(state()).toMatchObject({ mode: "insert", line: 0, column: 3, lines: ["dra"], process: "running" });
    expect(state().status).toContain(NOT_EMPTY);
    expect(evalTlisp(`(comint-send-eof "${NAME}")`)).toBe("sent");
  });

  test("C-6: in a buffer of another mode C-d in the insert state is as before, and in a buffer of comint in the normal state it is half a page down (the cursor moves): neither sends anything (a row that guards what must not change)", { timeout: 60_000 }, async () => {
    evalTlisp('(progn (buffer-switch "test") (editor-set-mode "insert") (cursor-move 1 1) t)');
    await press("C-d");
    // the final newline of the file is an empty last line of its buffer
    expect(state().lines).toEqual(["first", "second", "third", ""]);
    expect(state().status).toContain("Unbound key in insert mode: C-d");
    start();
    await type("a");
    await press("Escape");
    expect(state().mode).toBe("normal");
    await press("C-d");
    expect(state().lines).toEqual(["a"]);
    expect(processOf(NAME)).toBe("running");
    expect(state().status).not.toMatch(/end of the input/);
    // the row proves what its title says of the normal state: over a buffer long enough, C-d moves the cursor by half a
    // page (round 1, finding 6: with one line the row read that nothing was sent and nothing more)
    evalTlisp(`(comint-run "sh" (list "${join(scripts!, "forty.sh")}") "${NAME}")`);
    show(NAME);
    await until((ls) => ls.length >= 41, "the forty lines the program writes");
    evalTlisp('(progn (cursor-move 0 0) (editor-set-mode "normal") t)');
    expect(state()).toMatchObject({ mode: "normal", line: 0, process: "running" });
    await press("C-d");
    expect(state().line).toBeGreaterThan(0);
    expect(state().mode).toBe("normal");
    expect(processOf(NAME)).toBe("running");
    expect(state().status).not.toMatch(/end of the input/);
  });

  // ── C-8: the papers say what the code does ───────────────────────────────
  test("C-8: the manual says what run-node starts and what C-d does: the section of the prompt buffer of a program says that Node.js started with no file is a REPL, C-d is an item of the table of its keys in the insert state, and no sentence of the manual says that the buffer of Node.js stays empty", { timeout: 60_000 }, () => {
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
    expect(prompt).toContain("Node.js started with no file is a REPL");
    expect(prompt).toContain("@item C-d Send the end of the input to the program (@code{comint-eof})");
    expect(prompt).toContain("In a console the program reads no input: @kbd{C-d} runs nothing");
    // from the normal state the command of M-x sends the end too (round 3, finding 6)
    expect(prompt).toContain("In the normal state, @kbd{M-x} @code{comint-eof} sends it too");
    expect(flat(manual)).not.toContain("is not a REPL on the pipe the editor gives");
    expect(flat(manual)).not.toContain("its buffer stays empty");
  });

  test("C-8: the reference of T-Lisp has ONE entry of comint-send-eof and each line of its examples gives what it says; the entry of comint-send says what it answers and each of its examples gives what it says", { timeout: 60_000 }, () => {
    const reference = readFileSync(join(import.meta.dir, "../../docs/tmax/tlisp.texinfo"), "utf8");
    const withoutMarks = (text: string): string => text.replace(/@(code|var|samp)\{([^}]*)\}/g, "$2");
    const readExamples = (entry: string, blockCount: number): string[] => {
      // its examples, block by block: a line that holds an expectation gives it; a line alone sets something up and must not fail
      const read: string[] = [];
      for (const block of entry.matchAll(/@example\n([\s\S]*?)@end example/g)) {
      for (const raw of block[1]!.split("\n")) {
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
      }
      // the row proves it read every block: as many as the entry holds
      expect(entry.split("@example").length - 1).toBe(blockCount);
      return read;
    };
    const head = "@deffn Function comint-send-eof name\n";
    const at = reference.indexOf(head);
    expect(reference.split(head).length - 1, "the entries of comint-send-eof").toBe(1);
    const entry = reference.slice(at, reference.indexOf("@end deffn", at));
    // the entry says the four words it answers
    const flat = withoutMarks(entry).replace(/\s+/g, " ");
    for (const word of ["\"sent\"", "\"closed\"", "\"exited\"", "\"console\""]) expect(flat).toContain(word);
    const read = readExamples(entry, 1);
    // the row proves its setup: the examples were read, and each expectation calls the name of the entry
    expect(read.length).toBeGreaterThan(3);
    expect(read.filter((line) => line.includes("(comint-send-eof")).length).toBe(read.length);
    // the entry of comint-send: its answer, and the rule of the history in its last block of examples (the call that
    // closes the input sets that block up and carries no answer: the reader of the reference asks every CHECKED line to
    // call the name of its entry or a reader)
    evalTlisp('(buffer-create "a.txt")');
    const sendAt = reference.indexOf("@deffn Function comint-send name data &optional not-an-input");
    expect(sendAt).toBeGreaterThan(0);
    const send = reference.slice(sendAt, reference.indexOf("@end deffn", sendAt));
    const sendFlat = withoutMarks(send).replace(/\s+/g, " ");
    expect(sendFlat).toContain("give t when the text was written, or given to the queue of a console");
    expect(sendFlat).toContain("a text that did not reach the program is not kept");
    // the text written to a closed input is shown WITH its answer (round 1, finding 5)
    expect(send).toContain('(comint-send "*cat*" "after the end\\n")         ; => nil');
    const readSend = readExamples(send, 4);
    // six examples write the text to a program; five write nothing (a buffer not made yet, a buffer that is not of comint,
    // twice, a program that has ended, a closed input); and one history read shows that nothing was kept for a program that
    // has ended
    const answering = (call: string): string[] => readSend.filter((line) => line.includes(call));
    expect(answering("(comint-send ").filter((line) => line.includes("=> t")).length).toBe(6);
    expect(answering("(comint-send ").filter((line) => line.includes("=> nil")).length).toBe(5);
    expect(answering("(comint-history-prev)").filter((line) => line.includes("=> nil")).length).toBe(1);
    expect(readSend.filter((line) => line.includes("=> nil")).length).toBe(6);
    // the last block holds ALONE (round 2, finding 3): read after nothing else, it starts its own program and builds the
    // history it reads — every buffer of comint the blocks before made is ended first
    const lastBlock = [...send.matchAll(/@example\n[\s\S]*?@end example/g)].at(-1)![0];
    for (const name of (evalTlisp("(comint-list)") ?? []) as string[]) evalTlisp(`(comint-kill "${name}")`);
    evalTlisp('(progn (buffer-switch "a.txt") t)');
    const readAlone = readExamples(lastBlock, 1);
    expect(readAlone.filter((line) => line.includes("=> t")).length).toBe(1);
    expect(readAlone.filter((line) => line.includes("=> nil")).length).toBe(1);
    expect(readAlone.filter((line) => line.includes("=> \"kept\"")).length).toBe(1);
  });

  test("C-8: the docstrings of comint-eof, run-node and comint-send-input say the rule, the point Q-5 of SPEC-908 says that C-d is bound since #523, and no point of SPEC-908 says what main did of #523 without its amendment; the preamble of Open of SPEC-523 names the points of piece 1 as they are", { timeout: 60_000 }, () => {
    const doc = (name: string): string => String((evalTlisp(`(describe-function-data "${name}")`) as { docstring?: string } | null)?.docstring);
    expect(doc("comint-eof")).toContain("Send the end of the input to the program of this buffer");
    expect(doc("comint-eof")).toContain("from an empty input line");
    expect(doc("comint-eof")).not.toContain("Send EOF (C-d) to the comint process.");
    expect(doc("run-node")).toContain("a Node.js REPL");
    expect(doc("comint-send-input")).toContain("the input of the program is closed");
    const spec = readFileSync(join(import.meta.dir, "../../docs/specs/SPEC-908-comint-prompt-buffer.md"), "utf8").replace(/\s+/g, " ");
    expect(spec).toContain("AMENDED by #523");
    // every point of SPEC-908 that says what main did of #523 carries its amendment (round 2, finding 4): the points
    // are the bullets, by the mark they begin with
    const points = spec.split(/(?=- \*\*)|(?=- `)/);
    const saying = points.filter((point) => /stays empty|no key is bound/.test(point));
    expect(saying.length).toBe(3);
    for (const point of saying) expect(point).toContain("AMENDED by #523");
    // (round 2, MEMBER-2 of the coach): the points of piece 1 are the fourth to the twelfth; those of the piece after it
    // (piece 2, #525) begin at the thirteenth
    const spec523 = readFileSync(join(import.meta.dir, "../../docs/specs/SPEC-523-comint-bugs.md"), "utf8");
    const numbers = [...spec523.matchAll(/^- \*\*Q-(\d+)/gm)].map((m) => Number(m[1]));
    expect(numbers).toContain(12);
    expect(spec523).toMatch(/points 4 to 12 are those of piece 1/);
  });
});
