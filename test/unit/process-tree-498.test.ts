/**
 * @file process-tree-498.test.ts
 * @description #498 — `endProcessTree` (`src/core/process-tree.ts`): the signals, their order,
 *   who is signalled and who is not, with the table, the clock, the signals and the sleep GIVEN
 *   (criterion C-6 of `SPEC-498`); then the two readers of `ps` on canned answers; then three
 *   rows on processes of the file itself, ended through the real system: they are titled C-6,
 *   and they are the evidence of C-2 of the spec on real processes.
 *
 *   The fake world: processes that die on some signals and ignore the others, a clock that moves
 *   only when the end sleeps, and a trace of every signal (with the time it was sent).
 *
 *   Run (the private socket, temp folder and home typed in the command):
 *   TMAX_SOCKET=<private> TMPDIR=<private> HOME=<private> \
 *     bun scripts/run-bounded.ts -- bun test test/unit/process-tree-498.test.ts
 *
 *   This module is new in #498: on main `908b33a7` this file does not load. Its rows are seen
 *   to fail by the mutation run of the record, not by a run on main.
 *
 * @see docs/specs/SPEC-498-shell-kill-ends-its-program.md
 */

import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import {
  DEFAULT_TREE_OPTIONS,
  FORCE_SIGNAL,
  NOTHING_TO_END,
  endProcessTree,
  lookProcess,
  readProcessTable,
  realProcessTreeDeps,
  type ProcessLook,
  type ProcessRow,
  type ProcessTreeDeps,
  type ProcessTreeEnd,
} from "../../src/core/process-tree.ts";
import { psRunner } from "../../src/core/process-tree.ts";

/** A signal of the trace: to which pid, which signal, at what time of the fake clock. */
interface Sent {
  at: number;
  pid: number;
  signal: string | 0;
}

/** The world as the end sees it. `answers` of a read are used in order; the last one stays. */
class World {
  readonly started = new Map<number, string>();
  readonly alive = new Set<number>();
  /** By pid: the signals that end it. Every other signal is ignored. */
  readonly diesOn = new Map<number, string[]>();
  readonly tables: Array<ProcessRow[] | undefined> = [];
  readonly looks = new Map<number, ProcessLook[]>();
  /** The pids whose signal is refused to this caller (EPERM: a process of another account; `ps` still shows it). */
  readonly refused = new Set<number>();
  /** The pids that are taken out of the world at their next look: the look still says `seen`, and the signal that follows it throws ESRCH. */
  readonly vanishAtLook = new Set<number>();
  /** Every look in its order, as `pid:kind:started`. */
  readonly looksSaid: string[] = [];
  readonly sent: Sent[] = [];
  clock = 0;
  reads = 0;

  constructor() {
    this.sleep = async (ms: number): Promise<void> => { this.clock += ms; };
  }

  add(pid: number, diesOn: string[], started = `start-${pid}`): this {
    this.started.set(pid, started);
    this.alive.add(pid);
    this.diesOn.set(pid, diesOn);
    return this;
  }

  readonly readTable = (): ProcessRow[] | undefined => {
    this.reads++;
    return this.tables.length === 0 ? undefined : this.tables[Math.min(this.reads - 1, this.tables.length - 1)];
  };

  readonly look = (pid: number): ProcessLook => {
    const answers = this.looks.get(pid);
    const answer = answers && answers.length > 0 ? (answers.length === 1 ? answers[0]! : answers.shift()!) : undefined;
    const said: ProcessLook = answer ?? (this.alive.has(pid) ? { kind: "seen", started: this.started.get(pid)! } : { kind: "gone" });
    this.looksSaid.push(`${pid}:${said.kind}:${said.kind === "seen" ? said.started : ""}`);
    if (this.vanishAtLook.delete(pid)) this.alive.delete(pid);
    return said;
  };

  readonly kill = (pid: number, signal: string | 0): void => {
    this.sent.push({ at: this.clock, pid, signal });
    if (this.refused.has(pid)) throw Object.assign(new Error("EPERM"), { code: "EPERM" });
    if (!this.alive.has(pid)) throw Object.assign(new Error("ESRCH"), { code: "ESRCH" });
    if (signal !== 0 && this.diesOn.get(pid)!.includes(signal)) this.alive.delete(pid);
  };

  readonly now = (): number => this.clock;
  readonly sleep: (ms: number) => Promise<void>;

  /** The deps of the end on this world. */
  deps(): ProcessTreeDeps {
    return { readTable: this.readTable, look: this.look, kill: this.kill, now: this.now, sleep: this.sleep };
  }

  /** The signals that are not probes, as `pid:SIGNAL`. */
  signals(): string[] {
    return this.sent.filter((s) => s.signal !== 0).map((s) => `${s.pid}:${s.signal}`);
  }
}

const row = (pid: number, ppid: number, world: World): ProcessRow => ({ pid, ppid, started: world.started.get(pid)! });
const GONE: ProcessTreeEnd = { family: 2, familyUnknown: false, rootLeft: false, left: [], unverified: 0 };

describe("#498 endProcessTree with the system given", () => {
  test("C-6: the polite signal goes to the family, the deepest first, and to the root last; nobody gets SIGKILL when all are gone; the table is read twice", async () => {
    const world = new World().add(10, ["SIGHUP"]).add(11, ["SIGHUP"]).add(12, ["SIGHUP"]);
    world.tables.push([row(10, 1, world), row(11, 10, world), row(12, 11, world)]);
    expect(await endProcessTree(10, world.deps())).toEqual(GONE);
    expect(world.signals()).toEqual(["12:SIGHUP", "11:SIGHUP", "10:SIGHUP"]);
    expect(world.reads).toBe(2);
    expect(world.clock).toBe(0);
  });

  test("C-6: SIGKILL goes at the end of the grace, to the root first and then to the family from the top down", async () => {
    const world = new World().add(10, ["SIGKILL"]).add(11, ["SIGKILL"]).add(12, ["SIGHUP"]);
    world.tables.push([row(10, 1, world), row(11, 10, world), row(12, 11, world)]);
    expect(await endProcessTree(10, world.deps())).toEqual(GONE);
    expect(world.signals()).toEqual(["12:SIGHUP", "11:SIGHUP", "10:SIGHUP", "10:SIGKILL", "11:SIGKILL"]);
    const kills = world.sent.filter((s) => s.signal === FORCE_SIGNAL).map((s) => s.at);
    expect(kills).toEqual([DEFAULT_TREE_OPTIONS.graceMs, DEFAULT_TREE_OPTIONS.graceMs]);
  });

  test("C-6: a process started during the grace is named by the second read and ended", async () => {
    const world = new World().add(10, ["SIGKILL"]).add(11, ["SIGKILL"]).add(13, ["SIGKILL"]);
    world.tables.push(
      [row(10, 1, world), row(11, 10, world)],
      [row(10, 1, world), row(11, 10, world), row(13, 11, world)],
    );
    expect(await endProcessTree(10, world.deps())).toEqual({ ...GONE, family: 2 });
    expect(world.signals()).toEqual(["11:SIGHUP", "10:SIGHUP", "10:SIGKILL", "11:SIGKILL", "13:SIGKILL"]);
    expect(world.alive.size).toBe(0);
  });

  test("C-6: a pid that has another start time at its look is another process: it gets no signal and is not named as left", async () => {
    const world = new World().add(10, ["SIGKILL"]).add(11, ["SIGKILL"]);
    world.tables.push([row(10, 1, world), row(11, 10, world)]);
    // The first look is that of the polite signal; the next ones see a reused pid.
    world.looks.set(11, [{ kind: "seen", started: "start-11" }, { kind: "seen", started: "another process" }]);
    expect(await endProcessTree(10, world.deps())).toEqual({ ...GONE, family: 1 });
    expect(world.signals()).toEqual(["11:SIGHUP", "10:SIGHUP", "10:SIGKILL"]);
    expect(world.alive.has(11)).toBe(true);
  });

  test("C-6: a member that cannot be looked at gets no signal and is counted, never guessed", async () => {
    const world = new World().add(10, ["SIGKILL"]).add(11, ["SIGKILL"]);
    world.tables.push([row(10, 1, world), row(11, 10, world)]);
    world.looks.set(11, [{ kind: "seen", started: "start-11" }, { kind: "unknown" }]);
    expect(await endProcessTree(10, world.deps())).toEqual({ ...GONE, family: 1, unverified: 1 });
    expect(world.signals()).toEqual(["11:SIGHUP", "10:SIGHUP", "10:SIGKILL"]);
  });

  test("C-6: when the table cannot be read only the root is signalled, and the end says the family is unknown", async () => {
    const world = new World().add(10, ["SIGHUP"]).add(11, ["SIGKILL"]);
    expect(await endProcessTree(10, world.deps())).toEqual({ ...NOTHING_TO_END, familyUnknown: true });
    expect(world.signals()).toEqual(["10:SIGHUP"]);
    expect(world.reads).toBe(2);
    expect(world.alive.has(11)).toBe(true);
  });

  test("C-6: a root that is gone already ends nothing and reads no table", async () => {
    const world = new World().add(11, ["SIGKILL"]);
    expect(await endProcessTree(10, world.deps())).toEqual(NOTHING_TO_END);
    expect(world.reads).toBe(0);
    expect(world.sent.map((s) => [s.pid, s.signal])).toEqual([[10, 0]]);
  });

  test("C-6: the end gives up after the wait that follows SIGKILL and names what is left, still the process named", async () => {
    const world = new World().add(10, ["SIGKILL"]).add(11, []);
    world.tables.push([row(10, 1, world), row(11, 10, world)]);
    expect(await endProcessTree(10, world.deps())).toEqual({
      family: 1, familyUnknown: false, rootLeft: false, left: [{ pid: 11, started: "start-11" }], unverified: 0,
    });
    expect(world.signals()).toEqual(["11:SIGHUP", "10:SIGHUP", "10:SIGKILL", "11:SIGKILL"]);
    expect(world.clock).toBe(DEFAULT_TREE_OPTIONS.graceMs + DEFAULT_TREE_OPTIONS.killWaitMs);
  });

  test("C-6: a root that ignores every signal is named as left", async () => {
    const world = new World().add(10, []);
    // No table was given to this world, so the family is unknown as well.
    expect(await endProcessTree(10, world.deps())).toEqual({ ...NOTHING_TO_END, rootLeft: true, familyUnknown: true });
    expect(world.signals()).toEqual(["10:SIGHUP", "10:SIGKILL"]);
  });

  test("C-6: a look that says gone sends nothing to that member and is no error", async () => {
    const world = new World().add(10, ["SIGKILL"]).add(11, ["SIGKILL"]);
    world.tables.push([row(10, 1, world), row(11, 10, world)]);
    world.looks.set(11, [{ kind: "gone" }]);
    expect(await endProcessTree(10, world.deps())).toEqual({ ...GONE, family: 1, unverified: 0 });
    expect(world.signals()).toEqual(["10:SIGHUP", "10:SIGKILL"]);
  });

  test("C-6: a member gone between its look and its signal (the look said seen, the signal throws ESRCH) is no error", async () => {
    const world = new World().add(10, ["SIGHUP"]).add(11, ["SIGHUP"]);
    world.tables.push([row(10, 1, world), row(11, 10, world)]);
    world.vanishAtLook.add(11);
    expect(await endProcessTree(10, world.deps())).toEqual({ ...GONE, family: 1 });
    // The look of that member said `seen` (and took it out of the world): the signal that
    // followed it threw ESRCH inside the end, and it is the only signal the member got.
    expect(world.looksSaid.filter((said) => said.startsWith("11:"))).toEqual(["11:seen:start-11"]);
    expect(world.sent.filter((s) => s.pid === 11 && s.signal !== 0).map((s) => `${s.pid}:${s.signal}`)).toEqual(["11:SIGHUP"]);
    expect(world.look(11)).toEqual({ kind: "gone" });
  });

  test("C-6: a member whose signal is refused (EPERM) is alive: it is named as left, and nothing is guessed", async () => {
    const world = new World().add(10, ["SIGHUP"]).add(11, []);
    world.tables.push([row(10, 1, world), row(11, 10, world)]);
    world.refused.add(11);
    expect(await endProcessTree(10, world.deps())).toEqual({
      family: 1, familyUnknown: false, rootLeft: false, left: [{ pid: 11, started: "start-11" }], unverified: 0,
    });
    expect(world.signals()).toEqual(["11:SIGHUP", "10:SIGHUP", "11:SIGKILL"]);
    expect(world.clock).toBe(DEFAULT_TREE_OPTIONS.graceMs + DEFAULT_TREE_OPTIONS.killWaitMs);
  });

  test("C-6: the second read goes down from a member named at the first read that outlived the root (the root is not in the second table)", async () => {
    // Round 1, F-1: the shell is gone after the polite signal, the job has pid 1 as its parent,
    // and the job began another process during the grace.
    const world = new World().add(10, ["SIGHUP"]).add(11, ["SIGKILL"]).add(13, ["SIGKILL"]);
    world.tables.push(
      [row(10, 1, world), row(11, 10, world)],
      [row(11, 1, world), row(13, 11, world)],
    );
    expect(await endProcessTree(10, world.deps())).toEqual({ ...GONE, family: 2 });
    expect(world.signals()).toEqual(["11:SIGHUP", "10:SIGHUP", "11:SIGKILL", "13:SIGKILL"]);
    expect(world.alive.size).toBe(0);
  });

  test("C-6: the root is signalled only while a look gives its start time: with another start time at the look before SIGKILL it gets SIGHUP and no SIGKILL, and it is not named as left", async () => {
    const world = new World().add(10, []).add(11, ["SIGHUP"]);
    world.tables.push([row(10, 1, world), row(11, 10, world)]);
    // The looks of the root: its naming, the polite signal, then a pid that is another process.
    world.looks.set(10, [{ kind: "seen", started: "start-10" }, { kind: "seen", started: "start-10" }, { kind: "seen", started: "another process" }]);
    expect(await endProcessTree(10, world.deps())).toEqual({ ...GONE, family: 1 });
    expect(world.signals()).toEqual(["11:SIGHUP", "10:SIGHUP"]);
  });

  test("C-6: when the FIRST read of the table cannot be made the family is unknown: the shell is signalled alone, and a job it had is left", async () => {
    // Round 2, finding 1: the shell leaves on the polite signal, and the second read finds
    // nothing under a root that is gone.
    const world = new World().add(10, ["SIGHUP"]).add(11, ["SIGHUP"]);
    world.tables.push(undefined, [row(11, 1, world)]);
    expect(await endProcessTree(10, world.deps())).toEqual({ family: 0, familyUnknown: true, rootLeft: false, left: [], unverified: 0 });
    expect(world.signals()).toEqual(["10:SIGHUP"]);
    expect(world.reads).toBe(2);
    expect(world.alive.has(11)).toBe(true);
  });

  test("C-6: when the SECOND read of the table cannot be made the family is unknown too: what was started during the grace is not named", async () => {
    const world = new World().add(10, ["SIGHUP"]).add(11, ["SIGKILL"]).add(13, ["SIGKILL"]);
    // 13 was started by 11 during the grace: it is in no table the end reads (the second cannot be).
    world.tables.push([row(10, 1, world), row(11, 10, world)], undefined);
    expect(await endProcessTree(10, world.deps())).toEqual({ family: 1, familyUnknown: true, rootLeft: false, left: [], unverified: 0 });
    expect(world.signals()).toEqual(["11:SIGHUP", "10:SIGHUP", "11:SIGKILL"]);
    expect(world.reads).toBe(2);
    expect(world.alive.has(13)).toBe(true);
  });

  test("C-6: the shell is a seed of the second read only while the new table holds its pid with its start time: a number given again to another process has its children unnamed and unsignalled", async () => {
    // Round 3, finding 6: the shell is gone after the polite signal, and its number is that of
    // another process (with a child) at the second read.
    const world = new World().add(10, ["SIGHUP"]).add(11, ["SIGHUP"]).add(13, ["SIGHUP"]);
    world.tables.push(
      [row(10, 1, world), row(11, 10, world)],
      [{ pid: 10, ppid: 1, started: "another process" }, row(13, 10, world)],
    );
    expect(await endProcessTree(10, world.deps())).toEqual({ family: 1, familyUnknown: false, rootLeft: false, left: [], unverified: 0 });
    expect(world.signals()).toEqual(["11:SIGHUP", "10:SIGHUP"]);
    expect(world.alive.has(13)).toBe(true);
  });

  test("C-6: when the FIRST read cannot be made and the shell lives through the polite signal, what is under it at the second read is named and ended", async () => {
    // Round 3, finding 4: only the shell got the polite signal; the second read names its child.
    const world = new World().add(10, ["SIGKILL"]).add(11, ["SIGKILL"]);
    world.tables.push(undefined, [row(10, 1, world), row(11, 10, world)]);
    expect(await endProcessTree(10, world.deps())).toEqual({ family: 1, familyUnknown: true, rootLeft: false, left: [], unverified: 0 });
    expect(world.signals()).toEqual(["10:SIGHUP", "10:SIGKILL", "11:SIGKILL"]);
    expect(world.alive.size).toBe(0);
  });

  test("C-6: a member whose looks cannot be made, then can, then cannot again, got SIGKILL: it is not among those still there, and the shell is never counted among them", async () => {
    // Round 3, finding 2: the line in *Messages* is built from who is alive at the end with a
    // look that could not be made: not from "no signal was given".
    const world = new World().add(10, ["SIGKILL"]).add(11, ["SIGKILL"]);
    world.tables.push([row(10, 1, world), row(11, 10, world)]);
    // The looks of 11: its naming is the table; at the polite signal it cannot be looked at, before SIGKILL it can.
    world.looks.set(11, [{ kind: "unknown" }, { kind: "seen", started: "start-11" }]);
    expect(await endProcessTree(10, world.deps())).toEqual({ family: 1, familyUnknown: false, rootLeft: false, left: [], unverified: 0 });
    expect(world.signals()).toEqual(["10:SIGHUP", "10:SIGKILL", "11:SIGKILL"]);
    expect(world.alive.size).toBe(0);
  });

  test("C-6: a shell whose look cannot be made at the polite signal, and can before SIGKILL, gets SIGKILL; its look that could not be made is not counted among the members", async () => {
    const world = new World().add(10, ["SIGKILL"]).add(11, ["SIGHUP"]);
    world.tables.push([row(10, 1, world), row(11, 10, world)]);
    // The looks of the shell: its naming; the polite signal (not made); before SIGKILL (made).
    world.looks.set(10, [{ kind: "seen", started: "start-10" }, { kind: "unknown" }, { kind: "seen", started: "start-10" }]);
    expect(await endProcessTree(10, world.deps())).toEqual({ family: 1, familyUnknown: false, rootLeft: false, left: [], unverified: 0 });
    expect(world.signals()).toEqual(["11:SIGHUP", "10:SIGKILL"]);
    expect(world.alive.size).toBe(0);
  });

  test("C-6: a root that cannot be named (its look cannot be made) is not signalled at all, no table is read, and the end says so", async () => {
    const world = new World().add(10, ["SIGHUP"]).add(11, ["SIGHUP"]);
    world.tables.push([row(10, 1, world), row(11, 10, world)]);
    world.looks.set(10, [{ kind: "unknown" }]);
    expect(await endProcessTree(10, world.deps())).toEqual({
      family: 0, familyUnknown: true, rootLeft: true, left: [], unverified: 0, rootUnnamed: true,
    });
    expect(world.signals()).toEqual([]);
    expect(world.reads).toBe(0);
  });

  test("C-6: every probe passes the signal 0 as the NUMBER 0 (Bun refuses the string: ADR-0285)", async () => {
    const world = new World().add(10, ["SIGHUP"]).add(11, ["SIGHUP"]);
    world.tables.push([row(10, 1, world), row(11, 10, world)]);
    await endProcessTree(10, world.deps());
    const probes = world.sent.filter((s) => s.signal === 0);
    expect(probes.length).toBeGreaterThan(0);
    expect(probes.every((s) => typeof s.signal === "number")).toBe(true);
    expect(world.sent.filter((s) => s.signal !== 0).every((s) => typeof s.signal === "string")).toBe(true);
  });
});

describe("#498 the two readers of ps on canned answers", () => {
  const real = psRunner.current;
  /** What the canned `ps` was last asked. */
  let asked: string[] = [];
  /** A `ps` that answers `status` and the two streams, whatever it is asked. */
  const answer = (status: number | null, stdout = "", stderr = ""): void => {
    psRunner.current = (args) => { asked = args; return { status, stdout, stderr }; };
  };
  afterAll(() => { psRunner.current = real; });

  test("C-6: a pid that is gone is `gone`: exit 1 with not a word on either stream", () => {
    answer(1);
    expect(lookProcess(491)).toEqual({ kind: "gone" });
  });

  test("C-6: an answer of exit 0 with the pid and its start time is `seen`, with the spaces of the date folded", () => {
    answer(0, "  491 Wed Dec  9 16:01:30 2026\n");
    expect(lookProcess(491)).toEqual({ kind: "seen", started: "Wed Dec 9 16:01:30 2026" });
  });

  test("C-6: an answer that is not an answer is `unknown`: exit 1 with words on a stream, ps not run, a timeout, or the pid of another process, or no date", () => {
    answer(1, "", "ps: bogus: keyword not found");
    expect(lookProcess(491)).toEqual({ kind: "unknown" });
    psRunner.current = () => undefined;
    expect(lookProcess(491)).toEqual({ kind: "unknown" });
    answer(null);
    expect(lookProcess(491)).toEqual({ kind: "unknown" });
    answer(0, "  492 Wed Dec  9 16:01:30 2026\n");
    expect(lookProcess(491)).toEqual({ kind: "unknown" });
    answer(0, "  491 yesterday\n");
    expect(lookProcess(491)).toEqual({ kind: "unknown" });
  });

  test("C-6: the look asks ps for ONE pid, with its start time", () => {
    answer(1);
    lookProcess(491);
    expect(asked).toEqual(["-o", "pid=,lstart=", "-p", "491"]);
  });

  test("C-6: the table gives pid, parent and start time of each row, and a line of another shape is left out", () => {
    answer(0, [
      "    1     0 Mon Nov 30 06:53:32 2026",
      "   10     1 Mon Nov 30 06:53:40 2026",
      " not a process line",
      "   11    10 Mon Nov 30 06:53:41 2026",
      "",
    ].join("\n"));
    expect(readProcessTable()).toEqual([
      { pid: 1, ppid: 0, started: "Mon Nov 30 06:53:32 2026" },
      { pid: 10, ppid: 1, started: "Mon Nov 30 06:53:40 2026" },
      { pid: 11, ppid: 10, started: "Mon Nov 30 06:53:41 2026" },
    ]);
    expect(asked).toEqual(["-axo", "pid=,ppid=,lstart="]);
  });

  test("C-6: a table ps could not read is undefined: exit 1, or ps not run", () => {
    answer(1);
    expect(readProcessTable()).toBeUndefined();
    psRunner.current = () => undefined;
    expect(readProcessTable()).toBeUndefined();
  });
});

// ── Three rows on processes of this file, ended through the real system ──

const ZSH = ["/bin/zsh", "/usr/bin/zsh", "/opt/homebrew/bin/zsh", "/usr/local/bin/zsh"].find((p) => existsSync(p))
  ?? (spawnSync("which", ["zsh"]).stdout?.toString().trim() || undefined);

const look = (pid: number): string | undefined => {
  const out = spawnSync("ps", ["-o", "pid=,lstart=", "-p", String(pid)], { encoding: "utf8", env: { ...process.env, LC_ALL: "C" } });
  return (out.stdout ?? "").trim().replace(/^\d+\s+/, "").replace(/\s+/g, " ") || undefined;
};

describe.skipIf(ZSH === undefined)("#498 endProcessTree on processes of this file", () => {
  /** What the rows started and may have to end: pid and start time. */
  const owned: Array<{ pid: number; started: string }> = [];
  afterAll(() => {
    for (const ref of owned) {
      if (look(ref.pid) !== ref.started) continue;
      try { process.kill(ref.pid, "SIGKILL"); } catch { /* gone */ }
    }
  });

  /** Start `script` under zsh, and write down its tree (the zsh and what it started) once it has `size` processes. */
  const start = (script: string, size: number): { pid: number; tree: Array<{ pid: number; started: string }> } => {
    const proc = Bun.spawn([ZSH!, "-f", "-c", script], { stdin: "ignore", stdout: "ignore", stderr: "ignore" });
    const deadline = Date.now() + 5_000;
    while (Date.now() < deadline) {
      const out = spawnSync("ps", ["-axo", "pid=,ppid=,lstart="], { encoding: "utf8", env: { ...process.env, LC_ALL: "C" } });
      const rows = (out.stdout ?? "").split("\n").flatMap((line) => {
        const m = line.match(/^\s*(\d+)\s+(\d+)\s+([A-Za-z]+\s+[A-Za-z]+\s+\d+\s+\d\d:\d\d:\d\d\s+\d{4})/);
        return m ? [{ pid: Number(m[1]), ppid: Number(m[2]), started: m[3]!.replace(/\s+/g, " ") }] : [];
      });
      const family = new Set<number>([proc.pid]);
      for (let grew = true; grew;) {
        grew = false;
        for (const r of rows) if (family.has(r.ppid) && !family.has(r.pid)) { family.add(r.pid); grew = true; }
      }
      const tree = rows.filter((r) => family.has(r.pid));
      if (tree.length === size) {
        owned.push(...tree);
        return { pid: proc.pid, tree: tree.map((r) => ({ pid: r.pid, started: r.started })) };
      }
      Bun.sleepSync(50);
    }
    proc.kill();
    throw new Error(`the tree of ${proc.pid} did not have ${size} processes in 5 s`);
  };

  /** The real system, with every signal that is not a probe written down. */
  const recording = (): { deps: ProcessTreeDeps; signals: () => string[] } => {
    const sent: string[] = [];
    return {
      signals: () => sent,
      deps: {
        ...realProcessTreeDeps,
        kill: (pid, signal) => {
          if (signal !== 0) sent.push(`${pid}:${signal}`);
          realProcessTreeDeps.kill(pid, signal);
        },
      },
    };
  };

  test("C-6: a shell that takes SIGHUP and its child are gone after the end, and SIGKILL went to nobody", async () => {
    const { pid, tree } = start("sleep 308 & wait", 2);
    const { deps, signals } = recording();
    expect(await endProcessTree(pid, deps)).toEqual({ family: 1, familyUnknown: false, rootLeft: false, left: [], unverified: 0 });
    expect(tree.map((ref) => look(ref.pid))).toEqual([undefined, undefined]);
    expect(signals().map((s) => s.split(":")[1])).toEqual(["SIGHUP", "SIGHUP"]);
  }, 20_000);

  test("C-6: a shell whose child ignores SIGHUP, SIGTERM and SIGINT, and whose sleep inherits the ignore: the shell leaves on SIGHUP, the child and its sleep get SIGKILL after the grace, and the table holds none of the tree", async () => {
    // Measured (M-17 of the record): an `sh` loop that ignores the signals has a `sleep` that
    // ignores them too: nothing is begun again here.
    const { pid, tree } = start("sh -c \"trap '' HUP TERM INT; while :; do sleep 309; done\" & wait", 3);
    const { deps, signals } = recording();
    const before = Date.now();
    const end = await endProcessTree(pid, deps);
    expect(end).toEqual({ family: tree.length - 1, familyUnknown: false, rootLeft: false, left: [], unverified: 0 });
    expect(Date.now() - before).toBeGreaterThanOrEqual(DEFAULT_TREE_OPTIONS.graceMs);
    expect(tree.map((ref) => look(ref.pid))).toEqual(tree.map(() => undefined));
    expect(signals().filter((s) => s.includes("SIGHUP")).length).toBe(tree.length);
    // The two SIGKILL went to the loop and to its sleep: the tree had three, the shell is gone.
    expect(signals().filter((s) => s.includes(FORCE_SIGNAL)).length).toBe(tree.length - 1);
  }, 20_000);

  test("C-6: a shell whose child handles the signals and so begins its sleep again when the sleep ends on SIGHUP: the shell leaves, the child and the sleep it began get SIGKILL, and the table holds none of them", async () => {
    // Measured (M-17): an `sh` loop that HANDLES the signals (a trap with a command) has a
    // `sleep` that does not inherit the handler: it ends on SIGHUP and the loop begins another.
    // The shell is gone then and the loop has pid 1 as its parent (round 1, F-1).
    const { pid, tree } = start("sh -c \"trap 'true' HUP TERM INT; while :; do sleep 310; done\" & wait", 3);
    const { deps, signals } = recording();
    const before = Date.now();
    const end = await endProcessTree(pid, deps);
    expect(end).toEqual({ family: 3, familyUnknown: false, rootLeft: false, left: [], unverified: 0 });
    expect(Date.now() - before).toBeGreaterThanOrEqual(DEFAULT_TREE_OPTIONS.graceMs);
    expect(tree.map((ref) => look(ref.pid))).toEqual(tree.map(() => undefined));
    expect(signals().filter((s) => s.includes("SIGHUP")).length).toBe(tree.length);
    // The two SIGKILL went to the loop and to the sleep it began again (the first sleep ended on
    // SIGHUP): the tree had three, the shell is gone, and no member of the first tree is left.
    expect(signals().filter((s) => s.includes(FORCE_SIGNAL)).length).toBe(2);
  }, 20_000);
});
