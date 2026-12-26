import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createEditorFixture, type EditorFixture } from "../helpers/editor-fixture.ts";
import type { Editor } from "../../src/editor/editor.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";

/**
 * @file gh-console-909.test.ts
 * @description #909 — a GitHub console over `gh`: `M-x gh` opens the buffer `*gh*` on comint; the user types the rest of a
 * command of `gh` and presses Enter; `gh` runs once with the words of the line as its arguments, in the folder of the
 * file of the buffer that was current when the console opened; its output lands under the line.
 *
 * Every row runs in the editor of the process, with the bindings of the editor loaded, and presses the keys through
 * `handleKey`. The `gh` of every row is a STAND-IN named `gh`, in a folder the hook puts FIRST on the PATH: it prints
 * what its words ask and exits with the code they name, and writes every call it receives to a log file. The real `gh`
 * is never run (it reads the login of the account).
 *
 * The witness of the stand-in is the DOOR by which the console runs its program. Measured on Bun 1.4.5: `Bun.which`
 * and a spawn given no environment read the PATH of the START of the process; the PATH the hook puts on the process
 * reaches a program through the environment the spawn is given (the code gives the environment of the editor as it
 * stands). So before a row runs, a console of `gh909-witness` (a program that is ONLY in the folder of the stand-in) is
 * asked for a line through the primitive, and its answer must land: when it does not, the hook fails and no row runs, so
 * a door that read the PATH of the start of the process would never reach the real `gh` from this file.
 * The rows through the REAL client are in `gh-console-client-909.test.ts`.
 */

const NAME = "*gh*";
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const PATH_BEFORE = process.env.PATH;
const PRIVATE_HOME = "c909-home-";
const PRIVATE_REPO = "c909-repo-";

/** The stand-in named `gh`: what it prints is asked by its first word; a line it is not told of answers by one line a word. */
const STAND_IN = `#!/bin/sh
# A stand-in named gh (#909). It never reaches GitHub: it prints what its words ask and exits with the code they
# name. Every call is written to the file named by GH909_LOG: its arguments, one by line, then a line of two dashes.
if [ -n "\${GH909_LOG:-}" ]; then
  for a in "$@"; do printf '%s\\n' "$a" >> "$GH909_LOG"; done
  printf -- '--\\n' >> "$GH909_LOG"
fi
case "\${1:-}" in
  args) shift; for a in "$@"; do printf 'arg:%s\\n' "$a"; done ;;
  cwd) pwd -P ;;
  out) shift; printf '%s\\n' "$*" ;;
  err) shift; printf '%s\\n' "$*" >&2 ;;
  both) printf 'out-1\\n'; printf 'err-1\\n' >&2; printf 'out-2\\n'; printf 'err-2\\n' >&2 ;;
  fail) printf 'gh: not found (HTTP 404)\\n' >&2; exit 1 ;;
  exit) exit "$2" ;;
  long) i=1; while [ "$i" -le "$2" ]; do printf 'line %s\\n' "$i"; i=$((i + 1)); done ;;
  sleep) printf 'pid %s\\n' "$$"; sleep "$2"; printf 'slept\\n' ;;
  tree) sleep 60 & printf 'pid %s\\nchild %s\\n' "$$" "$!"; wait ;;
  ask) read -r answer; printf 'answered:[%s]\\n' "$answer" ;;
  late) trap '' HUP; printf 'first\\n'; sleep 0.5; printf 'late\\n'; exit 3 ;;
  tailx) printf 'line\\n'; printf 'tail'; exit 3 ;;
  *) for a in "$@"; do printf 'arg:%s\\n' "$a"; done ;;
esac
`;

/** A folder of this file under the temp folder of the run, removed after its operand was READ (docs/learnings.md). */
function removePrivate(path: string | undefined, prefix: string): void {
  if (path === undefined) return;
  const real = realpathSync(path);
  const expected = join(realpathSync(tmpdir()), prefix);
  if (!real.startsWith(expected) || real.length <= expected.length) throw new Error(`kept: not a private folder of this file: ${path}`);
  rmSync(real, { recursive: true, force: true });
}

/** Every file under PATH, by its path relative to it; a folder whose name is in SKIP is not entered. */
function filesUnder(path: string, relative = "", skip: readonly string[] = []): string[] {
  return readdirSync(path, { withFileTypes: true }).flatMap((entry) => {
    const name = relative === "" ? entry.name : `${relative}/${entry.name}`;
    if (entry.isDirectory()) return skip.includes(entry.name) ? [] : filesUnder(join(path, entry.name), name, skip);
    return [name];
  });
}

/** The number after WORD at the start of a line of the stand-in (`pid 123`, `child 456`); NaN when the line is not of that shape. */
const numberAfter = (line: string | undefined, word: string): number => Number(new RegExp(`^${word} (\\d+)$`).exec(line ?? "")?.[1]);

/** Is the process of this pid alive? (Signal 0 reaches a process that is not yet reaped.) */
const alive = (pid: number): boolean => {
  try { process.kill(pid, 0); return true; } catch { return false; }
};

describe("#909 — a GitHub console over gh: M-x gh opens *gh* on comint; Enter runs gh with the words of the line", () => {
  let fixture: EditorFixture;
  let editor: Editor;
  let home: string | undefined;
  let repo: string | undefined;
  let log = "";
  const previousHome = process.env.HOME;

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
  /** The command gh by its name, as M-x runs it: from the buffer that is current. */
  const open = (): void => { evalTlisp('(funcall "gh")'); };
  /** The file PATH is opened and the editor is on it: the row proves this before it goes on. */
  const openFile = (path: string): void => {
    evalTlisp(`(find-file-open "${path}")`);
    expect(evalTlisp("(buffer-filename)")).toBe(path);
  };
  /** What the row reads of the buffer shown: its name, its major mode, the state of the editor, the cursor, the count of the fixed lines, the lines of the buffer and the status line. */
  const state = (): { buffer: string; majorMode: string; mode: string; line: number; column: number; fixed: number; lines: string[]; status: string; process: string | null } => {
    const a = evalTlisp("(list (buffer-name) (major-mode-get) (editor-mode) (cursor-line) (cursor-column) (buffer-fixed-lines) (buffer-lines) (editor-status) (comint-process-status (buffer-name)))") as unknown[];
    return { buffer: String(a[0]), majorMode: String(a[1]), mode: String(a[2]), line: Number(a[3]), column: Number(a[4]), fixed: Number(a[5]), lines: a[6] as string[], status: String(a[7] ?? ""), process: (a[8] as string | null) ?? null };
  };
  const lines = (): string[] => evalTlisp("(buffer-lines)") as string[];
  const status = (): string => String(evalTlisp("(editor-status)") ?? "");
  /** The lines of the buffer NAME, shown or not, read from the editor: no buffer is switched to read them. */
  const hiddenLinesOf = (name: string): string[] => {
    const buffer = (editor as unknown as { buffers: Map<string, { getContent(): { _tag: string; right?: string } }> }).buffers.get(name);
    return buffer === undefined ? [] : String(buffer.getContent().right).split("\n");
  };
  /** Waits until PREDICATE holds of the lines of the buffer shown; fails the row with what the buffer holds when it never does. */
  const until = async (predicate: (lines: string[]) => boolean, what: string, deadlineMs = 15_000): Promise<string[]> => {
    const startAt = Date.now();
    for (;;) {
      const now = lines();
      if (predicate(now)) return now;
      if (Date.now() - startAt > deadlineMs) throw new Error(`timed out waiting for ${what}: the buffer holds ${JSON.stringify(now)}; the process is ${JSON.stringify(evalTlisp("(comint-process-status (buffer-name))"))}; the status line says ${JSON.stringify(status())}`);
      await sleep(25);
    }
  };
  /** Waits until the buffer NAME (shown or not) has COUNT lines; answers them. */
  const untilHidden = async (name: string, count: number): Promise<string[]> => {
    const hidden = (): string[] => String(((editor as unknown as { buffers: Map<string, { getContent(): { _tag: string; right?: string } }> }).buffers.get(name)!.getContent()).right).split("\n");
    const deadline = Date.now() + 15_000;
    while (hidden().length < count && Date.now() < deadline) await sleep(25);
    expect(hidden().length).toBeGreaterThanOrEqual(count);
    return hidden();
  };
  /** Sends INPUT from the insert state: it is typed and Enter is pressed; answers with the lines of the buffer once the command has written MORE lines under the line sent. */
  const send = async (input: string, more = 1): Promise<string[]> => {
    const before = (evalTlisp("(buffer-line-count)")) as number;
    await type(input);
    await press("Enter");
    // the line sent is one line more by itself (the input becomes the transcript and a new input line opens)
    return until((ls) => ls.length >= before + 1 + more, `an answer to ${JSON.stringify(input)}`);
  };
  /** What the stand-in received: its calls, each the words of a line; `--` ends a call. */
  const calls = (): string[][] => {
    if (!existsSync(log)) return [];
    const text = readFileSync(log, "utf8");
    return text === "" ? [] : text.split("--\n").filter((part) => part !== "").map((part) => part.split("\n").filter((l) => l !== ""));
  };
  /** The buffer NAME is killed by the primitive, as :bd and M-x kill-buffer kill it. */
  const killBuffer = (name: string = NAME): void => { expect(evalTlisp(`(buffer-kill "${name}")`)).toBe(name); };

  beforeEach(async () => {
    // a private HOME, made BEFORE the editor: nothing under the HOME of the account is read (the login of gh is there)
    home = mkdtempSync(join(tmpdir(), PRIVATE_HOME));
    process.env.HOME = home;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    mkdirSync(join(home, "bin"));
    writeFileSync(join(home, "bin", "gh"), STAND_IN, { mode: 0o755 });
    // the witness: the same file under a name no other folder has
    writeFileSync(join(home, "bin", "gh909-witness"), STAND_IN, { mode: 0o755 });
    log = join(home, "calls.log");
    process.env.GH909_LOG = log;
    // the stand-in is FIRST on the PATH of the editor: the real gh is never reached
    process.env.PATH = `${join(home, "bin")}:${PATH_BEFORE}`;
    repo = mkdtempSync(join(tmpdir(), PRIVATE_REPO));
    writeFileSync(join(repo, "notes.txt"), "one\n");
    fixture = await createEditorFixture({ initialContent: "first\nsecond\nthird\n" });
    editor = fixture.editor;
    evalTlisp('(progn (buffer-switch "test") (cursor-move 1 3) t)');
    // the row proves its setup before it runs: the door of a console reaches a program of the folder of the stand-in
    // by its name (through the environment of the editor as it stands), or nothing else runs. Its call goes to a log
    // of its own: the log of the row holds the calls of the row alone.
    expect(process.env.PATH!.split(":")[0]).toBe(join(home, "bin"));
    // The witness runs where the door exists: on a tree that has no `comint-console` no row can reach any gh (the rows
    // that guard what must not change stay green there, by design).
    if (evalTlisp("(if (fboundp 'comint-console) t nil)") === true) {
      process.env.GH909_LOG = join(home, "witness.log");
      evalTlisp(`(comint-console "gh909-witness" (list) "*gh909-witness*" "${home}")`);
      expect(evalTlisp("(buffer-name)")).toBe("test");
      evalTlisp('(comint-send "*gh909-witness*" "args door\\n")');
      const deadline = Date.now() + 15_000;
      while (hiddenLinesOf("*gh909-witness*").length < 2 && Date.now() < deadline) await sleep(25);
      evalTlisp('(comint-kill "*gh909-witness*")');
      expect(hiddenLinesOf("*gh909-witness*")).toEqual(["arg:door", ""]);
      evalTlisp('(buffer-kill "*gh909-witness*")');
      expect(evalTlisp("(buffer-name)")).toBe("test");
      expect(evalTlisp("(cursor-line)")).toBe(1);
      process.env.GH909_LOG = log;
    }
  }, 60_000);

  afterEach(async () => {
    try {
      // the programs the rows started are ended by name, before the editor goes
      for (const name of (evalTlisp("(comint-list)") ?? []) as string[]) evalTlisp(`(comint-kill "${name}")`);
    } finally {
      fixture.dispose();
      if (previousHome === undefined) delete process.env.HOME; else process.env.HOME = previousHome;
      delete process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
      delete process.env.GH909_LOG;
      process.env.PATH = PATH_BEFORE;
      removePrivate(home, PRIVATE_HOME);
      removePrivate(repo, PRIVATE_REPO);
      home = undefined; repo = undefined;
    }
  }, 60_000);

  // ── C-1: the console opens ──────────────────────────────────────────────
  test("C-1: the gh the console runs is the stand-in: its log holds the call with the words of the line and nothing else (the hook proved the door before this row)", { timeout: 60_000 }, async () => {
    open();
    await send("args stand-in");
    expect(calls()).toEqual([["args", "stand-in"]]);
  });

  test("C-1: M-x gh opens one buffer *gh* in the major mode comint-mode, in the insert state, its cursor on the input line, and it is a buffer of comint", { timeout: 60_000 }, () => {
    expect(evalTlisp("(comint-list)")).toEqual([]);
    expect(evalTlisp("(member \"*gh*\" (buffer-list))")).toBeNull();
    open();
    expect(state()).toMatchObject({ buffer: NAME, majorMode: "comint-mode", mode: "insert", line: 0, column: 0, fixed: 0, lines: [""], process: "running" });
    expect(evalTlisp("(comint-buffer-p \"*gh*\")")).toBe(true);
    expect(evalTlisp("(comint-list)")).toEqual([NAME]);
    // one console: the buffer is named once among the buffers
    expect((evalTlisp("(buffer-list)") as string[]).filter((name) => name === NAME)).toHaveLength(1);
    // nothing ran: the stand-in received no call
    expect(calls()).toEqual([]);
  });

  test("C-1: no key is bound to gh: no binding of the table of the keys names it, no key of the keymap of comint, and no module of the core binds a key to it (a row that guards what must not change)", { timeout: 60_000 }, () => {
    const table = evalTlisp("(key-bindings)") as string[][];
    // the row proves its setup: the table holds bindings, among them one of the mode of comint, so a binding of gh would be seen
    expect(table.length).toBeGreaterThan(100);
    expect(table.some((row) => row[1] === "(comint-send-input)")).toBe(true);
    expect(table.filter((row) => /\(gh\)/.test(row[1]!))).toEqual([]);
    // the keymap of comint: its four keys, resolved in a buffer that has it, name the commands of comint
    const shown = evalTlisp("(buffer-name)");
    evalTlisp("(comint-mode)");
    const forms = ["Enter", "M-p", "M-n", "C-c C-c"].map((key) => JSON.stringify(evalTlisp(`(key-binding-resolve "${key}")`)));
    expect(forms.filter((form) => form.includes("(comint-"))).toHaveLength(4);
    evalTlisp(`(buffer-switch "${shown}")`);
    // the modules of the core: no line binds a key to gh, in a keymap or in the table
    const core = join(import.meta.dir, "../../src/tlisp/core");
    const lines = filesUnder(core).filter((name) => name.endsWith(".tlisp")).flatMap((name) => readFileSync(join(core, name), "utf8").split("\n"));
    const bindings = lines.filter((line) => /keymap-set-key|\(key-bind /.test(line));
    expect(bindings.length).toBeGreaterThan(100);
    expect(bindings.filter((line) => /\(gh\)/.test(line))).toEqual([]);
  });

  test("C-1: gh is a command of the editor: it has its page, and the status line says where its commands run", { timeout: 60_000 }, () => {
    const page = evalTlisp('(describe-function-data "gh")') as { docstring?: string } | null;
    expect(page).not.toBeNull();
    expect(String(page?.docstring)).toMatch(/console/i);
    open();
    expect(status()).toMatch(/gh: /);
  });

  // ── C-2: a line then Enter ──────────────────────────────────────────────
  test("C-2: a line then Enter: gh runs ONCE with the words of the line as its arguments, nothing added; its output is under the line; the cursor is on the next input line", { timeout: 60_000 }, async () => {
    open();
    const input = "issue list --assignee @me";
    await type(input);
    expect(state()).toMatchObject({ mode: "insert", line: 0, column: input.length, lines: [input] });
    await press("Enter");
    const got = await until((ls) => ls.includes("arg:@me"), "the output of gh under the line");
    expect(got).toEqual(["issue list --assignee @me", "arg:issue", "arg:list", "arg:--assignee", "arg:@me", ""]);
    // the words of the line, as they were typed, and nothing else: no `gh`, no repository, no flag
    expect(calls()).toEqual([["issue", "list", "--assignee", "@me"]]);
    // the line is a line of the transcript now; a new empty input line is under the output, the cursor at its start
    expect(state()).toMatchObject({ mode: "insert", line: 5, column: 0, fixed: 5 });
    expect(status()).not.toMatch(/Failed|fixed|Unbound|rror/);
  });

  test("C-2: the line stays in the buffer as it was typed; its words are split on blanks: two blanks give two words, and a quoted word is two words with their quotes", { timeout: 60_000 }, async () => {
    open();
    // a quote is not TYPED in the insert state (the electric pair would add its twin): the line is put on the input line
    evalTlisp('(progn (buffer-insert "pr  view \\"a b\\"") t)');
    await press("Enter");
    await until((ls) => ls.includes('arg:"a'), "the output of gh under the line");
    expect(state().lines).toEqual(['pr  view "a b"', "arg:pr", "arg:view", 'arg:"a', 'arg:b"', ""]);
    expect(calls()).toEqual([["pr", "view", '"a', 'b"']]);
    // blanks at the start of a line are not a word
    evalTlisp('(progn (buffer-insert "  args lead") t)');
    await press("Enter");
    await until((ls) => ls.includes("arg:lead"), "the answer to the line with blanks at its start");
    expect(calls()).toEqual([["pr", "view", '"a', 'b"'], ["args", "lead"]]);
  });

  test("C-2: a second line runs after the first, and its output is under its own line", { timeout: 60_000 }, async () => {
    open();
    await send("args one");
    await send("out two");
    expect(state().lines).toEqual(["args one", "arg:one", "out two", "two", ""]);
    expect(calls()).toEqual([["args", "one"], ["out", "two"]]);
  });

  test("C-2: Enter on an empty input runs nothing: the buffer, the calls and the history are as they were", { timeout: 60_000 }, async () => {
    open();
    await press("Enter");
    await sleep(300);
    expect(state()).toMatchObject({ mode: "insert", line: 0, column: 0, fixed: 0, lines: [""] });
    await send("args one");
    await press("Enter");
    await sleep(300);
    expect(state().lines).toEqual(["args one", "arg:one", ""]);
    expect(calls()).toEqual([["args", "one"]]);
    await press("M-p");
    expect(state().lines.slice(-1)).toEqual(["args one"]);
    await press("M-p");
    expect(state().lines.slice(-1)).toEqual(["args one"]);
  });

  // ── C-3: the folder ─────────────────────────────────────────────────────
  test("C-3: the command runs in the folder of the file of the buffer that was current when the console opened", { timeout: 60_000 }, async () => {
    openFile(join(repo!, "notes.txt"));
    open();
    expect(state().buffer).toBe(NAME);
    expect(status()).toBe(`gh: commands run in ${repo}`);
    await send("cwd");
    expect(state().lines).toEqual(["cwd", realpathSync(repo!), ""]);
  });

  test("C-3: from a buffer with no file the command runs in the folder of the editor (process-cwd)", { timeout: 60_000 }, async () => {
    // the buffer of the fixture has no file
    expect(evalTlisp("(buffer-filename)")).toBeNull();
    open();
    await send("cwd");
    expect(state().lines).toEqual(["cwd", realpathSync(process.cwd()), ""]);
  });

  test("C-3: the folder is the one at the opening: after another file is shown, a second M-x gh shows the console that is open, and a line still runs in the folder of the first buffer", { timeout: 60_000 }, async () => {
    const other = mkdtempSync(join(tmpdir(), PRIVATE_REPO));
    try {
      openFile(join(repo!, "notes.txt"));
      open();
      await send("args one");
      writeFileSync(join(other, "notes.txt"), "x\n");
      openFile(join(other, "notes.txt"));
      expect(evalTlisp("(buffer-filename)")).toBe(join(other, "notes.txt"));
      open();
      // the console that is open: its name, its transcript, one console on the list of comint
      expect(state().buffer).toBe(NAME);
      expect(state().lines).toEqual(["args one", "arg:one", ""]);
      expect(evalTlisp("(comint-list)")).toEqual([NAME]);
      await send("cwd");
      expect(state().lines.at(-2)).toBe(realpathSync(repo!));
      expect(calls()).toEqual([["args", "one"], ["cwd"]]);
    } finally {
      removePrivate(other, PRIVATE_REPO);
    }
  });

  // ── C-4: the line of exit ───────────────────────────────────────────────
  test("C-4: a line [exit N] is under the output when the code is not 0, and there is none when the code is 0", { timeout: 60_000 }, async () => {
    open();
    await send("args fine");
    expect(state().lines).toEqual(["args fine", "arg:fine", ""]);
    await send("exit 3", 1);
    expect(state().lines.slice(-3)).toEqual(["exit 3", "[exit 3]", ""]);
    await send("out after", 1);
    expect(state().lines.slice(-3)).toEqual(["out after", "after", ""]);
  });

  test("C-4: the line of exit is a line of the transcript: the cursor is on the input line under it, and it cannot be changed", { timeout: 60_000 }, async () => {
    open();
    await send("exit 7", 1);
    expect(state()).toMatchObject({ mode: "insert", line: 2, column: 0, fixed: 2, lines: ["exit 7", "[exit 7]", ""] });
    expect(String(either('(progn (cursor-move 1 0) (buffer-insert "x"))').left?.message)).toMatch(/are fixed and keep their text/);
  });

  // ── C-5: the error output ───────────────────────────────────────────────
  test("C-5: what the program writes on its error output lands in the buffer too, and in the order it was written", { timeout: 60_000 }, async () => {
    open();
    await send("both", 4);
    expect(state().lines).toEqual(["both", "out-1", "err-1", "out-2", "err-2", ""]);
  });

  test("C-5: a command that fails: its message on the error output, then its line of exit", { timeout: 60_000 }, async () => {
    open();
    await send("fail", 2);
    expect(state().lines).toEqual(["fail", "gh: not found (HTTP 404)", "[exit 1]", ""]);
    await send("err just a warning", 1);
    expect(state().lines.slice(-3)).toEqual(["err just a warning", "just a warning", ""]);
  });

  // ── C-6: a long output ──────────────────────────────────────────────────
  test("C-6: an output of 200 lines lands in the buffer whole, and the cursor is on the input line under it", { timeout: 60_000 }, async () => {
    open();
    const expected = ["long 200", ...Array.from({ length: 200 }, (_, i) => `line ${i + 1}`), ""];
    await send("long 200", 200);
    expect(state().lines).toEqual(expected);
    expect(state()).toMatchObject({ mode: "insert", line: 201, column: 0, fixed: 201 });
    // a draft typed while the lines come stays on the input line (the rows of #908): the next line is sent from there
    await send("args last");
    expect(state().lines.slice(-2)).toEqual(["arg:last", ""]);
  });

  // ── C-7: the history, a second M-x gh ───────────────────────────────────
  test("C-7: M-p puts the line before at the input line and M-n the line after; the input typed before the first M-p comes back after the last", { timeout: 60_000 }, async () => {
    open();
    await send("issue list");
    await send("pr view 904");
    await type("dra");
    await press("M-p");
    expect(state()).toMatchObject({ mode: "insert", line: 7, column: 11, lines: ["issue list", "arg:issue", "arg:list", "pr view 904", "arg:pr", "arg:view", "arg:904", "pr view 904"] });
    await press("M-p");
    expect(state().lines.slice(-1)).toEqual(["issue list"]);
    await press("M-p");
    expect(state().lines.slice(-1)).toEqual(["issue list"]);
    await press("M-n");
    expect(state().lines.slice(-1)).toEqual(["pr view 904"]);
    await press("M-n");
    expect(state().lines.slice(-1)).toEqual(["dra"]);
    // a recalled line is sent again as it is
    for (let i = 0; i < 3; i++) await press("Backspace");
    await press("M-p");
    await press("Enter");
    await until((ls) => ls.filter((l) => l === "arg:pr").length === 2, "the answer to the recalled line");
    expect(calls()).toEqual([["issue", "list"], ["pr", "view", "904"], ["pr", "view", "904"]]);
  });

  test("C-7: a second M-x gh shows the console that is open: the same buffer, its transcript and its history kept, and no second console", { timeout: 60_000 }, async () => {
    open();
    await send("args one");
    await press("Escape");
    expect(state().mode).toBe("normal");
    evalTlisp('(buffer-switch "test")');
    expect(state().buffer).toBe("test");
    open();
    expect(state()).toMatchObject({ buffer: NAME, majorMode: "comint-mode", mode: "insert", line: 2, column: 0, lines: ["args one", "arg:one", ""] });
    expect(status()).toBe("gh: the console that is open");
    expect(evalTlisp("(comint-list)")).toEqual([NAME]);
    expect(calls()).toEqual([["args", "one"]]);
    await press("M-p");
    expect(state().lines.slice(-1)).toEqual(["args one"]);
    await press("M-n");
    await send("args two");
    expect(calls()).toEqual([["args", "one"], ["args", "two"]]);
  });

  test("C-7: the history is kept for the session only: after lines were sent and recalled, the private HOME and the folder of the editor hold no file they did not hold, and no file of a history is born under the temp folder", { timeout: 60_000 }, async () => {
    const before = filesUnder(home!).sort();
    expect(before).toContain("bin/gh");
    // the folder of the editor (the worktree: its two heavy folders are not entered) and the names under the temp
    // folder of the run, where other runs make folders of their own: only a name that says a history is refused
    const editorFiles = (): string[] => filesUnder(process.cwd(), "", ["node_modules", ".git"]).sort();
    const editorBefore = editorFiles();
    expect(editorBefore.length).toBeGreaterThan(50);
    const tempBefore = new Set(readdirSync(tmpdir()));
    open();
    await send("issue list");
    await press("M-p");
    await press("M-n");
    await sleep(300);
    expect(filesUnder(home!).sort()).toEqual([...before, "calls.log"].sort());
    expect(editorFiles()).toEqual(editorBefore);
    const born = readdirSync(tmpdir()).filter((name) => !tempBefore.has(name));
    expect(born.filter((name) => /history|comint|gh/i.test(name))).toEqual([]);
  });

  // ── C-8: a buffer of another mode is as before ──────────────────────────
  test("C-8: in a buffer with no file Enter in the insert state is a newline, as before", { timeout: 60_000 }, async () => {
    evalTlisp('(progn (editor-set-mode "insert") (cursor-move 1 6) t)');
    await press("Enter");
    expect(state()).toMatchObject({ buffer: "test", mode: "insert", line: 2, column: 0, lines: ["first", "second", "", "third", ""] });
  });

  test("C-8: in a buffer with no file M-p and M-n are bound to nothing, as before", { timeout: 60_000 }, async () => {
    await press("M-p");
    expect(status()).toBe("Unbound key: M-p");
    await press("M-n");
    expect(status()).toBe("Unbound key: M-n");
  });

  test("C-8: in a buffer opened from a file, in the major mode of its file, Enter in the insert state is a newline and M-p and M-n are bound to nothing, as before", { timeout: 60_000 }, async () => {
    openFile(join(repo!, "notes.txt"));
    const opened = state();
    // the row proves its setup: the buffer has a file, a major mode that is not the one of comint, and two lines
    expect(opened.majorMode).not.toBe("comint-mode");
    expect(opened.majorMode.length).toBeGreaterThan(0);
    expect(opened.lines).toEqual(["one", ""]);
    evalTlisp('(progn (editor-set-mode "insert") (cursor-move 0 4) t)');
    await press("Enter");
    expect(state()).toMatchObject({ buffer: opened.buffer, majorMode: opened.majorMode, mode: "insert", line: 1, column: 0, lines: ["one", "", ""] });
    // in the insert state an unbound key is said so (the row of C-7 of #908 reads the same words)
    await press("M-p");
    expect(status()).toBe("Unbound key in insert mode: M-p");
    await press("M-n");
    expect(status()).toBe("Unbound key in insert mode: M-n");
  });

  // ── C-9: a command that runs: its end, its order ────────────────────────
  test("C-9: the console closed with buffer-kill while a command runs: the command and the process it started are ended, and comint-list no longer names the console", { timeout: 60_000 }, async () => {
    open();
    await send("tree", 2);
    const own = numberAfter(state().lines[1], "pid");
    const child = numberAfter(state().lines[2], "child");
    // the row proves its setup: both are alive, and the command is the console's
    expect(Number.isInteger(own) && Number.isInteger(child)).toBe(true);
    expect(alive(own)).toBe(true);
    expect(alive(child)).toBe(true);
    expect(state().process).toBe("running");
    killBuffer();
    const deadline = Date.now() + 10_000;
    while ((alive(own) || alive(child)) && Date.now() < deadline) await sleep(25);
    expect(alive(own)).toBe(false);
    expect(alive(child)).toBe(false);
    expect(evalTlisp("(comint-list)")).toEqual([]);
    expect(evalTlisp("(comint-buffer-p \"*gh*\")")).toBe(false);
  });

  test("C-9: the console closed while a command runs: the lines that waited are not run", { timeout: 60_000 }, async () => {
    open();
    await send("tree", 2);
    // a second line is given while the first runs: it waits
    await send("args later", 0);
    expect(state().lines.slice(-2)).toEqual(["args later", ""]);
    killBuffer();
    await sleep(1500);
    expect(calls()).toEqual([["tree"]]);
  });

  test("C-9: the console's buffer removed by a state set from outside (the door of the command kill-buffer of the protocol): the command is ended too", { timeout: 60_000 }, async () => {
    open();
    await send("tree", 2);
    const own = numberAfter(state().lines[1], "pid");
    const child = numberAfter(state().lines[2], "child");
    expect(alive(own) && alive(child)).toBe(true);
    const stateBefore = editor.getState();
    const buffers = new Map(stateBefore.buffers);
    expect(buffers.delete(NAME)).toBe(true);
    editor.setEditorState({ ...stateBefore, buffers });
    const deadline = Date.now() + 10_000;
    while ((alive(own) || alive(child)) && Date.now() < deadline) await sleep(25);
    expect(alive(own)).toBe(false);
    expect(alive(child)).toBe(false);
    expect(evalTlisp("(comint-list)")).toEqual([]);
  });

  test("C-9: a workspace that does not hold the console is applied: the command is ended too, and the next M-x gh opens a new console", { timeout: 60_000 }, async () => {
    evalTlisp('(buffer-switch "test")');
    const saved = editor.exportWorkspace();
    expect(saved.buffers.has(NAME)).toBe(false);
    open();
    await send("tree", 2);
    const own = numberAfter(state().lines[1], "pid");
    const child = numberAfter(state().lines[2], "child");
    expect(alive(own) && alive(child)).toBe(true);
    editor.applyWorkspace(saved);
    const deadline = Date.now() + 10_000;
    while ((alive(own) || alive(child)) && Date.now() < deadline) await sleep(25);
    expect(alive(own)).toBe(false);
    expect(alive(child)).toBe(false);
    expect(evalTlisp("(comint-list)")).toEqual([]);
    evalTlisp('(buffer-switch "test")');
    open();
    expect(state()).toMatchObject({ buffer: NAME, mode: "insert", lines: [""] });
    expect(evalTlisp("(comint-list)")).toEqual([NAME]);
  });

  test("C-9: C-c C-c in the insert state ends the command that runs with its line [exit 130]; the console stays and takes the next line", { timeout: 60_000 }, async () => {
    open();
    await send("sleep 30", 1);
    expect(state().lines).toEqual(["sleep 30", expect.stringMatching(/^pid \d+$/), ""]);
    await press("C-c");
    await press("C-c");
    await until((ls) => ls.includes("[exit 130]"), "the line of exit of the interrupted command");
    expect(state().lines.slice(-3)).toEqual([expect.stringMatching(/^pid \d+$/), "[exit 130]", ""]);
    expect(state().process).toBe("running");
    await send("args after");
    expect(state().lines.slice(-2)).toEqual(["arg:after", ""]);
    expect(calls()).toEqual([["sleep", "30"], ["args", "after"]]);
  });

  test("C-9: C-c C-c in the normal state ends the command that runs too", { timeout: 60_000 }, async () => {
    open();
    await send("sleep 30", 1);
    await press("Escape");
    expect(state().mode).toBe("normal");
    await press("C-c");
    await press("C-c");
    await until((ls) => ls.includes("[exit 130]"), "the line of exit of the interrupted command");
    // the line of exit went in above the input: the cursor followed it down
    expect(state()).toMatchObject({ mode: "normal", process: "running", line: 3, column: 0 });
  });

  test("C-9: a command that asks a question reads nothing of the editor: it gets no answer and ends at once", { timeout: 60_000 }, async () => {
    open();
    await send("ask name?", 1);
    expect(state().lines).toEqual(["ask name?", "answered:[]", ""]);
  });

  test("C-9: a line given while a command runs waits for it: the commands run one after the other, in the order of their lines", { timeout: 60_000 }, async () => {
    open();
    await send("sleep 1", 1);
    await send("args next", 0);
    expect(state().lines).toEqual(["sleep 1", expect.stringMatching(/^pid \d+$/), "args next", ""]);
    await until((ls) => ls.includes("arg:next"), "the answer to the second line");
    // what a command writes goes right above the input line: the end of the first command stands after the line of the
    // second, and before the answer to it
    expect(state().lines).toEqual(["sleep 1", expect.stringMatching(/^pid \d+$/), "args next", "slept", "arg:next", ""]);
    expect(state()).toMatchObject({ mode: "insert", line: 5, column: 0, fixed: 5 });
  });

  test("C-9: the folder of the console is gone while it is open: a line then says what the system said with [exit 127], the console stays, and a line answers again when the folder is back", { timeout: 60_000 }, async () => {
    const gone = join(repo!, "gone");
    mkdirSync(gone);
    writeFileSync(join(gone, "notes.txt"), "one\n");
    openFile(join(gone, "notes.txt"));
    open();
    // the folder is removed by its READ name: it is under the private folder of the row, and nothing else is
    expect(realpathSync(gone).startsWith(realpathSync(repo!) + "/")).toBe(true);
    rmSync(realpathSync(gone), { recursive: true, force: true });
    expect(existsSync(gone)).toBe(false);
    await send("args here", 2);
    expect(state().lines.slice(0, 3)).toEqual(["args here", `the folder of this console is not there any more: ${gone}`, "[exit 127]"]);
    expect(state().process).toBe("running");
    expect(evalTlisp("(comint-list)")).toEqual([NAME]);
    mkdirSync(gone);
    await send("args back", 1);
    expect(state().lines.slice(-2)).toEqual(["arg:back", ""]);
    expect(calls()).toEqual([["args", "back"]]);
  });

  test("C-9: gh is not on the PATH: what the system said lands in the buffer with [exit 127], and the console stays", { timeout: 60_000 }, async () => {
    open();
    // a PATH without the stand-in and without the folder of the real gh: no gh is reached at all
    process.env.PATH = "/usr/bin:/bin";
    try {
      await send("issue list", 2);
    } finally {
      process.env.PATH = `${join(home!, "bin")}:${PATH_BEFORE}`;
    }
    expect(state().lines.slice(0, 3)).toEqual(["issue list", expect.stringMatching(/gh/), "[exit 127]"]);
    expect(state().process).toBe("running");
    await send("args back", 1);
    expect(state().lines.slice(-2)).toEqual(["arg:back", ""]);
    expect(calls()).toEqual([["args", "back"]]);
  });

  test("C-9: a line and an exit that come after comint-kill land nowhere: the buffer, which stays, gains no line and no line of exit", { timeout: 60_000 }, async () => {
    open();
    await send("late", 1);
    expect(state().lines).toEqual(["late", "first", ""]);
    // the row proves its setup: the command is running and will write a line and end with 3 half a second after its first
    expect(state().process).toBe("running");
    evalTlisp(`(comint-kill "${NAME}")`);
    await sleep(2500);
    expect(state().lines).toEqual(["late", "first", ""]);
    expect(evalTlisp("(comint-list)")).toEqual([]);
  });

  test("C-9: the same, and a second M-x gh before the end: the new console holds its input line alone", { timeout: 60_000 }, async () => {
    open();
    await send("late", 1);
    evalTlisp(`(comint-kill "${NAME}")`);
    open();
    expect(state().lines).toEqual([""]);
    await sleep(2500);
    expect(state().lines).toEqual([""]);
    expect(evalTlisp("(comint-list)")).toEqual([NAME]);
  });

  test("C-5: a last text with no end of line is a line of its own under the lines before it, and the line of exit follows it", { timeout: 60_000 }, async () => {
    open();
    await send("tailx", 3);
    expect(state().lines).toEqual(["tailx", "line", "tail", "[exit 3]", ""]);
  });

  test("C-10: a console opened again under the name of one whose command runs ends that command and the process it started, and a line then answers once", { timeout: 60_000 }, async () => {
    const standIn = join(home!, "bin", "gh");
    evalTlisp(`(comint-console "${standIn}" (list) "*c909-x*" "${repo}")`);
    evalTlisp('(comint-send "*c909-x*" "tree\\n")');
    const deadline = Date.now() + 15_000;
    while (hiddenLinesOf("*c909-x*").length < 3 && Date.now() < deadline) await sleep(25);
    const held = hiddenLinesOf("*c909-x*");
    const own = numberAfter(held[0], "pid");
    const child = numberAfter(held[1], "child");
    expect(alive(own) && alive(child)).toBe(true);
    evalTlisp(`(comint-console "${standIn}" (list) "*c909-x*" "${repo}")`);
    const ended = Date.now() + 10_000;
    while ((alive(own) || alive(child)) && Date.now() < ended) await sleep(25);
    expect(alive(own) && alive(child)).toBe(false);
    expect(evalTlisp("(comint-list)")).toEqual(["*c909-x*"]);
    evalTlisp('(comint-send "*c909-x*" "args once\\n")');
    const answered = Date.now() + 15_000;
    while (!hiddenLinesOf("*c909-x*").includes("arg:once") && Date.now() < answered) await sleep(25);
    await sleep(300);
    expect(hiddenLinesOf("*c909-x*").filter((line) => line === "arg:once")).toHaveLength(1);
    expect(calls()).toEqual([["tree"], ["args", "once"]]);
  });

  test("C-9: comint-kill ends the command that runs, the lines that waited, and forgets the console; Enter in its buffer then sends nothing", { timeout: 60_000 }, async () => {
    open();
    await send("tree", 2);
    const own = numberAfter(state().lines[1], "pid");
    const child = numberAfter(state().lines[2], "child");
    expect(alive(own) && alive(child)).toBe(true);
    await send("args later", 0);
    evalTlisp('(comint-kill "*gh*")');
    const deadline = Date.now() + 10_000;
    while ((alive(own) || alive(child)) && Date.now() < deadline) await sleep(25);
    expect(alive(own) && alive(child)).toBe(false);
    expect(evalTlisp("(comint-list)")).toEqual([]);
    await sleep(500);
    expect(calls()).toEqual([["tree"]]);
    // the buffer is still there, in its mode; Enter says it is no longer a buffer of comint
    await type("args x");
    await press("Enter");
    expect(status()).toBe("Not a comint buffer");
  });

  test("C-7: a console whose buffer was renamed is not the console that is open: the next M-x gh ends its command, forgets it, and opens a new console", { timeout: 60_000 }, async () => {
    open();
    await send("tree", 2);
    const own = numberAfter(state().lines[1], "pid");
    const child = numberAfter(state().lines[2], "child");
    expect(alive(own) && alive(child)).toBe(true);
    // the buffer is renamed: the console keeps the name it was opened under, and no buffer has it any more
    evalTlisp('(buffer-rename "*gh-renamed*")');
    expect(evalTlisp("(buffer-name)")).toBe("*gh-renamed*");
    expect(evalTlisp('(comint-buffer-p "*gh*")')).toBe(true);
    expect(evalTlisp('(member "*gh*" (buffer-list))')).toBeNull();
    open();
    const deadline = Date.now() + 10_000;
    while ((alive(own) || alive(child)) && Date.now() < deadline) await sleep(25);
    expect(alive(own) && alive(child)).toBe(false);
    expect(state()).toMatchObject({ buffer: NAME, mode: "insert", lines: [""] });
    expect(evalTlisp("(comint-list)")).toEqual([NAME]);
  });

  test("C-9: a signal given with comint-signal reaches the command that runs AND the process it started (its group)", { timeout: 60_000 }, async () => {
    open();
    await send("tree", 2);
    const own = numberAfter(state().lines[1], "pid");
    const child = numberAfter(state().lines[2], "child");
    expect(alive(own) && alive(child)).toBe(true);
    // SIGTERM, not the SIGINT of C-c C-c: a command a shell starts with an ampersand ignores SIGINT (POSIX), so
    // the interrupt would end nothing whatever the code does: such a command and its child ignore SIGINT (M-19)
    expect(evalTlisp(`(comint-signal "${NAME}" "SIGTERM")`)).toBeNull();
    await until((ls) => ls.includes("[exit 143]"), "the line of exit of the signalled command");
    const deadline = Date.now() + 10_000;
    while ((alive(own) || alive(child)) && Date.now() < deadline) await sleep(25);
    expect(alive(own)).toBe(false);
    expect(alive(child)).toBe(false);
  });

  test("C-9: a state set from outside that KEEPS the console ends nothing: the command that runs goes on", { timeout: 60_000 }, async () => {
    open();
    await send("tree", 2);
    const own = numberAfter(state().lines[1], "pid");
    const child = numberAfter(state().lines[2], "child");
    expect(alive(own) && alive(child)).toBe(true);
    const stateBefore = editor.getState();
    editor.setEditorState({ ...stateBefore, buffers: new Map(stateBefore.buffers) });
    await sleep(400);
    expect(alive(own) && alive(child)).toBe(true);
    expect(evalTlisp(`(comint-process-status "${NAME}")`)).toBe("running");
    expect(evalTlisp("(comint-list)")).toEqual([NAME]);
  });

  test("C-9: a workspace that HOLDS the console is applied: the command that runs goes on, and the console is still the one open", { timeout: 60_000 }, async () => {
    evalTlisp('(buffer-switch "test")');
    open();
    await send("tree", 2);
    const own = numberAfter(state().lines[1], "pid");
    const child = numberAfter(state().lines[2], "child");
    expect(alive(own) && alive(child)).toBe(true);
    const saved = editor.exportWorkspace();
    expect(saved.buffers.has(NAME)).toBe(true);
    editor.applyWorkspace(saved);
    await sleep(400);
    expect(alive(own) && alive(child)).toBe(true);
    expect(evalTlisp(`(comint-process-status "${NAME}")`)).toBe("running");
    expect(evalTlisp(`(comint-buffer-p "${NAME}")`)).toBe(true);
  });

  // ── C-10: the primitive ─────────────────────────────────────────────────
  test("C-10: the primitive comint-console takes a program, a list of strings, a buffer and a folder: a wrong count, a wrong type or a folder that is not there is refused, and nothing is started and no buffer is made", { timeout: 60_000 }, () => {
    const dir = `"${repo}"`;
    const before = evalTlisp("(buffer-list)");
    const refused = (code: string): string => String(either(code).left?.message);
    expect(refused("(comint-console)")).toBe("comint-console requires 4 arguments: program, arguments, buffer, folder");
    expect(refused(`(comint-console "gh" (list) "${NAME}")`)).toBe("comint-console requires 4 arguments: program, arguments, buffer, folder");
    expect(refused(`(comint-console "gh" (list) "${NAME}" ${dir} "x")`)).toBe("comint-console requires 4 arguments: program, arguments, buffer, folder");
    expect(refused(`(comint-console 5 (list) "${NAME}" ${dir})`)).toBe("comint-console requires a string for argument at position 1");
    expect(refused(`(comint-console "gh" "args" "${NAME}" ${dir})`)).toBe("comint-console requires a list for argument at position 2");
    expect(refused(`(comint-console "gh" (list 1) "${NAME}" ${dir})`)).toBe("comint-console requires a string for element 1 of its list");
    expect(refused(`(comint-console "gh" (list) 5 ${dir})`)).toBe("comint-console requires a string for argument at position 3");
    expect(refused(`(comint-console "gh" (list) "${NAME}" 5)`)).toBe("comint-console requires a string for argument at position 4");
    // a folder that is not there, and a file where a folder is asked: refused before anything is made
    expect(refused(`(comint-console "gh" (list) "${NAME}" "${join(repo!, "no-such-folder")}")`)).toBe(`comint-console requires a folder for argument at position 4: ${join(repo!, "no-such-folder")} is not a folder`);
    expect(refused(`(comint-console "gh" (list) "${NAME}" "${join(repo!, "notes.txt")}")`)).toBe(`comint-console requires a folder for argument at position 4: ${join(repo!, "notes.txt")} is not a folder`);
    expect(evalTlisp("(buffer-list)")).toEqual(before);
    expect(evalTlisp("(comint-list)")).toEqual([]);
    expect(calls()).toEqual([]);
  });

  test("C-10: a console of another program: each line runs it with the words of the line AFTER the arguments it was given, in the folder it was given, in a buffer of comint", { timeout: 60_000 }, async () => {
    const standIn = join(home!, "bin", "gh");
    // one console is given an argument: the words of a line come after it
    evalTlisp(`(comint-console "${standIn}" (list "zzz") "*c909-first*" "${repo}")`);
    evalTlisp('(comint-send "*c909-first*" "one two\\n")');
    const first = (): string[] => hiddenLinesOf("*c909-first*");
    const waited = Date.now() + 15_000;
    while (first().length < 4 && Date.now() < waited) await sleep(25);
    evalTlisp('(comint-kill "*c909-first*")');
    expect(first()).toEqual(["arg:zzz", "arg:one", "arg:two", ""]);
    evalTlisp('(buffer-kill "*c909-first*")');
    expect(evalTlisp("(buffer-name)")).toBe("test");
    // another is given none, and the folder: the buffer is made by the module, in its mode; the buffer shown is still
    // the one shown
    evalTlisp(`(comint-console "${standIn}" (list) "*c909-other*" "${repo}")`);
    expect(evalTlisp("(comint-list)")).toEqual(["*c909-other*"]);
    evalTlisp('(progn (buffer-switch "*c909-other*") (editor-set-mode "insert") t)');
    expect(state()).toMatchObject({ buffer: "*c909-other*", majorMode: "comint-mode", mode: "insert", line: 0, column: 0, lines: [""] });
    await send("one two");
    expect(state().lines).toEqual(["one two", "arg:one", "arg:two", ""]);
    await send("cwd", 1);
    expect(state().lines.slice(-2)).toEqual([realpathSync(repo!), ""]);
    expect(calls()).toEqual([["zzz", "one", "two"], ["one", "two"], ["cwd"]]);
  });

  test("C-10: comint-process-status of a console is running, with no command and with one; comint-buffer-p names it while it is open", { timeout: 60_000 }, async () => {
    open();
    expect(evalTlisp(`(comint-process-status "${NAME}")`)).toBe("running");
    await send("sleep 0.3", 1);
    expect(evalTlisp(`(comint-process-status "${NAME}")`)).toBe("running");
    await until((ls) => ls.includes("slept"), "the end of the command");
    expect(evalTlisp(`(comint-process-status "${NAME}")`)).toBe("running");
    expect(evalTlisp(`(comint-buffer-p "${NAME}")`)).toBe(true);
  });
});
