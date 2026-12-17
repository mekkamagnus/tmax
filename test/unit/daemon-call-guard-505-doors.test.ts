/**
 * @file daemon-call-guard-505-doors.test.ts
 * @description #505 — the launcher's door for `--stop` and `--sweep --apply`, IN THIS PROCESS:
 *   the real `runLauncher` with the facts of the system given, and the two things the door
 *   reaches replaced by recorders: `runStopSequence` (the stop sequence) and `main` of the
 *   sweep. A recorder sees the call the door makes after the gate.
 *
 *   The sweep is never run by a test, not in a red run on the tree before this piece: a sweep
 *   with `--apply` signals every orphan daemon of the machine and removes every stale lock it
 *   finds under the real /tmp, whatever the socket of the call names. Here the door can reach
 *   a recorder only.
 *
 *   The rows of `--sweep --apply` and of a bare `--stop` are red on the tree before this piece.
 */

import { describe, expect, mock, spyOn, test } from "bun:test";
import { NOT_PRIVATE_FLAG, flagOnlyRefusalText } from "../../src/cli/daemon-call-guard.ts";

/** What the door reached, in the order of the calls: `sweep` with the arguments it was given, `stop` with the socket. */
const reached: Array<{ readonly what: "sweep" | "stop"; readonly argv: readonly string[]; readonly socket: string }> = [];
mock.module("../../src/server/sweep.ts", () => ({
  main: async (argv: string[]): Promise<number> => {
    reached.push({ what: "sweep", argv: [...argv], socket: "" });
    return 0;
  },
}));
let stopDepsSocket = "";
mock.module("../../src/cli/stop-sequence.ts", () => ({
  STOP_LINES: {},
  runStopSequence: async (): Promise<{ rows: never[]; exitCode: number }> => {
    reached.push({ what: "stop", argv: [], socket: "" });
    return { rows: [], exitCode: 0 };
  },
}));
// The door is imported AFTER the recorders: its own imports resolve to them.
const { runLauncher, __internals } = await import("../../src/cli/launcher.ts");

/** Private folders in a folder no test makes: nothing real, nothing that exists. */
const T = "/private/nowhere-505";
const SOCKET = `${T}/run/s`;
const FACTS = {
  defaultSocket: "/tmp/tmax-4294967000/server",
  accountHome: `${T}/account`,
  accountHomeNotKnown: "",
  userTempFolder: `${T}/usertmp`,
  userTempFolderNotKnown: "",
} as const;
/** The environment of a bare call: no socket is set. */
const BARE = { HOME: `${T}/account`, TMPDIR: `${T}/usertmp` };
const PRIVATE = { TMAX_SOCKET: SOCKET, HOME: `${T}/run/home`, TMPDIR: `${T}/run/tmp` };
/** The socket the launcher read when its module was loaded: it is fixed there, and it is the one the stop sequence is given. */
const LAUNCHER_SOCKET: string = __internals.SOCKET;

class Exited extends Error {
  constructor(readonly code: number) {
    super(`process.exit(${code})`);
  }
}
interface Ran {
  readonly exit: number | null;
  readonly stderr: string;
}
/** The three settings as this process has them before the first run; put back after each. */
const BEFORE = { TMAX_SOCKET: process.env.TMAX_SOCKET, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR };
/** Puts the three settings of `env` into the environment of this process (the gate reads it, not an argument). */
const setEnv = (env: Record<string, string>): void => {
  for (const name of ["TMAX_SOCKET", "HOME", "TMPDIR"]) delete process.env[name];
  for (const [name, value] of Object.entries(env)) process.env[name] = value;
};
const restoreEnv = (): void => {
  setEnv({});
  for (const [name, value] of Object.entries(BEFORE)) if (value !== undefined) process.env[name] = value;
};

/** Runs the door once: `process.exit` and `console.error` are recorded, never done. */
const run = async (argv: readonly string[], env: Record<string, string>): Promise<Ran> => {
  reached.length = 0;
  setEnv(env);
  const lines: string[] = [];
  const exit = spyOn(process, "exit").mockImplementation(((code?: number | string) => {
    throw new Exited(typeof code === "number" ? code : 0);
  }) as never);
  const error = spyOn(console, "error").mockImplementation((text: unknown) => {
    lines.push(String(text));
  });
  try {
    await runLauncher([...argv], { facts: () => FACTS });
    return { exit: null, stderr: lines.join("\n") };
  } catch (error_) {
    if (error_ instanceof Exited) return { exit: error_.code, stderr: lines.join("\n") };
    throw error_;
  } finally {
    exit.mockRestore();
    error.mockRestore();
    restoreEnv();
  }
};
const swept = (): string[][] => reached.filter((call) => call.what === "sweep").map((call) => [...call.argv]);
/** How many times the stop sequence ran since the gate last opened. */
const stops = (): number => reached.filter((call) => call.what === "stop").length;

describe("#505: the launcher's door for --stop, in this process (the stop sequence is a recorder)", () => {
  test("C-1: a bare --stop is refused before the stop sequence, and names the private way", async () => {
    const ran = await run(["--stop"], BARE);
    expect(ran.exit).toBe(1);
    expect(ran.stderr).toContain("tmax: refused");
    expect(ran.stderr).toContain("scripts/run-tmax-private.ts");
    expect(stops()).toBe(0);
  });

  test("C-1: with the flag, and with the three private settings, the stop sequence runs", async () => {
    // The launcher reads its socket when its module is loaded: this process's TMAX_SOCKET at
    // that moment. It is not the socket of the call: the in-process rows cannot see which one
    // the sequence was given; the rows through the real entries do (the live file).
    expect(await run([NOT_PRIVATE_FLAG, "--stop"], BARE)).toEqual({ exit: 0, stderr: "" });
    expect(stops()).toBe(1);
    expect(await run(["--stop"], PRIVATE)).toEqual({ exit: 0, stderr: "" });
    expect(stops()).toBe(1);
  });
});

describe("#505: the launcher's door for --sweep --apply, in this process (the sweep is a recorder)", () => {
  test("C-3: a bare `--sweep --apply` is refused before the sweep: the refusal of a sweep, and the sweep is not reached", async () => {
    const ran = await run(["--sweep", "--apply"], BARE);
    expect(ran.exit).toBe(1);
    expect(ran.stderr).toBe(flagOnlyRefusalText());
    expect(swept()).toEqual([]);
  });

  test("C-3: the three private settings do NOT admit a sweep (the user: \"Only --not-private\"): refused, and the sweep is not reached", async () => {
    const ran = await run(["--sweep", "--apply"], PRIVATE);
    expect(ran.exit).toBe(1);
    expect(ran.stderr).toBe(flagOnlyRefusalText());
    expect(swept()).toEqual([]);
    const forced = await run(["--sweep", "--apply", "--force"], PRIVATE);
    expect(forced.exit).toBe(1);
    expect(swept()).toEqual([]);
  });

  test("C-3: with the flag the sweep is reached, and the flag travels to its own entry with the arguments", async () => {
    expect(await run([NOT_PRIVATE_FLAG, "--sweep", "--apply"], BARE)).toEqual({ exit: 0, stderr: "" });
    expect(swept()).toEqual([[NOT_PRIVATE_FLAG, "--apply"]]);
    expect(await run(["--sweep", "--apply", "--force", NOT_PRIVATE_FLAG], BARE)).toEqual({ exit: 0, stderr: "" });
    expect(swept()).toEqual([[NOT_PRIVATE_FLAG, "--apply", "--force"]]);
    // --force alone with the flag: the sweep is reached, with the flag, and --force in its arguments.
    expect(await run([NOT_PRIVATE_FLAG, "--sweep", "--force"], BARE)).toEqual({ exit: 0, stderr: "" });
    expect(swept()).toEqual([[NOT_PRIVATE_FLAG, "--force"]]);
    // The refusal follows a verb behind -- too (F-8): the recorder proves the sweep is not reached.
    const behind = await run(["--sweep", "--", "--apply"], PRIVATE);
    expect(behind.exit).toBe(1);
    expect(behind.stderr).toBe(flagOnlyRefusalText());
    expect(swept()).toEqual([]);
  });

  test("C-3: a dry run is free: `--sweep` reaches the sweep with no setting at all; --force is a verb only the flag admits, wherever it stands", async () => {
    expect(await run(["--sweep"], BARE)).toEqual({ exit: 0, stderr: "" });
    expect(swept()).toEqual([[]]);
    const forced = await run(["--sweep", "--force"], BARE);
    expect(forced.exit).toBe(1);
    expect(forced.stderr).toBe(flagOnlyRefusalText());
    expect(swept()).toEqual([]);
    const swapped = await run(["--apply", "--sweep"], BARE);
    expect(swapped.exit).toBe(1);
    expect(swept()).toEqual([]);
  });
});
