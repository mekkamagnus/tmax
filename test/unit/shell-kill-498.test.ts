/**
 * @file shell-kill-498.test.ts
 * @description #498 — `shell-kill` ends the program of its terminal (and what that program
 *   started), and an editor that stops ends its terminals. Every row starts a REAL `zsh` in a
 *   PTY of the editor and reads the process table by pid and start time: a process is "the same
 *   process" while its pid still has the start time read for it.
 *
 *   The doors, each with its rows:
 *   - C-1: `shell-kill` through `eval` of a server reached by its socket (the asynchronous
 *     evaluator, the door of `tmax -e`).
 *   - C-2: a program that ignores the polite signal is ended all the same.
 *   - C-3: the synchronous evaluator (`interpreter.execute`).
 *   - C-4: the `dispose()` of the fixture, which calls `Editor.stop()`.
 *   - C-5: a REAL daemon, a child process reached through a private socket.
 *   - C-7: an id that is not that of a terminal, or of a terminal that was ended; a terminal
 *     whose program left by itself.
 *   - C-10: the line in `*Messages*` when an end left something.
 *   The rows with the clock, the table and the signals given are `process-tree-498.test.ts` (C-6),
 *   with three of its rows on real processes for C-2.
 *
 *   Run (the private socket, temp folder and home typed in the command):
 *   TMAX_SOCKET=<private> TMPDIR=<private> HOME=<private> SHELL=/bin/zsh \
 *     bun scripts/run-bounded.ts -- bun test test/unit/shell-kill-498.test.ts
 *
 *   The rows make their own short folder for a socket under /tmp, the way `testSocketPath` does.
 *   Every process a row starts is written down with its start time; a row that leaves one alive
 *   is failed by the net of the file (`afterAll`), which ends it by pid and start time.
 *
 * @see docs/specs/SPEC-498-shell-kill-ends-its-program.md, src/core/process-tree.ts
 */

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { sweepTestSockets, testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { PROTOCOL_VERSION } from "../../src/server/rpc/types.ts";
import type { Editor } from "../../src/editor/editor.ts";
import { GRACE_MS, NOTHING_TO_END } from "../../src/core/process-tree.ts";

/** A process as it was read: a pid and the start time `ps` gives it. The two name ONE process. */
interface ProcRef {
  pid: number;
  started: string;
}

interface ProcRow extends ProcRef {
  ppid: number;
  pgid: number;
  command: string;
}

const REPO = join(import.meta.dir, "../..");
/** The bound a row gives to an end that is started, not awaited (C-3, C-4, and the exit of the daemon in C-5). */
const END_BOUND_MS = 5_000;

// ── The reads of the process table ──────────────────────────────────────────

const C_ENV = { ...process.env, LC_ALL: "C" };

/** `ps` answers the start time of ONE pid (`ps -o pid=,lstart= -p <pid>`); undefined when no process has it or `ps` did not answer. */
const look = (pid: number): string | undefined => {
  const out = spawnSync("ps", ["-o", "pid=,lstart=", "-p", String(pid)], { encoding: "utf8", env: C_ENV });
  const m = (out.stdout ?? "").match(/^\s*\d+\s+([A-Za-z]+\s+[A-Za-z]+\s+\d+\s+\d\d:\d\d:\d\d\s+\d{4})/);
  return m ? m[1]!.replace(/\s+/g, " ") : undefined;
};

/** The whole table of processes (pid, parent, start time, command). */
const table = (): ProcRow[] => {
  const out = spawnSync("ps", ["-axo", "pid=,ppid=,pgid=,lstart=,command="], { encoding: "utf8", env: C_ENV });
  const rows: ProcRow[] = [];
  for (const line of (out.stdout ?? "").split("\n")) {
    const m = line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+([A-Za-z]+\s+[A-Za-z]+\s+\d+\s+\d\d:\d\d:\d\d\s+\d{4})\s+(.*)$/);
    if (m) rows.push({ pid: Number(m[1]), ppid: Number(m[2]), pgid: Number(m[3]), started: m[4]!.replace(/\s+/g, " "), command: m[5]! });
  }
  return rows;
};

/** Every descendant of `pid` in one read of the table. */
const familyOf = (pid: number): ProcRow[] => {
  const rows = table();
  const known = new Set<number>([pid]);
  for (let grew = true; grew;) {
    grew = false;
    for (const row of rows) {
      if (known.has(row.ppid) && !known.has(row.pid)) { known.add(row.pid); grew = true; }
    }
  }
  return rows.filter((row) => known.has(row.pid) && row.pid !== pid);
};

/** The tree of a process at this moment: the process and every descendant, each with its start time. */
const snapshot = (pid: number): ProcRef[] => {
  const root = look(pid);
  if (root === undefined) throw new Error(`pid ${pid} is not in the process table`);
  return [{ pid, started: root }, ...familyOf(pid).map((r) => ({ pid: r.pid, started: r.started }))];
};

/** Is `ref` still the same process (the pid is there and its start time is the one read)? */
const isSame = (ref: ProcRef): boolean => ref.started !== undefined && look(ref.pid) === ref.started;

/**
 * Every process in the process GROUP whose leader is a process this file started: what a job of
 * a shell in a PTY began, found so after its parent is gone (an interactive shell gives each
 * job a group of its own, named by the pid of the leader). The group is named by a number this
 * file owns, never by a word of a command line: another process can hold those words (a headless
 * grader carries a whole prompt in its command line).
 */
const groupOf = (leader: ProcRef): ProcRow[] => table().filter((row) => row.pgid === leader.pid);

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Poll until PREDICATE holds; throws past the deadline. */
const waitFor = async (predicate: () => boolean, what: string, deadlineMs: number): Promise<void> => {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > deadlineMs) throw new Error(`timed out waiting for ${what}`);
    await sleep(20);
  }
};

// ── The net: every process a row started is ended by pid and start time ────

/** Every process the rows started, with its start time: the net ends those a row left alive. */
const owned: ProcRef[] = [];
const own = (refs: ProcRef[]): ProcRef[] => {
  // A process is owned by its pid AND its start time: a ref without one names no process.
  for (const ref of refs) if (ref.started === undefined) throw new Error(`pid ${ref.pid} has no start time: it is not a process this file owns`);
  owned.push(...refs);
  return refs;
};
/** The ref of a process that must be there: its pid and the start time read now. */
const refOf = (pid: number): ProcRef => {
  const started = look(pid);
  if (started === undefined) throw new Error(`pid ${pid} is not in the process table`);
  return { pid, started };
};
/** What the net had to end: a row left it alive. The file fails on any. */
const endedByTheNet: string[] = [];

// ── The shell the rows start ────────────────────────────────────────────────

const ZSH = ["/bin/zsh", "/usr/bin/zsh", "/opt/homebrew/bin/zsh", "/usr/local/bin/zsh"].find((p) => existsSync(p))
  ?? (spawnSync("which", ["zsh"]).stdout?.toString().trim() || undefined);

let savedEnv: Record<string, string | undefined> = {};
let privateHome: string | undefined;

/** A folder removed at the end: the operand is checked first (absolute, INSIDE `parent`, named by `prefix`). */
const removeFolder = (path: string | undefined, parent: string, prefix: string): void => {
  if (path === undefined) return;
  const inside = `${parent.replace(/\/+$/, "")}/${prefix}`;
  if (!path.startsWith(inside) || path.slice(inside.length).includes("/") || !path.startsWith("/")) {
    throw new Error(`refused to remove ${path}`);
  }
  rmSync(path, { recursive: true, force: true });
};
/** What the asynchronous evaluator gives for a form that gives `nil`: an `Either` whose right value is the nil. */
const asyncNil = async (editor: Editor, form: string): Promise<unknown> => (await editor.executeCommandAsync(form) as any)?.right?.type;

/** The manager of the terminals of an editor (the shell-ops factory caches it on the context). */
const managerOf = (editor: Editor): any => (editor as any).apiContext.terminalManager;
/** The pid of the process of a terminal. */
const pidOf = (editor: Editor, id: string): number => managerOf(editor).get(id).pty.pid as number;

/**
 * Start a shell in the editor through `(shell)`, make it start a job, and give its tree: the
 * shell and the job, each with its start time.
 */
const shellWithJob = async (editor: Editor, job: string, marker: string): Promise<{ id: string; tree: ProcRef[] }> => {
  const id = executeTlisp(editor, "(shell)").value as string;
  const pid = pidOf(editor, id);
  own([refOf(pid)]);
  await sleep(400);
  executeTlisp(editor, `(shell-send "${id}" "${job}\\r")`);
  await waitFor(() => familyOf(pid).some((r) => r.command.startsWith(marker)), `the job "${marker}" under the shell ${pid}`, 10_000);
  return { id, tree: own(snapshot(pid)) };
};

/** Every process of `refs` that is still the same process, named. */
const stillThere = (refs: ProcRef[]): string[] => refs.filter(isSame).map((r) => `pid ${r.pid} (started ${r.started})`);

/**
 * End what a row left, by pid and start time, BEFORE the row says so: the names are what the
 * row asserts on. The rows are those of a tree or of a group this file owns.
 */
const endAndName = (rows: ProcRow[]): string[] => {
  const names: string[] = [];
  for (const row of rows) {
    if (row.started === undefined) throw new Error(`pid ${row.pid} has no start time: it is not a process this file can end`);
    names.push(`pid ${row.pid} (${row.command})`);
    own([{ pid: row.pid, started: row.started }]);
    if (look(row.pid) === row.started) { try { process.kill(row.pid, "SIGKILL"); } catch { /* gone */ } }
  }
  return names;
};

/**
 * Run `work` with every signal counted that goes out through `process.kill` or through the pty
 * of a terminal of the editor (the signal 0 of a look is not a signal).
 */
const countingSignals = async (editor: Editor, work: () => Promise<void>): Promise<string[]> => {
  const sent: string[] = [];
  const realKill = process.kill.bind(process);
  (process as any).kill = (pid: number, signal?: string | number) => { if (signal !== 0) sent.push(`${pid}:${String(signal)}`); return realKill(pid, signal); };
  const manager = managerOf(editor);
  const originals = manager.list().map((id: string) => {
    const term = manager.get(id);
    const original = term.pty.kill.bind(term.pty);
    term.pty.kill = (signal?: string) => { sent.push(`pty:${String(signal)}`); return original(signal); };
    return [term.pty, original] as const;
  });
  try { await work(); } finally {
    (process as any).kill = realKill;
    for (const [pty, original] of originals) pty.kill = original;
  }
  return sent;
};

/** One request to a server by its socket, on a connection of its own (the way `tmax -e` asks). */
const rpc = (socketPath: string, method: string, params: Record<string, unknown> = {}): Promise<unknown> => {
  return new Promise((resolve, reject) => {
    const socket = connect(socketPath);
    let text = "";
    const timer = setTimeout(() => { socket.destroy(); reject(new Error(`no answer to ${method} in 30 s`)); }, 30_000);
    socket.on("connect", () => { socket.write(`${JSON.stringify({ jsonrpc: "2.0", id: 1, method, params, protocolVersion: PROTOCOL_VERSION })}\n`); });
    socket.on("data", (chunk: Buffer) => {
      text += chunk.toString();
      const end = text.indexOf("\n");
      if (end < 0) return;
      clearTimeout(timer);
      socket.end();
      try {
        const message = JSON.parse(text.slice(0, end));
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
      } catch (error) { reject(error); }
    });
    socket.on("error", (error) => { clearTimeout(timer); reject(error); });
  });
};

/** Put back one variable of the environment as it was before the file. */
const restoreEnv = (name: "HOME" | "SHELL" | "TMAX_WORKSPACE_AUTOSAVE_MS"): void => {
  if (savedEnv[name] === undefined) delete process.env[name];
  else process.env[name] = savedEnv[name];
};

beforeAll(() => {
  savedEnv = { HOME: process.env.HOME, SHELL: process.env.SHELL, TMAX_WORKSPACE_AUTOSAVE_MS: process.env.TMAX_WORKSPACE_AUTOSAVE_MS };
  privateHome = mkdtempSync(join(tmpdir(), "sk498-home-"));
});

afterAll(() => {
  // The net. A process of a row still alive here was left by that row: it is ended (by pid and
  // start time, so a reused pid is never hit) and named.
  for (const ref of owned) {
    if (!isSame(ref)) continue;
    try { process.kill(ref.pid, "SIGKILL"); } catch { /* gone between the look and the signal */ }
    endedByTheNet.push(`pid ${ref.pid} (started ${ref.started})`);
  }
  // And what a JOB of a row began and left: the processes in the group named by the pid of a
  // leader a row started (an interactive shell gives each job a group of its own). A number this
  // file owns; never a word of a command line.
  const rows = table();
  const inGroups = owned.flatMap((leader) => rows.filter((row) => row.pgid === leader.pid && row.pid !== leader.pid));
  for (const row of inGroups) {
    if (!isSame(row)) continue;
    try { process.kill(row.pid, "SIGKILL"); } catch { /* gone between the look and the signal */ }
    endedByTheNet.push(`pid ${row.pid} (started ${row.started}, in the group of a job of a row)`);
  }
  restoreEnv("HOME");
  restoreEnv("SHELL");
  restoreEnv("TMAX_WORKSPACE_AUTOSAVE_MS");
  removeFolder(privateHome, tmpdir(), "sk498-home-");
  sweepTestSockets();
  expect(endedByTheNet).toEqual([]);
});

beforeEach(() => {
  sweepTestSockets();
  process.env.SHELL = ZSH;
  process.env.HOME = privateHome;
  process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
});

describe.skipIf(ZSH === undefined)("#498 shell-kill ends the program of its terminal", () => {
  let server: TmaxServer | undefined;
  let socketPath: string | undefined;

  afterEach(async () => {
    try { await server?.shutdown(); } catch { /* already down */ }
    server = undefined;
    socketPath = undefined;
  });

  /** An editor of the fixture behind a server of the test, on a socket of its own under /tmp. */
  const served = async (): Promise<{ fixture: EditorFixture; socketPath: string }> => {
    const fixture = await createEditorFixture();
    socketPath = testSocketPath("sk498");
    server = new TmaxServer(socketPath, true, fixture.editor, undefined, true);
    await server.startEditor();
    await server.startSocket(true);
    return { fixture, socketPath };
  };

  test("C-1: through eval, after (shell-kill id) the call gave nil, shell-alive-p gives nil, and the shell and its job are gone", async () => {
    const { fixture, socketPath: sock } = await served();
    try {
      const { id, tree } = await shellWithJob(fixture.editor, "sleep 301 &", "sleep 301");
      expect(tree.map((r) => r.pid)).toHaveLength(2);
      expect(await rpc(sock, "eval", { code: `(shell-alive-p "${id}")` })).toBe(true);

      expect(await rpc(sock, "eval", { code: `(shell-kill "${id}")` })).toBe(null);
      expect(await rpc(sock, "eval", { code: `(shell-alive-p "${id}")` })).toBe(false);
      // At once, with no wait: the call returned after the end.
      expect(stillThere(tree)).toEqual([]);
    } finally {
      fixture.dispose();
    }
  }, 30_000);

  test("C-2: a job whose loop handles the polite signals begins its sleep again when the sleep ends; after (shell-kill id) no process of it is left in the table", async () => {
    const { fixture } = await served();
    try {
      // Measured (M-17 of the record): an `sh` loop that HANDLES the signals (a trap with a
      // command) has a `sleep` that does not inherit the handler: it ends on SIGHUP and the loop
      // begins another. The loop itself lives through the polite signal, and the shell leaves on
      // it: the loop then has pid 1 as its parent (round 1, F-1).
      const LOOP = "while :; do sleep 302";
      const { id, tree } = await shellWithJob(fixture.editor, "sh -c 'trap : HUP TERM INT; while :; do sleep 302; done' &", "sleep 302");
      const root = pidOf(fixture.editor, id);
      expect(tree).toHaveLength(3);
      // The intervention is asserted: the loop takes the polite signal and lives, and so does its sleep.
      const loop = familyOf(root).find((r) => r.command.includes(LOOP))!;
      const firstSleep = familyOf(root).find((r) => r.command.startsWith("sleep 302"))!;
      process.kill(loop.pid, "SIGHUP");
      await sleep(300);
      expect(look(loop.pid)).toBe(loop.started);
      expect(look(firstSleep.pid)).toBe(firstSleep.started);

      await fixture.editor.executeCommandAsync(`(shell-kill "${id}")`);
      expect(executeTlisp(fixture.editor, `(shell-alive-p "${id}")`).value).toBe(false);
      expect(stillThere(tree)).toEqual([]);
      // The sleep the loop began again has another pid: it is found in the GROUP of the job
      // (named by the pid of its leader), and no process of the job or of the shell may be left.
      const shellRef = tree.find((ref) => ref.pid === root)!;
      const loopRef = tree.find((ref) => ref.pid === loop.pid)!;
      expect(endAndName([...groupOf(loopRef), ...groupOf(shellRef)])).toEqual([]);
    } finally {
      fixture.dispose();
    }
  }, 30_000);

  test("C-3: on the synchronous evaluator the call gives nil in under 500 ms (it awaits nothing) and the tree is gone within the bound", async () => {
    const fixture = await createEditorFixture();
    try {
      const { id, tree } = await shellWithJob(fixture.editor, "sleep 303 &", "sleep 303");
      const before = performance.now();
      const result = fixture.editor.getInterpreter().execute(`(shell-kill "${id}")`);
      const took = performance.now() - before;
      expect(result._tag).toBe("Right");
      expect((result as any).right.type).toBe("nil");
      expect(took).toBeLessThan(500);
      expect(executeTlisp(fixture.editor, `(shell-alive-p "${id}")`).value).toBe(false);
      await waitFor(() => stillThere(tree).length === 0, `the tree of ${tree[0]!.pid} to be gone`, END_BOUND_MS);
      expect(stillThere(tree)).toEqual([]);
    } finally {
      fixture.dispose();
    }
  }, 30_000);

  test("C-4: after the dispose() of the fixture the shell and its job are gone within the bound", async () => {
    const fixture = await createEditorFixture();
    let disposed = false;
    try {
      const { tree } = await shellWithJob(fixture.editor, "sleep 304 &", "sleep 304");
      expect(stillThere(tree)).toHaveLength(2);
      fixture.dispose();
      disposed = true;
      await waitFor(() => stillThere(tree).length === 0, `the tree of ${tree[0]!.pid} to be gone`, END_BOUND_MS);
      expect(stillThere(tree)).toEqual([]);
    } finally {
      if (!disposed) fixture.dispose();
    }
  }, 30_000);

  test("C-7: shell-kill for an id that is not that of a terminal gives nil on both evaluators, asks the manager for that id, and sends no signal", async () => {
    const fixture = await createEditorFixture();
    const manager = managerOf(fixture.editor);
    const asked: string[] = [];
    const realKill = manager.kill.bind(manager);
    manager.kill = (id: string) => { asked.push(id); return realKill(id); };
    try {
      const sync = fixture.editor.getInterpreter().execute('(shell-kill "term-no-such")');
      expect(sync._tag).toBe("Right");
      expect((sync as any).right.type).toBe("nil");
      expect(await asyncNil(fixture.editor, '(shell-kill "term-no-such")')).toBe("nil");
      expect(asked).toEqual(["term-no-such", "term-no-such"]);
      expect(await countingSignals(fixture.editor, async () => {
        expect(await asyncNil(fixture.editor, '(shell-kill "term-no-such")')).toBe("nil");
        expect((fixture.editor.getInterpreter().execute('(shell-kill "term-no-such")') as any).right.type).toBe("nil");
      })).toEqual([]);
    } finally {
      manager.kill = realKill;
      fixture.dispose();
    }
  }, 30_000);

  test("C-7: a second shell-kill, on a terminal whose end was awaited, sends no signal", async () => {
    const fixture = await createEditorFixture();
    try {
      const { id, tree } = await shellWithJob(fixture.editor, "sleep 305 &", "sleep 305");
      await fixture.editor.executeCommandAsync(`(shell-kill "${id}")`);
      expect(stillThere(tree)).toEqual([]);

      const sent = await countingSignals(fixture.editor, async () => {
        const sync = fixture.editor.getInterpreter().execute(`(shell-kill "${id}")`);
        expect((sync as any).right.type).toBe("nil");
        expect(await asyncNil(fixture.editor, `(shell-kill "${id}")`)).toBe("nil");
      });
      expect(sent).toEqual([]);
    } finally {
      fixture.dispose();
    }
  }, 30_000);

  test("C-7: a terminal whose program left by itself, with a job behind it: shell-kill gives nil on both evaluators, sends no signal, and the job is still the same process", async () => {
    const fixture = await createEditorFixture();
    try {
      // The shell is killed from inside (M-18 of the record measures `exit` too: with a job
      // running the shell asks first). A shell killed so cannot hang up its jobs.
      const { id, tree } = await shellWithJob(fixture.editor, "sleep 319 &", "sleep 319");
      const root = pidOf(fixture.editor, id);
      executeTlisp(fixture.editor, `(shell-send "${id}" "kill -9 $$\\r")`);
      await waitFor(() => look(root) === undefined, `the shell ${root} to be gone`, 10_000);
      const job = tree.find((ref) => ref.pid !== root)!;
      expect(look(job.pid)).toBe(job.started);

      const sent = await countingSignals(fixture.editor, async () => {
        const sync = fixture.editor.getInterpreter().execute(`(shell-kill "${id}")`);
        expect((sync as any).right.type).toBe("nil");
        expect(await asyncNil(fixture.editor, `(shell-kill "${id}")`)).toBe("nil");
      });
      expect(sent).toEqual([]);
      // The job is what the call does not end: it is still there, and the row ends it by its pid.
      expect(stillThere([job])).toHaveLength(1);
      endAndName([table().find((row) => row.pid === job.pid)!]);
    } finally {
      fixture.dispose();
    }
  }, 30_000);

  test("C-10: when the end of a terminal left something, one line that says it is in *Messages*; after an end that left nothing, none", async () => {
    const fixture = await createEditorFixture();
    const manager = managerOf(fixture.editor);
    const realKill = manager.kill.bind(manager);
    /** What *Messages* holds, as entries: one by stamp of the log (a long line is wrapped in the buffer, so the text is read whole and cut at each stamp). */
    const entries = (): string[] =>
      String(executeTlisp(fixture.editor, '(progn (buffer-switch "*Messages*") (buffer-text))').value)
        .replace(/\n/g, " ")
        .split(/(?=\[\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\] )/);
    /** The entries of *Messages* that name shell-kill. */
    const lines = (): string[] => entries().filter((entry) => entry.includes("shell-kill"));
    try {
      manager.kill = () => Promise.resolve({ family: 2, familyUnknown: false, rootLeft: true, left: [{ pid: 4242, started: "start" }], unverified: 1 });
      expect(await asyncNil(fixture.editor, '(shell-kill "term-left-one")')).toBe("nil");
      expect(lines()).toHaveLength(1);
      expect(lines()[0]).toContain("term-left-one");
      expect(lines()[0]).toContain("its program is still running");
      expect(lines()[0]).toContain("1 process(es) it started are still running");
      expect(lines()[0]).toContain("pid 4242");
      // Said of what is so at the end, of the members only (the shell is said by its own clause).
      expect(lines()[0]).toContain("1 of them are still there and could not be looked at");
      expect(lines()[0]).toContain("(pid 4242)");

      manager.kill = () => Promise.resolve({ family: 0, familyUnknown: true, rootLeft: false, left: [], unverified: 0 });
      expect(await asyncNil(fixture.editor, '(shell-kill "term-left-unknown")')).toBe("nil");
      expect(lines()).toHaveLength(2);
      expect(lines()[1]).toContain("a read of the table of processes could not be made");

      // The synchronous half starts the end: its line comes when the end has answered.
      manager.kill = () => Promise.resolve({ family: 0, familyUnknown: true, rootLeft: true, left: [], unverified: 1, rootUnnamed: true });
      expect((fixture.editor.getInterpreter().execute('(shell-kill "term-unnamed")') as any).right.type).toBe("nil");
      await waitFor(() => lines().length === 3, "the line of the synchronous call", 2_000);
      expect(lines()[2]).toContain("could not be named");

      manager.kill = () => Promise.resolve(NOTHING_TO_END);
      expect(await asyncNil(fixture.editor, '(shell-kill "term-left-none")')).toBe("nil");
      expect(lines()).toHaveLength(3);
    } finally {
      manager.kill = realKill;
      fixture.dispose();
    }
  }, 30_000);
});

describe.skipIf(ZSH === undefined)("#498 a real daemon, a child process reached through a private socket", () => {
  test("C-5: shell-kill through eval leaves no process of the tree, read at once after the answer (a job that lives through SIGHUP too); the shutdown of the daemon leaves none either", async () => {
    const socketPath = testSocketPath("sk498-daemon");
    const proc = Bun.spawn([process.execPath, "src/server/server.ts"], {
      cwd: REPO,
      env: {
        PATH: process.env.PATH ?? "/usr/bin:/bin",
        HOME: privateHome!,
        TMPDIR: process.env.TMPDIR!,
        TMAX_SOCKET: socketPath,
        SHELL: ZSH!,
        TMAX_WORKSPACE_AUTOSAVE_MS: "2147483647",
      },
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    });
    const exited = proc.exited.then((code) => code);
    try {
      // The daemon answers a ping on its socket, or the row reads why it did not.
      const deadline = Date.now() + 60_000;
      for (;;) {
        const answered = await rpc(socketPath, "ping").then(() => true, () => false);
        if (answered) break;
        if (proc.exitCode !== null) throw new Error(`the daemon exited with ${proc.exitCode} before it answered: ${await new Response(proc.stderr).text()}`);
        if (Date.now() > deadline) throw new Error("the daemon did not answer a ping in 60 s");
        await sleep(100);
      }

      /** A shell of the daemon: the one child the daemon gained, with the job it started. */
      const daemonShell = async (job: string, marker: string, nth: number): Promise<{ id: string; tree: ProcRef[] }> => {
        const before = new Set(table().filter((r) => r.ppid === proc.pid).map((r) => r.pid));
        const id = (await rpc(socketPath, "eval", { code: "(shell)" })) as string;
        await waitFor(() => table().filter((r) => r.ppid === proc.pid && !before.has(r.pid)).length === 1, `shell ${nth} to be the one new child of the daemon`, 10_000);
        const row = table().find((r) => r.ppid === proc.pid && !before.has(r.pid))!;
        expect(row.command).toBe(ZSH!);
        own([{ pid: row.pid, started: row.started }]);
        await sleep(400);
        await rpc(socketPath, "eval", { code: `(shell-send "${id}" "${job}\\r")` });
        await waitFor(() => familyOf(row.pid).some((r) => r.command.startsWith(marker)), `the job "${marker}" under the shell ${row.pid}`, 10_000);
        return { id, tree: own(snapshot(row.pid)) };
      };

      const first = await daemonShell("sleep 306 &", "sleep 306", 1);
      expect(first.tree).toHaveLength(2);
      expect(await rpc(socketPath, "eval", { code: `(shell-kill "${first.id}")` })).toBe(null);
      expect(await rpc(socketPath, "eval", { code: `(shell-alive-p "${first.id}")` })).toBe(false);
      expect(stillThere(first.tree)).toEqual([]);

      // A job that lives through SIGHUP (M-17 of the record: a zsh subshell whose loop ignores
      // the signals, and its sleep with it): the door of `eval` waits for the grace and SIGKILL,
      // and the tree is read at once after the answer, with no wait.
      const stubborn = await daemonShell("(trap '' HUP TERM INT; while :; do sleep 323; done) &", "sleep 323", 2);
      expect(stubborn.tree).toHaveLength(3);
      // The intervention is asserted: the loop takes SIGHUP sent to it alone and lives.
      const stubbornShell = stubborn.tree[0]!;
      const stubbornLoop = table().find((row) => row.ppid === stubbornShell.pid && !row.command.startsWith("sleep 323"))!;
      own([{ pid: stubbornLoop.pid, started: stubbornLoop.started }]);
      process.kill(stubbornLoop.pid, "SIGHUP");
      await sleep(300);
      expect(look(stubbornLoop.pid)).toBe(stubbornLoop.started);
      const stubbornTree = own(snapshot(stubbornShell.pid));
      // The door waits for the grace: the call took at least that long.
      const beforeTheCall = performance.now();
      expect(await rpc(socketPath, "eval", { code: `(shell-kill "${stubborn.id}")` })).toBe(null);
      expect(performance.now() - beforeTheCall).toBeGreaterThanOrEqual(GRACE_MS);
      expect(await rpc(socketPath, "eval", { code: `(shell-alive-p "${stubborn.id}")` })).toBe(false);
      expect(stillThere(stubbornTree)).toEqual([]);

      const second = await daemonShell("sleep 307 &", "sleep 307", 3);
      expect(second.tree).toHaveLength(2);
      await rpc(socketPath, "shutdown").catch(() => undefined);
      const code = await Promise.race([exited, sleep(30_000).then(() => "still running")]);
      expect(code as unknown).toBe(0);
      await waitFor(() => stillThere(second.tree).length === 0, `the tree of ${second.tree[0]!.pid} to be gone`, END_BOUND_MS);
      expect(stillThere([...first.tree, ...second.tree])).toEqual([]);
    } finally {
      if (proc.exitCode === null) proc.kill();
    }
  }, 120_000);
});
