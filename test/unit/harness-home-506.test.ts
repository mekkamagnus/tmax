/**
 * @file harness-home-506.test.ts
 * @description #506 — the daemon of the harness runs under a private HOME and TMPDIR. A REAL
 *   daemon and a REAL client, under private settings: a socket and folders the row makes under
 *   the temp folder of the run; the home of the account is a STAND-IN (a private folder with an
 *   init file that leaves a mark, a saved workspace and a log). The real home of the account is
 *   never named, not even as a string.
 *
 *   The daemon cannot be asked for its environment (no `getenv` in the editor's Lisp): it is
 *   asked what it SEES. `~` of a path is its HOME (file-ops expands it): a marker file written
 *   under a home is found through `~` only by a daemon whose HOME that is.
 *
 *   The red run (on the tree before the piece): the daemon of the harness took the HOME of the
 *   harness process — the marker of the stand-in was found through `~`, the init file of the
 *   stand-in ran, and the log of the stand-in grew.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import type { ChildProcessWithoutNullStreams } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Either, TaskEither } from "../../src/utils/task-either.ts";
import { TmaxInstance, type InstanceOptions } from "../../tmax-use/src/instance.ts";
import type { TmaxClient } from "../../tmax-use/src/client.ts";
import type { TmaxUseError } from "../../tmax-use/src/errors.ts";

/** Everything private, under the temp folder of the run. */
let root: string;
/** The STAND-IN for the home of the account. */
let account: string;
/** The marker: one file under a home; a daemon finds it through `~` only when that is ITS home. */
const MARKER = "sweep-506-marker.txt";

/** Every file under a folder: its path, its size and its time of change. */
const tree = (dir: string): string[] => {
  const out: string[] = [];
  const walk = (at: string): void => {
    for (const name of readdirSync(at).sort()) {
      const full = join(at, name);
      let st;
      try {
        st = statSync(full);
      } catch {
        continue;
      }
      if (st.isDirectory()) walk(full);
      else out.push(`${full.slice(dir.length + 1)}\t${st.size}\t${Math.round(st.mtimeMs)}`);
    }
  };
  walk(dir);
  return out;
};

/** What a daemon answers to a form: its text, or `ERROR: …` when the call failed. */
const askOf = (instance: TmaxInstance) =>
  async (form: string): Promise<string> => {
    const got = await instance.client.eval(form).run();
    return got._tag === "Right" ? got.right.trim() : `ERROR: ${JSON.stringify(got.left)}`;
  };

/** Put back what a row changed in the environment of the process. */
const putBack = (name: "HOME" | "TMPDIR", before: string | undefined): void => {
  if (before === undefined) delete process.env[name];
  else process.env[name] = before;
};

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "tmax-506-home-"));
  account = join(root, "account");
  for (const dir of [join(account, ".config", "tmax", "workspaces"), join(account, ".config", "tmax", "snippets")]) {
    mkdirSync(dir, { recursive: true });
  }
  // The sentinels of the stand-in: what the home of an account holds.
  writeFileSync(join(account, ".config", "tmax", "init.tlisp"), "(defun sweep-506-from-init () 42)\n");
  writeFileSync(join(account, ".config", "tmax", "workspaces", "default.json"), "not json: a sentinel — an error if it is read");
  writeFileSync(join(account, ".config", "tmax", "snippets", "sweep-506.txt"), "sentinel\n");
  writeFileSync(join(account, MARKER), "the account\n");
});

afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("#506: the daemon of the harness runs under a private HOME and TMPDIR", () => {
  test("C-2: with NO typed settings the daemon reads nothing of the configuration of the account and writes nothing under its home: its HOME is the private home, the init file of the stand-in does not run, no file of the stand-in changes, the workspace is written in the folder of the instance", async () => {
    const socketPath = join(root, "run", "s");
    mkdirSync(join(root, "run"), { recursive: true });
    const privateFolder = `${socketPath}-env`;
    const privateHome = `${socketPath}-env/home`;
    const workspaceFolder = `${socketPath}-ws`;
    expect(existsSync(privateFolder)).toBe(false);
    const before = tree(account);
    const homeOfTheRun = process.env.HOME;
    // The preload of the unit tests names a log for every process (`TMAX_LOG_PATH`): a sweep
    // names none. Taken away for this row, so the daemon's log goes where its HOME says.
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
      const ask = askOf(instance);
      // (a) The HOME of the daemon is the private home: the marker of the stand-in is NOT found
      // through `~`…
      expect(await ask(`(file-exists-p "~/${MARKER}")`)).not.toBe("true");
      // …and a marker written under the private home IS.
      expect(existsSync(privateHome)).toBe(true);
      writeFileSync(join(privateHome, MARKER), "the private home\n");
      expect(await ask(`(file-exists-p "~/${MARKER}")`)).toBe("true");
      // (b) The init file of the stand-in did not run: the function it defines is not there.
      expect(await ask("(sweep-506-from-init)")).toContain("ERROR");
      // (c) A file is opened and saved: nothing under the stand-in changes — its log not.
      const file = join(root, "a.md");
      writeFileSync(file, "hello\n");
      expect(await ask(`(find-file "${file}")`)).toContain("Opened");
      expect(await ask("(quick-save)")).toContain("Saved");
      expect(readFileSync(file, "utf8")).toBe("hello\n");
      // (d) The workspace of the daemon is in the folder of the instance, not under the stand-in.
      expect(existsSync(workspaceFolder)).toBe(true);
      expect(tree(account)).toEqual(before);
      // The log of the messages of the daemon is under ITS home, and it is written.
      expect(existsSync(join(privateHome, ".config", "tmax", "messages.log"))).toBe(true);
      expect(existsSync(join(account, ".config", "tmax", "messages.log"))).toBe(false);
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
      if (logOfTheRun === undefined) delete process.env.TMAX_LOG_PATH;
      else process.env.TMAX_LOG_PATH = logOfTheRun;
      if (instance !== undefined) await instance.close().run();
    }
  }, 90_000);

  test("C-4: through the REAL spawn: the private HOME wins over the harness process and over an environment that names it; the rest of what the daemon is given reaches it", async () => {
    // `spawnDaemonReal` composes the environment of the daemon in ONE line (pinned below): the
    // environment of the harness process, `TMAX_SOCKET`, and what `launch` hands it.
    const socketPath = join(root, "env", "s");
    mkdirSync(join(root, "env"), { recursive: true });
    const privateHome = `${socketPath}-env/home`;
    const logOfTheRow = join(root, "the-log-of-the-row.log");
    const homeOfTheRun = process.env.HOME;
    const tmpdirOfTheRun = process.env.TMPDIR;
    let instance: TmaxInstance | undefined;
    try {
      process.env.HOME = account;
      process.env.TMPDIR = root;
      // An environment given to `launch` names the two (the private ones must win) and names
      // the log of the daemon (it must reach it).
      const opts: InstanceOptions = { socketPath, env: { HOME: join(root, "asked-by-a-caller"), TMPDIR: join(root, "asked-too"), TMAX_LOG_PATH: logOfTheRow } };
      const launched = await TmaxInstance.launch(opts).run();
      if (Either.isLeft(launched)) throw new Error(`the daemon of the harness did not start: ${JSON.stringify(launched.left)}`);
      instance = launched.right;
      const ask = askOf(instance);
      expect(await ask(`(file-exists-p "~/${MARKER}")`)).not.toBe("true");
      expect(existsSync(privateHome)).toBe(true);
      writeFileSync(join(privateHome, MARKER), "the private home\n");
      expect(await ask(`(file-exists-p "~/${MARKER}")`)).toBe("true");
      expect(await ask("(sweep-506-from-init)")).toContain("ERROR");
      // What `launch` handed reached the daemon: its messages went to the file that was named.
      expect(existsSync(logOfTheRow)).toBe(true);
      expect(statSync(logOfTheRow).size).toBeGreaterThan(0);
      await instance.close().run();
      instance = undefined;
      expect(existsSync(`${socketPath}-env`)).toBe(false);
    } finally {
      putBack("HOME", homeOfTheRun);
      putBack("TMPDIR", tmpdirOfTheRun);
      if (instance !== undefined) await instance.close().run();
    }
  }, 90_000);

  test("C-1: the spawn is a recorder: the daemon is GIVEN a private HOME and TMPDIR (the folder of its client) whatever the harness process holds; the folder exists when the daemon is spawned; it is gone after the close", async () => {
    // No daemon is started here: the recorder answers the spawn, makes the socket file so the
    // launch does not wait, and reads what it was given. The teardown is the REAL one.
    const socketPath = join(root, "rec", "s");
    mkdirSync(join(root, "rec"), { recursive: true });
    const privateFolder = `${socketPath}-env`;
    const privateHome = `${socketPath}-env/home`;
    let given: Record<string, string> | undefined;
    let folderAtTheSpawn: boolean | undefined;
    const homeOfTheRun = process.env.HOME;
    const tmpdirOfTheRun = process.env.TMPDIR;
    const answeringClient = {
      eval: (expr: string): TaskEither<TmaxUseError, string> =>
        TaskEither.right<string, TmaxUseError>(expr.trim() === "(+ 1 1)" ? "2" : ""),
    } as unknown as TmaxClient;
    try {
      // The harness process holds other folders (a stand-in for the home of an account), and types nothing else.
      process.env.HOME = account;
      process.env.TMPDIR = root;
      const launched = await TmaxInstance.launch(
        // An environment given to `launch` names the two: the private ones win.
        { socketPath, env: { SWEEP_506_ASKED: "yes", HOME: join(root, "asked-by-a-caller"), TMPDIR: join(root, "asked-too") } },
        {
          spawnDaemon: (spec) => {
            given = spec.env;
            folderAtTheSpawn = existsSync(privateHome) && existsSync(privateFolder);
            writeFileSync(socketPath, "");
            return TaskEither.right(fakeChild());
          },
          // The real client is not asked anything but `(+ 1 1)`: the recorder answers it.
          makeClient: () => answeringClient,
        },
      ).run();
      if (Either.isLeft(launched)) throw new Error(`the launch did not answer: ${JSON.stringify(launched.left)}`);
      expect(given).toBeDefined();
      expect(given!.HOME).toBe(privateHome);
      expect(given!.TMPDIR).toBe(privateFolder);
      expect(given!.TMAX_WORKSPACE_DIR).toBe(`${socketPath}-ws`);
      expect(given!.SWEEP_506_ASKED).toBe("yes");
      expect(folderAtTheSpawn).toBe(true);
      // The real teardown: the private folder of the daemon and of its client goes with the instance.
      await launched.right.close().run();
      expect(existsSync(socketPath)).toBe(false);
      expect(existsSync(privateFolder)).toBe(false);
    } finally {
      putBack("HOME", homeOfTheRun);
      putBack("TMPDIR", tmpdirOfTheRun);
    }
  }, 30_000);

  test("C-4: the embedded instance already runs under an isolated HOME and is not of this piece; the real spawn composes the environment of the daemon in one line", () => {
    const source = (path: string): string => readFileSync(join(import.meta.dir, "..", "..", path), "utf8");
    const embedded = source("tmax-use/src/embedded-instance.ts");
    expect(embedded).toContain('"HOME=${sh(home)} TMAX_SOCKET=${sh(socketPath)} bun ${sh(EMBEDDED_ENTRY)} ${sh(ed.file)}"');
    expect(embedded).toMatch(/const socketPath = join\(home, 'editor\.sock'\)/);
    // The environment of the daemon: what the harness process holds, the socket, and what `launch` hands.
    expect(source("tmax-use/src/instance.ts")).toContain("env: { ...process.env, TMAX_SOCKET: spec.socketPath, ...spec.env },");
  });
});

/** A minimal fake child: a sentinel for the bookkeeping of the teardown. */
function fakeChild(): ChildProcessWithoutNullStreams {
  return { killed: false, kill: () => true } as unknown as ChildProcessWithoutNullStreams;
}
