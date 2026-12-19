import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawn as spawnPty, type PTYHandle } from "../../src/core/pty.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";

/**
 * #640 — the terminal mode does not erase the whole screen at each repaint.
 *
 * The editor of the user, 2026-12-20: "the codebuddy ui is blinking". Measured the same day in a
 * private editor: in the terminal mode the editor wrote `ESC [ 2 J ESC [ H` (erase the display,
 * home) before every repaint, and the terminal mode repaints every 100 ms: 49 erasures in 5 seconds
 * with an idle shell, 0 in the normal mode. A program that draws often blinked with each of them.
 *
 * What is proved, on the two doors by which a person sees a terminal (the embedded editor, and the
 * client of a daemon), each in a pseudo-terminal with a private socket and a private home:
 * 1. an idle shell costs no erasure of the display;
 * 2. a program that draws five times a second costs none, and what it draws is on the screen;
 * 3. a command typed by keys is shown as before: its line, its output on the row under.
 *
 * The expected values are written in this file. Nothing expected comes from the editor under test.
 */

const REPO = join(import.meta.dir, "../..");
const MAIN = join(REPO, "src/main.ts");
const TUI = join(REPO, "src/client/tui-client.ts");
const COLS = 80;
const ROWS = 24;
/** What erased the whole screen before every repaint: erase the display, then home. */
const ERASE_DISPLAY = "\x1b[2J\x1b[H";
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** One evaluation on the daemon of the test, through its socket; its answer as text. */
async function rpcEval(sockPath: string, code: string): Promise<string> {
  const remote = new RemoteEditor(sockPath);
  await remote.start();
  const inner = remote as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> };
  const answer = String(await inner.sendRequest("eval", { code }));
  await (remote as unknown as { stop?: () => Promise<void> }).stop?.();
  return answer;
}

async function waitFor(predicate: () => boolean | Promise<boolean>, what: string, deadlineMs: number): Promise<void> {
  const start = Date.now();
  while (!(await predicate())) {
    if (Date.now() - start > deadlineMs) throw new Error(`timed out waiting for ${what}`);
    await sleep(25);
  }
}

/** The rows of a screen as a terminal shows them after the output TEXT: a row is placed by `ESC [ row ; col H`,
 *  `ESC [ K` erases its end; the empty rows are cut. (The reader of test/unit/alt-chord-399.test.ts.) */
const rowsOf = (text: string): string[] => {
  const rows: string[][] = [];
  let row = 0;
  let col = 0;
  for (const token of text.matchAll(/\x1b\[(\d+);(\d+)H|\x1b\[[0-9;?]*[A-Za-z]|[^\x1b]+/g)) {
    if (token[1] !== undefined) {
      row = Number(token[1]) - 1;
      col = Number(token[2]) - 1;
    } else if (token[0] === "\x1b[K") {
      const cells = (rows[row] ??= []);
      cells.length = Math.min(cells.length, col);
    } else if (!token[0].startsWith("\x1b")) {
      const cells = (rows[row] ??= []);
      for (const ch of token[0]) cells[col++] = ch;
    }
  }
  return rows.map((cells) => cells.map((c) => c ?? " ").join("").trimEnd()).filter((cells) => cells !== "");
};

describe("#640 — the terminal mode does not erase the screen at each repaint", () => {
  describe("the embedded editor, in a pseudo-terminal", () => {
    let home: string;
    let sockPath: string;
    let editor: PTYHandle | undefined;
    let raw: string;
    let ended: boolean;

    beforeEach(() => {
      home = mkdtempSync(join(tmpdir(), "r640-home-"));
      sockPath = testSocketPath("repaint-640");
      raw = "";
      ended = false;
      writeFileSync(join(home, "note.md"), "# probe\n");
    });

    afterEach(async () => {
      if (editor) {
        try { editor.kill(); } catch { /* already gone */ }
        editor = undefined;
        await waitFor(() => ended, "the editor to exit", 5_000).catch(() => undefined);
      }
      rmSync(home, { recursive: true, force: true });
    });

    /** Start the editor, enter the terminal mode by the keys SPC !, and wait for the prompt of the shell. */
    const inTerminalMode = async (): Promise<void> => {
      editor = spawnPty({
        command: process.execPath,
        args: [MAIN, join(home, "note.md")],
        cwd: REPO,
        env: { TMAX_SOCKET: sockPath, HOME: home, TMPDIR: home, TMAX_WORKSPACE_AUTOSAVE_MS: "2147483647", SHELL: "/bin/sh", TERM: "xterm-256color" },
        cols: COLS,
        rows: ROWS,
      });
      editor.onOutput((data: string) => { raw += data; });
      editor.onExit(() => { ended = true; });
      await waitFor(() => raw.includes("--NORMAL--"), "the editor to start", 40_000);
      editor.write(" ");
      await sleep(120);
      editor.write("!");
      await waitFor(() => raw.includes("--TERMINAL--"), "the terminal mode", 15_000);
      // the shell prints its prompt; the mode repaints ten times a second meanwhile
      await sleep(1_500);
    };

    const type = async (text: string): Promise<void> => {
      for (const ch of text) {
        editor!.write(ch);
        await sleep(25);
      }
    };

    /** How many times the whole screen was erased in the output after MARK, during MS milliseconds. */
    const erasuresDuring = async (ms: number): Promise<number> => {
      const mark = raw.length;
      await sleep(ms);
      return raw.slice(mark).split(ERASE_DISPLAY).length - 1;
    };

    test("an idle shell: the whole screen is not erased in 1.5 seconds, while the mode repaints ten times a second", { timeout: 90_000 }, async () => {
      await inTerminalMode();
      expect(await erasuresDuring(1_500)).toBe(0);
    });

    test("a program that draws five times a second: the whole screen is not erased, and what it draws is on the screen", { timeout: 90_000 }, async () => {
      await inTerminalMode();
      await type("while true; do printf '\\x1b[Hdrawn-by-the-program %s\\n' \"$(date +%T)\"; sleep 0.2; done\r");
      await waitFor(() => raw.includes("drawn-by-the-program"), "the first line of the program", 10_000);
      expect(await erasuresDuring(1_500)).toBe(0);
      // the screen as a terminal holds it after all the output (a frame is written row by row)
      expect(rowsOf(raw).some((row) => row.startsWith("drawn-by-the-program"))).toBe(true);
      editor!.write("\x03");
      await sleep(300);
    });

    test("a command typed by keys is shown as before: its line, and its output on the row under", { timeout: 90_000 }, async () => {
      await inTerminalMode();
      const mark = raw.length;
      await type("echo shown-by-the-editor\r");
      // the output comes a moment after Enter; then the screen is read as a terminal holds it
      await waitFor(() => raw.slice(mark).includes("shown-by-the-editor"), "the command on the screen", 10_000);
      await sleep(1_200);
      const rows = rowsOf(raw.slice(mark));
      const at = rows.findIndex((row) => row.includes("echo shown-by-the-editor"));
      expect(at).toBeGreaterThanOrEqual(0);
      expect(rows[at]).toMatch(/echo shown-by-the-editor$/);
      expect(rows[at + 1]).toBe("shown-by-the-editor");
      expect(await erasuresDuring(800)).toBe(0);
    });
  });

  describe("the client of a daemon, in a pseudo-terminal", () => {
    let server: TmaxServer | undefined;
    let sockPath: string;
    let home: string;
    let client: PTYHandle | undefined;
    let raw: string;
    let ended: boolean;

    beforeEach(async () => {
      home = mkdtempSync(join(tmpdir(), "r640-chome-"));
      server = new TmaxServer(testSocketPath("repaint-640-client"), true);
      await server.start();
      sockPath = (server as unknown as { socketPath: string }).socketPath;
      raw = "";
      ended = false;
    });

    afterEach(async () => {
      if (client) {
        try { client.kill(); } catch { /* already gone */ }
        client = undefined;
        await waitFor(() => ended, "the killed client's shell to exit", 5_000).catch(() => undefined);
      }
      if (server) { await (server as unknown as { shutdown: () => Promise<void> }).shutdown?.(); server = undefined; }
      rmSync(home, { recursive: true, force: true });
    });

    test("in the terminal mode of a client the whole screen is not erased in 1.5 seconds with an idle shell", { timeout: 90_000 }, async () => {
      // A shell runs the client (the PTY helper reports exit code 0 for every child, #351); its
      // terminal is handed to the client by a copy of the descriptor, as the other rows of a client do.
      client = spawnPty({
        command: "/bin/sh",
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
        env: { TMAX_SOCKET: sockPath, HOME: home, TMPDIR: home, TMAX_WORKSPACE_AUTOSAVE_MS: "2147483647", SHELL: "/bin/sh", TERM: "xterm-256color" },
        cols: COLS,
        rows: ROWS,
      });
      client.onOutput((data: string) => { raw += data; });
      client.onExit(() => { ended = true; });
      await waitFor(() => raw.includes("--NORMAL--"), "the first frame of the client", 30_000);
      // The client enters the terminal mode by its own keys, as a person does (SPC !). Its first
      // frames are drawn before it listens to the keyboard, so the keys are typed again until the
      // mode is on the screen.
      for (let attempt = 0; attempt < 40 && !raw.includes("--TERMINAL--"); attempt += 1) {
        client!.write(" ");
        await sleep(120);
        client!.write("!");
        await sleep(400);
      }
      await waitFor(() => raw.includes("--TERMINAL--"), "the terminal mode on the client", 15_000);;
      await sleep(1_500);
      const mark = raw.length;
      await sleep(1_500);
      expect(raw.slice(mark).split(ERASE_DISPLAY).length - 1).toBe(0);
      for (const id of String(await rpcEval(sockPath, "(shell-list)")).match(/term-[a-z0-9]+/g) ?? []) await rpcEval(sockPath, `(shell-kill "${id}")`);
    });
  });
});
