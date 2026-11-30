/**
 * @file terminal-calls.test.ts
 * @description SPEC-365 — the calls for terminals (#365, part A). An editor
 *   runs in the process of the test, on a private socket; every call goes
 *   over the socket, as a program makes it. C1 to C10 of the spec.
 *   @see docs/specs/SPEC-365-terminal-calls.md
 */

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { Socket } from "net";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { connectWithTimeout, forceShutdown, testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";

const LIMIT = 30000;
const REQUEST_LIMIT = 35000;

/** One connection to the daemon. Each answer goes to the request of its id,
 *  so two requests may be open on one connection at the same time. */
class Rpc {
  private buffer = "";
  private nextId = 1;
  private readonly waiting = new Map<number, (answer: any) => void>();
  private constructor(private readonly socket: Socket) {}

  static async connect(socketPath: string): Promise<Rpc> {
    const rpc = new Rpc(await connectWithTimeout(socketPath));
    rpc.socket.on("data", (data: Buffer) => {
      rpc.buffer += data.toString();
      for (let newline = rpc.buffer.indexOf("\n"); newline >= 0; newline = rpc.buffer.indexOf("\n")) {
        const answer = JSON.parse(rpc.buffer.slice(0, newline));
        rpc.buffer = rpc.buffer.slice(newline + 1);
        const resolve = rpc.waiting.get(answer.id);
        rpc.waiting.delete(answer.id);
        resolve?.(answer);
      }
    });
    return rpc;
  }

  /** Send a request and wait for the answer of THAT request, or the error of the transport. */
  send(method: string, params: Record<string, unknown> = {}): Promise<any> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiting.delete(id);
        reject(new Error(`Request timeout: ${method} ${JSON.stringify(params)}`));
      }, REQUEST_LIMIT);
      this.waiting.set(id, (answer) => {
        clearTimeout(timer);
        resolve(answer);
      });
      this.socket.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    });
  }

  close(): void {
    this.socket.destroy();
  }
}

/** Read the screen of a terminal through the call, until `ok` holds or the time passes. */
async function readUntil(caller: Rpc, id: string, ok: (lines: string[]) => boolean): Promise<string[]> {
  const deadline = Date.now() + 10000;
  for (;;) {
    const response = await caller.send("terminal-read", { id });
    const lines: string[] = response.result?.lines ?? [];
    if (ok(lines) || Date.now() > deadline) return lines;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

/** A process that prints what it receives, as `cat -vet` shows it: a tab as
 *  `^I`, the end of a row as `$`. It reads the terminal by lines. */
const ECHO = { command: "/bin/sh", args: ["-c", "stty -echo -isig; echo READY; exec cat -vet"] };

describe("SPEC-365 — the calls for terminals", () => {
  let server: TmaxServer | null = null;
  let socketPath: string;
  let caller: Rpc;
  const dirs: string[] = [];

  const folder = (): string => {
    const dir = mkdtempSync(join(tmpdir(), "spec365-"));
    dirs.push(dir);
    return dir;
  };

  beforeEach(async () => {
    socketPath = testSocketPath("termcalls");
    server = new TmaxServer(socketPath, true);
    await server.start();
    caller = await Rpc.connect(socketPath);
  }, LIMIT);

  afterEach(async () => {
    caller?.close();
    await forceShutdown(server);
    server = null;
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  }, LIMIT);

  const start = async (command: string, args: string[], more: Record<string, unknown> = {}): Promise<string> => {
    const response = await caller.send("terminal-start", { command, args, ...more });
    expect(response.error).toBeUndefined();
    return response.result.terminal.id;
  };

  /** Start the echo process and wait until it says it is READY: nothing is sent to a process that is still starting. */
  const startEcho = async (): Promise<string> => {
    const id = await start(ECHO.command, ECHO.args);
    await readUntil(caller, id, (rows) => rows.includes("READY"));
    return id;
  };

  // ── C1 ──────────────────────────────────────────────────────────────────
  test("C1: terminal-start runs the command with its arguments in the folder", async () => {
    const dir = folder();
    // The process finds a file of the folder by its name alone: it runs there.
    writeFileSync(join(dir, "marker-of-the-folder"), "");
    const response = await caller.send("terminal-start", {
      command: "/bin/sh",
      args: ["-c", "[ -f marker-of-the-folder ] && printf ' START-%s\\n' WITH-ARGS; exec sleep 60"],
      cwd: dir,
    });
    expect(response.error).toBeUndefined();
    const info = response.result.terminal;
    expect(info.id).toMatch(/^term-[a-f0-9]{8}$/);
    expect(info.pid).toBeGreaterThan(0);
    expect(info.command).toBe("/bin/sh");
    expect(info.args).toEqual(["-c", "[ -f marker-of-the-folder ] && printf ' START-%s\\n' WITH-ARGS; exec sleep 60"]);
    expect(info.cwd).toBe(dir);
    expect(info.cols).toBeGreaterThan(0);
    expect(info.rows).toBeGreaterThan(0);
    expect(info.owner).toBe("call");

    // The row is longer than the 80 columns of the terminal of a daemon, so
    // the marker is asked for by its head (#397 cuts a row at the last column).
    const lines = await readUntil(caller, info.id, (rows) => rows.some((row) => row.includes("START-WITH")));
    expect(lines[0]).toContain("START-WITH");
  }, LIMIT);

  test("C1: the guards refuse a command that is not a string and arguments that are not strings", async () => {
    const notString = await caller.send("terminal-start", { command: 42 });
    expect(notString.error?.code).toBe(-32602);
    expect(notString.error.data).toEqual({ field: "command", expected: "a non-empty string" });

    const emptyCommand = await caller.send("terminal-start", { command: "" });
    expect(emptyCommand.error?.code).toBe(-32602);
    expect(emptyCommand.error.data.field).toBe("command");

    const noCommand = await caller.send("terminal-start", {});
    expect(noCommand.error?.code).toBe(-32602);

    const badArgs = await caller.send("terminal-start", { command: "/bin/cat", args: "x" });
    expect(badArgs.error?.code).toBe(-32602);
    expect(badArgs.error.data.field).toBe("args");

    const badArg = await caller.send("terminal-start", { command: "/bin/cat", args: ["ok", 7] });
    expect(badArg.error?.code).toBe(-32602);
    expect(badArg.error.data.field).toBe("args");
  }, LIMIT);

  test("C1: a folder that is not a folder starts nothing", async () => {
    const dir = folder();
    const file = join(dir, "a-file");
    writeFileSync(file, "");
    for (const cwd of [join(dir, "no-such-folder"), file]) {
      const response = await caller.send("terminal-start", { command: "/bin/cat", cwd });
      expect(response.error?.code).toBe(-32010);
      expect(response.error.message).toMatch(/no such folder/);
    }
    expect((await caller.send("terminal-list", {})).result.terminals).toEqual([]);
  }, LIMIT);

  // ── C2 ──────────────────────────────────────────────────────────────────
  test("C2: terminal-list gives each terminal with its fields", async () => {
    const dir = folder();
    const first = await start("/bin/sh", ["-c", "exec sleep 60"], { cwd: dir });
    const second = await start("/bin/cat", []);

    const response = await caller.send("terminal-list", {});
    expect(response.error).toBeUndefined();
    const listed = response.result.terminals;
    expect(listed.map((t: any) => t.id)).toEqual([first, second]);

    const info = listed[0];
    expect(info.pid).toBeGreaterThan(0);
    expect(info.alive).toBe(true);
    expect(info.command).toBe("/bin/sh");
    expect(info.args).toEqual(["-c", "exec sleep 60"]);
    expect(info.cwd).toBe(dir);
    expect(info.owner).toBe("call");
    expect(info.frameId).toBeUndefined();
    // The last terminal started is the one the editor shows.
    expect(info.shown).toBe(false);
    expect(listed[1].shown).toBe(true);
    expect(listed[1].cwd).toBeTruthy();
  }, LIMIT);

  // ── C3 ──────────────────────────────────────────────────────────────────
  test("C3: terminal-send brings the text to the process, and the frame shows that terminal", async () => {
    const first = await start("/bin/sh", ["-c", "printf 'SCREEN-ONE\\n'; exec sleep 60"]);
    const second = await startEcho();
    await readUntil(caller, first, (rows) => rows.some((row) => row.includes("SCREEN-ONE")));

    const response = await caller.send("terminal-send", { id: second, text: "SENT-BY-CALL\r" });
    expect(response.error).toBeUndefined();
    expect(response.result).toEqual({ id: second, shown: true });

    const lines = await readUntil(caller, second, (rows) => rows.some((row) => row.includes("SENT-BY-CALL")));
    // `$` is the end of the row: the Enter came.
    expect(lines).toContain("SENT-BY-CALL$");
  }, LIMIT);

  test("C3: a terminal that does not exist is an error", async () => {
    for (const [method, params] of [
      ["terminal-send", { id: "term-00000000", text: "x" }],
      ["terminal-send-key", { id: "term-00000000", key: "x" }],
      ["terminal-read", { id: "term-00000000" }],
      ["terminal-wait", { id: "term-00000000", pattern: "x", timeoutMs: 100 }],
      ["terminal-show", { id: "term-00000000" }],
      ["terminal-close", { id: "term-00000000" }],
    ] as const) {
      const response = await caller.send(method, params);
      expect(response.error?.code).toBe(-32010);
      expect(response.error.message).toMatch(/No terminal term-00000000/);
    }
  }, LIMIT);

  test("C3: after a send the active frame is in the terminal mode and shows the terminal that had the keys", async () => {
    const window = await Rpc.connect(socketPath);
    try {
      const frame = (await window.send("connect-frame", { clientType: "tui" })).result.frameId;

      const first = await start("/bin/sh", ["-c", "printf 'SCREEN-ONE\\n'; exec sleep 60"]);
      const second = await startEcho();
      await readUntil(caller, first, (rows) => rows.some((row) => row.includes("SCREEN-ONE")));

      await caller.send("terminal-send", { id: second, text: "TYPED-INTO-SECOND\r" });
      const lines = await readUntil(caller, second, (rows) => rows.some((row) => row.includes("TYPED-INTO-SECOND")));

      const state = await window.send("render-state", {});
      expect(state.error).toBeUndefined();
      expect(state.result.mode).toBe("terminal");
      const shown: string[] = state.result.terminalLines;
      expect(shown.join("\n")).toContain("TYPED-INTO-SECOND");
      expect(shown.join("\n")).not.toContain("SCREEN-ONE");
      // What the frame shows is what the call reads.
      expect(shown.map((row: string) => row.replace(/\x1b\[[0-9;]*m/g, "").trimEnd())).toEqual(lines);
    } finally {
      window.close();
    }
  }, LIMIT);

  // ── C4 ──────────────────────────────────────────────────────────────────
  test("C4: terminal-send-key sends a key as the keyboard does", async () => {
    // A process reads a terminal by lines: each key is followed by Enter, and
    // the process shows the bytes that came on a row of their own, ended by
    // `$` (the Enter).
    const id = await startEcho();
    const press = async (key: string): Promise<void> => {
      const response = await caller.send("terminal-send-key", { id, key });
      expect(response.error).toBeUndefined();
      expect(response.result).toEqual({ id, shown: true });
    };
    /** Press a key and Enter; the process prints what it received, as its own row. */
    const pressAndSee = async (key: string, row: string): Promise<void> => {
      await press(key);
      await press("Enter");
      const lines = await readUntil(caller, id, (rows) => rows.includes(row));
      expect(lines.filter((line) => line !== "").join(" | ")).toContain(row);
    };

    await pressAndSee("y", "y$");
    await pressAndSee("Up", "^[[A$");
    await pressAndSee("Escape", "^[$");
    await pressAndSee("Tab", "^I$");
    await pressAndSee("C-c", "^C$");

    /** Wait until the process has printed the row. */
    const seen = async (row: string): Promise<void> => {
      const lines = await readUntil(caller, id, (rows) => rows.includes(row));
      expect(lines.filter((line) => line !== "").join(" | ")).toContain(row);
    };
    // A key may come as `keypress` takes it from `--key`: Enter and Escape as
    // their characters, the space as itself.
    await press("x");
    await press("\r");
    await seen("x$");
    await press("\x1b");
    await press("Enter");
    await seen("^[$");
    await press(" ");
    await press("Enter");
    await seen(" $");
  }, LIMIT);

  test("C4: a key nobody knows is an error, and nothing reaches the process", async () => {
    const id = await startEcho();
    const response = await caller.send("terminal-send-key", { id, key: "Not-A-Key" });
    expect(response.error?.code).toBe(-32010);
    expect(response.error.message).toMatch(/Not-A-Key/);

    // The screen holds what it held: the line that says the process is ready, and nothing else.
    const lines = (await caller.send("terminal-read", { id })).result.lines;
    expect(lines.filter((line: string) => line !== "")).toEqual(["READY"]);
  }, LIMIT);

  // ── C5 ──────────────────────────────────────────────────────────────────
  test("C5: terminal-read gives plain rows: no escape code, no blank at the end", async () => {
    const id = await start("/bin/sh", [
      "-c",
      "printf '\\033[31mRED\\033[0m plain   \\n\\033[1mBOLD\\033[0m\\n'; exec sleep 60",
    ]);
    const lines = await readUntil(caller, id, (rows) => rows.join("\n").includes("BOLD"));

    const response = await caller.send("terminal-read", { id });
    expect(response.error).toBeUndefined();
    expect(response.result.id).toBe(id);
    expect(response.result.alive).toBe(true);
    expect(response.result.width).toBeGreaterThan(0);
    expect(response.result.height).toBeGreaterThan(0);
    expect(response.result.lines).toHaveLength(response.result.height);
    // The first row holds the prompt of `sh` on some systems: find the rows by their text.
    const text = response.result.lines.join("\n");
    expect(text).toContain("RED plain\nBOLD");
    expect(text).not.toContain("\x1b");
    for (const row of response.result.lines) expect(row).toBe(row.trimEnd());
  }, LIMIT);

  // ── C6 ──────────────────────────────────────────────────────────────────
  test("C6: terminal-wait gives the row and the column, also for a line that comes later", async () => {
    const id = await start("/bin/sh", ["-c", "printf 'ready\\n'; sleep 1; printf 'Do you trust? 1. Yes\\n'; exec sleep 60"]);
    await readUntil(caller, id, (rows) => rows.some((row) => row.includes("ready")));

    const started = Date.now();
    const response = await caller.send("terminal-wait", { id, pattern: "1. Yes", timeoutMs: 8000 });
    expect(response.error).toBeUndefined();
    expect(response.result.met).toBe(true);
    expect(response.result.row).toBe(1);
    expect(response.result.column).toBe("Do you trust? ".length);
    expect(response.result.waitedMs).toBeGreaterThan(300);
    expect(Date.now() - started).toBeLessThan(8000);

    // A pattern that is on the screen when the call comes is met at once.
    const now = await caller.send("terminal-wait", { id, pattern: "ready", timeoutMs: 8000 });
    expect(now.result).toMatchObject({ met: true, row: 0, column: 0 });
    expect(now.result.waitedMs).toBeLessThan(500);
  }, LIMIT);

  test("C6: a wait that ends by its time is an answer with timeout", async () => {
    const id = await start("/bin/sh", ["-c", "exec sleep 60"]);
    const started = Date.now();
    const response = await caller.send("terminal-wait", { id, pattern: "never comes", timeoutMs: 400 });
    expect(response.error).toBeUndefined();
    expect(response.result.met).toBe(false);
    expect(response.result.reason).toBe("timeout");
    expect(response.result.waitedMs).toBeGreaterThanOrEqual(350);
    expect(Date.now() - started).toBeLessThan(5000);
  }, LIMIT);

  /** Wait until the process of a terminal has ended (the screen it left stays). */
  const untilEnded = async (id: string): Promise<void> => {
    const deadline = Date.now() + 10000;
    while ((await caller.send("terminal-read", { id })).result.alive && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    expect((await caller.send("terminal-read", { id })).result.alive).toBe(false);
  };

  test("C6: a wait on a process that ends while the wait is open is an answer with exited", async () => {
    const id = await start("/bin/sh", ["-c", "printf 'bye\\n'; exec sleep 60"]);
    await readUntil(caller, id, (rows) => rows.some((row) => row.includes("bye")));

    // Both requests are open on ONE connection at the same time.
    const waiting = caller.send("terminal-wait", { id, pattern: "never comes", timeoutMs: 20000 });
    await new Promise((resolve) => setTimeout(resolve, 200));
    const closed = await caller.send("terminal-close", { id });
    expect(closed.error).toBeUndefined();
    expect(closed.result).toMatchObject({ id, closed: true });

    const response = await waiting;
    expect(response.error).toBeUndefined();
    expect(response.result).toMatchObject({ met: false, reason: "exited" });
  }, LIMIT);

  test("C6: a wait that comes after the process ended finds the row the screen keeps, and says exited for a row that is not there", async () => {
    const id = await start("/bin/sh", ["-c", "printf 'LAST-WORDS\\n'"]);
    await untilEnded(id);

    const found = await caller.send("terminal-wait", { id, pattern: "LAST-WORDS", timeoutMs: 3000 });
    expect(found.error).toBeUndefined();
    expect(found.result).toMatchObject({ id, met: true, row: 0, column: 0 });
    expect(found.result.reason).toBeUndefined();

    const absent = await caller.send("terminal-wait", { id, pattern: "never came", timeoutMs: 20000 });
    expect(absent.error).toBeUndefined();
    expect(absent.result).toMatchObject({ id, met: false, reason: "exited" });
    expect(absent.result.waitedMs).toBeLessThan(5000);

    // The primitive `shell-wait`, in an `async-let` binding (where every
    // primitive that waits waits), reads the same screen.
    const byPrimitive = await caller.send("eval", { code: `(async-let ((found (shell-wait "${id}" "LAST-WORDS" 2000))) found)` });
    expect(byPrimitive.error).toBeUndefined();
    expect(byPrimitive.result).toEqual([0, 0]);
    const began = Date.now();
    const absentByPrimitive = await caller.send("eval", { code: `(async-let ((found (shell-wait "${id}" "never came" 20000))) found)` });
    expect(absentByPrimitive.error).toBeUndefined();
    expect(absentByPrimitive.result).toBe("exited");
    // The time of a wait on an ended process is not waited.
    expect(Date.now() - began).toBeLessThan(5000);
  }, LIMIT);

  test("C6: the daemon answers another request while a wait is open", async () => {
    const id = await start("/bin/sh", ["-c", "exec sleep 60"]);
    const other = await Rpc.connect(socketPath);
    try {
      const waiting = caller.send("terminal-wait", { id, pattern: "never comes", timeoutMs: 2500 });
      await new Promise((resolve) => setTimeout(resolve, 100));
      const started = Date.now();
      const read = await other.send("terminal-read", { id });
      expect(read.error).toBeUndefined();
      expect(Date.now() - started).toBeLessThan(1500);
      expect((await waiting).result).toMatchObject({ met: false, reason: "timeout" });
    } finally {
      other.close();
    }
  }, LIMIT);

  test("C6: the pattern is a plain text by default, and a regular expression when the call says so", async () => {
    const id = await start("/bin/sh", ["-c", "printf 'answer (y/n) row 42 done\\n'; exec sleep 60"]);
    await readUntil(caller, id, (rows) => rows.some((row) => row.includes("row 42")));

    // Plain text: the parentheses are characters of the text, and a row that
    // reads "yxn" does not match.
    const plain = await caller.send("terminal-wait", { id, pattern: "answer (y/n)", timeoutMs: 3000 });
    expect(plain.result).toMatchObject({ met: true, row: 0, column: 0 });
    expect((await caller.send("terminal-wait", { id, pattern: "answer (y/n)", timeoutMs: 200, regex: false })).result.met).toBe(true);
    expect((await caller.send("terminal-wait", { id, pattern: "row [0-9]+", timeoutMs: 200 })).result).toMatchObject({ met: false, reason: "timeout" });

    // A regular expression: the column is where the match starts.
    const expression = await caller.send("terminal-wait", { id, pattern: "row [0-9]+", timeoutMs: 3000, regex: true });
    expect(expression.result).toMatchObject({ met: true, row: 0, column: "answer (y/n) ".length });
    expect((await caller.send("terminal-wait", { id, pattern: "^answer", regex: true })).result).toMatchObject({ met: true, column: 0 });
    expect((await caller.send("terminal-wait", { id, pattern: "^row", regex: true })).result.met).toBe(false);
    expect((await caller.send("terminal-wait", { id, pattern: "answer \\(y/n\\)", regex: true })).result).toMatchObject({ met: true, column: 0 });
  }, LIMIT);

  test("C6: the guards refuse a flag `regex` that is not a flag, and a regular expression that does not compile", async () => {
    const notAFlag = await caller.send("terminal-wait", { id: "term-00000000", pattern: "x", regex: "yes" });
    expect(notAFlag.error?.code).toBe(-32602);
    expect(notAFlag.error.data.field).toBe("regex");

    const broken = await caller.send("terminal-wait", { id: "term-00000000", pattern: "row [", regex: true });
    expect(broken.error?.code).toBe(-32602);
    expect(broken.error.data.field).toBe("pattern");

    // The same text is a plain text when no flag says otherwise.
    expect((await caller.send("terminal-wait", { id: "term-00000000", pattern: "row [", timeoutMs: 100 })).error.message).toMatch(/No terminal/);
  }, LIMIT);

  test("C6: the guards refuse a time that is not a positive number up to 30,000 and an empty pattern", async () => {
    for (const timeoutMs of [0, -1, 30001, "1000", NaN]) {
      const response = await caller.send("terminal-wait", { id: "term-00000000", pattern: "x", timeoutMs });
      expect(response.error?.code).toBe(-32602);
      expect(response.error.data.field).toBe("timeoutMs");
    }
    const empty = await caller.send("terminal-wait", { id: "term-00000000", pattern: "" });
    expect(empty.error?.code).toBe(-32602);
    expect(empty.error.data.field).toBe("pattern");
    const noId = await caller.send("terminal-wait", { pattern: "x" });
    expect(noId.error?.code).toBe(-32602);
    expect(noId.error.data.field).toBe("id");
  }, LIMIT);

  // ── C7 and C8 ───────────────────────────────────────────────────────────
  test("C7: terminal-show makes a terminal the one the frame shows", async () => {
    const window = await Rpc.connect(socketPath);
    try {
      await window.send("connect-frame", { clientType: "tui" });
      const first = await start("/bin/sh", ["-c", "printf 'SCREEN-ONE\\n'; exec sleep 60"]);
      const second = await start("/bin/sh", ["-c", "printf 'SCREEN-TWO\\n'; exec sleep 60"]);
      await readUntil(caller, first, (rows) => rows.some((row) => row.includes("SCREEN-ONE")));
      await readUntil(caller, second, (rows) => rows.some((row) => row.includes("SCREEN-TWO")));

      const response = await caller.send("terminal-show", { id: first });
      expect(response.error).toBeUndefined();
      expect(response.result.id).toBe(first);
      expect(response.result.shown).toBe(true);

      const state = await window.send("render-state", {});
      expect(state.result.mode).toBe("terminal");
      expect(state.result.terminalLines.join("\n")).toContain("SCREEN-ONE");
      expect(state.result.terminalLines.join("\n")).not.toContain("SCREEN-TWO");
      expect((await caller.send("terminal-list", {})).result.terminals.map((t: any) => [t.id, t.shown]))
        .toEqual([[first, true], [second, false]]);
    } finally {
      window.close();
    }
  }, LIMIT);

  test("C8: terminal-close ends the process, the terminal leaves the list, and the frame leaves the terminal mode", async () => {
    const window = await Rpc.connect(socketPath);
    try {
      const frameId = (await window.send("connect-frame", { clientType: "tui" })).result.frameId;
      const id = await start("/bin/sh", ["-c", "printf 'SCREEN-ONE\\n'; exec sleep 60"]);
      await readUntil(caller, id, (rows) => rows.some((row) => row.includes("SCREEN-ONE")));
      const pid = (await caller.send("terminal-list", {})).result.terminals[0].pid;
      expect((await window.send("render-state", {})).result.mode).toBe("terminal");

      const response = await caller.send("terminal-close", { id });
      expect(response.error).toBeUndefined();
      expect(response.result).toMatchObject({ id, closed: true });
      expect(response.result.frameId).toBe(frameId);

      expect((await caller.send("terminal-list", {})).result.terminals).toEqual([]);
      expect((await caller.send("terminal-read", { id })).error.message).toMatch(/No terminal/);
      expect((await window.send("render-state", {})).result.mode).toBe("normal");
      // The process is gone.
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(() => process.kill(pid, 0)).toThrow();
    } finally {
      window.close();
    }
  }, LIMIT);

  // ── C9 ──────────────────────────────────────────────────────────────────
  describe("C9: the owner of a terminal", () => {
    /** A window with a frame, and a terminal started by its own keys (`SPC !`). */
    const frameWithTerminal = async (): Promise<{ window: Rpc; frameId: string; id: string }> => {
      const window = await Rpc.connect(socketPath);
      const frameId = (await window.send("connect-frame", { clientType: "tui" })).result.frameId;
      for (const key of [" ", "!", " "]) {
        // The space is the leader; the third key is left out when the second opened the terminal.
        const response = await window.send("keypress", { key });
        if (response.result?.mode === "terminal") break;
      }
      const state = await window.send("render-state", {});
      expect(state.result.mode).toBe("terminal");
      const list = await caller.send("terminal-list", {});
      const info = list.result.terminals.find((t: any) => t.shown);
      expect(info.owner).toBe("frame");
      expect(info.frameId).toBe(frameId);
      return { window, frameId, id: info.id };
    };

    test("C2/C9: a terminal started by a key of a frame is owned by the frame", async () => {
      const { window, frameId, id } = await frameWithTerminal();
      window.close();
      expect(id).toMatch(/^term-/);
      expect(frameId).toBeTruthy();
    }, LIMIT);

    test("C9: a call does not send into a terminal of a frame, nor close it", async () => {
      const { window, id } = await frameWithTerminal();
      try {
        const refused = /frame/;
        const send = await caller.send("terminal-send", { id, text: "FROM-CALL" });
        expect(send.error?.code).toBe(-32010);
        expect(send.error.message).toMatch(refused);
        expect(send.error.message).toContain(id);

        const key = await caller.send("terminal-send-key", { id, key: "x" });
        expect(key.error?.code).toBe(-32010);
        expect(key.error.message).toMatch(refused);

        const evalSend = await caller.send("eval", { code: `(shell-send "${id}" "FROM-EVAL")` });
        expect(evalSend.error?.code).toBe(-32010);
        expect(evalSend.error.message).toMatch(refused);

        const close = await caller.send("terminal-close", { id });
        expect(close.error?.code).toBe(-32010);
        expect(close.error.message).toMatch(refused);

        const stillThere = await caller.send("terminal-list", {});
        expect(stillThere.result.terminals.map((t: any) => t.id)).toEqual([id]);
        expect(stillThere.result.terminals[0].alive).toBe(true);
      } finally {
        window.close();
      }
    }, LIMIT);

    test("C9: a key that names the frame from another connection does not reach the terminal, and the frame says so", async () => {
      const { window, frameId, id } = await frameWithTerminal();
      try {
        // A text nobody else would type, the same keys to the frame of a human.
        const foreign = "FOREIGN-ZQ-731";
        for (const key of [...foreign, "Enter"]) {
          const response = await caller.send("keypress", { key, frameId });
          expect(response.error).toBeUndefined();
        }

        await new Promise((resolve) => setTimeout(resolve, 500));
        const screen = async (): Promise<string> => (await caller.send("terminal-read", { id })).result.lines.join("\n");
        expect(await screen()).not.toContain(foreign);

        const state = await window.send("render-state", {});
        expect(state.result.statusMessage).toMatch(/started from a keyboard/);
        expect(state.result.statusMessage).toContain(id);
        expect(state.result.statusMessage).toContain(frameId);
        // The frame is still a terminal: C-\ still works for the human.
        expect(state.result.mode).toBe("terminal");

        // The control: the same text, typed by the frame itself, reaches the terminal.
        for (const key of [...foreign, "Enter"]) await window.send("keypress", { key });
        await readUntil(caller, id, (rows) => rows.some((row) => row.includes(foreign)));
        expect(await screen()).toContain(foreign);
      } finally {
        window.close();
      }
    }, LIMIT);

    test("C9: a key of the frame itself feeds its terminal", async () => {
      const { window, id } = await frameWithTerminal();
      try {
        for (const key of [..."FRAME-KEY-OK", "Enter"]) {
          await window.send("keypress", { key });
        }
        const lines = await readUntil(caller, id, (rows) => rows.some((row) => row.includes("FRAME-KEY-OK")));
        expect(lines.join("\n")).toContain("FRAME-KEY-OK");
      } finally {
        window.close();
      }
    }, LIMIT);

    test("C9: a terminal of the calls takes a call and a key of a frame", async () => {
      const { window } = await frameWithTerminal();
      try {
        const id = await startEcho();
        await caller.send("terminal-send", { id, text: "FROM-CALL\r" });
        let lines = await readUntil(caller, id, (rows) => rows.includes("FROM-CALL$"));
        expect(lines).toContain("FROM-CALL$");

        // The frame of the human now shows the terminal of the calls (it is
        // the active frame), and a key of the frame feeds it.
        const state = await window.send("render-state", {});
        expect(state.result.mode).toBe("terminal");
        for (const key of ["k", "Enter"]) await window.send("keypress", { key });
        lines = await readUntil(caller, id, (rows) => rows.includes("k$"));
        expect(lines).toContain("k$");

        // The frame's own terminal is still there and still its own.
        const list = (await caller.send("terminal-list", {})).result.terminals;
        expect(list.map((t: any) => t.owner).sort()).toEqual(["call", "frame"]);
      } finally {
        window.close();
      }
    }, LIMIT);
  });

  // ── C10 ─────────────────────────────────────────────────────────────────
  test("C10: a frameId that names a frame of another connection is refused", async () => {
    const window = await Rpc.connect(socketPath);
    try {
      const frameId = (await window.send("connect-frame", { clientType: "tui" })).result.frameId;
      const refused = (response: any): void => {
        expect(response.error?.code).toBe(-32010);
        expect(response.error.message).toMatch(/belongs to another client/);
        expect(response.error.message).toContain(frameId);
      };
      refused(await caller.send("terminal-start", { command: "/bin/cat", frameId }));
      refused(await caller.send("terminal-send", { id: "term-00000000", text: "x", frameId }));
      refused(await caller.send("terminal-send-key", { id: "term-00000000", key: "x", frameId }));
      refused(await caller.send("terminal-show", { id: "term-00000000", frameId }));
      refused(await caller.send("terminal-close", { id: "term-00000000", frameId }));

      // The frame of the calling connection is accepted: the error is then about the terminal.
      const own = await window.send("terminal-show", { id: "term-00000000", frameId });
      expect(own.error.message).toMatch(/No terminal/);

      // Nothing was started.
      expect((await caller.send("terminal-list", {})).result.terminals).toEqual([]);
      expect((await window.send("render-state", {})).result.mode).toBe("normal");
    } finally {
      window.close();
    }
  }, LIMIT);
});
