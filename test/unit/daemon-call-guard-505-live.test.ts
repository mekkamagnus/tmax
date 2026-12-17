/**
 * @file daemon-call-guard-505-live.test.ts
 * @description #505 — `--stop` and `--workspace-new` through the REAL entries (`bin/tmax`,
 *   `bin/tmaxclient`), a real socket and a real daemon, with what the system really says.
 *
 *   What stands for what is the user's — nothing real is used, not even as a string:
 *   - the default socket: `/tmp/tmax-<SUDO_UID>/server`, the socket of a uid that has no
 *     account (`test/helpers/default-socket-standin.ts`; the folder is reserved);
 *   - the home of the account and the temp folder of the user: private folders of this
 *     file, named to the door by `test/fixtures/daemon-call-guard-entry.ts` where a row
 *     needs them.
 *   Every child gets an environment built here, value by value: never the environment of
 *   this process (a private HOME and TMPDIR always, so that no child reads a startup file
 *   of the account).
 *
 *   The sweep is NOT in this file and never will be: a sweep with `--apply` through a real
 *   entry signals every orphan daemon of the machine, even on the tree before this piece
 *   (the red run). The door's rows for the sweep are in `daemon-call-guard-505-doors.test.ts`,
 *   where the sweep is a recorder.
 */

import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DefaultSocketStandIn } from "../helpers/default-socket-standin.ts";
import { TmaxClient } from "../../src/client/rpc-client.ts";
import { NOT_PRIVATE_FLAG, PRIVATE_WAY } from "../../src/cli/daemon-call-guard.ts";

const REPO = join(import.meta.dir, "..", "..");
const FIXTURE = join(REPO, "test", "fixtures", "daemon-call-guard-entry.ts");
const SERVER = join(REPO, "src", "server", "server.ts");
const PATH = `${join(REPO, "bin")}:${process.env.PATH ?? "/usr/bin:/bin"}`;

/** A private folder for everything this file makes. Removed at the end. */
const root = mkdtempSync(join(tmpdir(), "tmax-505-"));
const P = {
  home: join(root, "home"),
  tmp: join(root, "tmp"),
  /** Stands for the home of the account, where a row needs the system to name one. */
  account: join(root, "account"),
  /** The HOME of every daemon this file starts. */
  editorHome: join(root, "editor-home"),
  s1: join(root, "s1"),
  s2: join(root, "s2"),
  s3: join(root, "s3"),
} as const;
for (const folder of [P.home, P.tmp, P.account, P.editorHome]) mkdirSync(folder, { recursive: true });

const standIn = DefaultSocketStandIn.reserve();

type Env = Record<string, string>;
interface Ran {
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
}
type Child = ReturnType<typeof Bun.spawn>;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
/** The environment of a bare call: a private HOME and TMPDIR, NO TMAX_SOCKET, and the stand-in for the default socket. */
const bareEnv = (extra: Env = {}): Env => ({ PATH, HOME: P.home, TMPDIR: P.tmp, ...standIn.env(), ...extra });
/** The environment of a private call: the bare one and its own socket. */
const privateEnv = (socket: string): Env => ({ ...bareEnv(), TMAX_SOCKET: socket });
/** The real door with the facts of the test: private folders stand for the home of the account and the temp folder of the user. */
const throughDoor = (door: "launcher" | "client", argv: readonly string[], env: Env): Ran => {
  const ran = spawnSync(process.execPath, [FIXTURE, ...argv], {
    cwd: REPO, env: { ...env, TMAX_GUARD_FIXTURE: JSON.stringify({ door, accountHome: P.account }) }, encoding: "utf8", timeout: 60_000, stdio: ["ignore", "pipe", "pipe"],
  });
  return { code: ran.status, stdout: ran.stdout ?? "", stderr: ran.stderr ?? "" };
};
/** The two entries a person and an agent really type, with the facts of the system. */
const runCommand = (command: string[], env: Env): Ran => {
  const ran = spawnSync(command[0] ?? "", command.slice(1), { cwd: REPO, env, encoding: "utf8", timeout: 60_000, stdio: ["ignore", "pipe", "pipe"] });
  return { code: ran.status, stdout: ran.stdout ?? "", stderr: ran.stderr ?? "" };
};
const binTmax = (argv: readonly string[], env: Env): Ran => runCommand([join(REPO, "bin", "tmax"), ...argv], env);
const binTmaxclient = (argv: readonly string[], env: Env): Ran => runCommand([join(REPO, "bin", "tmaxclient"), ...argv], env);

const SETTINGS_NAMED = /^ {2}(TMAX_SOCKET|HOME|TMPDIR|TMAX_WORKSPACE_DIR|TMAX_LOG_PATH|--init-file) /gm;
const settingsNamed = (stderr: string): string[] => [...stderr.matchAll(SETTINGS_NAMED)].map((match) => match[1] ?? "");
/** A refusal: exit 1, nothing on stdout, these settings and no other, the private way and the flag. */
const expectRefusal = (ran: Ran, settings: string[]): void => {
  expect(ran.code).toBe(1);
  expect(ran.stdout).toBe("");
  expect(ran.stderr).toContain("tmax: refused");
  expect(settingsNamed(ran.stderr)).toEqual(settings);
  expect(ran.stderr).toContain(PRIVATE_WAY);
  expect(ran.stderr).toContain(NOT_PRIVATE_FLAG);
};

/** Asks the editor on `socket` through a client of this process: the witness of what reaches it. */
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
/** Starts the server's own entry on `socket` (no door is involved), waits until it answers. */
const startDaemon = async (socket: string): Promise<Child> => {
  const child = Bun.spawn([process.execPath, SERVER], {
    env: { PATH, HOME: P.editorHome, TMPDIR: P.tmp, TMAX_SOCKET: socket },
    cwd: REPO, stdin: "ignore", stdout: "ignore", stderr: "ignore",
  });
  await waitUntilListening(socket);
  return child;
};
/** Stops a daemon this file started: by the pid in the lock beside `socket`, only when that lock names `socket`. */
const stopDaemonAt = (socket: string): void => {
  const lockPath = `${socket}.lock`;
  if (existsSync(lockPath)) {
    const lock = JSON.parse(readFileSync(lockPath, "utf8")) as { pid?: unknown; socketPath?: unknown };
    if (lock.socketPath === socket && typeof lock.pid === "number") {
      try {
        process.kill(lock.pid, "SIGKILL");
      } catch {
        /* gone already */
      }
    }
  }
  for (const path of [socket, lockPath]) rmSync(path, { force: true });
};
/** Ends every daemon this file could have left, found by WHAT IT IS: a server of this repository whose HOME is under the private folder of this file. */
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
/** The body of a row that could wrongly stop a daemon, or leave one: what is left is stopped even when an assertion throws. */
const cleaned = (body: () => void | Promise<void>) => async (): Promise<void> => {
  try {
    await body();
  } finally {
    for (const socket of [P.s1, P.s2, P.s3, standIn.socket]) stopDaemonAt(socket);
    standIn.clear();
  }
};

afterAll(() => {
  for (const socket of [P.s1, P.s2, P.s3, standIn.socket]) stopDaemonAt(socket);
  const ended = killLeftoverDaemons();
  if (ended.length > 0) console.error(`daemon-call-guard-505-live: daemons a row left were ended: ${ended.join(", ")}`);
  rmSync(root, { recursive: true, force: true });
  standIn.release();
});

/** Runs `stop` against the daemon on `socket` as a call would: the daemon is gone when the call ends. */
const stopsTheDaemon = async (socket: string, stop: () => Ran): Promise<void> => {
  let child: Child | undefined;
  try {
    child = await startDaemon(socket);
    expect(existsSync(socket)).toBe(true);
    const ran = stop();
    expect(ran.stderr).not.toContain("tmax: refused");
    expect(ran.code).toBe(0);
    for (let look = 0; look < 50 && existsSync(socket); look++) await sleep(200);
    expect(existsSync(socket)).toBe(false);
    expect(existsSync(`${socket}.lock`)).toBe(false);
    expect((await ask(socket, (client) => client.ping())).ok).toBe(false);
  } finally {
    if (child !== undefined) await endChild(child);
    stopDaemonAt(socket);
  }
};

describe("#505: --stop comes under the guard of the daemon calls", () => {
  test("C-1: a bare `--stop` is refused on both doors, names the private way, and the daemon of a private socket is not touched", cleaned(async () => {
    const child = await startDaemon(P.s1);
    try {
      for (const ran of [binTmax(["--stop"], bareEnv()), binTmaxclient(["--stop"], bareEnv())]) {
        expect(ran.code).toBe(1);
        expect(ran.stdout).toBe("");
        expect(ran.stderr).toContain("tmax: refused");
        expect(ran.stderr).toContain(PRIVATE_WAY);
        expect(settingsNamed(ran.stderr)).toEqual(["TMAX_SOCKET"]);
        expect(ran.stderr).toContain(standIn.socket);
      }
      expect(readdirSync(standIn.dir)).toEqual([]);
      expect((await ask(P.s1, (client) => client.ping()))).toEqual({ ok: true, value: true });
      expect(existsSync(P.s1)).toBe(true);
    } finally {
      await endChild(child);
    }
  }), 120_000);

  test("C-1: with --not-private the daemon of the call's socket is stopped, on both doors", cleaned(async () => {
    // The flag alone admits the call. The daemon it stops is the socket of the CALL: the
    // The flag alone admits the call: NO private setting but a private HOME and TMPDIR is in the
    // environment. The socket of the daemon it stops is named by the CALL: the launcher takes
    // TMAX_SOCKET; the client takes its `-s` (it reads no TMAX_SOCKET for the socket of its
    // connection — C-19 of SPEC-502).
    await stopsTheDaemon(P.s1, () => binTmax([NOT_PRIVATE_FLAG, "--stop"], bareEnv({ TMAX_SOCKET: P.s1 })));
    await stopsTheDaemon(P.s2, () => binTmaxclient([NOT_PRIVATE_FLAG, "-s", P.s2, "--stop"], bareEnv()));
    await stopsTheDaemon(P.s3, () => binTmaxclient([NOT_PRIVATE_FLAG, "--socket", P.s3, "--stop"], bareEnv()));
  }), 120_000);

  test("C-1: the negative control of the flag: the same calls WITHOUT --not-private, in the same environment, are refused, and the daemon survives", cleaned(async () => {
    const child = await startDaemon(P.s2);
    try {
      // Each environment of the flag rows, with the flag taken out of its command line and the
      // HOME the fixture names as the account's (through the real door): with a private HOME and
      // TMPDIR and a private socket, a call without the flag is the THREE-SETTINGS admission and
      // the control could not tell consent from settings.
      for (const ran of [
        throughDoor("launcher", ["--stop"], { PATH, HOME: P.account, TMPDIR: P.tmp, TMAX_SOCKET: P.s2 }),
        throughDoor("client", ["-s", P.s2, "--stop"], { PATH, HOME: P.account, TMPDIR: P.tmp }),
        throughDoor("client", ["--socket", P.s2, "--stop"], { PATH, HOME: P.account, TMPDIR: P.tmp }),
      ]) {
        expect(ran.code).toBe(1);
        expect(ran.stdout).toBe("");
        expect(ran.stderr).toContain("tmax: refused");
        expect(ran.stderr).toContain("HOME");
      }
      expect(readdirSync(standIn.dir)).toEqual([]);
      expect((await ask(P.s2, (client) => client.ping()))).toEqual({ ok: true, value: true });
    } finally {
      await endChild(child);
    }
  }), 120_000);

  test("C-1: with the three private settings the daemon is stopped, on both doors", cleaned(async () => {
    await stopsTheDaemon(P.s1, () => binTmax(["--stop"], privateEnv(P.s1)));
    await stopsTheDaemon(P.s2, () => binTmaxclient(["--stop"], privateEnv(P.s2)));
  }), 120_000);

  test("C-1: a private socket does not make a private HOME: --stop with the home the system names as the account's is refused on its HOME line, and the daemon is not touched", cleaned(async () => {
    const child = await startDaemon(P.s2);
    try {
      // The socket of the call is private and its daemon is there: on the tree before this piece the call stopped it.
      const ran = throughDoor("client", ["--stop"], { PATH, HOME: P.account, TMPDIR: P.tmp, TMAX_SOCKET: P.s2 });
      expectRefusal(ran, ["HOME"]);
      expect((await ask(P.s2, (client) => client.ping())).ok).toBe(true);
      expect(existsSync(P.s2)).toBe(true);
    } finally {
      await endChild(child);
    }
  }), 120_000);
});

describe("#505: --workspace-new, a guarded verb since #502: the rows that were missing", () => {
  test("C-2: a bare `--workspace-new NAME` is refused on both doors, and no workspace is made", cleaned(async () => {
    const child = await startDaemon(P.s3);
    try {
      expectRefusal(binTmaxclient(["--workspace-new", "guard505-bare"], bareEnv()), ["TMAX_SOCKET"]);
      expectRefusal(binTmax(["--workspace-new", "guard505-bare"], bareEnv()), ["TMAX_SOCKET"]);
      const listed = await ask(P.s3, (client) => client.sendRequest("workspace-list", {}) as Promise<Array<{ name: string }>>);
      expect(listed.ok && listed.value.map((workspace) => workspace.name)).not.toContain("guard505-bare");
    } finally {
      await endChild(child);
    }
  }), 120_000);

  test("C-2: with --not-private, and with the three private settings, the workspace is made in the daemon of the call's socket", cleaned(async () => {
    const child = await startDaemon(P.s3);
    try {
      for (const [name, ran, refused] of [
        ["guard505-flag", binTmaxclient([NOT_PRIVATE_FLAG, "--workspace-new", "guard505-flag"], privateEnv(P.s3)), false],
        ["guard505-settings", binTmaxclient(["--workspace-new", "guard505-settings"], privateEnv(P.s3)), false],
        // The flag alone admits the call (no private setting in the environment): the daemon is
        // named by the client's own -s. The same command WITHOUT the flag, in the same
        // environment, is refused and makes nothing (the socket of the call names a private
        // daemon, but the call is a guarded verb: it needs the flag or the three settings, and
        // its HOME and TMPDIR are private here — only the consent is missing).
        ["guard505-flag-alone", binTmaxclient([NOT_PRIVATE_FLAG, "-s", P.s3, "--workspace-new", "guard505-flag-alone"], bareEnv()), false],
        // The row's refusal: the HOME the fixture names as the account's, through the real door
        // (the entries take the facts of the system; the fixture names the folder of the test).
        // A private HOME and TMPDIR with a private -s is the three-settings admission: only the
        // consent would be missing there, and the consent is what the flag rows prove by another
        // door.
        ["guard505-noflag", throughDoor("client", ["-s", P.s3, "--workspace-new", "guard505-noflag"], { PATH, HOME: P.account, TMPDIR: P.tmp }), true],
      ] as const) {
        if (refused) {
          expect(ran.code).toBe(1);
          expect(ran.stderr).toContain("tmax: refused");
          expect(ran.stderr).toContain("HOME");
          continue;
        }
        expect(ran.code).toBe(0);
        expect(ran.stderr).not.toContain("tmax: refused");
        const listed = await ask(P.s3, (client) => client.sendRequest("workspace-list", {}) as Promise<Array<{ name: string }>>);
        expect(listed.ok && listed.value.map((workspace) => workspace.name)).toContain(name);
      }
      const listed = await ask(P.s3, (client) => client.sendRequest("workspace-list", {}) as Promise<Array<{ name: string }>>);
      expect(listed.ok && listed.value.map((workspace) => workspace.name)).not.toContain("guard505-noflag");
    } finally {
      await endChild(child);
    }
  }), 120_000);

  test("C-2: on the launcher's door the gate admits `--workspace-new` with the flag or with the settings; the launcher's own parser then stops it as a flag it has not", cleaned(async () => {
    for (const ran of [binTmax([NOT_PRIVATE_FLAG, "--workspace-new", "guard505-launcher"], bareEnv()), binTmax(["--workspace-new", "guard505-launcher"], privateEnv(P.s1))]) {
      expect(ran.code).toBe(1);
      expect(ran.stderr).not.toContain("tmax: refused");
      expect(ran.stderr).toContain("unknown flag '--workspace-new'");
    }
    expect(existsSync(P.s1)).toBe(false);
    expect(readdirSync(standIn.dir)).toEqual([]);
  }), 60_000);
});

describe("#505: the sweep through the real entry — a dry run only", () => {
  test("C-3: `tmax --sweep` with no setting at all is a dry run: it answers and is not refused; --force alone is refused before anything is swept", () => {
    expect(binTmax(["--sweep"], bareEnv()).code).toBe(0);
    const ran = binTmax(["--sweep", "--force"], bareEnv());
    expect(ran.code).toBe(1);
    expect(ran.stdout).toBe("");
    expect(ran.stderr).toContain("tmax: refused");
    expect(ran.stderr).toContain(NOT_PRIVATE_FLAG);
    expect(readdirSync(standIn.dir)).toEqual([]);
  }, 60_000);
});
