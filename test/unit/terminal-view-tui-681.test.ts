import { describe, test, expect, afterEach, beforeEach } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restoreClientEnv, startTuiInPty } from "../helpers/tui-client-pty.ts";
import { cells, colour, type Cell } from "../helpers/terminal-screen.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";

/**
 * #681 — the real path of the CLIENT: the terminal client in a pseudo-terminal, on a daemon of this process and a
 * private socket (never the default socket of the machine). The keys are written to the terminal of the client;
 * no binding is made by hand; the screen is read cell by cell.
 *
 * What is proved: `C-\` shows the view (the rows of the program, the colours of the program, the status line of the
 * normal mode); the view is walked with the keys of the editor and searched; `i` returns to the program, which
 * answers.
 */

const REPO = join(import.meta.dir, "../..");
const FIXTURE = join(REPO, "test/fixtures/terminal-681/shell-in-order.raw");
const COLS = 100, ROWS = 30;
const CTRL_BACKSLASH = "\x1c";
const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const rowsOf = (frame: { text: string }): string[] => frame.text.split("\n").map((row) => row.trimEnd());
const rowCellsOf = (frame: { cells: Cell[][] }, start: string): Cell[] | undefined => frame.cells.find((row) => row.slice(0, start.length).map((c) => c.text).join("") === start);

describe("#681 — the real path of the client: the terminal client in a pseudo-terminal", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let vault: string | undefined;
  let previousCwd: string | undefined;

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), "r681c-home-"));
    vault = mkdtempSync(join(tmpdir(), "r681c-vault-"));
    previousCwd = process.cwd();
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    process.chdir(vault);
    server = new TmaxServer(testSocketPath("terminal-view-681"), true);
    await server.start();
  });

  afterEach(async () => {
    try {
      await (server as unknown as { shutdown?: () => Promise<void> } | undefined)?.shutdown?.();
      server = undefined;
      if (previousCwd) process.chdir(previousCwd);
    } finally {
      restoreClientEnv(envBefore.HOME, envBefore.autosave);
      if (envBefore.shell === undefined) delete process.env.SHELL;
      else process.env.SHELL = envBefore.shell;
      if (home) rmSync(home, { recursive: true, force: true });
      if (vault) rmSync(vault, { recursive: true, force: true });
    }
  });

  test("C-\\ shows the view with the rows and the colours of the program and the normal mode; i returns and the program answers", { timeout: 120_000 }, async () => {
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    const tui = startTuiInPty(sockPath, home!, COLS, ROWS);
    const type = async (text: string): Promise<void> => {
      for (const ch of text) { tui.write(ch); await sleep(25); }
    };
    try {
      // a buffer of the editor, by the socket, before the client takes a key (the way of test/unit/search-keys-431.test.ts)
      const observer = new RemoteEditor(sockPath);
      await observer.start();
      const evalIn = async (code: string): Promise<unknown> => (observer as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest("eval", { code });
      await evalIn(`(progn (buffer-create "note") (switch-to-buffer "note") (buffer-insert-at-position 0 0 "a note\\nsecond line\\n") (cursor-move 0 0) nil)`);
      let mark = tui.mark();
      await tui.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("second line"), "the buffer on the screen", mark, 40_000);
      await tui.takeKeys();
      // SPC ! starts a terminal; the capture of the shell comes through the pseudo-terminal of the program
      mark = tui.mark();
      await type(" !");
      await tui.waitForFrame((f) => f.text.includes("--TERMINAL--"), "the terminal mode", mark, 20_000);
      await sleep(1_200);
      await type(`cat ${FIXTURE}`);
      tui.write("\r");
      mark = tui.mark();
      await tui.waitForFrame((f) => rowsOf(f).includes("200") && rowsOf(f).at(-2) === "sh-3.2$", "the end of the capture on the screen", mark, 20_000);
      await sleep(800);
      // C-\: the view, in the normal mode
      mark = tui.mark();
      tui.write(CTRL_BACKSLASH);
      // the view opens on its last line: the rows of the program, no number of lines, the row of the cursor empty
      const view = await tui.waitForFrame((f) => rowsOf(f).at(-1)?.includes("*terminal*") === true && rowsOf(f).includes("200"), "the view after C-\\", mark, 20_000);
      expect(rowsOf(view).at(-1)).toMatch(/--NORMAL--/);
      expect(rowsOf(view).at(-2)).toBe("");
      expect(rowsOf(view).some((row) => /^\s*\d+\s*│/.test(row))).toBe(false);
      // the first line the program wrote had left the screen: gg brings it into the view
      mark = tui.mark();
      await type("gg");
      const top = await tui.waitForFrame((f) => rowsOf(f).some((row) => row.includes("one line, printed in order")), "the first lines of the program in the view", mark, 20_000);
      expect(rowsOf(top).some((row) => /^\s*1\s*\|/.test(row))).toBe(false);
      // a search finds a coloured line and the colour of the program is on its cells
      mark = tui.mark();
      await type("/nobody\r");
      await tui.waitForFrame((f) => rowsOf(f).at(-2) === "Found: nobody", "the search found its match", mark, 20_000);
      // the match is on the last row of the view, where the cursor followed; a status message draws over the last
      // row of a buffer (the way of the editor), so the view is centred on the cursor to read the cells
      mark = tui.mark();
      await type("zz");
      const found = await tui.waitForFrame((f) => rowsOf(f).some((row) => row.startsWith("11:nobody:")), "the line of grep in the view", mark, 20_000);
      const match = rowCellsOf(found, "11:nobody");
      expect(match).toBeDefined();
      expect(match!.slice(3, 9).every((cell) => colour(cell))).toBe(true);
      expect(match!.slice(0, 3).concat(match!.slice(9, 20)).some((cell) => colour(cell))).toBe(false);
      // the end of the view; i: the keys go back; the program answers
      mark = tui.mark();
      await type("G");
      await tui.waitForFrame((f) => rowsOf(f).includes("200") && rowsOf(f).at(-2) === "", "the end of the view", mark, 20_000);
      await type("i");
      mark = tui.mark();
      await tui.waitForFrame((f) => f.text.includes("--TERMINAL--"), "the terminal mode after i", mark, 20_000);
      await type("echo written-after-the-return");
      tui.write("\r");
      mark = tui.mark();
      const back = await tui.waitForFrame((f) => rowsOf(f).filter((row) => row.startsWith("written-after-the-return")).length >= 1, "the answer of the program", mark, 20_000);
      expect(rowsOf(back).some((row) => row.startsWith("sh-3.2$ echo written-after-the-return"))).toBe(true);
    } finally {
      await tui.stop();
    }
  });
});
