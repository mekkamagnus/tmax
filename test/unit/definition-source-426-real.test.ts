/**
 * @file definition-source-426-real.test.ts
 * @description #426 / SPEC-426 (RFC-052, phase 3), the real path (M10): the terminal client in a
 * pseudo-terminal of 80 by 24, on a daemon of this process. `SPC h f`, the name of a function and Enter
 * show its page; `s` shows the text that was loaded with the cursor on the definition, in a read-only
 * buffer; `q` shows the page again.
 */

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { spawn as spawnPty, type PTYHandle } from "../../src/core/pty.ts";

const REPO = join(import.meta.dir, "../..");
const DESCRIBE = readFileSync(join(REPO, "src/tlisp/core/commands/describe.tlisp"), "utf8");
/** The line of the file where the definition of help-follow begins (a line that begins with it), read by
 *  `indexOf` (1-based: the number the gutter shows). */
const LINE_OF_HELP_FOLLOW = DESCRIBE.slice(0, DESCRIBE.indexOf("\n(defun help-follow ()") + 1).split("\n").length;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** Type KEYS on the terminal of the client, one by one: a name written in one piece can be read as a paste. */
const type = async (handle: PTYHandle, keys: string): Promise<void> => {
  for (const key of keys) {
    handle.write(key);
    await sleep(60);
  }
};
/** Poll PREDICATE until it holds; throws past the deadline. */
/** The deadline of a wait for a frame: the file runs alone and in the full suite, where many files run at once on this machine. */
const FRAME_MS = 60_000;
async function waitFor(predicate: () => boolean | Promise<boolean>, what: string, deadlineMs: number): Promise<void> {
  const start = Date.now();
  while (!(await predicate())) {
    if (Date.now() - start > deadlineMs) throw new Error(`timed out waiting for ${what}`);
    await sleep(20);
  }
}

describe("#426 — the real path: the terminal client in a pseudo-terminal of 80 by 24", () => {
  const COLS = 80;
  const ROWS = 24;
  const CLEAR_SCREEN = "\x1b[2J\x1b[H";
  const MODE_LINE = /--(?:[A-Z]+|M-X)--/;
  const TUI = join(import.meta.dir, "../../src/client/tui-client.ts");
  let server: TmaxServer | undefined;
  let sockPath: string;
  let isoHome: string;
  let previousHome: string | undefined;
  let tuiHandle: PTYHandle | undefined;
  let raw: string;
  let ended: boolean;

  const screen = (since: number): string => (raw.slice(since).split(CLEAR_SCREEN).at(-1) ?? "").replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "");
  const waitForFrame = async (predicate: (text: string) => boolean, what: string, since: number): Promise<string> => {
    let seen = "";
    try {
      await waitFor(() => {
        const text = screen(since);
        if (!MODE_LINE.test(text) || !predicate(text)) return false;
        seen = text;
        return true;
      }, what, FRAME_MS);
    } catch (error) {
      console.log(`THE SCREEN AT THE FAILURE (${what}):\n${screen(since)}`);
      throw error;
    }
    return seen;
  };

  beforeEach(async () => {
    isoHome = mkdtempSync(join(tmpdir(), "i426-home-"));
    previousHome = process.env.HOME;
    process.env.HOME = isoHome;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    server = new TmaxServer(testSocketPath("definition-source-426-real"), true);
    await server.start();
    sockPath = (server as unknown as { socketPath: string }).socketPath;
    raw = "";
    tuiHandle = undefined;
    ended = false;
  });

  afterEach(async () => {
    if (tuiHandle) {
      try { tuiHandle.kill(); } catch { /* already gone */ }
      tuiHandle = undefined;
      await waitFor(() => ended, "the killed client's shell to exit", 5_000).catch(() => undefined);
    }
    if (server) { await (server as unknown as { shutdown: () => Promise<void> }).shutdown?.(); server = undefined; }
    if (previousHome !== undefined) process.env.HOME = previousHome;
    rmSync(isoHome, { recursive: true, force: true });
  });

  const startClient = async (): Promise<void> => {
    tuiHandle = spawnPty({
      command: "/bin/sh",
      // The PTY helper reports exit code 0 for every child (#351), so a shell runs the client
      // (the construction of test/unit/help-text-424.test.ts).
      args: ["-c", [
        "exec 3<&0",
        `'${process.execPath}' '${TUI}' -s '${sockPath}' <&3 &`,
        "p=$!",
        "exec 3<&-",
        "trap 'kill -TERM \"$p\" 2>/dev/null' TERM INT HUP",
        "wait \"$p\"",
        "sleep 0.3",
      ].join("\n")],
      cwd: REPO,
      env: { TMAX_SOCKET: sockPath, HOME: isoHome, TMAX_WORKSPACE_AUTOSAVE_MS: "2147483647" },
      cols: COLS,
      rows: ROWS,
    });
    tuiHandle.onOutput((data: string) => { raw += data; });
    tuiHandle.onExit(() => { ended = true; });
    await waitForFrame(() => true, "the first frame of the client", 0);
    await sleep(1500); // the client draws its first frame BEFORE it attaches its key listener
  };

  test("THE PROOF (M10): SPC h f shows the page of help-follow; s shows the text that was loaded on the definition; x is refused; q shows the page", async () => {
    await startClient();
    let since = raw.length;
    tuiHandle!.write(" hf"); // SPC h f
    await waitForFrame((text) => text.includes("Describe function: "), "the prompt on the screen", since);
    since = raw.length;
    await sleep(500); // the prompt has drawn its frame; its listener takes the keys a moment later under a heavy load
    await type(tuiHandle!, "help-follow\r");
    const page = await waitForFrame((text) => text.includes("Function: help-follow") && text.includes("Describe the symbol at point in *Help*"), "the page of help-follow on the screen", since);
    expect(page).toContain(`— Source —  commands/describe.tlisp:${LINE_OF_HELP_FOLLOW}`);
    expect(page).toContain("(defun help-follow ()");

    since = raw.length;
    tuiHandle!.write("s");
    const source = await waitForFrame((text) => text.includes("describe.tlisp*") && text.includes("(defun help-follow ()"), "the source buffer on the screen, on the definition", since);
    // the mode line of 80 cells shortens the name of the buffer to its last words
    expect(source).toContain("--NORMAL--");
    expect(source).toContain("describe.tlisp*");
    expect(source).toContain("[help-source]");
    // the first row of the window is the definition: its number is the line of the file the page names
    const rows = source.split("\n");
    const row = rows.find((l) => l.includes("(defun help-follow ()"))!;
    expect({ row, firstContentRow: rows.findIndex((l) => l.includes("│(")) }).toEqual({ row, firstContentRow: rows.indexOf(row) });
    expect(row).toMatch(new RegExp(`^\\s*${LINE_OF_HELP_FOLLOW}\\s*│\\(defun help-follow \\(\\)`));
    // read-only: x, the key that deletes a character, changes nothing on the screen
    // read-only: x, the key that deletes a character, deletes nothing and says why
    since = raw.length;
    tuiHandle!.write("x");
    const refused = await waitForFrame((text) => text.includes("Buffer is read-only") && text.includes("(defun help-follow ()"), "the message that the buffer is read-only", since);
    expect(refused.split("\n").find((l) => l.includes("(defun help-follow ()"))!.slice(0, 45)).toBe(row.slice(0, 45));

    since = raw.length;
    tuiHandle!.write("q");
    const back = await waitForFrame((text) => text.includes("Function: help-follow") && text.includes("*Help*") && !text.includes("describe.tlisp*  "), "the page again on the screen", since);
    expect(back).toContain(`— Source —  commands/describe.tlisp:${LINE_OF_HELP_FOLLOW}`);
  }, 240_000);

  test("the real path: on the page of a function of TypeScript, s says that there is no text to open and the page stays", async () => {
    await startClient();
    let since = raw.length;
    tuiHandle!.write(" hf");
    await waitForFrame((text) => text.includes("Describe function: "), "the prompt on the screen", since);
    since = raw.length;
    await sleep(500);
    await type(tuiHandle!, "key-bind\r");
    const page = await waitForFrame((text) => text.includes("Function: key-bind") && text.includes("a function of TypeScript"), "the page of key-bind on the screen", since);
    expect(page).toContain("— Source —  a function of TypeScript");
    since = raw.length;
    tuiHandle!.write("s");
    const said = await waitForFrame((text) => text.includes("No text to open for key-bind: it is a function of TypeScript"), "the message on the screen", since);
    expect(said).toContain("Function: key-bind");
  }, 240_000);
});
