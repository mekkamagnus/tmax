/**
 * @file daemon-call-guard-505-live.test.ts
 * @description #505 — `--stop` and `--workspace-new` through the REAL entries (`bin/tmax`,
 *   `bin/tmaxclient`), a real socket and a real daemon, with what the system really says.
 *
 *   What stands for what is the user's — nothing real is used, not even as a string:
 *   - the default socket: `/tmp/tmax-<SUDO_UID>/server`, the socket of a uid that has no
 *     account (`test/helpers/default-socket-standin.ts`; the folder is reserved);
 *   - the home of the account: a private folder of this file, named to the door by
 *     `test/fixtures/daemon-call-guard-entry.ts` (`accountHome`). The temp folder of the
 *     user is NOT named to the door by this file: the temp folder of the system (`/tmp`)
 *     stands for "a TMPDIR that is not private" in the rows through the real entries.
 *   Every child gets an environment built here, value by value: never the environment of
 *   this process (a private HOME always and a private TMPDIR wherever a child could write,
 *   so that no child reads a startup file of the account). The stand-in of the default
 *   socket is in EVERY environment a child gets.
 *
 *   No sweep that ACTS is in this file: a sweep with `--apply` through a real entry signals
 *   every orphan daemon of the machine, even on the tree before this piece (the red run).
 *   What is here: the refusals of a sweep through `bin/tmax`, and ONE dry run with `--force`
 *   through `bin/tmax` on the stand-in (with the consent): it reads, and signals and removes
 *   nothing, on the tree before this piece too (the canonical daemon is the stand-in's, and
 *   there is none). The door's rows with a recorder in place of the sweep are in
 *   `daemon-call-guard-505-doors.test.ts` and in the table.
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
/** The environment of a call whose settings are NOT all private without a real folder of the
 *  account being named: a private HOME, and the temp folder of the SYSTEM as TMPDIR (not
 *  private). The child of these rows writes nothing (`--stop`, `--workspace-new`, a dry run):
 *  only the consent can admit it. */
const systemTmpEnv = (extra: Env = {}): Env => ({ PATH, HOME: P.home, TMPDIR: "/tmp", ...standIn.env(), ...extra });
/** The real door with the facts of the test: a private folder stands for the home of the account.
 *  The stand-in of the default socket is in the environment of EVERY call (round 4, F-42: an
 *  environment without it leaves the real default socket as the default of the door). */
const throughDoor = (door: "launcher" | "client", argv: readonly string[], env: Env): Ran => {
  const ran = spawnSync(process.execPath, [FIXTURE, ...argv], {
    cwd: REPO, env: { ...standIn.env(), ...env, TMAX_GUARD_FIXTURE: JSON.stringify({ door, accountHome: P.account }) }, encoding: "utf8", timeout: 60_000, stdio: ["ignore", "pipe", "pipe"],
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
    // The stand-in is here too (round 5, F-57): the daemon's own default socket, should it ever
    // compute one, is the stand-in's.
    env: { PATH, HOME: P.editorHome, TMPDIR: P.tmp, TMAX_SOCKET: socket, ...standIn.env() },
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

/** Runs `stop` against the daemon on `socket` as a call would: the daemon is gone when the call
 *  ends — the PROCESS, not only its socket (round 3, F-30: a call that unlinks both files and
 *  leaves the editor running must not pass). The child's own exit is awaited with a bound. */
const stopsTheDaemon = async (socket: string, stop: () => Ran): Promise<void> => {
  let child: Child | undefined;
  try {
    child = await startDaemon(socket);
    expect(existsSync(socket)).toBe(true);
    const pid = child.pid;
    expect(pid).toBeGreaterThan(0);
    const exited = child.exited.then((code) => ({ code }));
    const ran = stop();
    expect(ran.stderr).not.toContain("tmax: refused");
    expect(ran.code).toBe(0);
    // The daemon process ends BY ITSELF (the stop sequence signals it): its exit is seen before
    // any cleanup, within a bound; a helper that only removed the files would time out here.
    const end = await Promise.race([exited, sleep(15_000).then(() => "still running" as const)]);
    expect(end).not.toBe("still running");
    for (let look = 0; look < 50 && existsSync(socket); look++) await sleep(200);
    expect(existsSync(socket)).toBe(false);
    expect(existsSync(`${socket}.lock`)).toBe(false);
    expect((await ask(socket, (client) => client.ping())).ok).toBe(false);
    // And the process is gone: signal 0 fails on it (it is not a zombie of this test either: the
    // child was awaited above).
    expect(alive(pid)).toBe(false);
  } finally {
    if (child !== undefined) await endChild(child);
    stopDaemonAt(socket);
  }
};
/** Is the process of `pid` still there? Signal 0 answers. */
const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

describe("#505: --stop comes under the guard of the daemon calls", () => {
  test("C-1: a bare `--stop` is refused on both doors through the real entries (nothing starts), and a bare call that NAMES a private daemon is refused on its HOME line: that daemon is not touched", cleaned(async () => {
    // Round 4, F-41: the first two calls name no socket (the stand-in is the socket of the
    // call): they prove the refusal. The daemon that survives is on the socket the CALL NAMES
    // (through the real door, the HOME the fixture names as the account's).
    for (const ran of [binTmax(["--stop"], bareEnv()), binTmaxclient(["--stop"], bareEnv())]) {
      expect(ran.code).toBe(1);
      expect(ran.stdout).toBe("");
      expect(ran.stderr).toContain("tmax: refused");
      expect(ran.stderr).toContain(PRIVATE_WAY);
      expect(settingsNamed(ran.stderr)).toEqual(["TMAX_SOCKET"]);
      expect(ran.stderr).toContain(standIn.socket);
    }
    expect(readdirSync(standIn.dir)).toEqual([]);
    const child = await startDaemon(P.s1);
    try {
      for (const ran of [
        throughDoor("launcher", ["--stop"], { PATH, HOME: P.account, TMPDIR: P.tmp, TMAX_SOCKET: P.s1 }),
        throughDoor("client", ["-s", P.s1, "--stop"], { PATH, HOME: P.account, TMPDIR: P.tmp }),
        throughDoor("client", ["--socket", P.s1, "--stop"], { PATH, HOME: P.account, TMPDIR: P.tmp }),
      ]) {
        expect(ran.code).toBe(1);
        expect(settingsNamed(ran.stderr)).toEqual(["HOME"]);
      }
      expect((await ask(P.s1, (client) => client.ping()))).toEqual({ ok: true, value: true });
      expect(existsSync(P.s1)).toBe(true);
      expect(existsSync(`${P.s1}.lock`)).toBe(true);
    } finally {
      await endChild(child);
    }
  }), 120_000);

  test("C-1: ONE pair by door — the same entry, the same environment, the same socket and arguments; only --not-private changes: without it the call is refused and the daemon survives, with it the daemon stops", cleaned(async () => {
    // Round 3, F-29: the pair is generated from ONE call. The environment is the SAME for both
    // sides: the HOME the fixture names as the account's (so the three settings are NOT complete
    // and nothing but the consent can admit), a private TMPDIR, and the socket of the daemon
    // named as the door reads it. An entry that discarded the flag would fail the flagged side;
    // one that ignored the settings would fail the control. (The stand-in of the default socket
    // is in both: `throughDoor` puts it in every environment — round 4, F-42.)
    const pairs: Array<{ door: "launcher" | "client"; socket: string; call: readonly string[]; env: Env }> = [
      { door: "launcher", socket: P.s1, call: ["--stop"], env: { TMAX_SOCKET: P.s1 } },
      { door: "client", socket: P.s2, call: ["-s", P.s2, "--stop"], env: {} },
      { door: "client", socket: P.s3, call: ["--socket", P.s3, "--stop"], env: {} },
    ];
    for (const { door, socket, call, env } of pairs) {
      // The control: the same call, the flag absent — the daemon it names survives.
      const control = await startDaemon(socket);
      const pid = control.pid;
      try {
        expect(pid).toBeGreaterThan(0);
        const refused = throughDoor(door, [...call], { PATH, HOME: P.account, TMPDIR: P.tmp, ...env });
        expect(refused.code).toBe(1);
        expect(refused.stdout).toBe("");
        expect(refused.stderr).toContain("tmax: refused");
        expect(settingsNamed(refused.stderr)).toEqual(["HOME"]);
        expect((await ask(socket, (client) => client.ping()))).toEqual({ ok: true, value: true });
        expect(alive(pid as number)).toBe(true);
      } finally {
        await endChild(control);
        stopDaemonAt(socket);
      }
      // The flagged side: the flag is the only difference. The WHOLE consequence is read
      // (round 4, F-40): exit 0, no refusal, the process ends by itself, socket AND lock gone,
      // no connection, the pid gone.
      await stopsTheDaemon(socket, () => throughDoor(door, [NOT_PRIVATE_FLAG, ...call], { PATH, HOME: P.account, TMPDIR: P.tmp, ...env }));
    }
  }), 240_000);

  test("C-1: the flag ALONE through the real entries `bin/tmax` and `bin/tmaxclient` — the settings are not all private (TMPDIR is the temp folder of the system), nothing but the consent admits: the daemon of the call's socket stops on both doors; the same calls without the flag are refused on TMPDIR and their daemons survive", cleaned(async () => {
    // Round 4, F-40: through the real entries the flag was not isolated from the settings. The
    // home and the temp folder of the account are never named, not even as strings: what makes
    // the settings incomplete here is the temp folder of the SYSTEM. These children write
    // nothing (a stop; no daemon is started).
    // Each pair goes through ONE entry on both sides.
    const calls: Array<{ socket: string; entry: (argv: readonly string[], env: Env) => Ran; argv: readonly string[]; env: Env }> = [
      { socket: P.s1, entry: binTmax, argv: ["--stop"], env: systemTmpEnv({ TMAX_SOCKET: P.s1 }) },
      { socket: P.s2, entry: binTmaxclient, argv: ["-s", P.s2, "--stop"], env: systemTmpEnv() },
    ];
    for (const { socket, entry, argv, env } of calls) {
      // The control: the same call, through the same entry, without the flag.
      const control = await startDaemon(socket);
      try {
        const refused = entry([...argv], env);
        expect(refused.code).toBe(1);
        expect(refused.stdout).toBe("");
        expect(settingsNamed(refused.stderr)).toEqual(["TMPDIR"]);
        expect((await ask(socket, (client) => client.ping()))).toEqual({ ok: true, value: true });
      } finally {
        await endChild(control);
        stopDaemonAt(socket);
      }
      // The flagged side: the flag is the only difference; the WHOLE consequence is read.
      await stopsTheDaemon(socket, () => entry([NOT_PRIVATE_FLAG, ...argv], env));
    }
  }), 240_000);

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
  test("C-2: a bare `--workspace-new NAME` is refused on both doors through the real entries, and a bare call that NAMES a daemon (the home the fixture names as the account's) makes no workspace in it", cleaned(async () => {
    // Round 4, F-41: the first two calls name no socket. The daemon read after is on the
    // socket the CALL NAMES, through the real door.
    const child = await startDaemon(P.s3);
    try {
      expectRefusal(binTmaxclient(["--workspace-new", "guard505-bare"], bareEnv()), ["TMAX_SOCKET"]);
      expectRefusal(binTmax(["--workspace-new", "guard505-bare"], bareEnv()), ["TMAX_SOCKET"]);
      const named = throughDoor("client", ["-s", P.s3, "--workspace-new", "guard505-bare"], { PATH, HOME: P.account, TMPDIR: P.tmp });
      expect(named.code).toBe(1);
      expect(settingsNamed(named.stderr)).toEqual(["HOME"]);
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
      // The pair (round 3, F-29): ONE call, the SAME environment on both sides (the HOME the
      // fixture names as the account's: the three settings are not complete, nothing but the
      // consent can admit); only the flag changes. Without it: refused on HOME, nothing made.
      // With it: the workspace is made.
      const pairEnv = { PATH, HOME: P.account, TMPDIR: P.tmp };
      const pairCall = ["-s", P.s3, "--workspace-new", "guard505-pair"] as const;
      const control = throughDoor("client", [...pairCall], pairEnv);
      expect(control.code).toBe(1);
      expect(settingsNamed(control.stderr)).toEqual(["HOME"]);
      const afterControl = await ask(P.s3, (client) => client.sendRequest("workspace-list", {}) as Promise<Array<{ name: string }>>);
      expect(afterControl.ok && afterControl.value.map((workspace) => workspace.name)).not.toContain("guard505-pair");
      const flagged = throughDoor("client", [NOT_PRIVATE_FLAG, ...pairCall], pairEnv);
      expect(flagged.code).toBe(0);
      expect(flagged.stderr).not.toContain("tmax: refused");
      const afterFlag = await ask(P.s3, (client) => client.sendRequest("workspace-list", {}) as Promise<Array<{ name: string }>>);
      expect(afterFlag.ok && afterFlag.value.map((workspace) => workspace.name)).toContain("guard505-pair");
      // The same pair through the REAL entry `bin/tmaxclient` (round 4, F-40 and F-45): the
      // settings are not all private (TMPDIR is the temp folder of the system); only the consent
      // admits. Without the flag: refused on TMPDIR, nothing made. With it: made.
      const realCall = ["-s", P.s3, "--workspace-new", "guard505-real"] as const;
      const realControl = binTmaxclient([...realCall], systemTmpEnv());
      expect(realControl.code).toBe(1);
      expect(settingsNamed(realControl.stderr)).toEqual(["TMPDIR"]);
      const afterRealControl = await ask(P.s3, (client) => client.sendRequest("workspace-list", {}) as Promise<Array<{ name: string }>>);
      expect(afterRealControl.ok && afterRealControl.value.map((workspace) => workspace.name)).not.toContain("guard505-real");
      const realFlagged = binTmaxclient([NOT_PRIVATE_FLAG, ...realCall], systemTmpEnv());
      expect(realFlagged.code).toBe(0);
      expect(realFlagged.stderr).not.toContain("tmax: refused");
      const afterRealFlag = await ask(P.s3, (client) => client.sendRequest("workspace-list", {}) as Promise<Array<{ name: string }>>);
      expect(afterRealFlag.ok && afterRealFlag.value.map((workspace) => workspace.name)).toContain("guard505-real");
    } finally {
      await endChild(child);
    }
  }), 120_000);

  test("C-2: the launcher routes no `--workspace-new`: admitted by the flag or by the settings, the launcher refuses it before its pass-through — and a diagnostic flag beside it cannot carry it to the client", cleaned(async () => {
    // Round 3, F-31: `tmax --not-private --status --workspace-new w` used to reach the client
    // through the diagnostic pass-through and to create the workspace. The launcher refuses the
    // verb first now, whatever stands beside it.
    for (const ran of [
      binTmax([NOT_PRIVATE_FLAG, "--workspace-new", "guard505-launcher"], bareEnv()),
      binTmax(["--workspace-new", "guard505-launcher"], privateEnv(P.s1)),
      binTmax([NOT_PRIVATE_FLAG, "--status", "--workspace-new", "guard505-launcher"], privateEnv(P.s1)),
      binTmax([NOT_PRIVATE_FLAG, "--ping", "--workspace-new", "guard505-launcher"], privateEnv(P.s1)),
    ]) {
      expect(ran.code).toBe(1);
      expect(ran.stderr).not.toContain("tmax: refused");
      expect(ran.stderr).toContain("unknown flag '--workspace-new'");
    }
    expect(existsSync(P.s1)).toBe(false);
    expect(readdirSync(standIn.dir)).toEqual([]);
    // The word is refused wherever it stands — behind `--`, and as the value of an option —
    // by the LAUNCHER itself once the gate admits the call (round 6, F-92: with the consent and
    // the three settings the gate admits, and the refusal that follows is the launcher's; a
    // bare call is refused by the gate first). Nothing starts: the call ends at the refusal.
    for (const argv of [["--", "--workspace-new"], ["--init-file", "--workspace-new", "-e", "(+ 1 2)"]]) {
      const bare = throughDoor("launcher", [...argv], bareEnv());
      expect(bare.code).toBe(1);
      expect(bare.stderr).toContain("tmax: refused");
      const admitted = throughDoor("launcher", [NOT_PRIVATE_FLAG, ...argv], privateEnv(P.s1));
      expect(admitted.code).toBe(1);
      expect(admitted.stderr).not.toContain("tmax: refused");
      expect(admitted.stderr).toContain("unknown flag '--workspace-new'");
      expect(admitted.stdout).not.toContain("ROUTE=");
    }
    expect(existsSync(P.s1)).toBe(false);
    expect(readdirSync(standIn.dir)).toEqual([]);
    // With a daemon listening on the socket and the CONSENT typed: no workspace is made by any
    // shape. Round 5, F-51: on a line the launcher DELEGATES (a diagnostic flag is on it), the
    // word is refused wherever it stands — behind `--`, and as the value of an option — because
    // the client's parser would read it there (`--status -- --workspace-new w` created the
    // workspace through the delegation).
    const child = await startDaemon(P.s1);
    try {
      const shapes: Array<{ name: string; argv: readonly string[]; refusedBy: "the launcher" | "the gate" }> = [
        { name: "guard505-delegated", argv: [NOT_PRIVATE_FLAG, "--status", "--workspace-new", "guard505-delegated"], refusedBy: "the launcher" },
        { name: "guard505-tail", argv: [NOT_PRIVATE_FLAG, "--status", "--", "--workspace-new", "guard505-tail"], refusedBy: "the launcher" },
        { name: "guard505-value", argv: [NOT_PRIVATE_FLAG, "--status", "--init-file", "--workspace-new", "guard505-value"], refusedBy: "the launcher" },
        { name: "guard505-ping-tail", argv: [NOT_PRIVATE_FLAG, "--ping", "--", "--workspace-new", "guard505-ping-tail"], refusedBy: "the launcher" },
        { name: "guard505-bare-delegated", argv: ["--status", "--workspace-new", "guard505-bare-delegated"], refusedBy: "the launcher" },
      ];
      for (const { argv, refusedBy } of shapes) {
        const ran = binTmax([...argv], privateEnv(P.s1));
        expect(ran.code).toBe(1);
        if (refusedBy === "the launcher") {
          expect(ran.stderr).toContain("unknown flag '--workspace-new'");
        } else {
          expect(ran.stderr).toContain("tmax: refused");
        }
      }
      const listed = await ask(P.s1, (client) => client.sendRequest("workspace-list", {}) as Promise<Array<{ name: string }>>);
      for (const { name } of shapes) expect(listed.ok && listed.value.map((workspace) => workspace.name)).not.toContain(name);
      // The daemon is still there.
      expect((await ask(P.s1, (client) => client.ping()))).toEqual({ ok: true, value: true });
    } finally {
      await endChild(child);
    }
  }), 120_000);
});

describe("#505: the sweep through the real entry — dry runs and refusals only", () => {
  test("C-3: `tmax --sweep` with no setting at all is a dry run and is not refused; `--sweep --force` without the consent is REFUSED (exit 1, nothing on stdout) and with the consent it is a dry run on the stand-in", () => {
    // Round 4, F-45 and F-47: what this row tells apart is the refusal (exit 1, empty stdout, the
    // flag named) against the dry runs (exit 0, the dry-run line). That nothing was swept is
    // proven where the sweep is a recorder (the table, the doors file): the stand-in's folder
    // being empty tells nothing, a dry run leaves it empty too.
    // ONE assertion for both dry runs (round 5, F-52 and F-64): the sweep prints its summary
    // whether the machine holds other daemons or none (an empty report gets its summary too).
    const dryRun = (argv: readonly string[]): Ran => {
      const ran = binTmax([...argv], bareEnv());
      expect(ran.code).toBe(0);
      expect(ran.stderr).not.toContain("tmax: refused");
      expect(ran.stdout).toMatch(/dry-run: \d+ candidate\(s\) would be swept\./);
      expect(ran.stdout).toContain("Nothing was signalled or removed");
      expect(ran.stdout).not.toContain("--apply: reaped");
      return ran;
    };
    dryRun(["--sweep"]);
    const refused = binTmax(["--sweep", "--force"], bareEnv());
    expect(refused.code).toBe(1);
    expect(refused.stdout).toBe("");
    expect(refused.stderr).toContain("tmax: refused");
    expect(refused.stderr).toContain(NOT_PRIVATE_FLAG);
    // The flagged dry run with --force, through the real entry, on the stand-in: the canonical
    // daemon is the stand-in's and there is none, so nothing is signalled or removed — on the
    // tree before this piece too (there, --force alone reaped the CANONICAL daemon only).
    dryRun([NOT_PRIVATE_FLAG, "--sweep", "--force"]);
    expect(readdirSync(standIn.dir)).toEqual([]);
  }, 60_000);
});
