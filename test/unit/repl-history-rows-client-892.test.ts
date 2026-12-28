import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { existsSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restoreClientEnv, startTuiInPty, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";

/**
 * #892 — the proof of the issue through the REAL client: the daemon of the test's own process on a
 * private socket, the real terminal client in a pseudo-terminal, a private HOME made BEFORE the editor.
 * An input of three lines is evaluated at the prompt of the REPL; `M-r` shows ONE row for it; Enter puts
 * the three lines back at the prompt. NOTHING is set by an eval. The rows in the editor of the process
 * are in `repl-history-rows-892.test.ts`.
 */

const COLS = 100, ROWS = 30;
const SEARCH = "History search: ";
const M_R = "\x1br";
const MARK = "…";
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const screenRows = (frame: ScreenFrame): string[] => frame.text.split("\n").map((row) => row.replace(/\x1b\[[0-9;]*m/g, "").trimEnd());
/** The list of the search as the SCREEN shows it: the row of its prompt, the physical rows under it (to the mode line), and the counter at the end of its prompt. */
function listOn(frame: ScreenFrame): { promptRow: number; rows: string[]; counter: string } {
  const rows = screenRows(frame);
  const promptRow = rows.findIndex((row) => row.startsWith(SEARCH));
  if (promptRow < 0) return { promptRow, rows: [], counter: "" };
  const modeRow = rows.findIndex((row, index) => index > promptRow && /^--\S+--/.test(row));
  const list = rows.slice(promptRow + 1, modeRow < 0 ? undefined : modeRow).map((row) => row.trim());
  return { promptRow, rows: list[list.length - 1] === "" ? list.slice(0, -1) : list, counter: (rows[promptRow]!.match(/(\d+\/\d+|No match)\s*$/) ?? [""])[0]!.trim() };
}
/** The private folders this file makes under the temp folder of the run, by the prefix of their names. */
const PRIVATE_HOME = "rh892-home-";
const PRIVATE_VAULT = "rh892-vault-";
/**
 * Removes a private folder this file made — after READING its operand (docs/learnings.md: a removal never runs
 * on a path that was computed). The operand must be a folder under the temp folder of the run whose name begins
 * with PREFIX and goes on after it; anything else is kept and said, never removed.
 */
function removePrivate(path: string | undefined, prefix: string): void {
  if (path === undefined) return;
  const real = realpathSync(path);
  const expected = join(realpathSync(tmpdir()), prefix);
  if (!real.startsWith(expected) || real.length <= expected.length) throw new Error(`kept: not a private folder of this file: ${path}`);
  rmSync(real, { recursive: true, force: true });
}

const ONE = "(+ 1 2)";
const THREE = "(defun zz-long (x)\n  (let ((y (* x 2)))\n    (+ y 1)))";
const THREE_FIRST = THREE.slice(0, THREE.indexOf("\n"));

describe("#892 — the proof through the real client: one row for an input of three lines", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let vault: string | undefined;
  let previousCwd: string | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };
  let tui: ReturnType<typeof startTuiInPty> | undefined;
  let evalIn: (code: string) => Promise<unknown> = async () => "";

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), PRIVATE_HOME));
    vault = mkdtempSync(join(tmpdir(), PRIVATE_VAULT));
    previousCwd = process.cwd();
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    process.chdir(vault);
    server = new TmaxServer(testSocketPath("repl-history-rows-892"), true);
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

  /** A file is open, the client is up, and the REPL is opened by its keys. The setup proves itself. */
  async function openRepl(): Promise<void> {
    writeFileSync(join(vault!, "a.tlisp"), "(+ 1 2)\n");
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    const observer = new RemoteEditor(sockPath);
    await observer.start();
    const send = (m: string, p: Record<string, unknown>): Promise<unknown> => (observer as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest(m, p);
    const plain = (value: unknown): unknown => {
      if (Array.isArray(value)) return value.map(plain);
      if (value instanceof Map) return Object.fromEntries([...value.entries()].map(([k, x]) => [k, plain(x)]));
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
    expect(await evalIn("(major-mode-get)")).toBe("tlisp-repl-mode");
  }
  const lastLine = async (): Promise<string> => String(await evalIn("(buffer-line (- (buffer-line-count) 1))"));
  const line = async (n: number): Promise<string> => String(await evalIn(`(buffer-line ${n})`));
  const lineCount = async (): Promise<number> => Number(await evalIn("(buffer-line-count)"));
  const mode = async (): Promise<string> => String(await evalIn("(editor-mode)"));
  const cursor = async (): Promise<unknown[]> => (await evalIn("(list (cursor-line) (cursor-column))")) as unknown[];
  const type = (text: string): void => { tui!.write(text); };
  /** Types FORM at the prompt and evaluates it by Enter (a form may hold newlines: C-j between the lines). */
  const evaluate = async (form: string, bufferLinesAfter: number): Promise<void> => {
    expect(await lastLine()).toBe("TLISP> "); // the row proves its own setup: the prompt is empty
    type(form);
    await sleep(150);
    tui!.write("\r");
    await tui!.waitForFrame(() => true, "Enter taken", tui!.mark(), 15_000);
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline) {
      if ((await lineCount()) === bufferLinesAfter && (await lastLine()).startsWith("TLISP> ")) return;
      await sleep(30);
    }
    throw new Error(`after Enter the buffer has not ${bufferLinesAfter} lines with a prompt on the last: ${JSON.stringify(await evalIn("(buffer-text)"))}`);
  };
  /** M-r, then the wait for the search to be on the screen WHOLE: its line of prompt with its counter. */
  const openSearch = async (): Promise<void> => {
    tui!.write(M_R);
    await tui!.waitForFrame((f) => listOn(f).promptRow >= 0 && listOn(f).counter !== "", "the prompt of the search with its counter", tui!.mark(), 15_000);
    await sleep(200);
  };
  /** Enter in the search, and the wait for the prompt of the search to be gone with the editor in the insert state. */
  const enterTheSearch = async (): Promise<void> => {
    type("\r");
    await tui!.waitForFrame((f) => f.text.includes("--INSERT--") && !screenRows(f).some((row) => row.startsWith(SEARCH)), "the search closed by Enter", tui!.mark(), 15_000);
  };
  /** Escape leaves the search: the wait for the state STATE on the mode line. */
  const escapeTo = async (state: string): Promise<void> => {
    tui!.write("\x1b");
    await tui!.waitForFrame((f) => f.text.includes(`--${state}--`) && !screenRows(f).some((row) => row.startsWith(SEARCH)), state, tui!.mark(), 15_000);
    await sleep(200);
  };

  test("C-4 an input of three lines evaluated at the prompt: M-r shows ONE row for it (its first line and the mark); Enter puts the three lines back and nothing is evaluated", async () => {
    await openRepl();
    await evaluate(ONE, 3); // lines: the input, its value, the new prompt
    await evaluate(THREE, 7); // the draft lines stand in the count; the value and the new prompt follow
    await openSearch();
    const shown = listOn(tui!.frame());
    expect({ rows: shown.rows, counter: shown.counter }).toEqual({ rows: [`${THREE_FIRST}${MARK}`, ONE], counter: "2/2" }); // ONE physical row for the input of three lines
    await enterTheSearch();
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline) { if ((await lineCount()) === 9 && (await mode()) === "insert") break; await sleep(30); }
    expect([await lineCount(), await line(6), await line(7), await line(8)]).toEqual([9, `TLISP> ${THREE_FIRST}`, "  (let ((y (* x 2)))", "    (+ y 1)))"]); // the three lines at the prompt
    expect([await line(0), await line(1), await line(5), await mode()]).toEqual([`TLISP> ${ONE}`, "=> 3", "=> zz-long", "insert"]); // nothing was evaluated: no line of a value after the input
    expect(await cursor()).toEqual([8, "    (+ y 1)))".length]); // the cursor at its end
    type("\x1b[A"); // Up: the input before the one chosen (the older one), as after a recall
    const deadline2 = Date.now() + 15_000;
    while (Date.now() < deadline2) { if ((await lineCount()) === 7 && (await lastLine()) === `TLISP> ${ONE}`) break; await sleep(30); }
    expect([await lineCount(), await lastLine()]).toEqual([7, `TLISP> ${ONE}`]);
    type("\x1b[B"); // Down: the input chosen comes back
    const deadline3 = Date.now() + 15_000;
    while (Date.now() < deadline3) { if ((await lineCount()) === 9) break; await sleep(30); }
    expect(await line(6)).toBe(`TLISP> ${THREE_FIRST}`);
  }, 90_000);

  test("C-4 an input of one line is drawn as before: one row, its display, no mark (as on main)", async () => {
    await openRepl();
    await evaluate(ONE, 3);
    await openSearch();
    expect({ rows: listOn(tui!.frame()).rows, counter: listOn(tui!.frame()).counter }).toEqual({ rows: [ONE], counter: "1/1" });
    await escapeTo("INSERT");
    expect(await lastLine()).toBe("TLISP> ");
  }, 90_000);

  test("the removal of the private folders of this file refuses an operand that is not one: the temp folder of the run itself, and a folder of another name — both are kept", () => {
    expect(() => removePrivate(tmpdir(), PRIVATE_HOME)).toThrow("kept: not a private folder of this file");
    expect(existsSync(tmpdir())).toBe(true);
    const other = mkdtempSync(join(tmpdir(), "rh892-other-"));
    try {
      expect(() => removePrivate(other, PRIVATE_HOME)).toThrow("kept: not a private folder of this file");
      expect(existsSync(other)).toBe(true); // kept
    } finally {
      removePrivate(other, "rh892-other-"); // its own prefix: removed
    }
    expect(existsSync(other)).toBe(false);
  }, 30_000);
});
