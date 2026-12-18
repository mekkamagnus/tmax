/**
 * @file harness-home-506.test.ts
 * @description #506 — the daemon of the harness runs under a private HOME and TMPDIR, and a
 *   launch keeps what it made only when it succeeds (round 1). A REAL daemon and a REAL client
 *   for the two rows that need them; child doubles for the lifecycle. Everything is private:
 *   a socket and folders the rows make under the temp folder of the run; the home of the account
 *   is a STAND-IN (a private folder with an init file that leaves a mark, a saved workspace, a
 *   log and a marker). The real home of the account is never named, not even as a string.
 *
 *   The daemon cannot be asked for its environment (no `getenv` in the editor's Lisp): it is
 *   asked what it SEES. `~` of a path is its HOME (file-ops expands it): a marker file written
 *   under a home is found through `~` only by a daemon whose HOME that is.
 *
 *   The red run (on the tree before the piece): the daemon of the harness took the HOME of the
 *   harness process — the marker of the stand-in was found through `~`, the init file of the
 *   stand-in ran, and the log of the stand-in grew. The red run of round 1 (on the tree before
 *   its fix): `GRADE/guard2/506/files/red-1/`.
 */
import { EventEmitter } from "node:events";
import { createServer } from "node:net";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import type { ChildProcessWithoutNullStreams } from "node:child_process";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { Either, TaskEither } from "../../src/utils/task-either.ts";
import { finishRun } from "../../tmax-use/test/runner.ts";
import { TmaxInstance, type InstanceOptions } from "../../tmax-use/src/instance.ts";
import type { TmaxClient } from "../../tmax-use/src/client.ts";
import type { TmaxUseError } from "../../tmax-use/src/errors.ts";
import { TmaxUseError as ErrorOf } from "../../tmax-use/src/errors.ts";

/** Everything private, under the temp folder of the run. */
let root: string;
/** The STAND-IN for the home of the account. */
let account: string;
/** The marker: one file under a home; a daemon finds it through `~` only when that is ITS home. */
const MARKER = "sweep-506-marker.txt";
/** The function the init file of the stand-in defines: it is there only if that file ran. */
const FROM_INIT = "sweep-506-from-init";

/** Every entry under a folder — the folders too — with its size, the hash of its bytes and its
 *  time of change: a change of CONTENT at the same size is seen, and a folder that appears. */
const tree = (dir: string): string[] => {
  const out: string[] = [];
  const walk = (at: string): void => {
    for (const name of readdirSync(at).sort()) {
      const full = join(at, name);
      const st = statSync(full); // an entry that cannot be read is an error of the row, not a blind eye
      const relative = full.slice(dir.length + 1);
      if (st.isDirectory()) {
        out.push(`${relative}/\tdir\t${Math.round(st.ctimeMs)}`);
        walk(full);
      } else {
        out.push(`${relative}\tfile\t${st.size}\t${createHash("sha1").update(readFileSync(full)).digest("hex")}\t${Math.round(st.mtimeMs)}`);
      }
    }
  };
  walk(dir);
  return out;
};

/** What a daemon answers to a form: its text, or `ERROR: …` when the call failed. */
const answerOf = (instance: TmaxInstance) =>
  async (form: string): Promise<string> => {
    const got = await instance.client.eval(form).run();
    return got._tag === "Right" ? got.right.trim() : `ERROR: ${JSON.stringify(got.left)}`;
  };

/** THE TWO NEGATIVE PROOFS (round 1, F-12): each is an answer that could come ONLY from a daemon
 *  that answered. A call that failed on its way (no connection, a client that did not start) is
 *  no evidence of isolation. */
const NOT_THERE = "(file-exists-p \"~/sweep-506-marker.txt\")";
const notFoundThroughHome = (answer: string): boolean => answer === "false";
const initDidNotRun = (answer: string): boolean => answer.includes(`-32010: Undefined symbol: ${FROM_INIT}`);

/** A client that answers `(+ 1 1)` with what it is told, and nothing else. */
const clientSaying = (toReady: string): TmaxClient => ({
  eval: (expr: string): TaskEither<TmaxUseError, string> =>
    TaskEither.right<string, TmaxUseError>(expr.trim() === "(+ 1 1)" ? toReady : ""),
} as unknown as TmaxClient);

type ChildDouble = ChildProcessWithoutNullStreams & { readonly seenAtExit: () => boolean[] };

/** A child double with NULLABLE exit fields and real exit events (round 1, F-3):
 *  - `exits-on-kill`: `kill()` ends it 300 ms later;
 *  - `exits-after-a-wait`: it ends 400 ms after somebody starts waiting for its exit (a clean quit);
 *  - `never`: `kill()` does nothing, and it never ends;
 *  - `already-exited`: it is over before the teardown comes.
 *  `seenAtExit()`: were the folders it watches still there when it exited? */
function childDouble(mode: "exits-on-kill" | "exits-after-a-wait" | "never" | "already-exited", watched: readonly string[] = []): ChildDouble {
  const bus = new EventEmitter();
  let seen: boolean[] | undefined;
  let armed = false;
  const child = {
    exitCode: mode === "already-exited" ? 0 : null,
    signalCode: null as string | null,
    killed: mode === "already-exited",
    kill: (): boolean => {
      child.killed = true;
      if (mode === "exits-on-kill") setTimeout(end, 300);
      return true;
    },
    on: (event: string, listener: (...args: unknown[]) => void) => bus.on(event, listener),
    once: (event: string, listener: (...args: unknown[]) => void) => {
      bus.once(event, listener);
      if (event === "exit" && mode === "exits-after-a-wait" && !armed) {
        armed = true;
        setTimeout(end, 400);
      }
      return child;
    },
    seenAtExit: () => seen ?? [],
  };
  const end = (): void => {
    seen = watched.map((folder) => existsSync(folder));
    child.signalCode = "SIGKILL";
    child.exitCode = null;
    bus.emit("exit", "SIGKILL", null);
  };
  return child as unknown as ChildDouble;
}

/** Put back what a row changed in the environment of the process. */
const putBack = (name: "HOME" | "TMPDIR" | "TMAX_LOG_PATH", before: string | undefined): void => {
  if (before === undefined) delete process.env[name];
  else process.env[name] = before;
};
/** A folder under the run that holds nothing of an account. */
const folderOf = (name: string): string => {
  const dir = join(root, name);
  mkdirSync(dir, { recursive: true });
  return dir;
};
const inTheRun = (name: string): string => join(folderOf(name), "s");

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "tmax-506-home-"));
  account = join(root, "account");
  for (const dir of [join(account, ".config", "tmax", "workspaces"), join(account, ".config", "tmax", "snippets")]) {
    mkdirSync(dir, { recursive: true });
  }
  // The sentinels of the stand-in: what the home of an account holds.
  writeFileSync(join(account, ".config", "tmax", "init.tlisp"), `(defun ${FROM_INIT} () 42)\n`);
  writeFileSync(join(account, ".config", "tmax", "workspaces", "default.json"), "not json: a sentinel — an error if it is read");
  writeFileSync(join(account, ".config", "tmax", "snippets", "sweep-506.txt"), "sentinel\n");
  writeFileSync(join(account, ".config", "tmax", "messages.log"), "the log of the account\n");
  writeFileSync(join(account, MARKER), "the account\n");
});

afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("#506: the daemon of the harness runs under a private HOME and TMPDIR", () => {
  test("C-2: with NO typed settings the daemon reads nothing of the configuration of the account and writes nothing under its home: its HOME is the private home, the init file of the stand-in does not run, the workspace and the log of the daemon are written under the instance, and no file of the stand-in changes", async () => {
    const socketPath = inTheRun("c2");
    const privateFolder = `${socketPath}-env`;
    const privateHome = `${socketPath}-env/home`;
    const workspaceFolder = `${socketPath}-ws`;
    expect(existsSync(privateFolder)).toBe(false);
    const before = tree(account);
    const homeOfTheRun = process.env.HOME;
    // The preload of the unit tests names a log for every process (`TMAX_LOG_PATH`): a sweep
    // names none. Taken away for this row, so the log of the daemon goes where its HOME says.
    const logOfTheRun = process.env.TMAX_LOG_PATH;
    let instance: TmaxInstance | undefined;
    try {
      // The harness process holds the home of the account (the stand-in) and types nothing:
      // `launch` is given no environment at all.
      process.env.HOME = account;
      delete process.env.TMAX_LOG_PATH;
      const launched = await TmaxInstance.launch({ socketPath }).run();
      if (Either.isLeft(launched)) throw new Error(`the daemon of the harness did not start: ${JSON.stringify(launched.left)}`);
      instance = launched.right;
      const ask = answerOf(instance);
      // (a) The HOME of the daemon is the private home: the marker of the stand-in is NOT found
      // through `~`… and a marker written under the private home IS.
      expect(notFoundThroughHome(await ask(NOT_THERE))).toBe(true);
      expect(existsSync(privateHome)).toBe(true);
      writeFileSync(join(privateHome, MARKER), "the private home\n");
      expect(await ask(NOT_THERE)).toBe("true");
      // (b) The init file of the stand-in did not run: the function it defines is not there.
      expect(initDidNotRun(await ask(`(${FROM_INIT})`))).toBe(true);
      // (c) A file is opened and saved, the workspace is saved, a message is written.
      const file = join(root, "a.md");
      writeFileSync(file, "hello\n");
      expect(await ask(`(find-file "${file}")`)).toContain("Opened");
      expect(await ask("(quick-save)")).toContain("Saved");
      expect(readFileSync(file, "utf8")).toBe("hello\n");
      await instance.client.request("workspace-save", {}).run();
      // (d) The workspace IS WRITTEN, in the folder of the instance: it holds the buffer opened.
      const workspaceFile = join(workspaceFolder, "default.json");
      expect(existsSync(workspaceFile)).toBe(true);
      expect(readFileSync(workspaceFile, "utf8")).toContain("a.md");
      // The log of the messages of the daemon IS WRITTEN, under ITS home: it holds the file it opened.
      const privateLog = join(privateHome, ".config", "tmax", "messages.log");
      expect(existsSync(privateLog)).toBe(true);
      expect(readFileSync(privateLog, "utf8")).toContain("a.md");
      // Nothing under the stand-in changed: not its log, not its workspace, no file, no folder.
      expect(tree(account)).toEqual(before);
      // The close: the folder of the instance goes with it — the private home of the daemon and of its client too.
      const closed = await instance.close().run();
      instance = undefined;
      expect(Either.isRight(closed)).toBe(true);
      expect(existsSync(socketPath)).toBe(false);
      expect(existsSync(privateFolder)).toBe(false);
      expect(existsSync(workspaceFolder)).toBe(false);
      expect(tree(account)).toEqual(before);
    } finally {
      putBack("HOME", homeOfTheRun);
      putBack("TMAX_LOG_PATH", logOfTheRun);
      if (instance !== undefined) await instance.close().run();
    }
  }, 90_000);

  test("C-4: through the REAL spawn: the private HOME wins over the harness process and over an environment that names it; what `launch` hands the daemon reaches it — its workspace folder too, the caller's wins", async () => {
    const socketPath = inTheRun("c4");
    const privateHome = `${socketPath}-env/home`;
    const workspaceOfTheRow = join(folderOf("c4-ws"), "workspaces");
    const logOfTheRow = join(root, "the-log-of-the-row.log");
    const homeOfTheRun = process.env.HOME;
    const tmpdirOfTheRun = process.env.TMPDIR;
    let instance: TmaxInstance | undefined;
    try {
      process.env.HOME = account;
      process.env.TMPDIR = root;
      // An environment given to `launch` names the two (the private ones must win), the log of
      // the daemon and its workspace folder (they must reach it: the caller's folder wins over the derived one).
      const opts: InstanceOptions = { socketPath, env: { HOME: join(root, "asked-by-a-caller"), TMPDIR: join(root, "asked-too"), TMAX_LOG_PATH: logOfTheRow, TMAX_WORKSPACE_DIR: workspaceOfTheRow } };
      const launched = await TmaxInstance.launch(opts).run();
      if (Either.isLeft(launched)) throw new Error(`the daemon of the harness did not start: ${JSON.stringify(launched.left)}`);
      instance = launched.right;
      const ask = answerOf(instance);
      expect(notFoundThroughHome(await ask(NOT_THERE))).toBe(true);
      expect(existsSync(privateHome)).toBe(true);
      writeFileSync(join(privateHome, MARKER), "the private home\n");
      expect(await ask(NOT_THERE)).toBe("true");
      expect(initDidNotRun(await ask(`(${FROM_INIT})`))).toBe(true);
      const file = join(root, "b.md");
      writeFileSync(file, "hello\n");
      expect(await ask(`(find-file "${file}")`)).toContain("Opened");
      await instance.client.request("workspace-save", {}).run();
      // The workspace is written where the CALLER said, not in the derived folder.
      expect(existsSync(join(workspaceOfTheRow, "default.json"))).toBe(true);
      expect(readFileSync(join(workspaceOfTheRow, "default.json"), "utf8")).toContain("b.md");
      expect(existsSync(join(`${socketPath}-ws`, "default.json"))).toBe(false);
      // What `launch` handed reached the daemon: its messages went to the file that was named.
      expect(statSync(logOfTheRow).size).toBeGreaterThan(0);
      await instance.close().run();
      instance = undefined;
      // The private folder of the instance goes; a folder the caller owns stays.
      expect(existsSync(`${socketPath}-env`)).toBe(false);
      expect(existsSync(workspaceOfTheRow)).toBe(true);
    } finally {
      putBack("HOME", homeOfTheRun);
      putBack("TMPDIR", tmpdirOfTheRun);
      if (instance !== undefined) await instance.close().run();
    }
  }, 90_000);

  test("C-1: the spawn is a recorder: the daemon is GIVEN a private HOME and TMPDIR (the folder of its client) whatever the harness process holds and whatever an environment names; the folder exists when the daemon is spawned; the caller's workspace folder wins; the folders survive until the daemon exits, and go after it", async () => {
    // No daemon is started: the recorder answers the spawn, makes the socket file so the launch
    // does not wait, and reads what it was given. The teardown is the REAL one, with a child
    // that ends 300 ms after it is killed.
    const socketPath = inTheRun("c1");
    const privateFolder = `${socketPath}-env`;
    const privateHome = `${socketPath}-env/home`;
    const workspaceFolder = `${socketPath}-ws`;
    const workspaceAsked = join(folderOf("c1-ws"), "workspaces");
    let given: Record<string, string> | undefined;
    let folderAtTheSpawn: boolean | undefined;
    let double: ChildDouble | undefined;
    const homeOfTheRun = process.env.HOME;
    const tmpdirOfTheRun = process.env.TMPDIR;
    try {
      // The harness process holds other folders (a stand-in for the home of an account), and types nothing else.
      process.env.HOME = account;
      process.env.TMPDIR = root;
      const launched = await TmaxInstance.launch(
        // An environment given to `launch` names the two: the private ones win. It names a
        // workspace folder: that one is the caller's.
        { socketPath, env: { SWEEP_506_ASKED: "yes", HOME: join(root, "asked-by-a-caller"), TMPDIR: join(root, "asked-too"), TMAX_WORKSPACE_DIR: workspaceAsked } },
        {
          spawnDaemon: (spec) => {
            given = spec.env;
            folderAtTheSpawn = existsSync(privateHome) && existsSync(privateFolder);
            mkdirSync(workspaceFolder, { recursive: true });
            writeFileSync(socketPath, "");
            double = childDouble("exits-on-kill", [privateFolder, workspaceFolder]);
            return TaskEither.right(double);
          },
          makeClient: () => clientSaying("2"),
        },
      ).run();
      if (Either.isLeft(launched)) throw new Error(`the launch did not answer: ${JSON.stringify(launched.left)}`);
      expect(given).toBeDefined();
      expect(given!.HOME).toBe(privateHome);
      expect(given!.TMPDIR).toBe(privateFolder);
      expect(given!.TMAX_WORKSPACE_DIR).toBe(workspaceAsked);
      expect(given!.SWEEP_506_ASKED).toBe("yes");
      expect(folderAtTheSpawn).toBe(true);
      // The real teardown: it waits for the exit of the daemon, and the folders go only then.
      const closed = await launched.right.close().run();
      expect(Either.isRight(closed)).toBe(true);
      expect(double!.seenAtExit()).toEqual([true, true]);
      expect(existsSync(socketPath)).toBe(false);
      expect(existsSync(privateFolder)).toBe(false);
      expect(existsSync(workspaceFolder)).toBe(false);
    } finally {
      putBack("HOME", homeOfTheRun);
      putBack("TMPDIR", tmpdirOfTheRun);
    }
  }, 30_000);

  test("C-1: after a clean quit (the socket is gone and the daemon ends a moment later) the teardown waits for its exit; the folders survive until then and go after", async () => {
    const socketPath = inTheRun("c1-quit");
    const privateFolder = `${socketPath}-env`;
    const workspaceFolder = `${socketPath}-ws`;
    let double: ChildDouble | undefined;
    try {
      const launched = await TmaxInstance.launch(
        { socketPath },
        {
          spawnDaemon: () => {
            mkdirSync(workspaceFolder, { recursive: true });
            writeFileSync(socketPath, "");
            double = childDouble("exits-after-a-wait", [privateFolder, workspaceFolder]);
            return TaskEither.right(double);
          },
          makeClient: () => clientSaying("2"),
        },
      ).run();
      if (Either.isLeft(launched)) throw new Error(`the launch did not answer: ${JSON.stringify(launched.left)}`);
      // The daemon closed its socket and is on its way out: it ends when the wait begins.
      rmSync(socketPath);
      const closed = await launched.right.close().run();
      expect(Either.isRight(closed)).toBe(true);
      expect(double!.seenAtExit()).toEqual([true, true]);
      expect(existsSync(privateFolder)).toBe(false);
      expect(existsSync(workspaceFolder)).toBe(false);
    } finally {
      rmSync(privateFolder, { recursive: true, force: true });
      rmSync(workspaceFolder, { recursive: true, force: true });
    }
  }, 30_000);

  test("C-1: a daemon that does NOT exit is said to be still there: the teardown answers it, and the daemon's folders — with what was planted in them — are kept byte for byte (round 2, F-16)", async () => {
    const socketPath = inTheRun("c1-stuck");
    const privateFolder = `${socketPath}-env`;
    const workspaceFolder = `${socketPath}-ws`;
    const launched = await TmaxInstance.launch(
      { socketPath },
      {
        spawnDaemon: () => {
          mkdirSync(workspaceFolder, { recursive: true });
          mkdirSync(join(privateFolder, "home"), { recursive: true });
          writeFileSync(socketPath, "");
          // What a daemon that runs leaves in its folders: the seed the row reads back.
          writeFileSync(join(workspaceFolder, "default.json"), "the workspace of a living daemon\n");
          writeFileSync(join(privateFolder, "home", "sweep-506.log"), "the log of a living daemon\n");
          return TaskEither.right(childDouble("never"));
        },
        makeClient: () => clientSaying("2"),
      },
    ).run();
    if (Either.isLeft(launched)) throw new Error(`the launch did not answer: ${JSON.stringify(launched.left)}`);
    // The daemon did not close its socket (the double has no close): everything it holds is kept.
    const closed = await launched.right.close().run();
    expect(Either.isLeft(closed)).toBe(true);
    if (Either.isRight(closed)) throw new Error("unreachable");
    if (closed.left._tag !== "DaemonNotResponsive") throw new Error(`another error: ${JSON.stringify(closed.left)}`);
    expect(closed.left.daemonStillRunning).toBe(true);
    // Kept, with their contents: the socket, the private folder and the workspace folder.
    expect(existsSync(socketPath)).toBe(true);
    expect(readFileSync(join(workspaceFolder, "default.json"), "utf8")).toBe("the workspace of a living daemon\n");
    expect(readFileSync(join(privateFolder, "home", "sweep-506.log"), "utf8")).toBe("the log of a living daemon\n");
    // F-14 and F-19: a SECOND launch on this socket refuses: a daemon answers on it. A child
    // double cannot be pinged (a file at the path answers nothing, and rightly so), so the row
    // plants a REAL listener at the path: what the sweep-up's ping is for.
    // The double wrote a FILE at the path; a listener binds a socket there, so the file goes
    // first. The listener SPEAKS THE PROTOCOL: a plain listener accepts the connection and then
    // says nothing, and the probe's ping times out and answers false (measured, 3 s: a false
    // "nothing is there" on exactly the case the row is about).
    rmSync(socketPath, { force: true });
    const listener = createServer((peer) => {
      peer.setEncoding("utf8");
      let buffered = "";
      peer.on("data", (chunk: string) => {
        buffered += chunk;
        let eol: number;
        while ((eol = buffered.indexOf("\n")) !== -1) {
          const line = buffered.slice(0, eol);
          buffered = buffered.slice(eol + 1);
          if (!line.includes('"ping"')) continue;
          let id: unknown = null;
          try { id = (JSON.parse(line) as { id?: unknown }).id ?? null; } catch { /* not JSON: nothing to answer */ }
          peer.write(JSON.stringify({ jsonrpc: "2.0", id, result: { status: "running", server: "tmax" } }) + "\n");
        }
      });
    });
    await new Promise<void>((resolve) => listener.listen(socketPath, () => resolve()));
    const second = await TmaxInstance.launch({ socketPath }, { makeClient: () => clientSaying("2") }).run();
    listener.close();
    expect(Either.isLeft(second)).toBe(true);
    if (Either.isRight(second)) throw new Error("unreachable");
    if (second.left._tag !== "DaemonNotResponsive") throw new Error(`another error: ${JSON.stringify(second.left)}`);
    expect(second.left.daemonStillRunning).toBe(true);
    // The refusal happened BEFORE the folders: the daemon's work is read back, byte for byte.
    expect(existsSync(workspaceFolder)).toBe(true);
    expect(readFileSync(join(workspaceFolder, "default.json"), "utf8")).toBe("the workspace of a living daemon\n");
    expect(readFileSync(join(privateFolder, "home", "sweep-506.log"), "utf8")).toBe("the log of a living daemon\n");
    // F-20: the SECOND close of the same handle answers what the first said, and stops nobody
    // again: a successor on this socket is never sent a quit by a handle whose daemon is gone.
    const again = await launched.right.close().run();
    expect(again).toEqual(closed);
    // The row ends: what it planted goes only here, AFTER the assertions.
    try { listener.close(); } catch { /* already closed */ }
    rmSync(socketPath, { force: true });
    rmSync(privateFolder, { recursive: true, force: true });
    rmSync(workspaceFolder, { recursive: true, force: true });
  }, 60_000);

  test("C-1: a handle whose daemon is GONE never stops a successor on the same socket (round 2, F-20): the second close answers the first and sends no quit", async () => {
    const socketPath = inTheRun("f20");
    const quits: number[] = [];
    try {
      // A: a daemon that ends on a kill. Its handle is closed; then a successor B takes the socket.
      const a = await TmaxInstance.launch(
        { socketPath },
        {
          spawnDaemon: () => {
            writeFileSync(socketPath, "");
            return TaskEither.right(childDouble("exits-on-kill"));
          },
          makeClient: () => clientSaying("2"),
        },
      ).run();
      if (Either.isLeft(a)) throw new Error(`A did not start: ${JSON.stringify(a.left)}`);
      expect(Either.isRight(await a.right.close().run())).toBe(true);
      // B: a successor on the same path, whose quit is counted.
      const b = await TmaxInstance.launch(
        { socketPath },
        {
          spawnDaemon: () => {
            writeFileSync(socketPath, "");
            return TaskEither.right(childDouble("already-exited"));
          },
          stopDaemon: (child) => {
            if (child !== null) quits.push(1);
            return TaskEither.right(undefined);
          },
          makeClient: () => clientSaying("2"),
        },
      ).run();
      if (Either.isLeft(b)) throw new Error(`B did not start: ${JSON.stringify(b.left)}`);
      // A is closed a second time: it answers what its first close said, and stops nobody.
      const second = await a.right.close().run();
      expect(Either.isRight(second)).toBe(true);
      expect(quits).toEqual([]); // B was not touched
      expect(existsSync(socketPath)).toBe(true); // B's socket stands
      await b.right.close().run();
    } finally {
      rmSync(socketPath, { force: true });
      rmSync(`${socketPath}-env`, { recursive: true, force: true });
      rmSync(`${socketPath}-ws`, { recursive: true, force: true });
    }
  }, 30_000);

  test("C-1: the sweep-up of a launch refuses a socket a daemon still ANSWERS on, through the REAL teardown (round 2, F-14): the ping decides, nothing is removed", async () => {
    // A REAL daemon answers on the socket; a launch on the same path must refuse, and its
    // sweep-up must leave the daemon's folders — the private home of the account is the stand-in,
    // so what the daemon wrote there is the account's to lose: the refusal keeps it.
    const socketPath = inTheRun("f14-real");
    const homeOfTheRun = process.env.HOME;
    let instance: TmaxInstance | undefined;
    try {
      process.env.HOME = account;
      const launched = await TmaxInstance.launch({ socketPath }).run();
      if (Either.isLeft(launched)) throw new Error(`the first daemon did not start: ${JSON.stringify(launched.left)}`);
      instance = launched.right;
      const sentinel = join(`${socketPath}-ws`, "default.json");
      expect(existsSync(sentinel)).toBe(true);
      const before = readFileSync(sentinel, "utf8");
      // A launch on the same socket: the sweep-up finds a daemon that answers and refuses.
      const second = await TmaxInstance.launch({ socketPath }, { makeClient: () => clientSaying("2") }).run();
      expect(Either.isLeft(second)).toBe(true);
      if (Either.isRight(second)) throw new Error("unreachable");
      if (second.left._tag !== "DaemonNotResponsive") throw new Error(`another error: ${JSON.stringify(second.left)}`);
      expect(second.left.daemonStillRunning).toBe(true);
      expect(second.left.message).toContain("still running");
      // The daemon of the first instance stands: its workspace is what it was.
      expect(readFileSync(sentinel, "utf8")).toBe(before);
      expect(existsSync(`${socketPath}-env`)).toBe(true);
    } finally {
      putBack("HOME", homeOfTheRun);
      if (instance !== undefined) await instance.close().run();
    }
  }, 90_000);

  test("C-1: the sweep-up of a launch removes the remains of a daemon that is GONE (a socket whose path is a file answers nothing): the launch goes on and succeeds (round 2, F-14, the other side)", async () => {
    const socketPath = inTheRun("f14-gone");
    // A leftover SOCKET FILE with no listener: a request on it fails to connect, so nothing answers.
    mkdirSync(dirname(socketPath), { recursive: true });
    writeFileSync(`${socketPath}-ws`, "the workspace folder of a dead daemon\n");
    writeFileSync(socketPath, "not a socket: a file\n");
    const launched = await TmaxInstance.launch({ socketPath }, { makeClient: () => clientSaying("2") }).run();
    try {
      expect(Either.isRight(launched)).toBe(true);
      if (Either.isLeft(launched)) throw new Error(`the launch did not go on: ${JSON.stringify(launched.left)}`);
      // The launch made its own workspace folder (the planted FILE of a dead daemon is gone).
      expect(existsSync(join(`${socketPath}-ws`, "default.json"))).toBe(true);
      expect(statSync(`${socketPath}-ws`).isDirectory()).toBe(true);
    } finally {
      if (Either.isRight(launched)) await launched.right.close().run();
    }
  }, 60_000);
});

describe("#506: a launch keeps what it made only when it succeeds", () => {
  test("C-1: a spawn that FAILS leaves no folder of the instance behind, and the error of the launch is the error of the spawn", async () => {
    const socketPath = inTheRun("l-spawn");
    let stops = 0;
    const launched = await TmaxInstance.launch(
      { socketPath },
      {
        spawnDaemon: () => TaskEither.left<TmaxUseError, ChildProcessWithoutNullStreams>(ErrorOf.subprocessFailed("no daemon today", "recorder")),
        stopDaemon: () => { stops += 1; return TaskEither.right(undefined); },
        makeClient: () => clientSaying("2"),
      },
    ).run();
    expect(Either.isLeft(launched)).toBe(true);
    if (Either.isRight(launched)) throw new Error("unreachable");
    expect(launched.left._tag).toBe("SubprocessFailed");
    expect(existsSync(`${socketPath}-env`)).toBe(false);
    expect(existsSync(`${socketPath}-ws`)).toBe(false);
    // No child was acquired: the teardown is not asked to stop one (the stale sweep-up without a child is not a stop).
    expect(stops).toBeLessThanOrEqual(1);
  }, 30_000);

  test("C-1: a daemon that never ANSWERS is stopped — exactly once, the child that was acquired — and its folders go; the error of the launch says why it did not answer", async () => {
    for (const [what, ready] of [["the socket never appears", undefined], ["it answers something else", "nope"]] as const) {
      const socketPath = inTheRun(what === undefined ? "l-no-socket" : "l-bad-answer");
      const privateFolder = `${socketPath}-env`;
      const stops: unknown[] = [];
      let double: ChildDouble | undefined;
      const launched = await TmaxInstance.launch(
        { socketPath },
        {
          spawnDaemon: () => {
            double = childDouble("already-exited");
            if (ready !== undefined) {
              mkdirSync(join(privateFolder, "home"), { recursive: true });
              writeFileSync(join(privateFolder, "home", "sweep-506.log"), "planted\n");
              writeFileSync(socketPath, ""); // the socket comes; the answer is wrong
            }
            return TaskEither.right(double);
          },
          stopDaemon: (child) => { if (child !== null) stops.push(child); return TaskEither.right(undefined); },
          makeClient: () => clientSaying(ready ?? "2"),
          readiness: { socketAttempts: 4, evalAttempts: 3, stepMs: 20 },
        },
      ).run();
      expect(Either.isLeft(launched)).toBe(true);
      if (Either.isRight(launched)) throw new Error("unreachable");
      expect(launched.left._tag).toBe("DaemonNotResponsive");
      expect(launched.left.message).toContain(ready === undefined ? "socket not yet present" : "(+ 1 1) returned");
      expect(stops).toEqual([double]);
      // The rollback of the launch is read BEFORE anything else on this socket: what was acquired
      // is gone (the launch removes the folders through its own rollback, whatever the stop said).
      expect(existsSync(privateFolder)).toBe(false);
      expect(existsSync(`${socketPath}-ws`)).toBe(false);
      // The same launch with the REAL teardown: the folders go with the daemon that was stopped.
      const again = await TmaxInstance.launch(
        { socketPath },
        {
          spawnDaemon: () => {
            if (ready !== undefined) {
              mkdirSync(join(privateFolder, "home"), { recursive: true });
              writeFileSync(join(privateFolder, "home", "sweep-506.log"), "planted again\n");
              writeFileSync(socketPath, "");
            }
            return TaskEither.right(childDouble("already-exited"));
          },
          makeClient: () => clientSaying(ready ?? "2"),
          readiness: { socketAttempts: 4, evalAttempts: 3, stepMs: 20 },
        },
      ).run();
      expect(Either.isLeft(again)).toBe(true);
      if (Either.isLeft(again) && ready !== undefined) {
        // ITS rollback is read as well (round 2, F-25): the folders the second spawn acquired are gone.
        expect(existsSync(privateFolder)).toBe(false);
        expect(existsSync(`${socketPath}-ws`)).toBe(false);
      }
      expect(existsSync(socketPath)).toBe(false);
    }
  }, 60_000);

  test("C-1: a launch that throws after the daemon was started (the client cannot be made, the wait cannot be run) unwinds as the others: the child is stopped once and the folders go", async () => {
    for (const [name, deps] of [
      ["the client cannot be made", { makeClient: (): TmaxClient => { throw new Error("no client today"); } }],
      ["the wait throws", { makeClient: (): TmaxClient => ({ eval: (): TaskEither<TmaxUseError, string> => { throw new Error("the wait broke"); } } as unknown as TmaxClient) }],
    ] as const) {
      const socketPath = inTheRun(name === "the client cannot be made" ? "l-client" : "l-wait");
      const stops: unknown[] = [];
      let double: ChildDouble | undefined;
      const privateFolder = `${socketPath}-env`;
      const launched = await TmaxInstance.launch(
        { socketPath },
        {
          spawnDaemon: () => {
            mkdirSync(join(privateFolder, "home"), { recursive: true });
            writeFileSync(join(privateFolder, "home", "sweep-506.log"), "planted\n");
            writeFileSync(socketPath, "");
            double = childDouble("already-exited");
            return TaskEither.right(double);
          },
          stopDaemon: (child) => { if (child !== null) stops.push(child); return TaskEither.right(undefined); },
          ...deps,
          readiness: { socketAttempts: 4, evalAttempts: 3, stepMs: 20 },
        },
      ).run();
      expect(Either.isLeft(launched)).toBe(true);
      if (Either.isRight(launched)) throw new Error("unreachable");
      expect(launched.left._tag).toBe("DaemonNotResponsive");
      expect(launched.left.message).toContain("the launch failed");
      expect(stops).toEqual([double]);
      // The rollback removed what was acquired: the folder is GONE, and its seed with it — said before any cleanup of the row.
      expect(existsSync(privateFolder)).toBe(false);
      rmSync(socketPath, { force: true });
      rmSync(privateFolder, { recursive: true, force: true });
    }
  }, 30_000);

  test("C-1: through the REAL spawn, a spawn that fails (no such folder to start in) answers at once and leaves no private folder", async () => {
    const socketPath = inTheRun("l-real-spawn");
    const launched = await TmaxInstance.launch({ socketPath, cwd: join(root, "no-such-folder") }).run();
    expect(Either.isLeft(launched)).toBe(true);
    if (Either.isRight(launched)) throw new Error("unreachable");
    expect(launched.left.message).toContain("spawn failed");
    expect(existsSync(`${socketPath}-env`)).toBe(false);
    expect(existsSync(`${socketPath}-ws`)).toBe(false);
  }, 30_000);

  test("C-1: what cannot be made ready is not spawned over: an old socket file that cannot be removed, a folder in its place, a folder of a former instance that cannot go — the launch fails and nothing is started", async () => {
    if (process.getuid?.() === 0) return; // root removes anything: the third case cannot be made
    // (1) A regular file where the socket's folder should be.
    const notAFolder = join(root, "not-a-folder");
    writeFileSync(notAFolder, "a file\n");
    // (2) A directory where the socket file should be.
    const socketOfADirectory = join(folderOf("p-dir"), "s");
    mkdirSync(socketOfADirectory);
    // (3) A workspace folder of a former instance that cannot be removed.
    const socketOfAStuckFolder = inTheRun("p-stuck");
    const stuck = join(`${socketOfAStuckFolder}-ws`, "stuck");
    mkdirSync(stuck, { recursive: true });
    writeFileSync(join(stuck, "x"), "x\n");
    chmodSync(stuck, 0o500);
    try {
      for (const socketPath of [join(notAFolder, "s"), socketOfADirectory, socketOfAStuckFolder]) {
        let spawns = 0;
        const launched = await TmaxInstance.launch(
          { socketPath },
          {
            spawnDaemon: () => { spawns += 1; return TaskEither.left<TmaxUseError, ChildProcessWithoutNullStreams>(ErrorOf.subprocessFailed("never reached", "recorder")); },
            stopDaemon: () => TaskEither.right(undefined),
            makeClient: () => clientSaying("2"),
          },
        ).run();
        expect(Either.isLeft(launched)).toBe(true);
        if (Either.isRight(launched)) throw new Error("unreachable");
        expect(launched.left.message).toMatch(/could not be (removed|made ready)/);
        expect(spawns).toBe(0);
      }
    } finally {
      chmodSync(stuck, 0o700);
    }
  }, 30_000);

  test("C-1: after the exit, a folder of the instance that cannot be removed is SAID (the teardown is not a success), and the other one is still removed", async () => {
    if (process.getuid?.() === 0) return; // root removes anything: the case cannot be made
    const socketPath = inTheRun("t-stuck-folder");
    const privateFolder = `${socketPath}-env`;
    const workspaceFolder = `${socketPath}-ws`;
    // The launch succeeds on a clean folder.
    const launched = await TmaxInstance.launch(
      { socketPath },
      {
        spawnDaemon: () => {
          mkdirSync(workspaceFolder, { recursive: true });
          writeFileSync(socketPath, "");
          return TaskEither.right(childDouble("already-exited"));
        },
        makeClient: () => clientSaying("2"),
      },
    ).run();
    if (Either.isLeft(launched)) throw new Error(`the launch did not answer: ${JSON.stringify(launched.left)}`);
    // Then a folder of the instance is made impossible to remove, BEFORE the close.
    const stuck = join(privateFolder, "stuck");
    mkdirSync(stuck, { recursive: true });
    writeFileSync(join(stuck, "x"), "x\n");
    chmodSync(stuck, 0o500);
    try {
      const closed = await launched.right.close().run();
      expect(Either.isLeft(closed)).toBe(true);
      if (Either.isRight(closed)) throw new Error("unreachable");
      expect(closed.left.message).toContain("left behind");
      expect(closed.left.message).toContain(privateFolder);
      // The daemon is gone (not "still there"): the folder of a run may go.
      expect(closed.left._tag !== "DaemonNotResponsive" || closed.left.daemonStillRunning === undefined).toBe(true);
      // The other folder of the instance was removed all the same.
      expect(existsSync(workspaceFolder)).toBe(false);
      expect(existsSync(privateFolder)).toBe(true);
      expect(existsSync(socketPath)).toBe(false);
    } finally {
      chmodSync(stuck, 0o700);
    }
  }, 30_000);
});

describe("#506: the runner keeps the folder of a run over a daemon that is still there", () => {
  test("C-4: `finishRun` removes the folder of the run when the daemon is gone and the socket was the sweep's; keeps it when the harness says the daemon is still there, and always when the caller gave the socket", async () => {
    const socketOf = (name: string): string => join(folderOf(name), "s");
    // Gone: removed.
    const gone = socketOf("f-gone");
    await finishRun(gone, true, Either.right<unknown, TmaxUseError>(undefined));
    expect(existsSync(dirname(gone))).toBe(false);
    // Still there: kept.
    const stillThere = socketOf("f-there");
    await finishRun(stillThere, true, Either.left<TmaxUseError, unknown>(ErrorOf.daemonLeftBehind(stillThere)));
    expect(existsSync(dirname(stillThere))).toBe(true);
    // Another failure of the teardown (not a daemon still there): the folder goes.
    const otherFailure = socketOf("f-other");
    await finishRun(otherFailure, true, Either.left<TmaxUseError, unknown>(ErrorOf.daemonNotResponsive(otherFailure, "a folder is left behind")));
    expect(existsSync(dirname(otherFailure))).toBe(false);
    // The caller's socket: never removed, whatever the harness answered.
    const callers = socketOf("f-caller");
    await finishRun(callers, false, Either.right<unknown, TmaxUseError>(undefined));
    expect(existsSync(dirname(callers))).toBe(true);
    await finishRun(callers, false, Either.left<TmaxUseError, unknown>(ErrorOf.daemonLeftBehind(callers)));
    expect(existsSync(dirname(callers))).toBe(true);
  }, 30_000);

  test("C-4: the four places of the runner that remove the folder of a run go through `finishRun`; the embedded instance is as it was; the real spawn composes the environment in one line", () => {
    const source = (path: string): string => readFileSync(join(import.meta.dir, "..", "..", path), "utf8");
    const runner = source("tmax-use/test/runner.ts");
    expect(runner.split("await finishRun(").length - 1).toBe(4);
    expect(runner.split("await removeRunFolder(").length - 1).toBe(1); // inside `finishRun` only
    const embedded = source("tmax-use/src/embedded-instance.ts");
    expect(embedded).toContain('"HOME=${sh(home)} TMAX_SOCKET=${sh(socketPath)} bun ${sh(EMBEDDED_ENTRY)} ${sh(ed.file)}"');
    expect(embedded).toMatch(/const socketPath = join\(home, 'editor\.sock'\)/);
    // The environment of the daemon: what the harness process holds, the socket, and what `launch` hands.
    expect(source("tmax-use/src/instance.ts")).toContain("env: { ...process.env, TMAX_SOCKET: spec.socketPath, ...spec.env },");
  });
});

describe("#506: what the rows trust", () => {
  test("C-2: a call that failed on its way is no evidence of isolation: the two negative proofs refuse a transport failure", () => {
    const noConnection = 'ERROR: {"_tag":"SubprocessFailed","message":"tmaxclient --eval (file-exists-p \\"~/sweep-506-marker.txt\\") exited 1: connect ENOENT /x/s","command":"tmaxclient"}';
    expect(notFoundThroughHome(noConnection)).toBe(false);
    expect(notFoundThroughHome("true")).toBe(false);
    expect(notFoundThroughHome("false")).toBe(true);
    expect(initDidNotRun(noConnection)).toBe(false);
    expect(initDidNotRun(`ERROR: {"_tag":"SubprocessFailed","message":"tmaxclient --eval (x) exited 1: Error evaluating code: -32010: Undefined symbol: some-other-name"}`)).toBe(false);
    expect(initDidNotRun(`ERROR: {"_tag":"SubprocessFailed","message":"tmaxclient --eval (${FROM_INIT}) exited 1: Error evaluating code: -32010: Undefined symbol: ${FROM_INIT}"}`)).toBe(true);
    expect(initDidNotRun("42")).toBe(false);
  });

  test("C-2: the snapshot of the stand-in sees a change of content at the same size and the same time, and a folder that appears", () => {
    const folder = folderOf("snapshot");
    const file = join(folder, "same-size.txt");
    writeFileSync(file, "one\n");
    const before = tree(folder);
    writeFileSync(file, "two\n");
    const st = statSync(file);
    utimesSync(file, st.atime, Number(before[0]!.split("\t").at(-1)) / 1000);
    const afterSameTime = tree(folder);
    expect(afterSameTime.length).toBe(before.length);
    expect(afterSameTime[0]!.split("\t").slice(0, 4)).not.toEqual(before[0]!.split("\t").slice(0, 4));
    mkdirSync(join(folder, "new-folder"));
    expect(tree(folder).length).toBe(before.length + 1);
  });
});
