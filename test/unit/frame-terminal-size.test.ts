/**
 * @file frame-terminal-size.test.ts
 * @description For the time of a command that runs in the scope of a frame, the terminal of the editor of the
 * daemon is the terminal of that frame (#449; found when a page of the help was scrolled to the side through a
 * real client of 100 columns and the scroll was 40).
 *
 * Round 1 of the repair of RFC-054 (2026-12-15): the size was ONE slot for the whole process, held across what a
 * command awaited. A key of a frame that arrived while another frame's command awaited put `null` back when it
 * ended, and the rest of that command ran at 80 by 24; with two clients a command could read the size of the other
 * frame. The size is the one of the command that asks now (`runWithSize`): each command reads the size of its own
 * frame while two run in time together, and the work a command starts keeps it.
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
import { withTerminalOfFrame } from "../../src/server/frame-terminal.ts";
import { MockTerminal } from "../mocks/terminal.ts";
import type { Editor } from "../../src/editor/editor.ts";
import { executeTlisp } from "../helpers/editor-fixture.ts";
import { restoreClientEnv, startTuiInPty, type PtyTuiClient, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { computeWhichKeyPopup } from "../../src/frontend/render/which-key-overlay.ts";

const A = { width: 100, height: 30 };
const B = { width: 60, height: 18 };
const sizeOf = (terminal: TerminalIO): string => JSON.stringify(terminal.getSize());
/** A wait the test opens when it chooses. */
const gate = (): { wait: Promise<void>; open: () => void } => { let open!: () => void; const wait = new Promise<void>((resolve) => { open = resolve; }); return { wait, open }; };

describe("the terminal of the core can stand in for the terminal of a frame", () => {
  test("runWithSize makes getSize answer the size for the time of fn and of what fn awaits, and the editor's own before and after", async () => {
    const terminal = new TerminalIOImpl(true);
    const own = sizeOf(terminal);
    const seen: string[] = [];
    const answer = await terminal.runWithSize!(A, async () => {
      seen.push(sizeOf(terminal));
      await Promise.resolve();
      await new Promise<void>((resolve) => setTimeout(resolve, 2));
      seen.push(sizeOf(terminal));
      return terminal.getSize();
    });
    expect({ own: own !== JSON.stringify(A), seen, answer, after: sizeOf(terminal) }).toEqual({ own: true, seen: [JSON.stringify(A), JSON.stringify(A)], answer: A, after: own });
  });
});

describe("withTerminalOfFrame: the terminal of the editor is the frame's for the time of a command", () => {
  const terminalOf = (): { editor: { getTerminal(): TerminalIO }; own: string } => {
    const terminal = new TerminalIOImpl(true);
    return { editor: { getTerminal: () => terminal as TerminalIO }, own: sizeOf(terminal) };
  };
  /** A command of a frame: reads the size of the terminal, awaits, reads it again. */
  const command = (editor: { getTerminal(): TerminalIO }, size: { width: number; height: number }, wait: Promise<void>): Promise<{ before: string; after: string }> =>
    withTerminalOfFrame(editor, size, async () => { const before = sizeOf(editor.getTerminal()); await wait; return { before, after: sizeOf(editor.getTerminal()) }; });

  test("a frame that reported no size leaves the terminal as it is", () => {
    const { editor, own } = terminalOf();
    const seen: string[] = [];
    withTerminalOfFrame(editor, undefined, () => { seen.push(sizeOf(editor.getTerminal())); });
    withTerminalOfFrame(editor, null, () => { seen.push(sizeOf(editor.getTerminal())); });
    expect(seen).toEqual([own, own]);
  });

  test("a terminal that cannot stand in for another is left alone: fn runs as it is", () => {
    const terminal = new MockTerminal();
    const own = terminal.getSize();
    const editor = { getTerminal: () => terminal as TerminalIO };
    const answer = withTerminalOfFrame(editor, A, () => 7);
    expect({ answer, size: terminal.getSize(), canStandIn: typeof (terminal as TerminalIO).runWithSize }).toEqual({ answer: 7, size: own, canStandIn: "undefined" });
  });

  test("a command of a frame that awaits while a key of another frame is handled: it reads its own size when its await ends (what one slot could not do)", async () => {
    const { editor, own } = terminalOf();
    const a = gate();
    const first = command(editor, A, a.wait); // a command of the frame of 100 by 30, which awaits
    await command(editor, B, Promise.resolve()); // a key of a frame of 60 by 18, handled from its start to its end meanwhile
    a.open();
    const answer = await first;
    // with one slot: the key of the second frame put `null` back when it ended, and the first command read 80 by 24
    expect({ answer, readsItsOwn: answer.after === JSON.stringify(A) && answer.after !== own, after: sizeOf(editor.getTerminal()) }).toEqual({ answer: { before: JSON.stringify(A), after: JSON.stringify(A) }, readsItsOwn: true, after: own });
  });

  test("two commands of two frames run in time together and both await: each reads the size of its own frame, whichever ends its await first", async () => {
    for (const firstToEnd of ["a", "b"] as const) {
      const { editor, own } = terminalOf();
      const a = gate(), b = gate();
      const ofA = command(editor, A, a.wait);
      const ofB = command(editor, B, b.wait);
      (firstToEnd === "a" ? a : b).open();
      const first = await (firstToEnd === "a" ? ofA : ofB);
      // the other command is still waiting: it reads its own size again when its await ends
      (firstToEnd === "a" ? b : a).open();
      const second = await (firstToEnd === "a" ? ofB : ofA);
      const mine = (size: { width: number; height: number }): { before: string; after: string } => ({ before: JSON.stringify(size), after: JSON.stringify(size) });
      expect({ firstToEnd, first, second, after: sizeOf(editor.getTerminal()) }).toEqual(firstToEnd === "a"
        ? { firstToEnd, first: mine(A), second: mine(B), after: own }
        : { firstToEnd, first: mine(B), second: mine(A), after: own });
    }
  });

  test("the work a command starts keeps the size of its frame: a timer made by the command reads it, and a tick after the command reads the editor's own", async () => {
    const { editor, own } = terminalOf();
    let readByTheTimer = "not yet";
    await withTerminalOfFrame(editor, A, async () => {
      setTimeout(() => { readByTheTimer = sizeOf(editor.getTerminal()); }, 5);
      await new Promise<void>((resolve) => setTimeout(resolve, 2));
    });
    expect({ afterTheCommand: sizeOf(editor.getTerminal()), readByTheTimer }).toEqual({ afterTheCommand: own, readByTheTimer: "not yet" });
    await new Promise<void>((resolve) => setTimeout(resolve, 20));
    const tickAfter = sizeOf(editor.getTerminal());
    expect({ readByTheTimer, tickAfter }).toEqual({ readByTheTimer: JSON.stringify(A), tickAfter: own });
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

  /** The cells the gutter takes on the first row of a frame of the client (` 99 │`). */
  const gutterOf = (frame: ScreenFrame): number => frame.cells[0]!.findIndex((c) => c.text === "│") + 1;
  /** Half the width of the TEXT of a frame of COLS columns: `z L` scrolls by this (#497: the half of the text width). */
  const halfTextWidthOf = (cols: number, gutter: number): number => Math.floor((cols - gutter) / 2);

  test("z L scrolls half the width of the text of the frame — half of 100 less the gutter — and after the key the editor answers for its own terminal again", async () => {
    const editor = (server as unknown as { editor: Editor }).editor;
    await start(editor);
    expect({ ownWidth: text(editor, "(terminal-width-get)"), ownHeight: text(editor, "(terminal-height-get)") }).toEqual({ ownWidth: "80", ownHeight: "24" });
    await press("G", "the cursor on the last line", (f) => new RegExp(`L${LINES} C1`).test(f.text));
    const half = halfTextWidthOf(COLS, gutterOf(client!.frame()));
    const shown = line(LINES - 1).slice(half, half + 20);
    // the frame in which a row begins with the line's characters at the column HALF (the digits of the line
    // are the same on every column, so a row that still begins with the name of the line is not scrolled)
    const afterTheGutter = (row: string): string => row.replace(/^ *[~\d]+ *│/, "");
    const scrolled = await press("zL", "the line scrolled to the side", (f) => f.text.split("\n").some((r) => afterTheGutter(r).startsWith(shown)));
    // a long row begins with the gutter and the line's characters at the column HALF (#497: no mark at the edge,
    // the edge marks are off by default)
    const rowOfALine = scrolled.text.split("\n").map(afterTheGutter).find((r) => r.startsWith(shown)) ?? "";
    expect({ left: text(editor, "(viewport-left-get)"), begins: rowOfALine.startsWith(shown), afterTheKey: text(editor, "(terminal-width-get)") })
      .toEqual({ left: String(half), begins: true, afterTheKey: "80" });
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

  test("two clients of 100 by 30 and of 60 by 18 on the same editor: each key scrolls by half the width of the text of the frame of its client, and after each key the editor answers for its own terminal", async () => {
    const editor = (server as unknown as { editor: Editor }).editor;
    await start(editor);
    await press("G", "the cursor on the last line", (f) => new RegExp(`L${LINES} C1`).test(f.text));
    const other = startTuiInPty(sockPath, isoHome, 60, 18);
    try {
      // the client takes keys once it has drawn a frame
      await other.waitForFrame(() => true, "the first frame of the second client", other.mark(), 30_000);
      // the second client has its frame: the daemon holds two
      const deadline = Date.now() + 30_000;
      while ((await rpc("frames")).length < 2 && Date.now() < deadline) await new Promise<void>((resolve) => setTimeout(resolve, 50));
      expect((await rpc("frames")).length).toBe(2);
      /** The column the window of the editor begins at, once a key has moved it to LEFT. */
      const leftIs = async (left: number): Promise<string> => {
        const until = Date.now() + 10_000;
        while (text(editor, "(viewport-left-get)") !== String(left) && Date.now() < until) await new Promise<void>((resolve) => setTimeout(resolve, 30));
        return text(editor, "(viewport-left-get)");
      };
      // each frame has the view of its own state: a key of a client begins from where that client left the window.
      // `z L` scrolls half the TEXT width of the frame: the width of its client less its gutter (#497)
      const gutter = gutterOf(client!.frame());
      const halfOfTheWide = halfTextWidthOf(100, gutter);
      const halfOfTheNarrow = halfTextWidthOf(60, gutter);
      const seen: string[] = [];
      client!.write("zL"); seen.push(await leftIs(halfOfTheWide)); // the client of 100 columns
      other.write("zL"); seen.push(await leftIs(halfOfTheNarrow)); // the client of 60 columns (its own half, not the other frame's nor the 40 of a terminal of 80)
      other.write("zH"); seen.push(await leftIs(0)); // and half the text width back: to the first column
      client!.write("zH"); seen.push(await leftIs(0)); // the client of 100 columns: back to the first column
      expect({ seen, afterTheKeys: [text(editor, "(terminal-width-get)"), text(editor, "(terminal-height-get)")] }).toEqual({ seen: [String(halfOfTheWide), String(halfOfTheNarrow), "0", "0"], afterTheKeys: ["80", "24"] });
    } finally {
      await other.stop();
    }
  }, 120_000);

  test("the popup of which-key, drawn by a timer of the key, is laid out for the frame — 100 columns and 26 rows, not 80 and 20", async () => {
    const editor = (server as unknown as { editor: Editor }).editor;
    await start(editor);
    client!.write("g"); // the prefix g: the popup is computed in a timer of the key
    const until = Date.now() + 10_000;
    while (!editor.getModel().whichKeyPopup && Date.now() < until) await new Promise<void>((resolve) => setTimeout(resolve, 50));
    const { whichKeyPrefix: prefix, whichKeyBindings: bindings, whichKeyPopup: popup } = editor.getModel();
    const label = "g — goto";
    const forTheFrame = JSON.stringify(computeWhichKeyPopup([...(bindings ?? [])], prefix ?? "", COLS, ROWS - 4, label));
    const forTheEditor = JSON.stringify(computeWhichKeyPopup([...(bindings ?? [])], prefix ?? "", 80, 20, label));
    // the two layouts differ (the witness: the commands of g are short, so 98 columns hold more of them in a row than 78): the popup is the one of the frame
    expect({ prefix, popup: JSON.stringify(popup), differsFromTheEditor: forTheEditor !== forTheFrame, afterTheKey: text(editor, "(terminal-width-get)") })
      .toEqual({ prefix: "g", popup: forTheFrame, differsFromTheEditor: true, afterTheKey: "80" });
  }, 120_000);
});
