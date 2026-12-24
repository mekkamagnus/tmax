import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restoreClientEnv, startTuiInPty, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";

/**
 * #839, piece 3, item 3 — a history of the REPL kept across sessions, through the REAL client: the daemon of the
 * test's own process on a private socket, the real terminal client in a pseudo-terminal, a private HOME made BEFORE
 * the editor. Session 1 types inputs at the prompt by keys. Session 2 is a NEW daemon (a new server and a new editor
 * in the process of the test) and a NEW client under the same HOME: `Up` and `M-r` (Escape and `r` in one read) are
 * read on the screen and on the buffer. NOTHING is set by an eval. The rows in the editor of the process are in
 * `repl-history-file-839.test.ts`.
 */

const COLS = 100, ROWS = 30;
const SEARCH = "History search: ";
const M_R = "\x1br";
const NL = String.fromCharCode(10);
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const screenRows = (frame: ScreenFrame): string[] => frame.text.split("\n").map((row) => row.replace(/\x1b\[[0-9;]*m/g, "").trimEnd());
/** The list of the search as the screen shows it: the row of its prompt, the rows of the list under it (to the mode line), and the counter at the end of its prompt. */
function listOn(frame: ScreenFrame): { promptRow: number; rows: string[]; counter: string } {
  const rows = screenRows(frame);
  const promptRow = rows.findIndex((row) => row.startsWith(SEARCH));
  if (promptRow < 0) return { promptRow, rows: [], counter: "" };
  const modeRow = rows.findIndex((row, index) => index > promptRow && /^--\S+--/.test(row));
  const list = rows.slice(promptRow + 1, modeRow < 0 ? undefined : modeRow).map((row) => row.trim());
  return { promptRow, rows: list[list.length - 1] === "" ? list.slice(0, -1) : list, counter: (rows[promptRow]!.match(/(\d+\/\d+|No match)\s*$/) ?? [""])[0]!.trim() };
}
/** The private folders this file makes under the temp folder of the run, by the prefix of their names. */
const PRIVATE_HOME = "rhf839c-home-";
const PRIVATE_VAULT = "rhf839c-vault-";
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

/** Three inputs of session 1, named from the newest: H0 is the last evaluated, H2 the first. */
const H2 = "(+ 1 2)", H1 = "(buffer-name)", H0 = "(zz-last)";
const hex = (text: string): string => Buffer.from(text, "utf8").toString("hex");
const fileOf = (...inputs: string[]): string => inputs.map((input) => hex(input) + NL).join("");

describe("#839 piece 3, item 3 — a history of the REPL kept across sessions, through the real client", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let vault: string | undefined;
  let previousCwd: string | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };
  let tui: ReturnType<typeof startTuiInPty> | undefined;
  let evalIn: (code: string) => Promise<unknown> = async () => "";
  let session: number;

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), PRIVATE_HOME));
    vault = mkdtempSync(join(tmpdir(), PRIVATE_VAULT));
    previousCwd = process.cwd();
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    process.chdir(vault);
    session = 1;
    server = new TmaxServer(testSocketPath("repl-history-file-839"), true);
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

  /** A file is open, the client is up, and the REPL is opened by its keys. The setup proves itself: the prompt is on the screen, the buffer is the one of the REPL and its major mode is the one of the REPL. */
  async function openRepl(): Promise<void> {
    writeFileSync(join(vault!, "a.tlisp"), "(+ 1 2)\n");
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    const observer = new RemoteEditor(sockPath);
    await observer.start();
    const send = (m: string, p: Record<string, unknown>): Promise<unknown> => (observer as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest(m, p);
    /** What the eval of the daemon answers, as plain values: a list is a plain array on the wire (measured, the probe of the census of item 2), a hashmap a plain object. */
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
    expect([await evalIn("(buffer-current)"), await evalIn("(major-mode-get)")]).toEqual(["*tlisp-repl*", "tlisp-repl-mode"]);
  }
  /** Session 2: the daemon of session 1 ends (its workspace is saved at its end), a NEW daemon answers on another socket and a NEW client opens the REPL by its keys. */
  async function secondSession(): Promise<void> {
    await tui!.stop(); tui = undefined;
    await (server as unknown as { shutdown: () => Promise<void> }).shutdown();
    session = 2;
    server = new TmaxServer(testSocketPath("repl-history-file-839-s2"), true);
    await server.start();
    await openRepl();
  }
  const lastLine = async (): Promise<string> => String(await evalIn("(buffer-line (- (buffer-line-count) 1))"));
  const lineCount = async (): Promise<number> => Number(await evalIn("(buffer-line-count)"));
  const file = (): string => join(home!, ".config", "tmax", "tlisp-repl-history");
  const type = (text: string): void => { tui!.write(text); };
  const waitLastLine = async (text: string): Promise<void> => {
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline) {
      if ((await lastLine()) === text) return;
      await sleep(30);
    }
    throw new Error(`the last line of the buffer is not ${JSON.stringify(text)} after 15 s: ${JSON.stringify(await evalIn("(buffer-text)"))}`);
  };
  /** Types FORM at an empty prompt and evaluates it: the wait for the n-th line of the buffer to be a prompt. */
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
  /** Three inputs evaluated by keys: the buffer has seven lines and its prompt is empty. */
  const history = async (...forms: string[]): Promise<void> => {
    let lines = 1;
    for (const form of forms) { lines += 2; await evaluate(form, lines); }
    await sleep(300); // the pause of the trigger of the completion ends before the row goes on
  };

  test("C-9 a file left by a session before, as the editor writes it: in a new daemon and a new client Up puts its newest input at the prompt, nothing is evaluated, and M-r lists the three inputs, the newest first, 3/3", async () => {
    // the editor reads the file when it starts: the file is written BEFORE the daemon of the row starts
    await (server as unknown as { shutdown: () => Promise<void> }).shutdown();
    mkdirSync(join(home!, ".config", "tmax"), { recursive: true });
    writeFileSync(file(), fileOf(H2, H1, H0));
    server = new TmaxServer(testSocketPath("repl-history-file-839-left"), true);
    await server.start();
    await openRepl();
    expect(await evalIn(`(read-file-content "${file()}")`)).toBe(fileOf(H2, H1, H0)); // the row proves its own setup
    const linesBefore = await lineCount();
    tui!.write("\x1b[A"); // the key Up, as a terminal sends it
    await waitLastLine("TLISP> " + H0);
    expect([await lineCount(), await evalIn("(editor-mode)")]).toEqual([linesBefore, "insert"]); // nothing was evaluated
    tui!.write(M_R);
    await tui!.waitForFrame((f) => listOn(f).promptRow >= 0 && listOn(f).counter !== "", "the prompt of the search with its counter", tui!.mark(), 15_000);
    await sleep(200);
    const shown = listOn(tui!.frame());
    expect({ rows: shown.rows, counter: shown.counter }).toEqual({ rows: [H0, H1, H2], counter: "3/3" });
  }, 120_000);

  test("C-9 session 1: three inputs typed by keys at the prompt are three lines of ~/.config/tmax/tlisp-repl-history, the oldest first, each in hexadecimal and ended by a newline", async () => {
    await openRepl();
    await history(H2, H1, H0);
    expect(await evalIn(`(read-file-content "${file()}")`)).toBe(fileOf(H2, H1, H0));
    // the status line after an input does not speak of the folder of the configuration (the daemon made it at its start)
    expect(await evalIn("(editor-status)")).not.toContain("mkdir");
  }, 120_000);

  test("C-9 session 2, a NEW daemon and a NEW client under the same HOME: Up puts the newest input of session 1 at the prompt and nothing is evaluated; M-r lists the three inputs, the newest first, 3/3; Escape leaves the input at the prompt as it was before; Down gives the empty prompt back; an input typed in session 2 is the fourth line of the file", async () => {
    await openRepl();
    await history(H2, H1, H0);
    const fileOfSession1 = await evalIn(`(read-file-content "${file()}")`);
    expect(fileOfSession1).toBe(fileOf(H2, H1, H0)); // the row proves its own setup: session 1 left its three lines
    await secondSession();
    expect(await evalIn(`(read-file-content "${file()}")`)).toBe(fileOf(H2, H1, H0)); // the file crossed the end of the daemon
    const linesBefore = await lineCount();
    tui!.write("\x1b[A"); // the key Up, as a terminal sends it
    await waitLastLine("TLISP> " + H0);
    expect([await lineCount(), await evalIn("(editor-mode)")]).toEqual([linesBefore, "insert"]); // nothing was evaluated
    tui!.write(M_R);
    await tui!.waitForFrame((f) => listOn(f).promptRow >= 0 && listOn(f).counter !== "", "the prompt of the search with its counter", tui!.mark(), 15_000);
    await sleep(200);
    const shown = listOn(tui!.frame());
    expect({ rows: shown.rows, counter: shown.counter }).toEqual({ rows: [H0, H1, H2], counter: "3/3" });
    tui!.write("\x1b");
    await tui!.waitForFrame((f) => f.text.includes("--INSERT--") && !screenRows(f).some((row) => row.startsWith(SEARCH)), "the search closed by Escape", tui!.mark(), 15_000);
    await sleep(200);
    expect([await lastLine(), await evalIn("(editor-mode)")]).toEqual(["TLISP> " + H0, "insert"]); // as it was before the search: the input recalled by Up
    tui!.write("\x1b[B"); // Down past the newest input: the draft, which is empty here
    await waitLastLine("TLISP> ");
    await evaluate("(zz-second-session)", linesBefore + 2);
    expect(await evalIn(`(read-file-content "${file()}")`)).toBe(fileOf(H2, H1, H0, "(zz-second-session)"));
    expect(session).toBe(2);
  }, 180_000);
});
