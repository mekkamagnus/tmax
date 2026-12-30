import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createEditorFixture, type EditorFixture } from "../helpers/editor-fixture.ts";
import type { Editor } from "../../src/editor/editor.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { ComintManager } from "../../src/editor/api/comint-ops.ts";

/**
 * @file comint-prompt-525.test.ts
 * @description A text that does not end a line is shown when the program writes it (the issue of the prompt without an end of line, piece 2 of
 * SPEC-523). The reader gives a tail to the buffer after a short pause, as a provisional text with the name of its stream; the module shows it
 * as a PROVISIONAL line of the transcript above the input: rewritten in place while it is still the last line of the transcript (it takes its
 * end of line then); once an input was sent under it, it stays and what continues it on that stream goes under the input.
 * So the prompt `>>> ` of Python stands on its own line above the input as soon as Python writes it.
 *
 * Every row runs in the editor of the process, with the bindings of the editor loaded, and presses the keys through `handleKey`. The programs
 * are Python (those rows are skipped where `python3` is not installed) and scripts of `sh` the file writes in a folder of its own; the rows
 * of the reader itself use the manager alone. The row through the REAL client is in `comint-prompt-client-908.test.ts` (`C-12 (#525)`).
 */

const PYTHON = Bun.which("python3");
const NAME = "*c525*";
const CONSOLE = "*c525-console*";
const DONE = "*c525-done*";
const NODE_REPL = "*node-repl*";
const PYTHON_REPL = "*python-repl*";
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const PRIVATE_HOME = "c525-home-";
const PRIVATE_SCRIPTS = "c525-scripts-";
const previousHome = process.env.HOME;

/** A REPL of `sh`: it answers each line it reads with that line in brackets (an empty line with `[]`), and ends when its input ends. */
const ECHO = "#!/bin/sh\nwhile IFS= read -r l; do echo \"[$l]\"; done\n";
/** A program that writes a tail (a prompt with no end of line), holds it for a second, then ends the line; then answers each line it reads with that line, and the prompt again. */
const TAIL = "#!/bin/sh\nprintf 'first\\n'\nprintf 'a prompt> '\nsleep 1\nprintf 'after one second\\n'\nwhile IFS= read -r l; do printf 'echo: %s\\n' \"$l\"; printf 'a prompt> '; done\n";
/** A program that writes one line and a tail, and reads nothing: its tail stays shown while it runs. */
const OLD_TAIL = "#!/bin/sh\nprintf 'one\\n'\nprintf 'OLD> '\ncat > /dev/null\n";
/** A program that writes two lines and a tail, and reads nothing. */
const NEW_TAIL = "#!/bin/sh\nprintf 'one\\n'\nprintf 'two\\n'\nprintf 'tail> '\ncat > /dev/null\n";
/** A program that grows a tail in two pauses, ends the line, and ends with a tail that never ends: the reader's contract. */
const GROW = "#!/bin/sh\nprintf 'first\\n'\nsleep 0.4\nprintf 'ab'\nsleep 0.4\nprintf 'cd'\nsleep 0.4\nprintf '\\n'\nprintf 'tail at the end'\n";
/** A program that writes a line and a prompt in ONE write, reads a line, writes a line and its prompt again, and stays: what the stream holds when an input is sent. */
const ASK = "#!/bin/sh\nprintf 'ready\\nask> '\nIFS= read -r l\nprintf 'done\\nask> '\nsleep 30\n";
/** A program that writes a prompt on its output, then a line on its errors, reads a line, and writes a line: what the output holds when a line comes from the errors. */
const OTHER = "#!/bin/sh\nprintf 'ask> '\nprintf 'ready\\n' >&2\nIFS= read -r l\nprintf 'done\\n'\n";
/** A program that asks, reads a line, and ends the line of its prompt after it (what `input` of Python writes on a pipe): no empty line for that end. */
const ASKEND = "#!/bin/sh\nprintf 'name: '\nIFS= read -r l\nprintf '\\nok\\n'\nsleep 30\n";
/** A program that writes on its two streams in one burst, three times. */
const BURST = "#!/bin/sh\ni=0\nwhile [ $i -lt 3 ]; do printf 'out %s\\n' \"$i\"; printf 'err> ' >&2; sleep 0.2; i=$((i + 1)); done\ncat > /dev/null\n";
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

describe("A text that does not end a line is shown when the program writes it", () => {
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
    for (const [name, text] of [["tail.sh", TAIL], ["old-tail.sh", OLD_TAIL], ["new-tail.sh", NEW_TAIL], ["grow.sh", GROW], ["burst.sh", BURST], ["ask.sh", ASK], ["other.sh", OTHER], ["askend.sh", ASKEND]] as const) writeFileSync(join(scripts, name), text, { mode: 0o755 });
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
  /** M-x run-python: the buffer of Python is shown in the insert state. Answers when its banner is in the buffer. */
  const runPython = async (): Promise<void> => {
    evalTlisp("(run-python)");
    await until((ls) => ls.some((l) => l.includes("copyright")), "the banner of Python");
  };
  /** The line `>>> ` alone: the prompt of Python. */
  const isPrompt = (line: string): boolean => line === ">>> ";
  /** Waits until the buffer holds at least COUNT prompt lines; answers the lines. */
  const prompts = (count: number): Promise<string[]> => until((ls) => ls.filter(isPrompt).length >= count, `${count} prompt lines`);
  const script = (name: string): string => join(scripts!, name);
  /** A program of the folder of this file runs in the buffer NAME (by default the buffer of this file), shown in the insert state. */
  const startScript = (file: string, name: string = NAME): void => {
    evalTlisp(`(comint-run "sh" (list "${script(file)}") "${name}")`);
    show(name);
  };
  /** The lines of the buffer of this file, read in the state the row left it (the buffer is shown again after). */
  const linesOf = (name: string): string[] => {
    const shown = String(state().buffer);
    evalTlisp(`(progn (buffer-switch "${name}") t)`);
    const out = lines();
    evalTlisp(`(progn (buffer-switch "${shown}") t)`);
    return out;
  };

  // ── C-12: the prompt of Python is shown when Python writes it ─────────────
  test.skipIf(!PYTHON)("C-12: after the banner of Python its prompt >>> is a line of the transcript above the input, shown when Python writes it: two lines of banner, the prompt, the empty input line with the cursor on it, in the insert state", { timeout: 60_000 }, async () => {
    await runPython();
    const shown = await prompts(1);
    // the row proves its setup: the banner is there, once
    expect(shown.filter((l) => l.includes("copyright")).length).toBe(1);
    expect(shown.slice(0, 3)).toEqual([expect.stringContaining("Python 3."), expect.stringContaining("Type \"help\""), ">>> "]);
    expect(shown.slice(3)).toEqual([""]);
    expect(state()).toMatchObject({ buffer: PYTHON_REPL, mode: "insert", line: 3, column: 0, fixed: 3, process: "running" });
  });

  test.skipIf(!PYTHON)("C-12: 1+1, Enter: the input and its answer 2 are lines under the prompt, and the prompt is on the next line under the answer, the cursor on the input line under the prompt; so again after 2+3", { timeout: 60_000 }, async () => {
    await runPython();
    await prompts(1);
    const first = 3;
    await type("1+1");
    await press("Enter");
    const once = await prompts(2);
    expect(once.slice(first)).toEqual(["1+1", "2", ">>> ", ""]);
    expect(state()).toMatchObject({ mode: "insert", line: 6, column: 0, fixed: 6, process: "running" });
    await type("2+3");
    await press("Enter");
    const twice = await prompts(3);
    expect(twice.slice(first)).toEqual(["1+1", "2", ">>> ", "2+3", "5", ">>> ", ""]);
    expect(state()).toMatchObject({ mode: "insert", line: 9, column: 0, fixed: 9, process: "running" });
  });

  test.skipIf(!PYTHON)("C-12: in the normal state, Enter with the cursor on the input line sends the input and the prompt comes again under the answer; the editor stays in the normal state", { timeout: 60_000 }, async () => {
    await runPython();
    await prompts(1);
    await type("7*6");
    await press("Escape");
    // the row proves its setup: the normal state, and the input on the last line of the buffer
    expect(state()).toMatchObject({ mode: "normal", lines: [expect.stringContaining("Python 3."), expect.stringContaining("Type \"help\""), ">>> ", "7*6"] });
    await press("Enter");
    const shown = await prompts(2);
    expect(shown.slice(2)).toEqual([">>> ", "7*6", "42", ">>> ", ""]);
    expect(state()).toMatchObject({ mode: "normal", line: 6, column: 0, fixed: 6 });
  });

  // ── C-13: a block and a traceback ─────────────────────────────────────────
  test.skipIf(!PYTHON)("C-13: a block: a line ... is shown while the block waits; after the line indented a line ... again, under it; after the empty input line the results 0 and 10 are under the empty line and the prompt >>> is under them", { timeout: 60_000 }, async () => {
    await runPython();
    await prompts(1);
    const first = 3;
    await type("for i in range(2):");
    await press("Enter");
    await until((ls) => ls.slice(first).includes("... "), "the continuation prompt while the block waits");
    expect(lines().slice(first)).toEqual(["for i in range(2):", "... ", ""]);
    expect(state()).toMatchObject({ mode: "insert", line: 5, column: 0, fixed: 5 });
    await type("    print(i * 10)");
    await press("Enter");
    // the row proves its setup: the block waits for a line with nothing on it; none of it ran
    await until((ls) => ls.filter((l) => l === "... ").length >= 2, "the second continuation prompt, under the line indented");
    expect(lines().slice(first)).toEqual(["for i in range(2):", "... ", "    print(i * 10)", "... ", ""]);
    await press("Enter"); // the input line is empty
    const ran = await until((ls) => ["0", "10"].every((n) => ls.includes(n)) && ls.filter(isPrompt).length >= 2, "the block run by Python and the prompt under its results");
    expect(ran.slice(first)).toEqual(["for i in range(2):", "... ", "    print(i * 10)", "... ", "", "0", "10", ">>> ", ""]);
    expect(state()).toMatchObject({ mode: "insert", line: 11, column: 0, fixed: 11, process: "running" });
  });

  test.skipIf(!PYTHON)("C-13: a traceback begins under the input that caused it, on its own line; its other lines follow; the prompt >>> is under its last line", { timeout: 60_000 }, async () => {
    await runPython();
    await prompts(1);
    await type("nosuchname");
    await press("Enter");
    const shown = await until((ls) => ls.some((l) => l.includes("NameError")) && ls.filter(isPrompt).length >= 2, "the traceback of Python and the prompt under it");
    expect(shown.slice(2)).toEqual([">>> ", "nosuchname", "Traceback (most recent call last):", "  File \"<stdin>\", line 1, in <module>", "    nosuchname", "NameError: name 'nosuchname' is not defined", ">>> ", ""]);
    expect(state()).toMatchObject({ mode: "insert", line: 9, column: 0, fixed: 9, process: "running" });
  });

  // ── C-14: a text that does not end a line, whatever the program ───────────
  test("C-14: a program that writes a prompt with no end of line: the prompt is a line of the buffer while the program holds it (not one second later with the rest), and the buffer holds ONE line when the rest comes", { timeout: 60_000 }, async () => {
    startScript("tail.sh");
    // the row proves its setup: the first line is there at once, and the prompt is not yet
    await until((ls) => ls.includes("first"), "the first line of the program");
    expect(lines()).toEqual(["first", ""]);
    // the prompt is shown a short pause after it is written: the program holds it for a second
    const shown = await until((ls) => ls.includes("a prompt> "), "the prompt of the program shown while the program holds it", 700);
    expect(shown).toEqual(["first", "a prompt> ", ""]);
    expect(state()).toMatchObject({ buffer: NAME, mode: "insert", line: 2, column: 0, fixed: 2, process: "running" });
    const whole = await until((ls) => ls.includes("a prompt> after one second"), "the rest of the line");
    expect(whole).toEqual(["first", "a prompt> after one second", ""]);
    expect(state()).toMatchObject({ mode: "insert", line: 2, column: 0, fixed: 2 });
  });

  test("C-14: a text that grows in pieces while nothing else happens is ONE line that grows (ab, then abcd) and takes its end of line; a tail still there when the program ends is a line, as before", { timeout: 60_000 }, async () => {
    startScript("grow.sh");
    await until((ls) => ls.includes("first"), "the first line of the program");
    const ab = await until((ls) => ls.includes("ab"), "the first piece of the tail");
    expect(ab).toEqual(["first", "ab", ""]);
    const abcd = await until((ls) => ls.includes("abcd"), "the second piece of the tail, on the same line");
    expect(abcd).toEqual(["first", "abcd", ""]);
    // the row proves its setup: the program is still running (the line of the tail has not ended yet)
    expect(processOf(NAME)).toBe("running");
    const ended = await until((ls) => ls.includes("tail at the end"), "the last tail of the program, given as a line at its end");
    expect(ended).toEqual(["first", "abcd", "tail at the end", ""]);
    expect(lines().filter((l) => l === "abcd").length).toBe(1);
  });

  // ── C-15: the reader at its door ──────────────────────────────────────────
  test("C-15: the reader gives every character of a line of the stream once: a line as its end of line comes, with the name of its stream and no mark; a part of a line after the pause, with its stream and the mark of a tail (a provisional text); the part that follows, the same way, when more of it comes; the rest of the line when its end of line comes (nothing when all of it was given); a part still there when the stream closes as a line; a part of zero characters is never given", { timeout: 60_000 }, async () => {
    const { ComintManager } = await import("../../src/editor/api/comint-ops.ts");
    const manager = new ComintManager();
    const started = Date.now();
    const given: { at: number; text: string; stream: string | undefined; tail: boolean }[] = [];
    manager.run("sh", [script("grow.sh")], "*c525-reader*", (...args: unknown[]) => { given.push({ at: Date.now() - started, text: String(args[1]), stream: args[2] === undefined ? undefined : String(args[2]), tail: args[3] === true }); });
    try {
      await until(() => given.at(-1)?.text === "tail at the end", "the last tail of the program, given by the reader", 8000);
      await sleep(400);
      expect(given.map((g) => [g.text, g.stream, g.tail])).toEqual([
        ["first", "out", false],
        ["ab", "out", true],
        ["cd", "out", true],
        ["", "out", false],
        ["tail at the end", "out", false],
      ]);
      // a line waits for nothing: the first line came while the program still slept before its tail
      expect(given[0]!.at).toBeLessThan(350);
    } finally {
      manager.destroyAll();
    }
  });

  // An input sent inside the pause (2026-12-28: two rows of the real client typed `1+1` at once after the banner of Python, and the
  // buffer held `>>> >>> ` on ONE line under the answer — the prompt before the input and the prompt after it, met in the pause). What the
  // program wrote before it read an input is never the beginning of a line it wrote after: the send gives what the streams hold.
  test("C-15: an input sent inside the pause gives what the stream holds at once, marked provisional and before the input is written: a program that writes a line and a prompt in one write, then reads a line — the send answers, and the prompt was given before it; the line the program writes after the input is under the prompt, and its prompt again after the pause", { timeout: 60_000 }, async () => {
    const { ComintManager } = await import("../../src/editor/api/comint-ops.ts");
    const manager = new ComintManager();
    const given: [string, string | undefined, boolean][] = [];
    // the send goes out when the reader gave the line that shares its write with the prompt: the stream holds the prompt then (one
    // write of the program, one read of the reader) and its pause just began; setImmediate runs after the reader armed its pause
    let heldWhenSent: [string, string | undefined, boolean][] | undefined;
    manager.run("sh", [script("ask.sh")], "*c525-send*", (...args: unknown[]) => {
      given.push([String(args[1]), args[2] === undefined ? undefined : String(args[2]), args[3] === true]);
      if (given.length === 1) setImmediate(() => { manager.send("*c525-send*", "one\n"); heldWhenSent = [...given]; });
    });
    try {
      await until(() => given.length >= 4, "the line of the program after the input and its prompt", 8000);
      // what the reader gave up to the moment the send answered: the line, then the prompt the send gave (it was held, marked so)
      expect(heldWhenSent).toEqual([["ready", "out", false], ["ask> ", "out", true]]);
      expect(given).toEqual([["ready", "out", false], ["ask> ", "out", true], ["done", "out", false], ["ask> ", "out", true]]);
    } finally {
      manager.destroyAll();
    }
  });

  // The END of the input sent inside the pause gives what the stream holds too (round 1, finding 2: the clause had no row).
  test("C-15: the END of the input sent inside the pause gives what the stream holds at once, marked provisional, before the pipe is closed: the same program — the prompt is given before the end; what the program writes after it is under the prompt, and its prompt again after the pause", { timeout: 60_000 }, async () => {
    const { ComintManager } = await import("../../src/editor/api/comint-ops.ts");
    const manager = new ComintManager();
    const given: [string, string | undefined, boolean][] = [];
    let heldWhenEnded: [string, string | undefined, boolean][] | undefined;
    manager.run("sh", [script("ask.sh")], "*c525-end*", (...args: unknown[]) => {
      given.push([String(args[1]), args[2] === undefined ? undefined : String(args[2]), args[3] === true]);
      if (given.length === 1) setImmediate(() => { manager.endInput("*c525-end*"); heldWhenEnded = [...given]; });
    });
    try {
      await until(() => given.length >= 4, "the line of the program after the end of its input and its prompt", 8000);
      expect(heldWhenEnded).toEqual([["ready", "out", false], ["ask> ", "out", true]]);
      expect(given).toEqual([["ready", "out", false], ["ask> ", "out", true], ["done", "out", false], ["ask> ", "out", true]]);
    } finally {
      manager.destroyAll();
    }
  });

  // An input sent inside the EDITOR while a stream holds a text (round 1, finding 3): the way of comint-send-input,
  // comint-send-line and comint-send, then back to the line of the input.
  test("C-15: an input sent from the editor while a stream holds a text: the prompt the program wrote is a line of the transcript ABOVE the input, the input is under it, and what the program writes after is under the input — the prompt never joins what came after the input", { timeout: 60_000 }, async () => {
    startScript("ask.sh");
    // the program wrote its line and its prompt in one write: the reader gave the line and holds the prompt when this read returns
    await until((ls) => ls.includes("ready"), "the line the program wrote before its prompt");
    expect(lines().slice(0, -1)).toEqual(["ready"]);
    evalTlisp('(progn (buffer-insert-at-position (- (buffer-line-count) 1) 0 "one") (editor/commands/comint/comint-send-input))');
    const shown = await until((ls) => ls.includes("done") && ls.slice(-2).join("\n") === "ask> \n", "the line the program wrote after the input and its prompt");
    expect(shown).toEqual(["ready", "ask> ", "one", "done", "ask> ", ""]);
  });

  // A call of comint-output BY HAND, without a stream (round 1, finding 4: the branch had no row): a line, as before the piece.
  test("C-17: a call of comint-output by hand, without a stream: the text is a line of the transcript above the input, as before the piece", { timeout: 60_000 }, async () => {
    start();
    expect(lines()).toEqual([""]);
    const answered = evalTlisp(`(editor/commands/comint/comint-output "${NAME}" "by hand\\n")`);
    expect(lines()).toEqual(["by hand", ""]);
    expect(state()).toMatchObject({ mode: "insert", line: 1, column: 0, fixed: 1 });
    expect(answered).toEqual([0, 1]);
  });

  // The end of the line of a prompt the input left (round 1, finding 6): `input` of Python writes the end of the line of its
  // prompt AFTER it read the line. No empty line is added for it: the prompt stands whole as it is.
  test("C-14: a program that asks, reads a line, and ends the line of its prompt after it: the prompt is a line of the transcript, the input is under it, and what follows is under the input — no empty line is added for the end of the line of the prompt", { timeout: 60_000 }, async () => {
    startScript("askend.sh");
    await until((ls) => ls.slice(-2).join("\n") === "name: \n", "the prompt of the program above the input");
    evalTlisp('(progn (buffer-insert-at-position (- (buffer-line-count) 1) 0 "it") (editor/commands/comint/comint-send-input))');
    const shown = await until((ls) => ls.includes("ok"), "what the program wrote after the end of the line of its prompt");
    expect(shown).toEqual(["name: ", "it", "ok", ""]);
  });

  // A LINE on the other stream inside the pause (2026-12-28, p2-head-12.log: the input typed before Python wrote its first prompt, and
  // the prompt before it and the prompt after the answer met in one pause): what this stream wrote before that line is given first.
  test("C-15: a line that comes from the other stream inside the pause gives what this stream holds first: a program that writes a prompt on its output and a line on its errors in one burst — the prompt is given before the line, marked provisional; the line the program writes after the input is under them", { timeout: 60_000 }, async () => {
    const { ComintManager } = await import("../../src/editor/api/comint-ops.ts");
    const manager = new ComintManager();
    const given: [string, string | undefined, boolean][] = [];
    manager.run("sh", [script("other.sh")], "*c525-other*", (...args: unknown[]) => { given.push([String(args[1]), args[2] === undefined ? undefined : String(args[2]), args[3] === true]); });
    try {
      // the line on the errors is read by the row: the program waits for an input then
      await until(() => given.some((g) => g[0] === "ready"), "the line the program wrote on its errors", 8000);
      // the row proves its door: the prompt was held when the line came (it is not among what was given before the pause could end)
      expect(given.map((g) => g[0])).toEqual(["ask> ", "ready"]);
      expect(manager.send("*c525-other*", "one\n")).toBe(true);
      await until(() => given.at(-1)?.[0] === "done", "the line the program wrote after the input", 8000);
      expect(given).toEqual([["ask> ", "out", true], ["ready", "err", false], ["done", "out", false]]);
    } finally {
      manager.destroyAll();
    }
  });

  // ── C-16: the two streams in the order of what was written ────────────────
  test.skipIf(!PYTHON)("C-16: a result written on one stream and the prompt that follows it on the other, in one burst, land in the order they were written: five inputs in a row, the answer under the input and the prompt under the answer", { timeout: 60_000 }, async () => {
    await runPython();
    await prompts(1);
    const first = 3;
    for (let n = 1; n <= 5; n++) {
      const input = `${n}+${n}`;
      await type(input);
      await press("Enter");
      const shown = await prompts(1 + n);
      // the row proves its door: the prompt of this answer is there, and it is under the answer
      expect(shown.slice(first + (n - 1) * 3, first + n * 3)).toEqual([input, String(2 * n), ">>> "]);
      expect(shown.slice(-1)).toEqual([""]);
    }
    expect(lines().slice(first)).toEqual(["1+1", "2", ">>> ", "2+2", "4", ">>> ", "3+3", "6", ">>> ", "4+4", "8", ">>> ", "5+5", "10", ">>> ", ""]);
  });

  test("C-16: a program that writes a line on one stream and a prompt on the other in one burst: the line is in the buffer at once and the prompt after the pause, under it", { timeout: 60_000 }, async () => {
    startScript("burst.sh");
    // the three bursts are awaited (round 1, finding 1): the first alone never reaches the case where a line of one stream finds
    // the provisional line of the other (the second line comes 200 ms after the first prompt)
    // What is pinned is what the pipes promise. The order of the two streams is the order of their READS (a limit written in the
    // spec; M-34 and M-36 of the record): under a load the process read the two first prompts of the errors in ONE read, after the
    // second line of the output (`["out 0", "out 1", "err> err> ", "out 2", "err> ", ""]`, p2-final-green-3.log). So: each line of the
    // output stands alone and in its order; no line of the output is in a line of the prompts; the prompts are three, made of the
    // piece `err> ` alone; the input line is empty, under them.
    const shown = await until((ls) => ls.filter((l) => l.startsWith("out ")).length === 3 && ls.join("").split("err> ").length === 4 && ls.at(-1) === "", "the three lines and the three prompts");
    expect(shown.filter((l) => l.startsWith("out "))).toEqual(["out 0", "out 1", "out 2"]);
    expect(shown.filter((l) => !l.startsWith("out ")).every((l) => l === "" || /^(err> )+$/.test(l))).toBe(true);
    expect(shown.slice(-2).join("\n")).toMatch(/^(err> )+\n$/);
  });

  // ── C-17: the provisional line is the module's ────────────────────────────
  test.skipIf(!PYTHON)("C-17: a change of the prompt line by the user is refused, as of any line of the transcript", { timeout: 60_000 }, async () => {
    await runPython();
    await prompts(1);
    const refused = String(either('(buffer-replace-range 2 0 2 1 "X")').left?.message);
    expect(refused).toContain("are fixed");
    expect(lines()[2]).toBe(">>> ");
  });

  test("C-17: while the provisional line is the last line of the transcript, the text that continues it is written INTO it: the buffer gains no line, and the cursor stays where it was — on the input with its column, and on the transcript", { timeout: 60_000 }, async () => {
    startScript("grow.sh");
    await until((ls) => ls.includes("first"), "the first line of the program");
    // the row proves its setup: text on the input line, the cursor at its end (line 1, column 5). It is put there by the primitive
    // and not by five keys (125 ms of typing): the program writes its first piece of the tail 400 ms after its first line, and under a
    // load the typing ran past it (p2-final-green.log: the setup read `["first", "ab", "typed"]`).
    evalTlisp('(progn (buffer-insert-at-position (- (buffer-line-count) 1) 0 "typed") (cursor-move (- (buffer-line-count) 1) 5) t)');
    expect(state()).toMatchObject({ mode: "insert", line: 1, column: 5, fixed: 1, lines: ["first", "typed"] });
    await until((ls) => ls.includes("ab"), "the first piece of the tail");
    expect(state()).toMatchObject({ mode: "insert", line: 2, column: 5, fixed: 2, lines: ["first", "ab", "typed"] });
    await until((ls) => ls.includes("abcd"), "the second piece of the tail, on the same line");
    // no line was gained: the tail grew into its line, and the typed text did not move
    expect(state()).toMatchObject({ mode: "insert", line: 2, column: 5, fixed: 2, lines: ["first", "abcd", "typed"] });
    // the cursor on the transcript stays where it was put
    evalTlisp("(progn (cursor-move 0 2) t)");
    const ended = await until((ls) => ls.includes("tail at the end"), "the last tail of the program");
    expect(ended).toEqual(["first", "abcd", "tail at the end", "typed"]);
    expect(state()).toMatchObject({ mode: "insert", line: 0, column: 2, fixed: 3 });
  });

  test("C-17: once an input was sent under a provisional line, the line stays and what continues it on that stream goes under the input: the buffer gains a line", { timeout: 60_000 }, async () => {
    startScript("tail.sh");
    await until((ls) => ls.includes("a prompt> "), "the prompt of the program shown");
    // an input is sent while the program holds the prompt: the program is asleep, so nothing answers yet
    await type("early");
    await press("Enter");
    expect(lines()).toEqual(["first", "a prompt> ", "early", ""]);
    // the program answers the input right after its sleep: the stable end is read, then where each text stands
    await until((ls) => ls.includes("echo: early"), "the answer of the program to the input sent under its prompt");
    expect(lines().slice(0, 5)).toEqual(["first", "a prompt> ", "early", "after one second", "echo: early"]);
    expect(lines()).not.toContain("a prompt> after one second");
  });

  test("C-17: a provisional text that arrives in a buffer that is not shown changes neither the buffer shown nor its cursor", { timeout: 60_000 }, async () => {
    startScript("tail.sh");
    await until((ls) => ls.includes("first"), "the first line of the program");
    evalTlisp('(progn (buffer-switch "test") (editor-set-mode "insert") (cursor-move 1 3) t)');
    // the prompt of the program is due a short pause after its first line: the row waits longer than that
    await sleep(700);
    expect(state()).toMatchObject({ buffer: "test", mode: "insert", line: 1, column: 3, lines: ["first", "second", "third", ""] });
    // the row proves its door: the prompt arrived in its own buffer while another buffer was shown
    expect(linesOf(NAME)).toEqual(["first", "a prompt> ", ""]);
  });

  test("C-17: a program started under the name of one that kept a provisional line rewrites nothing of it: the buffer of the name is made new (as on main), and the lines of the new program are lines of their own", { timeout: 60_000 }, async () => {
    startScript("old-tail.sh");
    await until((ls) => ls.includes("OLD> "), "the prompt of the first program");
    expect(lines()).toEqual(["one", "OLD> ", ""]);
    evalTlisp(`(comint-kill "${NAME}")`);
    startScript("new-tail.sh");
    const shown = await until((ls) => ls.includes("tail> "), "the prompt of the second program");
    expect(shown).toEqual(["one", "two", "tail> ", ""]);
    // the row proves what it guards: with the old line kept in the buffer, the tail of the new program would have replaced its "two"
    expect(shown[1]).toBe("two");
  });

  // ── C-18: the papers say what the code does ───────────────────────────────
  test("C-18: the manual says that the prompt of Python is shown when Python writes it, and no sentence of it says that the prompt does not reach the buffer; the reference says what the reader gives and when; the docstring of comint-output says the rule; the two points that left the prompt to this piece name it", { timeout: 60_000 }, () => {
    const manual = readFileSync(join(import.meta.dir, "../../docs/tmax/tmax.texinfo"), "utf8");
    const a = manual.indexOf("@node The Prompt Buffer of a Program");
    const b = manual.indexOf("@node The GitHub Console", a + 1);
    expect([a > 0, b > a]).toEqual([true, true]);
    const prompt = manual.slice(a, b).replace(/\s+/g, " ");
    expect(prompt).toContain("The prompt @samp{>>> } of Python is on its own line above the input as soon as Python writes it");
    expect(prompt).toContain("is rewritten while it is the last line of the transcript");
    expect(prompt).not.toContain("does not reach the buffer");
    const reference = readFileSync(join(import.meta.dir, "../../docs/tmax/tlisp.texinfo"), "utf8");
    const c = reference.indexOf("@section Comint Buffers");
    const d = reference.indexOf("@deffn Function comint-buffer-p name", c + 1);
    expect([c > 0, d > c]).toEqual([true, true]);
    const intro = reference.slice(c, d).replace(/\s+/g, " ");
    expect(intro).toContain("A text that does not end a line is given after a short pause, as a provisional text with the name of its stream");
    const doc = String((evalTlisp('(describe-function-data "editor/commands/comint/comint-output")') as { docstring?: string } | null)?.docstring);
    expect(doc).toContain("provisional");
    const spec908 = readFileSync(join(import.meta.dir, "../../docs/specs/SPEC-908-comint-prompt-buffer.md"), "utf8").replace(/\s+/g, " ");
    expect(spec908).toContain("AMENDED by piece 2 of SPEC-523");
    const spec948 = readFileSync(join(import.meta.dir, "../../docs/specs/SPEC-948-empty-line.md"), "utf8").replace(/\s+/g, " ");
    expect(spec948).toContain("piece 2 of SPEC-523");
  });
});
