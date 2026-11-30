/**
 * @file terminal-manager.test.ts
 * @description Tests for the TerminalManager + shell-ops integration.
 * @see src/core/terminal-manager.ts, src/editor/api/shell-ops.ts
 */

import { describe, test, expect } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TerminalManager } from "../../src/core/terminal-manager.ts";
import { spawn } from "../../src/core/pty.ts";
import { createShellOps } from "../../src/editor/api/shell-ops.ts";

/** Is the process of this pid still there? (A signal of 0 asks; it throws when the process is gone.) */
const processIsThere = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

/** Wait until the process of a pid is gone; says whether it is. A flag that says "ended" is not enough: the process must be gone. */
async function untilProcessIsGone(pid: number, ms = 5000): Promise<boolean> {
  const deadline = Date.now() + ms;
  while (processIsThere(pid) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 25));
  return !processIsThere(pid);
}

describe("TerminalManager", () => {
  test("createTerminal spawns a shell and produces output", async () => {
    const mgr = new TerminalManager();
    const id = mgr.createTerminal({ cols: 80, rows: 24, cwd: "/tmp" });

    expect(id).toMatch(/^term-[a-f0-9]{8}$/);
    expect(mgr.isAlive(id)).toBe(true);

    // Write a command and check output appears
    mgr.write(id, "echo TM_TEST_OK\n");

    // Wait for output to flow through PTY → parser → screen buffer
    const lines = await new Promise<string[]>((resolve) => {
      let attempts = 0;
      const check = () => {
        const visible = mgr.getVisibleLines(id);
        if (visible.some((l) => l.includes("TM_TEST_OK")) || ++attempts > 20) {
          resolve(visible);
        } else {
          setTimeout(check, 200);
        }
      };
      check();
    });

    expect(lines.some((l) => l.includes("TM_TEST_OK"))).toBe(true);

    mgr.destroy(id);
    expect(mgr.isAlive(id)).toBe(false);
  });

  test("list returns all terminal IDs", () => {
    const mgr = new TerminalManager();
    const id1 = mgr.createTerminal({ cols: 80, rows: 24, cwd: "/tmp" });
    const id2 = mgr.createTerminal({ cols: 80, rows: 24, cwd: "/tmp" });

    const ids = mgr.list();
    expect(ids).toContain(id1);
    expect(ids).toContain(id2);
    expect(ids).toHaveLength(2);

    mgr.destroyAll();
  });

  test("kill terminates the terminal", async () => {
    const mgr = new TerminalManager();
    const id = mgr.createTerminal({ cols: 80, rows: 24, cwd: "/tmp" });

    expect(mgr.isAlive(id)).toBe(true);
    const pid = mgr.info(id)!.pid;
    expect(processIsThere(pid)).toBe(true);
    mgr.kill(id, "SIGKILL");

    // The flag says ended, and the PROCESS is gone: asked by its pid.
    expect(mgr.isAlive(id)).toBe(false);
    expect(await untilProcessIsGone(pid)).toBe(true);

    mgr.destroy(id);
  });

  test("resize updates the screen buffer dimensions", () => {
    const mgr = new TerminalManager();
    const id = mgr.createTerminal({ cols: 80, rows: 24, cwd: "/tmp" });

    mgr.resize(id, 120, 40);

    const term = mgr.get(id);
    expect(term?.screen.cols).toBe(120);
    expect(term?.screen.rows).toBe(40);

    mgr.destroy(id);
  });
});

describe("shell-ops (T-Lisp primitives)", () => {
  function setupShellOps() {
    const mgr = new TerminalManager();
    const ops = createShellOps(mgr);
    return { mgr, ops };
  }

  test("shell creates a terminal and returns its ID", () => {
    const { ops, mgr } = setupShellOps();
    const result = ops.get("shell")!([]);
    expect(result._tag).toBe("Right");
    expect((result as any).right.value).toMatch(/^term-[a-f0-9]{8}$/);
    mgr.destroyAll();
  });

  test("shell-send writes to the terminal", async () => {
    const { ops, mgr } = setupShellOps();
    const shellResult = ops.get("shell")!([]);
    const termId = (shellResult as any).right.value;

    const sendResult = ops.get("shell-send")!([
      { type: "string", value: termId },
      { type: "string", value: "echo SHELL_OPS_OK\n" },
    ]);
    expect(sendResult._tag).toBe("Right");

    // Verify output flows
    const ok = await new Promise<boolean>((resolve) => {
      let attempts = 0;
      const check = () => {
        const lines = mgr.getVisibleLines(termId);
        if (lines.some((l) => l.includes("SHELL_OPS_OK")) || ++attempts > 20) {
          resolve(lines.some((l) => l.includes("SHELL_OPS_OK")));
        } else {
          setTimeout(check, 200);
        }
      };
      check();
    });
    expect(ok).toBe(true);

    mgr.destroyAll();
  });

  test("shell-alive-p returns true for running terminal", () => {
    const { ops, mgr } = setupShellOps();
    const shellResult = ops.get("shell")!([]);
    const termId = (shellResult as any).right.value;

    const aliveResult = ops.get("shell-alive-p")!([{ type: "string", value: termId }]);
    expect(aliveResult._tag).toBe("Right");
    expect((aliveResult as any).right.value).toBe(true);

    mgr.destroyAll();
  });

  test("shell-mark-active tells the editor that the active terminal changed: once a call, and nothing else", () => {
    let changed = 0;
    const mgr = new TerminalManager();
    const ops = createShellOps(mgr, () => { changed++; });
    expect(changed).toBe(0);
    expect(ops.get("shell-mark-active")!([])._tag).toBe("Right");
    expect(changed).toBe(1);
    expect(ops.get("shell-mark-active")!([])._tag).toBe("Right");
    expect(changed).toBe(2);
    // Without the editor's hook the primitive is still no error.
    expect(createShellOps(mgr).get("shell-mark-active")!([])._tag).toBe("Right");
  });

  test("shell-kill ends the process and keeps the terminal in the list; shell-forget ends it and removes it", async () => {
    const mgr = new TerminalManager();
    const { ops } = { ops: createShellOps(mgr) };
    const id = ops.get("shell")!([]) as { right: { value: string } };
    const killed = id.right.value;
    const other = (ops.get("shell")!([]) as { right: { value: string } }).right.value;
    const pidOfKilled = mgr.info(killed)!.pid;
    const pidOfOther = mgr.info(other)!.pid;
    expect(processIsThere(pidOfKilled)).toBe(true);
    expect(ops.get("shell-kill")!([{ type: "string", value: killed }])._tag).toBe("Right");
    expect(mgr.isAlive(killed)).toBe(false);
    // The process is gone (asked by its pid), and the terminal stays in the list.
    expect(await untilProcessIsGone(pidOfKilled)).toBe(true);
    expect(mgr.list()).toEqual([killed, other]);
    expect(processIsThere(pidOfOther)).toBe(true);
    expect(ops.get("shell-forget")!([{ type: "string", value: other }])._tag).toBe("Right");
    expect(mgr.isAlive(other)).toBe(false);
    expect(await untilProcessIsGone(pidOfOther)).toBe(true);
    expect(mgr.list()).toEqual([killed]);
    // A terminal that is not there is nothing to do, not an error.
    expect(ops.get("shell-forget")!([{ type: "string", value: "term-00000000" }])._tag).toBe("Right");
    expect(ops.get("shell-kill")!([{ type: "string", value: "term-00000000" }])._tag).toBe("Right");
    mgr.destroyAll();
  });

  test("a process that holds the signal a closing terminal sends is made to end all the same", async () => {
    const mgr = new TerminalManager();
    const id = mgr.createTerminal({
      command: "/bin/sh",
      args: ["-c", "trap '' HUP; printf HOLDING; while true; do sleep 1; done"],
      owner: "call",
    });
    expect(await mgr.wait(id, "HOLDING", 8000)).toMatchObject({ met: true });
    const pid = mgr.info(id)!.pid;
    expect(processIsThere(pid)).toBe(true);
    mgr.kill(id);
    expect(mgr.isAlive(id)).toBe(false);
    // The first signal is held: the process is made to end a moment later.
    expect(await untilProcessIsGone(pid)).toBe(true);
    mgr.destroyAll();
  });

  test("shell-wait refuses an empty pattern: an empty text is in the first row at once and would say nothing; no wait is left open", async () => {
    const mgr = new TerminalManager();
    const ops = createShellOps(mgr);
    const id = (ops.get("shell")!([]) as { right: { value: string } }).right.value;
    const empty = (pattern: string) => ops.get("shell-wait")!([
      { type: "string", value: id },
      { type: "string", value: pattern },
      { type: "number", value: 20000 },
    ]);
    // The screen has rows: an empty text would be found at row 0, column 0.
    await mgr.wait(id, "%", 8000).catch(() => undefined);
    const refused = empty("");
    expect(refused._tag).toBe("Left");
    expect((refused as { left: { message: string } }).left.message).toContain("not empty");
    // Nothing was waited for and nothing is left open.
    expect((mgr as unknown as { terminals: Map<string, { waits: Set<unknown> }> }).terminals.get(id)!.waits.size).toBe(0);
    // A pattern that is not empty is waited for, on the same terminal.
    const found = empty("%");
    expect(found._tag, "the prompt of the shell holds %").toBe("Right");
    mgr.destroyAll();
  });

  test("shell-list returns all terminal IDs", () => {
    const { ops, mgr } = setupShellOps();
    ops.get("shell")!([]);
    ops.get("shell")!([]);

    const listResult = ops.get("shell-list")!([]);
    expect(listResult._tag).toBe("Right");
    expect((listResult as any).right.value).toHaveLength(2);

    mgr.destroyAll();
  });
});

// SPEC-365 (#365, part A): the owner of a terminal is a fact the manager
// keeps, and the wait is done at the level of the manager. The rule of who
// may feed a terminal is terminal-owner.test.ts.
describe("SPEC-365 — the terminal manager: the owner and the wait", () => {
  // The process says READY when its terminal is set: nothing is written to it before.
  const ECHO = { command: "/bin/sh", args: ["-c", "stty -echo; echo READY; exec cat"] };

  test("a terminal keeps its command, its arguments, its folder and its owner", () => {
    const mgr = new TerminalManager();
    const id = mgr.createTerminal({ ...ECHO, cwd: "/tmp", cols: 100, rows: 30, owner: "call" });
    const info = mgr.info(id)!;
    expect(info).toMatchObject({
      id,
      command: "/bin/sh",
      args: ECHO.args,
      cwd: "/tmp",
      cols: 100,
      rows: 30,
      owner: "call",
      alive: true,
    });
    expect(info.pid).toBeGreaterThan(0);

    const framed = mgr.createTerminal({ ...ECHO, owner: { frame: "frame-7" } });
    expect(mgr.info(framed)!.owner).toEqual({ frame: "frame-7" });
    expect(mgr.info("term-00000000")).toBeUndefined();
    mgr.destroyAll();
  });

  test("createTerminal refuses a command that is not a non-empty string, and an argument that is not a string", () => {
    const mgr = new TerminalManager();
    expect(() => mgr.createTerminal({ command: "", owner: "call" })).toThrow(/command/);
    expect(() => mgr.createTerminal({ command: "/bin/cat", args: ["ok", 7 as unknown as string], owner: "call" })).toThrow(/argument/);
    // Nothing was started behind a refusal.
    expect(mgr.list()).toEqual([]);
  });

  test("createTerminal refuses a folder that is a file and a folder that is not there: no terminal starts", () => {
    const mgr = new TerminalManager();
    const dir = mkdtempSync(join(tmpdir(), "spec365-cwd-"));
    const file = join(dir, "a-file");
    writeFileSync(file, "");
    try {
      expect(() => mgr.createTerminal({ command: "/bin/cat", cwd: file, owner: "call" })).toThrow(/no such folder/);
      expect(() => mgr.createTerminal({ command: "/bin/cat", cwd: join(dir, "no-such-folder"), owner: "call" })).toThrow(/no such folder/);
      expect(() => mgr.createTerminal({ ...ECHO, cwd: file })).toThrow(/no such folder/);
      expect(mgr.list()).toEqual([]);
      // The same folder, as a folder, starts one.
      const id = mgr.createTerminal({ command: "/bin/sleep", args: ["60"], cwd: dir, owner: "call" });
      expect(mgr.list()).toEqual([id]);
      mgr.forget(id);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("the process runs the command it was given, with its arguments, in its folder: seen by what it prints, not by what the manager remembers", async () => {
    const mgr = new TerminalManager();
    const dir = mkdtempSync(join(tmpdir(), "spec365-where-"));
    const name = dir.slice(dir.lastIndexOf("/") + 1);
    try {
      // The name of the folder is unique to this run: only a process that runs
      // in it can print it. The arguments are printed back between colons.
      const id = mgr.createTerminal({
        command: "/bin/sh",
        args: ["-c", 'printf "ARG:%s:%s:" "$@"; basename "$(pwd)"', "sh", "ONE-ARG", "TWO-ARG"],
        cwd: dir,
        owner: "call",
      });
      const found = await mgr.wait(id, `ARG:ONE-ARG:TWO-ARG:${name}`, 8000);
      expect(found).toEqual({ met: true, row: 0, column: 0 });
      // Another folder and other arguments give another answer.
      const other = mkdtempSync(join(tmpdir(), "spec365-where-"));
      const otherName = other.slice(other.lastIndexOf("/") + 1);
      try {
        const second = mgr.createTerminal({
          command: "/bin/sh",
          args: ["-c", 'printf "ARG:%s:" "$@"; basename "$(pwd)"', "sh", "THREE-ARG"],
          cwd: other,
          owner: "call",
        });
        expect(await mgr.wait(second, `ARG:THREE-ARG:${otherName}`, 8000)).toEqual({ met: true, row: 0, column: 0 });
        // The process printed and ended: the pattern is not on the screen it left.
        expect(await mgr.wait(second, "ONE-ARG", 200)).toEqual({ met: false, reason: "exited" });
        mgr.forget(second);
      } finally {
        rmSync(other, { recursive: true, force: true });
      }
      mgr.forget(id);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("wait gives the first row that holds the pattern, at once or when the output comes", async () => {
    const mgr = new TerminalManager();
    const id = mgr.createTerminal({ ...ECHO, owner: "call" });
    expect(await mgr.wait(id, "READY", 8000)).toMatchObject({ met: true, row: 0, column: 0 });
    mgr.write(id, "hello world\n");
    const first = await mgr.wait(id, "lo wo", 5000);
    expect(first).toMatchObject({ met: true, row: 1, column: 3 });
    expect(mgr.getVisibleLines(id)[1]).toContain("hello world");

    mgr.write(id, "second line\n");
    const second = await mgr.wait(id, "second", 5000);
    expect(second).toMatchObject({ met: true, row: 2, column: 0 });
    mgr.destroyAll();
  });

  test("a wait that comes after the process ended finds the row the screen keeps, and says exited for a row that is not there", async () => {
    const mgr = new TerminalManager();
    const id = mgr.createTerminal({
      command: "/bin/sh",
      args: ["-c", "printf 'LAST-WORDS\\n'"],
      owner: "call",
    });
    const deadline = Date.now() + 8000;
    while (mgr.isAlive(id) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 25));
    expect(mgr.isAlive(id)).toBe(false);

    expect(await mgr.wait(id, "LAST-WORDS", 20000)).toEqual({ met: true, row: 0, column: 0 });
    expect(await mgr.wait(id, "ST-WO", 20000)).toEqual({ met: true, row: 0, column: 2 });
    const began = Date.now();
    expect(await mgr.wait(id, "never came", 20000)).toEqual({ met: false, reason: "exited" });
    expect(Date.now() - began).toBeLessThan(1000);

    // A finder of another kind reads the screen the same way: a regular expression.
    expect(await mgr.waitWith(id, (row) => row.search(/W[A-Z]*RDS/), 20000)).toEqual({ met: true, row: 0, column: 5 });
    expect(await mgr.waitWith(id, (row) => row.search(/^never/), 20000)).toEqual({ met: false, reason: "exited" });
    mgr.destroyAll();
  });

  test("a wait on a process still running ends with exited when the process ends", async () => {
    const mgr = new TerminalManager();
    const id = mgr.createTerminal({ ...ECHO, owner: "call" });
    expect(await mgr.wait(id, "READY", 8000)).toMatchObject({ met: true });
    const waiting = mgr.wait(id, "never", 20000);
    mgr.kill(id, "SIGKILL");
    expect(await waiting).toEqual({ met: false, reason: "exited" });
    mgr.destroyAll();
  });

  test("wait ends with the time, with the end of the process, and with a terminal that does not exist", async () => {
    const mgr = new TerminalManager();
    const id = mgr.createTerminal({ ...ECHO, owner: "call" });

    const started = Date.now();
    expect(await mgr.wait(id, "never", 300)).toEqual({ met: false, reason: "timeout" });
    expect(Date.now() - started).toBeGreaterThanOrEqual(250);

    const waiting = mgr.wait(id, "never", 20000);
    mgr.kill(id, "SIGKILL");
    expect(await waiting).toEqual({ met: false, reason: "exited" });

    expect(await mgr.wait("term-00000000", "x", 100)).toEqual({ met: false, reason: "exited" });
    mgr.destroyAll();
  });

  test("forget ends the terminal and removes it from the list", async () => {
    const mgr = new TerminalManager();
    const id = mgr.createTerminal({ ...ECHO, owner: "call" });
    const pid = mgr.info(id)!.pid;
    mgr.forget(id);
    expect(mgr.list()).toEqual([]);
    expect(mgr.info(id)).toBeUndefined();
    expect(await mgr.wait(id, "x", 100)).toEqual({ met: false, reason: "exited" });
    await new Promise((r) => setTimeout(r, 200));
    expect(() => process.kill(pid, 0)).toThrow();
  });
});

// SPEC-365, landing 1, rounds b1 and b2 (GRADE/365/p1/COACH-b1.md,
// COACH-b2.md): no signal follows a process that is gone, and no request
// reaches the door while a graceful end is under way.
//
// A process keeps its number until it is reaped, and the reaping is what Bun
// records; from then on the number may be another's. Every signal goes through
// one door (PTYHandle.kill), which asks that record at the moment of the
// signal. The manager asks nothing for a process that is gone.
//
// These tests put a process handle of their own in place of the real one: the
// whole path of a terminal is the manager's. The handle writes down EVERY
// signal the manager asks for (the attempts), before it looks at anything,
// and separately the ones it accepts (the sent): a refusal downstream must
// not hide a request upstream.
describe("SPEC-365 — no signal follows a process that is gone; one request while an end is under way", () => {
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  /** Longer than the grace after which a process is made to end. */
  const PAST_THE_GRACE = 1300;

  /** A handle that writes down every signal it is asked for, and whose exit the test decides. */
  function fakeProcess() {
    const attempts: string[] = [];
    const sent: string[] = [];
    let output: (data: string) => void = () => {};
    let recordedExit = false;
    let resolveExit!: (code: number) => void;
    const exited = new Promise<number>((resolve) => { resolveExit = resolve; });
    const handle = {
      pid: 99999999,
      write() {},
      resize() {},
      setRawMode() {},
      kill(signal?: string): void {
        const asked = signal ?? "SIGTERM";
        // Written down first, whatever happens next: this is what the manager asked for.
        attempts.push(asked);
        // The door of the real handle: a process whose exit is recorded is not signalled.
        if (recordedExit) return;
        sent.push(asked);
        // As a shell does when a terminal closes: it says goodbye as it goes.
        if (asked === "SIGHUP") output("BYE\r\n");
      },
      hasExited: (): boolean => recordedExit,
      exited,
      signalsSent: 0,
      onOutput(cb: (data: string) => void): void { output = cb; },
      onExit() {},
    };
    return {
      handle,
      attempts,
      sent,
      /** Bun records the exit of the process. */
      exit: (code = 0): void => {
        recordedExit = true;
        resolveExit(code);
      },
    };
  }
  type Fake = ReturnType<typeof fakeProcess>;
  const managerOf = (process: Fake): TerminalManager =>
    new TerminalManager(undefined, (() => process.handle) as unknown as typeof import("../../src/core/pty.ts").spawn);

  test("a request to end asks the process (SIGHUP); one that has not exited a second later is made to end (SIGKILL), and only once", async () => {
    const process = fakeProcess();
    const mgr = managerOf(process);
    const id = mgr.createTerminal({ owner: "call" });
    mgr.kill(id);
    expect(process.attempts).toEqual(["SIGHUP"]);
    expect(mgr.isAlive(id)).toBe(false);
    await sleep(PAST_THE_GRACE);
    expect(process.attempts).toEqual(["SIGHUP", "SIGKILL"]);
    expect(process.sent).toEqual(["SIGHUP", "SIGKILL"]);
    await sleep(PAST_THE_GRACE);
    // The making-to-end does not repeat.
    expect(process.attempts).toEqual(["SIGHUP", "SIGKILL"]);
    expect(mgr.list()).toEqual([id]);
  });

  test("while a graceful end is under way, during the grace, no request signals anything more, with or without a signal", async () => {
    const process = fakeProcess();
    const mgr = managerOf(process);
    const id = mgr.createTerminal({ owner: "call" });
    mgr.kill(id);
    mgr.kill(id);
    mgr.kill(id, "SIGKILL");
    mgr.kill(id, "SIGTERM");
    expect(process.attempts).toEqual(["SIGHUP"]);
    await sleep(PAST_THE_GRACE);
    expect(process.attempts).toEqual(["SIGHUP", "SIGKILL"]);
  });

  test("after the making-to-end has gone out and before the exit, no request signals anything more either", async () => {
    const process = fakeProcess();
    const mgr = managerOf(process);
    const id = mgr.createTerminal({ owner: "call" });
    mgr.kill(id);
    await sleep(PAST_THE_GRACE);
    expect(process.attempts).toEqual(["SIGHUP", "SIGKILL"]);
    // The process has been made to end, and Bun has not recorded its exit yet.
    expect(process.handle.hasExited()).toBe(false);
    mgr.kill(id);
    mgr.kill(id, "SIGKILL");
    expect(process.attempts).toEqual(["SIGHUP", "SIGKILL"]);
    await sleep(PAST_THE_GRACE);
    expect(process.attempts).toEqual(["SIGHUP", "SIGKILL"]);
  });

  test("the exit of the process during the grace cancels the making-to-end: nothing more is asked, by any way, and the terminal may stay, be forgotten or be destroyed", async () => {
    for (const way of ["kept", "forgotten", "destroyed"] as const) {
      const process = fakeProcess();
      const mgr = managerOf(process);
      const id = mgr.createTerminal({ owner: "call" });
      mgr.kill(id);
      expect(process.attempts).toEqual(["SIGHUP"]);
      await sleep(150);
      process.exit(0);
      if (way === "forgotten") mgr.forget(id);
      if (way === "destroyed") mgr.destroy(id);
      // Long past the time the making-to-end would have gone out.
      await sleep(PAST_THE_GRACE);
      expect(process.attempts, way).toEqual(["SIGHUP"]);
      // The terminal is still there when it was kept, and gone when it was not.
      expect(mgr.list(), way).toEqual(way === "kept" ? [id] : []);
      // And nothing is asked of a process that is gone after that, by any way.
      mgr.kill(id);
      mgr.kill(id, "SIGKILL");
      mgr.forget(id);
      mgr.destroy(id);
      expect(process.attempts, way).toEqual(["SIGHUP"]);
      expect(mgr.list(), way).toEqual([]);
    }
  });

  test("a process whose exit Bun has recorded is asked nothing: not by kill with or without a signal, not by forget, not by destroy, and no making-to-end starts", async () => {
    const process = fakeProcess();
    const mgr = managerOf(process);
    const first = mgr.createTerminal({ owner: "call" });
    const second = mgr.createTerminal({ owner: "call" });
    process.exit(0);
    await sleep(50);
    mgr.kill(first);
    mgr.kill(first, "SIGKILL");
    mgr.forget(first);
    mgr.destroy(second);
    mgr.destroyAll();
    expect(process.attempts).toEqual([]);
    // Past the grace: no making-to-end was started behind the refusals.
    await sleep(PAST_THE_GRACE);
    expect(process.attempts).toEqual([]);
    expect(mgr.list()).toEqual([]);
  });

  test("a terminal that leaves the list while an end is under way: the end still comes, once", async () => {
    for (const way of ["forgotten", "destroyed"] as const) {
      const process = fakeProcess();
      const mgr = managerOf(process);
      const id = mgr.createTerminal({ owner: "call" });
      mgr.kill(id);
      if (way === "forgotten") mgr.forget(id);
      else mgr.destroy(id);
      expect(process.attempts, way).toEqual(["SIGHUP"]);
      expect(mgr.list(), way).toEqual([]);
      await sleep(PAST_THE_GRACE);
      expect(process.attempts, way).toEqual(["SIGHUP", "SIGKILL"]);
    }
  });

  test("a request with a signal named is one request: that signal alone, nothing after it; it starts no graceful end, so a request without a signal after it starts one", async () => {
    const named = fakeProcess();
    const mgr = managerOf(named);
    const id = mgr.createTerminal({ owner: "call" });
    mgr.kill(id, "SIGTERM");
    await sleep(PAST_THE_GRACE);
    expect(named.attempts).toEqual(["SIGTERM"]);
    // No end is under way: a request without a signal starts one.
    mgr.kill(id);
    expect(named.attempts).toEqual(["SIGTERM", "SIGHUP"]);
    await sleep(PAST_THE_GRACE);
    expect(named.attempts).toEqual(["SIGTERM", "SIGHUP", "SIGKILL"]);
  });

  test("forget and destroy after a request with a signal named end the process the graceful way", async () => {
    const forgotten = fakeProcess();
    const mgrOfForgotten = managerOf(forgotten);
    mgrOfForgotten.kill(mgrOfForgotten.createTerminal({ owner: "call" }), "SIGUSR1");
    mgrOfForgotten.forget(mgrOfForgotten.list()[0]!);
    expect(forgotten.attempts).toEqual(["SIGUSR1", "SIGHUP"]);
    const destroyed = fakeProcess();
    const mgrOfDestroyed = managerOf(destroyed);
    mgrOfDestroyed.kill(mgrOfDestroyed.createTerminal({ owner: "call" }), "SIGUSR1");
    mgrOfDestroyed.destroy(mgrOfDestroyed.list()[0]!);
    expect(destroyed.attempts).toEqual(["SIGUSR1", "SIGHUP"]);
    await sleep(PAST_THE_GRACE);
    expect(forgotten.attempts).toEqual(["SIGUSR1", "SIGHUP", "SIGKILL"]);
    expect(destroyed.attempts).toEqual(["SIGUSR1", "SIGHUP", "SIGKILL"]);
  });

  test("a wait open on a terminal ends with exited at the request, and a row the process prints as it ends is found", async () => {
    const process = fakeProcess();
    const mgr = managerOf(process);
    const id = mgr.createTerminal({ owner: "call" });
    const never = mgr.wait(id, "NEVER", 20000);
    const bye = mgr.wait(id, "BYE", 20000);
    mgr.kill(id);
    // The process says goodbye as it goes: that row is found, and the other wait ends.
    expect(await never).toEqual({ met: false, reason: "exited" });
    expect(await bye).toMatchObject({ met: true, row: 0, column: 0 });
    process.exit(0);
  });
});

// The door itself, on a real process: src/core/pty.ts.
describe("SPEC-365 — the door of every signal, on a process Bun started", () => {
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  test("a process whose exit Bun recorded is not signalled: the count of the signals sent does not move", async () => {
    // The process may be gone before the first line can look at it: only what
    // holds after its exit is asserted here (that the record is empty while
    // the process runs is the test that follows).
    const ended = spawn({ command: "/bin/sh", args: ["-c", "exit 0"], cols: 40, rows: 5 });
    await ended.exited;
    expect(ended.hasExited()).toBe(true);
    ended.kill("SIGKILL");
    ended.kill();
    expect(ended.signalsSent).toBe(0);
  });

  test("a process that runs is signalled through the door, and counted; one that holds the first signal is made to end", async () => {
    const holding = spawn({ command: "/bin/sh", args: ["-c", "trap '' HUP; printf READY; sleep 30"], cols: 40, rows: 5 });
    await sleep(300);
    expect(holding.hasExited()).toBe(false);
    holding.kill("SIGHUP");
    expect(holding.signalsSent).toBe(1);
    await sleep(200);
    // It holds SIGHUP: Bun has no exit recorded, and it is still ours to signal.
    expect(holding.hasExited()).toBe(false);
    holding.kill("SIGKILL");
    expect(holding.signalsSent).toBe(2);
    await holding.exited;
    expect(holding.hasExited()).toBe(true);
    holding.kill("SIGKILL");
    expect(holding.signalsSent).toBe(2);
  });
});
