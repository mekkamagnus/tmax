/**
 * @file client-input-order.test.ts
 * @description The TUI client sends the keys of the terminal in the order the terminal gave them, across the
 * chunks they arrive in (#449; found while a page of the help was opened through a real client).
 *
 * The terminal gives its keys in chunks, and a chunk can arrive while an earlier one is still being sent: a name
 * written in one write and Enter right after it. Every chunk had a loop of its own in the client, so the keys of
 * the second went out between those of the first. The daemon opened the page of the prompt on Enter, and the keys
 * that were left of the name fell into the page it had just opened: *Messages* held them refused by the read-only
 * buffer, and the editor was left in insert mode.
 */

import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sendInOrder } from "../../src/client/input-order.ts";
import type { Editor } from "../../src/editor/editor.ts";
import { executeTlisp } from "../helpers/editor-fixture.ts";
import { restoreClientEnv, startTuiInPty, type PtyTuiClient, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 5));

describe("sendInOrder: the chunks of the terminal are sent one after the other", () => {
  test("a chunk that arrives while an earlier one is still being sent waits for it", async () => {
    const trace: string[] = [];
    const first = sendInOrder(Promise.resolve(), async () => {
      trace.push("first begins");
      await tick();
      trace.push("first ends");
    });
    const second = sendInOrder(first, async () => { trace.push("second"); });
    const third = sendInOrder(second, async () => { trace.push("third"); });
    await new Promise((resolve) => setTimeout(resolve, 0)); // let the first begin; its 5 milliseconds are not over
    expect(trace).toEqual(["first begins"]); // the two that came after are waiting
    await third;
    expect(trace).toEqual(["first begins", "first ends", "second", "third"]);
  });

  test("an error that escapes the sending of a chunk is written to stderr and ends nothing: the chunks after it are sent", async () => {
    const written: unknown[] = [];
    const stderr = spyOn(console, "error").mockImplementation((message: unknown) => { written.push(message); });
    try {
      const trace: string[] = [];
      const first = sendInOrder(Promise.resolve(), async () => { trace.push("first"); throw new Error("the reporter of a key failed"); });
      const second = sendInOrder(first, async () => { trace.push("second"); });
      await second;
      expect({ trace, written: written.length, first: written[0] }).toEqual({ trace: ["first", "second"], written: 1, first: "input dispatch error:" });
    } finally {
      stderr.mockRestore();
    }
  });
});

describe("the TUI client through a real terminal: the keys of a prompt stay in their order", () => {
  const COLS = 100, ROWS = 30;
  /** A name long enough that Enter overtakes it: its sending takes some hundreds of milliseconds, key by key. */
  const NAME = "zz-paste-abcdefghijklmnopqrstuvwxyz-0123456789-x";
  const names = Array.from({ length: 70 }, (_, n) => `long-name-number-${n}-of-the-value`).join('" "');
  let server: TmaxServer | undefined;
  let sockPath: string;
  let isoHome: string;
  let previousHome: string | undefined;
  let previousAutosave: string | undefined;
  let client: PtyTuiClient | undefined;

  beforeEach(async () => {
    isoHome = mkdtempSync(join(tmpdir(), "key-order-home-"));
    previousHome = process.env.HOME;
    previousAutosave = process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
    process.env.HOME = isoHome;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    server = new TmaxServer(testSocketPath("client-input-order"), true);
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

  /** The rows of the screen without their gutter. */
  const rowsOf = (frame: ScreenFrame): string[] => frame.text.split("\n").map((row) => row.replace(/^ *[~\d]+ *│/, "").trimEnd());
  const text = (ed: Editor, form: string): string => String((executeTlisp(ed, form) as { value?: unknown }).value);

  test("a name written in one write and Enter that arrives while the name is still being sent: the page opens whole, and no key of the name reaches it", async () => {
    const editor = (server as unknown as { editor: Editor }).editor;
    executeTlisp(editor, `(defvar ${NAME} (list "${names}") "Seventy long names.")`);
    // a buffer of three lines is on the screen when the client starts (the witness key of takeKeys moves on its first line)
    executeTlisp(editor, '(progn (buffer-create "notes.txt") (switch-to-buffer "notes.txt") (buffer-insert-at-position 0 0 "one two\\nthree\\nfour\\n") (cursor-move 0 0) nil)');
    client = startTuiInPty(sockPath, isoHome, COLS, ROWS);
    await client.waitForFrame(() => true, "the first frame of the client", client.mark());
    await client.takeKeys();
    const prompt = client.mark();
    client.write(" hv");
    await client.waitForFrame((frame) => /--M-X--/.test(frame.text), "the prompt for the name of a variable", prompt, 30_000);
    // the name in one write, and Enter 30 milliseconds later: the client is still sending the name
    client.write(NAME);
    await new Promise((resolve) => setTimeout(resolve, 30));
    client.write("\r");
    const page = await client.waitForFrame((frame) => frame.text.includes(`Variable: ${NAME}`), "the page of the variable on the screen", client.mark(), 30_000);
    await new Promise((resolve) => setTimeout(resolve, 1500)); // what the page does after Enter settles
    const settled = client.frame();
    const shown = rowsOf(settled);
    const at = shown.findIndex((row) => row.startsWith(`${NAME} is (`));
    const modeLine = settled.text.split("\n").at(-1) ?? "";
    // what the editor refused while the keys came: nothing of the kind when the keys keep their order
    const messages = text(editor, '(progn (buffer-switch "*Messages*") (buffer-text))').split("\n");
    const refusals = messages.filter((line) => /Buffer is read-only|insert-char|vim-dispatch/.test(line));
    expect({ refusals, mode: /--NORMAL--/.test(modeLine), insert: /--INSERT--/.test(modeLine) }).toEqual({ refusals: [], mode: true, insert: false });
    // the page is the page that opens: its value is wrapped, the first name on the row of the variable and the second on the row under it
    expect({ at, first: shown[at]?.startsWith(`${NAME} is ("long-name-number-0-of-the-value"`), second: shown[at + 1]?.startsWith(' "long-name-number-1-of-the-value"') })
      .toEqual({ at: expect.any(Number), first: true, second: true });
  }, 120_000);
});
