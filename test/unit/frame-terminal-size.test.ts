/**
 * @file frame-terminal-size.test.ts
 * @description For the time of a command that runs in the scope of a frame, the terminal of the editor of the
 * daemon is the terminal of that frame (#449; found when a page of the help was scrolled to the side through a
 * real client of 100 columns and the scroll was 40).
 *
 * The editor of a daemon has no terminal of its own: it read the columns and the rows of its process's `stdout`,
 * which has none, and answered 80 by 24 to every command that asked — `z l` (half the width), `z z` (half the
 * height), the pages of `C-f`. On a client of 100 columns the scroll to the side was 40.
 */

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { connect } from "node:net";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TerminalIOImpl } from "../../src/core/terminal.ts";
import type { TerminalIO } from "../../src/core/contracts/terminal.ts";
import { editorTerminalOfFrame } from "../../src/server/frame-terminal.ts";
import { MockTerminal } from "../mocks/terminal.ts";
import type { Editor } from "../../src/editor/editor.ts";
import { executeTlisp } from "../helpers/editor-fixture.ts";
import { restoreClientEnv, startTuiInPty, type PtyTuiClient, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";

describe("the terminal of the core can stand in for the terminal of a frame", () => {
  test("getSize answers the size it was given, and its own again when it is put back", () => {
    const terminal = new TerminalIOImpl(true);
    const own = terminal.getSize();
    expect({ before: terminal.getSize(), override: typeof terminal.setSizeOverride }).toEqual({ before: own, override: "function" });
    terminal.setSizeOverride({ width: 100, height: 30 });
    expect(terminal.getSize()).toEqual({ width: 100, height: 30 });
    terminal.setSizeOverride(null);
    expect(terminal.getSize()).toEqual(own);
  });
});

describe("editorTerminalOfFrame: the terminal of the editor is the frame's for the time of a command", () => {
  test("it sets the size of the frame, and what it answers puts the editor's own back", () => {
    const terminal = new TerminalIOImpl(true);
    const own = terminal.getSize();
    const editor = { getTerminal: () => terminal as TerminalIO };
    const restore = editorTerminalOfFrame(editor, { width: 100, height: 30 });
    expect(terminal.getSize()).toEqual({ width: 100, height: 30 });
    restore();
    expect(terminal.getSize()).toEqual(own);
  });

  test("a frame that reported no size leaves the terminal as it is", () => {
    const terminal = new TerminalIOImpl(true);
    const own = terminal.getSize();
    const editor = { getTerminal: () => terminal as TerminalIO };
    editorTerminalOfFrame(editor, undefined)();
    editorTerminalOfFrame(editor, null)();
    expect(terminal.getSize()).toEqual(own);
  });

  test("a terminal that cannot stand in for another is left alone", () => {
    const terminal = new MockTerminal();
    const own = terminal.getSize();
    const editor = { getTerminal: () => terminal as TerminalIO };
    const restore = editorTerminalOfFrame(editor, { width: 100, height: 30 });
    restore();
    expect({ size: terminal.getSize(), canStandIn: typeof (terminal as TerminalIO).setSizeOverride }).toEqual({ size: own, canStandIn: "undefined" });
  });
});

describe("through a real client of 100 columns by 30 rows: a command of the frame sees the terminal of the frame", () => {
  const COLS = 100, ROWS = 30;
  const DIGITS = "0123456789".repeat(20); // 200 characters: the text of a line at any column is known
  const line = (n: number): string => `l${n}-` + DIGITS;
  const LINES = 300;
  let server: TmaxServer | undefined;
  let sockPath: string;
  let isoHome: string;
  let previousHome: string | undefined;
  let previousAutosave: string | undefined;
  let client: PtyTuiClient | undefined;

  const text = (ed: Editor, form: string): string => String((executeTlisp(ed, form) as { value?: unknown }).value);
  const rpc = (method: string, params: Record<string, unknown> = {}): Promise<any> => new Promise((resolve, reject) => {
    const socket = connect(sockPath);
    const timer = setTimeout(() => { socket.destroy(); reject(new Error(`RPC timed out: ${method}`)); }, 5000);
    let buffer = "";
    socket.on("connect", () => socket.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) + "\n"));
    socket.on("data", (chunk) => {
      buffer += chunk.toString();
      const end = buffer.indexOf("\n");
      if (end === -1) return;
      clearTimeout(timer);
      socket.destroy();
      const response = JSON.parse(buffer.slice(0, end));
      if (response.error) reject(new Error(response.error.message)); else resolve(response.result);
    });
    socket.on("error", (error) => { clearTimeout(timer); reject(error); });
  });

  beforeEach(async () => {
    isoHome = mkdtempSync(join(tmpdir(), "frame-size-home-"));
    previousHome = process.env.HOME;
    previousAutosave = process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
    process.env.HOME = isoHome;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    server = new TmaxServer(testSocketPath("frame-terminal-size"), true);
    await server.start();
    sockPath = (server as unknown as { socketPath: string }).socketPath;
  });
  afterEach(async () => {
    await client?.stop();
    client = undefined;
    if (server) { await (server as unknown as { shutdown: () => Promise<void> }).shutdown?.(); server = undefined; }
    restoreClientEnv(previousHome, previousAutosave);
    rmSync(isoHome, { recursive: true, force: true });
  });

  /** A buffer whose first line is short (the witness key of the client moves on it) and whose other lines are long. */
  const openBuffer = (ed: Editor): void => {
    const content = ["one two", ...Array.from({ length: LINES - 1 }, (_, n) => line(n))].join("\n");
    executeTlisp(ed, `(progn (buffer-create "notes.txt") (switch-to-buffer "notes.txt") (buffer-insert-at-position 0 0 ${JSON.stringify(content)}) (cursor-move 0 0) nil)`);
  };
  const start = async (ed: Editor): Promise<void> => {
    openBuffer(ed);
    client = startTuiInPty(sockPath, isoHome, COLS, ROWS);
    await client.waitForFrame(() => true, "the first frame of the client", client.mark());
    await client.takeKeys();
  };
  const press = async (keys: string, what: string, predicate: (frame: ScreenFrame) => boolean): Promise<ScreenFrame> => {
    const mark = client!.mark();
    client!.write(keys);
    return client!.waitForFrame(predicate, what, mark, 30_000);
  };

  test("z l scrolls half the width of the frame — 50 columns — and after the key the editor answers for its own terminal again", async () => {
    const editor = (server as unknown as { editor: Editor }).editor;
    await start(editor);
    expect({ ownWidth: text(editor, "(terminal-width-get)"), ownHeight: text(editor, "(terminal-height-get)") }).toEqual({ ownWidth: "80", ownHeight: "24" });
    await press("G", "the cursor on the last line", (f) => new RegExp(`L${LINES} C1`).test(f.text));
    const scrolled = await press("zl", "the line scrolled to the side", (f) => f.text.includes("«"));
    // the row of the cursor begins with the mark of the left edge and the line's characters at the column 50
    const rowOfTheCursor = scrolled.text.split("\n").find((r) => /^\s*\d+ │«/.test(r))?.replace(/^ *[~\d]+ *│/, "") ?? "";
    expect({ left: text(editor, "(viewport-left-get)"), begins: rowOfTheCursor.startsWith(`«${line(LINES - 1).slice(50, 70)}`), afterTheKey: text(editor, "(terminal-width-get)") })
      .toEqual({ left: "50", begins: true, afterTheKey: "80" });
  }, 120_000);

  test("z z centers the cursor line in the height of the frame — 30 rows — and after the keys the editor answers for its own terminal again", async () => {
    const editor = (server as unknown as { editor: Editor }).editor;
    await start(editor);
    await press("100G", "the cursor on the line 100", (f) => /L100 C1/.test(f.text));
    await press("zz", "the line of the cursor centred", (f) => f.text.includes("│l99-"));
    // the line of the cursor is the index 99; the top is 15 lines above it
    expect({ top: text(editor, "(viewport-top-get)"), afterTheKeys: text(editor, "(terminal-height-get)") }).toEqual({ top: "84", afterTheKeys: "24" });
  }, 120_000);

  test("an evaluation asked for while a frame is attached sees the terminal of the frame; with no frame, the editor's own", async () => {
    const editor = (server as unknown as { editor: Editor }).editor;
    // no frame yet: the editor answers for its own terminal
    expect(JSON.stringify(await rpc("eval", { code: "(list (terminal-width-get) (terminal-height-get))" }))).toEqual("[80,24]");
    await start(editor);
    const frameId = (await rpc("frames"))[0].id;
    const named = await rpc("eval", { code: "(list (terminal-width-get) (terminal-height-get))", frameId });
    // a request that names no frame is scoped to the frame that is active (the rule of the handlers for a client that does not know the frame id)
    const active = await rpc("eval", { code: "(list (terminal-width-get) (terminal-height-get))" });
    expect({ named: JSON.stringify(named), active: JSON.stringify(active), afterTheRequests: text(editor, "(terminal-width-get)") }).toEqual({ named: "[100,30]", active: "[100,30]", afterTheRequests: "80" });
  }, 120_000);
});
