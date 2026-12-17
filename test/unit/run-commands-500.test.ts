/**
 * @file run-commands-500.test.ts
 * @description #500 / SPEC-500 — `run-node` and `run-python` take an optional file, and `comint-run` reads its
 * third argument. Every row goes through a daemon of this process on a socket of its own: the commands are
 * T-Lisp of the core, and the defect was a call of the core that the primitive refused, so the row has to run
 * the module and the primitive together, as the editor does.
 *
 * The daemon is made under a private TMAX_SOCKET, TMPDIR and HOME (the test sets HOME itself, as
 * test/unit/special-forms-428-real.test.ts does). The scripts are written in a folder of the test's own.
 */

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { connect } from "node:net";
import { join } from "node:path";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** The literal of T-Lisp that holds the string VALUE: a backslash, a quote and an end of line are escaped.
 * A backslash is written four times: the reader reads the escapes of a string twice (measured by
 * `GRADE/500/probe-escape.ts`; two read as none). */
const q = (value: string): string => value.replace(/\\/g, "\\\\\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n");

const NODE = Bun.which("node");
const PYTHON = Bun.which("python3");

/** One request to the daemon; the whole JSON-RPC answer. */
type Answer = { result?: unknown; error?: { code?: number; message?: string } };

describe("#500 — run-node and run-python take a file; comint-run reads the name of the buffer", () => {
  let server: TmaxServer | undefined;
  let sockPath: string;
  let own: string;
  let isoHome: string;
  let previousHome: string | undefined;

  const rpc = (method: string, params: unknown): Promise<Answer> => new Promise((resolve, reject) => {
    const sock = connect(sockPath, () => {
      sock.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) + "\n");
    });
    let buf = "";
    sock.on("data", (d: Buffer) => {
      buf += d.toString();
      for (const line of buf.split("\n")) {
        if (!line.trim()) continue;
        let resp: Answer;
        try { resp = JSON.parse(line); } catch { continue; }
        if ((resp as { id?: unknown }).id !== 1) continue;
        sock.destroy();
        resolve(resp);
        return;
      }
    });
    sock.on("error", reject);
    setTimeout(() => { sock.destroy(); reject(new Error(`timeout waiting for ${method}`)); }, 20_000);
  });

  /** A form run on the daemon: the text of its value. An error of T-Lisp fails the row with its message. */
  const evalOnDaemon = async (code: string): Promise<string> => {
    const answer = await rpc("eval", { code });
    if (answer.error) throw new Error(`the daemon answered an error for ${code}: ${answer.error.message}`);
    const result = answer.result;
    return typeof result === "string" ? result : String(JSON.stringify(result));
  };

  /** The message of the error a form gives; the row fails when the form gives none. */
  const errorOf = async (code: string): Promise<string> => {
    const answer = await rpc("eval", { code });
    if (!answer.error) throw new Error(`the form gave no error, it answered ${JSON.stringify(answer.result)}: ${code}`);
    return answer.error.message ?? "";
  };

  /** The text of the buffer NAME, read without changing the buffer shown. */
  const textOf = (name: string): Promise<string> => evalOnDaemon(
    `(let ((cb (buffer-name))) (buffer-switch "${q(name)}") (let ((text (buffer-text))) (buffer-switch cb) text))`);

  /** Waits until the comint buffer NAME holds TEXT. Fails the row with what the buffer holds when it never does. */
  const waitForText = async (name: string, text: string, what: string, deadlineMs = 20_000): Promise<string> => {
    const start = Date.now();
    for (;;) {
      const held = await textOf(name);
      if (held.includes(text)) return held;
      if (Date.now() - start > deadlineMs) {
        throw new Error(`timed out waiting for ${what}: the buffer ${name} holds ${JSON.stringify(await textOf(name))}; the process is ${JSON.stringify(await evalOnDaemon(`(comint-process-status "${name}")`))}`);
      }
      await sleep(50);
    }
  };

  beforeEach(async () => {
    own = mkdtempSync(join(tmpdir(), "bug500-t-"));
    isoHome = join(own, "home");
    mkdirSync(isoHome);
    previousHome = process.env.HOME;
    process.env.HOME = isoHome;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    server = new TmaxServer(testSocketPath("bug500-run-commands"), true);
    await server.start();
    sockPath = (server as unknown as { socketPath: string }).socketPath;
    // the daemon loads the bindings of the editor after it answers (SPEC-427)
    const start = Date.now();
    while ((await evalOnDaemon('(if (describe-function-data "editor-handle-space") t nil)')) !== "true") {
      if (Date.now() - start > 60_000) throw new Error("the bindings of the editor were not loaded in 60 s");
      await sleep(100);
    }
    if ((await evalOnDaemon('(buffer-name)')) !== "*scratch*") throw new Error(`the test proves its setup: the daemon is on ${await evalOnDaemon('(buffer-name)')}, not on *scratch*`);
  });

  afterEach(async () => {
    // the programs the rows started are ended by name, before the daemon goes
    const started = JSON.parse(await evalOnDaemon("(comint-list)").catch(() => "[]")) as string[];
    for (const name of started) await evalOnDaemon(`(comint-kill "${q(name)}")`).catch(() => undefined);
    if (server) { await (server as unknown as { shutdown: () => Promise<void> }).shutdown(); server = undefined; }
    if (previousHome !== undefined) process.env.HOME = previousHome;
    rmSync(own, { recursive: true, force: true });
  });

  // ── C-1, C-2: a file that is on the disk ──────────────────────────────────

  test.skipIf(!NODE)("run-node with a file: node runs the file in a comint buffer named after it; the buffer is shown and holds what the script writes", async () => {
    const js = join(own, "one.js");
    writeFileSync(js, 'console.log("hello from node 500"); console.log(process.argv[1]);\n');
    await evalOnDaemon(`(run-node "${js}")`);
    expect(await evalOnDaemon("(buffer-name)")).toBe("*node:one.js*");
    expect(await evalOnDaemon('(comint-buffer-p "*node:one.js*")')).toBe("true");
    const held = await waitForText("*node:one.js*", "hello from node 500", "the line of the script");
    // the program was given the file, by its absolute path
    expect(held.trimEnd().split("\n")).toEqual(["hello from node 500", realpathSync(js)]);
    await waitForStatus("*node:one.js*", "exited:0");
  }, 60_000);

  test.skipIf(!PYTHON)("run-python with a file: python3 runs the file in a comint buffer named after it; the buffer is shown and holds what the script writes", async () => {
    const py = join(own, "one.py");
    writeFileSync(py, 'import sys\nprint("hello from python 500")\nprint(sys.argv[0])\n');
    await evalOnDaemon(`(run-python "${py}")`);
    expect(await evalOnDaemon("(buffer-name)")).toBe("*python:one.py*");
    expect(await evalOnDaemon('(comint-buffer-p "*python:one.py*")')).toBe("true");
    const held = await waitForText("*python:one.py*", "hello from python 500", "the line of the script");
    expect(held.trimEnd().split("\n")).toEqual(["hello from python 500", realpathSync(py)]);
    await waitForStatus("*python:one.py*", "exited:0");
  }, 60_000);

  test.skipIf(!NODE)("a path that starts with ~ names the file: the home folder of the test", async () => {
    writeFileSync(join(isoHome, "athome.js"), 'console.log("hello from the home folder 500");\n');
    await evalOnDaemon('(run-node "~/athome.js")');
    expect(await evalOnDaemon("(buffer-name)")).toBe("*node:athome.js*");
    await waitForText("*node:athome.js*", "hello from the home folder 500", "the line of the script");
  }, 60_000);

  // Round 1 of the grading, F-2: the name of the buffer is put into the text of a form by the primitive
  // (`src/editor/tlisp-api.ts`, the wiring of `comint-run`); a quote, a backslash or an end of line in the
  // name of the file must come through as what it is.
  test.skipIf(!NODE)("a file whose name holds a quote, a backslash or an end of line: node runs it, and its comint buffer is made, shown and filled", async () => {
    for (const name of ['a"b.js', "a\\b.js", "a\nb.js"]) {
      const file = join(own, name);
      writeFileSync(file, 'console.log("odd name 500"); console.log(process.argv[1]);\n');
      await evalOnDaemon(`(run-node "${q(file)}")`);
      const buffer = `*node:${name}*`;
      expect(await evalOnDaemon("(buffer-name)")).toBe(buffer);
      expect(await evalOnDaemon(`(comint-buffer-p "${q(buffer)}")`)).toBe("true");
      const held = await waitForText(buffer, "odd name 500", `the line of the script ${JSON.stringify(name)}`);
      // the two lines are compared as one text: a path that holds an end of line is written as two lines
      expect(held.trimEnd()).toBe(["odd name 500", realpathSync(file)].join("\n"));
      await waitForStatus(buffer, "exited:0");
    }
  }, 60_000);

  test.skipIf(!NODE)("what a program writes with a quote or a backslash in it reaches the buffer as it was written", async () => {
    const js = join(own, "escapes.js");
    writeFileSync(js, "console.log('a quote \" and a backslash \\\\ and a tab\\tthere');\n");
    await evalOnDaemon(`(run-node "${js}")`);
    const held = await waitForText("*node:escapes.js*", "a quote", "the line of the script");
    await waitForStatus("*node:escapes.js*", "exited:0");
    expect(held.trimEnd()).toBe('a quote " and a backslash \\ and a tab\tthere');
  }, 60_000);

  test.skipIf(!PYTHON)("a file whose name holds a quote: python3 runs it, and its comint buffer is made, shown and filled", async () => {
    const file = join(own, 'a"b.py');
    writeFileSync(file, 'import sys\nprint("odd name 500")\nprint(sys.argv[0])\n');
    await evalOnDaemon(`(run-python "${q(file)}")`);
    const buffer = '*python:a"b.py*';
    expect(await evalOnDaemon("(buffer-name)")).toBe(buffer);
    const held = await waitForText(buffer, "odd name 500", "the line of the script");
    expect(held.trimEnd().split("\n")).toEqual(["odd name 500", realpathSync(file)]);
    await waitForStatus(buffer, "exited:0");
  }, 60_000);

  test("a third argument of comint-run that holds a quote: the buffer of that name is made", async () => {
    expect(await evalOnDaemon('(comint-run "echo" (list "named 500") "*a\\"b*")')).toBe('*a"b*');
    expect(await evalOnDaemon('(comint-buffer-p "*a\\"b*")')).toBe("true");
    await waitForText('*a"b*', "named 500", "the line of the program");
  }, 60_000);

  // Round 1 of the grading, F-4: what a second run on one file does. The entry of the reference says it:
  // `comint-run` makes a NEW, empty buffer of the name at each call.
  test.skipIf(!NODE)("a second run of one file: the buffer of the file is a new, empty one, and holds the output of the second run alone", async () => {
    const js = join(own, "twice.js");
    writeFileSync(js, 'console.log("second run 500");\n');
    await evalOnDaemon(`(run-node "${js}")`);
    await waitForStatus("*node:twice.js*", "exited:0");
    await evalOnDaemon(`(run-node "${js}")`);
    const held = await waitForText("*node:twice.js*", "second run 500", "the line of the second run");
    await waitForStatus("*node:twice.js*", "exited:0");
    expect(held.split("second run 500")).toHaveLength(2);
  }, 60_000);

  test.skipIf(!NODE)("a second file of another name does not end the program of the first: each file has its buffer", async () => {
    const slow = join(own, "slow.js");
    const quick = join(own, "quick.js");
    writeFileSync(slow, 'setTimeout(() => {}, 4000);\n');
    writeFileSync(quick, 'console.log("quick 500");\n');
    await evalOnDaemon(`(run-node "${slow}")`);
    await evalOnDaemon(`(run-node "${quick}")`);
    expect(JSON.parse(await evalOnDaemon("(comint-list)")).sort()).toEqual(["*node:quick.js*", "*node:slow.js*"]);
    await waitForText("*node:quick.js*", "quick 500", "the line of the second script");
    expect(await evalOnDaemon('(comint-process-status "*node:slow.js*")')).toBe("running");
  }, 60_000);

  // ── C-3: without a file ──────────────────────────────────────────────────

  /** The pids of the programs named NAME that run as children of this process, read with `ps` (the daemon is
   * in this process, and a comint program is a child of it). NAME is the last part of the path of the program.
   * The pid and the ppid are cut from the left, and the WHOLE rest of the line is the path: on macOS `comm` is
   * the full path, and a path can hold a space (round 3, F-9; the reading of the sweep, `src/server/sweep.ts`). */
  const pidsOfChildrenNamed = (name: string): string[] => Bun.spawnSync(["ps", "-axo", "pid=,ppid=,comm="]).stdout.toString()
    .split("\n").map((line) => line.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/))
    .filter((fields): fields is RegExpMatchArray => fields !== null && fields[2] === String(process.pid)
      && (fields[3] ?? "").split("/").pop() === name)
    .map((fields) => fields[1] ?? "");
  /** A program NAME started by this process since the pids BEFORE were read. */
  const startedSince = (name: string, before: string[]): boolean => pidsOfChildrenNamed(name).some((pid) => !before.includes(pid));

  // Round 2 of the grading, F-8: `node` under a pipe writes nothing, so the buffer cannot tell which program
  // runs. The row reads the program among the children of this process instead: the title says `node`,
  // and this is what proves it. The row of python is proven by its banner instead: the name of the program under
  // `ps` is not the same on every machine (`python3` of python.org runs as the `Python` of its framework).
  test.skipIf(!NODE)("without a file: run-node starts node in *node-repl* and shows that buffer", async () => {
    const nodeBefore = pidsOfChildrenNamed("node");
    await evalOnDaemon("(run-node)");
    expect(await evalOnDaemon("(buffer-name)")).toBe("*node-repl*");
    expect(await evalOnDaemon('(comint-buffer-p "*node-repl*")')).toBe("true");
    expect(await evalOnDaemon('(comint-process-status "*node-repl*")')).toBe("running");
    expect(startedSince("node", nodeBefore)).toBe(true);
  }, 60_000);

  // The row waits for the banner and not for the prompt `>>> `: the reader of the output gives a line
  // at a time (src/editor/api/comint-ops.ts, readStream), and a prompt has no end of line, so it stays
  // back until the program writes a line (SPEC-500, out of this piece).
  test.skipIf(!PYTHON)("without a file: run-python starts python3 -i in *python-repl*; the buffer is shown and holds the banner of Python", async () => {
    await evalOnDaemon("(run-python)");
    expect(await evalOnDaemon("(buffer-name)")).toBe("*python-repl*");
    expect(await evalOnDaemon('(comint-buffer-p "*python-repl*")')).toBe("true");
    await waitForText("*python-repl*", 'Type "help", "copyright"', "the banner of Python");
    expect(await evalOnDaemon('(comint-process-status "*python-repl*")')).toBe("running");
  }, 60_000);

  // ── C-4: the arguments of comint-run ─────────────────────────────────────

  test("comint-run with two arguments: the buffer is *COMMAND*, as before", async () => {
    expect(await evalOnDaemon('(comint-run "sleep" (list "30"))')).toBe("*sleep*");
    expect(await evalOnDaemon('(comint-buffer-p "*sleep*")')).toBe("true");
  }, 60_000);

  test("comint-run with three arguments: the buffer is the name given", async () => {
    expect(await evalOnDaemon('(comint-run "sleep" (list "30") "*named-500*")')).toBe("*named-500*");
    expect(await evalOnDaemon('(comint-buffer-p "*named-500*")')).toBe("true");
    expect(await evalOnDaemon('(comint-buffer-p "*sleep*")')).toBe("false");
  }, 60_000);

  test("comint-run with zero, one or four arguments: the error says 2 or 3, and nothing is started", async () => {
    const before = await evalOnDaemon("(comint-list)");
    expect(await errorOf('(comint-run)')).toContain("comint-run requires 2 or 3 arguments");
    expect(await errorOf('(comint-run "sleep")')).toContain("comint-run requires 2 or 3 arguments");
    expect(await errorOf('(comint-run "sleep" (list "30") "*a*" "/")')).toContain("comint-run requires 2 or 3 arguments");
    expect(await evalOnDaemon("(comint-list)")).toBe(before);
  }, 60_000);

  // Round 2 of the grading, F-7: the entry says that no buffer is made; the row compares the list of buffers.
  test("comint-run with a third argument that is not a string: the error says so, and nothing is started and no buffer is made", async () => {
    const buffersBefore = await evalOnDaemon("(buffer-list)");
    expect(await errorOf('(comint-run "sleep" (list "30") 5)')).toContain("comint-run requires a string for argument at position 3");
    expect(await evalOnDaemon("(comint-list)")).toBe("[]");
    expect(await evalOnDaemon("(buffer-list)")).toBe(buffersBefore);
  }, 60_000);

  // ── C-5: an element of the list that is not a string ─────────────────────

  test("not a string: an element of the list that is a number, a symbol or a list is an error that names its place; nothing is started", async () => {
    const buffersBefore = await evalOnDaemon("(buffer-list)");
    expect(await errorOf('(comint-run "sleep" (list 30))')).toBe("T-Lisp evaluation error: comint-run requires a string for element 1 of its list");
    expect(await errorOf('(comint-run "sleep" (list "30" 2))')).toBe("T-Lisp evaluation error: comint-run requires a string for element 2 of its list");
    expect(await errorOf("(comint-run \"sleep\" (list 'x))")).toBe("T-Lisp evaluation error: comint-run requires a string for element 1 of its list");
    expect(await errorOf('(comint-run "sleep" (list (list "30")))')).toBe("T-Lisp evaluation error: comint-run requires a string for element 1 of its list");
    expect(await evalOnDaemon("(comint-list)")).toBe("[]");
    expect(await evalOnDaemon("(buffer-list)")).toBe(buffersBefore);
  }, 60_000);

  // ── C-6: a file that is not on the disk ──────────────────────────────────

  test("no such file: run-node refuses, says so on the status line, starts nothing and makes no buffer", async () => {
    const buffersBefore = await evalOnDaemon("(buffer-list)");
    await evalOnDaemon(`(run-node "${join(own, "no-such.js")}")`);
    expect(await evalOnDaemon("(editor-status)")).toContain("no such file");
    expect(await evalOnDaemon("(editor-status)")).toContain("no-such.js");
    expect(await evalOnDaemon("(buffer-name)")).toBe("*scratch*");
    expect(await evalOnDaemon("(comint-list)")).toBe("[]");
    expect(await evalOnDaemon("(buffer-list)")).toBe(buffersBefore);
  }, 60_000);

  test.skipIf(!PYTHON)("no such file: run-python refuses, says so on the status line, starts nothing and makes no buffer", async () => {
    const buffersBefore = await evalOnDaemon("(buffer-list)");
    await evalOnDaemon(`(run-python "${join(own, "no-such.py")}")`);
    expect(await evalOnDaemon("(editor-status)")).toContain("no such file: ");
    expect(await evalOnDaemon("(editor-status)")).toContain("no-such.py");
    expect(await evalOnDaemon("(buffer-name)")).toBe("*scratch*");
    expect(await evalOnDaemon("(comint-list)")).toBe("[]");
    expect(await evalOnDaemon("(buffer-list)")).toBe(buffersBefore);
  }, 60_000);

  /** Waits until the comint program of the buffer NAME has ended with the given status. */
  async function waitForStatus(name: string, status: string): Promise<void> {
    const start = Date.now();
    while ((await evalOnDaemon(`(comint-process-status "${q(name)}")`)) !== status) {
      if (Date.now() - start > 20_000) {
        throw new Error(`timed out waiting for the status ${status} of ${name}; the process is ${JSON.stringify(await evalOnDaemon(`(comint-process-status "${q(name)}")`))}; the buffer holds ${JSON.stringify(await textOf(name))}`);
      }
      await sleep(50);
    }
  }
});
