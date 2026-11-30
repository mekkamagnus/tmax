/**
 * @file cli-terminal-flags.test.ts
 * @description SPEC-365 C11 — the terminal flags of tmaxclient and of the
 *   launcher. Each command runs as a program runs it: a child process, a
 *   private socket, an editor in the process of the test.
 *   @see docs/specs/SPEC-365-terminal-calls.md
 */

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join, resolve } from "path";
import { connectWithTimeout, forceShutdown, testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";

const LIMIT = 60000;
const ROOT = resolve(import.meta.dir, "../..");

/** Run the client, or the launcher, against the socket of the test. */
async function run(entry: "client" | "launcher", args: string[], socketPath: string): Promise<{ code: number; out: string; err: string }> {
  const child = Bun.spawn(
    [process.execPath, entry === "client" ? "bin/tmaxclient" : "src/main.ts", ...args],
    { cwd: ROOT, env: { ...process.env, TMAX_SOCKET: socketPath }, stdout: "pipe", stderr: "pipe" },
  );
  const [out, err, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { code, out, err };
}

describe("SPEC-365 — the terminal flags", () => {
  let server: TmaxServer | null = null;
  let socketPath: string;
  let dir: string;
  const client = (args: string[]) => run("client", args, socketPath);
  const launcher = (args: string[]) => run("launcher", args, socketPath);

  beforeEach(async () => {
    socketPath = testSocketPath("termflags");
    dir = mkdtempSync(join(tmpdir(), "spec365-cli-"));
    server = new TmaxServer(socketPath, true);
    await server.start();
  }, LIMIT);

  afterEach(async () => {
    await forceShutdown(server);
    server = null;
    rmSync(dir, { recursive: true, force: true });
  }, LIMIT);

  test("C11: the eight flags of tmaxclient drive a terminal from a shell", async () => {
    // --terminal-start [-C DIR] -- COMMAND ARG... The process finds a file of
    // the folder by its name alone: it runs there (the folder is too long for
    // one row of the terminal of a daemon).
    writeFileSync(join(dir, "marker"), "");
    const name = dir.slice(dir.lastIndexOf("/") + 1);
    const started = await client(["--terminal-start", "-C", dir, "--", "/bin/sh", "-c", "stty -echo; [ -f marker ] && printf 'MARKER-OK\\n'; exec cat"]);
    expect(started.err).toBe("");
    expect(started.code).toBe(0);
    const id = started.out.trim();
    expect(id).toMatch(/^term-[0-9a-f]{8}$/);

    // --terminal-list
    const list = await client(["--terminal-list"]);
    expect(list.code).toBe(0);
    expect(list.out).toContain(id);
    expect(list.out).toContain(name);
    expect(list.out).toContain("started by a call");
    const json = await client(["--terminal-list", "--json"]);
    expect(JSON.parse(json.out).terminals[0].id).toBe(id);

    // --terminal-read
    const read = await client(["--terminal-read", id]);
    expect(read.code).toBe(0);
    expect(read.out).toContain("MARKER-OK");

    // --terminal-wait: 0 with a match, and the row and the column
    const met = await client(["--terminal-wait", id, "MARKER-OK", "--timeout", "5000"]);
    expect(met.err).toBe("");
    expect(met.code).toBe(0);
    expect(met.out).toContain(`row 0`);
    expect(met.out).toContain(`column 0`);

    // --terminal-wait: 1 when the time passes, and one line that says so
    const notMet = await client(["--terminal-wait", id, "NEVER-ON-THIS-SCREEN", "--timeout", "300"]);
    expect(notMet.code).toBe(1);
    expect(notMet.out.trim().split("\n")).toHaveLength(1);
    expect(notMet.out).toContain("timeout");

    // --terminal-send and --terminal-key
    // The process reads the terminal by lines: the text, then the key Enter.
    const sent = await client(["--terminal-send", id, "hello from the flag"]);
    expect(sent.err).toBe("");
    expect(sent.code).toBe(0);
    const pressed = await client(["--terminal-key", id, "<Enter>"]);
    expect(pressed.err).toBe("");
    expect(pressed.code).toBe(0);
    const after = await client(["--terminal-wait", id, "hello from the flag", "--timeout", "5000"]);
    expect(after.err).toBe("");
    expect(after.code).toBe(0);
    // The marker of the folder is on row 0; the text sent is on row 1.
    expect(after.out).toContain("row 1, column 0");

    // --terminal-focus
    const focused = await client(["--terminal-focus", id]);
    expect(focused.err).toBe("");
    expect(focused.code).toBe(0);

    // --terminal-close
    const closed = await client(["--terminal-close", id]);
    expect(closed.err).toBe("");
    expect(closed.code).toBe(0);
    expect((await client(["--terminal-list"])).out).not.toContain(id);
  }, LIMIT);

  test("C11: a flag without its argument is an error", async () => {
    for (const flag of ["--terminal-send", "--terminal-key", "--terminal-read", "--terminal-wait", "--terminal-focus", "--terminal-close"]) {
      const result = await client([flag]);
      expect(result.code).toBe(1);
      expect(result.err).toContain("requires");
    }
    const noCommand = await client(["--terminal-start"]);
    expect(noCommand.code).toBe(1);
    expect(noCommand.err).toContain("--terminal-start requires a command");
  }, LIMIT);

  test("C11: a failure of the call exits 1 and prints the error of the daemon", async () => {
    const result = await client(["--terminal-send", "term-00000000", "x"]);
    expect(result.code).toBe(1);
    expect(result.err).toContain("No terminal term-00000000");
  }, LIMIT);

  test("C11: the launcher passes the flags to the client and starts no editor", async () => {
    const started = await launcher(["--terminal-start", "-C", dir, "--", "/bin/sh", "-c", "exec sleep 60"]);
    expect(started.err).toBe("");
    expect(started.code).toBe(0);
    const id = started.out.trim();
    expect(id).toMatch(/^term-[0-9a-f]{8}$/);

    const list = await launcher(["--terminal-list", "--json"]);
    expect(list.code).toBe(0);
    expect(JSON.parse(list.out).terminals.map((t: { id: string }) => t.id)).toEqual([id]);

    const closed = await launcher(["--terminal-close", id]);
    expect(closed.code).toBe(0);

    // No editor on the socket: the flag fails and no editor is started.
    await forceShutdown(server);
    server = null;
    const nobody = await launcher(["--terminal-list"]);
    expect(nobody.code).toBe(1);
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 300));
    await expect(connectWithTimeout(socketPath, 500)).rejects.toThrow();
  }, LIMIT);

  test("C11: a command of --terminal-start may hold flags of its own and they are not read as flags of tmaxclient", async () => {
    const started = await client([
      "--terminal-start", "-C", dir, "--", "/bin/sh", "-c", "printf '%s\\n' \"$@\" FLAG-ARG-OK; exec sleep 60", "sh", "-s", "--json",
    ]);
    expect(started.err).toBe("");
    expect(started.code).toBe(0);
    const id = started.out.trim();

    const read = await client(["--terminal-read", id, "--json"]);
    expect(read.code).toBe(0);
    expect(JSON.parse(read.out).lines.join("\n")).toContain("FLAG-ARG-OK");
  }, LIMIT);
});
