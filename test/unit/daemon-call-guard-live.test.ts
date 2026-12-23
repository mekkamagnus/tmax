/**
 * @file daemon-call-guard-live.test.ts
 * @description #502 — the guard of the calls of a daemon, through the REAL doors
 *   (`runLauncher`, `runTmaxClient`; `src/main.ts`; `scripts/run-tmax-private.ts`),
 *   a real socket and, where a row needs one, a real daemon.
 *
 *   What stands for what is the user's — nothing real is used, not even as a string:
 *   - the default socket: `/tmp/tmax-<SUDO_UID>/server`, the socket of a uid that has
 *     no account (`test/helpers/default-socket-standin.ts`; the folder is reserved);
 *   - the home of the account and the temp folder of the user: private folders of this
 *     file, named to the door by `test/fixtures/daemon-call-guard-entry.ts`. The home
 *     that stands for the account's holds an init file and a saved workspace made by a
 *     PRIVATE editor: the buffer of a file keeps text that was never saved to it.
 *   Every child gets an environment built here, value by value: never the environment
 *   of this process (a private HOME and TMPDIR always, so that no child reads a startup
 *   file of the account).
 *
 *   The rows that expect a refusal are red while the doors do not call the guard; the
 *   rows "must keep working" are green before and after.
 */

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { DefaultSocketStandIn } from "../helpers/default-socket-standin.ts";
import { TmaxClient } from "../../src/client/rpc-client.ts";
import { GUARDED_FLAGS, NOT_PRIVATE_FLAG, PRIVATE_WAY } from "../../src/cli/daemon-call-guard.ts";
import { launcherGuardedVerbs } from "../helpers/daemon-guard-census.ts";

const REPO = join(import.meta.dir, "..", "..");
const FIXTURE = join(REPO, "test", "fixtures", "daemon-call-guard-entry.ts");
const MAIN = join(REPO, "src", "main.ts");
const SERVER = join(REPO, "src", "server", "server.ts");
const WRAPPER = join(REPO, "scripts", "run-tmax-private.ts");
const PATH = `${join(REPO, "bin")}:${process.env.PATH ?? "/usr/bin:/bin"}`;
const UNSAVED = "UNSAVED TEXT THAT LIVES ONLY IN THE SAVED WORKSPACE";
/** The shell of the wrong call of the night: zsh, which does not split an unquoted variable. Not on every system (the Linux runner of CI has none): the row that needs it says so and skips there. */
const ZSH = process.env.GUARD_TEST_ZSH ?? "/bin/zsh";
const hasZsh = existsSync(ZSH);

/** A private folder for everything this file makes. Removed at the end. */
const root = mkdtempSync(join(tmpdir(), "tmax-502-"));
const P = {
  home: join(root, "home"),
  tmp: join(root, "tmp"),
  /** Stands for the home of the account (an init file, a saved workspace). */
  account: join(root, "account"),
  /** Stands for the temp folder of the user. */
  userTemp: join(root, "usertmp"),
  editorHome: join(root, "editor-home"),
  file: join(root, "note.txt"),
  maker: join(root, "maker"),
  s1: join(root, "s1"),
  s2: join(root, "s2"),
  s3: join(root, "s3"),
  s4: join(root, "s4"),
  s5: join(root, "s5"),
} as const;
const ACCOUNT_WORKSPACE = join(P.account, ".config", "tmax", "workspaces", "default.json");
/** The socket of the wrong call of the night: three settings that are one value. */
const GARBAGE_SOCKET = `TMAX_SOCKET=${root}/s TMPDIR=${root}/t HOME=${root}/h`.slice("TMAX_SOCKET=".length);

for (const folder of [P.home, P.tmp, P.userTemp, P.editorHome, join(P.account, ".config", "tmax", "workspaces")]) {
  mkdirSync(folder, { recursive: true });
}
writeFileSync(P.file, "line one of the file\nline two of the file\n");
writeFileSync(join(P.account, ".config", "tmax", "init.tlisp"), `;; the init file in the home that stands for the account's\n(append-file "${P.account}/init-was-read.log" "READ;")\n`);

const standIn = DefaultSocketStandIn.reserve();

type Env = Record<string, string>;
interface Ran {
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
}
interface Spec {
  readonly door: "launcher" | "client";
  readonly accountHome?: string;
  readonly userTempFolder?: string;
  /** True: the fixture says the system did not name the temp folder of the user. */
  readonly userTempNotKnown?: boolean;
}
type Child = ReturnType<typeof Bun.spawn>;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const quote = (word: string): string => `'${word.replaceAll("'", `'\\''`)}'`;

/** The environment of a bare call: a private HOME and TMPDIR, NO TMAX_SOCKET, and the stand-in for the default socket. */
const bareEnv = (extra: Env = {}): Env => ({ PATH, HOME: P.home, TMPDIR: P.tmp, ...standIn.env(), ...extra });
/** The environment of a private call: the bare one and its own socket. */
const privateEnv = (socket: string, extra: Env = {}): Env => bareEnv({ TMAX_SOCKET: socket, ...extra });
/** The facts of the fixture: private folders stand for the home of the account and the temp folder of the user. */
const fixtureEnv = (env: Env, door: Spec["door"], extra: Partial<Spec> = {}): Env => ({
  ...env,
  TMAX_GUARD_FIXTURE: JSON.stringify({ door, accountHome: P.account, ...extra } satisfies Spec),
});

/** Runs one command to its end (sixty seconds at most) and reads what it printed. */
const runCommand = (command: string[], cwd: string, env: Env): Ran => {
  const [program, ...args] = command;
  if (program === undefined) throw new Error("runCommand: no program was given");
  const ran = spawnSync(program, args, { cwd, env, encoding: "utf8", timeout: 60_000, stdio: ["ignore", "pipe", "pipe"] });
  return { code: ran.status, stdout: ran.stdout ?? "", stderr: ran.stderr ?? "" };
};
/** A program started by this bun (`process.execPath` is the first word). */
const run = (entry: string[], argv: readonly string[], env: Env): Ran =>
  runCommand([process.execPath, ...entry, ...argv], REPO, env);
/** One line in a shell. The shell gets `env` as ITS environment: HOME and TMPDIR are private in it. */
const runShell = (line: string, env: Env): Ran => runCommand([ZSH, "-c", line], root, env);
/** The real door, with the facts of the test. */
const throughDoor = (door: Spec["door"], argv: readonly string[], env: Env, facts: Partial<Spec> = {}): Ran =>
  run([FIXTURE], argv, fixtureEnv(env, door, facts));
/** `src/main.ts` by this bun, with the facts of the system. */
const realEntry = (argv: readonly string[], env: Env): Ran => run([MAIN], argv, env);
/** The two entries a person and an agent really type, with the facts of the system. */
const binTmax = (argv: readonly string[], env: Env, cwd: string = REPO): Ran => runCommand([join(REPO, "bin", "tmax"), ...argv], cwd, env);
const binTmaxclient = (argv: readonly string[], env: Env): Ran => runCommand([join(REPO, "bin", "tmaxclient"), ...argv], REPO, env);

const SETTINGS_NAMED = /^ {2}(TMAX_SOCKET|HOME|TMPDIR|TMAX_WORKSPACE_DIR|TMAX_LOG_PATH|--init-file) /gm;
/** The settings a refusal names, in its order. */
const settingsNamed = (stderr: string): string[] => [...stderr.matchAll(SETTINGS_NAMED)].map((match) => match[1] ?? "");

/** A refusal: exit 1, nothing on stdout, these settings and no other, the private way and the flag, and `words`. */
const expectRefusal = (ran: Ran, settings: string[], words: readonly string[] = []): void => {
  expect(ran.code).toBe(1);
  expect(ran.stdout).toBe("");
  expect(ran.stderr).toContain("tmax: refused");
  expect(settingsNamed(ran.stderr)).toEqual(settings);
  expect(ran.stderr).toContain(PRIVATE_WAY);
  expect(ran.stderr).toContain(NOT_PRIVATE_FLAG);
  for (const word of words) expect(ran.stderr).toContain(word);
};

/** Every file under `folder` with the hash of its content: what "nothing was written" is compared against. */
const treeOf = (folder: string, prefix = ""): string[] => {
  const rows: string[] = [];
  for (const name of readdirSync(folder).sort()) {
    // The transpiler cache of the bun runtime: any bun that starts with a HOME writes
    // there (`Library/Caches` on macOS, `.cache` on Linux — the latter not measured on a
    // Linux machine). It is not something tmax wrote, so it is not in what is compared.
    if (prefix === "" && (name === "Library" || name === ".cache")) continue;
    const path = join(folder, name);
    if (statSync(path).isDirectory()) rows.push(...treeOf(path, `${prefix}${name}/`));
    else rows.push(`${prefix}${name} ${createHash("sha256").update(readFileSync(path)).digest("hex").slice(0, 16)}`);
  }
  return rows;
};

/** Asks the editor on `socket` through a client of this process: the witness of what reached it. */
const ask = async <T>(socket: string, question: (client: TmaxClient) => Promise<T>): Promise<{ readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: string }> => {
  const client = new TmaxClient(socket);
  try {
    await client.connect();
    return { ok: true, value: await question(client) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  } finally {
    client.close();
  }
};
/** Waits until the editor on `socket` answers a ping. */
const waitUntilListening = async (socket: string): Promise<void> => {
  for (let look = 0; look < 100; look++) {
    const ping = await ask(socket, (client) => client.ping());
    if (ping.ok && ping.value) return;
    await sleep(200);
  }
  throw new Error(`no editor answered on ${socket}`);
};

/** Ends a child of this file: SIGTERM, then SIGKILL when it is still there after five seconds. */
const endChild = async (child: Child): Promise<void> => {
  try {
    child.kill("SIGTERM");
    const ended = await Promise.race([child.exited.then(() => true), sleep(5_000).then(() => false)]);
    if (!ended) {
      child.kill("SIGKILL");
      await child.exited;
    }
  } catch {
    /* gone already */
  }
};

/** Stops a daemon this file started: by the pid in the lock beside `socket`, only when that lock names `socket` (the lock is in a folder this file reserved or made). */
const stopDaemonAt = (socket: string): void => {
  const lockPath = `${socket}.lock`;
  if (!existsSync(lockPath)) return;
  const lock = JSON.parse(readFileSync(lockPath, "utf8")) as { pid?: unknown; socketPath?: unknown };
  if (lock.socketPath !== socket || typeof lock.pid !== "number") return;
  try {
    process.kill(lock.pid, "SIGKILL");
  } catch {
    /* gone already */
  }
  for (const path of [socket, lockPath]) rmSync(path, { force: true });
};

/** The body of a row that could wrongly start a daemon on `socket` (while the doors are not
 *  guarded): the daemon is stopped even when an assertion of the row throws. A stop written
 *  after the assertions never runs on a red row — and that is when it is needed. */
const cleaned = (socket: string, body: () => void | Promise<void>) => async (): Promise<void> => {
  try {
    await body();
  } finally {
    stopDaemonAt(socket);
  }
};

/** Ends every daemon this file could have left, found by WHAT IT IS: a server of this
 *  repository whose HOME is under the private folder of this file. The pids it ended. A
 *  lock file cannot be the only witness: a daemon whose socket file was removed keeps
 *  running, and no lock names it then. */
const killLeftoverDaemons = (): string[] => {
  const ended: string[] = [];
  const of = (args: string[]): string => Buffer.from(Bun.spawnSync(["/bin/ps", ...args], { stdout: "pipe" }).stdout).toString();
  for (const row of of(["-axo", "pid=,command="]).split("\n")) {
    if (!row.includes(SERVER)) continue;
    const pid = Number(row.trim().split(/\s+/, 1)[0]);
    if (!Number.isInteger(pid) || pid === process.pid) continue;
    if (!of(["eww", "-o", "command=", "-p", String(pid)]).includes(`HOME=${root}/`)) continue;
    try {
      process.kill(pid, "SIGKILL");
      ended.push(String(pid));
    } catch {
      /* gone already */
    }
  }
  return ended;
};

/** Starts the server's own entry on `socket` (no door is involved), waits until it answers. */
const startServer = async (socket: string, home: string, extra: Env = {}): Promise<Child> => {
  const child = Bun.spawn([process.execPath, SERVER], {
    env: { PATH, HOME: home, TMPDIR: P.tmp, TMAX_SOCKET: socket, ...extra },
    cwd: REPO, stdin: "ignore", stdout: "ignore", stderr: "ignore",
  });
  await waitUntilListening(socket);
  return child;
};

/** Makes the saved workspace of the home that stands for the account's, the way a PRIVATE editor does: it opens the file, gets text it never saves to it, and its autosave writes the workspace. */
const makeSavedWorkspace = async (): Promise<void> => {
  const child = await startServer(P.maker, P.account, { TMAX_WORKSPACE_AUTOSAVE_MS: "1000" });
  try {
    const opened = await ask(P.maker, async (client) => {
      // #504 (SPEC-504): a daemon which no frame ever connected to writes no saved workspace. The
      // private editor this stands for has a person at a terminal: its frame is connected first.
      await client.sendRequest("connect-frame", { clientType: "tui", clientName: "tmax-tui" });
      await client.openFile(P.file, { wait: false });
      return client.sendRequest("insert", { text: UNSAVED });
    });
    if (!opened.ok) throw new Error(`the private editor did not take the text: ${opened.error}`);
    for (let look = 0; look < 60; look++) {
      if (existsSync(ACCOUNT_WORKSPACE) && readFileSync(ACCOUNT_WORKSPACE, "utf8").includes(UNSAVED)) break;
      await sleep(250);
    }
  } finally {
    await endChild(child);
    stopDaemonAt(P.maker);
  }
  if (!readFileSync(ACCOUNT_WORKSPACE, "utf8").includes(UNSAVED)) throw new Error("the stand-in is not ready: its saved workspace does not hold the unsaved text");
};

/** The editor that owns the default socket, with the file open in it. */
let editor: Child | undefined;
const startEditorOnDefaultSocket = async (): Promise<void> => {
  editor = await startServer(standIn.socket, P.editorHome, { TMAX_WORKSPACE_AUTOSAVE_MS: "2147483647" });
  const opened = await ask(standIn.socket, (client) => client.openFile(P.file, { wait: false }));
  if (!opened.ok) throw new Error(`the stand-in editor did not open the file: ${opened.error}`);
};
const stopEditor = async (): Promise<void> => {
  const child = editor;
  editor = undefined;
  if (child === undefined) return;
  await endChild(child);
  // Whatever a daemon that did not end leaves in the reserved folder (its socket, its lock).
  standIn.clear();
};
const textOfEditor = async (): Promise<string> => {
  const answer = await ask(standIn.socket, (client) => client.eval("(buffer-text)"));
  if (!answer.ok) throw new Error(`the stand-in editor did not answer: ${answer.error}`);
  return String(answer.value);
};

afterAll(async () => {
  // The order matters: this process's child first, then any daemon a row left.
  await stopEditor();
  for (const socket of [P.s1, P.s2, P.s3, P.s4, P.s5, GARBAGE_SOCKET, standIn.socket]) stopDaemonAt(socket);
  const ended = killLeftoverDaemons();
  if (ended.length > 0) console.error(`daemon-call-guard-live: daemons a row left were ended: ${ended.join(", ")}`);
  rmSync(root, { recursive: true, force: true });
  standIn.release();
});

describe("#502: a daemon call without private settings is refused before anything starts", () => {
  beforeAll(makeSavedWorkspace, { timeout: 60_000 });

  test("C-2: a bare `tmax -e` while nobody holds the default socket is refused: no socket file, no lock, no daemon, nothing that is tmax's under the HOME", cleaned(standIn.socket, () => {
    expect(readdirSync(standIn.dir)).toEqual([]);
    const before = treeOf(P.home);
    expectRefusal(throughDoor("launcher", ["-e", "(+ 1 2)"], bareEnv()), ["TMAX_SOCKET"], [standIn.socket]);
    expectRefusal(realEntry(["-e", "(+ 1 2)"], bareEnv()), ["TMAX_SOCKET"], [standIn.socket]);
    // The entry a person or an agent really types.
    expectRefusal(binTmax(["-e", "(+ 1 2)"], bareEnv()), ["TMAX_SOCKET"], [standIn.socket]);
    expect(readdirSync(standIn.dir)).toEqual([]);
    expect(treeOf(P.home)).toEqual(before);
    expect(realEntry(["--ping"], bareEnv()).code).toBe(1);
  }), 60_000);

  test("C-3: the wrong call of the night (three settings through one shell variable) is refused; the home it names is not written; no daemon", cleaned(GARBAGE_SOCKET, () => {
    expect(readFileSync(ACCOUNT_WORKSPACE, "utf8").includes(UNSAVED)).toBe(true);
    const before = treeOf(P.account);
    // The shell of the wrong call inherits a HOME and a TMPDIR: private folders that stand for the user's own.
    const inherited = { PATH, HOME: P.account, TMPDIR: P.userTemp };
    const facts = { userTempFolder: P.userTemp };
    // What zsh handed to tmax that night, given as an environment (a program that gives its settings to another):
    // the row holds on every system.
    const asGiven = run([FIXTURE], ["-e", "(+ 1 2)"], { ...fixtureEnv(inherited, "launcher", facts), TMAX_SOCKET: GARBAGE_SOCKET });
    expectRefusal(asGiven, ["TMAX_SOCKET", "HOME", "TMPDIR"], ["carries more than one setting", "is the home of your account", "is the temp folder of your user"]);
    if (hasZsh) {
      const line = `E=${JSON.stringify(`TMAX_SOCKET=${GARBAGE_SOCKET}`)}; env $E ${quote(process.execPath)} ${quote(FIXTURE)} -e '(+ 1 2)'`;
      const ran = runShell(line, fixtureEnv(inherited, "launcher", facts));
      expectRefusal(ran, ["TMAX_SOCKET", "HOME", "TMPDIR"], ["carries more than one setting", "is the home of your account", "is the temp folder of your user"]);
    }
    expect(existsSync(GARBAGE_SOCKET)).toBe(false);
    expect(existsSync(`${GARBAGE_SOCKET}.lock`)).toBe(false);
    expect(treeOf(P.account)).toEqual(before);
  }), 60_000);

  test("C-4: a call whose HOME is the home of the account is refused, whatever its socket", cleaned(P.s4, () => {
    expectRefusal(throughDoor("launcher", ["-e", "(+ 1 2)"], privateEnv(P.s4, { HOME: P.account })), ["HOME"], [P.account]);
    expect(existsSync(P.s4)).toBe(false);
  }), 60_000);

  test("C-5: a call whose TMPDIR is missing, is the temp folder of the user, or is the temp folder of the system is refused", cleaned(P.s5, () => {
    const noTmp: Env = { PATH, HOME: P.home, TMAX_SOCKET: P.s5, ...standIn.env() };
    expectRefusal(throughDoor("launcher", ["-e", "(+ 1 2)"], noTmp), ["TMPDIR"], ["is not set"]);
    expectRefusal(throughDoor("launcher", ["-e", "(+ 1 2)"], privateEnv(P.s5, { TMPDIR: P.userTemp }), { userTempFolder: P.userTemp }), ["TMPDIR"], [P.userTemp]);
    expectRefusal(throughDoor("launcher", ["-e", "(+ 1 2)"], privateEnv(P.s5, { TMPDIR: "/tmp" })), ["TMPDIR"], ["/tmp"]);
    expect(existsSync(P.s5)).toBe(false);
  }), 60_000);

  describe("while an editor owns the default socket", () => {
    beforeAll(startEditorOnDefaultSocket, { timeout: 60_000 });
    afterAll(stopEditor);

    test("C-1: a bare `tmax -e`, a bare `--insert` and a bare `--capture` are refused; nothing reaches the editor; its screen is not printed", async () => {
      expect(await textOfEditor()).toContain("line one of the file");
      // The witness proves that it can see an insert: one sent by this process, outside the doors.
      await ask(standIn.socket, (client) => client.sendRequest("insert", { text: "FROM-THE-ORACLE" }));
      expect(await textOfEditor()).toContain("FROM-THE-ORACLE");

      expectRefusal(throughDoor("launcher", ["-e", '(buffer-insert "FROM-THE-REFUSED-CALL")'], bareEnv()), ["TMAX_SOCKET"]);
      expectRefusal(throughDoor("client", ["--insert", "FROM-THE-REFUSED-CALL"], bareEnv()), ["TMAX_SOCKET"]);
      expectRefusal(throughDoor("client", ["--capture"], bareEnv()), ["TMAX_SOCKET"]);
      expectRefusal(throughDoor("launcher", ["--capture"], bareEnv()), ["TMAX_SOCKET"]);
      expectRefusal(binTmaxclient(["--capture"], bareEnv()), ["TMAX_SOCKET"]);
      const captured = realEntry(["--capture"], bareEnv());
      expect(captured.code).toBe(1);
      expect(captured.stdout).toBe("");

      expect(await textOfEditor()).not.toContain("FROM-THE-REFUSED-CALL");
      expect(await textOfEditor()).toContain("FROM-THE-ORACLE");
    }, 90_000);

    test("C-8a: `tmax <file>` still opens the file in the editor that owns the default socket, with no setting at all", async () => {
      // A file the editor does not have open yet: the witness is that it gets it.
      const second = join(root, "second.txt");
      writeFileSync(second, "a second file\n");
      const child = Bun.spawn([process.execPath, FIXTURE, second], {
        env: fixtureEnv(bareEnv(), "launcher"), cwd: REPO, stdin: "ignore", stdout: "ignore", stderr: "ignore",
      });
      let opened = false;
      try {
        // `tmax <file>` opens the file through the daemon, then waits for its buffer to close.
        for (let look = 0; look < 80 && !opened; look++) {
          const listed = await ask(standIn.socket, (client) => client.eval("(buffer-list)"));
          opened = listed.ok && JSON.stringify(listed.value).includes(basename(second));
          if (!opened) await sleep(250);
        }
      } finally {
        await endChild(child);
      }
      expect(opened).toBe(true);
    }, 90_000);

    test("C-9d: `--status` with no setting answers as before", () => {
      const ran = throughDoor("client", ["--status"], bareEnv());
      expect(ran.code).toBe(0);
      expect(ran.stdout).toContain("tmax running");
    }, 30_000);
  });

  test("C-8b: `tmax <file>` with no daemon still takes the route of the embedded editor", () => {
    const ran = throughDoor("launcher", [P.file], bareEnv());
    expect(ran.code).toBe(0);
    expect(ran.stdout).toContain("ROUTE=embedded");
  }, 30_000);

  test("C-9a, C-9b, C-9c: `--ping` starts nothing; `--help` and `--version` answer with no setting at all", () => {
    expect(realEntry(["--ping"], bareEnv()).code).toBe(1);
    expect(readdirSync(standIn.dir)).toEqual([]);
    const help = realEntry(["--help"], bareEnv());
    expect(help.code).toBe(0);
    expect(help.stdout).toContain("Usage:");
    expect(realEntry(["--version"], bareEnv()).code).toBe(0);
    const clientHelp = throughDoor("client", ["--help"], bareEnv());
    expect(clientHelp.code).toBe(0);
    expect(clientHelp.stdout).toContain("tmaxclient - Client for tmax server");
  }, 30_000);

  test("C-10: the usage of the two doors names the flag", () => {
    expect(realEntry(["--help"], bareEnv()).stdout).toContain(NOT_PRIVATE_FLAG);
    expect(throughDoor("client", ["--help"], bareEnv()).stdout).toContain(NOT_PRIVATE_FLAG);
  }, 30_000);

  test("C-6a, C-6b: a call with the three private settings is admitted, by the environment and with the socket given by -s", () => {
    expect(throughDoor("launcher", ["-e", "(+ 1 2)"], privateEnv(P.s2)).stdout.trim()).toBe("3");
    // No TMAX_SOCKET in any of these: the socket of the call is the one `-s` (or `--socket`) names.
    expect(throughDoor("client", ["-s", P.s2, "--eval", "(+ 1 2)"], bareEnv()).stdout.trim()).toBe("3");
    expect(throughDoor("client", ["--socket", P.s2, "--eval", "(+ 1 2)"], bareEnv()).stdout.trim()).toBe("3");
    expect(binTmaxclient(["-s", P.s2, "--eval", "(+ 1 2)"], bareEnv()).stdout.trim()).toBe("3");
    expect(binTmaxclient(["--socket", P.s2, "--eval", "(+ 1 2)"], bareEnv()).stdout.trim()).toBe("3");
  }, 60_000);

  test("C-19: the socket judged is the socket the client uses: --socket replaces -s, in both orders, through bin/tmaxclient", () => {
    // The daemon of C-6 listens on P.s2. A private `-s` and `--socket` naming the default socket: the call would go to the default socket.
    expectRefusal(binTmaxclient(["-s", P.s2, "--socket", standIn.socket, "--eval", "(+ 1 2)"], bareEnv()), ["TMAX_SOCKET"], [standIn.socket]);
    // `-s` naming the default socket and a private `--socket`: the call goes to the private one and is admitted.
    expect(binTmaxclient(["-s", standIn.socket, "--socket", P.s2, "--eval", "(+ 1 2)"], bareEnv()).stdout.trim()).toBe("3");
    // `-s` alone, naming the default socket.
    expectRefusal(binTmaxclient(["-s", standIn.socket, "--eval", "(+ 1 2)"], bareEnv()), ["TMAX_SOCKET"], [standIn.socket]);
  }, 60_000);

  test("C-19: on the launcher's door the socket judged is the launcher's own (TMAX_SOCKET, else the default): the launcher has no -s and no --socket", cleaned(standIn.socket, () => {
    expect(readdirSync(standIn.dir)).toEqual([]);
    // A `-s` typed to the launcher names nothing: with no TMAX_SOCKET the call is a bare one,
    // refused by the launcher — before its parser, before anything starts.
    expectRefusal(throughDoor("launcher", ["-s", P.s3, "-e", "(+ 1 2)"], bareEnv()), ["TMAX_SOCKET"], [standIn.socket]);
    expectRefusal(throughDoor("launcher", ["--socket", P.s3, "-e", "(+ 1 2)"], bareEnv()), ["TMAX_SOCKET"], [standIn.socket]);
    expect(readdirSync(standIn.dir)).toEqual([]);
    expect(realEntry(["--ping"], bareEnv()).code).toBe(1);
    // On the pass-through the client's door judges the first `-s`: the one the launcher puts
    // there. No TMAX_SOCKET: that is the default socket — refused, and nothing starts.
    expectRefusal(binTmax(["-s", P.s3, "--capture"], bareEnv()), ["TMAX_SOCKET"], [standIn.socket]);
    expect(readdirSync(standIn.dir)).toEqual([]);
    // With a private TMAX_SOCKET the call goes to the private socket (the daemon of C-6 is on
    // P.s2): the `-s` typed after the name of the default socket names nothing there. Admitted.
    const admitted = binTmax(["-s", standIn.socket, "--capture"], privateEnv(P.s2));
    expect(admitted.code).toBe(0);
    expect(admitted.stderr).not.toContain("tmax: refused");
    expect(readdirSync(standIn.dir)).toEqual([]);
  }), 90_000);

  test("C-20: a guarded verb after `--` is judged on both doors (the parsers of the doors read a verb wherever it stands)", () => {
    expectRefusal(throughDoor("client", ["-n", "--", "--eval", "(+ 40 2)"], bareEnv()), ["TMAX_SOCKET"]);
    expectRefusal(throughDoor("client", ["--", "--insert-stdin"], bareEnv()), ["TMAX_SOCKET"]);
    expectRefusal(throughDoor("launcher", ["--", "--list-buffers"], bareEnv()), ["TMAX_SOCKET"]);
    expectRefusal(throughDoor("launcher", ["--", "--last-error"], bareEnv()), ["TMAX_SOCKET"]);
    expect(readdirSync(standIn.dir)).toEqual([]);
  }, 60_000);

  test("C-21: a private HOME does not make private a TMAX_WORKSPACE_DIR, a TMAX_LOG_PATH or an --init-file inside the home of the account (the daemon takes the first two from their setting, not from HOME, and runs the third as it is given)", cleaned(P.s4, () => {
    const workspaces = join(P.account, ".config", "tmax", "workspaces");
    expectRefusal(throughDoor("launcher", ["-e", "(+ 1 2)"], privateEnv(P.s4, { TMAX_WORKSPACE_DIR: workspaces })), ["TMAX_WORKSPACE_DIR"], [workspaces, "saved workspaces"]);
    expectRefusal(throughDoor("client", ["-s", P.s4, "--eval", "(+ 1 2)"], privateEnv(P.s4, { TMAX_LOG_PATH: join(P.account, ".config", "tmax", "messages.log") })), ["TMAX_LOG_PATH"], ["log"]);
    // The init file the launcher hands to the daemon it starts. (Through the fixture only: to the
    // real entries the system names the REAL home of the account, and this stand-in is not in it.)
    const initFile = join(P.account, ".config", "tmax", "init.tlisp");
    expectRefusal(throughDoor("launcher", ["--init-file", initFile, "-e", "(+ 1 2)"], privateEnv(P.s4)), ["--init-file"], [initFile, "init file"]);
    expect(existsSync(P.s4)).toBe(false);
    // The same three in a private folder: admitted (the private init file is read: it is the one of the row).
    // The private init file. A daemon stops reading an init file at its first error, and `setq`
    // on a symbol that does not exist is one (measured): the mark is a `defvar`.
    const privateInit = join(P.home, "init.tlisp");
    writeFileSync(privateInit, "(defvar guard-502-init-was-read 7)\n");
    const privatePlaces = privateEnv(P.s4, { TMAX_WORKSPACE_DIR: join(P.home, "ws"), TMAX_LOG_PATH: join(P.home, "log") });
    expect(throughDoor("launcher", ["-e", "(+ 1 2)"], privatePlaces).stdout.trim()).toBe("3");
    // A daemon reads its init file when it starts: the next call must start one.
    stopDaemonAt(P.s4);
    expect(existsSync(P.s4)).toBe(false);
    expect(throughDoor("launcher", ["--init-file", privateInit, "-e", "guard-502-init-was-read"], privatePlaces).stdout.trim()).toBe("7");
  }), 90_000);

  test("C-21: an EMPTY TMAX_WORKSPACE_DIR is not set for the guard and for the daemon alike: the call is admitted, and the workspace file of the real daemon lands under its HOME, not in its working folder", cleaned(P.s4, async () => {
    const inTheWorkingFolder = join(REPO, "default.json");
    const underTheHome = join(P.home, ".config", "tmax", "workspaces", "default.json");
    try {
      expect(existsSync(inTheWorkingFolder)).toBe(false);
      rmSync(underTheHome, { force: true });
      const asGiven = privateEnv(P.s4, { TMAX_WORKSPACE_DIR: "" });
      const ran = throughDoor("launcher", ["-e", "(+ 1 2)"], asGiven);
      expect(ran.stdout.trim()).toBe("3");
      expect(ran.stderr).not.toContain("tmax: refused");
      // A daemon keeps a workspace once a file is open in it (as in the proof of step a).
      const opened = throughDoor("client", ["-n", P.file], asGiven);
      expect(opened.stderr).not.toContain("tmax: refused");
      expect(opened.code).toBe(0);
      // The daemon writes its workspaces when it is asked to stop (the pid is read from the lock of this row's socket).
      const lock = JSON.parse(readFileSync(`${P.s4}.lock`, "utf8")) as { pid?: unknown; socketPath?: unknown };
      expect(lock.socketPath).toBe(P.s4);
      if (typeof lock.pid !== "number") throw new Error("no pid in the lock of the row");
      process.kill(lock.pid, "SIGTERM");
      for (let look = 0; look < 40; look++) {
        const gone = await ask(P.s4, (client) => client.ping()).then((answer) => !answer.ok);
        if (gone) break;
        await sleep(250);
      }
      // The message of the row says what is under the HOME when the file is not there.
      expect(existsSync(underTheHome), `under the HOME of the row: ${treeOf(P.home).join(" | ") || "(nothing)"}`).toBe(true);
      expect(existsSync(inTheWorkingFolder)).toBe(false);
    } finally {
      // On the reader that took "" for a folder, the file fell here: it is not left in the project.
      rmSync(inTheWorkingFolder, { force: true });
    }
  }), 90_000);

  test("C-21: a RELATIVE name is refused for every place a call names — the daemon of the source tree reads one against the root of the repository, not against the working folder of the caller; nothing is written there", cleaned(P.s4, () => {
    const inTheRepository = [join(REPO, "ws"), join(REPO, "home"), join(REPO, "tmp"), join(REPO, "log")];
    try {
      for (const path of inTheRepository) expect(existsSync(path)).toBe(false);
      // A relative HOME and a relative TMPDIR: built word by word (no private HOME here on purpose).
      // These two children run in the private folder of the test: the bun RUNTIME itself puts its
      // cache under whatever HOME it is given, and that is not something tmax wrote.
      const relativeHome: Env = { PATH, HOME: "home", TMPDIR: P.tmp, TMAX_SOCKET: P.s4, ...standIn.env() };
      const relativeTmp: Env = { PATH, HOME: P.home, TMPDIR: "tmp", TMAX_SOCKET: P.s4, ...standIn.env() };
      expectRefusal(binTmax(["-e", "(+ 1 2)"], relativeHome, root), ["HOME"], ["relative"]);
      expectRefusal(binTmax(["-e", "(+ 1 2)"], relativeTmp, root), ["TMPDIR"], ["relative"]);
      // A relative socket too: the client of the source tree would seek it in one folder and its daemon listen in another.
      const relativeSocket: Env = { PATH, HOME: P.home, TMPDIR: P.tmp, TMAX_SOCKET: "s", ...standIn.env() };
      expectRefusal(binTmax(["-e", "(+ 1 2)"], relativeSocket, root), ["TMAX_SOCKET"], ["relative"]);
      // The three places the daemon takes as they are given: on the guard that admitted a relative name,
      // the daemon of the source tree wrote them under the root of the repository (its working folder).
      expectRefusal(binTmax(["-e", "(+ 1 2)"], privateEnv(P.s4, { TMAX_WORKSPACE_DIR: "ws" })), ["TMAX_WORKSPACE_DIR"], ["relative"]);
      expectRefusal(binTmax(["-e", "(+ 1 2)"], privateEnv(P.s4, { TMAX_LOG_PATH: "log" })), ["TMAX_LOG_PATH"], ["relative"]);
      expectRefusal(binTmax(["--init-file", "init.tlisp", "-e", "(+ 1 2)"], privateEnv(P.s4)), ["--init-file"], ["relative"]);
      expect(existsSync(P.s4)).toBe(false);
      expect(readdirSync(standIn.dir)).toEqual([]);
      for (const path of inTheRepository) expect(existsSync(path)).toBe(false);
    } finally {
      // On the guard that admitted them, the daemon of the old code wrote these under the root of the repository.
      for (const path of inTheRepository) rmSync(path, { recursive: true, force: true });
    }
  }), 90_000);

  test("C-18: --workspace NAME and -w new:NAME are guarded like -w NAME — bare refused through bin/tmax; with the flag admitted", cleaned(standIn.socket, async () => {
    expect(readdirSync(standIn.dir)).toEqual([]);
    expectRefusal(binTmax(["--workspace", "guard502", "-t"], bareEnv()), ["TMAX_SOCKET"], [standIn.socket]);
    expectRefusal(binTmax(["--workspace", "new:guard502", "-t"], bareEnv()), ["TMAX_SOCKET"], [standIn.socket]);
    expectRefusal(binTmax(["-w", "new:guard502", "-t"], bareEnv()), ["TMAX_SOCKET"], [standIn.socket]);
    expect(readdirSync(standIn.dir)).toEqual([]);
    // With the flag, a private HOME and TMPDIR, and the stand-in socket as TMAX_SOCKET (never the HOME of the
    // account): the launcher starts a daemon there, creates the workspace, and would attach a TUI — which
    // ends at once without a terminal.
    const person = privateEnv(standIn.socket);
    for (const argv of [[NOT_PRIVATE_FLAG, "--workspace", "new:guard502", "-t"], [NOT_PRIVATE_FLAG, "-w", "new:guard502", "-t"]]) {
      const child = Bun.spawn([join(REPO, "bin", "tmax"), ...argv], { env: person, cwd: REPO, stdin: "ignore", stdout: "ignore", stderr: "pipe" });
      const said = await Promise.race([new Response(child.stderr).text(), sleep(15_000).then(() => "still running")]);
      try { child.kill("SIGKILL"); } catch { /* gone already */ }
      expect(said).not.toBe("still running");
      expect(said).not.toContain("tmax: refused");
    }
    // The workspace was made in the daemon of the stand-in socket.
    const listed = binTmaxclient(["--workspaces"], person);
    expect(listed.code).toBe(0);
    expect(listed.stdout).toContain("guard502");
    stopDaemonAt(standIn.socket);
    expect(readdirSync(standIn.dir)).toEqual([]);
  }), 120_000);

  test("C-22: when the system does not name the temp folder of the user, a private TMPDIR cannot be judged: refused, and said so", () => {
    expectRefusal(throughDoor("launcher", ["-e", "(+ 1 2)"], privateEnv(P.s5), { userTempNotKnown: true }), ["TMPDIR"], ["cannot be judged"]);
    expect(existsSync(P.s5)).toBe(false);
  }, 60_000);

  test("C-6c, C-5d: through `src/main.ts` itself, with what the system says: a private call is admitted", () => {
    expect(realEntry(["-e", "(+ 1 2)"], privateEnv(P.s3)).stdout.trim()).toBe("3");
    expect(realEntry(["-e", "(+ 1 2)"], privateEnv(P.s5)).stdout.trim()).toBe("3");
  }, 60_000);

  test("C-12: `scripts/run-tmax-private.ts` is admitted", () => {
    const ran = run([WRAPPER], ["-e", "(+ 1 2)"], { PATH, HOME: P.home, TMPDIR: P.tmp });
    expect(ran.stderr).toBe("");
    expect(ran.stdout.trim()).toBe("3");
  }, 60_000);

  test("C-11: on the real doors, EVERY guarded verb is refused when the call is bare, and by the one judgement (the socket named, nothing else)", () => {
    const launcherVerbs = launcherGuardedVerbs(readFileSync(join(REPO, "src", "cli", "launcher.ts"), "utf8"));
    // #505: --stop is one of them on both doors now (14 of the launcher, 19 of the client).
    // Piece 3 of #811: --agent-report is one of them on both doors (the launcher hands it to the client and
    // starts nothing).
    expect(launcherVerbs.length).toBe(14);
    const withArgument: Record<string, string[]> = { "-e": ["-e", "(+ 1 2)"], "--workspace-kill": ["--workspace-kill", "x"], "-w": ["-w", "x"], "--workspace": ["--workspace", "x"] };
    for (const verb of launcherVerbs) {
      expectRefusal(throughDoor("launcher", withArgument[verb] ?? [verb], bareEnv()), ["TMAX_SOCKET"], [standIn.socket]);
    }
    expect(GUARDED_FLAGS.size).toBe(19);
    for (const verb of GUARDED_FLAGS) {
      expectRefusal(throughDoor("client", [verb, "x"], bareEnv()), ["TMAX_SOCKET"], [standIn.socket]);
    }
    expect(readdirSync(standIn.dir)).toEqual([]);
  }, 120_000);

  test("C-7a, C-7b, C-7c, C-15: --not-private admits a guarded call on both doors, reaches the daemon the launcher starts, and changes nothing on a free one", async () => {
    // Nobody holds the default socket: the person's call starts the editor there, as it did before the guard.
    expect(readdirSync(standIn.dir)).toEqual([]);
    // `--daemon` with the flag takes the route of the daemon (the fixture stops there: no editor is started).
    expect(throughDoor("launcher", [NOT_PRIVATE_FLAG, "--daemon"], bareEnv()).stdout).toContain("ROUTE=daemon");
    expect(throughDoor("launcher", [NOT_PRIVATE_FLAG, "-e", "(+ 1 2)"], bareEnv()).stdout.trim()).toBe("3");
    expect(throughDoor("client", [NOT_PRIVATE_FLAG, "--eval", "(+ 40 2)"], bareEnv()).stdout.trim()).toBe("42");
    // C-15: the daemon the launcher started for the call carries the flag on its command line
    // (the source tree starts `bun server.ts`; the compiled binary starts `tmax --daemon`).
    const lock = JSON.parse(readFileSync(`${standIn.socket}.lock`, "utf8")) as { pid?: unknown };
    const command = spawnSync("/bin/ps", ["-o", "command=", "-p", String(lock.pid)], { encoding: "utf8" }).stdout;
    expect(command).toContain(NOT_PRIVATE_FLAG);
    expect(command).toContain("server.ts");
    // C-18: `-w` starts a daemon too; with the flag it is admitted: the launcher goes on
    // (the daemon is up; it would attach a TUI, which ends at once without a terminal).
    const workspace = Bun.spawn([process.execPath, FIXTURE, NOT_PRIVATE_FLAG, "-w", "guard502"], { env: fixtureEnv(bareEnv(), "launcher"), cwd: REPO, stdin: "ignore", stdout: "ignore", stderr: "pipe" });
    const said = await Promise.race([new Response(workspace.stderr).text(), sleep(15_000).then(() => "still running")]);
    try { workspace.kill("SIGKILL"); } catch { /* gone already */ }
    expect(said).not.toBe("still running");
    expect(said).not.toContain("tmax: refused");
    stopDaemonAt(standIn.socket);
    expect(throughDoor("launcher", [NOT_PRIVATE_FLAG, "--ping"], bareEnv()).code).toBe(1);
  }, 60_000);

  test("C-7, C-18: --not-private through the real entries themselves (bin/tmax, bin/tmaxclient, src/main.ts), on the stand-in for the default socket with a private HOME and TMPDIR — never the HOME of the account", cleaned(standIn.socket, async () => {
    // With the flag a call starts a real daemon: it gets a private HOME here.
    const person = privateEnv(standIn.socket);
    expect(readdirSync(standIn.dir)).toEqual([]);
    // Without the flag the same calls are refused: that socket is the default one there.
    expectRefusal(binTmax(["-e", "(+ 1 2)"], person), ["TMAX_SOCKET"], [standIn.socket]);
    expectRefusal(binTmaxclient(["--eval", "(+ 40 2)"], person), ["TMAX_SOCKET"], [standIn.socket]);
    expectRefusal(realEntry(["-w", "guard502"], person), ["TMAX_SOCKET"], [standIn.socket]);
    expect(readdirSync(standIn.dir)).toEqual([]);
    // With the flag: admitted, by each real entry (`-w` attaches a TUI, which ends at once without a terminal).
    // `--test` first, while nobody holds the socket: this call starts the daemon, and the flag must be on the
    // command line of THAT daemon (the route of `--test` has its own call of the starter; the mutation run
    // found that no row looked at it). A test file that is not there ends the run at once.
    const tested = binTmax([NOT_PRIVATE_FLAG, "--test", join(root, "no-such.test.tlisp")], person);
    expect(tested.stderr).not.toContain("tmax: refused");
    expect(tested.code).toBe(2);
    const testLock = JSON.parse(readFileSync(`${standIn.socket}.lock`, "utf8")) as { pid?: unknown; socketPath?: unknown };
    expect(testLock.socketPath).toBe(standIn.socket);
    const testDaemon = spawnSync("/bin/ps", ["-o", "command=", "-p", String(testLock.pid)], { encoding: "utf8" }).stdout;
    expect(testDaemon).toContain(NOT_PRIVATE_FLAG);
    expect(binTmax([NOT_PRIVATE_FLAG, "-e", "(+ 1 2)"], person).stdout.trim()).toBe("3");
    expect(binTmaxclient([NOT_PRIVATE_FLAG, "--eval", "(+ 40 2)"], person).stdout.trim()).toBe("42");
    expect(realEntry([NOT_PRIVATE_FLAG, "--ping"], person).code).toBe(0);
    // The diagnostic pass-through: the launcher hands the flag on to the client's door, which judges the call again.
    const captured = binTmax([NOT_PRIVATE_FLAG, "--capture"], person);
    expect(captured.code).toBe(0);
    expect(captured.stderr).not.toContain("tmax: refused");
    expect(captured.stdout.length).toBeGreaterThan(0);
    const workspace = Bun.spawn([join(REPO, "bin", "tmax"), NOT_PRIVATE_FLAG, "-w", "guard502"], { env: person, cwd: REPO, stdin: "ignore", stdout: "ignore", stderr: "pipe" });
    const said = await Promise.race([new Response(workspace.stderr).text(), sleep(15_000).then(() => "still running")]);
    try { workspace.kill("SIGKILL"); } catch { /* gone already */ }
    expect(said).not.toBe("still running");
    expect(said).not.toContain("tmax: refused");
    stopDaemonAt(standIn.socket);
    expect(readdirSync(standIn.dir)).toEqual([]);
  }), 120_000);

  test("C-19: a --socket typed to bin/tmax stands behind the -s the launcher puts first — the client judges that one; through src/main.ts too", () => {
    // A private TMAX_SOCKET (the daemon of C-6 listens there) and the typed name of the default socket:
    // the launcher admits, the client's door refuses — the socket alone is named; nothing reaches the default socket.
    expectRefusal(binTmax(["--socket", standIn.socket, "--capture"], privateEnv(P.s2)), ["TMAX_SOCKET"], [standIn.socket]);
    expectRefusal(realEntry(["--socket", standIn.socket, "--capture"], privateEnv(P.s2)), ["TMAX_SOCKET"], [standIn.socket]);
    // The other way round: TMAX_SOCKET names the default socket and the typed name is private: refused by the launcher.
    expectRefusal(binTmax(["--socket", P.s2, "--capture"], privateEnv(standIn.socket)), ["TMAX_SOCKET"], [standIn.socket]);
    // No `--socket` typed: the capture comes from the private socket.
    expect(binTmax(["--capture"], privateEnv(P.s2)).code).toBe(0);
    expect(readdirSync(standIn.dir)).toEqual([]);
  }, 90_000);
});
