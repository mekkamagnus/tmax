import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { existsSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restoreClientEnv, startTuiInPty, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";

/**
 * #872 — `M-x` sees a command defined in the session, through the REAL client: the daemon of the test's own process
 * on a private socket, the real terminal client in a pseudo-terminal, a private HOME made BEFORE the editor.
 * The cache of `M-x` was keyed on the generation of the registry alone, and a module load builds it again: so the
 * REPL is opened FIRST (its modules load), and `M-x` is opened and closed by its keys BEFORE the command is typed
 * at the prompt. The row proves that the generation of the registry is the same at its two opens of `M-x`: without
 * that, a module loaded in between would offer the command on the code before the fix too. The rows in the editor of
 * the process are in `mx-session-command-872.test.ts`.
 */

const COLS = 100, ROWS = 30;
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const screenRows = (frame: ScreenFrame): string[] => frame.text.split("\n").map((row) => row.replace(/\x1b\[[0-9;]*m/g, "").trimEnd());
/** The private folders this file makes under the temp folder of the run, by the prefix of their names. */
const PRIVATE_HOME = "mx872-chome-";
const PRIVATE_VAULT = "mx872-cvault-";
/**
 * Removes a private folder this file made — after READING its operand (docs/learnings.md: a removal never runs
 * on a path that was computed). The operand must be a folder under the temp folder of the run whose name begins
 * with PREFIX and goes on after it; anything else is kept and said, never removed. Both paths are compared as
 * the folders they name (`/tmp` and `/private/tmp` are one on macOS).
 */
function removePrivate(path: string | undefined, prefix: string): void {
  if (path === undefined) return;
  const real = realpathSync(path);
  const expected = join(realpathSync(tmpdir()), prefix);
  if (!real.startsWith(expected) || real.length <= expected.length) throw new Error(`kept: not a private folder of this file: ${path}`);
  rmSync(real, { recursive: true, force: true });
}

describe("#872: M-x sees a command typed at the prompt, through the real client", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let vault: string | undefined;
  let previousCwd: string | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };
  let tui: ReturnType<typeof startTuiInPty> | undefined;
  let evalIn: (code: string) => Promise<unknown> = async () => "";

  beforeEach(async () => {
    // the setup builds a daemon, opens a file and starts a real client: slower at the load of a suite of another
    // tab than on a quiet machine, so the hook carries a limit of its own (its last argument)
    home = mkdtempSync(join(tmpdir(), PRIVATE_HOME));
    vault = mkdtempSync(join(tmpdir(), PRIVATE_VAULT));
    previousCwd = process.cwd();
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    process.chdir(vault);
    server = new TmaxServer(testSocketPath("mx-session-872"), true);
    await server.start();
  }, 60_000);

  afterEach(async () => {
    await tui?.stop(); tui = undefined;
    try {
      await (server as unknown as { shutdown?: () => Promise<void> } | undefined)?.shutdown?.();
      server = undefined;
      if (previousCwd) process.chdir(previousCwd);
    } finally {
      restoreClientEnv(envBefore.HOME, envBefore.autosave);
      if (envBefore.shell === undefined) delete process.env.SHELL; else process.env.SHELL = envBefore.shell;
      removePrivate(home, PRIVATE_HOME);
      removePrivate(vault, PRIVATE_VAULT);
      home = undefined;
      vault = undefined;
    }
  });

  /** A file is open, the client is up, and the REPL is opened by its keys. The setup proves itself: the prompt is on the screen, the buffer is the one of the REPL. */
  async function openRepl(): Promise<void> {
    writeFileSync(join(vault!, "a.tlisp"), "(+ 1 2)\n");
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    const observer = new RemoteEditor(sockPath);
    await observer.start();
    const send = (m: string, p: Record<string, unknown>): Promise<unknown> => (observer as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest(m, p);
    /** What the eval of the daemon answers, as plain values: a list is a plain array on the wire, a hashmap a plain object. */
    const plain = (value: unknown): unknown => {
      if (Array.isArray(value)) return value.map(plain);
      const v = value as { type?: string; value?: unknown } | null;
      if (!v || typeof v !== "object") return value;
      if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
      if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plain(x)]));
      return v.value;
    };
    evalIn = async (code: string): Promise<unknown> => plain(await send("eval", { code }));
    await evalIn(`(find-file "${join(vault!, "a.tlisp")}")`);
    tui = startTuiInPty(sockPath, home!, COLS, ROWS);
    await tui.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("(+ 1 2)"), "the file on the screen", tui.mark(), 40_000);
    await tui.takeKeys();
    tui.write(" ez");
    await tui.waitForFrame((f) => f.text.includes("TLISP> "), "the prompt of the REPL", tui.mark(), 20_000);
    expect(await evalIn("(buffer-current)")).toBe("*tlisp-repl*");
    expect(await evalIn("(editor-mode)")).toBe("insert");
  }
  /** The state of the editor named on the mode line (`NORMAL`, `INSERT`, `M-X`), after a key was taken. */
  const waitState = (state: string): Promise<ScreenFrame> => tui!.waitForFrame((f) => f.text.includes(`--${state}--`), `the state ${state} on the mode line`, tui!.mark(), 15_000);
  /** `M-x` opened by its keys from the insert state of the REPL: Escape, then SPC ;. */
  const openMx = async (): Promise<void> => { tui!.write("\x1b"); await waitState("NORMAL"); tui!.write(" ;"); await waitState("M-X"); };
  const generation = async (): Promise<number> => Number(await evalIn("(module-registry-generation)"));
  const candidates = async (): Promise<string[]> => (await evalIn('(mapcar (lambda (c) (hashmap-get c "value")) (command-completion-table "" ""))')) as string[];
  const lastLine = async (): Promise<string> => String(await evalIn("(buffer-line (- (buffer-line-count) 1))"));
  /** Types TEXT at the prompt, then Enter, and waits for the buffer to hold LINES lines with a prompt on the last (the form evaluated). */
  const typeAndEnter = async (text: string, lines: number): Promise<void> => {
    tui!.write(text);
    await sleep(400);
    tui!.write("\r");
    await tui!.waitForFrame(() => true, "Enter taken", tui!.mark(), 15_000);
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline) {
      if (Number(await evalIn("(buffer-line-count)")) === lines && (await lastLine()).startsWith("TLISP> ")) return;
      await sleep(30);
    }
    throw new Error(`after Enter the buffer does not hold ${lines} lines with a prompt on the last: ${JSON.stringify(await evalIn("(buffer-text)"))}`);
  };

  test("C-5 the REPL by its keys, M-x opened and closed by its keys (its cache built), a command TYPED at the prompt and evaluated, M-x by its keys again: the list offers the command under the prefix typed, and Enter runs it", async () => {
    await openRepl();
    // 1. the cache of M-x is built now, by keys
    await openMx();
    const before = await candidates();
    expect(before.length).toBeGreaterThan(100); // the row proves its own setup: the cache was built
    expect(before).not.toContain("zz-typed-cmd");
    const generationBefore = await generation();
    tui!.write("\x1b");
    await waitState("NORMAL");
    // 2. a command typed at the prompt of the REPL, key by key, and evaluated by Enter
    tui!.write("A");
    await waitState("INSERT");
    expect(await evalIn("(list (cursor-line) (cursor-column))")).toEqual([0, 7]); // right after the prompt: the row proves its own setup
    await typeAndEnter('(defun zz-typed-cmd () (interactive) (editor-set-status "ZZ-TYPED-RAN"))', 3);
    expect(await evalIn("(buffer-line 1)")).toBe("=> zz-typed-cmd"); // the defun answered the name of the command
    expect(await evalIn('(member "zz-typed-cmd" (mapcar (lambda (d) (hashmap-get d "name")) (callable-command-details t)))')).toEqual(["zz-typed-cmd"]); // among the interactive callables
    expect(await generation()).toBe(generationBefore); // no module loaded since the cache was built
    // 3. M-x by its keys again: the prefix typed offers the command
    await openMx();
    expect(await generation()).toBe(generationBefore);
    tui!.write("zz-typed-");
    const counter = new RegExp(`^M-x zz-typed-\\s+1/${before.length + 1}\\s*$`); // one command of the list more: the one typed at the prompt
    const frame = await tui!.waitForFrame((f) => screenRows(f).some((row) => counter.test(row)), "the prompt of M-x with the one candidate counted", tui!.mark(), 15_000);
    const rows = screenRows(frame);
    const promptRow = rows.findIndex((row) => counter.test(row));
    expect(promptRow).toBeGreaterThanOrEqual(0);
    expect(rows[promptRow + 1]).toMatch(/^\s*zz-typed-cmd\s*$/); // the row under the prompt is the command
    expect(await evalIn("(hashmap-get (minibuffer-state-get) \"input\")")).toBe("zz-typed-");
    // 4. Enter runs the command
    tui!.write("\r");
    await waitState("NORMAL");
    await tui!.waitForFrame((f) => f.text.includes("ZZ-TYPED-RAN"), "the status the command set, on the message line", tui!.mark(), 15_000);
    expect(await evalIn("(editor-status)")).toBe("ZZ-TYPED-RAN");
    expect(await evalIn("(editor-mode)")).toBe("normal");
  }, 120_000);

  test("the removal of the private folders of this file refuses an operand that is not one: the temp folder of the run itself, and a folder of another name — both are kept", () => {
    // the row asserts its own intervention (docs/learnings.md): a guard that removes is read by what it refuses
    expect(() => removePrivate(tmpdir(), PRIVATE_HOME)).toThrow("kept: not a private folder of this file");
    expect(existsSync(tmpdir())).toBe(true);
    const other = mkdtempSync(join(tmpdir(), "mx872-other-"));
    try {
      expect(() => removePrivate(other, PRIVATE_HOME)).toThrow("kept: not a private folder of this file");
      expect(existsSync(other)).toBe(true); // kept
    } finally {
      removePrivate(other, "mx872-other-"); // its own prefix: removed
    }
    expect(existsSync(other)).toBe(false);
  }, 30_000);
});
