import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restoreClientEnv, startTuiInPty, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";

/**
 * `keep-lines`, `flush-lines` and `how-many` through the REAL client: the daemon of the test's own process on a
 * private socket, the real terminal client of the repository in a pseudo-terminal of 100 columns and 30 rows, a real
 * file of a private folder opened over the socket before the window attaches, a private HOME made before the editor.
 * For each command the keys a person presses: `SPC ;`, its name, Enter, an expression, Enter. The lines are read
 * back over the socket and the status line is read on the screen. The rows in the editor of the process are in
 * `keep-lines-870.test.ts` (the spec is `docs/specs/SPEC-870-keep-lines.md`; C-9 names these rows).
 */

const COLS = 100, ROWS = 30;
const NL = String.fromCharCode(10);
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const screenRows = (frame: ScreenFrame): string[] => frame.text.split("\n").map((row) => row.replace(/\x1b\[[0-9;]*m/g, "").replace(/\x1b\][^\x07]*\x07/g, "").trimEnd());
/** A row of the screen without its gutter (the number of its line and the bar). */
const noGutter = (row: string): string => row.replace(/^\s*\d+\s*│/, "").trimEnd();
/** The private folders this file makes under the temp folder of the run, by the prefix of their names. */
const PRIVATE_HOME = "kl870c-home-";
const PRIVATE_VAULT = "kl870c-vault-";
function removePrivate(path: string | undefined, prefix: string): void {
  if (path === undefined) return;
  const real = realpathSync(path);
  const expected = join(realpathSync(tmpdir()), prefix);
  if (!real.startsWith(expected) || real.length <= expected.length) throw new Error(`kept: not a private folder of this file: ${path}`);
  rmSync(real, { recursive: true, force: true });
}
/** A file a person edits: five lines, each with a word of its own. */
const LINES = ["l0 alpha", "l1 beta", "l2 alpha", "l3 gamma", "l4 beta"];
const CONTENT = LINES.join(NL) + NL;

describe("C-9: keep-lines, flush-lines and how-many through the real client", () => {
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
    server = new TmaxServer(testSocketPath("keep-lines-client-870"), true);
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

  /** The file is in the vault; it is open and the client is up in the normal state. The setup proves itself. */
  async function openFile(name: string): Promise<string> {
    const path = join(vault!, name);
    writeFileSync(path, CONTENT);
    const socket = (server as unknown as { socketPath: string }).socketPath;
    const observer = new RemoteEditor(socket);
    await observer.start();
    const send = (m: string, p: Record<string, unknown>): Promise<unknown> => (observer as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest(m, p);
    /** What the eval of the daemon answers, as plain values. */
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
    await evalIn(`(find-file "${path}")`);
    tui = startTuiInPty(socket, home!, COLS, ROWS);
    await tui.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes(LINES[0]!), "the file on the screen", tui!.mark(), 40_000);
    await sleep(800); // the client attaches its listener of keys after its first frame: a key written before is lost
    // the window puts the cursor on the first line, at its first column: the three commands work from there
    expect([await evalIn("(buffer-current)"), await evalIn("(cursor-line)"), await evalIn("(cursor-column)"), await evalIn("(editor-mode)")]).toEqual([path, 0, 0, "normal"]); // the row proves its own setup
    return path;
  }
  const text = async (): Promise<string> => String(await evalIn("(buffer-text)"));
  const status = async (): Promise<string> => String(await evalIn("(editor-status)"));
  const theRows = (): string[] => screenRows(tui!.frame());
  const type = async (keys: string, ms = 400): Promise<void> => { tui!.write(keys); await sleep(ms); };
  /** The text of the prompt that is open in the daemon, or "" when none is. */
  const promptNow = async (): Promise<string> => String(await evalIn('(if (minibuffer-state-get) (hashmap-get (minibuffer-state-get) "prompt") "")'));
  /** Waits until the prompt of the daemon holds TEXT; answers the input it holds then. */
  const waitPrompt = async (text: string): Promise<string> => {
    const start = Date.now();
    while (Date.now() - start < 20_000) {
      const now = await promptNow();
      if (now === text) return String(await evalIn('(hashmap-get (minibuffer-state-get) "input")'));
      await sleep(50);
    }
    throw new Error(`timed out waiting for the prompt ${JSON.stringify(text)}; the prompt now: ${JSON.stringify(await promptNow())}`);
  };
  /** Waits until no prompt is open and the state of the daemon is NORMAL; answers the rows of the screen then. */
  const waitDone = async (): Promise<string[]> => {
    const start = Date.now();
    while (Date.now() - start < 20_000) {
      if ((await promptNow()) === "" && (await evalIn("(editor-mode)")) === "normal") {
        await sleep(250);
        return theRows();
      }
      await sleep(50);
    }
    throw new Error(`timed out waiting for the end of the prompt; the prompt now: ${JSON.stringify(await promptNow())}`);
  };
  /** `SPC ;`, the name of the command, Enter: waits for its prompt. */
  const ask = async (name: string, prompt: string): Promise<string> => {
    await type(" ;", 600);
    await type(name, 600);
    await type("\r", 600);
    return waitPrompt(prompt);
  };

  test("C-9 keep-lines: SPC ; keep-lines Enter alpha Enter — the lines without a match are gone, read back over the socket; the status line is on the screen", async () => {
    await openFile("keep.txt");
    expect(await ask("keep-lines", "Keep lines containing match for regexp: ")).toBe(""); // the witness: the prompt of the command is open, with no input
    await type("alpha", 500);
    await type("\r", 500);
    const rows = await waitDone();
    expect([await text(), await status()]).toEqual(["l0 alpha\nl2 alpha\n", "Deleted 3 lines, kept 2 lines"]);
    expect(rows.at(-2)).toContain("Deleted 3 lines, kept 2 lines"); // the message line, the row above the mode line
    expect(rows.at(-1)).toContain("--NORMAL--");
    expect(rows.slice(0, 3).map(noGutter)).toEqual(["l0 alpha", "l2 alpha", ""]); // the two lines that stay are on the screen
  }, 110_000);

  test("C-9 flush-lines: SPC ; flush-lines Enter alpha Enter — the lines with a match are gone; then the key u gives them back", async () => {
    await openFile("flush.txt");
    expect(await ask("flush-lines", "Flush lines containing match for regexp: ")).toBe("");
    await type("alpha", 500);
    await type("\r", 500);
    const rows = await waitDone();
    expect([await text(), await status()]).toEqual(["l1 beta\nl3 gamma\nl4 beta\n", "Flushed 2 lines"]);
    expect(rows.at(-2)).toContain("Flushed 2 lines");
    await type("u", 700);
    expect([await text(), await status(), await evalIn("(cursor-line)"), await evalIn("(cursor-column)")]).toEqual([CONTENT, "Undid: flush-lines", 0, 0]);
    expect(theRows().slice(0, 5).map(noGutter)).toEqual(LINES); // the five lines are on the screen again
  }, 110_000);

  test("C-9 how-many: SPC ; how-many Enter alpha Enter — the count is on the status line and no line changes", async () => {
    await openFile("how.txt");
    expect(await ask("how-many", "How many matches for regexp: ")).toBe("");
    await type("alpha", 500);
    await type("\r", 500);
    const rows = await waitDone();
    expect([await text(), await status()]).toEqual([CONTENT, '2 matches for "alpha"']);
    expect(rows.at(-2)).toContain('2 matches for "alpha"');
    expect(theRows().slice(0, 5).map(noGutter)).toEqual(LINES);
  }, 110_000);
});
